'use client';

import { useState, useEffect, useRef } from 'react';
import { Plus, X } from 'lucide-react';
import { Button, Input, Spinner, Textarea } from '@/components/ui';
import { useI18n } from '@/lib/i18n';

interface Diagnosis {
  code: string;
  name: string;
  category?: string;
}

interface AddDifferentialFormProps {
  onSubmit: (data: {
    diagnosis: Diagnosis;
    priority: number;
    clinicalReasoning?: string;
  }) => Promise<void>;
  onCancel: () => void;
  onSearch: (query: string) => Promise<Diagnosis[]>;
  isSubmitting?: boolean;
}

export function AddDifferentialForm({
  onSubmit,
  onCancel,
  onSearch,
  isSubmitting = false,
}: AddDifferentialFormProps) {
  const { t } = useI18n();
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<Diagnosis[]>([]);
  const [selectedDiagnosis, setSelectedDiagnosis] = useState<Diagnosis | null>(null);
  const [priority, setPriority] = useState(1);
  const [clinicalReasoning, setClinicalReasoning] = useState('');
  const [isSearching, setIsSearching] = useState(false);
  const [showResults, setShowResults] = useState(false);
  const searchTimeoutRef = useRef<NodeJS.Timeout | undefined>(undefined);

  useEffect(() => {
    if (searchQuery.length < 2) {
      // Results are cleared in the input's onChange/onClick handlers when the
      // query drops below the minimum length.
      return;
    }

    // Debounce search
    if (searchTimeoutRef.current) {
      clearTimeout(searchTimeoutRef.current);
    }

    searchTimeoutRef.current = setTimeout(async () => {
      setIsSearching(true);
      try {
        const results = await onSearch(searchQuery);
        setSearchResults(results);
        setShowResults(true);
      } catch (error) {
        console.error('Search error:', error);
        setSearchResults([]);
      } finally {
        setIsSearching(false);
      }
    }, 300);

    return () => {
      if (searchTimeoutRef.current) {
        clearTimeout(searchTimeoutRef.current);
      }
    };
  }, [searchQuery, onSearch]);

  const handleSelectDiagnosis = (diagnosis: Diagnosis) => {
    setSelectedDiagnosis(diagnosis);
    setSearchQuery(diagnosis.name);
    setShowResults(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!selectedDiagnosis) {
      return;
    }

    await onSubmit({
      diagnosis: selectedDiagnosis,
      priority,
      clinicalReasoning: clinicalReasoning.trim() || undefined,
    });
  };

  return (
    <div className="ui-surface p-5">
      <div className="mb-4 flex items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-brand-soft text-brand">
          <Plus className="h-5 w-5" aria-hidden />
        </span>
        <div className="min-w-0">
          <h3 className="ui-heading text-lg">{t('diff.addTitle')}</h3>
          <p className="ui-subtle mt-1 text-sm">{t('diff.addSubtitle')}</p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="relative">
          <Input
            label={t('diff.searchLabel')}
            type="text"
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setSelectedDiagnosis(null);
              if (e.target.value.length < 2) {
                setSearchResults([]);
                setShowResults(false);
              }
            }}
            onFocus={() => {
              if (searchResults.length > 0) {
                setShowResults(true);
              }
            }}
            placeholder={t('diff.searchPlaceholder')}
            required
            trailing={
              isSearching ? <Spinner label={null} className="h-4 w-4 text-faint" /> : undefined
            }
          />

          {showResults && searchResults.length > 0 && (
            <div className="absolute z-10 mt-1 max-h-60 w-full overflow-auto rounded-lg border border-line bg-surface shadow-md">
              {searchResults.map((diagnosis) => (
                <button
                  key={diagnosis.code}
                  type="button"
                  onClick={() => handleSelectDiagnosis(diagnosis)}
                  className="w-full border-b border-line px-3 py-2 text-left transition-colors duration-fast last:border-b-0 hover:bg-surface-muted"
                >
                  <div className="text-sm font-medium text-ink">{diagnosis.name}</div>
                  <div className="mt-0.5 flex items-center gap-2 text-xs text-faint">
                    <span className="tnum">{diagnosis.code}</span>
                    {diagnosis.category && (
                      <>
                        <span aria-hidden>·</span>
                        <span>{diagnosis.category}</span>
                      </>
                    )}
                  </div>
                </button>
              ))}
            </div>
          )}

          {selectedDiagnosis && (
            <div className="mt-2 rounded-md border border-success/40 bg-success-soft p-2.5">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-medium text-success">{selectedDiagnosis.name}</div>
                  <div className="tnum text-xs text-success/80">ICD-10: {selectedDiagnosis.code}</div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedDiagnosis(null);
                    setSearchQuery('');
                    setSearchResults([]);
                    setShowResults(false);
                  }}
                  className="ui-focus-ring rounded-md p-1 text-success/80 transition-colors duration-fast hover:text-success"
                  aria-label={t('common.cancel')}
                >
                  <X className="h-4 w-4" aria-hidden />
                </button>
              </div>
            </div>
          )}
        </div>

        <Input
          label={t('diff.priority')}
          type="number"
          min="1"
          max="10"
          value={priority}
          onChange={(e) => setPriority(parseInt(e.target.value) || 1)}
          required
        />

        <Textarea
          label={t('diff.reasoningOptional')}
          value={clinicalReasoning}
          onChange={(e) => setClinicalReasoning(e.target.value)}
          rows={3}
          placeholder={t('diff.reasoningPlaceholder')}
        />

        <div className="flex items-center gap-2 border-t border-line pt-4">
          <Button
            type="submit"
            icon={Plus}
            disabled={!selectedDiagnosis || isSubmitting}
            loading={isSubmitting}
          >
            {isSubmitting ? t('diff.adding') : t('diff.add')}
          </Button>
          <Button
            type="button"
            variant="secondary"
            onClick={onCancel}
            disabled={isSubmitting}
          >
            {t('common.cancel')}
          </Button>
        </div>
      </form>
    </div>
  );
}
