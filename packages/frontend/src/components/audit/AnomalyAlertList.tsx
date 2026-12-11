'use client';

import { useRef, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { ShieldAlert, ShieldCheck } from 'lucide-react';
import { AuditLogAPI } from '@/lib/api/services/auditLog';
import { useI18n } from '@/lib/i18n';
import { showToast } from '@/lib/notifications/toast';
import { useFocusTrap } from '@/lib/useFocusTrap';
import { Badge, Button, EmptyState } from '@/components/ui';
import { SkeletonBlock } from '@/components/common';

interface AnomalyAlert {
  id: string;
  userId: string;
  userName: string;
  userRole: string;
  triggerCondition: string;
  timestamp: string;
  details: {
    recordCount?: number;
    timeWindow?: string;
    accessTime?: string;
  };
  acknowledged: boolean;
  acknowledgedBy?: string;
  acknowledgedAt?: string;
}

export default function AnomalyAlertList() {
  const { t } = useI18n();
  const queryClient = useQueryClient();
  const [selectedAlert, setSelectedAlert] = useState<AnomalyAlert | null>(null);
  const ackDialogRef = useRef<HTMLDivElement>(null);
  useFocusTrap(ackDialogRef, selectedAlert !== null);

  // Fetch anomaly alerts
  const { data, isLoading, error } = useQuery({
    queryKey: ['anomaly-alerts'],
    queryFn: () => AuditLogAPI.getAnomalyAlerts(),
    refetchInterval: 30000, // Refresh every 30 seconds
  });

  // Acknowledge mutation
  const acknowledgeMutation = useMutation({
    mutationFn: (alertId: string) => AuditLogAPI.acknowledgeAnomaly(alertId),
    onSuccess: () => {
      showToast(t('audit.alertAcked'), 'success');
      queryClient.invalidateQueries({ queryKey: ['anomaly-alerts'] });
      setSelectedAlert(null);
    },
    onError: (error) => {
      showToast(
        error instanceof Error ? error.message : t('audit.ackFailed'),
        'error'
      );
    },
  });

  const alerts: AnomalyAlert[] = Array.isArray(data) ? (data as AnomalyAlert[]) : [];
  const unacknowledgedCount = alerts.filter((a) => !a.acknowledged).length;

  if (isLoading) {
    return <SkeletonBlock rows={5} />;
  }

  if (error) {
    return (
      <div role="alert" className="ui-surface border-danger/40 bg-danger-soft p-4">
        <h3 aria-level={2} className="font-semibold text-danger">{t('audit.alertsLoadError')}</h3>
        <p className="mt-2 text-danger">
          {error instanceof Error ? error.message : t('audit.alertsLoadFailed')}
        </p>
      </div>
    );
  }

  return (
    <>
      {/* Alert Banner */}
      {unacknowledgedCount > 0 && (
        <div role="alert" className="mb-6 rounded-lg border border-danger/40 bg-danger-soft p-4">
          <div className="flex items-center gap-3">
            <ShieldAlert aria-hidden className="h-6 w-6 shrink-0 text-danger" />
            <div>
              <h3 aria-level={2} className="font-semibold text-danger">
                {t('audit.unacked', { count: unacknowledgedCount, plural: unacknowledgedCount > 1 ? 'ies' : 'y' })}
              </h3>
              <p className="mt-1 text-sm text-danger">
                {t('audit.unackedDesc')}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Alerts List */}
      <div className="ui-surface overflow-hidden">
        <div className="border-b border-line p-5">
          <h3 aria-level={2} className="ui-heading text-lg">{t('admin.anomalyAlerts')}</h3>
          <p className="ui-subtle tnum mt-1 text-sm">
            {t('audit.totalAlerts', { count: alerts.length, plural: alerts.length !== 1 ? 's' : '', unacked: unacknowledgedCount })}
          </p>
        </div>

        <div className="divide-y divide-line">
          {alerts.length === 0 ? (
            <EmptyState
              icon={ShieldCheck}
              title={t('audit.noAnomalies')}
              description={t('audit.noAnomaliesDesc')}
            />
          ) : (
            alerts.map((alert) => (
              <div
                key={alert.id}
                className={`p-5 transition-colors duration-fast hover:bg-surface-muted/60 ${
                  !alert.acknowledged ? 'bg-danger-soft/50' : ''
                }`}
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="flex-1">
                    <div className="mb-2 flex items-center gap-3">
                      {!alert.acknowledged && (
                        <Badge variant="danger">{t('audit.newBadge')}</Badge>
                      )}
                      <h4 aria-level={3} className="ui-heading text-sm">
                        {alert.triggerCondition}
                      </h4>
                    </div>

                    <div className="mb-3 grid grid-cols-2 gap-4 text-sm">
                      <div>
                        <span className="text-faint">{t('admin.user')}:</span>
                        <span className="ml-2 font-medium text-ink">
                          {alert.userName} ({alert.userRole})
                        </span>
                      </div>
                      <div>
                        <span className="text-faint">{t('audit.detected')}</span>
                        <span className="tnum ml-2 text-ink">
                          {new Date(alert.timestamp).toLocaleString()}
                        </span>
                      </div>
                    </div>

                    {/* Details */}
                    <div className="rounded-md bg-surface-sunken p-3 text-sm">
                      {alert.details.recordCount && (
                        <div>
                          <span className="text-soft">{t('audit.recordsAccessed')}</span>
                          <span className="tnum ml-2 font-medium text-ink">
                            {alert.details.recordCount}
                          </span>
                        </div>
                      )}
                      {alert.details.timeWindow && (
                        <div>
                          <span className="text-soft">{t('audit.timeWindow')}</span>
                          <span className="ml-2 font-medium text-ink">
                            {alert.details.timeWindow}
                          </span>
                        </div>
                      )}
                      {alert.details.accessTime && (
                        <div>
                          <span className="text-soft">{t('audit.accessTime')}</span>
                          <span className="ml-2 font-medium text-ink">
                            {alert.details.accessTime}
                          </span>
                        </div>
                      )}
                    </div>

                    {/* Acknowledgment Info */}
                    {alert.acknowledged && (
                      <div className="mt-3 text-sm text-soft">
                        {t('audit.ackedBy', {
                          name: alert.acknowledgedBy ?? '',
                          date: alert.acknowledgedAt ? new Date(alert.acknowledgedAt).toLocaleString() : '',
                        })}
                      </div>
                    )}
                  </div>

                  {/* Actions */}
                  {!alert.acknowledged && (
                    <Button
                      size="sm"
                      onClick={() => setSelectedAlert(alert)}
                    >
                      {t('alerts.acknowledge')}
                    </Button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Acknowledgment Confirmation Dialog */}
      {selectedAlert && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-4">
          <div
            ref={ackDialogRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="anomaly-ack-dialog-title"
            className="ui-surface w-full max-w-md"
          >
            <div className="border-b border-line px-6 py-4">
              <h3 id="anomaly-ack-dialog-title" aria-level={2} className="ui-heading text-lg">{t('audit.ackTitle')}</h3>
            </div>

            <div className="px-6 py-4">
              <p className="ui-subtle mb-4 text-sm">
                {t('audit.ackConfirm')}
              </p>
              <div className="rounded-md bg-surface-sunken p-3 text-sm">
                <div className="mb-2 font-medium text-ink">
                  {selectedAlert.triggerCondition}
                </div>
                <div className="text-soft">
                  {t('admin.user')}: {selectedAlert.userName} ({selectedAlert.userRole})
                </div>
                <div className="tnum text-soft">
                  {t('audit.detected')} {new Date(selectedAlert.timestamp).toLocaleString()}
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-3 border-t border-line px-6 py-4">
              <Button
                variant="secondary"
                onClick={() => setSelectedAlert(null)}
                disabled={acknowledgeMutation.isPending}
                autoFocus
              >
                {t('common.cancel')}
              </Button>
              <Button
                onClick={() => acknowledgeMutation.mutate(selectedAlert.id)}
                loading={acknowledgeMutation.isPending}
              >
                {acknowledgeMutation.isPending
                  ? t('alerts.acknowledging')
                  : t('alerts.acknowledge')}
              </Button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
