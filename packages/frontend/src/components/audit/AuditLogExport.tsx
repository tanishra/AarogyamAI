'use client';

import { useRef, useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { Download, Info } from 'lucide-react';
import { AuditLogAPI } from '@/lib/api/services/auditLog';
import { useI18n } from '@/lib/i18n';
import { showToast } from '@/lib/notifications/toast';
import { useFocusTrap } from '@/lib/useFocusTrap';
import { Button } from '@/components/ui';

type ExportFormat = 'csv' | 'pdf';

export default function AuditLogExport() {
  const { t } = useI18n();
  const [format, setFormat] = useState<ExportFormat>('csv');
  const [showDialog, setShowDialog] = useState(false);
  const dialogRef = useRef<HTMLDivElement>(null);
  useFocusTrap(dialogRef, showDialog);

  const exportMutation = useMutation({
    mutationFn: (format: ExportFormat) => AuditLogAPI.exportLogs(format),
    onSuccess: (data) => {
      if (data.downloadUrl) {
        // Open download URL in new tab
        window.open(data.downloadUrl, '_blank');
        showToast(t('admin.exportOk'), 'success');
        setShowDialog(false);
      }
    },
    onError: (error) => {
      showToast(
        error instanceof Error ? error.message : t('admin.exportFailed'),
        'error'
      );
    },
  });

  const handleExport = () => {
    exportMutation.mutate(format);
  };

  return (
    <>
      <Button
        variant="secondary"
        icon={Download}
        onClick={() => setShowDialog(true)}
      >
        {t('common.export')}
      </Button>

      {/* Export Dialog */}
      {showDialog && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-4">
          <div
            ref={dialogRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="audit-log-export-dialog-title"
            className="ui-surface w-full max-w-md"
          >
            {/* Header */}
            <div className="border-b border-line px-6 py-4">
              <h3 id="audit-log-export-dialog-title" aria-level={2} className="ui-heading text-lg">{t('admin.exportAuditLogs')}</h3>
            </div>

            {/* Content */}
            <div className="space-y-4 px-6 py-4">
              <p className="ui-subtle text-sm">
                {t('admin.exportDesc')}
              </p>

              {/* Format Selection */}
              <fieldset>
                <legend className="mb-2 block text-sm font-medium text-soft">
                  {t('admin.exportFormat')}
                </legend>
                <div className="space-y-2">
                  <label className="ui-focus-ring flex cursor-pointer items-center gap-2 rounded-md">
                    <input
                      type="radio"
                      name="audit-export-format"
                      value="csv"
                      checked={format === 'csv'}
                      onChange={(e) => setFormat(e.target.value as ExportFormat)}
                      className="h-4 w-4 accent-brand"
                    />
                    <span className="text-sm text-ink">{t('admin.csvFormat')}</span>
                  </label>
                  <label className="ui-focus-ring flex cursor-pointer items-center gap-2 rounded-md">
                    <input
                      type="radio"
                      name="audit-export-format"
                      value="pdf"
                      checked={format === 'pdf'}
                      onChange={(e) => setFormat(e.target.value as ExportFormat)}
                      className="h-4 w-4 accent-brand"
                    />
                    <span className="text-sm text-ink">{t('admin.pdfFormat')}</span>
                  </label>
                </div>
              </fieldset>

              {/* Info Box */}
              <div className="flex gap-2 rounded-lg border border-line bg-info-soft p-3">
                <Info aria-hidden className="h-5 w-5 shrink-0 text-brand-strong" />
                <div className="text-sm text-brand-strong">
                  <p className="font-medium">{t('admin.exportIncludes')}</p>
                  <ul className="mt-1 list-inside list-disc space-y-1">
                    <li>{t('admin.exportFilteredEntries')}</li>
                    <li>{t('admin.exportTimestamp')}</li>
                    <li>{t('admin.exportConfidentiality')}</li>
                    <li>{t('admin.exportExpiry')}</li>
                  </ul>
                </div>
              </div>
            </div>

            {/* Footer */}
            <div className="flex justify-end gap-3 border-t border-line px-6 py-4">
              <Button
                variant="secondary"
                onClick={() => setShowDialog(false)}
                disabled={exportMutation.isPending}
                autoFocus
              >
                {t('common.cancel')}
              </Button>
              <Button
                icon={Download}
                onClick={handleExport}
                loading={exportMutation.isPending}
              >
                {exportMutation.isPending
                  ? t('admin.exporting')
                  : t('admin.exportFmt', { format: format.toUpperCase() })}
              </Button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
