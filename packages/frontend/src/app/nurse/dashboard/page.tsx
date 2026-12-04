'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AuthGuard, useAuth } from '@/lib/auth';
import { useEventStream } from '@/lib/useEventStream';
import { useI18n } from '@/lib/i18n';
import {
  AnimatedButton,
  AppShell,
  EmptyState,
  PageHeader,
  PanelTabs,
  panelId,
  panelTabId,
  Skeleton,
  StatTile,
} from '@/components/common';
import { PatientHistoryPanel } from '@/components/nurse/PatientHistoryPanel';
import { ProfileWorkspace } from '@/components/profile/ProfileWorkspace';

interface QueuePatient {
  queue_id: string;
  patient_id: string;
  session_id: string;
  patient_name: string;
  patient_email: string;
  status: string;
  priority: 'emergency' | 'urgent' | 'routine';
  chat_completed_at: string;
  emergency_detected: boolean;
}

interface Summary {
  chiefComplaint: string;
  symptoms: string[];
  duration: string;
  severity: string;
  medicalHistory: string[];
  currentMedications: string[];
  allergies: string[];
}

type NurseTab = 'vitals' | 'history';
type QueueFilter = 'all' | 'emergency' | 'urgent' | 'routine' | 'vitals_added';
type DashboardTab = 'workflow' | 'profile';

