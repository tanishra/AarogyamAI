'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { ConsentAPI } from '@/lib/api/services/consent';
import { useI18n } from '@/lib/i18n';
import { Badge, Button, Input, Select } from '@/components/ui';
import { SkeletonBlock } from '@/components/common';
import type { DataAccessRequest } from '@/lib/api/types';

type StatusVariant = 'warning' | 'success' | 'neutral';

export default function DataAccessRequestList() {
  const { t } = useI18n();
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [fulfillingId, setFulfillingId] = useState<string | null>(null);
  const [responseUrl, setResponseUrl] = useState('');
  const queryClient = useQueryClient();

  // Fetch data access requests
  const { data: requests = [], isLoading, error, dataUpdatedAt } = useQuery({
    queryKey: ['data-access-requests', statusFilter],
    queryFn: () =>
      ConsentAPI.getDataAccessRequests(
        statusFilter !== 'all' ? (statusFilter as DataAccessRequest['status']) : undefined
      ),
    refetchInterval: 30000,
  });

  // Fulfill request mutation
  const fulfillRequest = useMutation({
    mutationFn: ({ id, url }: { id: string; url: string }) =>
      ConsentAPI.fulfillDataAccessRequest(id, url),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['data-access-requests'] });
      setFulfillingId(null);
      setResponseUrl('');
    },
  });

  const handleFulfill = (id: string) => {
    if (!responseUrl.trim()) {
      alert(t('consent.enterResponseUrl'));
      return;
    }
    fulfillRequest.mutate({ id, url: responseUrl });
  };

  const getRequestTypeLabel = (type: string) => {
    switch (type) {
      case 'data_copy':
        return t('consent.typeDataCopy');
      case 'data_correction':
        return t('consent.typeDataCorrection');
      case 'data_deletion':
        return t('consent.typeDataDeletion');
      default:
        return type;
    }
  };

  const getStatusVariant = (status: string): StatusVariant => {
    switch (status) {
      case 'pending':
        return 'warning';
      case 'fulfilled':
        return 'success';
      default:
        return 'neutral';
    }
  };

  // Uses the query's last-fetch timestamp rather than Date.now() so render
  // stays pure; requests refetch every 30s, keeping the check fresh.
  const isOverdue = (submittedAt: string) => {
    const hoursSinceSubmission =
      (dataUpdatedAt - new Date(submittedAt).getTime()) / (1000 * 60 * 60);
    return hoursSinceSubmission > 72;
  };

  if (isLoading) {
    return <SkeletonBlock rows={5} />;
  }

  if (error) {
    return (
      <div role="alert" className="ui-surface border-danger/40 bg-danger-soft p-4">
        <h3 className="font-semibold text-danger">{t('consent.accessLoadError')}</h3>
        <p className="mt-2 text-danger">
          {error instanceof Error ? error.message : t('consent.accessLoadFailed')}
        </p>
      </div>
    );
  }

  const pendingRequests = requests.filter((r) => r.status === 'pending');
  const overdueRequests = pendingRequests.filter((r) => isOverdue(r.submittedAt));

  return (
    <div className="space-y-6">
      {/* Header with Warning */}
      <div className="ui-surface p-5">
        <h3 className="ui-heading mb-4 text-lg">{t('consent.accessRequests')}</h3>

        <div className="mb-4 flex flex-wrap items-end gap-4">
          <Select
            label={t('common.filterByStatus')}
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="w-48"
          >
            <option value="all">{t('common.allStatuses')}</option>
            <option value="pending">{t('admin.statusPending')}</option>
            <option value="fulfilled">{t('consent.fulfilled')}</option>
          </Select>
          <span className="ui-subtle tnum pb-2 text-sm">
            {t('consent.requestsFound', { count: requests.length, plural: requests.length !== 1 ? 's' : '' })}
          </span>
        </div>

        {/* Overdue Warning */}
        {overdueRequests.length > 0 && (
          <div role="alert" className="rounded-lg border border-danger/40 bg-danger-soft p-4">
            <p className="font-medium text-danger">
              {t('consent.overdueWarn', { count: overdueRequests.length, plural: overdueRequests.length !== 1 ? 's' : '' })}
            </p>
          </div>
        )}
      </div>

      {/* Success Message */}
      {fulfillRequest.isSuccess && (
        <div role="status" aria-live="polite" className="rounded-lg border border-success/40 bg-success-soft p-4">
          <p className="font-medium text-success">
            {t('consent.fulfillSuccess')}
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
                  {t('consent.requestType')}
                </th>
                <th scope="col" className="px-4 py-3 text-left text-2xs font-semibold uppercase tracking-wide text-faint">
                  {t('consent.scope')}
                </th>
                <th scope="col" className="px-4 py-3 text-left text-2xs font-semibold uppercase tracking-wide text-faint">
                  {t('common.submissionDate')}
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
              {requests.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-12 text-center text-sm text-faint">
                    {t('consent.noAccessRequests')}
                  </td>
                </tr>
              ) : (
                requests.map((request) => {
                  const overdue = request.status === 'pending' && isOverdue(request.submittedAt);

                  return (
                    <tr
                      key={request.id}
                      className={`transition-colors duration-fast hover:bg-surface-muted/60 ${overdue ? 'bg-danger-soft/50' : ''}`}
                    >
                      <td className="whitespace-nowrap px-4 py-3">
                        <div className="text-sm font-medium text-ink">
                          {request.patientName}
                        </div>
                        <div className="font-mono text-xs text-faint">{request.patientId}</div>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-sm text-ink">
                        {getRequestTypeLabel(request.requestType)}
                      </td>
                      <td className="max-w-xs truncate px-4 py-3 text-sm text-ink">
                        {request.requestedScope}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">
                        <div className="tnum text-sm text-ink">
                          {new Date(request.submittedAt).toLocaleDateString()}
                        </div>
                        {overdue && (
                          <div className="text-xs font-medium text-danger">{t('consent.overdue')}</div>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">
                        <Badge variant={getStatusVariant(request.status)} dot>
                          {request.status}
                        </Badge>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-sm">
                        {request.status === 'pending' ? (
                          fulfillingId === request.id ? (
                            <div className="w-56 space-y-2">
                              <Input
                                type="url"
                                value={responseUrl}
                                onChange={(e) => setResponseUrl(e.target.value)}
                                placeholder="https://..."
                              />
                              <div className="flex gap-2">
                                <Button
                                  size="sm"
                                  onClick={() => handleFulfill(request.id)}
                                  loading={fulfillRequest.isPending}
                                >
                                  {fulfillRequest.isPending ? t('common.saving') : t('common.submit')}
                                </Button>
                                <Button
                                  variant="secondary"
                                  size="sm"
                                  onClick={() => {
                                    setFulfillingId(null);
                                    setResponseUrl('');
                                  }}
                                  disabled={fulfillRequest.isPending}
                                >
                                  {t('common.cancel')}
                                </Button>
                              </div>
                            </div>
                          ) : (
                            <button
                              onClick={() => setFulfillingId(request.id)}
                              className="ui-focus-ring rounded-md font-medium text-success transition-colors duration-fast hover:text-success"
                            >
                              {t('consent.fulfillRequest')}
                            </button>
                          )
                        ) : (
                          <div className="text-sm text-faint">
                            <div className="tnum">{t('consent.fulfilledAt', { date: new Date(request.fulfilledAt!).toLocaleDateString() })}</div>
                            {request.responseDocumentUrl && (
                              <a
                                href={request.responseDocumentUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="ui-focus-ring rounded-md text-xs text-brand transition-colors duration-fast hover:text-brand-strong"
                              >
                                {t('consent.viewDocument')}
                              </a>
                            )}
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
