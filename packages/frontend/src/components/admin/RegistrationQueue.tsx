'use client';

import React, { useRef, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Check, Inbox, X } from 'lucide-react';
import { UserManagementAPI } from '@/lib/api/services/userManagement';
import { useToast } from '@/lib/notifications/toast';
import { useI18n } from '@/lib/i18n';
import { useFocusTrap } from '@/lib/useFocusTrap';
import { Badge, Button, Textarea } from '@/components/ui';
import { SkeletonBlock } from '@/components/common';
import type { RegistrationRequest } from '@/lib/api/types';

export function RegistrationQueue() {
  const { showToast } = useToast();
  const { t } = useI18n();
  const queryClient = useQueryClient();
  const [selectedRequest, setSelectedRequest] = useState<RegistrationRequest | null>(null);
  const [showRejectDialog, setShowRejectDialog] = useState(false);
  const [rejectionReason, setRejectionReason] = useState('');
  const rejectDialogRef = useRef<HTMLDivElement>(null);
  useFocusTrap(rejectDialogRef, showRejectDialog && selectedRequest !== null);

  // Fetch pending registration requests
  const { data: requests, isLoading, error } = useQuery({
    queryKey: ['registrationRequests'],
    queryFn: UserManagementAPI.getRegistrationRequests,
  });

  // Approve mutation
  const approveMutation = useMutation({
    mutationFn: (id: string) => UserManagementAPI.approveRegistration(id),
    onSuccess: () => {
      showToast('success', t('admin.regApproved'));
      queryClient.invalidateQueries({ queryKey: ['registrationRequests'] });
      setSelectedRequest(null);
    },
    onError: (error: Error) => {
      showToast('error', error.message || t('admin.regApproveFailed'));
    },
  });

  // Reject mutation
  const rejectMutation = useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) =>
      UserManagementAPI.rejectRegistration(id, reason),
    onSuccess: () => {
      showToast('success', t('admin.regRejected'));
      queryClient.invalidateQueries({ queryKey: ['registrationRequests'] });
      setSelectedRequest(null);
      setShowRejectDialog(false);
      setRejectionReason('');
    },
    onError: (error: Error) => {
      showToast('error', error.message || t('admin.regRejectFailed'));
    },
  });

  const handleApprove = (request: RegistrationRequest) => {
    if (window.confirm(t('admin.approveConfirm', { name: request.applicantName }))) {
      approveMutation.mutate(request.id);
    }
  };

  const handleReject = (request: RegistrationRequest) => {
    setSelectedRequest(request);
    setShowRejectDialog(true);
  };

  const confirmReject = () => {
    if (!selectedRequest || !rejectionReason.trim()) {
      showToast('error', t('admin.reasonRequired'));
      return;
    }
    rejectMutation.mutate({ id: selectedRequest.id, reason: rejectionReason });
  };

  if (isLoading) {
    return <SkeletonBlock rows={5} />;
  }

  if (error) {
    return (
      <div role="alert" className="rounded-lg border border-danger/40 bg-danger-soft px-4 py-3 text-sm text-danger">
        {t('admin.regLoadError', { message: (error as Error).message })}
      </div>
    );
  }

  const pendingRequests = Array.isArray(requests) ? requests.filter(r => r.status === 'pending') : [];

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="ui-heading text-xl">{t('admin.regQueue')}</h2>
        <span className="tnum text-sm text-faint">
          {pendingRequests.length === 1
            ? t('admin.pendingOne', { count: pendingRequests.length })
            : t('admin.pendingMany', { count: pendingRequests.length })}
        </span>
      </div>

      {pendingRequests.length === 0 ? (
        <div className="ui-surface px-4 py-8 text-center text-sm text-soft">
          <Inbox aria-hidden className="mx-auto mb-3 h-8 w-8 text-faint" />
          {t('admin.noPending')}
        </div>
      ) : (
        <div className="ui-surface overflow-hidden">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-line">
              <thead className="bg-surface-muted">
                <tr>
                  <th scope="col" className="px-4 py-3 text-left text-2xs font-semibold uppercase tracking-wide text-faint">
                    {t('admin.applicant')}
                  </th>
                  <th scope="col" className="px-4 py-3 text-left text-2xs font-semibold uppercase tracking-wide text-faint">
                    {t('common.email')}
                  </th>
                  <th scope="col" className="px-4 py-3 text-left text-2xs font-semibold uppercase tracking-wide text-faint">
                    {t('admin.requestedRole')}
                  </th>
                  <th scope="col" className="px-4 py-3 text-left text-2xs font-semibold uppercase tracking-wide text-faint">
                    {t('admin.submitted')}
                  </th>
                  <th scope="col" className="px-4 py-3 text-left text-2xs font-semibold uppercase tracking-wide text-faint">
                    {t('admin.credentials')}
                  </th>
                  <th scope="col" className="px-4 py-3 text-right text-2xs font-semibold uppercase tracking-wide text-faint">
                    {t('common.actions')}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {pendingRequests.map((request) => (
                  <tr key={request.id} className="transition-colors duration-fast hover:bg-surface-muted/60">
                    <td className="whitespace-nowrap px-4 py-3 text-sm font-medium text-ink">
                      {request.applicantName}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-sm text-soft">
                      {request.email}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-sm">
                      <Badge variant="info">{request.requestedRole}</Badge>
                    </td>
                    <td className="tnum whitespace-nowrap px-4 py-3 text-sm text-soft">
                      {new Date(request.submittedAt).toLocaleDateString()}
                    </td>
                    <td className="max-w-xs truncate px-4 py-3 text-sm text-soft">
                      {request.credentials}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right text-sm">
                      <div className="flex justify-end gap-1">
                        <Button
                          variant="ghost"
                          size="sm"
                          icon={Check}
                          onClick={() => handleApprove(request)}
                          disabled={approveMutation.isPending}
                          className="text-success hover:bg-success-soft hover:text-success"
                        >
                          {t('common.approve')}
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          icon={X}
                          onClick={() => handleReject(request)}
                          disabled={rejectMutation.isPending}
                          className="text-danger hover:bg-danger-soft hover:text-danger"
                        >
                          {t('common.reject')}
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Reject Dialog */}
      {showRejectDialog && selectedRequest && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-4">
          <div
            ref={rejectDialogRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="registration-reject-dialog-title"
            className="ui-surface w-full max-w-md p-6"
          >
            <h3 id="registration-reject-dialog-title" className="ui-heading mb-4 text-lg">
              {t('admin.rejectTitle')}
            </h3>
            <p className="ui-subtle mb-4 text-sm">
              {t('admin.rejectingFor', { name: selectedRequest.applicantName })}
            </p>
            <div className="mb-4">
              <Textarea
                id="rejectionReason"
                label={t('admin.rejectionReason')}
                value={rejectionReason}
                onChange={(e) => setRejectionReason(e.target.value)}
                rows={4}
                placeholder={t('admin.rejectionPlaceholder')}
              />
            </div>
            <div className="flex justify-end gap-3">
              <Button
                variant="secondary"
                onClick={() => {
                  setShowRejectDialog(false);
                  setSelectedRequest(null);
                  setRejectionReason('');
                }}
                disabled={rejectMutation.isPending}
                autoFocus
              >
                {t('common.cancel')}
              </Button>
              <Button
                variant="danger"
                onClick={confirmReject}
                loading={rejectMutation.isPending}
                disabled={rejectMutation.isPending || !rejectionReason.trim()}
              >
                {rejectMutation.isPending ? t('admin.rejecting') : t('common.reject')}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
