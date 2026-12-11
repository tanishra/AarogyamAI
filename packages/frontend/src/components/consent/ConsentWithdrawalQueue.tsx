'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { ConsentAPI } from '@/lib/api/services/consent';
import { useI18n } from '@/lib/i18n';
import { Badge, Button } from '@/components/ui';
import { SkeletonBlock } from '@/components/common';

export default function ConsentWithdrawalQueue() {
  const { t } = useI18n();
  const [processingId, setProcessingId] = useState<string | null>(null);
  const [showConfirm, setShowConfirm] = useState<string | null>(null);
  const queryClient = useQueryClient();

  // Fetch withdrawal requests
  const { data: requests = [], isLoading, error } = useQuery({
    queryKey: ['consent-withdrawal-requests'],
    queryFn: () => ConsentAPI.getWithdrawalRequests(),
    refetchInterval: 30000, // Refresh every 30 seconds
  });

  // Process withdrawal mutation
  const processWithdrawal = useMutation({
    mutationFn: (id: string) => ConsentAPI.processWithdrawal(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['consent-withdrawal-requests'] });
      queryClient.invalidateQueries({ queryKey: ['consent-records'] });
      setShowConfirm(null);
      setProcessingId(null);
    },
  });

  const handleProcess = (id: string) => {
    setProcessingId(id);
    processWithdrawal.mutate(id);
  };

  if (isLoading) {
    return <SkeletonBlock rows={5} />;
  }

  if (error) {
    return (
      <div role="alert" className="ui-surface border-danger/40 bg-danger-soft p-4">
        <h3 className="font-semibold text-danger">{t('consent.withdrawLoadError')}</h3>
        <p className="mt-2 text-danger">
          {error instanceof Error ? error.message : t('consent.withdrawLoadFailed')}
        </p>
      </div>
    );
  }

  const pendingRequests = requests.filter((r) => r.status === 'pending');

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="ui-surface p-5">
        <h3 className="ui-heading text-lg">{t('consent.withdrawQueue')}</h3>
        <p className="ui-subtle tnum mt-1 text-sm">
          {t(pendingRequests.length === 1 ? 'admin.pendingOne' : 'admin.pendingMany', { count: pendingRequests.length })}
        </p>
      </div>

      {/* Success Message */}
      {processWithdrawal.isSuccess && (
        <div role="status" aria-live="polite" className="rounded-lg border border-success/40 bg-success-soft p-4">
          <p className="font-medium text-success">
            {t('consent.withdrawSuccess')}
          </p>
        </div>
      )}

      {/* Requests Table */}
      <div className="ui-surface overflow-hidden">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-line">
            <thead className="bg-surface-muted">
              <tr>
                <th scope="col" className="px-4 py-3 text-left text-2xs font-semibold uppercase tracking-wide text-faint">
                  {t('queue.patient')}
                </th>
                <th scope="col" className="px-4 py-3 text-left text-2xs font-semibold uppercase tracking-wide text-faint">
                  {t('consent.consentId')}
                </th>
                <th scope="col" className="px-4 py-3 text-left text-2xs font-semibold uppercase tracking-wide text-faint">
                  {t('consent.requestDate')}
                </th>
                <th scope="col" className="px-4 py-3 text-left text-2xs font-semibold uppercase tracking-wide text-faint">
                  {t('common.status')}
                </th>
                <th scope="col" className="px-4 py-3 text-left text-2xs font-semibold uppercase tracking-wide text-faint">
                  {t('common.actions')}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {pendingRequests.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-12 text-center text-sm text-faint">
                    {t('consent.noWithdrawals')}
                  </td>
                </tr>
              ) : (
                pendingRequests.map((request) => (
                  <tr key={request.id} className="transition-colors duration-fast hover:bg-surface-muted/60">
                    <td className="whitespace-nowrap px-4 py-3">
                      <div className="text-sm font-medium text-ink">
                        {request.patientName}
                      </div>
                      <div className="font-mono text-xs text-faint">{request.patientId}</div>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 font-mono text-sm text-ink">
                      {request.consentId}
                    </td>
                    <td className="tnum whitespace-nowrap px-4 py-3 text-sm text-ink">
                      {new Date(request.requestedAt).toLocaleString()}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">
                      <Badge variant="warning" dot>{request.status}</Badge>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-sm">
                      {showConfirm === request.id ? (
                        <div className="flex items-center gap-2">
                          <Button
                            variant="danger"
                            size="sm"
                            onClick={() => handleProcess(request.id)}
                            loading={processingId === request.id}
                          >
                            {processingId === request.id ? t('common.processing') : t('common.confirm')}
                          </Button>
                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={() => setShowConfirm(null)}
                            disabled={processingId === request.id}
                          >
                            {t('common.cancel')}
                          </Button>
                        </div>
                      ) : (
                        <button
                          onClick={() => setShowConfirm(request.id)}
                          className="ui-focus-ring rounded-md font-medium text-danger transition-colors duration-fast hover:text-danger"
                        >
                          {t('consent.processWithdrawal')}
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Processed Requests */}
      {requests.filter((r) => r.status === 'processed').length > 0 && (
        <div className="ui-surface p-5">
          <h4 className="ui-heading mb-4 text-base">{t('consent.recentlyProcessed')}</h4>
          <div className="space-y-2">
            {requests
              .filter((r) => r.status === 'processed')
              .slice(0, 5)
              .map((request) => (
                <div
                  key={request.id}
                  className="flex items-center justify-between rounded-md bg-surface-sunken p-3"
                >
                  <div>
                    <p className="text-sm font-medium text-ink">
                      {request.patientName}
                    </p>
                    <p className="tnum text-xs text-faint">
                      {t('consent.processedAt', { date: new Date(request.processedAt!).toLocaleString() })}
                    </p>
                  </div>
                  <Badge variant="success" dot>{t('consent.processed')}</Badge>
                </div>
              ))}
          </div>
        </div>
      )}
    </div>
  );
}
