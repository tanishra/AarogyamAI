'use client';

import React, { useRef, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Info } from 'lucide-react';
import { UserManagementAPI } from '@/lib/api/services/userManagement';
import { useToast } from '@/lib/notifications/toast';
import { useI18n } from '@/lib/i18n';
import { useFocusTrap } from '@/lib/useFocusTrap';
import { Button, Select } from '@/components/ui';
import type { UserAccount } from '@/lib/api/types';

interface MFAManagerProps {
  user: UserAccount;
  onUpdate: () => void;
}

export function MFAManager({ user, onUpdate }: MFAManagerProps) {
  const { showToast } = useToast();
  const { t } = useI18n();
  const queryClient = useQueryClient();
  const [showDialog, setShowDialog] = useState(false);
  const [action, setAction] = useState<'enable' | 'disable' | 'reenroll'>('enable');
  const [mfaMethod, setMfaMethod] = useState<'totp' | 'sms'>('totp');
  const dialogRef = useRef<HTMLDivElement>(null);
  useFocusTrap(dialogRef, showDialog);

  const mfaMutation = useMutation({
    mutationFn: ({ enabled, method }: { enabled: boolean; method?: 'totp' | 'sms' }) =>
      UserManagementAPI.updateMFA(user.id, enabled, method),
    onSuccess: () => {
      const message =
        action === 'enable'
          ? t('admin.mfaEnabledOk', { name: user.name })
          : action === 'disable'
            ? t('admin.mfaDisabledOk', { name: user.name })
            : t('admin.mfaReenrollOk', { name: user.name });
      showToast('success', message);
      queryClient.invalidateQueries({ queryKey: ['users'] });
      queryClient.invalidateQueries({ queryKey: ['userActivity', user.id] });
      setShowDialog(false);
      onUpdate();
    },
    onError: (error: Error) => {
      showToast('error', error.message || t('admin.mfaFailed'));
    },
  });

  const handleAction = (actionType: 'enable' | 'disable' | 'reenroll') => {
    setAction(actionType);
    setShowDialog(true);
  };

  const confirmAction = () => {
    if (action === 'enable') {
      mfaMutation.mutate({ enabled: true, method: mfaMethod });
    } else if (action === 'disable') {
      mfaMutation.mutate({ enabled: false });
    } else {
      // Re-enroll: disable then enable
      mfaMutation.mutate({ enabled: false });
    }
  };

  return (
    <div className="rounded-lg border border-line bg-surface p-4">
      <h4 className="ui-heading mb-3 text-sm">{t('admin.mfaTitle')}</h4>

      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm text-soft">
              {t('common.status')}:{' '}
              <span className={`font-semibold ${user.mfaEnabled ? 'text-success' : 'text-soft'}`}>
                {user.mfaEnabled ? t('admin.mfaEnabled', { method: user.mfaMethod?.toUpperCase() ?? '' }) : t('common.disabled')}
              </span>
            </p>
            {user.lastMFAVerification && (
              <p className="tnum mt-1 text-xs text-faint">
                {t('admin.lastVerification', { date: new Date(user.lastMFAVerification).toLocaleDateString() })}
              </p>
            )}
          </div>
        </div>

        <div className="flex gap-2">
          {!user.mfaEnabled ? (
            <Button
              onClick={() => handleAction('enable')}
              loading={mfaMutation.isPending}
            >
              {t('admin.enableMfa')}
            </Button>
          ) : (
            <>
              <Button
                variant="danger"
                onClick={() => handleAction('disable')}
                loading={mfaMutation.isPending}
              >
                {t('admin.disableMfa')}
              </Button>
              <Button
                variant="secondary"
                onClick={() => handleAction('reenroll')}
                disabled={mfaMutation.isPending}
              >
                {t('admin.requireReenroll')}
              </Button>
            </>
          )}
        </div>
      </div>

      {/* Action Dialog */}
      {showDialog && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-4">
          <div
            ref={dialogRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="mfa-manager-dialog-title"
            className="ui-surface w-full max-w-md p-6"
          >
            <h3 id="mfa-manager-dialog-title" className="ui-heading mb-4 text-lg">
              {action === 'enable' && t('admin.enableMfa')}
              {action === 'disable' && t('admin.disableMfa')}
              {action === 'reenroll' && t('admin.reenrollTitle')}
            </h3>

            <p className="ui-subtle mb-4 text-sm">
              {action === 'enable' && t('admin.enableMfaBody', { name: user.name })}
              {action === 'disable' && t('admin.disableMfaBody', { name: user.name })}
              {action === 'reenroll' && t('admin.reenrollBody', { name: user.name })}
            </p>

            {action === 'enable' && (
              <div className="mb-4">
                <Select
                  label={t('admin.mfaMethod')}
                  value={mfaMethod}
                  onChange={(e) => setMfaMethod(e.target.value as 'totp' | 'sms')}
                >
                  <option value="totp">{t('admin.methodTotp')}</option>
                  <option value="sms">{t('admin.methodSms')}</option>
                </Select>
              </div>
            )}

            <div className="mb-4 flex gap-2 rounded-lg border border-line bg-info-soft p-3">
              <Info aria-hidden className="h-4 w-4 shrink-0 text-brand-strong" />
              <div>
                <p className="text-xs text-brand-strong">
                  {action === 'enable' && t('admin.enableInfo')}
                  {action === 'disable' && t('admin.disableInfo')}
                  {action === 'reenroll' && t('admin.reenrollInfo')}
                </p>
                <p className="mt-2 text-xs text-brand">
                  {t('admin.notifyEmail')} <strong>{user.email}</strong>
                </p>
              </div>
            </div>

            <div className="flex justify-end gap-3">
              <Button
                variant="secondary"
                onClick={() => setShowDialog(false)}
                disabled={mfaMutation.isPending}
                autoFocus
              >
                {t('common.cancel')}
              </Button>
              <Button
                variant={action === 'disable' ? 'danger' : 'primary'}
                onClick={confirmAction}
                loading={mfaMutation.isPending}
              >
                {mfaMutation.isPending ? t('admin.processing') : t('common.confirm')}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
