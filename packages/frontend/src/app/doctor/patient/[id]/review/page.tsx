'use client';

import Link from 'next/link';
import { useParams, useSearchParams } from 'next/navigation';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import {
  Activity,
  ArrowLeft,
  ClipboardCheck,
  FileText,
  LogOut,
  TriangleAlert,
  UserRound,
} from 'lucide-react';
import { RoleGuard, useAuth } from '@/lib/auth';
import { useI18n } from '@/lib/i18n';
import { AIConsiderationsPanel, type Consideration } from '@/components/doctor/AIConsiderationsPanel';
import { ClinicalReasoningForm } from '@/components/doctor/ClinicalReasoningForm';
import { AppShell, PageHeader } from '@/components/common';
import { Badge, Button, EmptyState, Skeleton } from '@/components/ui';

interface ContextPayload {
  patient?: { id: string; name: string; email: string };
  summary?: {
    chiefComplaint?: string;
    symptoms?: string[];
    medicalHistory?: string[];
    allergies?: string[];
    currentMedications?: string[];
  };
  vitals?: {
    bloodPressureSystolic?: number;
    bloodPressureDiastolic?: number;
    heartRate?: number;
    temperatureFahrenheit?: number;
    oxygenSaturation?: number;
    respiratoryRate?: number;
    weightKg?: number;
    heightCm?: number;
    bmi?: number;
  };
  considerations?: Consideration[];
  reasoning?: {
    id: string;
    differentialDiagnosis: string[];
    diagnosticPlan: string;
    reasoningRationale: string;
    finalNotes: string;
  };
}

