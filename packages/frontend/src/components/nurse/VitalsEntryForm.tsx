'use client';

import { useId, useState } from 'react';
import { Button, Input, Textarea } from '@/components/ui';
import { useI18n } from '@/lib/i18n';

interface VitalsEntryFormProps {
  patientId: string;
  sessionId: string;
  onSubmit: (vitals: VitalsData) => Promise<void>;
  isSubmitting?: boolean;
  previousVitals?: PreviousVitals | null;
}

export interface VitalsData {
  bloodPressureSystolic?: number;
  bloodPressureDiastolic?: number;
  heartRate?: number;
  temperatureFahrenheit?: number;
  oxygenSaturation?: number;
  respiratoryRate?: number;
  heightCm?: number;
  weightKg?: number;
  notes?: string;
}

interface PreviousVitals {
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
}

export function VitalsEntryForm({
  onSubmit,
  isSubmitting = false,
  previousVitals
}: VitalsEntryFormProps) {
  const { t } = useI18n();
  const bpGroupId = useId();
  const [vitals, setVitals] = useState<VitalsData>({
    bloodPressureSystolic: undefined,
    bloodPressureDiastolic: undefined,
    heartRate: undefined,
    temperatureFahrenheit: undefined,
    oxygenSaturation: undefined,
    respiratoryRate: undefined,
    heightCm: undefined,
    weightKg: undefined,
    notes: '',
  });

  const calculateBMI = (): number | null => {
    if (!vitals.heightCm || !vitals.weightKg) return null;
    const heightM = vitals.heightCm / 100;
    const bmi = vitals.weightKg / (heightM * heightM);
    return Math.round(bmi * 10) / 10;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await onSubmit(vitals);
    } catch {
      // Submit errors surface via the parent's mutation state/UI — swallow
      // here so the form event doesn't produce an unhandled rejection.
    }
  };

  const bmi = calculateBMI();

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {/* Previous Vitals Comparison */}
      {previousVitals && (
        <div className="rounded-lg border border-info/30 bg-info-soft p-4">
          <h4 className="text-sm font-semibold text-ink">{t('vitals.previousComparison')}</h4>
          <div className="mt-2 grid grid-cols-2 gap-3 text-xs md:grid-cols-4">
            {previousVitals.bloodPressureSystolic && previousVitals.bloodPressureDiastolic && (
              <div>
                <span className="text-soft">{t('vitals.bpAbbr')}:</span>{' '}
                <span className="tnum font-semibold text-ink">
                  {previousVitals.bloodPressureSystolic}/{previousVitals.bloodPressureDiastolic}
                </span>
              </div>
            )}
            {previousVitals.heartRate && (
              <div>
                <span className="text-soft">{t('vitals.hrAbbr')}:</span>{' '}
                <span className="tnum font-semibold text-ink">{previousVitals.heartRate} bpm</span>
              </div>
            )}
            {previousVitals.temperatureFahrenheit && (
              <div>
                <span className="text-soft">{t('vitals.tempAbbr')}:</span>{' '}
                <span className="tnum font-semibold text-ink">{previousVitals.temperatureFahrenheit}°F</span>
              </div>
            )}
            {previousVitals.oxygenSaturation && (
              <div>
                <span className="text-soft">{t('vitals.o2Abbr')}:</span>{' '}
                <span className="tnum font-semibold text-ink">{previousVitals.oxygenSaturation}%</span>
              </div>
            )}
          </div>
          <p className="tnum mt-2 text-xs text-soft">
            {t('history.recordedAt', { time: new Date(previousVitals.recordedAt).toLocaleString() })}
          </p>
        </div>
      )}

      {/* Cardiorespiratory vital signs */}
      <fieldset>
        <legend className="text-2xs font-semibold uppercase tracking-[0.12em] text-faint">
          {t('vitals.groupCardio')}
        </legend>
        <div className="mt-2.5 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {/* Blood Pressure — paired inputs under one group label */}
          <div>
            <span id={bpGroupId} className="mb-1.5 block text-sm font-medium text-ink">
              {t('vitals.bp')} (mmHg)
            </span>
            <div role="group" aria-labelledby={bpGroupId} className="flex items-center gap-2">
              <Input
                type="number"
                inputMode="numeric"
                aria-label={t('vitals.bpSystolic')}
                placeholder={t('vitals.bpSystolic')}
                value={vitals.bloodPressureSystolic ?? ''}
                onChange={(e) => setVitals(prev => ({
                  ...prev,
                  bloodPressureSystolic: e.target.value ? Number(e.target.value) : undefined
                }))}
                className="tnum"
              />
              <span className="text-faint" aria-hidden>/</span>
              <Input
                type="number"
                inputMode="numeric"
                aria-label={t('vitals.bpDiastolic')}
                placeholder={t('vitals.bpDiastolic')}
                value={vitals.bloodPressureDiastolic ?? ''}
                onChange={(e) => setVitals(prev => ({
                  ...prev,
                  bloodPressureDiastolic: e.target.value ? Number(e.target.value) : undefined
                }))}
                className="tnum"
              />
            </div>
          </div>

          <Input
            label={`${t('vitals.hr')} (bpm)`}
            type="number"
            inputMode="numeric"
            placeholder={t('common.eg', { value: '72' })}
            value={vitals.heartRate ?? ''}
            onChange={(e) => setVitals(prev => ({
              ...prev,
              heartRate: e.target.value ? Number(e.target.value) : undefined
            }))}
            className="tnum"
          />

          <Input
            label={`${t('vitals.temp')} (°F)`}
            type="number"
            step="0.1"
            inputMode="decimal"
            placeholder={t('common.eg', { value: '98.6' })}
            value={vitals.temperatureFahrenheit ?? ''}
            onChange={(e) => setVitals(prev => ({
              ...prev,
              temperatureFahrenheit: e.target.value ? Number(e.target.value) : undefined
            }))}
            className="tnum"
          />

          <Input
            label={`${t('vitals.spo2')} (%)`}
            type="number"
            inputMode="numeric"
            placeholder={t('common.eg', { value: '98' })}
            value={vitals.oxygenSaturation ?? ''}
            onChange={(e) => setVitals(prev => ({
              ...prev,
              oxygenSaturation: e.target.value ? Number(e.target.value) : undefined
            }))}
            className="tnum"
          />

          <Input
            label={`${t('vitals.rr')} (breaths/min)`}
            type="number"
            inputMode="numeric"
            placeholder={t('common.eg', { value: '16' })}
            value={vitals.respiratoryRate ?? ''}
            onChange={(e) => setVitals(prev => ({
              ...prev,
              respiratoryRate: e.target.value ? Number(e.target.value) : undefined
            }))}
            className="tnum"
          />
        </div>
      </fieldset>

      {/* Body measurements */}
      <fieldset>
        <legend className="text-2xs font-semibold uppercase tracking-[0.12em] text-faint">
          {t('vitals.groupBody')}
        </legend>
        <div className="mt-2.5 grid grid-cols-1 gap-4 md:grid-cols-3">
          <Input
            label={`${t('vitals.height')} (cm)`}
            type="number"
            inputMode="numeric"
            placeholder={t('common.eg', { value: '170' })}
            value={vitals.heightCm ?? ''}
            onChange={(e) => setVitals(prev => ({
              ...prev,
              heightCm: e.target.value ? Number(e.target.value) : undefined
            }))}
            className="tnum"
          />

          <Input
            label={`${t('vitals.weight')} (kg)`}
            type="number"
            step="0.1"
            inputMode="decimal"
            placeholder={t('common.eg', { value: '70' })}
            value={vitals.weightKg ?? ''}
            onChange={(e) => setVitals(prev => ({
              ...prev,
              weightKg: e.target.value ? Number(e.target.value) : undefined
            }))}
            className="tnum"
          />

          {/* BMI Display */}
          {bmi && (
            <div>
              <span className="mb-1.5 block text-sm font-medium text-ink">
                {t('vitals.bmi')} ({t('vitals.calculated')})
              </span>
              <div className="tnum flex h-10 items-center rounded-md border border-line bg-surface-muted px-3 text-sm font-semibold text-ink">
                {bmi}
              </div>
            </div>
          )}
        </div>
      </fieldset>

      {/* Notes */}
      <Textarea
        label={`${t('review.notes')} (${t('common.optional')})`}
        rows={3}
        placeholder={t('vitals.notesPlaceholder')}
        value={vitals.notes || ''}
        onChange={(e) => setVitals(prev => ({ ...prev, notes: e.target.value }))}
      />

      {/* Submit Button */}
      <div className="flex justify-end">
        <Button
          type="submit"
          loading={isSubmitting}
        >
          {isSubmitting ? t('common.loading') : t('vitals.save')}
        </Button>
      </div>
    </form>
  );
}
