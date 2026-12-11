'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Activity,
  ChevronRight,
  ClipboardList,
  Clock,
  FileText,
  ListFilter,
  LogOut,
  RefreshCw,
  Stethoscope,
  TriangleAlert,
  UserCheck,
} from 'lucide-react';
import { AuthGuard, useAuth } from '@/lib/auth';
import { useEventStream } from '@/lib/useEventStream';
import { useI18n } from '@/lib/i18n';
import { AppShell, PageHeader, PanelTabs, panelId, panelTabId } from '@/components/common';
import { Badge, Button, EmptyState, Input, Skeleton, Textarea, cn } from '@/components/ui';
import { NurseStatCard } from '@/components/nurse/NurseStatCard';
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
type StatusVariant = 'neutral' | 'success' | 'warning' | 'danger' | 'info';

const QUEUE_STATUS_VARIANTS: Record<string, StatusVariant> = {
  chat_completed: 'warning',
  waiting: 'warning',
  vitals_added: 'info',
  'vitals-in-progress': 'info',
  in_progress: 'info',
  ready_for_doctor: 'success',
  ready: 'success',
};

const QUEUE_PRIORITY_VARIANTS: Record<QueuePatient['priority'], StatusVariant> = {
  emergency: 'danger',
  urgent: 'warning',
  routine: 'neutral',
};

const statusVariant = (status: string): StatusVariant => QUEUE_STATUS_VARIANTS[status] ?? 'neutral';
const priorityVariant = (priority: QueuePatient['priority']): StatusVariant =>
  QUEUE_PRIORITY_VARIANTS[priority] ?? 'neutral';

/**
 * Rows are keyed by queue_id + the fields SSE updates mutate. When an
 * invalidation refetch changes status/priority/emergency flag, the new key
 * remounts just that row so `animate-fade-in` replays — a subtle fade on
 * changed rows only, with no layout shift and no tracking state.
 */
