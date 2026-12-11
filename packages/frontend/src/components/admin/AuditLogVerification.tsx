'use client';

import { useState } from 'react';
import { CircleAlert, ShieldCheck } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import { Button, Input } from '@/components/ui';

interface VerificationResult {
  isValid: boolean;
  totalEntries: number;
  tamperedEntries: string[];
  message: string;
}

export default function AuditLogVerification() {
  const { t } = useI18n();
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [result, setResult] = useState<VerificationResult | null>(null);
  const [loading, setLoading] = useState(false);

  const handleVerify = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (startDate) params.append('startDate', startDate);
      if (endDate) params.append('endDate', endDate);

      const response = await fetch(`/api/audit/verify?${params}`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('token')}`,
        },
      });

      if (!response.ok) throw new Error('Verification failed');

      const data = await response.json();
      setResult(data.data);
    } catch (error) {
      console.error('Verification error:', error);
      alert(t('admin.verifyFailed'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="ui-surface p-5">
      <h3 className="ui-heading text-lg">{t('admin.auditVerify')}</h3>
      <p className="ui-subtle mt-1 text-sm">
        {t('admin.auditVerifyDesc')}
      </p>

      <div className="mb-4 mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
        <Input
          label={t('admin.startDate')}
          type="date"
          value={startDate}
          onChange={(e) => setStartDate(e.target.value)}
        />
        <Input
          label={t('admin.endDate')}
          type="date"
          value={endDate}
          onChange={(e) => setEndDate(e.target.value)}
        />
      </div>

      <Button
        icon={ShieldCheck}
        onClick={handleVerify}
        loading={loading}
      >
        {loading ? t('admin.verifying') : t('admin.verifyIntegrity')}
      </Button>

      {result && (
        <div
          role={result.isValid ? 'status' : 'alert'}
          className={`mt-6 rounded-lg border p-4 ${result.isValid ? 'border-success/40 bg-success-soft' : 'border-danger/40 bg-danger-soft'}`}
        >
          <div className="flex items-start gap-3">
            {result.isValid ? (
              <ShieldCheck aria-hidden className="h-6 w-6 shrink-0 text-success" />
            ) : (
              <CircleAlert aria-hidden className="h-6 w-6 shrink-0 text-danger" />
            )}
            <div className="flex-1">
              <h4 className={`font-semibold ${result.isValid ? 'text-success' : 'text-danger'}`}>
                {result.message}
              </h4>
              <p className={`tnum mt-1 text-sm ${result.isValid ? 'text-success' : 'text-danger'}`}>
                {t('admin.verifiedEntries', { count: result.totalEntries })}
              </p>
              {result.tamperedEntries.length > 0 && (
                <div className="mt-3">
                  <p className="mb-2 text-sm font-medium text-danger">{t('admin.tamperedEntries')}</p>
                  <div className="max-h-40 overflow-y-auto rounded-md bg-surface p-2">
                    {result.tamperedEntries.map((id) => (
                      <div key={id} className="py-1 font-mono text-xs text-danger">
                        {id}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
