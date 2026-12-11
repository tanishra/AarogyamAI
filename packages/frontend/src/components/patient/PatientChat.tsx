'use client';

import axios from 'axios';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  CircleAlert,
  MessageSquare,
  Phone,
  Send,
  Stethoscope,
  TriangleAlert,
} from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { useI18n } from '@/lib/i18n';
import { Badge, Button, EmptyState, Skeleton, Textarea } from '@/components/ui';
import { apiClient } from '@/lib/api';

interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  createdAt: string;
}

const QUICK_PROMPTS = ['Chest pain', 'Shortness of breath', 'Headache', 'Fever', 'Medication reaction'];

interface RawMessage {
  id?: unknown;
  role?: unknown;
  content?: unknown;
  createdAt?: string;
  created_at?: string;
}

const normalizeMessage = (raw: RawMessage): Message => ({
  id: String(raw.id),
  role: raw.role === 'assistant' ? 'assistant' : 'user',
  content: String(raw.content || ''),
  createdAt: raw.createdAt || raw.created_at || new Date().toISOString(),
});

export function PatientChat() {
  const { user } = useAuth();
  const { t } = useI18n();
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputMessage, setInputMessage] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isTyping, setIsTyping] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [emergencyDetected, setEmergencyDetected] = useState(false);
  const [sessionComplete, setSessionComplete] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const [isCompletingSession, setIsCompletingSession] = useState(false);

  const canSend = useMemo(
    () => !!inputMessage.trim() && !sessionComplete && !isTyping && !!sessionId,
    [inputMessage, sessionComplete, isTyping, sessionId]
  );

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, isTyping]);

  const fetchSessionMessages = useCallback(async (id: string) => {
    const response = await apiClient.get(`/api/patient/chat/${id}`);
    const payload = response.data;
    const incoming = Array.isArray(payload?.data?.messages)
      ? payload.data.messages.map(normalizeMessage)
      : [];
    setMessages(incoming);
  }, []);

  const patientId = user?.id;

  const startChatSession = useCallback(async () => {
    try {
      setError(null);
      setIsLoading(true);
      const response = await apiClient.post('/api/patient/chat/start', {
        patientId,
      });

      const data = response.data;
      const id = data?.data?.sessionId;
      setSessionId(id);

      if (data?.data?.welcomeMessage) {
        setMessages([
          {
            id: 'welcome',
            role: 'assistant',
            content: data.data.welcomeMessage,
            createdAt: new Date().toISOString(),
          },
        ]);
      } else if (id) {
        await fetchSessionMessages(id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to start AI nurse session');
    } finally {
      setIsLoading(false);
    }
  }, [patientId, fetchSessionMessages]);

  useEffect(() => {
    if (patientId) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- startChatSession is an async fetch against the chat API; its synchronous setIsLoading/setError mark request state, which is the legitimate external-system sync pattern for effects
      void startChatSession();
    }
  }, [patientId, startChatSession]);

  const sendMessage = async () => {
    if (!canSend || !sessionId) return;

    const userMessage = inputMessage.trim();
    setInputMessage('');

    const draft: Message = {
      id: `local-${Date.now()}`,
      role: 'user',
      content: userMessage,
      createdAt: new Date().toISOString(),
    };

    setMessages((prev) => [...prev, draft]);
    setIsTyping(true);
    setError(null);

    try {
      const response = await apiClient.post('/api/patient/chat/message', {
        sessionId,
        message: userMessage,
      });

      const payload = response.data;
      const aiText = payload?.data?.response || '';

      if (payload?.data?.isEmergency) {
        setEmergencyDetected(true);
      }

      setMessages((prev) => [
        ...prev,
        {
          id: `assistant-${Date.now()}`,
          role: 'assistant',
          content: aiText,
          createdAt: new Date().toISOString(),
        },
      ]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Message failed to send');
    } finally {
      setIsTyping(false);
    }
  };

  const completeSession = async () => {
    if (!sessionId) {
      console.error('[PatientChat] No session ID available');
      alert('No active session to complete');
      return;
    }

    if (!confirm('Complete this session? Your conversation will be saved and sent to the medical team.')) {
      return;
    }

    console.log('[PatientChat] Starting session completion for:', sessionId);
    setIsCompletingSession(true);
    setError(null);

    try {
      console.log('[PatientChat] Calling API to complete session...');
      const response = await apiClient.post(`/api/patient/chat/${sessionId}/complete`);
      console.log('[PatientChat] API Response:', response.data);

      alert('Session completed successfully! Your intake summary has been saved.');

      // Mark as complete
      setSessionComplete(true);

      // Wait 1 second then reset
      setTimeout(() => {
        console.log('[PatientChat] Resetting UI for new session');
        setSessionComplete(false);
        setMessages([]);
        setSessionId(null);
        setEmergencyDetected(false);
        setInputMessage('');
        setIsCompletingSession(false);

        // Start new session
        console.log('[PatientChat] Starting new session...');
        void startChatSession();
      }, 1000);
    } catch (err: unknown) {
      console.error('[PatientChat] Complete session error:', err);
      const axiosError = axios.isAxiosError(err) ? err : null;
      console.error('[PatientChat] Error details:', {
        message: err instanceof Error ? err.message : String(err),
        response: axiosError?.response?.data,
        status: axiosError?.response?.status,
      });

      const responseMessage = (axiosError?.response?.data as { message?: string } | undefined)?.message;
      const errorMsg = responseMessage || (err instanceof Error ? err.message : 'Failed to complete session');
      setError(`Error: ${errorMsg}`);
      alert(`Failed to complete session: ${errorMsg}`);
      setIsCompletingSession(false);
    }
  };

  if (isLoading && !messages.length) {
    return (
      <div className="ui-surface p-6" aria-busy="true">
        <div className="mb-5 flex items-center gap-3">
          <Skeleton className="h-10 w-10 rounded-full" />
          <div className="space-y-2">
            <Skeleton className="h-4 w-52" />
            <Skeleton className="h-3 w-32" />
          </div>
        </div>
        <div className="space-y-3">
          <Skeleton className="h-14 w-2/3 rounded-2xl" />
          <Skeleton className="ml-auto h-14 w-1/2 rounded-2xl" />
          <Skeleton className="h-14 w-3/4 rounded-2xl" />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {emergencyDetected && (
        <div role="alert" className="ui-surface border-danger/40 bg-danger-soft/70 p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-danger-soft text-danger">
                <TriangleAlert className="h-5 w-5" aria-hidden />
              </span>
              <div>
                <h3 className="text-sm font-semibold text-danger">Potential High-Risk Symptoms Detected</h3>
                <p className="mt-0.5 text-sm text-danger">If this is life-threatening, call 911 immediately.</p>
              </div>
            </div>
            <Button variant="danger" size="sm" icon={Phone} onClick={() => window.open('tel:911')}>
              Emergency Call
            </Button>
          </div>
        </div>
      )}

      {error ? (
        <div role="alert" className="ui-surface flex items-start gap-2.5 border-danger/40 bg-danger-soft/60 p-4 text-sm text-danger">
          <CircleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
          <span>{error}</span>
        </div>
      ) : null}

      <div className="ui-surface overflow-hidden">
        <div className="border-b border-line px-5 py-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-brand-soft text-brand">
                <Stethoscope className="h-5 w-5" aria-hidden />
              </span>
              <div>
                <p className="ui-heading text-sm">{t('chat.title')}</p>
                <p className="ui-subtle mt-0.5 text-xs">
                  Active session for pre-consultation preparation and triage context
                </p>
              </div>
            </div>
            <Button
              variant="secondary"
              size="sm"
              icon={CheckCircle2}
              onClick={completeSession}
              disabled={sessionComplete || isCompletingSession || !sessionId || messages.length < 2}
            >
              {isCompletingSession ? 'Completing...' : sessionComplete ? 'Completed' : 'Complete Session'}
            </Button>
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-1.5" aria-label="Session status">
            <Badge variant="neutral">{`${messages.length} messages`}</Badge>
            <Badge variant={emergencyDetected ? 'danger' : 'neutral'} dot>
              {emergencyDetected ? 'Emergency flagged' : 'No emergency flag'}
            </Badge>
            <Badge variant={sessionComplete ? 'neutral' : 'success'} dot>
              {sessionComplete ? 'Session closed' : 'Session active'}
            </Badge>
          </div>
        </div>

        <div className="max-h-[52vh] overflow-y-auto bg-surface-muted/60 p-5">
          {!messages.length ? (
            <EmptyState
              icon={MessageSquare}
              title="No messages yet"
              description="Start by describing your current concern in plain words."
            />
          ) : (
            <div className="space-y-4">
              {messages.map((message) => (
                <div key={message.id} className={`flex ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                  <div className={`flex max-w-[80%] flex-col ${message.role === 'user' ? 'items-end' : 'items-start'}`}>
                    <span className="mb-1 px-1 text-2xs font-medium text-faint">
                      {message.role === 'assistant' ? 'AI Nurse' : 'You'}
                    </span>
                    <div
                      className={
                        message.role === 'user'
                          ? 'rounded-2xl rounded-br-sm bg-brand-soft px-4 py-3 text-sm leading-relaxed text-ink'
                          : 'rounded-2xl rounded-bl-sm border border-line bg-surface px-4 py-3 text-sm leading-relaxed text-ink shadow-xs'
                      }
                    >
                      {message.content}
                    </div>
                  </div>
                </div>
              ))}

              {isTyping ? (
                <div className="flex justify-start">
                  <div
                    role="status"
                    aria-live="polite"
                    className="flex items-center gap-2.5 rounded-2xl rounded-bl-sm border border-line bg-surface px-4 py-3 text-sm text-soft shadow-xs"
                  >
                    <span className="flex items-center gap-1" aria-hidden>
                      <span className="h-1.5 w-1.5 animate-soft-pulse rounded-full bg-faint" />
                      <span className="h-1.5 w-1.5 animate-soft-pulse rounded-full bg-faint delay-1" />
                      <span className="h-1.5 w-1.5 animate-soft-pulse rounded-full bg-faint delay-2" />
                    </span>
                    {t('chat.thinking')}
                  </div>
                </div>
              ) : null}
              <div ref={messagesEndRef} />
            </div>
          )}
        </div>

        <div className="border-t border-line bg-surface px-5 py-4">
          <div className="mb-3 flex flex-wrap gap-2">
            {QUICK_PROMPTS.map((prompt) => (
              <button
                key={prompt}
                onClick={() => setInputMessage(prompt)}
                className="ui-focus-ring rounded-full border border-line bg-surface-muted px-3 py-1 text-xs font-medium text-soft transition-colors duration-fast hover:border-line-strong hover:text-ink"
              >
                {prompt}
              </button>
            ))}
          </div>

          <div className="flex items-end gap-3">
            <Textarea
              value={inputMessage}
              onChange={(e) => setInputMessage(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  void sendMessage();
                }
              }}
              placeholder={t('chat.placeholder')}
              disabled={sessionComplete || isTyping}
              rows={2}
              className="resize-none"
            />
            <Button onClick={sendMessage} disabled={!canSend} icon={Send} className="mb-0.5 shrink-0">
              {t('chat.send')}
            </Button>
          </div>
          <p className="mt-2 text-2xs text-faint">{t('chat.disclaimer')}</p>
        </div>
      </div>

      {sessionComplete && (
        <div role="status" aria-live="polite" className="ui-surface border-success/40 bg-success-soft/70 p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-success-soft text-success">
                <CheckCircle2 className="h-5 w-5" aria-hidden />
              </span>
              <div>
                <h3 className="text-sm font-semibold text-success">Session Completed Successfully</h3>
                <p className="mt-0.5 text-sm text-success">
                  Your intake summary has been saved and is now available to the medical team. You can start a new session anytime.
                </p>
              </div>
            </div>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                setSessionComplete(false);
                setMessages([]);
                setSessionId(null);
                setEmergencyDetected(false);
                void startChatSession();
              }}
            >
              New Session
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
