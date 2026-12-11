'use client';

import React, { useRef, useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { Mail } from 'lucide-react';
import { UserManagementAPI } from '@/lib/api/services/userManagement';
import { useToast } from '@/lib/notifications/toast';
import { useI18n } from '@/lib/i18n';
import { useFocusTrap } from '@/lib/useFocusTrap';
import { Button } from '@/components/ui';
import type { UserAccount } from '@/lib/api/types';

interface PasswordResetDialogProps {
  user: UserAccount;
}

export function PasswordResetDialog({ user }: PasswordResetDialogProps) {
  const { showToast } = useToast();
  const { t } = useI18n();
  const [showConfirmDialog, setShowConfirmDialog] = useState(false);
  const dialogRef = useRef<HTMLDivElement>(null);
  useFocusTrap(dialogRef, showConfirmDialog);

  const resetMutation = useMutation({
    mutationFn: () => UserManagementAPI.initiatePasswordReset(user.id),
    onSuccess: () => {
      showToast('success', t('admin.resetSent', { email: user.email }));
      setShowConfirmDialog(false);
    },
    onError: (error: Error) => {
      showToast('error', error.message || t('admin.resetFailed'));
    },
  });

  const handleReset = () => {
    if (!user.isActive) {
      showToast('error', t('admin.cannotResetInactive'));
      return;
    }
    setShowConfirmDialog(true);
  };

  const confirmReset = () => {
    resetMutation.mutate();
  };

  return (
    <div className="rounded-lg border border-line bg-surface p-4">
      <h4 className="ui-heading mb-3 text-sm">{t('admin.passwordMgmt')}</h4>

      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-sm text-soft">
            {t('admin.lastPasswordChange')}:{' '}
            <span className="tnum font-semibold text-ink">
              {new Date(user.lastPasswordChange).toLocaleDateString()}
            </span>
          </p>
          {!user.isActive && (
            <p className="mt-1 text-xs text-danger">
              {t('admin.cannotResetInactive')}
            </p>
          )}
        </div>

        <Button
          onClick={handleReset}
          loading={resetMutation.isPending}
          disabled={resetMutation.isPending || !user.isActive}
        >
          {resetMutation.isPending ? t('admin.sending') : t('admin.resetPassword')}
        </Button>
      </div>

      {/* Confirmation Dialog */}
      {showConfirmDialog && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-4">
          <div
            ref={dialogRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="password-reset-dialog-title"
            className="ui-surface w-full max-w-md p-6"
          >
            <h3 id="password-reset-dialog-title" className="ui-heading mb-4 text-lg">{t('admin.confirmResetTitle')}</h3>
            <p className="ui-subtle mb-4 text-sm">
              {t('admin.confirmResetBody', { name: user.name })}
            </p>
            <div className="mb-4 flex gap-2 rounded-lg border border-line bg-info-soft p-3">
              <Mail aria-hidden className="h-4 w-4 shrink-0 text-brand-strong" />
              <div>
                <p className="text-sm text-brand-strong">
                  {t('admin.resetLinkPre')} <strong>{user.email}</strong>
                </p>
                <p className="mt-2 text-xs text-brand">
                  {t('admin.resetExpiry')}
                </p>
              </div>
            </div>
            <div className="flex justify-end gap-3">
              <Button
                variant="secondary"
                onClick={() => setShowConfirmDialog(false)}
                disabled={resetMutation.isPending}
                autoFocus
              >
                {t('common.cancel')}
              </Button>
              <Button
                onClick={confirmReset}
                loading={resetMutation.isPending}
              >
                {resetMutation.isPending ? t('admin.sending') : t('admin.sendResetLink')}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
