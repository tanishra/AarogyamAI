'use client';

import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { CircleCheck, Download, FileText, Info } from 'lucide-react';
import { ConsentAPI } from '@/lib/api/services/consent';
import { useI18n } from '@/lib/i18n';
import { Button, Input, Select } from '@/components/ui';

export default function ComplianceReportGenerator() {
  const { t } = useI18n();
  const [timePeriod, setTimePeriod] = useState('1');
  const [customStartDate, setCustomStartDate] = useState('');
  const [customEndDate, setCustomEndDate] = useState('');
  const [reportData, setReportData] = useState<{
    downloadUrl: string;
    expiresAt: string;
  } | null>(null);

  // Generate report mutation
  const generateReport = useMutation({
    mutationFn: ({ startDate, endDate }: { startDate: string; endDate: string }) =>
      ConsentAPI.generateComplianceReport(startDate, endDate),
    onSuccess: (data) => {
      setReportData(data);
    },
  });

  const handleGenerate = () => {
    let startDate: string;
    let endDate: string = new Date().toISOString().split('T')[0];

    if (timePeriod === 'custom') {
      if (!customStartDate || !customEndDate) {
        alert(t('compliance.selectDates'));
        return;
      }
      startDate = customStartDate;
      endDate = customEndDate;
    } else {
      const months = parseInt(timePeriod);
      const start = new Date();
      start.setMonth(start.getMonth() - months);
      startDate = start.toISOString().split('T')[0];
    }

    generateReport.mutate({ startDate, endDate });
  };

  return (
    <div className="space-y-6">
      {/* Report Configuration */}
      <div className="ui-surface p-5">
        <h3 className="ui-heading mb-4 text-lg">
          {t('compliance.generateTitle')}
        </h3>

        <div className="space-y-4">
          {/* Time Period Selector */}
          <Select
            label={t('compliance.timePeriod')}
            value={timePeriod}
            onChange={(e) => setTimePeriod(e.target.value)}
          >
            <option value="1">{t('compliance.last1Month')}</option>
            <option value="3">{t('compliance.last3Months')}</option>
            <option value="6">{t('compliance.last6Months')}</option>
            <option value="12">{t('compliance.last12Months')}</option>
            <option value="custom">{t('compliance.customRange')}</option>
          </Select>

          {/* Custom Date Range */}
          {timePeriod === 'custom' && (
            <div className="grid grid-cols-2 gap-4">
              <Input
                label={t('admin.startDate')}
                type="date"
                value={customStartDate}
                onChange={(e) => setCustomStartDate(e.target.value)}
              />
              <Input
                label={t('admin.endDate')}
                type="date"
                value={customEndDate}
                onChange={(e) => setCustomEndDate(e.target.value)}
              />
            </div>
          )}

          {/* Report Contents Info */}
          <div className="flex gap-2 rounded-lg border border-line bg-info-soft p-4">
            <Info aria-hidden className="h-5 w-5 shrink-0 text-brand-strong" />
            <div>
              <h4 className="mb-1 text-sm font-semibold text-brand-strong">
                {t('compliance.contents')}
              </h4>
              <ul className="space-y-1 text-sm text-brand-strong">
                <li>• {t('compliance.contentConsent')}</li>
                <li>• {t('compliance.contentGrievance')}</li>
                <li>• {t('compliance.contentAccess')}</li>
                <li>• {t('compliance.contentAudit')}</li>
                <li>• {t('compliance.contentMetrics')}</li>
              </ul>
            </div>
          </div>

          {/* Generate Button */}
          <Button
            icon={FileText}
            onClick={handleGenerate}
            loading={generateReport.isPending}
            className="w-full justify-center"
          >
            {generateReport.isPending ? t('compliance.generating') : t('compliance.generate')}
          </Button>
        </div>
      </div>

      {/* Error Message */}
      {generateReport.isError && (
        <div role="alert" className="rounded-lg border border-danger/40 bg-danger-soft p-4">
          <h3 className="font-semibold text-danger">{t('compliance.generateError')}</h3>
          <p className="mt-2 text-danger">
            {generateReport.error instanceof Error
              ? generateReport.error.message
              : t('compliance.generateFailed')}
          </p>
        </div>
      )}

      {/* Report Ready */}
      {reportData && (
        <div role="status" aria-live="polite" className="ui-surface p-5">
          <div className="flex items-start gap-4">
            <div className="shrink-0">
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-success-soft">
                <CircleCheck aria-hidden className="h-6 w-6 text-success" />
              </div>
            </div>
            <div className="flex-1">
              <h3 className="ui-heading mb-2 text-lg">
                {t('compliance.ready')}
              </h3>
              <p className="ui-subtle mb-4 text-sm">
                {t('compliance.readyDesc')}
              </p>

              {/* Report Metadata */}
              <div className="mb-4 space-y-2 rounded-lg bg-surface-sunken p-4">
                <div className="flex justify-between text-sm">
                  <span className="text-soft">{t('compliance.generated')}</span>
                  <span className="tnum font-medium text-ink">
                    {new Date().toLocaleString()}
                  </span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-soft">{t('compliance.expires')}</span>
                  <span className="tnum font-medium text-ink">
                    {new Date(reportData.expiresAt).toLocaleString()}
                  </span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-soft">{t('compliance.format')}</span>
                  <span className="font-medium text-ink">PDF</span>
                </div>
              </div>

              {/* Download Button */}
              <a
                href={reportData.downloadUrl}
                download
                className="ui-focus-ring inline-flex items-center gap-2 rounded-md bg-success px-6 py-2.5 text-sm font-medium text-white transition-colors duration-fast hover:opacity-90"
              >
                <Download aria-hidden className="h-4 w-4" />
                {t('compliance.download')}
              </a>

              {/* Expiration Warning */}
              <p className="mt-3 text-xs text-faint">
                {t('compliance.expiryWarn')}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* About */}
      <div className="ui-surface p-5">
        <h4 className="ui-heading mb-4 text-base">{t('compliance.about')}</h4>
        <div className="ui-subtle space-y-3 text-sm">
          <p>
            {t('compliance.aboutP1')}
          </p>
          <p>
            {t('compliance.aboutP2')}
          </p>
          <p>
            {t('compliance.aboutP3')}
          </p>
        </div>
      </div>
    </div>
  );
}
