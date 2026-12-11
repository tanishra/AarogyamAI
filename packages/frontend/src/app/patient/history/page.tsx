'use client';

import Link from 'next/link';
import { useMemo, useState, type ReactNode } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import {
  ArrowLeft,
  CircleAlert,
  ClipboardCheck,
  FileText,
  HeartPulse,
  LogOut,
  Pill,
  TriangleAlert,
} from 'lucide-react';
import { AppShell, PageHeader } from '@/components/common';
import { Badge, Button, EmptyState, Skeleton, Textarea } from '@/components/ui';
import { StatCard } from '@/components/patient/StatCard';
import { RoleGuard, useAuth } from '@/lib/auth';
import { useI18n } from '@/lib/i18n';

interface MedicalHistoryPayload {
  sessionId: string | null;
  medicalHistory: string[];
  currentMedications: string[];
  allergies: string[];
  familyHistory: string[];
  socialHistory: Record<string, unknown>;
  lastUpdated: string | null;
}

interface EncounterConsideration {
  conditionName?: string;
  likelihood?: string;
  urgency?: string;
  explanation?: string;
  doctorNotes?: string;
}

interface Encounter {
  sessionId: string;
  completedAt: string;
  priority?: string;
  durationMinutes?: number;
  doctorName?: string;
  nurseName?: string;
  summary?: {
    chiefComplaint?: string;
    symptoms?: string[];
    duration?: string;
    severity?: string;
  };
  clinicalReasoning?: {
    differentialDiagnosis?: string[];
    diagnosticPlan?: string;
    finalNotes?: string;
  };
  considerations?: EncounterConsideration[];
}

function asLines(value: string[]): string {
  return value.join('\n');
}

function parseLines(value: string): string[] {
  return value
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);
}

const PRIORITY_VARIANT: Record<string, 'danger' | 'warning' | 'neutral'> = {
  emergency: 'danger',
  urgent: 'warning',
};

const LIKELIHOOD_VARIANT: Record<string, 'danger' | 'warning' | 'neutral'> = {
  high: 'danger',
  moderate: 'warning',
};

const URGENCY_VARIANT: Record<string, 'danger' | 'info' | 'neutral'> = {
  urgent: 'danger',
  routine: 'info',
};

function FieldLabel({ children }: { children: ReactNode }) {
  return (
    <p className="text-2xs font-semibold uppercase tracking-[0.12em] text-faint">{children}</p>
  );
}

function HistoryListItem({ children }: { children: ReactNode }) {
  return (
    <li className="rounded-md border border-line bg-surface-muted px-3 py-2 text-sm text-ink">
      {children}
    </li>
  );
}

