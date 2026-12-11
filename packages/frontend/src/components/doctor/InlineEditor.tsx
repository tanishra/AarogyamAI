'use client';

import { useState } from 'react';
import { Save } from 'lucide-react';
import { Button, Input, Textarea } from '@/components/ui';
import { useI18n } from '@/lib/i18n';

interface Differential {
  id: string;
  diagnosis: {
    code: string;
    name: string;
    category?: string;
  };
  priority: number;
  clinicalReasoning?: string;
  confidence?: number;
}

interface InlineEditorProps {
  differential: Differential;
  onSave: (updated: Partial<Differential>) => Promise<void>;
  onCancel: () => void;
}

/**
 * Minimal inline editor for differential diagnosis details
 * For MVP - basic editing of clinical reasoning and priority
 */
export function InlineEditor({
  differential,
  onSave,
  onCancel,
}: InlineEditorProps) {
  const { t } = useI18n();
  const [priority, setPriority] = useState(differential.priority);
  const [clinicalReasoning, setClinicalReasoning] = useState(
    differential.clinicalReasoning || ''
  );
  const [isSaving, setIsSaving] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const hasChanges =
    priority !== differential.priority ||
    clinicalReasoning !== (differential.clinicalReasoning || '');

  const handleSave = async () => {
    // Basic validation
    const newErrors: Record<string, string> = {};

    if (priority < 1 || priority > 10) {
      newErrors.priority = t('diff.priorityError');
    }

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }

    setIsSaving(true);
    try {
      await onSave({
        priority,
        clinicalReasoning: clinicalReasoning.trim() || undefined,
      });
    } catch (error) {
      console.error('Error saving:', error);
      alert(t('diff.saveFailed'));
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="rounded-lg border border-brand/30 bg-brand-soft/30 p-4">
      <div className="mb-3">
        <h4 className="text-sm font-semibold text-ink">
          {t('diff.edit')}: {differential.diagnosis.name}
        </h4>
        <p className="tnum text-xs text-faint">ICD-10: {differential.diagnosis.code}</p>
      </div>

      <div className="space-y-3">
        <div>
          <Input
            label={t('diff.priority')}
            type="number"
            min="1"
            max="10"
            value={priority}
            onChange={(e) => {
              setPriority(parseInt(e.target.value) || 1);
              setErrors((prev) => ({ ...prev, priority: '' }));
            }}
            aria-invalid={errors.priority ? true : undefined}
            aria-describedby={errors.priority ? 'inline-priority-error' : undefined}
            className={errors.priority ? 'border-danger' : undefined}
          />
          {errors.priority ? (
            <p id="inline-priority-error" role="alert" className="mt-1.5 text-sm text-danger">
              {errors.priority}
            </p>
          ) : null}
        </div>

        <Textarea
          label={t('diff.reasoning')}
          value={clinicalReasoning}
          onChange={(e) => setClinicalReasoning(e.target.value)}
          rows={3}
          placeholder={t('diff.reasoningPlaceholder')}
        />

        <div className="flex items-center gap-2 border-t border-line pt-3">
          <Button
            size="sm"
            icon={Save}
            onClick={handleSave}
            disabled={!hasChanges || isSaving}
            loading={isSaving}
          >
            {isSaving ? t('common.saving') : t('common.save')}
          </Button>
          <Button
            size="sm"
            variant="secondary"
            onClick={onCancel}
            disabled={isSaving}
          >
            {t('common.cancel')}
          </Button>
          {hasChanges && (
            <span className="ml-2 text-xs font-medium text-warning">{t('diff.unsaved')}</span>
          )}
        </div>
      </div>
    </div>
  );
}
