'use client';

import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { CircleCheck, CircleX, Info, ShieldCheck } from 'lucide-react';
import { AuditLogAPI } from '@/lib/api/services/auditLog';
import { useI18n } from '@/lib/i18n';
import { showToast } from '@/lib/notifications/toast';
import { Button, Input } from '@/components/ui';

interface VerificationResult {
  status: string;
  entriesVerified: number;
  tamperedEntries: string[];
  verifiedAt: string;
}

export default function LogVerification() {
  const { t } = useI18n();
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [result, setResult] = useState<VerificationResult | null>(null);

  const verifyMutation = useMutation({
    mutationFn: () =>
      AuditLogAPI.verifyIntegrity(startDate || undefined, endDate || undefined),
    onSuccess: (data) => {
      const mapped: VerificationResult = {
        status: data.verified ? 'verified' : 'failed',
        entriesVerified: data.totalEntries,
        tamperedEntries: data.tamperedEntries || [],
        verifiedAt: data.verifiedAt,
      };
      setResult(mapped);
      if (data.verified) {
        showToast(t('audit.verifyToastOk'), 'success');
      } else {
        showToast(t('audit.tamperedToast', { count: data.tamperedEntries.length }), 'error');
      }
    },
    onError: (error) => {
      showToast(
        error instanceof Error ? error.message : t('audit.verifyToastFailed'),
        'error'
      );
    },
  });

  const handleVerify = () => {
    verifyMutation.mutate();
  };

  return (
    <div className="space-y-6">
      {/* Verification Form */}
      <div className="ui-surface p-5">
        <h3 aria-level={2} className="ui-heading mb-4 text-lg">
          {t('audit.verifyTitle')}
        </h3>

        <p className="ui-subtle mb-6 text-sm">
          {t('audit.verifyDesc')}
        </p>

        <div className="mb-6 grid grid-cols-1 gap-4 md:grid-cols-2">
          <Input
            label={t('audit.startDateOptional')}
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
          />
          <Input
            label={t('audit.endDateOptional')}
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
          />
        </div>

        <div className="mb-6 flex gap-2 rounded-lg border border-line bg-info-soft p-4">
          <Info aria-hidden className="h-5 w-5 shrink-0 text-brand-strong" />
          <div className="text-sm text-brand-strong">
            <p className="font-medium">{t('audit.processTitle')}</p>
            <ul className="mt-1 list-inside list-disc space-y-1">
              <li>{t('audit.processHash')}</li>
              <li>{t('audit.processCompare')}</li>
              <li>{t('audit.processChain')}</li>
              <li>{t('audit.processIdentify')}</li>
            </ul>
          </div>
        </div>

        <Button
          icon={ShieldCheck}
          onClick={handleVerify}
          loading={verifyMutation.isPending}
        >
          {verifyMutation.isPending ? t('admin.verifying') : t('admin.verifyIntegrity')}
        </Button>
      </div>

      {/* Verification Results */}
      {result && (
        <div className="ui-surface p-5">
          <h3 aria-level={2} className="ui-heading mb-4 text-lg">
            {t('audit.resultsTitle')}
          </h3>

          {/* Status Banner */}
          <div
            role={result.status === 'verified' ? 'status' : 'alert'}
            className={`mb-6 rounded-lg border p-4 ${
              result.status === 'verified'
                ? 'border-success/40 bg-success-soft'
                : 'border-danger/40 bg-danger-soft'
            }`}
          >
            <div className="flex items-center gap-3">
              {result.status === 'verified' ? (
                <>
                  <CircleCheck aria-hidden className="h-8 w-8 shrink-0 text-success" />
                  <div>
                    <h4 aria-level={3} className="text-lg font-semibold text-success">
                      {t('audit.integrityVerified')}
                    </h4>
                    <p className="mt-1 text-sm text-success">
                      {t('audit.verifiedDesc')}
                    </p>
                  </div>
                </>
              ) : (
                <>
                  <CircleX aria-hidden className="h-8 w-8 shrink-0 text-danger" />
                  <div>
                    <h4 aria-level={3} className="text-lg font-semibold text-danger">
                      {t('audit.tamperingDetected')}
                    </h4>
                    <p className="mt-1 text-sm text-danger">
                      {t('audit.tamperedFailed', {
                        count: result.tamperedEntries.length,
                        plural: result.tamperedEntries.length > 1 ? 'ies' : 'y',
                      })}
                    </p>
                  </div>
                </>
              )}
            </div>
          </div>

          {/* Statistics */}
          <div className="mb-6 grid grid-cols-3 gap-4">
            <div className="rounded-lg bg-surface-sunken p-4">
              <div className="text-sm text-soft">{t('audit.statTotal')}</div>
              <div className="tnum mt-1 text-2xl font-semibold text-ink">
                {result.entriesVerified.toLocaleString()}
              </div>
            </div>
            <div className="rounded-lg bg-surface-sunken p-4">
              <div className="text-sm text-soft">{t('audit.statVerified')}</div>
              <div className="tnum mt-1 text-2xl font-semibold text-success">
                {(result.entriesVerified - result.tamperedEntries.length).toLocaleString()}
              </div>
            </div>
            <div className="rounded-lg bg-surface-sunken p-4">
              <div className="text-sm text-soft">{t('audit.statTampered')}</div>
              <div className="tnum mt-1 text-2xl font-semibold text-danger">
                {result.tamperedEntries.length}
              </div>
            </div>
          </div>

          {/* Verification Metadata */}
          <div className="ui-subtle tnum mb-6 text-sm">
            <div>{t('audit.completedAt', { date: new Date(result.verifiedAt).toLocaleString() })}</div>
            {startDate && <div>{t('audit.startDateLabel', { date: new Date(startDate).toLocaleDateString() })}</div>}
            {endDate && <div>{t('audit.endDateLabel', { date: new Date(endDate).toLocaleDateString() })}</div>}
          </div>

          {/* Tampered Entries List */}
          {result.tamperedEntries.length > 0 && (
            <div>
              <h4 aria-level={3} className="ui-heading mb-3 text-sm">
                {t('audit.tamperedIds')}
              </h4>
              <div className="rounded-lg border border-danger/40 bg-danger-soft p-4">
                <div className="space-y-2">
                  {result.tamperedEntries.map((entryId) => (
                    <div
                      key={entryId}
                      className="rounded bg-surface px-3 py-2 font-mono text-sm text-danger"
                    >
                      {entryId}
                    </div>
                  ))}
                </div>
              </div>
              <p className="mt-3 text-sm text-danger">
                {t('audit.tamperedWarn')}
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
