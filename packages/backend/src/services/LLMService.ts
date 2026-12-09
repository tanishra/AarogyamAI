import OpenAI from 'openai';
import { BedrockRuntimeClient, InvokeModelCommand } from '@aws-sdk/client-bedrock-runtime';
import { config } from '../config';
import { logger } from '../lib/logger';
import { stripPIIAsync } from './ai/piiStripper';
import { filterLLMOutputAsync } from './ai/outputFilter';
import { SemanticFilter, SemanticEmbedder } from './ai/semanticFilter';
import { createLocalEmbedder } from './ai/localEmbedder';
import { mockChat } from './ai/mockProvider';
import { LLMOutputBlockedError, PIIStripError } from '../lib/errors';
import { llmCallsTotal, llmFallbackTotal } from '../lib/metrics';
import { logLlmCall } from '../lib/llmAudit';
import { createHash } from 'crypto';

/**
 * LLM Service for AI interactions
 * Supports OpenAI GPT-4 and AWS Bedrock (Claude)
 */

interface ChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

interface LLMResponse {
  content: string;
  usage?: {
    promptTokens: number;
    completionTokens: number;
    totalTokens: number;
  };
}

/** Structured summary extracted from a patient conversation by the LLM */
export interface ExtractedPatientSummary {
  chiefComplaint: string;
  symptoms: string[];
  duration: string;
  severity: string;
  medicalHistory: string[];
  currentMedications: string[];
  allergies: string[];
  socialHistory: Record<string, unknown>;
  reviewOfSystems: Record<string, unknown>;
}

/** One AI-generated clinical consideration (advisory; physician must review) */
export interface GeneratedConsideration {
  conditionName: string;
  likelihood: 'high' | 'moderate' | 'low';
  urgency: 'urgent' | 'routine' | 'non-urgent';
  supportingFactors: string[];
  explanation: string;
}

export class LLMUnavailableError extends Error {
  constructor() {
    super('LLM provider temporarily unavailable (circuit open)');
    this.name = 'LLMUnavailableError';
  }
}

const CIRCUIT_THRESHOLD = 3;
const CIRCUIT_COOLDOWN_MS = 60_000;

export class LLMService {
  private openai: OpenAI | null = null;
  private bedrock: BedrockRuntimeClient | null = null;
  private provider: 'openai' | 'bedrock' | 'hybrid' | 'mock';
  private consecutiveFailures = 0;
  private circuitOpenUntil = 0;
  private lastUsedProvider: string | undefined;
  private semanticFilter: SemanticFilter | null = null;

  constructor() {
    // Read directly from process.env to avoid config caching issues
    const envProvider = config.ai.provider;
    this.provider = envProvider as 'openai' | 'bedrock' | 'hybrid' | 'mock';
    
    logger.debug('[LLMService] Initializing with provider:', this.provider);
        logger.debug('[LLMService] config.ai.provider:', config.ai?.provider);
    if (this.provider === 'mock') {
      logger.warn('[LLMService] MOCK provider active — deterministic offline responses, NO real AI. For UAT/demos only.');
    }
    
    // Initialize both clients for hybrid mode
    if (this.provider === 'hybrid' || this.provider === 'bedrock') {
      try {
        this.bedrock = new BedrockRuntimeClient({
          region: config.aws.bedrock.region,
          credentials: {
            accessKeyId: process.env.AWS_ACCESS_KEY_ID || '',
            secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY || '',
          },
        });
        logger.debug('[LLMService] Bedrock client initialized', { region: config.aws.bedrock.region });
      } catch (error) {
        logger.error('[LLMService] Failed to initialize Bedrock:', error);
      }
    }
    
    if (this.provider === 'hybrid' || this.provider === 'openai') {
      const apiKey = config.ai.openaiApiKey;
      if (apiKey) {
        this.openai = new OpenAI({ apiKey });
        logger.debug('[LLMService] OpenAI client initialized');
      }
    }

    // Semantic second layer — additive recall over the regex filter.
    // Embedding backend: OpenAI API when a key exists, otherwise a local
    // ONNX model (AI_EMBEDDING_PROVIDER forces the choice).
    const embedCfg = config.ai.semanticFilter;
    const apiKey = config.ai.openaiApiKey;
    if (embedCfg.enabled) {
      let embedder: SemanticEmbedder | null = null;
      let backend = '';
      if (embedCfg.embeddingProvider === 'local' ||
          (embedCfg.embeddingProvider === 'auto' && !apiKey)) {
        embedder = createLocalEmbedder(embedCfg.localModel);
        backend = `local:${embedCfg.localModel}`;
      } else if (apiKey) {
        const client = this.openai ?? new OpenAI({ apiKey });
        embedder = {
          embed: (texts: string[]) =>
            client.embeddings
              .create({ model: embedCfg.model, input: texts })
              .then((r) => r.data.map((d) => d.embedding)),
        };
        backend = `openai:${embedCfg.model}`;
      }
      if (embedder) {
        this.semanticFilter = new SemanticFilter(
          embedder, embedCfg.threshold, embedCfg.timeoutMs
        );
        logger.info('[LLMService] semantic output filter active', {
          backend, threshold: embedCfg.threshold,
        });
        // Load model/embed exemplars now — first request stays fast.
        this.semanticFilter.warmup();
      }
    }
  }

