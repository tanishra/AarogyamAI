'use client';

import Link from 'next/link';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useParams, useSearchParams } from 'next/navigation';
import { Activity, ArrowLeft, ClipboardList, LogOut, TriangleAlert } from 'lucide-react';
import { RoleGuard, useAuth } from '@/lib/auth';
import { useI18n } from '@/lib/i18n';
import { AppShell, PageHeader } from '@/components/common';
import { Button, EmptyState, Skeleton } from '@/components/ui';
import { VitalsEntryForm, VitalsData } from '@/components/nurse/VitalsEntryForm';
import { CriticalAlertBanner } from '@/components/nurse/CriticalAlertBanner';
import { VitalsHistoryDisplay } from '@/components/nurse/VitalsHistoryDisplay';

interface SummaryData {
  patient?: { id: string; name: string; email: string };
  summary?: {
    chiefComplaint?: string;
    symptoms?: string[];
    medicalHistory?: string[];
    allergies?: string[];
  };
}

function NurseVitalsEntryContent() {
  const { token, logout } = useAuth();
  const { t } = useI18n();
  const queryClient = useQueryClient();
  const params = useParams<{ patientId: string }>();
  const searchParams = useSearchParams();
  const sessionId = searchParams.get('sessionId');
  const patientId = params.patientId;

  // Fetch patient summary
  const { data, isLoading } = useQuery({
    queryKey: ['nurse-patient-summary', patientId, sessionId],
    enabled: !!token && !!patientId && !!sessionId,
    queryFn: async () => {
      const response = await fetch(`/api/nurse/patient/${patientId}/summary?sessionId=${sessionId}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!response.ok) throw new Error('Failed to load patient summary');
      const payload = await response.json();
      return payload?.data as SummaryData;
    },
  });

  // Fetch active alerts
  const { data: alertsData, refetch: refetchAlerts } = useQuery({
    queryKey: ['active-alerts'],
    enabled: !!token,
    queryFn: async () => {
      const response = await fetch('/api/nurse/alerts/active', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!response.ok) throw new Error('Failed to load alerts');
      const payload = await response.json();
      return payload?.data || [];
    },
    refetchInterval: 30000, // Refresh every 30 seconds
  });

  // Fetch vitals history
  const { data: vitalsHistory, isLoading: isLoadingHistory } = useQuery({
    queryKey: ['vitals-history', patientId],
    enabled: !!token && !!patientId,
    queryFn: async () => {
      const response = await fetch(`/api/nurse/patient/${patientId}/vitals-history`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!response.ok) throw new Error('Failed to load vitals history');
      const payload = await response.json();
      return payload?.data || [];
    },
  });

  // Submit vitals mutation
  const submitVitalsMutation = useMutation({
    mutationFn: async (vitals: VitalsData) => {
      const response = await fetch(`/api/nurse/patient/${patientId}/vitals`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          patientId,
          sessionId,
          ...vitals,
        }),
      });

      if (!response.ok) {
        const err = await response.json().catch(() => ({}));
        throw new Error(err?.message || 'Failed to submit vitals');
      }

      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['vitals-history', patientId] });
      queryClient.invalidateQueries({ queryKey: ['active-alerts'] });
    },
  });

  // Acknowledge alert mutation
  const acknowledgeAlertMutation = useMutation({
    mutationFn: async (alertId: string) => {
      const response = await fetch(`/api/nurse/alerts/${alertId}/acknowledge`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ notes: '' }),
      });

      if (!response.ok) {
        const err = await response.json().catch(() => ({}));
        throw new Error(err?.message || 'Failed to acknowledge alert');
      }

      return response.json();
    },
    onSuccess: () => {
      refetchAlerts();
    },
  });

  // Mark ready mutation
  const markReadyMutation = useMutation({
    mutationFn: async () => {
      const response = await fetch(`/api/nurse/patient/${patientId}/ready`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ sessionId }),
      });

      if (!response.ok) {
        const err = await response.json().catch(() => ({}));
        throw new Error(err?.message || 'Failed to mark patient ready');
      }

      return response.json();
    },
  });

  if (!sessionId) {
    return (
      <AppShell tone="nurse">
        <EmptyState
          icon={ClipboardList}
          title={t('history.missingSession')}
          description={t('history.missingSessionDescNurse')}
        />
      </AppShell>
    );
  }

  const previousVitals = vitalsHistory && vitalsHistory.length > 0 ? vitalsHistory[0] : null;

  return (
    <AppShell tone="nurse">
      <PageHeader
        title={t('vitals.title')}
        subtitle={t('vitals.pageSubtitle')}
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

      {/* Critical Alerts Banner */}
      {alertsData && alertsData.length > 0 && (
        <div className="mb-5 animate-fade-in">
          <CriticalAlertBanner
            alerts={alertsData}
            onAcknowledge={(alertId) => acknowledgeAlertMutation.mutateAsync(alertId)}
          />
        </div>
      )}

      <section className="ui-surface mb-6 flex items-start gap-4 p-5">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-accent-soft text-accent">
          <Activity className="h-6 w-6" aria-hidden />
        </span>
        <div>
          <h2 className="ui-heading text-lg">{t('vitals.heroTitle')}</h2>
          <p className="ui-subtle mt-1 max-w-2xl text-sm">{t('vitals.heroDesc')}</p>
        </div>
      </section>

      {isLoading ? (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <Skeleton className="h-72 w-full" />
          <Skeleton className="h-72 w-full" />
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          {/* Patient Context */}
          <section className="ui-surface p-5 lg:col-span-4">
            <h2 className="ui-heading text-lg">{t('history.patientContext')}</h2>
            <p className="ui-subtle mt-1 text-sm">{t('history.patientContextDesc')}</p>

            <div className="mt-4 space-y-3">
              <div className="rounded-lg border border-line bg-surface-muted p-3">
                <p className="text-2xs font-semibold uppercase tracking-[0.12em] text-faint">{t('queue.patient')}</p>
                <p className="mt-1 text-sm font-semibold text-ink">{data?.patient?.name || t('queue.patient')}</p>
                <p className="text-xs text-soft">{data?.patient?.email || ''}</p>
              </div>
              <div className="rounded-lg border border-line bg-surface-muted p-3">
                <p className="text-2xs font-semibold uppercase tracking-[0.12em] text-faint">{t('queue.complaint')}</p>
                <p className="mt-1 text-sm text-ink">{data?.summary?.chiefComplaint || t('common.notCaptured')}</p>
              </div>
              <div className="rounded-lg border border-line bg-surface-muted p-3">
                <p className="text-2xs font-semibold uppercase tracking-[0.12em] text-faint">{t('common.symptoms')}</p>
                <p className="mt-1 text-sm text-ink">{data?.summary?.symptoms?.join(', ') || t('common.notCaptured')}</p>
              </div>
              <div className="rounded-lg border border-warning/50 bg-warning-soft p-3">
                <p className="flex items-center gap-1.5 text-2xs font-semibold uppercase tracking-[0.12em] text-warning">
                  <TriangleAlert className="h-3.5 w-3.5" aria-hidden />
                  {t('common.allergies')}
                </p>
                <p className="mt-1 text-sm font-medium text-ink">
                  {data?.summary?.allergies?.join(', ') || t('common.noAllergies')}
                </p>
              </div>
            </div>

            {/* Vitals History */}
            <div className="mt-5 border-t border-line pt-4">
              <VitalsHistoryDisplay vitals={vitalsHistory || []} isLoading={isLoadingHistory} />
            </div>
          </section>

          {/* Vitals Form */}
          <section className="ui-surface p-5 lg:col-span-8">
            <h2 className="ui-heading text-lg">{t('vitals.title')}</h2>
            <p className="ui-subtle mb-4 mt-1 text-sm">{t('vitals.enterHint')}</p>

            <VitalsEntryForm
              patientId={patientId}
              sessionId={sessionId}
              onSubmit={(vitals) => submitVitalsMutation.mutateAsync(vitals)}
              isSubmitting={submitVitalsMutation.isPending}
              previousVitals={previousVitals}
            />

            {submitVitalsMutation.isSuccess && (
              <div
                role="status"
                className="mt-4 rounded-md border border-success/40 bg-success-soft px-4 py-3 text-sm font-medium text-success"
              >
                {t('vitals.saved')}
              </div>
            )}

            {submitVitalsMutation.error && (
              <div
                role="alert"
                className="mt-4 rounded-md border border-danger/40 bg-danger-soft px-4 py-3 text-sm font-medium text-danger"
              >
                {(submitVitalsMutation.error as Error).message}
              </div>
            )}

            {/* Mark Ready Button */}
            <div className="mt-5 border-t border-line pt-5">
              <Button
                onClick={() => markReadyMutation.mutate()}
                loading={markReadyMutation.isPending}
                className="w-full"
              >
                {markReadyMutation.isPending ? t('vitals.markingReady') : t('vitals.markReadyPatient')}
              </Button>

              {markReadyMutation.error && (
                <p
                  role="alert"
                  className="mt-3 rounded-md border border-danger/40 bg-danger-soft px-3 py-2 text-xs font-medium text-danger"
                >
                  {(markReadyMutation.error as Error).message}
                </p>
              )}
            </div>
          </section>
        </div>
      )}
    </AppShell>
  );
}

export default function NurseVitalsEntryPage() {
  return (
    <RoleGuard allowedRoles={['Nurse', 'Administrator']}>
      <NurseVitalsEntryContent />
    </RoleGuard>
  );
}
