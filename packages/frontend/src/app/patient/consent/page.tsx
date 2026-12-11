'use client';

import Link from 'next/link';
import { useMemo } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, CircleAlert, Download, FileCheck2, Loader2, LogOut, ShieldCheck } from 'lucide-react';
import { RoleGuard, useAuth } from '@/lib/auth';
import { useI18n } from '@/lib/i18n';
import { AppShell, PageHeader } from '@/components/common';
import { Badge, Button, EmptyState, Skeleton } from '@/components/ui';
import { StatCard } from '@/components/patient/StatCard';

interface ConsentRecord {
  id: string;
  consent_type: string;
  status: 'active' | 'withdrawn' | 'expired';
  data_categories: string[];
  processing_purposes: string[];
  granted_at: string;
  expires_at?: string | null;
  withdrawn_at?: string | null;
}

const STATUS_VARIANT: Record<ConsentRecord['status'], 'success' | 'danger' | 'warning'> = {
  active: 'success',
  withdrawn: 'danger',
  expired: 'warning',
};

function PatientConsentContent() {
  const { token, logout } = useAuth();
  const { t } = useI18n();
  const queryClient = useQueryClient();

  const { data, isLoading, error: loadError } = useQuery({
    queryKey: ['patient-consent'],
    enabled: !!token,
    queryFn: async () => {
      const response = await fetch('/api/patient/consent', {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (!response.ok) {
        throw new Error('Failed to load consent records');
      }

      const payload = await response.json();
      return (payload?.data || []) as ConsentRecord[];
    },
  });

  const withdrawMutation = useMutation({
    mutationFn: async (consentId: string) => {
      const response = await fetch('/api/patient/consent/withdraw', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ consentId }),
      });

      if (!response.ok) {
        const err = await response.json().catch(() => ({}));
        throw new Error(err?.message || 'Unable to withdraw consent');
      }

      return response.json();
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['patient-consent'] });
    },
  });

  const records = useMemo<ConsentRecord[]>(() => data || [], [data]);
  const activeCount = useMemo(() => records.filter((item) => item.status === 'active').length, [records]);
  const pendingAction = withdrawMutation.isPending ? 1 : 0;

  return (
    <AppShell tone="patient">
      <PageHeader
        title={t('consent.title')}
        subtitle="Manage permissions for clinical data processing and AI-assisted workflows"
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

      <div className="mb-5 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard label="Total Records" value={records.length} hint="Tracked permissions" icon={FileCheck2} />
        <StatCard
          label="Active"
          value={activeCount}
          hint="Currently valid"
          icon={ShieldCheck}
          tone={activeCount > 0 ? 'success' : 'default'}
        />
        <StatCard label="Actions in Progress" value={pendingAction} hint="Withdrawal requests" icon={Loader2} />
      </div>

      {isLoading ? (
        <div className="space-y-3">
          <Skeleton className="h-36 w-full" />
          <Skeleton className="h-36 w-full" />
        </div>
      ) : loadError ? (
        <div
          role="alert"
          className="ui-surface flex items-start gap-2.5 border-danger/40 bg-danger-soft/60 p-4 text-sm text-danger"
        >
          <CircleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
          <span>{loadError instanceof Error ? loadError.message : 'Failed to load consent records'}</span>
        </div>
      ) : records.length === 0 ? (
        <EmptyState
          icon={FileCheck2}
          title="No consent records"
          description="Your consent records will appear here once created by onboarding workflows."
        />
      ) : (
        <div className="space-y-4">
          {records.map((record) => (
            <article key={record.id} className="ui-surface p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex items-start gap-3">
                  <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-surface-muted text-soft">
                    <FileCheck2 className="h-5 w-5" aria-hidden />
                  </span>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="ui-heading text-base">{record.consent_type}</h2>
                      <Badge variant={STATUS_VARIANT[record.status]} dot>
                        {record.status}
                      </Badge>
                    </div>
                    <dl className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-xs">
                      <div className="flex gap-1.5">
                        <dt className="text-faint">{t('consent.granted')}:</dt>
                        <dd className="tnum text-soft">{new Date(record.granted_at).toLocaleString()}</dd>
                      </div>
                      {record.expires_at ? (
                        <div className="flex gap-1.5">
                          <dt className="text-faint">Expires:</dt>
                          <dd className="tnum text-soft">{new Date(record.expires_at).toLocaleDateString()}</dd>
                        </div>
                      ) : null}
                    </dl>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <Button variant="secondary" size="sm" icon={Download} onClick={() => window.print()}>
                    Download
                  </Button>
                  <Button
                    variant="danger"
                    size="sm"
                    onClick={() => withdrawMutation.mutate(record.id)}
                    disabled={record.status !== 'active' || withdrawMutation.isPending}
                  >
                    {withdrawMutation.isPending ? t('common.loading') : t('consent.withdraw')}
                  </Button>
                </div>
              </div>

              <div className="mt-4 grid grid-cols-1 gap-4 border-t border-line pt-4 md:grid-cols-2">
                <div>
                  <p className="text-2xs font-semibold uppercase tracking-[0.12em] text-faint">Data Categories</p>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {(record.data_categories || []).map((category) => (
                      <Badge key={category} variant="info">
                        {category}
                      </Badge>
                    ))}
                  </div>
                </div>
                <div>
                  <p className="text-2xs font-semibold uppercase tracking-[0.12em] text-faint">Processing Purposes</p>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {(record.processing_purposes || []).map((purpose) => (
                      <Badge key={purpose} variant="accent">
                        {purpose}
                      </Badge>
                    ))}
                  </div>
                </div>
              </div>

              {record.withdrawn_at ? (
                <p className="mt-4 flex items-center gap-2 rounded-md border border-danger/30 bg-danger-soft/60 px-3 py-2 text-xs font-medium text-danger">
                  <CircleAlert className="h-4 w-4 shrink-0" aria-hidden />
                  {t('consent.withdrawn')}: {new Date(record.withdrawn_at).toLocaleString()}
                </p>
              ) : null}
            </article>
          ))}

          {withdrawMutation.error ? (
            <p role="alert" className="rounded-md border border-danger/40 bg-danger-soft/60 px-3 py-2 text-sm text-danger">
              {(withdrawMutation.error as Error).message}
            </p>
          ) : null}
        </div>
      )}
    </AppShell>
  );
}

export default function PatientConsentPage() {
  return (
    <RoleGuard allowedRoles={['Patient']}>
      <PatientConsentContent />
    </RoleGuard>
  );
}
