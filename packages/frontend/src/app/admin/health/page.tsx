'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { PageHeader, StatTile } from '@/components/common';
import { Button } from '@/components/ui';
import { RefreshCw, Trash2 } from 'lucide-react';
import { useI18n } from '@/lib/i18n';

interface HealthStatus {
  apiConnected: boolean;
  lastSuccessfulRequest: string;
  avgResponseTime: number;
  consecutiveFailures: number;
  version: string;
  deployedAt: string;
  // Timestamp of the last health check; used instead of Date.now() during
  // render so the component stays pure.
  checkedAt: number;
}

export default function SystemHealthPage() {
  const router = useRouter();
  const { t } = useI18n();
  const [health, setHealth] = useState<HealthStatus>(() => ({
    apiConnected: true,
    lastSuccessfulRequest: new Date().toISOString(),
    avgResponseTime: 0,
    consecutiveFailures: 0,
    version: '1.0.0',
    deployedAt: new Date().toISOString(),
    checkedAt: Date.now(),
  }));

  useEffect(() => {
    const checkHealth = async () => {
      const start = Date.now();
      try {
        const response = await fetch('/api/health', { headers: { Authorization: `Bearer ${localStorage.getItem('token')}` } });
        const responseTime = Date.now() - start;

        if (response.ok) {
          const data = await response.json();
          setHealth((prev) => ({
            ...prev,
            apiConnected: true,
            avgResponseTime: responseTime,
            consecutiveFailures: 0,
            lastSuccessfulRequest: new Date().toISOString(),
            version: data.version || prev.version,
            deployedAt: data.deployedAt || prev.deployedAt,
            checkedAt: Date.now(),
          }));
          return;
        }
      } catch {
        // handled below
      }

      setHealth((prev) => ({
        ...prev,
        apiConnected: false,
        consecutiveFailures: prev.consecutiveFailures + 1,
        checkedAt: Date.now(),
      }));
    };

    void checkHealth();
    const interval = setInterval(checkHealth, 10000);
    return () => clearInterval(interval);
  }, []);

  const unhealthy = !health.apiConnected || health.consecutiveFailures >= 3;

  return (
    <>
      <PageHeader
        title={t('admin.systemHealth')}
        subtitle={t('admin.healthDesc')}
        badge={t('admin.infraMonitor')}
        actions={
          <Button variant="secondary" icon={RefreshCw} onClick={() => window.location.reload()}>
            {t('common.refresh')}
          </Button>
        }
      />

      {unhealthy ? (
        <div role="alert" className="mb-5 rounded-lg border border-danger/40 bg-danger-soft p-4 text-sm font-medium text-danger">
          {t('admin.connectivityWarn')}
        </div>
      ) : null}

      <div className="mb-5 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
        <StatTile label={t('admin.apiStatus')} value={health.apiConnected ? t('admin.connected') : t('admin.disconnected')} trend={t('admin.liveConnection')} tone={health.apiConnected ? 'success' : 'danger'} />
        <StatTile label={t('admin.responseTime')} value={`${health.avgResponseTime}ms`} trend={t('admin.recentAverage')} tone={health.avgResponseTime > 5000 ? 'warning' : 'default'} />
        <StatTile label={t('admin.consecFailures')} value={health.consecutiveFailures} trend={t('admin.rollingCounter')} tone={health.consecutiveFailures > 0 ? 'warning' : 'default'} />
        <StatTile label={t('admin.version')} value={health.version} trend={process.env.NODE_ENV === 'production' ? t('admin.production') : t('admin.development')} />
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <section className="ui-surface p-5">
          <h3 className="ui-heading text-base">{t('admin.runtimeDetails')}</h3>
          <dl className="mt-3 divide-y divide-line text-sm">
            <div className="flex justify-between gap-4 py-2"><dt className="text-soft">{t('admin.lastSuccessReq')}</dt><dd className="tnum font-medium text-ink">{new Date(health.lastSuccessfulRequest).toLocaleString()}</dd></div>
            <div className="flex justify-between gap-4 py-2"><dt className="text-soft">{t('admin.deployTime')}</dt><dd className="tnum font-medium text-ink">{new Date(health.deployedAt).toLocaleString()}</dd></div>
            <div className="flex justify-between gap-4 py-2"><dt className="text-soft">{t('admin.uptime')}</dt><dd className="tnum font-medium text-ink">{Math.floor((health.checkedAt - new Date(health.deployedAt).getTime()) / (1000 * 60 * 60))}h</dd></div>
          </dl>
        </section>

        <section className="ui-surface p-5">
          <h3 className="ui-heading text-base">{t('admin.quickActions')}</h3>
          <div className="mt-4 flex flex-wrap gap-2">
            <Button icon={RefreshCw} onClick={() => window.location.reload()}>{t('admin.reloadPage')}</Button>
            <Button
              variant="secondary"
              icon={Trash2}
              onClick={() => {
                localStorage.clear();
                router.push('/login');
              }}
            >
              {t('admin.clearCacheLogout')}
            </Button>
          </div>
        </section>
      </div>
    </>
  );
}