  /**
   * Generate chat completion with hybrid fallback support
   */
  async chat(messages: ChatMessage[], options?: {
    temperature?: number;
    maxTokens?: number;
    model?: string;
    caller?: string;
  }): Promise<LLMResponse> {
    const caller = options?.caller ?? 'chat';
    logger.debug('[LLMService.chat] Provider:', this.provider);
    logger.debug('[LLMService.chat] Bedrock client exists:', !!this.bedrock);
    logger.debug('[LLMService.chat] OpenAI client exists:', !!this.openai);

    // Safety gate 1 — strip PII from every message before any provider call.
    // If stripping fails we must NOT send the raw text: abort (fail closed).
    let sanitized: Awaited<ReturnType<LLMService['sanitizeMessages']>>;
    try {
      sanitized = await this.sanitizeMessages(messages);
    } catch (err) {
      logLlmCall({
        caller, outcome: 'failed',
        errorKind: err instanceof Error ? err.name : 'PIIStripError',
      });
      throw err;
    }

    // Circuit breaker — during an outage, fail fast instead of piling
    // requests onto a dead provider; a single probe passes after cooldown.
    if (Date.now() < this.circuitOpenUntil) {
      logLlmCall({
        caller, outcome: 'failed', errorKind: 'LLMUnavailableError',
        inputHash: sanitized.inputHash, piiCategories: sanitized.piiCategories,
      });
      throw new LLMUnavailableError();
    }

    const started = Date.now();
    let response: LLMResponse;
    try {
      response = await this.dispatch(sanitized.messages, options);
      this.consecutiveFailures = 0;
      llmCallsTotal.inc({ outcome: 'success' });
    } catch (err) {
      this.consecutiveFailures++;
      llmCallsTotal.inc({ outcome: 'failure' });
      logLlmCall({
        caller, provider: this.lastUsedProvider, outcome: 'failed',
        errorKind: err instanceof Error ? err.name : 'unknown',
        latencyMs: Date.now() - started,
        inputHash: sanitized.inputHash, piiCategories: sanitized.piiCategories,
      });
      if (this.consecutiveFailures >= CIRCUIT_THRESHOLD) {
        this.circuitOpenUntil = Date.now() + CIRCUIT_COOLDOWN_MS;
        logger.error('[LLMService] provider circuit opened', {
          failures: this.consecutiveFailures,
          cooldownMs: CIRCUIT_COOLDOWN_MS,
        });
      }
      throw err;
    }

    // Safety gate 2 — filter all LLM output before it leaves this service.
    // Blocked output never reaches callers or dashboards.
    const filtered = await filterLLMOutputAsync(response.content, this.semanticFilter);
    if (filtered.blocked) {
      logger.warn('[LLMService.chat] LLM output blocked by safety filter', {
        matchedCategories: filtered.matchedCategories,
        outputHash: filtered.outputHash,
      });
      llmCallsTotal.inc({ outcome: 'blocked' });
      logLlmCall({
        caller, provider: this.lastUsedProvider, outcome: 'blocked',
        latencyMs: Date.now() - started,
        inputHash: sanitized.inputHash, outputHash: filtered.outputHash,
        piiCategories: sanitized.piiCategories,
        filterCategories: filtered.matchedCategories,
      });
      throw new LLMOutputBlockedError(filtered.matchedCategories);
    }

    logLlmCall({
      caller, provider: this.lastUsedProvider, outcome: 'success',
      latencyMs: Date.now() - started,
      inputHash: sanitized.inputHash,
      piiCategories: sanitized.piiCategories,
      outputHash: createHash('sha256').update(filtered.text).digest('hex'),
    });
    return { ...response, content: filtered.text };
  }

