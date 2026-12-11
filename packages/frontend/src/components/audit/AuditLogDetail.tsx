'use client';

import { useRef } from 'react';
import { X } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import { useFocusTrap } from '@/lib/useFocusTrap';
import { Badge, Button } from '@/components/ui';

interface AuditLogEntry {
  id: string;
  timestamp: string;
  userId: string;
  userName: string;
  userRole: string;
  actionType: string;
  resource: string;
  resourceId?: string;
  outcome: 'success' | 'failure';
  errorDetails?: string;
  ipAddress: string;
  userAgent: string;
  hash: string;
}

interface AuditLogDetailProps {
  log: AuditLogEntry;
  onClose: () => void;
}

const fieldLabel = 'text-2xs font-semibold uppercase tracking-wide text-faint';
const fieldValue = 'text-sm text-ink';

export default function AuditLogDetail({ log, onClose }: AuditLogDetailProps) {
  const { t } = useI18n();
  // AuditLogDetail only renders while open (the parent mounts/unmounts it),
  // so the trap is active for the component's whole lifetime.
  const dialogRef = useRef<HTMLDivElement>(null);
  useFocusTrap(dialogRef, true);
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-4">
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="audit-log-detail-dialog-title"
        className="ui-surface max-h-[90vh] w-full max-w-3xl overflow-y-auto"
      >
        {/* Header */}
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-line bg-surface px-6 py-4">
          <h3 id="audit-log-detail-dialog-title" aria-level={2} className="ui-heading text-lg">{t('admin.auditLogDetails')}</h3>
          <button
            onClick={onClose}
            aria-label={t('common.close')}
            className="ui-focus-ring rounded-md p-1.5 text-faint transition-colors duration-fast hover:bg-surface-muted hover:text-soft"
          >
            <X aria-hidden className="h-5 w-5" />
          </button>
        </div>

        {/* Content */}
        <div className="space-y-6 px-6 py-4">
          {/* Basic Information */}
          <div>
            <h4 aria-level={3} className="ui-heading mb-3 text-sm">{t('admin.basicInfo')}</h4>
            <dl className="grid grid-cols-2 gap-4">
              <div>
                <dt className={fieldLabel}>{t('admin.entryId')}</dt>
                <dd className={`${fieldValue} font-mono`}>{log.id}</dd>
              </div>
              <div>
                <dt className={fieldLabel}>{t('admin.timestamp')}</dt>
                <dd className={`${fieldValue} tnum`}>
                  {new Date(log.timestamp).toLocaleString()}
                </dd>
              </div>
              <div>
                <dt className={fieldLabel}>{t('admin.actionType')}</dt>
                <dd>
                  <Badge variant="info">{log.actionType}</Badge>
                </dd>
              </div>
              <div>
                <dt className={fieldLabel}>{t('admin.outcome')}</dt>
                <dd>
                  <Badge variant={log.outcome === 'success' ? 'success' : 'danger'} dot>
                    {log.outcome}
                  </Badge>
                </dd>
              </div>
            </dl>
          </div>

          {/* User Information */}
          <div>
            <h4 aria-level={3} className="ui-heading mb-3 text-sm">{t('admin.userInfo')}</h4>
            <dl className="grid grid-cols-2 gap-4">
              <div>
                <dt className={fieldLabel}>{t('admin.userId')}</dt>
                <dd className={`${fieldValue} font-mono`}>{log.userId}</dd>
              </div>
              <div>
                <dt className={fieldLabel}>{t('admin.userName')}</dt>
                <dd className={fieldValue}>{log.userName}</dd>
              </div>
              <div>
                <dt className={fieldLabel}>{t('admin.userRole')}</dt>
                <dd className={fieldValue}>{log.userRole}</dd>
              </div>
            </dl>
          </div>

          {/* Resource Information */}
          <div>
            <h4 aria-level={3} className="ui-heading mb-3 text-sm">{t('admin.resourceInfo')}</h4>
            <dl className="grid grid-cols-2 gap-4">
              <div>
                <dt className={fieldLabel}>{t('admin.resourceType')}</dt>
                <dd className={fieldValue}>{log.resource}</dd>
              </div>
              {log.resourceId && (
                <div>
                  <dt className={fieldLabel}>{t('admin.resourceId')}</dt>
                  <dd className={`${fieldValue} font-mono`}>{log.resourceId}</dd>
                </div>
              )}
            </dl>
          </div>

          {/* Technical Details */}
          <div>
            <h4 aria-level={3} className="ui-heading mb-3 text-sm">{t('admin.techDetails')}</h4>
            <dl className="space-y-3">
              <div>
                <dt className={fieldLabel}>{t('admin.ipAddress')}</dt>
                <dd className={`${fieldValue} font-mono`}>{log.ipAddress}</dd>
              </div>
              <div>
                <dt className={fieldLabel}>{t('admin.userAgent')}</dt>
                <dd className={`${fieldValue} break-all`}>{log.userAgent}</dd>
              </div>
              <div>
                <dt className={fieldLabel}>{t('admin.hashLabel')}</dt>
                <dd className="tnum break-all rounded-md bg-surface-sunken p-2 font-mono text-xs text-ink">
                  {log.hash}
                </dd>
              </div>
            </dl>
          </div>

          {/* Error Details (if failure) */}
          {log.outcome === 'failure' && log.errorDetails && (
            <div>
              <h4 aria-level={3} className="ui-heading mb-3 text-sm">{t('admin.errorDetails')}</h4>
              <div className="rounded-lg border border-danger/40 bg-danger-soft p-4">
                <pre className="whitespace-pre-wrap break-all font-mono text-xs text-danger">
                  {log.errorDetails}
                </pre>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="sticky bottom-0 flex justify-end border-t border-line bg-surface px-6 py-4">
          <Button variant="secondary" onClick={onClose} autoFocus>
            {t('common.close')}
          </Button>
        </div>
      </div>
    </div>
  );
}
