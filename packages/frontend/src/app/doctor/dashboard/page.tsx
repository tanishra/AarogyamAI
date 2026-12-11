'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Activity,
  ChevronRight,
  ClipboardCheck,
  ClipboardList,
  FileText,
  LogOut,
  RefreshCw,
  Stethoscope,
  TriangleAlert,
  UserRound,
} from 'lucide-react';
import { AuthGuard, useAuth } from '@/lib/auth';
import { useEventStream } from '@/lib/useEventStream';
import { useI18n } from '@/lib/i18n';
import {
  AppShell,
  PanelTabs,
  panelId,
  panelTabId,
  PageHeader,
} from '@/components/common';
import { Badge, Button, EmptyState, Skeleton, cn } from '@/components/ui';
import { AIConsiderationsPanel } from '@/components/doctor/AIConsiderationsPanel';
import { ClinicalReasoningForm } from '@/components/doctor/ClinicalReasoningForm';
import { DoctorStatCard } from '@/components/doctor/DoctorStatCard';
import { ProfileWorkspace } from '@/components/profile/ProfileWorkspace';

interface QueuePatient {
  queue_id: string;
  patient_id: string;
  session_id: string;
  patient_name: string;
  patient_email: string;
  status: string;
  priority: 'emergency' | 'urgent' | 'routine';
  nurse_name?: string;
}

interface Consideration {
  id: string;
  conditionName: string;
  likelihood: 'high' | 'moderate' | 'low';
  urgency: 'urgent' | 'routine' | 'non-urgent';
  supportingFactors: string[];
  explanation: string;
  status: 'pending' | 'accepted' | 'modified' | 'rejected';
}

interface DoctorHistoryPayload {
  sessions?: Array<{ id: string; status: string; startedAt?: string; started_at?: string }>;
  vitalsHistory?: Array<{ id: string; recordedAt?: string; recorded_at?: string; flaggedAbnormal?: boolean; flagged_abnormal?: boolean }>;
  reasoningHistory?: Array<{ id: string; status?: string; created_at?: string }>;
}

interface PatientVitals {
  bloodPressureSystolic?: number | string | null;
  bloodPressureDiastolic?: number | string | null;
  heartRate?: number | string | null;
  temperatureFahrenheit?: number | string | null;
  oxygenSaturation?: number | string | null;
  respiratoryRate?: number | string | null;
  bmi?: number | string | null;
  heightCm?: number | string | null;
  weightKg?: number | string | null;
}

interface PatientContextPayload {
  vitals?: PatientVitals | null;
  summary?: {
    chiefComplaint?: string;
    symptoms?: string[];
  } | null;
  considerations?: Consideration[];
  reasoning?: {
    id: string;
    differentialDiagnosis?: string[];
    diagnosticPlan?: string;
    reasoningRationale?: string;
    finalNotes?: string;
  } | null;
}

interface CompletedPatient {
  patientId: string;
  patientName: string;
  patientEmail: string;
  lastComplaint?: string;
  lastPlan?: string;
  lastVisit: string;
  lastPriority?: 'emergency' | 'urgent' | 'routine';
}

type DashboardTab = 'workflow' | 'history' | 'profile';
type StatusVariant = 'neutral' | 'success' | 'warning' | 'danger' | 'info';

const QUEUE_STATUS_VARIANTS: Record<string, StatusVariant> = {
  ready_for_review: 'warning',
  under_review: 'info',
  in_progress: 'info',
  waiting: 'neutral',
  completed: 'success',
};

const QUEUE_PRIORITY_VARIANTS: Record<QueuePatient['priority'], StatusVariant> = {
  emergency: 'danger',
  urgent: 'warning',
  routine: 'neutral',
};

const statusVariant = (status: string): StatusVariant => QUEUE_STATUS_VARIANTS[status] ?? 'neutral';
const priorityVariant = (priority?: QueuePatient['priority']): StatusVariant =>
  (priority && QUEUE_PRIORITY_VARIANTS[priority]) || 'neutral';