function PatientHistoryContent() {
  const { token, logout } = useAuth();
  const { t } = useI18n();
  const [isEditing, setIsEditing] = useState(false);
  const [viewMode, setViewMode] = useState<'profile' | 'encounters'>('profile');
  const [formState, setFormState] = useState({
    medicalHistory: '',
    currentMedications: '',
    allergies: '',
    familyHistory: '',
  });

  const { data, isLoading, error: historyError, refetch } = useQuery({
    queryKey: ['patient-medical-history'],
    enabled: !!token,
    queryFn: async () => {
      const response = await fetch('/api/patient/medical-history', {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (!response.ok) {
        throw new Error('Failed to load medical history');
      }

      const payload = await response.json();
      return payload?.data as MedicalHistoryPayload;
    },
  });

  const { data: encountersData, isLoading: encountersLoading, error: encountersError } = useQuery({
    queryKey: ['patient-encounters'],
    enabled: !!token && viewMode === 'encounters',
    queryFn: async () => {
      const response = await fetch('/api/patient/encounters', {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (!response.ok) {
        throw new Error('Failed to load encounters');
      }

      const result = await response.json();
      return result;
    },
  });

  const updateMutation = useMutation({
    mutationFn: async () => {
      const response = await fetch('/api/patient/medical-history', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          medicalHistory: parseLines(formState.medicalHistory),
          currentMedications: parseLines(formState.currentMedications),
          allergies: parseLines(formState.allergies),
          familyHistory: parseLines(formState.familyHistory),
        }),
      });

      if (!response.ok) {
        const err = await response.json().catch(() => ({}));
        throw new Error(err?.message || 'Failed to save history');
      }

      return response.json();
    },
    onSuccess: async () => {
      setIsEditing(false);
      await refetch();
    },
  });

  const populated = useMemo(() => {
    if (!data) return null;
    return {
      medicalHistory: data.medicalHistory || [],
      currentMedications: data.currentMedications || [],
      allergies: data.allergies || [],
      familyHistory: data.familyHistory || [],
      lastUpdated: data.lastUpdated,
    };
  }, [data]);

  const startEditing = () => {
    if (!populated) return;
    setFormState({
      medicalHistory: asLines(populated.medicalHistory),
      currentMedications: asLines(populated.currentMedications),
      allergies: asLines(populated.allergies),
      familyHistory: asLines(populated.familyHistory),
    });
    setIsEditing(true);
  };

  return (
    <AppShell tone="patient">
      <PageHeader
        title="Medical History"
        subtitle="Review and maintain your structured clinical background for faster consults"
        badge="Patient"
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Link href="/patient/dashboard">
              <Button variant="secondary" icon={ArrowLeft}>Back to Dashboard</Button>
            </Link>
            <Button variant="secondary" icon={LogOut} onClick={logout}>{t('nav.logout')}</Button>
          </div>
        }
      />

      <div className="mb-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Conditions" value={populated?.medicalHistory.length || 0} hint="Known conditions" icon={HeartPulse} />
        <StatCard label="Medications" value={populated?.currentMedications.length || 0} hint="Current prescriptions" icon={Pill} />
        <StatCard
          label="Allergies"
          value={populated?.allergies.length || 0}
          hint="Safety-critical"
          icon={TriangleAlert}
          tone={(populated?.allergies.length || 0) > 0 ? 'warning' : 'default'}
        />
        <StatCard
          label="Completed Visits"
          value={encountersData?.data?.count || 0}
          hint="Clinical encounters"
          icon={ClipboardCheck}
        />
      </div>

      <div className="mb-5 flex gap-2">
        <Button
          variant={viewMode === 'profile' ? 'primary' : 'secondary'}
          icon={FileText}
          onClick={() => setViewMode('profile')}
        >
          Medical Profile
        </Button>
        <Button
          variant={viewMode === 'encounters' ? 'primary' : 'secondary'}
          icon={ClipboardCheck}
          onClick={() => setViewMode('encounters')}
        >
          Visit History
        </Button>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <Skeleton className="h-72 w-full" />
          <Skeleton className="h-72 w-full" />
        </div>
      ) : viewMode === 'encounters' ? (
        encountersLoading ? (
          <div className="space-y-4">
            <Skeleton className="h-32 w-full" />
            <Skeleton className="h-32 w-full" />
            <Skeleton className="h-32 w-full" />
          </div>
        ) : encountersError ? (
          <div
            role="alert"
            className="ui-surface flex items-start gap-2.5 border-danger/40 bg-danger-soft/60 p-4 text-sm text-danger"
          >
            <CircleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
            <span>{encountersError instanceof Error ? encountersError.message : 'Failed to load encounters'}</span>
          </div>
        ) : !encountersData?.data?.encounters || encountersData.data.encounters.length === 0 ? (
          <EmptyState
            icon={ClipboardCheck}
            title="No completed visits"
            description="Your completed clinical encounters will appear here after your doctor approves the treatment plan."
          />
        ) : (
          <div className="space-y-4">
            {encountersData.data.encounters.map((encounter: Encounter) => {
              return (
              <article
                key={encounter.sessionId}
                className="ui-surface p-5"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex-1">
                    <div className="flex flex-wrap items-center gap-3">
                      <h3 className="ui-heading text-base">
                        {new Date(encounter.completedAt).toLocaleDateString('en-US', {
                          year: 'numeric',
                          month: 'long',
                          day: 'numeric',
                        })}
                      </h3>
                      {encounter.priority && (
                        <Badge variant={PRIORITY_VARIANT[encounter.priority] || 'neutral'} dot>
                          {encounter.priority}
                        </Badge>
                      )}
                    </div>

                    <p className="ui-subtle mt-1 text-sm tnum">
                      Duration: {encounter.durationMinutes} minutes
                      {encounter.doctorName && ` • Doctor: ${encounter.doctorName}`}
                      {encounter.nurseName && ` • Nurse: ${encounter.nurseName}`}
                    </p>

                    {encounter.summary && (
                      <dl className="mt-4 space-y-3">
                        <div>
                          <dt>
                            <FieldLabel>{t('queue.complaint')}</FieldLabel>
                          </dt>
                          <dd className="mt-1 text-sm text-ink">
                            {encounter.summary.chiefComplaint}
                          </dd>
                        </div>

                        {encounter.summary.symptoms && encounter.summary.symptoms.length > 0 && (
                          <div>
                            <dt>
                              <FieldLabel>Symptoms</FieldLabel>
                            </dt>
                            <dd className="mt-1 text-sm text-ink">
                              {encounter.summary.symptoms.join(', ')}
                            </dd>
                          </div>
                        )}
                      </dl>
                    )}

                    {encounter.clinicalReasoning && (
                      <div className="mt-4 rounded-md border border-brand/25 bg-brand-soft/40 p-4">
                        <p className="text-2xs font-semibold uppercase tracking-[0.12em] text-brand-strong">
                          Treatment Plan
                        </p>

                        {encounter.clinicalReasoning.differentialDiagnosis && encounter.clinicalReasoning.differentialDiagnosis.length > 0 && (
                          <div className="mt-3">
                            <p className="text-xs font-semibold text-soft">
                              Diagnosis
                            </p>
                            <ul className="mt-1.5 list-disc space-y-1 pl-5">
                              {encounter.clinicalReasoning.differentialDiagnosis.map((dx: string, idx: number) => (
                                <li key={idx} className="text-sm text-ink">
                                  {dx}
                                </li>
                              ))}
                            </ul>
                          </div>
                        )}

                        {encounter.clinicalReasoning.diagnosticPlan && (
                          <div className="mt-3">
                            <p className="text-xs font-semibold text-soft">
                              Treatment Plan
                            </p>
                            <p className="mt-1 whitespace-pre-wrap text-sm text-ink">
                              {encounter.clinicalReasoning.diagnosticPlan}
                            </p>
                          </div>
                        )}

                        {encounter.clinicalReasoning.finalNotes && (
                          <div className="mt-3">
                            <p className="text-xs font-semibold text-soft">
                              Doctor&rsquo;s Notes
                            </p>
                            <p className="mt-1 whitespace-pre-wrap text-sm text-ink">
                              {encounter.clinicalReasoning.finalNotes}
                            </p>
                          </div>
                        )}
                      </div>
                    )}

                    {encounter.considerations && encounter.considerations.length > 0 && (
                      <div className="mt-4 rounded-md border border-accent/40 bg-accent-soft/40 p-4">
                        <p className="text-2xs font-semibold uppercase tracking-[0.12em] text-accent">
                          Clinical Assessment
                        </p>
                        <div className="mt-3 space-y-3">
                          {encounter.considerations.map((consideration, idx: number) => (
                            <div key={idx} className="rounded-md border border-accent/30 bg-surface p-3">
                              <div className="flex flex-wrap items-start justify-between gap-2">
                                <p className="text-sm font-semibold text-ink">
                                  {consideration.conditionName}
                                </p>
                                <div className="flex gap-1.5">
                                  {consideration.likelihood && (
                                    <Badge variant={LIKELIHOOD_VARIANT[consideration.likelihood] || 'neutral'}>
                                      {consideration.likelihood}
                                    </Badge>
                                  )}
                                  {consideration.urgency && (
                                    <Badge variant={URGENCY_VARIANT[consideration.urgency] || 'neutral'}>
                                      {consideration.urgency}
                                    </Badge>
                                  )}
                                </div>
                              </div>
                              {consideration.explanation && (
                                <p className="ui-subtle mt-2 text-xs">
                                  {consideration.explanation}
                                </p>
                              )}
                              {consideration.doctorNotes && (
                                <div className="mt-2 rounded-md border border-brand/25 bg-brand-soft/40 p-2">
                                  <p className="text-2xs font-semibold uppercase tracking-[0.12em] text-brand-strong">Doctor&rsquo;s Notes</p>
                                  <p className="mt-1 text-xs text-ink">{consideration.doctorNotes}</p>
                                </div>
                              )}
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </article>
            );
            })}
          </div>
        )
      ) : historyError ? (
        <div
          role="alert"
          className="ui-surface flex items-start gap-2.5 border-danger/40 bg-danger-soft/60 p-4 text-sm text-danger"
        >
          <CircleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
          <span>{historyError instanceof Error ? historyError.message : 'Failed to load medical history'}</span>
        </div>
      ) : !populated ? (
        <EmptyState
          icon={FileText}
          title="No history found"
          description="Complete your first intake chat to initialize your medical history profile."
        />
      ) : (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          <section className="ui-surface p-5" aria-label="Clinical summary">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-soft text-brand">
                  <HeartPulse className="h-4 w-4" aria-hidden />
                </span>
                <h2 className="ui-heading text-lg">Clinical Summary</h2>
              </div>
              {!isEditing ? (
                <Button variant="secondary" size="sm" onClick={startEditing}>{t('common.edit')}</Button>
              ) : (
                <div className="flex items-center gap-2">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setIsEditing(false)}
                    disabled={updateMutation.isPending}
                  >
                    {t('common.cancel')}
                  </Button>
                  <Button
                    size="sm"
                    onClick={() => updateMutation.mutate()}
                    disabled={updateMutation.isPending}
                  >
                    {updateMutation.isPending ? t('common.loading') : t('common.save')}
                  </Button>
                </div>
              )}
            </div>

            {!isEditing ? (
              <div className="space-y-5">
                <div>
                  <FieldLabel>Past Medical History</FieldLabel>
                  <ul className="mt-2 space-y-2">
                    {(populated.medicalHistory.length ? populated.medicalHistory : ['No known conditions added']).map((item) => (
                      <HistoryListItem key={item}>{item}</HistoryListItem>
                    ))}
                  </ul>
                </div>

                <div>
                  <FieldLabel>Current Medications</FieldLabel>
                  <ul className="mt-2 space-y-2">
                    {(populated.currentMedications.length ? populated.currentMedications : ['No medications listed']).map((item) => (
                      <HistoryListItem key={item}>{item}</HistoryListItem>
                    ))}
                  </ul>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <Textarea
                  label="Past Medical History"
                  rows={5}
                  value={formState.medicalHistory}
                  onChange={(event) => setFormState((prev) => ({ ...prev, medicalHistory: event.target.value }))}
                  placeholder="One item per line"
                />
                <Textarea
                  label="Current Medications"
                  rows={5}
                  value={formState.currentMedications}
                  onChange={(event) => setFormState((prev) => ({ ...prev, currentMedications: event.target.value }))}
                  placeholder="One item per line"
                />
              </div>
            )}
          </section>

          <section className="ui-surface p-5" aria-label="Safety profile">
            <div className="flex items-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-warning-soft text-warning">
                <TriangleAlert className="h-4 w-4" aria-hidden />
              </span>
              <div>
                <h2 className="ui-heading text-lg">Safety Profile</h2>
                <p className="ui-subtle mt-0.5 text-sm">Keep high-risk details current so the care team can triage safely.</p>
              </div>
            </div>

            {!isEditing ? (
              <div className="mt-5 space-y-5">
                <div>
                  <FieldLabel>Allergies</FieldLabel>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {(populated.allergies.length ? populated.allergies : ['No allergies recorded']).map((item) => (
                      <Badge key={item} variant="warning">
                        {item}
                      </Badge>
                    ))}
                  </div>
                </div>
                <div>
                  <FieldLabel>Family History</FieldLabel>
                  <ul className="mt-2 space-y-2">
                    {(populated.familyHistory.length ? populated.familyHistory : ['No family history listed']).map((item) => (
                      <HistoryListItem key={item}>{item}</HistoryListItem>
                    ))}
                  </ul>
                </div>
              </div>
            ) : (
              <div className="mt-4 space-y-4">
                <Textarea
                  label="Allergies"
                  rows={4}
                  value={formState.allergies}
                  onChange={(event) => setFormState((prev) => ({ ...prev, allergies: event.target.value }))}
                  placeholder="One item per line"
                />
                <Textarea
                  label="Family History"
                  rows={4}
                  value={formState.familyHistory}
                  onChange={(event) => setFormState((prev) => ({ ...prev, familyHistory: event.target.value }))}
                  placeholder="One item per line"
                />
              </div>
            )}

            {updateMutation.error ? (
              <p role="alert" className="mt-4 rounded-md border border-danger/40 bg-danger-soft/60 px-3 py-2 text-sm text-danger">
                {(updateMutation.error as Error).message}
              </p>
            ) : null}
          </section>
        </div>
      )}
    </AppShell>
  );
}

export default function PatientHistoryPage() {
  return (
    <RoleGuard allowedRoles={['Patient']}>
      <PatientHistoryContent />
    </RoleGuard>
  );
}
