'use client';

import React, { useRef, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { UserManagementAPI } from '@/lib/api/services/userManagement';
import { useToast } from '@/lib/notifications/toast';
import { useAuth } from '@/lib/auth';
import { useI18n } from '@/lib/i18n';
import { useFocusTrap } from '@/lib/useFocusTrap';
import { Button, Select } from '@/components/ui';
import type { UserAccount } from '@/lib/api/types';

interface RoleEditorProps {
  user: UserAccount;
  onUpdate: () => void;
}

const ROLES: UserAccount['role'][] = ['Patient', 'Nurse', 'Doctor', 'Administrator', 'DPO'];

export function RoleEditor({ user, onUpdate }: RoleEditorProps) {
  const { showToast } = useToast();
  const { t } = useI18n();
  const { user: currentUser } = useAuth();
  const queryClient = useQueryClient();
  const [selectedRole, setSelectedRole] = useState<UserAccount['role']>(user.role);
  const [showConfirmDialog, setShowConfirmDialog] = useState(false);
  const dialogRef = useRef<HTMLDivElement>(null);
  useFocusTrap(dialogRef, showConfirmDialog);

  const isSelf = currentUser?.id === user.id;
  const isChangingOwnAdminRole = isSelf && user.role === 'Administrator' && selectedRole !== 'Administrator';

  const changeRoleMutation = useMutation({
    mutationFn: (newRole: UserAccount['role']) => UserManagementAPI.changeUserRole(user.id, newRole),
    onSuccess: () => {
      showToast('success', t('admin.roleUpdated'));
      queryClient.invalidateQueries({ queryKey: ['users'] });
      queryClient.invalidateQueries({ queryKey: ['userActivity', user.id] });
      setShowConfirmDialog(false);
      onUpdate();
    },
    onError: (error: Error) => {
      showToast('error', error.message || t('admin.roleUpdateFailed'));
    },
  });

  const handleRoleChange = () => {
    if (selectedRole === user.role) {
      showToast('info', t('admin.roleAlreadySet', { role: selectedRole }));
      return;
    }
    setShowConfirmDialog(true);
  };

  const confirmRoleChange = () => {
    changeRoleMutation.mutate(selectedRole);
  };

  return (
    <div className="rounded-lg border border-line bg-surface p-4">
      <h4 className="ui-heading mb-3 text-sm">{t('admin.roleManagement')}</h4>

      <div className="flex items-end gap-3">
        <div className="flex-1">
          <Select
            label={`${t('admin.currentRole')} ${user.role}`}
            value={selectedRole}
            onChange={(e) => setSelectedRole(e.target.value as UserAccount['role'])}
            disabled={isChangingOwnAdminRole}
          >
            {ROLES.map((role) => (
              <option key={role} value={role}>
                {role}
              </option>
            ))}
          </Select>
          {isChangingOwnAdminRole && (
            <p className="mt-1 text-xs text-danger">
              {t('admin.cannotRemoveOwnAdmin')}
            </p>
          )}
        </div>

        <Button
          onClick={handleRoleChange}
          loading={changeRoleMutation.isPending}
          disabled={changeRoleMutation.isPending || selectedRole === user.role || isChangingOwnAdminRole}
        >
          {changeRoleMutation.isPending ? t('admin.updating') : t('admin.changeRole')}
        </Button>
      </div>

      {/* Confirmation Dialog */}
      {showConfirmDialog && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-4">
          <div
            ref={dialogRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="role-editor-dialog-title"
            className="ui-surface w-full max-w-md p-6"
          >
            <h3 id="role-editor-dialog-title" className="ui-heading mb-4 text-lg">{t('admin.confirmRoleChange')}</h3>
            <p className="ui-subtle mb-4 text-sm">
              {t('admin.confirmRoleBody', { name: user.name })}
            </p>
            <div className="mb-4 space-y-1 rounded-lg bg-surface-muted p-3">
              <p className="text-sm">
                <span className="text-soft">{t('admin.currentRole')}</span>{' '}
                <span className="font-semibold text-danger">{user.role}</span>
              </p>
              <p className="text-sm">
                <span className="text-soft">{t('admin.newRole')}</span>{' '}
                <span className="font-semibold text-success">{selectedRole}</span>
              </p>
            </div>
            <p className="mb-4 text-xs text-faint">
              {t('admin.roleSessionNote')}
            </p>
            <div className="flex justify-end gap-3">
              <Button
                variant="secondary"
                onClick={() => setShowConfirmDialog(false)}
                disabled={changeRoleMutation.isPending}
                autoFocus
              >
                {t('common.cancel')}
              </Button>
              <Button
                onClick={confirmRoleChange}
                loading={changeRoleMutation.isPending}
              >
                {changeRoleMutation.isPending ? t('admin.updating') : t('common.confirm')}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