/**
 * Rows are keyed by queue_id + the fields SSE updates mutate. When an
 * invalidation refetch changes status/priority/nurse assignment, the new key
 * remounts just that row so `animate-fade-in` replays — a subtle fade on
 * changed rows only, with no layout shift and no tracking state.
 */
const queueRowKey = (patient: QueuePatient) =>
  `${patient.queue_id}:${patient.status}:${patient.priority}:${patient.nurse_name ?? ''}`;

function DoctorDashboardContent() {
  const { token, user, logout } = useAuth();
  const { t } = useI18n();
  const queryClient = useQueryClient();

  const [selectedPatient, setSelectedPatient] = useState<QueuePatient | null>(null);
  const [patientContext, setPatientContext] = useState<PatientContextPayload | null>(null);
  const [considerations, setConsiderations] = useState<Consideration[]>([]);
  const [reasoning, setReasoning] = useState({
    differentialDiagnosis: '',
    diagnosticPlan: '',
    reasoningRationale: '',
    finalNotes: '',
  });
  const [reasoningId, setReasoningId] = useState<string | null>(null);
  const [dashboardTab, setDashboardTab] = useState<DashboardTab>('workflow');

  useEventStream('/api/events/stream', [['doctorQueue']]);

  const { data: queueData, isLoading } = useQuery({
    queryKey: ['doctorQueue'],
    queryFn: async () => {
      const response = await fetch('/api/doctor/queue', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!response.ok) throw new Error('Failed to fetch doctor queue');
      return response.json();
    },
    refetchInterval: 120000, // SSE is primary; slow poll as fallback
    enabled: !!token,
  });

  const patients = useMemo<QueuePatient[]>(
    () => queueData?.data?.patients || [],
    [queueData?.data?.patients]
  );

  const activeCount = useMemo(() => patients.length, [patients]);
  const urgentCount = useMemo(() => patients.filter((p) => p.priority !== 'routine').length, [patients]);
  const underReviewCount = useMemo(() => patients.filter((p) => p.status === 'under_review').length, [patients]);
  const unassignedNurseCount = useMemo(() => patients.filter((p) => !p.nurse_name).length, [patients]);

  const { data: historyData } = useQuery({
    queryKey: ['doctor-patient-history', selectedPatient?.patient_id],
    enabled: !!token && !!selectedPatient?.patient_id,
    queryFn: async () => {
      const response = await fetch(`/api/doctor/patient/${selectedPatient!.patient_id}/history`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!response.ok) throw new Error('Failed to load patient history');
      const payload = await response.json();
      return (payload?.data || {}) as DoctorHistoryPayload;
    },
  });

  const { data: completedPatientsData } = useQuery({
    queryKey: ['doctor-completed-patients'],
    enabled: !!token && dashboardTab === 'history',
    queryFn: async () => {
      const response = await fetch('/api/doctor/completed-patients', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!response.ok) throw new Error('Failed to load completed patients');
      return response.json();
    },
  });

  const fetchPatientContext = async (patient: QueuePatient) => {
    const response = await fetch(`/api/doctor/patient/${patient.patient_id}/context?sessionId=${patient.session_id}`, {
      headers: { Authorization: `Bearer ${token}` },
    });

    if (!response.ok) throw new Error('Failed to fetch patient context');
    const payload = await response.json();

    setPatientContext(payload?.data || null);
    setSelectedPatient(patient);
    setConsiderations(payload?.data?.considerations || []);

    if (payload?.data?.reasoning) {
      const existing = payload.data.reasoning;
      setReasoningId(existing.id);
      setReasoning({
        differentialDiagnosis: Array.isArray(existing.differentialDiagnosis)
          ? existing.differentialDiagnosis.join('\n')
          : '',
        diagnosticPlan: existing.diagnosticPlan || '',
        reasoningRationale: existing.reasoningRationale || '',
        finalNotes: existing.finalNotes || '',
      });
    } else {
      setReasoningId(null);
      setReasoning({
        differentialDiagnosis: '',
        diagnosticPlan: '',
        reasoningRationale: '',
        finalNotes: '',
      });
    }

    // Refetch history to get latest vitals count
    await queryClient.invalidateQueries({ queryKey: ['doctor-patient-history', patient.patient_id] });
  };

  const generateConsiderationsMutation = useMutation({
    mutationFn: async () => {
      if (!selectedPatient) return null;
      const response = await fetch(`/api/doctor/patient/${selectedPatient.patient_id}/considerations`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ sessionId: selectedPatient.session_id }),
      });
      if (!response.ok) throw new Error('Failed to generate considerations');
      return response.json();
    },
    onSuccess: (payload) => {
      if (payload?.data?.considerations) {
        setConsiderations(payload.data.considerations);
      }
    },
  });

  const updateConsiderationMutation = useMutation({
    mutationFn: async ({ considerationId, status }: { considerationId: string; status: string }) => {
      const response = await fetch(`/api/doctor/consideration/${considerationId}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ considerationId, status }),
      });
      if (!response.ok) throw new Error('Failed to update consideration');
      return response.json();
    },
    onSuccess: () => {
      if (selectedPatient) {
        void fetchPatientContext(selectedPatient);
      }
    },
  });

  const saveReasoningMutation = useMutation({
    mutationFn: async () => {
      if (!selectedPatient) return null;
      const response = await fetch(`/api/doctor/patient/${selectedPatient.patient_id}/reasoning`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          sessionId: selectedPatient.session_id,
          differentialDiagnosis: reasoning.differentialDiagnosis
            .split('\n')
            .map((line) => line.trim())
            .filter(Boolean),
          diagnosticPlan: reasoning.diagnosticPlan,
          reasoningRationale: reasoning.reasoningRationale,
          finalNotes: reasoning.finalNotes,
        }),
      });
      if (!response.ok) throw new Error('Failed to save reasoning');
      return response.json();
    },
    onSuccess: (payload) => {
      if (payload?.data?.reasoningId) {
        setReasoningId(payload.data.reasoningId);
      }
    },
  });

  const approveReasoningMutation = useMutation({
    mutationFn: async () => {
      if (!reasoningId) return null;
      const response = await fetch(`/api/doctor/reasoning/${reasoningId}/approve`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
      if (!response.ok) throw new Error('Failed to approve reasoning');
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['doctorQueue'] });
      setSelectedPatient(null);
      setPatientContext(null);
      setConsiderations([]);
      setReasoningId(null);
      setReasoning({
        differentialDiagnosis: '',
        diagnosticPlan: '',
        reasoningRationale: '',
        finalNotes: '',
      });
    },
  });

  const mutationError =
    generateConsiderationsMutation.error ||
    updateConsiderationMutation.error ||
    saveReasoningMutation.error ||
    approveReasoningMutation.error;

  const vitals = patientContext?.vitals;
  const summary = patientContext?.summary;

  return (
    <AppShell tone="doctor">
      <PageHeader
        title={t('dash.doctorTitle')}
        subtitle={t('dash.doctorSubtitle')}
        badge={t('dash.readyBadge', { count: activeCount })}
        actions={
          <div className="flex items-center gap-2">
            <Button
              variant="secondary"
              icon={RefreshCw}
              onClick={() => queryClient.invalidateQueries({ queryKey: ['doctorQueue'] })}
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
          <h2 className="ui-heading text-lg">{t('dash.doctorHero')}</h2>
          <p className="ui-subtle mt-1 max-w-2xl text-sm">{t('dash.doctorHeroDesc')}</p>
        </div>
      </section>

      <div className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        <DoctorStatCard
          label={t('dash.pendingReviews')}
          value={activeCount}
          hint={t('dash.awaitingPhysician')}
          icon={ClipboardCheck}
        />
        <DoctorStatCard
          label={t('dash.urgentCases')}
          value={urgentCount}
          hint={t('dash.prioritized')}
          icon={TriangleAlert}
          tone={urgentCount > 0 ? 'warning' : 'default'}
        />
        <DoctorStatCard
          label={t('dash.underReview')}
          value={underReviewCount}
          hint={t('dash.alreadyOpened')}
          icon={FileText}
        />
        <DoctorStatCard
          label={t('dash.onDuty')}
          value={user?.name || t('dash.doctorFallback')}
          hint={user?.email || ''}
          icon={UserRound}
        />
        <DoctorStatCard
          label={t('dash.noNurse')}
          value={unassignedNurseCount}
          hint={t('dash.needIntakeOwner')}
          icon={Stethoscope}
          tone={unassignedNurseCount > 0 ? 'warning' : 'default'}
        />
        <DoctorStatCard
          label={t('dash.queueHealth')}
          value={activeCount > 0 ? t('common.active') : t('dash.healthClear')}
          hint={t('dash.liveQueueStatus')}
          icon={Activity}
        />
      </div>

      <PanelTabs
        idPrefix="outer-"
        tabs={[
          { id: 'workflow', label: t('dash.tabWorkflow') },
          { id: 'history', label: t('dash.completedPatients') },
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
        <ProfileWorkspace role="Doctor" />
      </div>
      <div
        role="tabpanel"
        id={panelId('history', 'outer-')}
        aria-labelledby={panelTabId('history', 'outer-')}
        hidden={dashboardTab !== 'history'}
        className="ui-surface p-5"
      >
        <h2 className="ui-heading text-lg">{t('dash.completedPatients')}</h2>
        <p className="ui-subtle mb-6 mt-1 text-sm">
          {t('dash.completedDesc')}
        </p>

        {!completedPatientsData ? (
          <div className="space-y-3">
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-24 w-full" />
          </div>
        ) : completedPatientsData?.data?.patients?.length === 0 ? (
          <EmptyState
            icon={FileText}
            title={t('dash.noCompleted')}
            description={t('dash.noCompletedDesc')}
            className="border-dashed shadow-none"
          />
        ) : (
          <ol className="space-y-3">
            {completedPatientsData?.data?.patients?.map((patient: CompletedPatient) => (
              <li
                key={patient.patientId}
                className="rounded-lg border border-line bg-surface p-4 transition-colors duration-fast hover:border-line-strong"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <h3 className="text-sm font-semibold text-ink">{patient.patientName}</h3>
                    <p className="mt-0.5 truncate text-xs text-faint">{patient.patientEmail}</p>

                    <dl className="mt-3 space-y-2">
                      {patient.lastComplaint && (
                        <div>
                          <dt className="text-2xs font-semibold uppercase tracking-[0.12em] text-faint">
                            {t('history.lastVisit')}
                          </dt>
                          <dd className="mt-0.5 text-sm text-soft">{patient.lastComplaint}</dd>
                        </div>
                      )}

                      {patient.lastPlan && (
                        <div>
                          <dt className="text-2xs font-semibold uppercase tracking-[0.12em] text-faint">
                            {t('history.treatmentPlan')}
                          </dt>
                          <dd className="mt-0.5 line-clamp-2 text-sm text-soft">{patient.lastPlan}</dd>
                        </div>
                      )}
                    </dl>

                    <div className="mt-3 flex flex-wrap items-center gap-1.5">
                      <Badge variant="neutral" className="tnum">
                        {t('history.lastVisitDate', { date: new Date(patient.lastVisit).toLocaleDateString() })}
                      </Badge>
                      {patient.lastPriority && (
                        <Badge variant={priorityVariant(patient.lastPriority)}>
                          {patient.lastPriority}
                        </Badge>
                      )}
                    </div>
                  </div>

                  <Link href={`/doctor/patient/${patient.patientId}/history`} className="shrink-0">
                    <Button size="sm" variant="secondary" icon={FileText}>
                      {t('history.viewFull')}
                    </Button>
                  </Link>
                </div>
              </li>
            ))}
          </ol>
        )}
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
                <Badge variant="neutral" className="tnum">{patients.length}</Badge>
              </div>
            </div>
            <div className="max-h-[72vh] divide-y divide-line overflow-y-auto">
              {isLoading ? (
                <div className="space-y-3 p-4">
                  <Skeleton className="h-16 w-full" />
                  <Skeleton className="h-16 w-full" />
                  <Skeleton className="h-16 w-full" />
                </div>
              ) : patients.length === 0 ? (
                <div className="p-4">
                  <EmptyState
                    icon={ClipboardList}
                    title={t('dash.queueEmpty')}
                    description={t('dash.queueClear')}
                    className="border-dashed shadow-none"
                  />
                </div>
              ) : (
                patients.map((patient) => {
                  const selected = selectedPatient?.queue_id === patient.queue_id;
                  return (
                    <button
                      type="button"
                      key={queueRowKey(patient)}
                      onClick={() => {
                        void fetchPatientContext(patient);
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
                          <UserRound className="h-3.5 w-3.5" aria-hidden />
                          {t('dash.nurseLabel', { name: patient.nurse_name || t('queue.unassigned') })}
                        </span>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </aside>

        <section className="space-y-5 lg:col-span-7 xl:col-span-8">
          {!selectedPatient ? (
            <EmptyState
              icon={UserRound}
              title={t('dash.selectPatient')}
              description={t('dash.selectPatientDescDoctor')}
            />
          ) : (
            <>
              <div className="ui-surface p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="ui-heading truncate text-xl">{selectedPatient.patient_name}</h3>
                    <p className="mt-1 text-sm text-soft">{t('dash.contextPrepared')}</p>
                    <p className="tnum mt-0.5 text-xs text-faint">{selectedPatient.patient_id}</p>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Badge variant={priorityVariant(selectedPatient.priority)}>
                      {selectedPatient.priority}
                    </Badge>
                    <Badge variant={statusVariant(selectedPatient.status)} dot>
                      {selectedPatient.status}
                    </Badge>
                  </div>
                </div>
                <div className="mt-4 flex flex-wrap items-center gap-2">
                  <Link href={`/doctor/patient/${selectedPatient.patient_id}/review?sessionId=${selectedPatient.session_id}`}>
                    <Button size="sm" variant="secondary" icon={ClipboardCheck}>
                      {t('dash.openReviewPage')}
                    </Button>
                  </Link>
                  <Badge variant="neutral">
                    {t('dash.nurseLabel', { name: selectedPatient.nurse_name || t('queue.unassigned') })}
                  </Badge>
                </div>

                <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
                  <div className="rounded-lg border border-line bg-surface-muted p-3">
                    <p className="text-2xs font-semibold uppercase tracking-[0.12em] text-faint">{t('queue.complaint')}</p>
                    <p className="mt-1 text-sm text-ink">{summary?.chiefComplaint || t('common.notCapturedYet')}</p>
                  </div>
                  <div className="rounded-lg border border-line bg-surface-muted p-3">
                    <p className="text-2xs font-semibold uppercase tracking-[0.12em] text-faint">{t('common.symptoms')}</p>
                    <p className="mt-1 text-sm text-ink">{summary?.symptoms?.join(', ') || t('common.notCapturedYet')}</p>
                  </div>
                </div>

                <div className="mt-3 rounded-lg border border-line bg-surface p-3">
                  <p className="flex items-center gap-1.5 text-2xs font-semibold uppercase tracking-[0.12em] text-faint">
                    <Activity className="h-3.5 w-3.5" aria-hidden />
                    {t('vitals.nurseVitals')}
                  </p>
                  {vitals ? (
                    <>
                      <div className="mt-2 grid grid-cols-2 gap-2 text-sm text-soft sm:grid-cols-3 lg:grid-cols-6">
                        <p>{t('vitals.bpAbbr')}: <span className="tnum font-semibold text-ink">{vitals.bloodPressureSystolic || '-'}/{vitals.bloodPressureDiastolic || '-'}</span></p>
                        <p>{t('vitals.hrAbbr')}: <span className="tnum font-semibold text-ink">{vitals.heartRate || '-'}</span> bpm</p>
                        <p>{t('vitals.tempAbbr')}: <span className="tnum font-semibold text-ink">{vitals.temperatureFahrenheit || '-'}</span> °F</p>
                        <p>{t('vitals.spo2')}: <span className="tnum font-semibold text-ink">{vitals.oxygenSaturation || '-'}</span>%</p>
                        <p>{t('vitals.rrAbbr')}: <span className="tnum font-semibold text-ink">{vitals.respiratoryRate || '-'}</span> /min</p>
                        <p>{t('vitals.bmi')}: <span className="tnum font-semibold text-ink">{vitals.bmi || '-'}</span></p>
                      </div>
                      <div className="mt-2 grid grid-cols-2 gap-2 text-sm text-soft sm:grid-cols-3">
                        <p>{t('vitals.height')}: <span className="tnum font-semibold text-ink">{vitals.heightCm || '-'}</span> cm</p>
                        <p>{t('vitals.weight')}: <span className="tnum font-semibold text-ink">{vitals.weightKg || '-'}</span> kg</p>
                      </div>
                    </>
                  ) : (
                    <p className="mt-2 text-sm text-faint">{t('vitals.noneYet')}</p>
                  )}
                </div>

                <dl className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div className="rounded-lg border border-line bg-surface-muted p-3">
                    <dt className="text-2xs font-semibold uppercase tracking-[0.12em] text-faint">{t('history.priorSessions')}</dt>
                    <dd className="tnum mt-1 text-xl font-semibold text-ink">{historyData?.sessions?.length || 0}</dd>
                  </div>
                  <div className="rounded-lg border border-line bg-surface-muted p-3">
                    <dt className="text-2xs font-semibold uppercase tracking-[0.12em] text-faint">{t('history.vitalsRecords')}</dt>
                    <dd className="tnum mt-1 text-xl font-semibold text-ink">{historyData?.vitalsHistory?.length || 0}</dd>
                  </div>
                  <div className="rounded-lg border border-line bg-surface-muted p-3">
                    <dt className="text-2xs font-semibold uppercase tracking-[0.12em] text-faint">{t('history.reasoningHistory')}</dt>
                    <dd className="tnum mt-1 text-xl font-semibold text-ink">{historyData?.reasoningHistory?.length || 0}</dd>
                  </div>
                </dl>
              </div>

              <AIConsiderationsPanel
                considerations={considerations}
                onGenerate={() => generateConsiderationsMutation.mutate()}
                onUpdateStatus={(considerationId, status) =>
                  updateConsiderationMutation.mutate({ considerationId, status })
                }
                isGenerating={generateConsiderationsMutation.isPending}
                isUpdating={updateConsiderationMutation.isPending}
              />

              <ClinicalReasoningForm
                reasoning={reasoning}
                onChange={(field, value) => setReasoning((prev) => ({ ...prev, [field]: value }))}
                onSave={() => saveReasoningMutation.mutate()}
                onApprove={() => approveReasoningMutation.mutate()}
                isSaving={saveReasoningMutation.isPending}
                isApproving={approveReasoningMutation.isPending}
                reasoningId={reasoningId}
              />

              {mutationError ? (
                <p
                  role="alert"
                  className="rounded-md border border-danger/40 bg-danger-soft px-4 py-3 text-sm font-medium text-danger"
                >
                  {(mutationError as Error).message || t('common.error')}
                </p>
              ) : null}
            </>
          )}
        </section>
      </div>
    </AppShell>
  );
}

export default function DoctorDashboardPage() {
  return (
    <AuthGuard>
      <DoctorDashboardContent />
    </AuthGuard>
  );
}