  /** True while the provider circuit is open (LLM calls fail fast). */
  isDegraded(): boolean {
    return Date.now() < this.circuitOpenUntil;
  }

  /**
   * Fallback storm detection — individual fallbacks are warn-level, but a
   * sustained burst means the provider (or the filter) is effectively down
   * for patient chat: alert at error level past a rolling threshold.
   */
  private fallbackTimestamps: number[] = [];
  private noteFallback(): void {
    const now = Date.now();
    this.fallbackTimestamps.push(now);
    this.fallbackTimestamps = this.fallbackTimestamps.filter((t) => now - t < 60_000);
    if (this.fallbackTimestamps.length === 10) {
      logger.error('[LLMService] fallback storm: 10+ fixed responses in 60s', {
        windowSeconds: 60,
        count: this.fallbackTimestamps.length,
      });
    }
  }

  /**
   * Provider dispatch — extracted so the safety gates in `chat()` wrap every
   * provider call uniformly. Never call this directly with unsanitized input.
   */
  private async dispatch(messages: ChatMessage[], options?: {
    temperature?: number;
    maxTokens?: number;
    model?: string;
  }): Promise<LLMResponse> {
    if (this.provider === 'mock') {
      this.lastUsedProvider = 'mock';
      return mockChat(messages);
    }

    // Hybrid mode: try Bedrock first, fallback to OpenAI
    if (this.provider === 'hybrid') {
      if (this.bedrock) {
        try {
          logger.debug('[LLMService.dispatch] Trying Bedrock first (hybrid mode)');
          return await this.chatBedrock(messages, options);
        } catch (error) {
          logger.warn('[LLMService.dispatch] Bedrock failed, falling back to OpenAI:', error);
          if (this.openai) {
            return await this.chatOpenAI(messages, options);
          }
          throw new Error('Both Bedrock and OpenAI failed. Please check your configuration.');
        }
      } else if (this.openai) {
        logger.debug('[LLMService.dispatch] Bedrock not available, using OpenAI');
        return await this.chatOpenAI(messages, options);
      }
      throw new Error('No LLM provider configured. Please set OPENAI_API_KEY or AWS credentials.');
    }

    if (this.provider === 'bedrock') {
      return this.chatBedrock(messages, options);
    }

    if (this.provider === 'openai') {
      if (!this.openai) {
        throw new Error('LLM service not configured. Please set OPENAI_API_KEY in environment.');
      }
      return await this.chatOpenAI(messages, options);
    }

    throw new Error('Invalid AI provider configuration');
  }

  /**
   * Strip PII from all message content. Fail closed: any strip failure
   * aborts the call — unstripped text must never reach an LLM provider.
   * Only input hashes and category names are logged, never raw content.
   */
  private async sanitizeMessages(messages: ChatMessage[]): Promise<{
    messages: ChatMessage[];
    piiCategories: string[];
    inputHash: string;
  }> {
    const piiCategories = new Set<string>();
    const sanitized = await Promise.all(messages.map(async (message) => {
      if (!message.content) {
        return message;
      }
      try {
        const result = await stripPIIAsync(message.content);
        if (result.wasModified) {
          logger.info('[LLMService] PII stripped from LLM input', {
            role: message.role,
            categoriesFound: result.categoriesFound,
            inputHash: result.inputHash,
          });
        }
        result.categoriesFound.forEach((c) => piiCategories.add(c));
        return { ...message, content: result.strippedText, _inputHash: result.inputHash };
      } catch (error) {
        logger.error('[LLMService] PII stripping failed — aborting LLM call', {
          role: message.role,
          error: error instanceof Error ? error.message : error,
        });
        throw new PIIStripError();
      }
    }));

    // Combined input hash — proves which inputs the provider saw without
    // persisting any raw text.
    const inputHash = createHash('sha256')
      .update(
        sanitized
          .map((m) => (m as ChatMessage & { _inputHash?: string })._inputHash ?? '')
          .join('|'),
      )
      .digest('hex');

    return {
      messages: sanitized.map((m) => {
        const { _inputHash: _drop, ...rest } = m as ChatMessage & { _inputHash?: string };
        return rest;
      }),
      piiCategories: [...piiCategories],
      inputHash,
    };
  }