function NurseDashboardContent() {
  const { token, user, logout } = useAuth();
  const { t } = useI18n();
  const queryClient = useQueryClient();

  const [selectedPatient, setSelectedPatient] = useState<QueuePatient | null>(null);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [activeTab, setActiveTab] = useState<NurseTab>('vitals');
  const [queueFilter, setQueueFilter] = useState<QueueFilter>('all');
  const [dashboardTab, setDashboardTab] = useState<DashboardTab>('workflow');

  const [vitals, setVitals] = useState({
    bloodPressureSystolic: '',
    bloodPressureDiastolic: '',
    heartRate: '',
    temperatureFahrenheit: '',
    oxygenSaturation: '',
    respiratoryRate: '',
    weightKg: '',
    heightCm: '',
    notes: '',
  });

  useEventStream('/api/events/stream', [['nurseQueue']]);

  const { data: queueData, dataUpdatedAt: queueUpdatedAt, isLoading } = useQuery({
    queryKey: ['nurseQueue'],
    queryFn: async () => {
      const response = await fetch('/api/nurse/queue', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!response.ok) throw new Error('Failed to fetch nurse queue');
      return response.json();
    },
    refetchInterval: 120000, // SSE is primary; slow poll as fallback
    enabled: !!token,
  });

  const patients = useMemo<QueuePatient[]>(
    () => queueData?.data?.patients || [],
    [queueData?.data?.patients]
  );

  const waitMinutesFor = (chatCompletedAt: string) =>
    Math.max(1, Math.floor((queueUpdatedAt - new Date(chatCompletedAt).getTime()) / 60000));

  const activeCount = useMemo(() => patients.length, [patients]);
  const emergencyCount = useMemo(() => patients.filter((p) => p.priority === 'emergency').length, [patients]);
  const vitalsAddedCount = useMemo(() => patients.filter((p) => p.status === 'vitals_added').length, [patients]);
  const avgWaitMinutes = useMemo(() => {
    if (!patients.length) return 0;
    const total = patients.reduce((sum, patient) => {
      const wait = Math.max(1, Math.floor((queueUpdatedAt - new Date(patient.chat_completed_at).getTime()) / 60000));
      return sum + wait;
    }, 0);
    return Math.round(total / patients.length);
  }, [patients, queueUpdatedAt]);
  const filteredPatients = useMemo(() => {
    if (queueFilter === 'all') return patients;
    if (queueFilter === 'vitals_added') return patients.filter((p) => p.status === 'vitals_added');
    return patients.filter((p) => p.priority === queueFilter);
  }, [patients, queueFilter]);

  const queueFilterLabels: Record<QueueFilter, string> = {
    all: t('common.all'),
    emergency: t('queue.emergency'),
    urgent: t('queue.urgent'),
    routine: t('queue.routine'),
    vitals_added: t('dash.vitalsAdded'),
  };
  const queueFilterLabel = queueFilterLabels[queueFilter];

  const fetchPatientSummary = async (patient: QueuePatient) => {
    const response = await fetch(
      `/api/nurse/patient/${patient.patient_id}/summary?sessionId=${patient.session_id}`,
      { headers: { Authorization: `Bearer ${token}` } }
    );

    if (!response.ok) throw new Error('Failed to load patient summary');
    const payload = await response.json();
    setSelectedPatient(patient);
    setSummary(payload?.data?.summary || null);
  };

  const addVitalsMutation = useMutation({
    mutationFn: async () => {
      if (!selectedPatient) return;
      const response = await fetch(`/api/nurse/patient/${selectedPatient.patient_id}/vitals`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          patientId: selectedPatient.patient_id,
          sessionId: selectedPatient.session_id,
          bloodPressureSystolic: vitals.bloodPressureSystolic ? Number(vitals.bloodPressureSystolic) : undefined,
          bloodPressureDiastolic: vitals.bloodPressureDiastolic ? Number(vitals.bloodPressureDiastolic) : undefined,
          heartRate: vitals.heartRate ? Number(vitals.heartRate) : undefined,
          temperatureFahrenheit: vitals.temperatureFahrenheit ? Number(vitals.temperatureFahrenheit) : undefined,
          oxygenSaturation: vitals.oxygenSaturation ? Number(vitals.oxygenSaturation) : undefined,
          respiratoryRate: vitals.respiratoryRate ? Number(vitals.respiratoryRate) : undefined,
          weightKg: vitals.weightKg ? Number(vitals.weightKg) : undefined,
          heightCm: vitals.heightCm ? Number(vitals.heightCm) : undefined,
          notes: vitals.notes || undefined,
        }),
      });
      if (!response.ok) throw new Error('Failed to submit vitals');
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['nurseQueue'] });
    },
  });

  const markReadyMutation = useMutation({
    mutationFn: async () => {
      if (!selectedPatient) return;
      const response = await fetch(`/api/nurse/patient/${selectedPatient.patient_id}/ready`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ sessionId: selectedPatient.session_id }),
      });
      if (!response.ok) throw new Error('Failed to mark patient ready');
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['nurseQueue'] });
      setSelectedPatient(null);
      setSummary(null);
    },
  });

  const getPriorityStyle = (priority: QueuePatient['priority']) => {
    if (priority === 'emergency') return 'bg-red-100 text-red-700';
    if (priority === 'urgent') return 'bg-amber-100 text-amber-700';
    return 'bg-slate-100 text-slate-600';
  };

  const tabs = [
    { id: 'vitals' as NurseTab, label: t('vitals.title') },
    { id: 'history' as NurseTab, label: t('history.previousVitals') },
  ];

  return (
    <AppShell tone="nurse">
      <PageHeader
        title={t('dash.nurseTitle')}
        subtitle={t('dash.nurseSubtitle')}
        badge={t('dash.activeBadge', { count: activeCount })}
        actions={
          <div className="flex items-center gap-2">
            <AnimatedButton variant="secondary" onClick={() => queryClient.invalidateQueries({ queryKey: ['nurseQueue'] })}>
              {t('common.refresh')}
            </AnimatedButton>
            <AnimatedButton variant="secondary" onClick={logout}>{t('nav.logout')}</AnimatedButton>
          </div>
        }
      />

      <section className="relative mb-5 overflow-hidden rounded-3xl border border-cyan-200/70 bg-gradient-to-r from-[#e8f7ff] via-[#f2fbff] to-[#e8fffb] p-5 animate-fade-up">
        <div className="pointer-events-none absolute -right-8 -top-8 h-32 w-32 rounded-full bg-cyan-200/50 blur-2xl" />
        <h2 className="text-xl font-semibold text-slate-900">{t('dash.nurseHero')}</h2>
        <p className="mt-1 text-sm text-slate-600">
          {t('dash.nurseHeroDesc')}
        </p>
      </section>

      <div className="mb-5 grid grid-cols-1 gap-4 md:grid-cols-3">
        <StatTile label={t('dash.queue')} value={activeCount} trend={t('dash.awaitingVitals')} />
        <StatTile label={t('dash.emergencyPriority')} value={emergencyCount} trend={t('dash.immediateReview')} tone={emergencyCount > 0 ? 'danger' : 'default'} />
        <StatTile label={t('dash.avgWait')} value={`${avgWaitMinutes}m`} trend={t('dash.withVitals', { count: vitalsAddedCount })} />
      </div>

      <div className="mb-5 grid grid-cols-1 gap-4 md:grid-cols-3">
        <StatTile label={t('dash.onShift')} value={user?.name || t('dash.nurseFallback')} trend={user?.email || ''} />
        <StatTile label={t('dash.vitalsAdded')} value={vitalsAddedCount} trend={t('dash.readyHandoff')} tone={vitalsAddedCount > 0 ? 'success' : 'default'} />
        <StatTile label={t('dash.queueFilter')} value={queueFilterLabel} trend={t('dash.queueScope')} />
      </div>

      <PanelTabs
        idPrefix="outer-"
        tabs={[
          { id: 'workflow', label: t('dash.tabWorkflow') },
          { id: 'profile', label: t('profile.title') },
        ]}
        value={dashboardTab}
        onChange={setDashboardTab}
      />

      <div
        role="tabpanel"
        id={panelId('profile', 'outer-')}
        aria-labelledby={panelTabId('profile', 'outer-')}
        hidden={dashboardTab !== 'profile'}
      >
        <ProfileWorkspace role="Nurse" />
      </div>
      <div
        role="tabpanel"
        id={panelId('workflow', 'outer-')}
        aria-labelledby={panelTabId('workflow', 'outer-')}
        hidden={dashboardTab !== 'workflow'}
        className="grid grid-cols-1 gap-6 lg:grid-cols-12"
      >
        <aside className="lg:col-span-4">
          <div className="ui-surface overflow-hidden">
            <div className="border-b border-slate-200 px-4 py-3">
              <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">{t('dash.queue')}</h2>
              <div className="mt-2 flex flex-wrap gap-2">
                {[
                  ['all', t('common.all')],
                  ['emergency', t('queue.emergency')],
                  ['urgent', t('queue.urgent')],
                  ['routine', t('queue.routine')],
                  ['vitals_added', t('dash.vitalsAdded')],
                ].map(([id, label]) => (
                  <button
                    key={id}
                    onClick={() => setQueueFilter(id as QueueFilter)}
                    className={`rounded-full px-2.5 py-1 text-[11px] font-semibold transition-all ${
                      queueFilter === id
                        ? 'bg-cyan-600 text-white'
                        : 'border border-cyan-200 bg-white text-cyan-700 hover:scale-105'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
            <div className="max-h-[70vh] divide-y divide-slate-200 overflow-y-auto">
              {isLoading ? (
                <div className="space-y-3 p-4">
                  <Skeleton className="h-16 w-full" />
                  <Skeleton className="h-16 w-full" />
                  <Skeleton className="h-16 w-full" />
                </div>
              ) : filteredPatients.length === 0 ? (
                <div className="p-4">
                  <EmptyState title={t('dash.queueEmpty')} description={t('dash.queueEmptyFilter')} />
                </div>
              ) : (
                filteredPatients.map((patient) => (
                  <button
                    key={patient.queue_id}
                    onClick={() => {
                      void fetchPatientSummary(patient);
                    }}
                    className={`w-full px-4 py-4 text-left transition-all hover:bg-cyan-50/60 ${
                      selectedPatient?.queue_id === patient.queue_id ? 'bg-gradient-to-r from-cyan-50 to-blue-50' : 'bg-white'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-sm font-semibold text-slate-900">{patient.patient_name}</p>
                        <p className="mt-1 text-xs text-slate-500">{patient.patient_email}</p>
                      </div>
                      <span className={`rounded-full px-2 py-1 text-[10px] font-semibold uppercase ${getPriorityStyle(patient.priority)}`}>
                        {patient.priority}
                      </span>
                    </div>
                    <p className="mt-2 text-xs text-slate-500">
                      {t('queue.waiting')} {waitMinutesFor(patient.chat_completed_at)} min
                    </p>
                    <p className="mt-1 text-[11px] font-medium text-slate-500">
                      {t('queue.status')}: {patient.status}
                      {patient.emergency_detected ? ` • ${t('queue.emergencySignal')}` : ''}
                    </p>
                  </button>
                ))
              )}
            </div>
          </div>
        </aside>

        <section className="lg:col-span-8">
          {!selectedPatient ? (
            <EmptyState title={t('dash.selectPatient')} description={t('dash.selectPatientDescNurse')} />
          ) : (
            <div className="space-y-5">
              <div className="ui-surface ui-surface-hover p-5">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <h3 className="text-xl font-bold text-slate-900">{selectedPatient.patient_name}</h3>
                    <p className="mt-1 text-sm text-slate-500">{t('dash.triageStatus')}</p>
                  </div>
                  <span className={`rounded-full px-3 py-1 text-xs font-semibold uppercase ${getPriorityStyle(selectedPatient.priority)}`}>
                    {selectedPatient.priority}
                  </span>
                </div>
                <div className="mt-3 flex flex-wrap gap-2">
                  <Link href={`/nurse/vitals/${selectedPatient.patient_id}?sessionId=${selectedPatient.session_id}`}>
                    <AnimatedButton size="sm" variant="secondary">{t('dash.openVitalsPage')}</AnimatedButton>
                  </Link>
                  <Link href={`/nurse/patient/${selectedPatient.patient_id}/history`}>
                    <AnimatedButton size="sm" variant="secondary">{t('dash.openHistory')}</AnimatedButton>
                  </Link>
                </div>

                {summary ? (
                  <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-3">
                    <div className="rounded-xl border border-slate-200 bg-slate-50/75 p-3">
                      <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{t('queue.complaint')}</p>
                      <p className="mt-1 text-sm text-slate-800">{summary.chiefComplaint || t('common.notCaptured')}</p>
                    </div>
                    <div className="rounded-xl border border-slate-200 bg-slate-50/75 p-3">
                      <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{t('common.symptoms')}</p>
                      <p className="mt-1 text-sm text-slate-800">{summary.symptoms?.join(', ') || t('common.notCaptured')}</p>
                    </div>
                    <div className="rounded-xl border border-slate-200 bg-slate-50/75 p-3">
                      <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{t('history.medicalHistory')}</p>
                      <p className="mt-1 text-sm text-slate-800">{summary.medicalHistory?.join(', ') || t('common.noneReported')}</p>
                    </div>
                  </div>
                ) : null}
              </div>

              <PanelTabs idPrefix="inner-" tabs={tabs} value={activeTab} onChange={setActiveTab} />

              <div
                role="tabpanel"
                id={panelId('vitals', 'inner-')}
                aria-labelledby={panelTabId('vitals', 'inner-')}
                hidden={activeTab !== 'vitals'}
              >
                <div className="ui-surface ui-surface-hover p-5">
                  <h3 className="mb-4 text-lg font-semibold text-slate-900">{t('vitals.title')}</h3>
                  <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                    {[
                      ['bloodPressureSystolic', t('vitals.systolicBp')],
                      ['bloodPressureDiastolic', t('vitals.diastolicBp')],
                      ['heartRate', `${t('vitals.hr')} (bpm)`],
                      ['temperatureFahrenheit', `${t('vitals.temp')} (°F)`],
                      ['oxygenSaturation', `${t('vitals.spo2')} (%)`],
                      ['respiratoryRate', t('vitals.rr')],
                      ['weightKg', `${t('vitals.weight')} (kg)`],
                      ['heightCm', `${t('vitals.height')} (cm)`],
                    ].map(([key, label]) => (
                      <div key={key}>
                        <label className="mb-1 block text-sm font-medium text-slate-700">{label}</label>
                        <input
                          type="number"
                          value={vitals[key as keyof typeof vitals]}
                          onChange={(e) => setVitals((prev) => ({ ...prev, [key]: e.target.value }))}
                          className="ui-focus-ring w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm transition-all hover:border-cyan-300"
                        />
                      </div>
                    ))}
                  </div>

                  <div className="mt-4">
                    <label className="mb-1 block text-sm font-medium text-slate-700">{t('review.notes')}</label>
                    <textarea
                      value={vitals.notes}
                      onChange={(e) => setVitals((prev) => ({ ...prev, notes: e.target.value }))}
                      rows={3}
                      className="ui-focus-ring w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm transition-all hover:border-cyan-300"
                      placeholder={t('vitals.notesPlaceholder')}
                    />
                  </div>

                  <div className="mt-5 flex flex-wrap justify-end gap-2">
                    <AnimatedButton
                      variant="secondary"
                      onClick={() => addVitalsMutation.mutate()}
                      disabled={addVitalsMutation.isPending}
                    >
                      {addVitalsMutation.isPending ? t('common.loading') : t('vitals.save')}
                    </AnimatedButton>
                    <AnimatedButton onClick={() => markReadyMutation.mutate()} disabled={markReadyMutation.isPending}>
                      {markReadyMutation.isPending ? t('vitals.marking') : t('vitals.markReady')}
                    </AnimatedButton>
                  </div>
                </div>
              </div>

              <div
                role="tabpanel"
                id={panelId('history', 'inner-')}
                aria-labelledby={panelTabId('history', 'inner-')}
                hidden={activeTab !== 'history'}
              >
                <PatientHistoryPanel patientId={selectedPatient.patient_id} token={token || ''} />
              </div>
            </div>
          )}
        </section>
      </div>
    </AppShell>
  );
}

export default function NurseDashboardPage() {
  return (
    <AuthGuard>
      <NurseDashboardContent />
    </AuthGuard>
  );
}
