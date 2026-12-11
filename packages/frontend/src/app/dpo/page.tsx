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

        <section className="ui-surface mb-5 p-5">
          <h2 className="ui-heading text-base">{t('admin.complianceCenter')}</h2>
          <p className="ui-subtle mt-1 text-sm">
            {t('admin.complianceCenterDesc')}
          </p>
        </section>

        <PanelTabs tabs={tabs} value={activeTab} onChange={setActiveTab} />

        <div
          role="tabpanel"
          id={panelId('consent')}
          aria-labelledby={panelTabId('consent')}
          hidden={activeTab !== 'consent'}
          className="animate-fade-up"
        >
          <ConsentRecordList />
        </div>
        <div
          role="tabpanel"
          id={panelId('withdrawals')}
          aria-labelledby={panelTabId('withdrawals')}
          hidden={activeTab !== 'withdrawals'}
          className="animate-fade-up"
        >
          <ConsentWithdrawalQueue />
        </div>
        <div
          role="tabpanel"
          id={panelId('grievances')}
          aria-labelledby={panelTabId('grievances')}
          hidden={activeTab !== 'grievances'}
          className="animate-fade-up"
        >
          <GrievanceQueue />
        </div>
        <div
          role="tabpanel"
          id={panelId('data-requests')}
          aria-labelledby={panelTabId('data-requests')}
          hidden={activeTab !== 'data-requests'}
          className="animate-fade-up"
        >
          <DataAccessRequestList />
        </div>
        <div
          role="tabpanel"
          id={panelId('reports')}
          aria-labelledby={panelTabId('reports')}
          hidden={activeTab !== 'reports'}
          className="animate-fade-up"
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
