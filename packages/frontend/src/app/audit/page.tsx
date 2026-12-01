'use client';

import { useState } from 'react';
import { AuthGuard } from '@/lib/auth/AuthGuard';
import { RoleGuard } from '@/lib/auth/RoleGuard';
import { Navigation } from '@/components/Navigation';
import { AppShell, PanelTabs, panelId, panelTabId } from '@/components/common';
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
        <div className="mb-6 overflow-hidden rounded-[22px] border border-rose-300/45 bg-gradient-to-r from-rose-700 via-orange-700 to-amber-600 px-6 py-6 text-white shadow-2xl shadow-rose-900/30">
          <p className="ui-chip border-white/30 bg-white/10 text-rose-100">{t('admin.securityOps')}</p>
          <h1 className="mt-3 text-3xl font-bold">{t('admin.auditCenter')}</h1>
          <p className="mt-1 text-sm text-rose-100/90">{t('admin.auditCenterDesc')}</p>
        </div>

        <div className="ui-surface mb-5 border-orange-200/70 bg-gradient-to-r from-orange-50 to-amber-50 p-3">
          <PanelTabs tabs={tabs} value={activeTab} onChange={setActiveTab} />
        </div>

        <div
          role="tabpanel"
          id={panelId('logs')}
          aria-labelledby={panelTabId('logs')}
          hidden={activeTab !== 'logs'}
          className="space-y-5 animate-fade-up"
        >
          <div className="ui-surface border-rose-200/80 bg-gradient-to-br from-rose-50 to-white p-5">
            <AuditLogSearch />
          </div>
          <div className="ui-surface border-orange-200/80 bg-gradient-to-br from-orange-50 to-white p-5">
            <AuditLogTable />
          </div>
        </div>
        <div
          role="tabpanel"
          id={panelId('patterns')}
          aria-labelledby={panelTabId('patterns')}
          hidden={activeTab !== 'patterns'}
          className="animate-fade-up"
        >
          <div className="ui-surface border-cyan-200/80 bg-gradient-to-br from-cyan-50 to-white p-5"><AccessPatternViewer /></div>
        </div>
        <div
          role="tabpanel"
          id={panelId('anomalies')}
          aria-labelledby={panelTabId('anomalies')}
          hidden={activeTab !== 'anomalies'}
          className="animate-fade-up"
        >
          <div className="ui-surface border-amber-200/80 bg-gradient-to-br from-amber-50 to-white p-5"><AnomalyAlertList /></div>
        </div>
        <div
          role="tabpanel"
          id={panelId('verification')}
          aria-labelledby={panelTabId('verification')}
          hidden={activeTab !== 'verification'}
          className="animate-fade-up"
        >
          <div className="ui-surface border-emerald-200/80 bg-gradient-to-br from-emerald-50 to-white p-5"><LogVerification /></div>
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
