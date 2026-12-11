'use client';

import { useCallback, useEffect, useState } from 'react';
import { ClipboardList } from 'lucide-react';
import { Spinner } from '@/components/ui';
import { useI18n } from '@/lib/i18n';

interface HistoricalVitals {
  id: string;
  bloodPressureSystolic?: number;
  bloodPressureDiastolic?: number;
  heartRate?: number;
  temperatureFahrenheit?: number;
  oxygenSaturation?: number;
  recordedAt: string;
  recordedBy: string;
}

interface PatientHistoryPanelProps {
  patientId: string;
  token: string;
}

export function PatientHistoryPanel({ patientId, token }: PatientHistoryPanelProps) {
  const { t } = useI18n();
  const [vitalsHistory, setVitalsHistory] = useState<HistoricalVitals[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  const loadVitalsHistory = useCallback(async () => {
    try {
      setIsLoading(true);
      const response = await fetch(`/api/nurse/patient/${patientId}/vitals-history`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (response.ok) {
        const data = await response.json();
        setVitalsHistory(data.data || []);
      }
    } catch (error) {
      console.error('Failed to load vitals history:', error);
    } finally {
      setIsLoading(false);
    }
  }, [patientId, token]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- loadVitalsHistory is an async fetch; its synchronous setIsLoading marks request state, which is the legitimate external-system sync pattern for effects
    void loadVitalsHistory();
  }, [loadVitalsHistory]);

  return (
    <div className="ui-surface p-4">
      <h3 className="flex items-center gap-1.5 text-2xs font-semibold uppercase tracking-[0.12em] text-faint">
        <ClipboardList className="h-3.5 w-3.5" aria-hidden />
        {t('history.previousVitals')}
      </h3>

      {isLoading ? (
        <div className="py-6 text-center">
          <Spinner label={null} className="mx-auto h-6 w-6 text-brand" />
        </div>
      ) : vitalsHistory.length === 0 ? (
        <p className="py-4 text-center text-sm text-soft">{t('history.noVitals')}</p>
      ) : (
        <div className="mt-3 max-h-72 space-y-2 overflow-y-auto pr-1">
          {vitalsHistory.map((vitals) => (
            <div
              key={vitals.id}
              className="rounded-lg border border-line bg-surface p-3 transition-colors duration-fast hover:border-line-strong"
            >
              <div className="mb-2 flex items-center justify-between gap-2">
                <span className="tnum text-xs text-faint">{new Date(vitals.recordedAt).toLocaleDateString()}</span>
                <span className="text-xs text-faint">{t('history.recordedBy', { name: vitals.recordedBy })}</span>
              </div>
              <div className="grid grid-cols-2 gap-2 text-xs text-soft">
                {vitals.bloodPressureSystolic && vitals.bloodPressureDiastolic ? (
                  <p>
                    {t('vitals.bpAbbr')}: <span className="tnum font-semibold text-ink">{vitals.bloodPressureSystolic}/{vitals.bloodPressureDiastolic}</span>
                  </p>
                ) : null}
                {vitals.heartRate ? (
                  <p>
                    {t('vitals.hrAbbr')}: <span className="tnum font-semibold text-ink">{vitals.heartRate} bpm</span>
                  </p>
                ) : null}
                {vitals.temperatureFahrenheit ? (
                  <p>
                    {t('vitals.tempAbbr')}: <span className="tnum font-semibold text-ink">{vitals.temperatureFahrenheit}F</span>
                  </p>
                ) : null}
                {vitals.oxygenSaturation ? (
                  <p>
                    SpO2: <span className="tnum font-semibold text-ink">{vitals.oxygenSaturation}%</span>
                  </p>
                ) : null}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