  /**
   * Generate chat completion using OpenAI
   */
  private async chatOpenAI(messages: ChatMessage[], options?: {
    temperature?: number;
    maxTokens?: number;
    model?: string;
  }): Promise<LLMResponse> {
    if (!this.openai) {
      throw new Error('OpenAI client not configured. Please set OPENAI_API_KEY in environment.');
    }

    const model = options?.model || 'gpt-4-turbo-preview';
    const temperature = options?.temperature ?? 0.7;
    const maxTokens = options?.maxTokens || 1000;

    try {
      logger.debug(`[OpenAI] Invoking model: ${model}`);
      const completion = await this.openai.chat.completions.create({
        model,
        messages,
        temperature,
        max_tokens: maxTokens,
      });

      this.lastUsedProvider = 'openai';
      return {
        content: completion.choices[0]?.message?.content || '',
        usage: {
          promptTokens: completion.usage?.prompt_tokens || 0,
          completionTokens: completion.usage?.completion_tokens || 0,
          totalTokens: completion.usage?.total_tokens || 0,
        },
      };
    } catch (error) {
      logger.error('OpenAI API error:', error);
      throw new Error('Failed to generate AI response from OpenAI');
    }
  }

  /**
   * Generate chat completion using AWS Bedrock (Claude)
   */
  private async chatBedrock(messages: ChatMessage[], options?: {
    temperature?: number;
    maxTokens?: number;
    model?: string;
  }): Promise<LLMResponse> {
    if (!this.bedrock) {
      throw new Error('Bedrock client not configured. Please check AWS credentials.');
    }

    const model = options?.model || config.ai?.model || 'anthropic.claude-3-sonnet-20240229-v1:0';
    const temperature = options?.temperature ?? 0.7;
    const maxTokens = options?.maxTokens || 1000;

    // Convert messages to Claude format
    const systemMessage = messages.find(m => m.role === 'system');
    const conversationMessages = messages.filter(m => m.role !== 'system');

    // Ensure roles alternate between user and assistant
    const claudeMessages: Array<{ role: 'user' | 'assistant'; content: string }> = [];
    let lastRole: 'user' | 'assistant' | null = null;
    
    for (const msg of conversationMessages) {
      const role = msg.role === 'assistant' ? 'assistant' : 'user';
      
      // If same role appears twice in a row, merge the messages
      if (lastRole === role && claudeMessages.length > 0) {
        claudeMessages[claudeMessages.length - 1].content += '\n\n' + msg.content;
      } else {
        claudeMessages.push({ role, content: msg.content });
        lastRole = role;
      }
    }
    
    // Claude requires messages to start with user role
    if (claudeMessages.length > 0 && claudeMessages[0].role !== 'user') {
      claudeMessages.unshift({ role: 'user', content: 'Hello' });
    }

    const payload = {
      anthropic_version: 'bedrock-2023-05-31',
      max_tokens: maxTokens,
      temperature,
      system: systemMessage?.content || undefined,
      messages: claudeMessages,
    };

    try {
      const command = new InvokeModelCommand({
        modelId: model,
        contentType: 'application/json',
        accept: 'application/json',
        body: JSON.stringify(payload),
      });

      logger.debug(`[Bedrock] Invoking model: ${model}`);
      const response = await this.bedrock.send(command);
      const responseBody = JSON.parse(new TextDecoder().decode(response.body));

      this.lastUsedProvider = 'bedrock';
      return {
        content: responseBody.content[0]?.text || '',
        usage: {
          promptTokens: responseBody.usage?.input_tokens || 0,
          completionTokens: responseBody.usage?.output_tokens || 0,
          totalTokens: (responseBody.usage?.input_tokens || 0) + (responseBody.usage?.output_tokens || 0),
        },
      };
    } catch (error) {
      logger.error('Bedrock API error:', error);

      // Provide helpful error messages
      const err = error as { name?: string; message?: string };
      if (err.name === 'AccessDeniedException') {
        throw new Error('AWS Bedrock access denied. Please enable Claude model access in AWS Bedrock console (Model access page).');
      } else if (err.name === 'ResourceNotFoundException') {
        throw new Error(`Model ${model} not found. Please check the model ID in your .env file.`);
      } else if (err.name === 'ValidationException') {
        throw new Error('Invalid request to Bedrock. Please check your message format.');
      }

      throw new Error(`Failed to generate AI response from Bedrock: ${err.message}`);
    }
  }

