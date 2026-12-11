'use client';

import React, { useRef, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { UserManagementAPI } from '@/lib/api/services/userManagement';
import { useToast } from '@/lib/notifications/toast';
import { useAuth } from '@/lib/auth';
import { useI18n } from '@/lib/i18n';
import { useFocusTrap } from '@/lib/useFocusTrap';
import { Badge, Button, Textarea } from '@/components/ui';
import type { UserAccount } from '@/lib/api/types';

interface AccountStatusToggleProps {
  user: UserAccount;
  onUpdate: () => void;
}

export function AccountStatusToggle({ user, onUpdate }: AccountStatusToggleProps) {
  const { showToast } = useToast();
  const { t } = useI18n();
  const { user: currentUser } = useAuth();
  const queryClient = useQueryClient();
  const [showConfirmDialog, setShowConfirmDialog] = useState(false);
  const [reason, setReason] = useState('');
  const dialogRef = useRef<HTMLDivElement>(null);
  useFocusTrap(dialogRef, showConfirmDialog);

  const isSelf = currentUser?.id === user.id;

  const changeStatusMutation = useMutation({
    mutationFn: ({ isActive, reason }: { isActive: boolean; reason?: string }) =>
      UserManagementAPI.changeUserStatus(user.id, isActive, reason),
    onSuccess: () => {
      showToast('success', user.isActive ? t('admin.deactivatedOk') : t('admin.activatedOk'));
      queryClient.invalidateQueries({ queryKey: ['users'] });
      queryClient.invalidateQueries({ queryKey: ['userActivity', user.id] });
      setShowConfirmDialog(false);
      setReason('');
      onUpdate();
    },
    onError: (error: Error) => {
      showToast('error', error.message || t('admin.statusFailed'));
    },
  });

  const handleToggle = () => {
    if (isSelf && user.isActive) {
      showToast('error', t('admin.cannotDeactivateSelf'));
      return;
    }
    setShowConfirmDialog(true);
  };

  const confirmToggle = () => {
    changeStatusMutation.mutate({
      isActive: !user.isActive,
      reason: reason.trim() || undefined,
    });
  };

  return (
    <div className="rounded-lg border border-line bg-surface p-4">
      <h4 className="ui-heading mb-3 text-sm">{t('admin.accountStatus')}</h4>

      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-sm text-soft">
            {t('admin.currentStatus')}{' '}
            <Badge variant={user.isActive ? 'success' : 'danger'} dot>
              {user.isActive ? t('common.active') : t('common.inactive')}
            </Badge>
          </p>
          {isSelf && user.isActive && (
            <p className="mt-1 text-xs text-danger">
              {t('admin.cannotDeactivateSelf')}
            </p>
          )}
        </div>

        <Button
          variant={user.isActive ? 'danger' : 'primary'}
          onClick={handleToggle}
          loading={changeStatusMutation.isPending}
          disabled={changeStatusMutation.isPending || (isSelf && user.isActive)}
        >
          {changeStatusMutation.isPending
            ? t('admin.processing')
            : user.isActive
            ? t('admin.deactivate')
            : t('admin.activate')}
        </Button>
      </div>

      {/* Confirmation Dialog */}
      {showConfirmDialog && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-4">
          <div
            ref={dialogRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="account-status-dialog-title"
            className="ui-surface w-full max-w-md p-6"
          >
            <h3 id="account-status-dialog-title" className="ui-heading mb-4 text-lg">
              {t('admin.confirmAccount', { action: user.isActive ? t('admin.deactivation') : t('admin.activation') })}
            </h3>
            <p className="ui-subtle mb-4 text-sm">
              {t('admin.confirmStatusBody', {
                action: user.isActive ? t('admin.actionDeactivate') : t('admin.actionActivate'),
                name: user.name,
              })}
            </p>
            {user.isActive && (
              <>
                <p className="mb-3 text-xs text-faint">
                  {t('admin.deactivationNote')}
                </p>
                <div className="mb-4">
                  <Textarea
                    id="statusReason"
                    label={user.isActive ? t('admin.reasonOptional') : t('admin.reason')}
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    rows={3}
                    placeholder={t('admin.statusReasonPlaceholder')}
                  />
                </div>
              </>
            )}
            <div className="flex justify-end gap-3">
              <Button
                variant="secondary"
                onClick={() => {
                  setShowConfirmDialog(false);
                  setReason('');
                }}
                disabled={changeStatusMutation.isPending}
                autoFocus
              >
                {t('common.cancel')}
              </Button>
              <Button
                variant={user.isActive ? 'danger' : 'primary'}
                onClick={confirmToggle}
                loading={changeStatusMutation.isPending}
              >
                {changeStatusMutation.isPending
                  ? t('admin.processing')
                  : user.isActive
                  ? t('admin.deactivate')
                  : t('admin.activate')}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
