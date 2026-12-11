'use client';

import React, { useState } from 'react';
import { RegistrationQueue } from '@/components/admin/RegistrationQueue';
import { UserList } from '@/components/admin/UserList';
import { UserDetail } from '@/components/admin/UserDetail';
import { AuthGuard } from '@/lib/auth';
import { useI18n } from '@/lib/i18n';
import type { UserAccount } from '@/lib/api/types';
import { PageHeader, PanelTabs, panelId, panelTabId } from '@/components/common';

type AdminTab = 'queue' | 'users';

function UsersPageContent() {
  const { t } = useI18n();
  const [selectedUser, setSelectedUser] = useState<UserAccount | null>(null);
  const [activeTab, setActiveTab] = useState<AdminTab>('queue');

  return (
    <>
      <PageHeader
        title={t('admin.userManagement')}
        subtitle={t('admin.usersDesc')}
        badge={t('admin.workspace')}
      />

      <PanelTabs
        tabs={[
          { id: 'queue' as AdminTab, label: t('admin.regQueue') },
          { id: 'users' as AdminTab, label: t('admin.allUsers') },
        ]}
        value={activeTab}
        onChange={setActiveTab}
      />

      <div
        role="tabpanel"
        id={panelId('queue')}
        aria-labelledby={panelTabId('queue')}
        hidden={activeTab !== 'queue'}
        className="animate-fade-up"
      >
        <RegistrationQueue />
      </div>
      <div
        role="tabpanel"
        id={panelId('users')}
        aria-labelledby={panelTabId('users')}
        hidden={activeTab !== 'users'}
        className="animate-fade-up"
      >
        <UserList onSelectUser={setSelectedUser} />
      </div>

      {selectedUser ? (
        <UserDetail
          user={selectedUser}
          onClose={() => setSelectedUser(null)}
          onUpdate={() => {
            // Refresh via query invalidation
          }}
        />
      ) : null}
    </>
  );
}

export default function UsersPage() {
  return (
    <AuthGuard>
      <UsersPageContent />
    </AuthGuard>
  );
}
