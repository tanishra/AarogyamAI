'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CalendarDays,
  Check,
  CircleAlert,
  ClipboardList,
  MessagesSquare,
  Stethoscope,
} from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { useI18n } from '@/lib/i18n';
import { Badge, EmptyState, Skeleton } from '@/components/ui';

interface ChatSession {
  id: string;
  status: string;
  startedAt?: string;
  started_at?: string;
  completedAt?: string;
  completed_at?: string;
  emergencyDetected?: boolean;
  emergency_detected?: boolean;
  messageCount?: number;
  message_count?: number;
}

interface SessionDetails {
  summary?: {
    chief_complaint?: string;
    chiefComplaint?: string;
    duration?: string;
    severity?: string;
    symptoms?: string[];
  };
  messages?: Array<{ id: string; role: string; content: string }>;
  clinicalReasoning?: {
    differentialDiagnosis?: string[];
    diagnosticPlan?: string;
    finalNotes?: string;
    approvedAt?: string;
  };
}

export function MedicalHistory() {
  const { user, token } = useAuth();
  const { t } = useI18n();
  const [sessions, setSessions] = useState<ChatSession[]>([]);
  const [selectedSession, setSelectedSession] = useState<string | null>(null);
  const [sessionDetails, setSessionDetails] = useState<SessionDetails | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const selected = useMemo(() => sessions.find((s) => s.id === selectedSession), [sessions, selectedSession]);

  const loadChatHistory = useCallback(async () => {
    try {
      setIsLoading(true);
      setLoadError(null);
      const response = await fetch('/api/patient/chat/history', {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
      if (!response.ok) throw new Error('Failed to load chat history');
      const data = await response.json();
      setSessions(data?.data?.sessions || []);
    } catch (error) {
      console.error('Failed to load chat history:', error);
      setLoadError(error instanceof Error ? error.message : 'Failed to load chat history');
    } finally {
      setIsLoading(false);
    }
  }, [token]);

  useEffect(() => {
    if (user && token) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- loadChatHistory is an async fetch; its synchronous setIsLoading marks request state, which is the legitimate external-system sync pattern for effects
      void loadChatHistory();
    }
  }, [user, token, loadChatHistory]);

  const loadSessionDetails = async (sessionId: string) => {
    try {
      const response = await fetch(`/api/patient/chat/${sessionId}`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
      if (!response.ok) throw new Error('Failed to load session details');
      const data = await response.json();
      setSessionDetails(data.data);
      setSelectedSession(sessionId);
    } catch (error) {
      console.error('Failed to load session details:', error);
    }
  };

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
      <section className="ui-surface p-4" aria-label="Past intake sessions">
        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-soft text-brand">
            <ClipboardList className="h-4 w-4" aria-hidden />
          </span>
          <div>
            <h2 className="ui-heading text-base">Past Intake Sessions</h2>
            <p className="ui-subtle mt-0.5 text-xs">Review previous nurse-intake conversations.</p>
          </div>
        </div>

        <div className="mt-4 space-y-2">
          {isLoading ? (
            <>
              <Skeleton className="h-20 w-full" />
              <Skeleton className="h-20 w-full" />
              <Skeleton className="h-20 w-full" />
            </>
          ) : loadError ? (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-md border border-danger/40 bg-danger-soft/60 px-3 py-2.5 text-sm text-danger"
            >
              <CircleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
              <span>{loadError}</span>
            </div>
          ) : sessions.length === 0 ? (
            <EmptyState
              icon={MessagesSquare}
              title="No consultations yet"
              description="Once you complete your first intake, it will appear here."
            />
          ) : (
            sessions.map((session) => {
              const started = session.startedAt || session.started_at;
              const emergency = Boolean(session.emergencyDetected || session.emergency_detected);
              const active = selectedSession === session.id;

              return (
                <button
                  key={session.id}
                  onClick={() => loadSessionDetails(session.id)}
                  aria-current={active || undefined}
                  className={`ui-focus-ring w-full rounded-lg border px-3 py-3 text-left transition-colors duration-fast ${
                    active
                      ? 'border-brand bg-brand-soft/50'
                      : 'border-line bg-surface hover:border-line-strong hover:bg-surface-muted'
                  }`}
                >
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <Badge
                      variant={emergency ? 'danger' : session.status === 'completed' ? 'success' : 'warning'}
                      dot
                    >
                      {emergency ? 'Emergency' : session.status || 'Session'}
                    </Badge>
                  </div>
                  <p className="text-sm font-semibold text-ink">
                    {started ? new Date(started).toLocaleDateString() : 'Unknown date'}
                  </p>
                  <p className="ui-subtle mt-0.5 text-xs">
                    {(session.messageCount || session.message_count || 0).toString()} messages
                  </p>
                </button>
              );
            })
          )}
        </div>
      </section>

      <div className="lg:col-span-2">
        {!selectedSession ? (
          <EmptyState
            icon={MessagesSquare}
            title="Pick a session"
            description="Select any previous intake session to view summary and conversation history."
          />
        ) : !sessionDetails ? (
          <div className="ui-surface p-6">
            <Skeleton className="mb-4 h-6 w-52" />
            <Skeleton className="mb-2 h-16 w-full" />
            <Skeleton className="mb-2 h-16 w-3/4" />
            <Skeleton className="h-16 w-2/3" />
          </div>
        ) : (
          <div className="space-y-5">
            <section className="ui-surface p-5" aria-label="Session overview">
              <div className="flex items-center gap-2.5">
                <CalendarDays className="h-4 w-4 text-faint" aria-hidden />
                <div>
                  <h3 className="ui-heading text-base">Session Overview</h3>
                  <p className="ui-subtle mt-0.5 text-xs tnum">
                    {selected?.startedAt || selected?.started_at
                      ? new Date(selected.startedAt || selected.started_at || '').toLocaleString()
                      : 'No timestamp available'}
                  </p>
                </div>
              </div>

              <dl className="mt-4 grid grid-cols-1 gap-x-4 gap-y-4 sm:grid-cols-2">
                <div>
                  <dt className="text-2xs font-semibold uppercase tracking-[0.12em] text-faint">{t('common.status')}</dt>
                  <dd className="mt-1">
                    {selected?.status === 'completed' ? (
                      <Badge variant="success">
                        <Check className="h-3 w-3" aria-hidden />
                        {t('dash.completed')}
                      </Badge>
                    ) : (
                      <Badge variant="neutral">{selected?.status || 'Unknown'}</Badge>
                    )}
                  </dd>
                </div>
                <div>
                  <dt className="text-2xs font-semibold uppercase tracking-[0.12em] text-faint">Messages</dt>
                  <dd className="tnum mt-1 text-sm text-ink">
                    {selected?.messageCount || selected?.message_count || 0} messages
                  </dd>
                </div>
                {sessionDetails?.summary && (
                  <>
                    <div>
                      <dt className="text-2xs font-semibold uppercase tracking-[0.12em] text-faint">{t('queue.complaint')}</dt>
                      <dd className="mt-1 text-sm text-ink">
                        {sessionDetails.summary.chief_complaint || sessionDetails.summary.chiefComplaint || 'Not captured'}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-2xs font-semibold uppercase tracking-[0.12em] text-faint">Duration</dt>
                      <dd className="mt-1 text-sm text-ink">{sessionDetails.summary.duration || 'Not captured'}</dd>
                    </div>
                    <div>
                      <dt className="text-2xs font-semibold uppercase tracking-[0.12em] text-faint">Severity</dt>
                      <dd className="mt-1 text-sm text-ink">{sessionDetails.summary.severity || 'Not specified'}</dd>
                    </div>
                    <div>
                      <dt className="text-2xs font-semibold uppercase tracking-[0.12em] text-faint">Symptoms</dt>
                      <dd className="mt-1 text-sm text-ink">
                        {Array.isArray(sessionDetails.summary.symptoms) && sessionDetails.summary.symptoms.length > 0
                          ? sessionDetails.summary.symptoms.join(', ')
                          : 'None recorded'}
                      </dd>
                    </div>
                  </>
                )}
              </dl>
            </section>

            <section className="ui-surface p-5" aria-label="Conversation timeline">
              <h3 className="ui-heading text-base">Conversation Timeline</h3>
              <div className="mt-4 max-h-[46vh] space-y-3 overflow-y-auto pr-1">
                {(sessionDetails?.messages || []).map((message) => (
                  <div
                    key={message.id}
                    className={`flex ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}
                  >
                    <div
                      className={`max-w-[82%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                        message.role === 'user'
                          ? 'rounded-br-sm bg-brand-soft text-ink'
                          : 'rounded-bl-sm border border-line bg-surface text-ink shadow-xs'
                      }`}
                    >
                      {message.content}
                    </div>
                  </div>
                ))}
              </div>
            </section>

            {sessionDetails?.clinicalReasoning && (
              <section
                className="ui-surface border-accent/40 bg-accent-soft/40 p-5"
                aria-label="Doctor's diagnosis and treatment plan"
              >
                <div className="flex items-center gap-2.5">
                  <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-accent-soft text-accent">
                    <Stethoscope className="h-4 w-4" aria-hidden />
                  </span>
                  <h3 className="ui-heading text-base">Doctor&rsquo;s Diagnosis &amp; Treatment Plan</h3>
                </div>

                {sessionDetails.clinicalReasoning.differentialDiagnosis &&
                  sessionDetails.clinicalReasoning.differentialDiagnosis.length > 0 && (
                    <div className="mt-4">
                      <p className="text-2xs font-semibold uppercase tracking-[0.12em] text-accent">
                        Diagnosis
                      </p>
                      <ul className="mt-2 list-disc space-y-1.5 pl-5">
                        {sessionDetails.clinicalReasoning.differentialDiagnosis.map((diagnosis: string, idx: number) => (
                          <li key={idx} className="text-sm text-ink">
                            {diagnosis}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                {sessionDetails.clinicalReasoning.diagnosticPlan && (
                  <div className="mt-4">
                    <p className="text-2xs font-semibold uppercase tracking-[0.12em] text-accent">
                      Treatment Plan
                    </p>
                    <div className="mt-2 rounded-md border border-accent/30 bg-surface p-3">
                      <p className="whitespace-pre-wrap text-sm text-ink">
                        {sessionDetails.clinicalReasoning.diagnosticPlan}
                      </p>
                    </div>
                  </div>
                )}

                {sessionDetails.clinicalReasoning.finalNotes && (
                  <div className="mt-4">
                    <p className="text-2xs font-semibold uppercase tracking-[0.12em] text-accent">
                      Doctor&rsquo;s Notes
                    </p>
                    <div className="mt-2 rounded-md border border-accent/30 bg-surface p-3">
                      <p className="whitespace-pre-wrap text-sm text-ink">
                        {sessionDetails.clinicalReasoning.finalNotes}
                      </p>
                    </div>
                  </div>
                )}

                {sessionDetails.clinicalReasoning.approvedAt && (
                  <p className="ui-subtle mt-4 text-xs tnum">
                    Approved on {new Date(sessionDetails.clinicalReasoning.approvedAt).toLocaleString()}
                  </p>
                )}
              </section>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
