'use client';

import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { UserManagementAPI } from '@/lib/api/services/userManagement';
import { useI18n } from '@/lib/i18n';
import { Badge, Button, Input } from '@/components/ui';
import { SkeletonBlock } from '@/components/common';
import type { UserAccount } from '@/lib/api/types';

interface UserListProps {
  onSelectUser: (user: UserAccount) => void;
}

const ROLE_BADGE_VARIANTS: Record<UserAccount['role'], 'info' | 'neutral'> = {
  Administrator: 'info',
  DPO: 'info',
  Doctor: 'neutral',
  Nurse: 'neutral',
  Patient: 'neutral',
};

export function UserList({ onSelectUser }: UserListProps) {
  const { t } = useI18n();
  const [page, setPage] = useState(1);
  const [searchTerm, setSearchTerm] = useState('');
  const pageSize = 50;

  const { data, isLoading, error } = useQuery({
    queryKey: ['users', page, pageSize],
    queryFn: () => UserManagementAPI.getUsers(page, pageSize),
  });

  const filteredUsers = data?.data.filter(user =>
    user.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    user.email.toLowerCase().includes(searchTerm.toLowerCase())
  ) || [];

  const totalPages = data ? Math.ceil(data.total / pageSize) : 0;

  if (isLoading) {
    return <SkeletonBlock rows={6} />;
  }

  if (error) {
    return (
      <div role="alert" className="rounded-lg border border-danger/40 bg-danger-soft px-4 py-3 text-sm text-danger">
        {t('admin.loadError', { message: (error as Error).message })}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <h2 className="ui-heading text-xl">{t('admin.userManagement')}</h2>
        <div className="flex items-center gap-3">
          <div className="w-64">
            <Input
              aria-label={t('admin.searchUsers')}
              type="text"
              placeholder={t('admin.searchUsers')}
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
          <span className="tnum whitespace-nowrap text-sm text-faint">
            {t('admin.totalUsers', { count: data?.total || 0 })}
          </span>
        </div>
      </div>

      <div className="ui-surface overflow-hidden">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-line">
            <thead className="bg-surface-muted">
              <tr>
                <th scope="col" className="px-4 py-3 text-left text-2xs font-semibold uppercase tracking-wide text-faint">
                  {t('common.name')}
                </th>
                <th scope="col" className="px-4 py-3 text-left text-2xs font-semibold uppercase tracking-wide text-faint">
                  {t('common.email')}
                </th>
                <th scope="col" className="px-4 py-3 text-left text-2xs font-semibold uppercase tracking-wide text-faint">
                  {t('common.role')}
                </th>
                <th scope="col" className="px-4 py-3 text-left text-2xs font-semibold uppercase tracking-wide text-faint">
                  {t('common.status')}
                </th>
                <th scope="col" className="px-4 py-3 text-left text-2xs font-semibold uppercase tracking-wide text-faint">
                  MFA
                </th>
                <th scope="col" className="px-4 py-3 text-right text-2xs font-semibold uppercase tracking-wide text-faint">
                  {t('common.actions')}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {filteredUsers.map((user) => (
                <tr key={user.id} className="transition-colors duration-fast hover:bg-surface-muted/60">
                  <td className="whitespace-nowrap px-4 py-3 text-sm font-medium text-ink">
                    {user.name}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-sm text-soft">
                    {user.email}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-sm">
                    <Badge variant={ROLE_BADGE_VARIANTS[user.role] ?? 'neutral'}>{user.role}</Badge>
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-sm">
                    <Badge variant={user.isActive ? 'success' : 'danger'} dot>
                      {user.isActive ? t('common.active') : t('common.inactive')}
                    </Badge>
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-sm">
                    <Badge variant={user.mfaEnabled ? 'success' : 'neutral'}>
                      {user.mfaEnabled ? t('admin.mfaEnabled', { method: user.mfaMethod ?? '' }) : t('common.disabled')}
                    </Badge>
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-right text-sm">
                    <Button variant="ghost" size="sm" onClick={() => onSelectUser(user)}>
                      {t('admin.viewDetails')}
                    </Button>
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
            onClick={() => setPage(p => Math.max(1, p - 1))}
            disabled={page === 1}
          >
            {t('common.previous')}
          </Button>
          <span className="tnum text-sm text-faint">
            {t('admin.pageOf', { page, total: totalPages })}
          </span>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => setPage(p => Math.min(totalPages, p + 1))}
            disabled={page === totalPages}
          >
            {t('common.next')}
          </Button>
        </div>
      )}
    </div>
  );
}
