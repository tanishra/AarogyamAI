'use client';

import { useState } from 'react';
import { AuthGuard } from '@/lib/auth/AuthGuard';
import { RoleGuard } from '@/lib/auth/RoleGuard';
import { AppShell, PageHeader, PanelTabs, panelId, panelTabId } from '@/components/common';
import { Navigation } from '@/components/Navigation';
import { useI18n } from '@/lib/i18n';
import ConsentRecordList from '@/components/consent/ConsentRecordList';
import ConsentWithdrawalQueue from '@/components/consent/ConsentWithdrawalQueue';
import GrievanceQueue from '@/components/grievance/GrievanceQueue';
import DataAccessRequestList from '@/components/consent/DataAccessRequestList';
import ComplianceReportGenerator from '@/components/compliance/ComplianceReportGenerator';

type TabType = 'consent' | 'withdrawals' | 'grievances' | 'data-requests' | 'reports';

function DPOPage() {
  const { t } = useI18n();
  const [activeTab, setActiveTab] = useState<TabType>('consent');

  const tabs = [
    { id: 'consent' as TabType, label: t('admin.consentRecords') },
    { id: 'withdrawals' as TabType, label: t('admin.withdrawals') },
    { id: 'grievances' as TabType, label: t('admin.grievances') },
    { id: 'data-requests' as TabType, label: t('admin.dataRequests') },
    { id: 'reports' as TabType, label: t('admin.reports') },
  ];

  return (
    <>
      <Navigation />
      <AppShell>
        <PageHeader
          title={t('admin.dpoOps')}
          subtitle={t('admin.dpoOpsDesc')}
          badge="DPO"
        />

        <section className="relative mb-5 overflow-hidden rounded-3xl border border-emerald-200/70 bg-gradient-to-r from-[#e9fff6] via-[#f6fffb] to-[#eef8ff] p-5 animate-fade-up">
          <div className="pointer-events-none absolute -right-10 -top-12 h-40 w-40 rounded-full bg-emerald-200/45 blur-3xl" />
          <h2 className="text-xl font-semibold text-slate-900">{t('admin.complianceCenter')}</h2>
          <p className="mt-1 text-sm text-slate-600">
            {t('admin.complianceCenterDesc')}
          </p>
        </section>

        <div className="ui-surface mb-5 p-3">
          <PanelTabs tabs={tabs} value={activeTab} onChange={setActiveTab} />
        </div>

        <div
          role="tabpanel"
          id={panelId('consent')}
          aria-labelledby={panelTabId('consent')}
          hidden={activeTab !== 'consent'}
          className="ui-surface ui-surface-hover p-5 animate-fade-up"
        >
          <ConsentRecordList />
        </div>
        <div
          role="tabpanel"
          id={panelId('withdrawals')}
          aria-labelledby={panelTabId('withdrawals')}
          hidden={activeTab !== 'withdrawals'}
          className="ui-surface ui-surface-hover p-5 animate-fade-up"
        >
          <ConsentWithdrawalQueue />
        </div>
        <div
          role="tabpanel"
          id={panelId('grievances')}
          aria-labelledby={panelTabId('grievances')}
          hidden={activeTab !== 'grievances'}
          className="ui-surface ui-surface-hover p-5 animate-fade-up"
        >
          <GrievanceQueue />
        </div>
        <div
          role="tabpanel"
          id={panelId('data-requests')}
          aria-labelledby={panelTabId('data-requests')}
          hidden={activeTab !== 'data-requests'}
          className="ui-surface ui-surface-hover p-5 animate-fade-up"
        >
          <DataAccessRequestList />
        </div>
        <div
          role="tabpanel"
          id={panelId('reports')}
          aria-labelledby={panelTabId('reports')}
          hidden={activeTab !== 'reports'}
          className="ui-surface ui-surface-hover p-5 animate-fade-up"
        >
          <ComplianceReportGenerator />
        </div>
      </AppShell>
    </>
  );
}

export default function DPOPageWithAuth() {
  return (
    <AuthGuard>
      <RoleGuard allowedRoles={['DPO']}>
        <DPOPage />
      </RoleGuard>
    </AuthGuard>
  );
}
