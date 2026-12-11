'use client';

import { ClipboardList } from 'lucide-react';
import { Spinner } from '@/components/ui';
import { useI18n } from '@/lib/i18n';

interface VitalsRecord {
  id: string;
  bloodPressureSystolic?: number;
  bloodPressureDiastolic?: number;
  heartRate?: number;
  temperatureFahrenheit?: number;
  oxygenSaturation?: number;
  respiratoryRate?: number;
  heightCm?: number;
  weightKg?: number;
  bmi?: number;
  recordedAt: string;
  recordedBy?: string;
}

interface VitalsHistoryDisplayProps {
  vitals: VitalsRecord[];
  isLoading?: boolean;
}

export function VitalsHistoryDisplay({ vitals, isLoading = false }: VitalsHistoryDisplayProps) {
  const { t } = useI18n();
  if (isLoading) {
    return (
      <div className="py-8 text-center">
        <Spinner label={null} className="mx-auto h-7 w-7 text-brand" />
        <p className="mt-2 text-sm text-soft">{t('common.loading')}</p>
      </div>
    );
  }

  if (vitals.length === 0) {
    return (
      <div className="py-8 text-center">
        <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-surface-muted text-faint">
          <ClipboardList className="h-6 w-6" aria-hidden />
        </div>
        <p className="text-sm font-medium text-ink">{t('history.noVitals')}</p>
        <p className="mt-1 text-xs text-soft">{t('history.vitalsAppearOnce')}</p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <h3 className="text-2xs font-semibold uppercase tracking-[0.12em] text-faint">
        {t('history.previousVitalsCount', { count: vitals.length })}
      </h3>

      <div className="max-h-96 space-y-2 overflow-y-auto pr-2">
        {vitals.map((record) => (
          <div
            key={record.id}
            className="rounded-lg border border-line bg-surface p-4 transition-colors duration-fast hover:border-line-strong"
          >
            <div className="mb-3 flex items-center justify-between gap-2">
              <span className="tnum text-sm font-semibold text-ink">
                {new Date(record.recordedAt).toLocaleDateString('en-US', {
                  month: 'short',
                  day: 'numeric',
                  year: 'numeric',
                  hour: '2-digit',
                  minute: '2-digit',
                })}
              </span>
              {record.recordedBy && (
                <span className="text-xs text-faint">{t('history.recordedBy', { name: record.recordedBy })}</span>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
              {record.bloodPressureSystolic && record.bloodPressureDiastolic && (
                <div className="text-sm">
                  <span className="text-soft">{t('vitals.bpAbbr')}:</span>{' '}
                  <span className="tnum font-semibold text-ink">
                    {record.bloodPressureSystolic}/{record.bloodPressureDiastolic}
                  </span>
                  <span className="ml-1 text-xs text-faint">mmHg</span>
                </div>
              )}

              {record.heartRate && (
                <div className="text-sm">
                  <span className="text-soft">{t('vitals.hrAbbr')}:</span>{' '}
                  <span className="tnum font-semibold text-ink">{record.heartRate}</span>
                  <span className="ml-1 text-xs text-faint">bpm</span>
                </div>
              )}

              {record.temperatureFahrenheit && (
                <div className="text-sm">
                  <span className="text-soft">{t('vitals.tempAbbr')}:</span>{' '}
                  <span className="tnum font-semibold text-ink">{record.temperatureFahrenheit}</span>
                  <span className="ml-1 text-xs text-faint">°F</span>
                </div>
              )}

              {record.oxygenSaturation && (
                <div className="text-sm">
                  <span className="text-soft">{t('vitals.o2Abbr')}:</span>{' '}
                  <span className="tnum font-semibold text-ink">{record.oxygenSaturation}</span>
                  <span className="ml-1 text-xs text-faint">%</span>
                </div>
              )}

              {record.respiratoryRate && (
                <div className="text-sm">
                  <span className="text-soft">{t('vitals.rrAbbr')}:</span>{' '}
                  <span className="tnum font-semibold text-ink">{record.respiratoryRate}</span>
                  <span className="ml-1 text-xs text-faint">/min</span>
                </div>
              )}

              {record.heightCm && (
                <div className="text-sm">
                  <span className="text-soft">{t('vitals.height')}:</span>{' '}
                  <span className="tnum font-semibold text-ink">{record.heightCm}</span>
                  <span className="ml-1 text-xs text-faint">cm</span>
                </div>
              )}

              {record.weightKg && (
                <div className="text-sm">
                  <span className="text-soft">{t('vitals.weight')}:</span>{' '}
                  <span className="tnum font-semibold text-ink">{record.weightKg}</span>
                  <span className="ml-1 text-xs text-faint">kg</span>
                </div>
              )}

              {record.bmi && (
                <div className="text-sm">
                  <span className="text-soft">{t('vitals.bmi')}:</span>{' '}
                  <span className="tnum font-semibold text-ink">{record.bmi}</span>
                </div>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
