'use client';

import { useState } from 'react';
import { AuthGuard } from '@/lib/auth/AuthGuard';
import { RoleGuard } from '@/lib/auth/RoleGuard';
import { Navigation } from '@/components/Navigation';
import { AppShell, PageHeader, PanelTabs, panelId, panelTabId } from '@/components/common';
import { useI18n } from '@/lib/i18n';
import AuditLogSearch from '@/components/audit/AuditLogSearch';
import AuditLogTable from '@/components/audit/AuditLogTable';
import AccessPatternViewer from '@/components/audit/AccessPatternViewer';
import AnomalyAlertList from '@/components/audit/AnomalyAlertList';
import LogVerification from '@/components/audit/LogVerification';

type TabType = 'logs' | 'patterns' | 'anomalies' | 'verification';

function AuditPage() {
  const { t } = useI18n();
  const [activeTab, setActiveTab] = useState<TabType>('logs');

  const tabs = [
    { id: 'logs' as TabType, label: t('admin.auditLogs') },
    { id: 'patterns' as TabType, label: t('admin.accessPatterns') },
    { id: 'anomalies' as TabType, label: t('admin.anomalyAlerts') },
    { id: 'verification' as TabType, label: t('admin.logVerification') },
  ];

  return (
    <>
      <Navigation />
      <AppShell>
        <PageHeader
          title={t('admin.auditCenter')}
          subtitle={t('admin.auditCenterDesc')}
          badge={t('admin.securityOps')}
        />

        <PanelTabs tabs={tabs} value={activeTab} onChange={setActiveTab} />

        <div
          role="tabpanel"
          id={panelId('logs')}
          aria-labelledby={panelTabId('logs')}
          hidden={activeTab !== 'logs'}
          className="space-y-5 animate-fade-up"
        >
          <AuditLogSearch />
          <AuditLogTable />
        </div>
        <div
          role="tabpanel"
          id={panelId('patterns')}
          aria-labelledby={panelTabId('patterns')}
          hidden={activeTab !== 'patterns'}
          className="animate-fade-up"
        >
          <AccessPatternViewer />
        </div>
        <div
          role="tabpanel"
          id={panelId('anomalies')}
          aria-labelledby={panelTabId('anomalies')}
          hidden={activeTab !== 'anomalies'}
          className="animate-fade-up"
        >
          <AnomalyAlertList />
        </div>
        <div
          role="tabpanel"
          id={panelId('verification')}
          aria-labelledby={panelTabId('verification')}
          hidden={activeTab !== 'verification'}
          className="animate-fade-up"
        >
          <LogVerification />
        </div>
      </AppShell>
    </>
  );
}

export default function AuditPageWithAuth() {
  return (
    <AuthGuard>
      <RoleGuard allowedRoles={['Administrator', 'DPO']}>
        <AuditPage />
      </RoleGuard>
    </AuthGuard>
  );
}
