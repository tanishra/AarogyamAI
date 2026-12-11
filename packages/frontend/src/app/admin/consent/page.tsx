'use client';

import { useRef, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { PageHeader, PanelTabs, EmptyState, SkeletonBlock, panelId, panelTabId } from '@/components/common';
import { Badge, Button, Select, Textarea } from '@/components/ui';
import { Inbox } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import { useFocusTrap } from '@/lib/useFocusTrap';

type Tab = 'consent' | 'grievances';

interface ConsentRecord {
  id: string;
  consent_type: string;
  status: string;
  patient_id: string;
  granted_at: string;
  data_categories: string[];
}

interface Grievance {
  id: string;
  status: 'pending' | 'investigating' | 'resolved' | 'escalated';
  description: string;
  patient_id: string;
  submitted_at: string;
  dpo_notes?: string;
}

export default function ConsentGrievancePage() {
  const { t } = useI18n();
  const [activeTab, setActiveTab] = useState<Tab>('consent');
  const [selectedGrievance, setSelectedGrievance] = useState<Grievance | null>(null);
  const [dpoNotes, setDpoNotes] = useState('');
  const queryClient = useQueryClient();
  const grievanceDialogRef = useRef<HTMLDivElement>(null);
  useFocusTrap(grievanceDialogRef, selectedGrievance !== null);

  const { data: consents = [], isLoading: consentsLoading } = useQuery({
    queryKey: ['consent-records-admin'],
    queryFn: async () => {
      const response = await fetch('/api/consent/records', {
        headers: { Authorization: `Bearer ${localStorage.getItem('token')}` },
      });
      if (!response.ok) throw new Error('Failed to fetch consents');
      const result = await response.json();
      return result.data as ConsentRecord[];
    },
    enabled: activeTab === 'consent',
  });

  const { data: grievances = [], isLoading: grievancesLoading } = useQuery({
    queryKey: ['grievances-admin'],
    queryFn: async () => {
      const response = await fetch('/api/grievances', {
        headers: { Authorization: `Bearer ${localStorage.getItem('token')}` },
      });
      if (!response.ok) throw new Error('Failed to fetch grievances');
      const result = await response.json();
      return result.data as Grievance[];
    },
    enabled: activeTab === 'grievances',
  });

  const updateGrievanceMutation = useMutation({
    mutationFn: async ({ id, status, notes }: { id: string; status: Grievance['status']; notes: string }) => {
      const response = await fetch(`/api/grievances/${id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${localStorage.getItem('token')}`,
        },
        body: JSON.stringify({ status, dpoNotes: notes }),
      });
      if (!response.ok) throw new Error('Failed to update grievance');
      return response.json();
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['grievances-admin'] });
      setSelectedGrievance(null);
      setDpoNotes('');
    },
  });

  const statusVariant = (status: string): 'success' | 'danger' | 'info' | 'warning' => {
    if (status === 'active' || status === 'resolved') return 'success';
    if (status === 'withdrawn' || status === 'expired' || status === 'escalated') return 'danger';
    if (status === 'investigating') return 'info';
    return 'warning';
  };

  const tableHeadCell = 'px-4 py-3 text-left text-2xs font-semibold uppercase tracking-wide text-faint';
  const tableCell = 'px-4 py-3 text-sm text-soft';

  return (
    <>
      <PageHeader
        title={t('admin.consentGrievance')}
        subtitle={t('admin.complianceWorkspace')}
        badge={t('admin.complianceOps')}
      />

      <PanelTabs
        tabs={[
          { id: 'consent' as Tab, label: t('admin.consentRecords') },
          { id: 'grievances' as Tab, label: t('admin.grievances') },
        ]}
        value={activeTab}
        onChange={setActiveTab}
      />

      <div
        role="tabpanel"
        id={panelId('consent')}
        aria-labelledby={panelTabId('consent')}
        hidden={activeTab !== 'consent'}
        className="animate-fade-up"
      >
        {consentsLoading ? (
          <SkeletonBlock rows={5} />
        ) : consents.length === 0 ? (
          <EmptyState icon={<Inbox className="h-5 w-5" aria-hidden />} title={t('admin.noConsents')} description={t('admin.consentsAppear')} />
        ) : (
          <div className="ui-surface overflow-hidden">
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-line">
                <thead className="bg-surface-muted">
                  <tr>
                    <th scope="col" className={tableHeadCell}>{t('queue.patient')}</th>
                    <th scope="col" className={tableHeadCell}>{t('admin.consentType')}</th>
                    <th scope="col" className={tableHeadCell}>{t('admin.granted')}</th>
                    <th scope="col" className={tableHeadCell}>{t('common.status')}</th>
                    <th scope="col" className={tableHeadCell}>{t('admin.dataCategories')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {consents.map((consent) => (
                    <tr key={consent.id} className="transition-colors duration-fast hover:bg-surface-muted/60">
                      <td className={`${tableCell} font-mono text-ink`}>{consent.patient_id.slice(0, 8)}…</td>
                      <td className={`${tableCell} font-medium text-ink`}>{consent.consent_type}</td>
                      <td className={`${tableCell} tnum`}>{new Date(consent.granted_at).toLocaleDateString()}</td>
                      <td className={tableCell}><Badge variant={statusVariant(consent.status)} dot>{consent.status}</Badge></td>
                      <td className={tableCell}>
                        <div className="flex flex-wrap gap-1">
                          {(consent.data_categories || []).map((category) => (
                            <span key={category} className="ui-chip">{category}</span>
                          ))}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
      <div
        role="tabpanel"
        id={panelId('grievances')}
        aria-labelledby={panelTabId('grievances')}
        hidden={activeTab !== 'grievances'}
        className="animate-fade-up"
      >
        {grievancesLoading ? (
          <SkeletonBlock rows={5} />
        ) : grievances.length === 0 ? (
          <EmptyState icon={<Inbox className="h-5 w-5" aria-hidden />} title={t('admin.noGrievances')} description={t('admin.noGrievancesDesc')} />
        ) : (
          <div className="ui-surface overflow-hidden">
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-line">
                <thead className="bg-surface-muted">
                  <tr>
                    <th scope="col" className={tableHeadCell}>{t('queue.patient')}</th>
                    <th scope="col" className={tableHeadCell}>{t('admin.submitted')}</th>
                    <th scope="col" className={tableHeadCell}>{t('common.status')}</th>
                    <th scope="col" className={tableHeadCell}>{t('common.description')}</th>
                    <th scope="col" className={tableHeadCell}>{t('admin.action')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {grievances.map((grievance) => (
                    <tr key={grievance.id} className="transition-colors duration-fast hover:bg-surface-muted/60">
                      <td className={`${tableCell} font-mono text-ink`}>{grievance.patient_id.slice(0, 8)}…</td>
                      <td className={`${tableCell} tnum`}>{new Date(grievance.submitted_at).toLocaleDateString()}</td>
                      <td className={tableCell}><Badge variant={statusVariant(grievance.status)} dot>{grievance.status}</Badge></td>
                      <td className={`${tableCell} max-w-lg truncate`}>{grievance.description}</td>
                      <td className={tableCell}>
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => { setSelectedGrievance(grievance); setDpoNotes(grievance.dpo_notes || ''); }}
                        >
                          {t('admin.manage')}
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {selectedGrievance ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-4">
          <div
            ref={grievanceDialogRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="grievance-manage-dialog-title"
            className="ui-surface w-full max-w-xl p-5"
          >
            <h2 id="grievance-manage-dialog-title" className="ui-heading text-lg">{t('admin.manageGrievance')}</h2>
            <p className="ui-subtle mt-2 text-sm">{selectedGrievance.description}</p>
            <div className="mt-4 space-y-3">
              <Select
                aria-label={t('common.status')}
                value={selectedGrievance.status}
                onChange={(e) => setSelectedGrievance({ ...selectedGrievance, status: e.target.value as Grievance['status'] })}
              >
                <option value="pending">{t('admin.statusPending')}</option>
                <option value="investigating">{t('admin.statusInvestigating')}</option>
                <option value="resolved">{t('admin.statusResolved')}</option>
                <option value="escalated">{t('admin.statusEscalated')}</option>
              </Select>
              <Textarea
                aria-label={t('admin.dpoNotes')}
                value={dpoNotes}
                onChange={(e) => setDpoNotes(e.target.value)}
                rows={4}
                placeholder={t('admin.dpoNotes')}
              />
            </div>
            <div className="mt-4 flex justify-end gap-2">
              <Button variant="secondary" autoFocus onClick={() => setSelectedGrievance(null)}>{t('common.cancel')}</Button>
              <Button
                loading={updateGrievanceMutation.isPending}
                onClick={() => updateGrievanceMutation.mutate({ id: selectedGrievance.id, status: selectedGrievance.status, notes: dpoNotes })}
              >
                {updateGrievanceMutation.isPending ? t('common.saving') : t('common.save')}
              </Button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
