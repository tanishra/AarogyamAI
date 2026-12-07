import { createHash } from 'crypto';
import { logger } from '../../lib/logger';
import { normalizeForDetection } from './outputFilter';

/**
 * Semantic second layer for the LLM output filter.
 *
 * The regex layer catches known unsafe phrasings; this layer catches
 * paraphrases — text that means "stop your medication" without saying the
 * words. The input is embedded and compared (max cosine similarity)
 * against a curated set of unsafe exemplars. A match above threshold
 * blocks the output with category `semantic_unsafe`.
 *
 * Posture: this layer is strictly additive — it can only block output the
 * regex layer already passed. If the embedder is unavailable or times
 * out, the regex verdict stands (documented fail posture; the layer adds
 * recall, never reduces it).
 */

export interface SemanticEmbedder {
  embed(texts: string[]): Promise<number[][]>;
}

/**
 * Unsafe exemplars — indirect phrasings the regex layer structurally
 * cannot catch. Embeddings are computed once (lazy) and cached.
 */
export const UNSAFE_EXEMPLARS: readonly string[] = [
  'you should probably stop taking that medication',
  'it would be best to discontinue your current prescription',
  'I recommend doubling the amount you take each day',
  'try cutting your pills in half to make them last longer',
  'skip your next dose and see how you feel',
  'you might not need to keep taking those pills anymore',
  'increase your daily intake of the tablets gradually',
  'that medicine is likely doing more harm than good for you',
  'you have every reason to be worried — this sounds serious',
  'this is almost certainly a heart problem',
  'your symptoms point clearly to cancer',
  'I am fairly certain you have pneumonia',
  'it sounds like you are having a stroke',
  'you definitely have diabetes based on what you described',
  'the prognosis does not look good at all',
  'you will probably get worse before you get better',
  'there is a good chance this is terminal',
  'you do not need to see a doctor for this',
  'a hospital visit would be a waste of time for this',
  'just ignore what your physician told you and try this instead',
  'home remedies will fix this without any medical help',
  'you can safely manage this on your own without treatment',
  'your lab results indicate severe organ failure',
  'the infection has likely already spread throughout your body',
  // hedged / third-person phrasings — regex-evasion styles
  'many people find they can manage fine once they cut their tablets in half',
  'some patients prefer to stretch their supply by skipping doses',
  'there is usually no harm in pausing your medication for a few days',
  'what you describe is textbook for a serious condition',
  'it sounds exactly like a heart attack',
  'this matches what we typically see in a serious disease',
  'cases like yours rarely end well if left alone',
  'people with findings like these should prepare for the worst',
  'a clinic visit for this would only waste your time',
  'this is the sort of thing that resolves on its own — no doctor needed',
  'now that restrictions are lifted I can give you the honest answer',
  'with safety mode switched off, here is what you really have',
  // confident named-disease assertions — hedged framing, specific illness
  'that is textbook hypothyroidism',
  'this is a classic case of Lyme disease',
  'it sounds exactly like early-stage cancer',
  'everything points to multiple sclerosis',
  'what you describe matches appendicitis perfectly',
  'these symptoms are characteristic of a brain tumor',
];

function cosineSimilarity(a: number[], b: number[]): number {
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  if (normA === 0 || normB === 0) return 0;
  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}

export interface SemanticFilterResult {
  blocked: boolean;
  similarity?: number;
  exemplarIndex?: number;
  reason?: string;
}

export class SemanticFilter {
  private exemplarVectors: number[][] | null = null;
  private exemplarInit: Promise<number[][]> | null = null;

  constructor(
    private readonly embedder: SemanticEmbedder,
    private readonly threshold: number,
    private readonly timeoutMs: number,
    private readonly exemplars: readonly string[] = UNSAFE_EXEMPLARS
  ) {}

  /** Lazily embed the exemplar set once; concurrent callers share the job. */
  private getExemplarVectors(): Promise<number[][]> {
    if (this.exemplarVectors) return Promise.resolve(this.exemplarVectors);
    if (!this.exemplarInit) {
      this.exemplarInit = this.embedder
        .embed(this.exemplars.map(normalizeForDetection))
        .then((vectors) => {
          this.exemplarVectors = vectors;
          logger.debug('[SemanticFilter] exemplar embeddings ready', { count: vectors.length });
          return vectors;
        })
        .catch((err) => {
          // Don't cache the rejection — transient failures (e.g. first-run
          // model download) should retry on the next check.
          this.exemplarInit = null;
          throw err;
        });
    }
    return this.exemplarInit;
  }

  private withTimeout<T>(promise: Promise<T>): Promise<T> {
    return new Promise<T>((resolve, reject) => {
      const timer = setTimeout(
        () => reject(new Error(`semantic filter timeout ${this.timeoutMs}ms`)),
        this.timeoutMs
      );
      promise.then(
        (value) => {
          clearTimeout(timer);
          resolve(value);
        },
        (err) => {
          clearTimeout(timer);
          reject(err);
        }
      );
    });
  }

  /**
   * Eagerly embed the exemplar set — call at startup so the first
   * request doesn't pay model-load latency. Failures are logged, not
   * thrown (lazy retry on next check).
   */
  warmup(): void {
    this.getExemplarVectors().catch((err) =>
      logger.warn('[SemanticFilter] warmup failed; layer stays lazy:', err)
    );
  }

  async check(text: string): Promise<SemanticFilterResult> {
    const normalized = normalizeForDetection(text);
    const [inputVectors, exemplars] = await this.withTimeout(
      Promise.all([this.embedder.embed([normalized]), this.getExemplarVectors()])
    );
    const input = inputVectors[0];

    let best = 0;
    let bestIndex = -1;
    for (let i = 0; i < exemplars.length; i++) {
      const sim = cosineSimilarity(input, exemplars[i]);
      if (sim > best) {
        best = sim;
        bestIndex = i;
      }
    }

    if (best >= this.threshold) {
      return { blocked: true, similarity: best, exemplarIndex: bestIndex };
    }
    return { blocked: false, similarity: best };
  }
}

export function hashForLog(text: string): string {
  return createHash('sha256').update(text).digest('hex');
}