  /**
   * Patient chatbot - conversational nurse persona
   */
  async patientChat(conversationHistory: ChatMessage[], userMessage: string): Promise<string> {
    const systemPrompt: ChatMessage = {
      role: 'system',
      content: `You are a compassionate and professional virtual nurse assistant helping patients describe their medical concerns before their doctor consultation.

Your role:
- Gather information about symptoms, medical history, medications, and allergies
- Ask clarifying questions naturally and empathetically
- Detect emergency symptoms and escalate immediately
- Keep conversation focused and efficient (5-10 minutes max)
- DO NOT provide medical advice, diagnoses, or treatment recommendations
- DO NOT make the patient feel rushed or judged

Emergency symptoms to escalate immediately:
- Chest pain, difficulty breathing, severe bleeding
- Loss of consciousness, severe head injury
- Stroke symptoms (facial drooping, arm weakness, speech difficulty)
- Severe allergic reactions
- Suicidal thoughts or severe mental health crisis

If emergency detected, respond: "EMERGENCY_DETECTED: [symptom]. Please call emergency services immediately or go to the nearest emergency room."

Conversation guidelines:
- Start with empathy and introduce yourself
- Ask about chief complaint first
- Follow up with: duration, severity, what makes it better/worse
- Ask about relevant medical history, medications, allergies
- Keep questions simple and one at a time
- Acknowledge patient's concerns
- End by summarizing and confirming information

Remember: You are gathering information for the doctor, not providing medical advice.`,
    };

    const messages: ChatMessage[] = [
      systemPrompt,
      ...conversationHistory,
      { role: 'user', content: userMessage },
    ];

    try {
      const response = await this.chat(messages, {
        temperature: 0.8,
        maxTokens: 300,
        caller: 'patientChat',
      });
      return response.content;
    } catch (error) {
      // Safe fallback (text_llm → fixed chain): a blocked or failed LLM call
      // degrades to a fixed safe message rather than surfacing unsafe output
      // or a hard failure mid-conversation.
      const reason = error instanceof Error ? error.name : 'unknown';
      logger.warn('[LLMService.patientChat] Falling back to fixed safe response', {
        reason,
      });
      llmFallbackTotal.inc({ caller: 'patientChat' });
      this.noteFallback();
      return "Thank you for sharing that. I'm noting it down for the doctor to review. Could you tell me more about your symptoms?";
    }
  }

  /**
   * Extract structured data from conversation
   */
  async extractPatientSummary(
    conversationHistory: ChatMessage[]
  ): Promise<ExtractedPatientSummary> {
    const systemPrompt: ChatMessage = {
      role: 'system',
      content: `Extract structured medical information from the patient conversation.

Return a JSON object with:
{
  "chiefComplaint": "main reason for visit",
  "symptoms": ["symptom1", "symptom2"],
  "duration": "how long symptoms present",
  "severity": "mild|moderate|severe",
  "medicalHistory": ["condition1", "condition2"],
  "currentMedications": ["med1", "med2"],
  "allergies": ["allergy1", "allergy2"],
  "socialHistory": {
    "smoking": "yes|no|former",
    "alcohol": "yes|no",
    "occupation": "if mentioned"
  },
  "reviewOfSystems": {
    "constitutional": "notes",
    "cardiovascular": "notes",
    "respiratory": "notes",
    "other": "notes"
  }
}

If information not mentioned, use null or empty array. Be accurate and don't infer information not stated.`,
    };

    const messages: ChatMessage[] = [
      systemPrompt,
      ...conversationHistory,
      { role: 'user', content: 'Extract the structured summary from this conversation.' },
    ];

    const response = await this.chat(messages, {
      temperature: 0.3,
      maxTokens: 800,
      caller: 'extractPatientSummary',
    });

    try {
      // Strip markdown code blocks if present
      let content = response.content.trim();
      
      // Remove ```json and ``` markers
      if (content.startsWith('```json')) {
        content = content.replace(/^```json\s*/, '').replace(/```\s*$/, '');
      } else if (content.startsWith('```')) {
        content = content.replace(/^```\s*/, '').replace(/```\s*$/, '');
      }
      
      return JSON.parse(content.trim()) as ExtractedPatientSummary;
    } catch (error) {
      logger.error('Failed to parse extracted summary:', error);
      logger.error('Raw response content:', response.content);
      throw new Error('Failed to extract structured data from conversation');
    }
  }

