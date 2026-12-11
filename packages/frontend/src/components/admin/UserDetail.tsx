'use client';

import React, { useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { X } from 'lucide-react';
import { UserManagementAPI } from '@/lib/api/services/userManagement';
import { useI18n } from '@/lib/i18n';
import { useFocusTrap } from '@/lib/useFocusTrap';
import { RoleEditor } from './RoleEditor';
import { AccountStatusToggle } from './AccountStatusToggle';
import { PasswordResetDialog } from './PasswordResetDialog';
import { MFAManager } from './MFAManager';
import { Badge, Button, Input } from '@/components/ui';
import { SkeletonBlock } from '@/components/common';
import type { UserAccount } from '@/lib/api/types';

interface UserDetailProps {
  user: UserAccount;
  onClose: () => void;
  onUpdate: () => void;
}

export function UserDetail({ user, onClose, onUpdate }: UserDetailProps) {
  const { t } = useI18n();
  const [activityPage, setActivityPage] = useState(1);
  const [activityFilters, setActivityFilters] = useState({
    startDate: '',
    endDate: '',
    actionType: '',
  });
  const pageSize = 50;

  // UserDetail only renders while open (the parent mounts/unmounts it), so
  // the trap is active for the component's whole lifetime.
  const dialogRef = useRef<HTMLDivElement>(null);
  useFocusTrap(dialogRef, true);

  const { data: activityData, isLoading: activityLoading } = useQuery({
    queryKey: ['userActivity', user.id, activityPage, activityFilters],
    queryFn: () => UserManagementAPI.getUserActivity(user.id, activityPage, pageSize, activityFilters),
  });

  const totalPages = activityData ? Math.ceil(activityData.total / pageSize) : 0;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-ink/40 p-4">
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="user-detail-dialog-title"
        className="ui-surface mx-4 my-8 max-h-[90vh] w-full max-w-4xl overflow-y-auto"
      >
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-line bg-surface px-6 py-4">
          <h2 id="user-detail-dialog-title" className="ui-heading text-xl">{t('admin.userDetails')}</h2>
          <button
            onClick={onClose}
            autoFocus
            className="ui-focus-ring rounded-md p-1.5 text-faint transition-colors duration-fast hover:bg-surface-muted hover:text-soft"
            aria-label={t('common.close')}
          >
            <X aria-hidden className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-6 p-6">
          {/* User Information */}
          <dl className="grid grid-cols-2 gap-4 rounded-lg border border-line bg-surface-muted p-4">
            <div>
              <dt className="text-2xs font-semibold uppercase tracking-wide text-faint">{t('common.name')}</dt>
              <dd className="mt-0.5 text-sm text-ink">{user.name}</dd>
            </div>
            <div>
              <dt className="text-2xs font-semibold uppercase tracking-wide text-faint">{t('common.email')}</dt>
              <dd className="mt-0.5 text-sm text-ink">{user.email}</dd>
            </div>
            <div>
              <dt className="text-2xs font-semibold uppercase tracking-wide text-faint">{t('admin.userId')}</dt>
              <dd className="mt-0.5 font-mono text-sm text-ink">{user.id}</dd>
            </div>
            <div>
              <dt className="text-2xs font-semibold uppercase tracking-wide text-faint">{t('admin.created')}</dt>
              <dd className="tnum mt-0.5 text-sm text-ink">{new Date(user.createdAt).toLocaleDateString()}</dd>
            </div>
            <div>
              <dt className="text-2xs font-semibold uppercase tracking-wide text-faint">{t('admin.lastPasswordChange')}</dt>
              <dd className="tnum mt-0.5 text-sm text-ink">{new Date(user.lastPasswordChange).toLocaleDateString()}</dd>
            </div>
            {user.lastMFAVerification && (
              <div>
                <dt className="text-2xs font-semibold uppercase tracking-wide text-faint">{t('admin.lastMfaVerification')}</dt>
                <dd className="tnum mt-0.5 text-sm text-ink">{new Date(user.lastMFAVerification).toLocaleDateString()}</dd>
              </div>
            )}
          </dl>

          {/* Management Actions */}
          <div className="space-y-3">
            <h3 className="ui-heading text-base">{t('admin.mgmtActions')}</h3>

            <RoleEditor user={user} onUpdate={onUpdate} />
            <AccountStatusToggle user={user} onUpdate={onUpdate} />
            <PasswordResetDialog user={user} />
            <MFAManager user={user} onUpdate={onUpdate} />
          </div>

          {/* Activity History */}
          <div className="space-y-4">
            <h3 className="ui-heading text-base">{t('admin.activityHistory')}</h3>

            {/* Filters */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <Input
                label={t('admin.startDate')}
                type="date"
                value={activityFilters.startDate}
                onChange={(e) => setActivityFilters(f => ({ ...f, startDate: e.target.value }))}
              />
              <Input
                label={t('admin.endDate')}
                type="date"
                value={activityFilters.endDate}
                onChange={(e) => setActivityFilters(f => ({ ...f, endDate: e.target.value }))}
              />
              <Input
                label={t('admin.actionType')}
                type="text"
                value={activityFilters.actionType}
                onChange={(e) => setActivityFilters(f => ({ ...f, actionType: e.target.value }))}
                placeholder={t('common.eg', { value: 'login, update' })}
              />
            </div>

            {activityLoading ? (
              <SkeletonBlock rows={4} />
            ) : activityData && activityData.data.length > 0 ? (
              <>
                <div className="overflow-hidden rounded-lg border border-line">
                  <div className="overflow-x-auto">
                    <table className="min-w-full divide-y divide-line">
                      <thead className="bg-surface-muted">
                        <tr>
                          <th scope="col" className="px-4 py-3 text-left text-2xs font-semibold uppercase tracking-wide text-faint">
                            {t('admin.timestamp')}
                          </th>
                          <th scope="col" className="px-4 py-3 text-left text-2xs font-semibold uppercase tracking-wide text-faint">
                            {t('admin.action')}
                          </th>
                          <th scope="col" className="px-4 py-3 text-left text-2xs font-semibold uppercase tracking-wide text-faint">
                            {t('admin.resource')}
                          </th>
                          <th scope="col" className="px-4 py-3 text-left text-2xs font-semibold uppercase tracking-wide text-faint">
                            {t('admin.outcome')}
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-line">
                        {activityData.data.map((activity) => (
                          <tr key={activity.id} className="transition-colors duration-fast hover:bg-surface-muted/60">
                            <td className="tnum whitespace-nowrap px-4 py-3 text-sm text-ink">
                              {new Date(activity.timestamp).toLocaleString()}
                            </td>
                            <td className="whitespace-nowrap px-4 py-3 text-sm text-ink">
                              {activity.actionType}
                            </td>
                            <td className="px-4 py-3 text-sm text-soft">
                              {activity.resource}
                              {activity.resourceId && (
                                <span className="ml-1 font-mono text-xs text-faint">
                                  ({activity.resourceId.substring(0, 8)})
                                </span>
                              )}
                            </td>
                            <td className="whitespace-nowrap px-4 py-3 text-sm">
                              <Badge variant={activity.outcome === 'success' ? 'success' : 'danger'}>
                                {activity.outcome}
                              </Badge>
                              {activity.errorDetails && (
                                <p className="mt-1 text-xs text-danger">{activity.errorDetails}</p>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Pagination */}
                {totalPages > 1 && (
                  <div className="flex items-center justify-between">
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => setActivityPage(p => Math.max(1, p - 1))}
                      disabled={activityPage === 1}
                    >
                      {t('common.previous')}
                    </Button>
                    <span className="tnum text-sm text-faint">
                      {t('admin.pageOf', { page: activityPage, total: totalPages })}
                    </span>
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => setActivityPage(p => Math.min(totalPages, p + 1))}
                      disabled={activityPage === totalPages}
                    >
                      {t('common.next')}
                    </Button>
                  </div>
                )}
              </>
            ) : (
              <div className="rounded-lg border border-line bg-surface-muted px-4 py-8 text-center text-sm text-soft">
                {t('admin.noActivity')}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
