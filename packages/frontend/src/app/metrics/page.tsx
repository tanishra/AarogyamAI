'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { MetricsAPI } from '@/lib/api/services/metrics';
import ConsultationMetrics from '@/components/metrics/ConsultationMetrics';
import ActiveUserMetrics from '@/components/metrics/ActiveUserMetrics';
import AIAcceptanceChart from '@/components/metrics/AIAcceptanceChart';
import PreparationTimeChart from '@/components/metrics/PreparationTimeChart';
import QuestionnaireCompletionChart from '@/components/metrics/QuestionnaireCompletionChart';
import { AuthGuard } from '@/lib/auth/AuthGuard';
import { RoleGuard } from '@/lib/auth/RoleGuard';
import { Navigation } from '@/components/Navigation';
import { AppShell, PageHeader, SkeletonBlock } from '@/components/common';
import { Button, Select } from '@/components/ui';
import { RefreshCw } from 'lucide-react';
import { useI18n } from '@/lib/i18n';

type TimePeriod = 'daily' | 'weekly' | 'monthly';

function MetricsPage() {
  const { t } = useI18n();
  const [timePeriod, setTimePeriod] = useState<TimePeriod>('daily');
  const [autoRefresh, setAutoRefresh] = useState(true);

  const { data: summary, isLoading, error, refetch } = useQuery({
    queryKey: ['metrics', 'dashboard-summary'],
    queryFn: () => MetricsAPI.getDashboardSummary(),
    refetchInterval: autoRefresh ? 60000 : false,
    staleTime: 60000,
  });

  const header = (
    <PageHeader
      title={t('admin.cardMetrics')}
      subtitle={t('admin.metricsDesc')}
      badge={t('admin.analyticsWorkspace')}
      actions={
        <>
          <div className="w-36">
            <Select
              aria-label={t('common.filter')}
              value={timePeriod}
              onChange={(e) => setTimePeriod(e.target.value as TimePeriod)}
            >
              <option value="daily">{t('admin.daily')}</option>
              <option value="weekly">{t('admin.weekly')}</option>
              <option value="monthly">{t('admin.monthly')}</option>
            </Select>
          </div>
          <label className="flex h-10 items-center gap-2 rounded-md border border-line bg-surface px-3 text-sm text-soft">
            <input
              type="checkbox"
              checked={autoRefresh}
              onChange={(e) => setAutoRefresh(e.target.checked)}
              className="ui-focus-ring h-4 w-4 accent-brand"
            />
            {t('admin.autoRefresh')}
          </label>
          <Button variant="secondary" icon={RefreshCw} onClick={() => refetch()}>
            {t('common.refresh')}
          </Button>
        </>
      }
    />
  );

  if (isLoading) {
    return (
      <>
        <Navigation />
        <AppShell>
          {header}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <SkeletonBlock rows={4} />
            <SkeletonBlock rows={4} />
            <SkeletonBlock rows={4} />
            <SkeletonBlock rows={4} />
          </div>
        </AppShell>
      </>
    );
  }

  if (error) {
    return (
      <>
        <Navigation />
        <AppShell>
          {header}
          <div role="alert" className="ui-surface border-danger/40 bg-danger-soft p-5">
            <h3 aria-level={2} className="font-semibold text-danger">{t('admin.metricsErrorTitle')}</h3>
            <p className="mt-2 text-sm text-danger">
              {error instanceof Error ? error.message : t('admin.metricsLoadFailed')}
            </p>
            <Button variant="secondary" onClick={() => refetch()} className="mt-4">{t('common.retry')}</Button>
          </div>
        </AppShell>
      </>
    );
  }

  return (
    <>
      <Navigation />
      <AppShell>
        {header}

        {summary?.lastUpdated ? (
          <p className="ui-chip tnum mb-4 w-fit">{t('admin.lastUpdated', { time: new Date(summary.lastUpdated).toLocaleString() })}</p>
        ) : null}

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          <ConsultationMetrics data={summary?.consultations} period={timePeriod} />
          <ActiveUserMetrics data={summary?.activeUsers} />
          <AIAcceptanceChart data={summary?.aiAcceptance} period={timePeriod} />
          <PreparationTimeChart data={summary?.preparationTime as never} period={timePeriod} />
          <div className="lg:col-span-2"><QuestionnaireCompletionChart data={summary?.questionnaireCompletion} /></div>
        </div>
      </AppShell>
    </>
  );
}

export default function MetricsPageWithAuth() {
  return (
    <AuthGuard>
      <RoleGuard allowedRoles={['Administrator']}>
        <MetricsPage />
      </RoleGuard>
    </AuthGuard>
  );
}
