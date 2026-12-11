'use client';

import { Fragment, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { ConsentAPI } from '@/lib/api/services/consent';
import { useI18n } from '@/lib/i18n';
import { Badge, Button, Select, Textarea } from '@/components/ui';
import { SkeletonBlock } from '@/components/common';
import type { Grievance } from '@/lib/api/types';

type StatusVariant = 'warning' | 'info' | 'success' | 'danger' | 'neutral';

export default function GrievanceQueue() {
  const { t } = useI18n();
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [expandedRow, setExpandedRow] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [newStatus, setNewStatus] = useState<Grievance['status']>('pending');
  const [dpoNotes, setDpoNotes] = useState('');
  const queryClient = useQueryClient();

  // Fetch grievances
  const { data: grievances = [], isLoading, error } = useQuery({
    queryKey: ['grievances', statusFilter],
    queryFn: () =>
      ConsentAPI.getGrievances(
        statusFilter !== 'all' ? (statusFilter as Grievance['status']) : undefined
      ),
    refetchInterval: 30000,
  });

  // Update grievance mutation
  const updateGrievance = useMutation({
    mutationFn: ({ id, status, notes }: { id: string; status: Grievance['status']; notes?: string }) =>
      ConsentAPI.updateGrievance(id, status, notes),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['grievances'] });
      setEditingId(null);
      setDpoNotes('');
    },
  });

  const handleUpdate = (id: string) => {
    updateGrievance.mutate({ id, status: newStatus, notes: dpoNotes });
  };

  const startEditing = (grievance: Grievance) => {
    setEditingId(grievance.id);
    setNewStatus(grievance.status);
    setDpoNotes(grievance.dpoNotes || '');
  };

  const getStatusVariant = (status: string): StatusVariant => {
    switch (status) {
      case 'pending':
        return 'warning';
      case 'investigating':
        return 'info';
      case 'resolved':
        return 'success';
      case 'escalated':
        return 'danger';
      default:
        return 'neutral';
    }
  };

  if (isLoading) {
    return <SkeletonBlock rows={5} />;
  }

  if (error) {
    return (
      <div role="alert" className="ui-surface border-danger/40 bg-danger-soft p-4">
        <h3 className="font-semibold text-danger">{t('grievance.loadError')}</h3>
        <p className="mt-2 text-danger">
          {error instanceof Error ? error.message : t('grievance.loadFailed')}
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Filters */}
      <div className="ui-surface p-5">
        <h3 className="ui-heading mb-4 text-lg">{t('grievance.management')}</h3>

        <div className="flex flex-wrap items-end gap-4">
          <Select
            label={t('common.filterByStatus')}
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="w-48"
          >
            <option value="all">{t('common.allStatuses')}</option>
            <option value="pending">{t('admin.statusPending')}</option>
            <option value="investigating">{t('admin.statusInvestigating')}</option>
            <option value="resolved">{t('admin.statusResolved')}</option>
            <option value="escalated">{t('admin.statusEscalated')}</option>
          </Select>
          <span className="ui-subtle tnum pb-2 text-sm">
            {t('grievance.found', { count: grievances.length, plural: grievances.length !== 1 ? 's' : '' })}
          </span>
        </div>
      </div>

      {/* Success Message */}
      {updateGrievance.isSuccess && (
        <div role="status" aria-live="polite" className="rounded-lg border border-success/40 bg-success-soft p-4">
          <p className="font-medium text-success">
            {t('grievance.updateSuccess')}
          </p>
        </div>
      )}

      {/* Grievances Table */}
      <div className="ui-surface overflow-hidden">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-line">
            <thead className="bg-surface-muted">
              <tr>
                <th scope="col" className="px-4 py-3 text-left text-2xs font-semibold uppercase tracking-wide text-faint">
                  {t('queue.patient')}
                </th>
                <th scope="col" className="px-4 py-3 text-left text-2xs font-semibold uppercase tracking-wide text-faint">
                  {t('common.submissionDate')}
                </th>
                <th scope="col" className="px-4 py-3 text-left text-2xs font-semibold uppercase tracking-wide text-faint">
                  {t('common.status')}
                </th>
                <th scope="col" className="px-4 py-3 text-left text-2xs font-semibold uppercase tracking-wide text-faint">
                  {t('common.description')}
                </th>
                <th scope="col" className="px-4 py-3 text-left text-2xs font-semibold uppercase tracking-wide text-faint">
                  {t('common.actions')}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {grievances.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-12 text-center text-sm text-faint">
                    {t('grievance.noFound')}
                  </td>
                </tr>
              ) : (
                grievances.map((grievance) => (
                  <Fragment key={grievance.id}>
                    <tr className="transition-colors duration-fast hover:bg-surface-muted/60">
                      <td className="whitespace-nowrap px-4 py-3">
                        <div className="text-sm font-medium text-ink">
                          {grievance.patientName}
                        </div>
                        <div className="font-mono text-xs text-faint">{grievance.patientId}</div>
                      </td>
                      <td className="tnum whitespace-nowrap px-4 py-3 text-sm text-ink">
                        {new Date(grievance.submittedAt).toLocaleDateString()}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">
                        <Badge variant={getStatusVariant(grievance.status)} dot>
                          {grievance.status}
                        </Badge>
                      </td>
                      <td className="max-w-xs truncate px-4 py-3 text-sm text-ink">
                        {grievance.description}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-sm">
                        <button
                          onClick={() =>
                            setExpandedRow(expandedRow === grievance.id ? null : grievance.id)
                          }
                          aria-expanded={expandedRow === grievance.id}
                          aria-controls={`grievance-details-${grievance.id}`}
                          className="ui-focus-ring rounded-md font-medium text-brand transition-colors duration-fast hover:text-brand-strong"
                        >
                          {expandedRow === grievance.id ? t('common.hideDetails') : t('admin.viewDetails')}
                        </button>
                      </td>
                    </tr>

                    {/* Expanded Row */}
                    {expandedRow === grievance.id && (
                      <tr id={`grievance-details-${grievance.id}`}>
                        <td colSpan={5} className="bg-surface-sunken px-4 py-4">
                          <div className="space-y-4">
                            {/* Full Description */}
                            <div>
                              <h4 className="ui-heading mb-2 text-sm">
                                {t('grievance.fullDescription')}
                              </h4>
                              <p className="text-sm text-ink">{grievance.description}</p>
                            </div>

                            {/* Affected Data */}
                            <div>
                              <h4 className="ui-heading mb-2 text-sm">
                                {t('grievance.affectedData')}
                              </h4>
                              <p className="text-sm text-ink">{grievance.affectedData}</p>
                            </div>

                            {/* Resolution Timeline */}
                            {grievance.resolutionTimeline && (
                              <div>
                                <h4 className="ui-heading mb-2 text-sm">
                                  {t('grievance.resolutionTimeline')}
                                </h4>
                                <p className="text-sm text-ink">
                                  {grievance.resolutionTimeline}
                                </p>
                              </div>
                            )}

                            {/* DPO Notes */}
                            {grievance.dpoNotes && (
                              <div>
                                <h4 className="ui-heading mb-2 text-sm">
                                  {t('admin.dpoNotes')}
                                </h4>
                                <p className="text-sm text-ink">{grievance.dpoNotes}</p>
                              </div>
                            )}

                            {/* Update Form */}
                            {editingId === grievance.id ? (
                              <div className="space-y-4 border-t border-line pt-4">
                                <Select
                                  label={t('grievance.updateStatus')}
                                  value={newStatus}
                                  onChange={(e) =>
                                    setNewStatus(e.target.value as Grievance['status'])
                                  }
                                >
                                  <option value="pending">{t('admin.statusPending')}</option>
                                  <option value="investigating">{t('admin.statusInvestigating')}</option>
                                  <option value="resolved">{t('admin.statusResolved')}</option>
                                  <option value="escalated">{t('admin.statusEscalated')}</option>
                                </Select>

                                <Textarea
                                  label={t('admin.dpoNotes')}
                                  value={dpoNotes}
                                  onChange={(e) => setDpoNotes(e.target.value)}
                                  rows={3}
                                  placeholder={t('grievance.notesPlaceholder')}
                                />

                                <div className="flex gap-2">
                                  <Button
                                    onClick={() => handleUpdate(grievance.id)}
                                    loading={updateGrievance.isPending}
                                  >
                                    {updateGrievance.isPending ? t('common.saving') : t('profile.saveChanges')}
                                  </Button>
                                  <Button
                                    variant="secondary"
                                    onClick={() => setEditingId(null)}
                                    disabled={updateGrievance.isPending}
                                  >
                                    {t('common.cancel')}
                                  </Button>
                                </div>
                              </div>
                            ) : (
                              <Button onClick={() => startEditing(grievance)}>
                                {t('grievance.updateStatus')}
                              </Button>
                            )}
                          </div>
                        </td>
                      </tr>
                    )}
                  </Fragment>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
