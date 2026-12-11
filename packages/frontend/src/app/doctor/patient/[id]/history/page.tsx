'use client';

import { useParams, useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import {
  Activity,
  ArrowLeft,
  ClipboardList,
  FileText,
  LogOut,
  Stethoscope,
  TriangleAlert,
} from 'lucide-react';
import { AuthGuard, useAuth } from '@/lib/auth';
import { useI18n } from '@/lib/i18n';
import {
  AppShell,
  PageHeader,
} from '@/components/common';
import { Badge, Button, EmptyState, Skeleton } from '@/components/ui';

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
}

interface VitalRecord {
  id: string;
  recordedAt?: string;
  recorded_at?: string;
  bloodPressureSystolic?: number;
  bloodPressureDiastolic?: number;
  heartRate?: number;
  temperatureFahrenheit?: number;
  oxygenSaturation?: number;
  flaggedAbnormal?: boolean;
  flagged_abnormal?: boolean;
}

type StatusVariant = 'neutral' | 'success' | 'warning' | 'danger' | 'info';

const priorityVariant = (priority?: string): StatusVariant => {
  if (priority === 'emergency') return 'danger';
  if (priority === 'urgent') return 'warning';
  return 'neutral';
};

function PatientHistoryContent() {
  const { token, logout } = useAuth();
  const { t } = useI18n();
  const router = useRouter();
  const params = useParams();
  const patientId = params.id as string;

  const { data: historyData, isLoading } = useQuery({
    queryKey: ['patient-full-history', patientId],
    enabled: !!token && !!patientId,
    queryFn: async () => {
      const response = await fetch(`/api/doctor/patient/${patientId}/history`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!response.ok) throw new Error('Failed to load patient history');
      return response.json();
    },
  });

  const encounters = historyData?.data?.completedEncounters || [];
  const vitalsHistory = historyData?.data?.vitalsHistory || [];

  return (
    <AppShell tone="doctor">
      <PageHeader
        title={t('history.pageTitle')}
        subtitle={t('history.pageSubtitle')}
        actions={
          <div className="flex items-center gap-2">
            <Button variant="secondary" icon={ArrowLeft} onClick={() => router.back()}>
              {t('common.back')}
            </Button>
            <Button variant="secondary" icon={LogOut} onClick={logout}>
              {t('nav.logout')}
            </Button>
          </div>
        }
      />

      {isLoading ? (
        <div className="space-y-4">
          <Skeleton className="h-32 w-full" />
          <Skeleton className="h-32 w-full" />
          <Skeleton className="h-32 w-full" />
        </div>
      ) : encounters.length === 0 ? (
        <EmptyState
          icon={FileText}
          title={t('history.noEncounters')}
          description={t('history.noEncountersDesc')}
        />
      ) : (
        <div className="space-y-6">
          <div className="ui-surface p-5">
            <h2 className="ui-heading mb-4 flex items-center gap-2 text-lg">
              <ClipboardList className="h-5 w-5 text-faint" aria-hidden />
              {t('history.encounters', { count: encounters.length })}
            </h2>

            <ol className="space-y-4">
              {encounters.map((encounter: Encounter) => (
                <li
                  key={encounter.sessionId}
                  className="rounded-lg border border-line bg-surface p-4"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-sm font-semibold text-ink">
                      {new Date(encounter.completedAt).toLocaleDateString('en-US', {
                        year: 'numeric',
                        month: 'long',
                        day: 'numeric',
                      })}
                    </h3>
                    {encounter.priority && (
                      <Badge variant={priorityVariant(encounter.priority)}>
                        {encounter.priority}
                      </Badge>
                    )}
                  </div>

                  <p className="mt-1 text-xs text-soft">
                    <span className="tnum">{t('history.durationMin', { count: encounter.durationMinutes ?? 0 })}</span>
                    {encounter.doctorName && ` · ${t('history.doctorLabel', { name: encounter.doctorName })}`}
                    {encounter.nurseName && ` · ${t('dash.nurseLabel', { name: encounter.nurseName })}`}
                  </p>

                  {encounter.summary && (
                    <dl className="mt-4 space-y-3">
                      <div>
                        <dt className="text-2xs font-semibold uppercase tracking-[0.12em] text-faint">
                          {t('queue.complaint')}
                        </dt>
                        <dd className="mt-0.5 text-sm text-ink">
                          {encounter.summary.chiefComplaint}
                        </dd>
                      </div>

                      {encounter.summary.symptoms && encounter.summary.symptoms.length > 0 && (
                        <div>
                          <dt className="text-2xs font-semibold uppercase tracking-[0.12em] text-faint">
                            {t('common.symptoms')}
                          </dt>
                          <dd className="mt-0.5 text-sm text-ink">
                            {encounter.summary.symptoms.join(', ')}
                          </dd>
                        </div>
                      )}

                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <dt className="text-2xs font-semibold uppercase tracking-[0.12em] text-faint">
                            {t('history.duration')}
                          </dt>
                          <dd className="mt-0.5 text-sm text-ink">
                            {encounter.summary.duration}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-2xs font-semibold uppercase tracking-[0.12em] text-faint">
                            {t('history.severity')}
                          </dt>
                          <dd className="mt-0.5 text-sm text-ink">
                            {encounter.summary.severity}
                          </dd>
                        </div>
                      </div>
                    </dl>
                  )}

                  {encounter.clinicalReasoning && (
                    <div className="mt-4 rounded-md bg-accent-soft/60 p-4">
                      <p className="flex items-center gap-1.5 text-2xs font-semibold uppercase tracking-[0.12em] text-accent">
                        <Stethoscope className="h-3.5 w-3.5" aria-hidden />
                        {t('history.clinicalAssessment')}
                      </p>

                      {encounter.clinicalReasoning.differentialDiagnosis && (
                        <div className="mt-3">
                          <p className="text-xs font-semibold text-ink">
                            {t('history.diffDiagnosis')}
                          </p>
                          <ul className="mt-1.5 space-y-1">
                            {encounter.clinicalReasoning.differentialDiagnosis.map((dx: string, idx: number) => (
                              <li key={idx} className="flex items-start gap-2 text-sm text-soft">
                                <span aria-hidden className="mt-2 h-1 w-1 shrink-0 rounded-full bg-accent" />
                                {dx}
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}

                      {encounter.clinicalReasoning.diagnosticPlan && (
                        <div className="mt-3">
                          <p className="text-xs font-semibold text-ink">
                            {t('history.treatmentPlan')}
                          </p>
                          <p className="mt-0.5 text-sm leading-relaxed text-soft">
                            {encounter.clinicalReasoning.diagnosticPlan}
                          </p>
                        </div>
                      )}

                      {encounter.clinicalReasoning.finalNotes && (
                        <div className="mt-3">
                          <p className="text-xs font-semibold text-ink">
                            {t('review.notes')}
                          </p>
                          <p className="mt-0.5 text-sm leading-relaxed text-soft">
                            {encounter.clinicalReasoning.finalNotes}
                          </p>
                        </div>
                      )}
                    </div>
                  )}
                </li>
              ))}
            </ol>
          </div>

          {vitalsHistory.length > 0 && (
            <div className="ui-surface p-5">
              <h2 className="ui-heading mb-4 flex items-center gap-2 text-lg">
                <Activity className="h-5 w-5 text-faint" aria-hidden />
                {t('history.vitalsHistoryCount', { count: vitalsHistory.length })}
              </h2>

              <ol className="space-y-3">
                {vitalsHistory.map((vital: VitalRecord) => (
                  <li
                    key={vital.id}
                    className="rounded-lg border border-line bg-surface p-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="tnum text-sm font-semibold text-ink">
                        {new Date(vital.recordedAt || vital.recorded_at || '').toLocaleDateString()}
                      </p>
                      {(vital.flaggedAbnormal || vital.flagged_abnormal) && (
                        <Badge variant="danger">
                          <TriangleAlert className="h-3 w-3" aria-hidden />
                          {t('history.abnormalDetected')}
                        </Badge>
                      )}
                    </div>
                    <div className="mt-2 grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
                      {vital.bloodPressureSystolic && (
                        <p>
                          <span className="text-faint">{t('vitals.bpAbbr')}:</span>{' '}
                          <span className="tnum font-semibold text-ink">
                            {vital.bloodPressureSystolic}/{vital.bloodPressureDiastolic}
                          </span>
                        </p>
                      )}
                      {vital.heartRate && (
                        <p>
                          <span className="text-faint">{t('vitals.hrAbbr')}:</span>{' '}
                          <span className="tnum font-semibold text-ink">{vital.heartRate}</span>
                        </p>
                      )}
                      {vital.temperatureFahrenheit && (
                        <p>
                          <span className="text-faint">{t('vitals.tempAbbr')}:</span>{' '}
                          <span className="tnum font-semibold text-ink">
                            {vital.temperatureFahrenheit}°F
                          </span>
                        </p>
                      )}
                      {vital.oxygenSaturation && (
                        <p>
                          <span className="text-faint">{t('vitals.spo2')}:</span>{' '}
                          <span className="tnum font-semibold text-ink">
                            {vital.oxygenSaturation}%
                          </span>
                        </p>
                      )}
                    </div>
                  </li>
                ))}
              </ol>
            </div>
          )}
        </div>
      )}
    </AppShell>
  );
}

export default function PatientHistoryPage() {
  return (
    <AuthGuard>
      <PatientHistoryContent />
    </AuthGuard>
  );
}
