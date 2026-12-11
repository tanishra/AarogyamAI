'use client';

import Link from 'next/link';
import { useMemo } from 'react';
import { useParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { Activity, ArrowLeft, History, LogOut, TriangleAlert } from 'lucide-react';
import { RoleGuard, useAuth } from '@/lib/auth';
import { useI18n } from '@/lib/i18n';
import { AppShell, PageHeader } from '@/components/common';
import { Badge, Button, EmptyState, Skeleton } from '@/components/ui';
import { NurseStatCard } from '@/components/nurse/NurseStatCard';

interface NurseHistoryResponse {
  patient?: { id: string; name: string; email: string };
  summary?: {
    chief_complaint?: string;
    symptoms?: string[];
    medical_history?: string[];
    current_medications?: string[];
    allergies?: string[];
    updated_at?: string;
  } | null;
  recentSessions?: Array<{
    id: string;
    status: string;
    started_at: string;
    emergency_detected: boolean;
    duration_minutes?: number;
  }>;
}

interface VitalsHistoryItem {
  id: string;
  blood_pressure_systolic?: number;
  blood_pressure_diastolic?: number;
  heart_rate?: number;
  temperature_fahrenheit?: number;
  oxygen_saturation?: number;
  respiratory_rate?: number;
  flagged_abnormal?: boolean;
  recorded_at: string;
}

function NursePatientHistoryContent() {
  const { token, logout } = useAuth();
  const { t } = useI18n();
  const params = useParams<{ id: string }>();
  const patientId = params.id;

  const { data, isLoading } = useQuery({
    queryKey: ['nurse-patient-history', patientId],
    enabled: !!token && !!patientId,
    queryFn: async () => {
      const [historyRes, vitalsRes] = await Promise.all([
        fetch(`/api/nurse/patient/${patientId}/history`, {
          headers: { Authorization: `Bearer ${token}` },
        }),
        fetch(`/api/nurse/patient/${patientId}/vitals-history`, {
          headers: { Authorization: `Bearer ${token}` },
        }),
      ]);

      if (!historyRes.ok) throw new Error('Failed to load patient history');
      if (!vitalsRes.ok) throw new Error('Failed to load vitals history');

      const historyPayload = await historyRes.json();
      const vitalsPayload = await vitalsRes.json();

      return {
        history: (historyPayload?.data || {}) as NurseHistoryResponse,
        vitalsHistory: (vitalsPayload?.data || []) as VitalsHistoryItem[],
      };
    },
  });

  const history = data?.history;
  const vitalsHistory = useMemo<VitalsHistoryItem[]>(
    () => data?.vitalsHistory || [],
    [data?.vitalsHistory]
  );

  const abnormalCount = useMemo(
    () => vitalsHistory.filter((item) => Boolean(item.flagged_abnormal)).length,
    [vitalsHistory]
  );

  return (
    <AppShell tone="nurse">
      <PageHeader
        title={t('history.nurseTitle')}
        subtitle={t('history.nurseSubtitle')}
        badge={t('dash.nurseFallback')}
        actions={
          <div className="flex items-center gap-2">
            <Link href="/nurse/dashboard">
              <Button variant="secondary" icon={ArrowLeft}>{t('common.backToDashboard')}</Button>
            </Link>
            <Button variant="secondary" icon={LogOut} onClick={logout}>{t('nav.logout')}</Button>
          </div>
        }
      />

      <section className="ui-surface mb-6 flex items-start gap-4 p-5">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-accent-soft text-accent">
          <History className="h-6 w-6" aria-hidden />
        </span>
        <div>
          <h2 className="ui-heading text-lg">{t('history.nurseHero')}</h2>
          <p className="ui-subtle mt-1 max-w-2xl text-sm">{t('history.nurseHeroDesc')}</p>
        </div>
      </section>

      <div className="mb-6 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <NurseStatCard
          label={t('history.recentSessions')}
          value={history?.recentSessions?.length || 0}
          hint={t('history.last10')}
          icon={History}
        />
        <NurseStatCard label={t('history.vitalsRecords')} value={vitalsHistory.length} hint={t('history.last20')} icon={Activity} />
        <NurseStatCard
          label={t('history.abnormalFlags')}
          value={abnormalCount}
          hint={t('history.needsAttention')}
          icon={TriangleAlert}
          tone={abnormalCount > 0 ? 'warning' : 'default'}
        />
      </div>

      {isLoading ? (
        <div className="space-y-3">
          <Skeleton className="h-52 w-full" />
          <Skeleton className="h-72 w-full" />
        </div>
      ) : !history?.patient ? (
        <EmptyState title={t('history.patientNotFound')} description={t('history.patientNotFoundDesc')} />
      ) : (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <section className="space-y-5 lg:col-span-5">
            <div className="ui-surface p-5">
              <h2 className="ui-heading text-lg">{t('history.patientSummary')}</h2>
              <p className="ui-subtle mt-1 text-sm">{history.patient.name} • {history.patient.email}</p>

              <div className="mt-4 space-y-3">
                <div className="rounded-lg border border-line bg-surface-muted p-3">
                  <p className="text-2xs font-semibold uppercase tracking-[0.12em] text-faint">{t('queue.complaint')}</p>
                  <p className="mt-1 text-sm text-ink">{history.summary?.chief_complaint || t('common.notCaptured')}</p>
                </div>
                <div className="rounded-lg border border-line bg-surface-muted p-3">
                  <p className="text-2xs font-semibold uppercase tracking-[0.12em] text-faint">{t('common.symptoms')}</p>
                  <p className="mt-1 text-sm text-ink">{history.summary?.symptoms?.join(', ') || t('common.notCaptured')}</p>
                </div>
                <div className="rounded-lg border border-warning/50 bg-warning-soft p-3">
                  <p className="flex items-center gap-1.5 text-2xs font-semibold uppercase tracking-[0.12em] text-warning">
                    <TriangleAlert className="h-3.5 w-3.5" aria-hidden />
                    {t('common.allergies')}
                  </p>
                  <p className="mt-1 text-sm font-medium text-ink">
                    {history.summary?.allergies?.join(', ') || t('common.noAllergies')}
                  </p>
                </div>
                <div className="rounded-lg border border-line bg-surface-muted p-3">
                  <p className="text-2xs font-semibold uppercase tracking-[0.12em] text-faint">{t('history.currentMeds')}</p>
                  <p className="mt-1 text-sm text-ink">{history.summary?.current_medications?.join(', ') || t('history.notListed')}</p>
                </div>
              </div>
            </div>

            <div className="ui-surface p-5">
              <h3 className="ui-heading text-base">{t('history.recentIntake')}</h3>
              <div className="mt-3 space-y-2">
                {(history.recentSessions || []).map((session) => (
                  <div
                    key={session.id}
                    className="rounded-lg border border-line bg-surface-muted px-3 py-2 text-sm"
                  >
                    <p className="tnum font-semibold text-ink">{new Date(session.started_at).toLocaleString()}</p>
                    <p className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-soft">
                      <span>{session.status}</span>
                      {session.emergency_detected ? (
                        <span className="inline-flex items-center gap-1 font-semibold text-danger">
                          <TriangleAlert className="h-3 w-3" aria-hidden />
                          {t('queue.emergencyDetected')}
                        </span>
                      ) : null}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </section>

          <section className="ui-surface p-5 lg:col-span-7">
            <h2 className="ui-heading text-lg">{t('history.vitalsHistory')}</h2>
            <p className="ui-subtle mt-1 text-sm">{t('history.trendDesc')}</p>

            {vitalsHistory.length === 0 ? (
              <EmptyState
                icon={Activity}
                title={t('vitals.noneRecorded')}
                description={t('history.vitalsAppearDesc')}
                className="mt-4 border-dashed shadow-none"
              />
            ) : (
              <div className="mt-4 overflow-x-auto">
                <table className="min-w-full divide-y divide-line text-sm">
                  <thead>
                    <tr className="text-left text-2xs font-semibold uppercase tracking-[0.12em] text-faint">
                      <th className="px-2 py-2">{t('history.recorded')}</th>
                      <th className="px-2 py-2">{t('vitals.bpAbbr')}</th>
                      <th className="px-2 py-2">{t('vitals.hrAbbr')}</th>
                      <th className="px-2 py-2">{t('vitals.tempAbbr')}</th>
                      <th className="px-2 py-2">{t('vitals.spo2')}</th>
                      <th className="px-2 py-2">{t('vitals.rrAbbr')}</th>
                      <th className="px-2 py-2">{t('history.flag')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {vitalsHistory.map((item) => (
                      <tr key={item.id} className="transition-colors duration-fast hover:bg-surface-muted">
                        <td className="tnum px-2 py-2 text-soft">{new Date(item.recorded_at).toLocaleString()}</td>
                        <td className="tnum px-2 py-2 text-ink">{item.blood_pressure_systolic || '-'} / {item.blood_pressure_diastolic || '-'}</td>
                        <td className="tnum px-2 py-2 text-ink">{item.heart_rate || '-'}</td>
                        <td className="tnum px-2 py-2 text-ink">{item.temperature_fahrenheit || '-'}</td>
                        <td className="tnum px-2 py-2 text-ink">{item.oxygen_saturation || '-'}</td>
                        <td className="tnum px-2 py-2 text-ink">{item.respiratory_rate || '-'}</td>
                        <td className="px-2 py-2">
                          <Badge variant={item.flagged_abnormal ? 'danger' : 'success'}>
                            {item.flagged_abnormal ? t('history.abnormal') : t('history.normal')}
                          </Badge>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      )}
    </AppShell>
  );
}

export default function NursePatientHistoryPage() {
  return (
    <RoleGuard allowedRoles={['Nurse', 'Administrator']}>
      <NursePatientHistoryContent />
    </RoleGuard>
  );
}