const queueRowKey = (patient: QueuePatient) =>
  `${patient.queue_id}:${patient.status}:${patient.priority}:${patient.emergency_detected}`;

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

  const tabs = [
    { id: 'vitals' as NurseTab, label: t('vitals.title') },
    { id: 'history' as NurseTab, label: t('history.previousVitals') },
  ];

  const cardioFields = [
    ['bloodPressureSystolic', t('vitals.systolicBp')],
    ['bloodPressureDiastolic', t('vitals.diastolicBp')],
    ['heartRate', `${t('vitals.hr')} (bpm)`],
    ['temperatureFahrenheit', `${t('vitals.temp')} (°F)`],
    ['oxygenSaturation', `${t('vitals.spo2')} (%)`],
    ['respiratoryRate', t('vitals.rr')],
  ] as const;

  const measurementFields = [
    ['weightKg', `${t('vitals.weight')} (kg)`],
    ['heightCm', `${t('vitals.height')} (cm)`],
  ] as const;

  return (
    <AppShell tone="nurse">
      <PageHeader
        title={t('dash.nurseTitle')}
        subtitle={t('dash.nurseSubtitle')}
        badge={t('dash.activeBadge', { count: activeCount })}
        actions={
          <div className="flex items-center gap-2">
            <Button
              variant="secondary"
              icon={RefreshCw}
              onClick={() => queryClient.invalidateQueries({ queryKey: ['nurseQueue'] })}
            >
              {t('common.refresh')}
            </Button>
            <Button variant="secondary" icon={LogOut} onClick={logout}>{t('nav.logout')}</Button>
          </div>
        }
      />

      <section className="ui-surface mb-6 flex items-start gap-4 p-5">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-accent-soft text-accent">
          <Stethoscope className="h-6 w-6" aria-hidden />
        </span>
        <div>
          <h2 className="ui-heading text-lg">{t('dash.nurseHero')}</h2>
          <p className="ui-subtle mt-1 max-w-2xl text-sm">{t('dash.nurseHeroDesc')}</p>
        </div>
      </section>

      <div className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        <NurseStatCard label={t('dash.queue')} value={activeCount} hint={t('dash.awaitingVitals')} icon={ClipboardList} />
        <NurseStatCard
          label={t('dash.emergencyPriority')}
          value={emergencyCount}
          hint={t('dash.immediateReview')}
          icon={TriangleAlert}
          tone={emergencyCount > 0 ? 'danger' : 'default'}
        />
        <NurseStatCard
          label={t('dash.avgWait')}
          value={`${avgWaitMinutes}m`}
          hint={t('dash.withVitals', { count: vitalsAddedCount })}
          icon={Clock}
        />
        <NurseStatCard
          label={t('dash.onShift')}
          value={user?.name || t('dash.nurseFallback')}
          hint={user?.email || ''}
          icon={UserCheck}
        />
        <NurseStatCard
          label={t('dash.vitalsAdded')}
          value={vitalsAddedCount}
          hint={t('dash.readyHandoff')}
          icon={Activity}
          tone={vitalsAddedCount > 0 ? 'success' : 'default'}
        />
        <NurseStatCard label={t('dash.queueFilter')} value={queueFilterLabel} hint={t('dash.queueScope')} icon={ListFilter} />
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
        <aside className="lg:col-span-5 xl:col-span-4">
          <div className="ui-surface overflow-hidden">
            <div className="border-b border-line px-4 py-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-2xs font-semibold uppercase tracking-[0.12em] text-faint">{t('dash.queue')}</h2>
                <Badge variant="neutral" className="tnum">{filteredPatients.length}</Badge>
              </div>
              <div className="mt-2.5 flex flex-wrap gap-1.5">
                {(
                  [
                    ['all', t('common.all')],
                    ['emergency', t('queue.emergency')],
                    ['urgent', t('queue.urgent')],
                    ['routine', t('queue.routine')],
                    ['vitals_added', t('dash.vitalsAdded')],
                  ] as const
                ).map(([id, label]) => (
                  <button
                    type="button"
                    key={id}
                    onClick={() => setQueueFilter(id)}
                    aria-pressed={queueFilter === id}
                    className={cn(
                      'ui-focus-ring rounded-full border px-2.5 py-1 text-xs font-semibold transition-colors duration-fast',
                      queueFilter === id
                        ? 'border-brand bg-brand text-white'
                        : 'border-line bg-surface text-soft hover:border-line-strong hover:text-ink'
                    )}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
            <div className="max-h-[70vh] divide-y divide-line overflow-y-auto">
              {isLoading ? (
                <div className="space-y-3 p-4">
                  <Skeleton className="h-16 w-full" />
                  <Skeleton className="h-16 w-full" />
                  <Skeleton className="h-16 w-full" />
                </div>
              ) : filteredPatients.length === 0 ? (
                <div className="p-4">
                  <EmptyState
                    icon={ClipboardList}
                    title={t('dash.queueEmpty')}
                    description={t('dash.queueEmptyFilter')}
                    className="border-dashed shadow-none"
                  />
                </div>
              ) : (
                filteredPatients.map((patient) => {
                  const selected = selectedPatient?.queue_id === patient.queue_id;
                  return (
                    <button
                      type="button"
                      key={queueRowKey(patient)}
                      onClick={() => {
                        void fetchPatientSummary(patient);
                      }}
                      aria-current={selected ? 'true' : undefined}
                      className={cn(
                        'block w-full animate-fade-in border-l-2 px-4 py-3 text-left transition-colors duration-fast hover:bg-surface-muted',
                        selected ? 'border-brand bg-brand-soft/40' : 'border-transparent bg-surface'
                      )}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <p className="truncate text-sm font-semibold text-ink">{patient.patient_name}</p>
                        <ChevronRight
                          className={cn('h-4 w-4 shrink-0 transition-colors', selected ? 'text-brand' : 'text-faint')}
                          aria-hidden
                        />
                      </div>
                      <p className="mt-0.5 truncate text-xs text-faint">
                        <span className="tnum">{patient.patient_id}</span>
                        {' · '}
                        {patient.patient_email}
                      </p>
                      <div className="mt-2 flex flex-wrap items-center gap-1.5">
                        <Badge variant={statusVariant(patient.status)} dot>
                          {patient.status}
                        </Badge>
                        <Badge variant={priorityVariant(patient.priority)}>{patient.priority}</Badge>
                        <span className="ml-auto inline-flex items-center gap-1 text-xs text-soft">
                          <Clock className="h-3.5 w-3.5" aria-hidden />
                          <span className="tnum">
                            {t('queue.waiting')} {waitMinutesFor(patient.chat_completed_at)} min
                          </span>
                        </span>
                      </div>
                      {patient.emergency_detected ? (
                        <p className="mt-1.5 inline-flex items-center gap-1 text-xs font-semibold text-danger">
                          <TriangleAlert className="h-3.5 w-3.5" aria-hidden />
                          {t('queue.emergencySignal')}
                        </p>
                      ) : null}
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </aside>

        <section className="lg:col-span-7 xl:col-span-8">
          {!selectedPatient ? (
            <EmptyState
              icon={UserCheck}
              title={t('dash.selectPatient')}
              description={t('dash.selectPatientDescNurse')}
            />
          ) : (
            <div className="space-y-5">
              <div className="ui-surface p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="ui-heading truncate text-xl">{selectedPatient.patient_name}</h3>
                    <p className="mt-1 text-sm text-soft">{t('dash.triageStatus')}</p>
                    <p className="tnum mt-0.5 text-xs text-faint">{selectedPatient.patient_id}</p>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Badge variant={priorityVariant(selectedPatient.priority)}>{selectedPatient.priority}</Badge>
                    <Badge variant={statusVariant(selectedPatient.status)} dot>
                      {selectedPatient.status}
                    </Badge>
                  </div>
                </div>
                <div className="mt-4 flex flex-wrap gap-2">
                  <Link href={`/nurse/vitals/${selectedPatient.patient_id}?sessionId=${selectedPatient.session_id}`}>
                    <Button size="sm" variant="secondary" icon={Activity}>{t('dash.openVitalsPage')}</Button>
                  </Link>
                  <Link href={`/nurse/patient/${selectedPatient.patient_id}/history`}>
                    <Button size="sm" variant="secondary" icon={FileText}>{t('dash.openHistory')}</Button>
                  </Link>
                </div>

                {summary ? (
                  <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-3">
                    <div className="rounded-lg border border-line bg-surface-muted p-3">
                      <p className="text-2xs font-semibold uppercase tracking-[0.12em] text-faint">{t('queue.complaint')}</p>
                      <p className="mt-1 text-sm text-ink">{summary.chiefComplaint || t('common.notCaptured')}</p>
                    </div>
                    <div className="rounded-lg border border-line bg-surface-muted p-3">
                      <p className="text-2xs font-semibold uppercase tracking-[0.12em] text-faint">{t('common.symptoms')}</p>
                      <p className="mt-1 text-sm text-ink">{summary.symptoms?.join(', ') || t('common.notCaptured')}</p>
                    </div>
                    <div className="rounded-lg border border-line bg-surface-muted p-3">
                      <p className="text-2xs font-semibold uppercase tracking-[0.12em] text-faint">{t('history.medicalHistory')}</p>
                      <p className="mt-1 text-sm text-ink">{summary.medicalHistory?.join(', ') || t('common.noneReported')}</p>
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
                <div className="ui-surface p-5">
                  <h3 className="ui-heading text-lg">{t('vitals.title')}</h3>

                  <fieldset className="mt-4">
                    <legend className="text-2xs font-semibold uppercase tracking-[0.12em] text-faint">
                      {t('vitals.groupCardio')}
                    </legend>
                    <div className="mt-2.5 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
                      {cardioFields.map(([key, label]) => (
                        <Input
                          key={key}
                          label={label}
                          type="number"
                          inputMode="decimal"
                          className="tnum"
                          value={vitals[key]}
                          onChange={(e) => setVitals((prev) => ({ ...prev, [key]: e.target.value }))}
                        />
                      ))}
                    </div>
                  </fieldset>

                  <fieldset className="mt-5">
                    <legend className="text-2xs font-semibold uppercase tracking-[0.12em] text-faint">
                      {t('vitals.groupBody')}
                    </legend>
                    <div className="mt-2.5 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
                      {measurementFields.map(([key, label]) => (
                        <Input
                          key={key}
                          label={label}
                          type="number"
                          inputMode="decimal"
                          className="tnum"
                          value={vitals[key]}
                          onChange={(e) => setVitals((prev) => ({ ...prev, [key]: e.target.value }))}
                        />
                      ))}
                    </div>
                  </fieldset>

                  <div className="mt-4">
                    <Textarea
                      label={t('review.notes')}
                      value={vitals.notes}
                      onChange={(e) => setVitals((prev) => ({ ...prev, notes: e.target.value }))}
                      rows={3}
                      placeholder={t('vitals.notesPlaceholder')}
                    />
                  </div>

                  {addVitalsMutation.isSuccess ? (
                    <div
                      role="status"
                      className="mt-4 rounded-md border border-success/40 bg-success-soft px-4 py-3 text-sm font-medium text-success"
                    >
                      {t('vitals.saved')}
                    </div>
                  ) : null}
                  {addVitalsMutation.error ? (
                    <div
                      role="alert"
                      className="mt-4 rounded-md border border-danger/40 bg-danger-soft px-4 py-3 text-sm font-medium text-danger"
                    >
                      {(addVitalsMutation.error as Error).message}
                    </div>
                  ) : null}
                  {markReadyMutation.error ? (
                    <div
                      role="alert"
                      className="mt-4 rounded-md border border-danger/40 bg-danger-soft px-4 py-3 text-sm font-medium text-danger"
                    >
                      {(markReadyMutation.error as Error).message}
                    </div>
                  ) : null}

                  <div className="mt-5 flex flex-wrap justify-end gap-2">
                    <Button
                      variant="secondary"
                      onClick={() => addVitalsMutation.mutate()}
                      loading={addVitalsMutation.isPending}
                    >
                      {addVitalsMutation.isPending ? t('common.loading') : t('vitals.save')}
                    </Button>
                    <Button onClick={() => markReadyMutation.mutate()} loading={markReadyMutation.isPending}>
                      {markReadyMutation.isPending ? t('vitals.marking') : t('vitals.markReady')}
                    </Button>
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
