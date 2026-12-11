'use client';

import { useState } from 'react';
import { ClipboardList, Plus, X } from 'lucide-react';
import { Badge, Button, cn } from '@/components/ui';
import { useI18n } from '@/lib/i18n';

interface Diagnosis {
  code: string;
  name: string;
  category?: string;
}

interface Differential {
  id: string;
  diagnosis: Diagnosis;
  priority: number;
  source: 'ai' | 'physician';
  clinicalReasoning?: string;
  confidence?: number;
  addedBy: string;
  addedAt: string;
}

interface DifferentialListProps {
  encounterId: string;
  differentials: Differential[];
  onAdd: () => void;
  onRemove: (id: string) => void;
  onReorder: (orderedIds: string[]) => void;
  isLoading?: boolean;
}

export function DifferentialList({
  differentials,
  onAdd,
  onRemove,
  onReorder,
  isLoading = false,
}: DifferentialListProps) {
  const { t } = useI18n();
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [dragOverId, setDragOverId] = useState<string | null>(null);

  const handleDragStart = (e: React.DragEvent, id: string) => {
    setDraggedId(id);
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleDragOver = (e: React.DragEvent, id: string) => {
    e.preventDefault();
    setDragOverId(id);
  };

  const handleDragEnd = () => {
    setDraggedId(null);
    setDragOverId(null);
  };

  const handleDrop = (e: React.DragEvent, targetId: string) => {
    e.preventDefault();

    if (!draggedId || draggedId === targetId) {
      setDraggedId(null);
      setDragOverId(null);
      return;
    }

    const currentOrder = differentials.map(d => d.id);
    const draggedIndex = currentOrder.indexOf(draggedId);
    const targetIndex = currentOrder.indexOf(targetId);

    const newOrder = [...currentOrder];
    newOrder.splice(draggedIndex, 1);
    newOrder.splice(targetIndex, 0, draggedId);

    onReorder(newOrder);
    setDraggedId(null);
    setDragOverId(null);
  };

  return (
    <div className="ui-surface p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-brand-soft text-brand">
            <ClipboardList className="h-5 w-5" aria-hidden />
          </span>
          <div className="min-w-0">
            <h3 className="ui-heading text-lg">{t('diff.title')}</h3>
            <p className="ui-subtle mt-1 text-sm">{t('diff.reorderHint')}</p>
          </div>
        </div>
        <Button size="sm" icon={Plus} onClick={onAdd} disabled={isLoading} className="shrink-0">
          {t('diff.add')}
        </Button>
      </div>

      {differentials.length === 0 ? (
        <div className="mt-5 rounded-lg border border-dashed border-line-strong bg-surface-muted py-10 text-center">
          <p className="text-sm font-medium text-ink">{t('diff.empty')}</p>
          <p className="ui-subtle mt-1 text-xs">{t('diff.emptyHint')}</p>
        </div>
      ) : (
        <ol className="mt-5 space-y-2">
          {differentials.map((diff, index) => (
            <li
              key={diff.id}
              draggable
              onDragStart={(e) => handleDragStart(e, diff.id)}
              onDragOver={(e) => handleDragOver(e, diff.id)}
              onDragEnd={handleDragEnd}
              onDrop={(e) => handleDrop(e, diff.id)}
              className={cn(
                'group rounded-lg border bg-surface p-3.5 transition-colors duration-fast',
                draggedId === diff.id
                  ? 'opacity-50'
                  : dragOverId === diff.id
                    ? 'border-brand bg-brand-soft/40'
                    : 'border-line hover:border-line-strong'
              )}
            >
              <div className="flex items-start gap-3">
                <span
                  aria-hidden
                  className="tnum flex h-7 w-7 shrink-0 cursor-move items-center justify-center rounded-md bg-surface-sunken text-xs font-semibold text-soft"
                >
                  {index + 1}
                </span>

                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <h4 className="text-sm font-semibold text-ink">{diff.diagnosis.name}</h4>
                      <p className="tnum mt-0.5 text-xs text-faint">ICD-10: {diff.diagnosis.code}</p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <Badge variant={diff.source === 'ai' ? 'accent' : 'info'}>
                        {diff.source === 'ai' ? 'AI' : t('diff.sourcePhysician')}
                      </Badge>
                      {diff.confidence !== undefined && (
                        <span className="tnum text-xs text-faint">{diff.confidence}%</span>
                      )}
                    </div>
                  </div>

                  {diff.clinicalReasoning && (
                    <p className="mt-2 text-xs leading-relaxed text-soft">{diff.clinicalReasoning}</p>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => onRemove(diff.id)}
                  className="ui-focus-ring shrink-0 rounded-md p-1.5 text-faint opacity-0 transition-all duration-fast hover:bg-danger-soft hover:text-danger focus-visible:opacity-100 group-hover:opacity-100"
                  aria-label={t('diff.remove')}
                >
                  <X className="h-4 w-4" aria-hidden />
                </button>
              </div>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