function DoctorPatientReviewContent() {
  const { token, logout } = useAuth();
  const { t } = useI18n();
  const params = useParams<{ id: string }>();
  const searchParams = useSearchParams();
  const patientId = params.id;
  const sessionId = searchParams.get('sessionId');

  const [reasoningId, setReasoningId] = useState<string | null>(null);
  const [reasoning, setReasoning] = useState({
    differentialDiagnosis: '',
    diagnosticPlan: '',
    reasoningRationale: '',
    finalNotes: '',
  });

  const { data, isLoading, refetch } = useQuery({
    queryKey: ['doctor-patient-review', patientId, sessionId],
    enabled: !!token && !!patientId && !!sessionId,
    queryFn: async () => {
      const response = await fetch(`/api/doctor/patient/${patientId}/context?sessionId=${sessionId}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!response.ok) throw new Error('Failed to load patient context');
      const payload = await response.json();
      return (payload?.data || {}) as ContextPayload;
    },
  });

  const considerations = data?.considerations || [];

  const generateConsiderationsMutation = useMutation({
    mutationFn: async () => {
      const response = await fetch(`/api/doctor/patient/${patientId}/considerations`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ sessionId }),
      });
      if (!response.ok) throw new Error('Failed to generate considerations');
      return response.json();
    },
    onSuccess: async () => {
      await refetch();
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
      if (!response.ok) throw new Error('Failed to update consideration status');
      return response.json();
    },
    onSuccess: async () => {
      await refetch();
    },
  });

  const saveReasoningMutation = useMutation({
    mutationFn: async () => {
      const response = await fetch(`/api/doctor/patient/${patientId}/reasoning`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          sessionId,
          differentialDiagnosis: reasoning.differentialDiagnosis
            .split('\n')
            .map((item) => item.trim())
            .filter(Boolean),
          diagnosticPlan: reasoning.diagnosticPlan,
          reasoningRationale: reasoning.reasoningRationale,
          finalNotes: reasoning.finalNotes,
        }),
      });
      if (!response.ok) throw new Error('Failed to save reasoning');
      return response.json();
    },
    onSuccess: async (payload) => {
      const nextReasoningId = payload?.data?.reasoningId as string | undefined;
      if (nextReasoningId) setReasoningId(nextReasoningId);
      await refetch();
    },
  });

  const approveReasoningMutation = useMutation({
    mutationFn: async () => {
      const id = reasoningId || data?.reasoning?.id;
      if (!id) throw new Error('Save reasoning first');
      const response = await fetch(`/api/doctor/reasoning/${id}/approve`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!response.ok) throw new Error('Failed to approve reasoning');
      return response.json();
    },
  });

  if (!sessionId) {
    return (
      <AppShell tone="doctor">
        <EmptyState
          icon={FileText}
          title={t('history.missingSession')}
          description={t('history.missingSessionDescDoctor')}
        />
      </AppShell>
    );
  }

  const mutationError =
    generateConsiderationsMutation.error ||
    updateConsiderationMutation.error ||
    saveReasoningMutation.error ||
    approveReasoningMutation.error;

  const summary = data?.summary;
  const vitals = data?.vitals;

  return (
    <AppShell tone="doctor">
      <PageHeader
        title={t('review.pageTitle')}
        subtitle={t('review.pageSubtitle')}
        badge={t('dash.doctorFallback')}
        actions={
          <div className="flex items-center gap-2">
            <Link href="/doctor/dashboard">
              <Button variant="secondary" icon={ArrowLeft}>{t('common.backToDashboard')}</Button>
            </Link>
            <Button variant="secondary" icon={LogOut} onClick={logout}>{t('nav.logout')}</Button>
          </div>
        }
      />

      <section className="ui-surface mb-6 flex items-start gap-4 p-5">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-accent-soft text-accent">
          <ClipboardCheck className="h-6 w-6" aria-hidden />
        </span>
        <div>
          <h2 className="ui-heading text-lg">{t('review.heroTitle')}</h2>
          <p className="ui-subtle mt-1 max-w-2xl text-sm">{t('review.heroDesc')}</p>
        </div>
      </section>

      {isLoading ? (
        <div className="space-y-4">
          <Skeleton className="h-40 w-full" />
          <Skeleton className="h-96 w-full" />
        </div>
      ) : (
        <div className="space-y-5">
          <section className="ui-surface p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex min-w-0 items-start gap-3">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-surface-muted text-soft">
                  <UserRound className="h-6 w-6" aria-hidden />
                </span>
                <div className="min-w-0">
                  <h2 className="ui-heading truncate text-xl">{data?.patient?.name || t('review.patientFallback')}</h2>
                  <p className="mt-0.5 truncate text-sm text-soft">{data?.patient?.email || ''}</p>
                </div>
              </div>
              <Badge variant="neutral" className="tnum shrink-0">
                {t('review.sessionLabel', { id: sessionId })}
              </Badge>
            </div>

            <dl className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-3">
              <div className="rounded-lg border border-line bg-surface-muted p-3">
                <dt className="text-2xs font-semibold uppercase tracking-[0.12em] text-faint">{t('queue.complaint')}</dt>
                <dd className="mt-1 text-sm text-ink">{summary?.chiefComplaint || t('common.notCaptured')}</dd>
              </div>
              <div className="rounded-lg border border-line bg-surface-muted p-3">
                <dt className="text-2xs font-semibold uppercase tracking-[0.12em] text-faint">{t('common.symptoms')}</dt>
                <dd className="mt-1 text-sm text-ink">{summary?.symptoms?.join(', ') || t('common.notCaptured')}</dd>
              </div>
              <div className="rounded-lg border border-warning/40 bg-warning-soft/60 p-3">
                <dt className="flex items-center gap-1.5 text-2xs font-semibold uppercase tracking-[0.12em] text-warning">
                  <TriangleAlert className="h-3.5 w-3.5" aria-hidden />
                  {t('common.allergies')}
                </dt>
                <dd className="mt-1 text-sm text-ink">{summary?.allergies?.join(', ') || t('common.noAllergies')}</dd>
              </div>
            </dl>

            <div className="mt-3 rounded-lg border border-line bg-surface p-3">
              <p className="flex items-center gap-1.5 text-2xs font-semibold uppercase tracking-[0.12em] text-faint">
                <Activity className="h-3.5 w-3.5" aria-hidden />
                {t('vitals.nurseVitals')}
              </p>
              <div className="mt-2 grid grid-cols-2 gap-2 text-sm text-soft sm:grid-cols-3 lg:grid-cols-6">
                <p>{t('vitals.bpAbbr')}: <span className="tnum font-semibold text-ink">{vitals?.bloodPressureSystolic || '-'}/{vitals?.bloodPressureDiastolic || '-'}</span></p>
                <p>{t('vitals.hrAbbr')}: <span className="tnum font-semibold text-ink">{vitals?.heartRate || '-'}</span> bpm</p>
                <p>{t('vitals.tempAbbr')}: <span className="tnum font-semibold text-ink">{vitals?.temperatureFahrenheit || '-'}</span> °F</p>
                <p>{t('vitals.spo2')}: <span className="tnum font-semibold text-ink">{vitals?.oxygenSaturation || '-'}</span>%</p>
                <p>{t('vitals.rrAbbr')}: <span className="tnum font-semibold text-ink">{vitals?.respiratoryRate || '-'}</span> /min</p>
                <p>{t('vitals.bmi')}: <span className="tnum font-semibold text-ink">{vitals?.bmi || '-'}</span></p>
              </div>
              <div className="mt-2 grid grid-cols-2 gap-2 text-sm text-soft sm:grid-cols-3">
                <p>{t('vitals.height')}: <span className="tnum font-semibold text-ink">{vitals?.heightCm || '-'}</span> cm</p>
                <p>{t('vitals.weight')}: <span className="tnum font-semibold text-ink">{vitals?.weightKg || '-'}</span> kg</p>
              </div>
            </div>
          </section>

          <section>
            <AIConsiderationsPanel
              considerations={considerations}
              isGenerating={generateConsiderationsMutation.isPending}
              onGenerate={() => generateConsiderationsMutation.mutate()}
              onUpdateStatus={(considerationId, status) => {
                updateConsiderationMutation.mutate({ considerationId, status });
              }}
              isUpdating={updateConsiderationMutation.isPending}
            />
          </section>

          <section>
            <ClinicalReasoningForm
              reasoning={{
                differentialDiagnosis: reasoning.differentialDiagnosis || data?.reasoning?.differentialDiagnosis?.join('\n') || '',
                diagnosticPlan: reasoning.diagnosticPlan || data?.reasoning?.diagnosticPlan || '',
                reasoningRationale: reasoning.reasoningRationale || data?.reasoning?.reasoningRationale || '',
                finalNotes: reasoning.finalNotes || data?.reasoning?.finalNotes || '',
              }}
              onChange={(field, value) => setReasoning((prev) => ({ ...prev, [field]: value }))}
              onSave={() => saveReasoningMutation.mutate()}
              onApprove={() => approveReasoningMutation.mutate()}
              isSaving={saveReasoningMutation.isPending}
              isApproving={approveReasoningMutation.isPending}
              reasoningId={reasoningId || data?.reasoning?.id || null}
            />
          </section>

          {mutationError ? (
            <p
              role="alert"
              className="rounded-md border border-danger/40 bg-danger-soft px-4 py-3 text-sm font-medium text-danger"
            >
              {(mutationError as Error).message || t('common.error')}
            </p>
          ) : null}
        </div>
      )}
    </AppShell>
  );
}

export default function DoctorPatientReviewPage() {
  return (
    <RoleGuard allowedRoles={['Doctor', 'Administrator']}>
      <DoctorPatientReviewContent />
    </RoleGuard>
  );
}