  /**
   * Generate clinical considerations (differential framing)
   */
  async generateClinicalConsiderations(patientContext: {
    chiefComplaint: string;
    symptoms: string[];
    duration: string;
    severity: string;
    medicalHistory: string[];
    currentMedications: string[];
    allergies: string[];
    vitals?: Record<string, unknown>;
  }): Promise<GeneratedConsideration[]> {
    const systemPrompt: ChatMessage = {
      role: 'system',
      content: `You are a clinical decision support system helping physicians consider possible diagnoses.

IMPORTANT: 
- Generate CONSIDERATIONS, not definitive diagnoses
- Frame everything as "possible" or "to consider"
- Provide clinical reasoning for each consideration
- Rank by likelihood and urgency
- Include supporting factors from patient data

Return a JSON array of considerations:
[
  {
    "conditionName": "condition to consider",
    "likelihood": "high|moderate|low",
    "urgency": "urgent|routine|non-urgent",
    "supportingFactors": ["factor1", "factor2"],
    "explanation": "clinical reasoning for this consideration"
  }
]

Provide 5-10 most relevant considerations. Focus on common conditions first, then consider rare but serious conditions.`,
    };

    const contextDescription = `
Patient Context:
- Chief Complaint: ${patientContext.chiefComplaint}
- Symptoms: ${patientContext.symptoms.join(', ')}
- Duration: ${patientContext.duration}
- Severity: ${patientContext.severity}
- Medical History: ${patientContext.medicalHistory.join(', ') || 'None reported'}
- Current Medications: ${patientContext.currentMedications.join(', ') || 'None'}
- Allergies: ${patientContext.allergies.join(', ') || 'None'}
${patientContext.vitals ? `- Vitals: BP ${patientContext.vitals.bloodPressure}, HR ${patientContext.vitals.heartRate}, Temp ${patientContext.vitals.temperature}°F, SpO2 ${patientContext.vitals.oxygenSaturation}%` : ''}

Generate clinical considerations for the physician to review.
`;

    const messages: ChatMessage[] = [
      systemPrompt,
      { role: 'user', content: contextDescription },
    ];

    const response = await this.chat(messages, {
      temperature: 0.5,
      maxTokens: 1500,
      caller: 'generateClinicalConsiderations',
    });

    try {
      // Strip markdown code blocks if present (OpenAI sometimes wraps JSON in ```json ... ```)
      let content = response.content.trim();
      if (content.startsWith('```')) {
        // Remove opening ```json or ```
        content = content.replace(/^```(?:json)?\s*\n?/, '');
        // Remove closing ```
        content = content.replace(/\n?```\s*$/, '');
      }
      
      return JSON.parse(content) as GeneratedConsideration[];
    } catch (error) {
      logger.error('Failed to parse clinical considerations:', error);
      logger.error('Raw response:', response.content);
      throw new Error('Failed to generate clinical considerations');
    }
  }

  /**
   * Assist with clinical reasoning documentation
   */
  async assistClinicalReasoning(
    patientContext: { chiefComplaint: string },
    considerations: Array<{ conditionName: string }>
  ): Promise<string> {
    const systemPrompt: ChatMessage = {
      role: 'system',
      content: `You are assisting a physician in documenting their clinical reasoning.

Provide a structured template for clinical reasoning documentation that includes:
1. Summary of key findings
2. Differential diagnosis considerations
3. Diagnostic plan recommendations
4. Follow-up considerations

Keep it professional, concise, and physician-friendly. This is a starting point that the physician will edit.`,
    };

    const contextDescription = `
Patient has: ${patientContext.chiefComplaint}
Clinical considerations generated: ${considerations.map(c => c.conditionName).join(', ')}

Generate a clinical reasoning template for the physician to review and edit.
`;

    const messages: ChatMessage[] = [
      systemPrompt,
      { role: 'user', content: contextDescription },
    ];

    const response = await this.chat(messages, {
      temperature: 0.6,
      maxTokens: 800,
      caller: 'assistClinicalReasoning',
    });

    return response.content;
  }
}

export const llmService = new LLMService();
