'use client';

import { useState } from 'react';
import { CheckCircle2, ChevronDown, Pencil, Sparkles, TriangleAlert, XCircle } from 'lucide-react';
import { Badge, Button, cn } from '@/components/ui';
import { useI18n } from '@/lib/i18n';

export interface Consideration {
  id: string;
  conditionName: string;
  likelihood: 'high' | 'moderate' | 'low';
  urgency: 'urgent' | 'routine' | 'non-urgent';
  supportingFactors: string[];
  explanation: string;
  status?: 'pending' | 'accepted' | 'modified' | 'rejected';
}

type StatusVariant = 'neutral' | 'success' | 'warning' | 'danger' | 'info' | 'accent';

const LIKELIHOOD_VARIANTS: Record<Consideration['likelihood'], StatusVariant> = {
  high: 'danger',
  moderate: 'warning',
  low: 'neutral',
};

const URGENCY_VARIANTS: Record<Consideration['urgency'], StatusVariant> = {
  urgent: 'danger',
  routine: 'info',
  'non-urgent': 'neutral',
};

const STATUS_VARIANTS: Record<NonNullable<Consideration['status']>, StatusVariant> = {
  accepted: 'success',
  rejected: 'danger',
  modified: 'info',
  pending: 'neutral',
};

interface AIConsiderationsPanelProps {
  considerations: Consideration[];
  onGenerate: () => void;
  onUpdateStatus: (considerationId: string, status: string) => void;
  isGenerating: boolean;
  /** Disables per-card adjudication actions while a status update is in flight. */
  isUpdating?: boolean;
}

export function AIConsiderationsPanel({
  considerations,
  onGenerate,
  onUpdateStatus,
  isGenerating,
  isUpdating = false,
}: AIConsiderationsPanelProps) {
  const { t } = useI18n();
  const [expandedId, setExpandedId] = useState<string | null>(null);

  return (
    <div className="ui-surface p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-accent-soft text-accent">
            <Sparkles className="h-5 w-5" aria-hidden />
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="ui-heading text-lg">{t('review.aiSuggestions')}</h3>
              <Badge variant="accent">{t('review.aiNotice')}</Badge>
            </div>
            <p className="ui-subtle mt-1 max-w-xl text-sm">{t('review.aiSubtitle')}</p>
          </div>
        </div>
        <Button onClick={onGenerate} loading={isGenerating} icon={Sparkles} className="shrink-0">
          {isGenerating ? t('common.loading') : t('review.generate')}
        </Button>
      </div>

      {considerations.length === 0 ? (
        <div className="mt-5 rounded-lg border border-dashed border-line-strong bg-surface-muted py-10 text-center">
          <p className="text-sm font-medium text-ink">{t('review.noConsiderations')}</p>
          <p className="ui-subtle mt-1 text-xs">{t('review.noConsiderationsDesc')}</p>
        </div>
      ) : (
        <ol className="mt-5 space-y-3">
          {considerations.map((consideration, index) => {
            const expanded = expandedId === consideration.id;
            return (
              <li
                key={consideration.id}
                className="rounded-lg border border-line bg-surface p-4 transition-colors duration-fast hover:border-line-strong"
              >
                <div className="flex items-start gap-3">
                  <span
                    aria-hidden
                    className="tnum flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-surface-sunken text-xs font-semibold text-soft"
                  >
                    {index + 1}
                  </span>
                  <div className="min-w-0 flex-1">
                    <h4 className="text-sm font-semibold text-ink">{consideration.conditionName}</h4>
                    <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                      <Badge variant={LIKELIHOOD_VARIANTS[consideration.likelihood] ?? 'neutral'}>
                        {consideration.likelihood} {t('review.likelihoodWord')}
                      </Badge>
                      <Badge variant={URGENCY_VARIANTS[consideration.urgency] ?? 'neutral'}>
                        {consideration.urgency}
                      </Badge>
                      {consideration.status && consideration.status !== 'pending' ? (
                        <Badge variant={STATUS_VARIANTS[consideration.status] ?? 'neutral'}>
                          {consideration.status}
                        </Badge>
                      ) : null}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setExpandedId(expanded ? null : consideration.id)}
                    className="ui-focus-ring shrink-0 rounded-md p-1.5 text-faint transition-colors duration-fast hover:bg-surface-muted hover:text-ink"
                    aria-label={t('review.toggleDetail')}
                    aria-expanded={expanded}
                  >
                    <ChevronDown
                      className={cn('h-4 w-4 transition-transform duration-fast', expanded ? 'rotate-180' : '')}
                      aria-hidden
                    />
                  </button>
                </div>

                {expanded ? (
                  <div className="mt-3 animate-fade-in space-y-3 border-t border-line pt-3">
                    <div>
                      <p className="text-2xs font-semibold uppercase tracking-[0.12em] text-faint">
                        {t('review.clinicalReasoning')}
                      </p>
                      <p className="mt-1 text-sm leading-relaxed text-soft">{consideration.explanation}</p>
                    </div>

                    {consideration.supportingFactors.length > 0 ? (
                      <div>
                        <p className="text-2xs font-semibold uppercase tracking-[0.12em] text-faint">
                          {t('review.supportingFactors')}
                        </p>
                        <ul className="mt-1.5 flex flex-wrap gap-1.5">
                          {consideration.supportingFactors.map((factor, idx) => (
                            <li
                              key={idx}
                              className="rounded-md border border-line bg-surface-muted px-2 py-1 text-xs text-soft"
                            >
                              {factor}
                            </li>
                          ))}
                        </ul>
                      </div>
                    ) : null}

                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <Button size="sm" icon={CheckCircle2} disabled={isUpdating} onClick={() => onUpdateStatus(consideration.id, 'accepted')}>
                        {t('review.approve')}
                      </Button>
                      <Button size="sm" variant="secondary" icon={Pencil} disabled={isUpdating} onClick={() => onUpdateStatus(consideration.id, 'modified')}>
                        {t('review.modify')}
                      </Button>
                      <Button size="sm" variant="danger" icon={XCircle} disabled={isUpdating} onClick={() => onUpdateStatus(consideration.id, 'rejected')}>
                        {t('review.reject')}
                      </Button>
                    </div>
                  </div>
                ) : null}
              </li>
            );
          })}
        </ol>
      )}

      <p className="mt-5 flex items-start gap-2 rounded-md border border-warning/40 bg-warning-soft px-3 py-2 text-xs text-warning">
        <TriangleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
        <span>
          {t('review.aiNotice')} — {t('review.aiAdvisory')}
        </span>
      </p>
    </div>
  );
}
