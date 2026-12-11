'use client';

import { useState } from 'react';
import { Badge, Button, cn } from '@/components/ui';
import { useI18n } from '@/lib/i18n';

interface CriticalAlert {
  id: string;
  vital_name: string;
  vital_value: string;
  severity: 'critical' | 'high' | 'moderate';
  normal_range: string;
  recommended_action: string;
  patient_name?: string;
  created_at: string;
}

interface CriticalAlertBannerProps {
  alerts: CriticalAlert[];
  onAcknowledge: (alertId: string) => Promise<void>;
}

const SEVERITY_CARD_STYLES: Record<string, string> = {
  critical: 'border-danger/50 bg-danger-soft',
  high: 'border-warning/60 bg-warning-soft',
  moderate: 'border-line bg-surface-muted',
};

const SEVERITY_BADGE_VARIANTS: Record<string, 'danger' | 'warning' | 'info'> = {
  critical: 'danger',
  high: 'warning',
  moderate: 'info',
};

export function CriticalAlertBanner({ alerts, onAcknowledge }: CriticalAlertBannerProps) {
  const { t } = useI18n();
  const [acknowledgingId, setAcknowledgingId] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  if (alerts.length === 0) {
    return null;
  }

  const handleAcknowledge = async (alertId: string) => {
    setAcknowledgingId(alertId);
    try {
      await onAcknowledge(alertId);
    } finally {
      setAcknowledgingId(null);
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <div className="h-2 w-2 animate-soft-pulse rounded-full bg-danger" />
        <h3 aria-level={2} className="text-sm font-semibold uppercase tracking-[0.12em] text-danger">
          {t('alerts.critical', { count: alerts.length })}
        </h3>
      </div>

      {alerts.map((alert) => (
        <div
          key={alert.id}
          role="alert"
          className={cn(
            'rounded-lg border p-4 transition-colors duration-fast',
            SEVERITY_CARD_STYLES[alert.severity] ?? 'border-line bg-surface-muted'
          )}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex-1">
              <div className="mb-2 flex items-center gap-2">
                <Badge variant={SEVERITY_BADGE_VARIANTS[alert.severity] ?? 'neutral'}>
                  {alert.severity}
                </Badge>
                <h4 aria-level={3} className="text-base font-bold text-ink">{alert.vital_name}</h4>
              </div>

              <div className="space-y-1 text-sm text-ink">
                <p>
                  <span className="font-semibold">{t('alerts.value')}</span>{' '}
                  <span className="tnum">{alert.vital_value}</span>
                </p>
                <p>
                  <span className="font-semibold">{t('alerts.normalRange')}</span>{' '}
                  <span className="tnum">{alert.normal_range}</span>
                </p>
                {alert.patient_name && (
                  <p>
                    <span className="font-semibold">{t('queue.patient')}:</span> {alert.patient_name}
                  </p>
                )}
              </div>

              {/* Expandable Recommended Action */}
              <button
                type="button"
                onClick={() => setExpandedId(expandedId === alert.id ? null : alert.id)}
                aria-expanded={expandedId === alert.id}
                aria-controls={`alert-action-${alert.id}`}
                className="ui-focus-ring mt-2 rounded-sm text-sm font-semibold text-brand underline underline-offset-2 hover:text-brand-strong"
              >
                {expandedId === alert.id ? t('alerts.hideAction') : t('alerts.showAction')}
              </button>

              {expandedId === alert.id && (
                <div id={`alert-action-${alert.id}`} className="mt-2 rounded-md border border-line bg-surface/80 p-3">
                  <p className="text-sm font-medium text-ink">{alert.recommended_action}</p>
                </div>
              )}
            </div>

            <Button
              size="sm"
              variant="secondary"
              onClick={() => handleAcknowledge(alert.id)}
              loading={acknowledgingId === alert.id}
              className="shrink-0"
            >
              {acknowledgingId === alert.id ? t('alerts.acknowledging') : t('alerts.acknowledge')}
            </Button>
          </div>

          <p className="tnum mt-3 text-xs text-soft">
            {t('alerts.createdAt', { time: new Date(alert.created_at).toLocaleString() })}
          </p>
        </div>
      ))}
    </div>
  );
}
