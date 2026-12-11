'use client';

import { CheckCircle2, ClipboardCheck, FileText, Save } from 'lucide-react';
import { Badge, Button, Textarea } from '@/components/ui';
import { useI18n } from '@/lib/i18n';

interface ClinicalReasoningFormProps {
  reasoning: {
    differentialDiagnosis: string;
    diagnosticPlan: string;
    reasoningRationale: string;
    finalNotes: string;
  };
  onChange: (field: string, value: string) => void;
  onSave: () => void;
  onApprove: () => void;
  isSaving: boolean;
  isApproving: boolean;
  reasoningId: string | null;
}

export function ClinicalReasoningForm({
  reasoning,
  onChange,
  onSave,
  onApprove,
  isSaving,
  isApproving,
  reasoningId,
}: ClinicalReasoningFormProps) {
  const { t } = useI18n();
  return (
    <div className="ui-surface p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-brand-soft text-brand">
            <ClipboardCheck className="h-5 w-5" aria-hidden />
          </span>
          <div className="min-w-0">
            <h3 className="ui-heading text-lg">{t('review.title')}</h3>
            <p className="ui-subtle mt-1 text-sm">{t('review.formSubtitle')}</p>
          </div>
        </div>
        <Badge variant={reasoningId ? 'info' : 'neutral'}>
          {reasoningId ? t('review.draftSaved') : t('review.newDraft')}
        </Badge>
      </div>

      <div className="mt-5 space-y-4">
        <Textarea
          label={t('review.diffLabel')}
          value={reasoning.differentialDiagnosis}
          onChange={(e) => onChange('differentialDiagnosis', e.target.value)}
          rows={4}
          placeholder={t('review.diffPlaceholder')}
        />

        <Textarea
          label={t('review.diagPlan')}
          value={reasoning.diagnosticPlan}
          onChange={(e) => onChange('diagnosticPlan', e.target.value)}
          rows={4}
          placeholder={t('review.diagPlanPlaceholder')}
        />

        <Textarea
          label={t('review.rationaleLabel')}
          value={reasoning.reasoningRationale}
          onChange={(e) => onChange('reasoningRationale', e.target.value)}
          rows={4}
          placeholder={t('review.rationalePlaceholder')}
        />

        <Textarea
          label={t('review.notes')}
          value={reasoning.finalNotes}
          onChange={(e) => onChange('finalNotes', e.target.value)}
          rows={3}
          placeholder={t('review.notesPlaceholder')}
        />
      </div>

      <div className="mt-5 flex flex-wrap items-center justify-end gap-2 border-t border-line pt-4">
        <Button variant="secondary" icon={Save} onClick={onSave} loading={isSaving}>
          {isSaving ? t('common.loading') : t('common.save')}
        </Button>

        {reasoningId ? (
          <Button icon={CheckCircle2} onClick={onApprove} loading={isApproving}>
            {isApproving ? t('common.loading') : t('review.approve')}
          </Button>
        ) : null}
      </div>

      <p className="mt-4 flex items-start gap-2 rounded-md bg-accent-soft px-3 py-2.5 text-xs text-soft">
        <FileText className="mt-0.5 h-3.5 w-3.5 shrink-0 text-accent" aria-hidden />
        <span>{t('review.docsNote')}</span>
      </p>
    </div>
  );
}
