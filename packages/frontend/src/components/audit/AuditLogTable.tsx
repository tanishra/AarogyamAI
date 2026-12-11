'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { AuditLogAPI } from '@/lib/api/services/auditLog';
import { useI18n } from '@/lib/i18n';
import { Badge, Button } from '@/components/ui';
import { SkeletonBlock } from '@/components/common';
import AuditLogDetail from './AuditLogDetail';
import AuditLogExport from './AuditLogExport';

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

export default function AuditLogTable() {
  const { t } = useI18n();
  const [page, setPage] = useState(1);
  const [selectedLog, setSelectedLog] = useState<AuditLogEntry | null>(null);
  const pageSize = 50;

  // Fetch audit logs
  const { data, isLoading, error } = useQuery({
    queryKey: ['audit-logs', page],
    queryFn: () => AuditLogAPI.searchLogs({ page, pageSize }),
  });

  if (isLoading) {
    return <SkeletonBlock rows={6} />;
  }

  if (error) {
    return (
      <div role="alert" className="ui-surface border-danger/40 bg-danger-soft p-4">
        <h3 aria-level={2} className="font-semibold text-danger">{t('admin.auditLoadError')}</h3>
        <p className="mt-2 text-sm text-danger">
          {error instanceof Error ? error.message : t('admin.auditLoadFailed')}
        </p>
      </div>
    );
  }

  const logs = data?.data || [];
  const totalEntries = data?.total || 0;
  const totalPages = Math.max(1, Math.ceil(totalEntries / pageSize));

  return (
    <>
      <div className="ui-surface overflow-hidden">
        {/* Header with Export */}
        <div className="flex items-center justify-between gap-4 border-b border-line p-5">
          <div>
            <h3 aria-level={2} className="ui-heading text-lg">{t('admin.auditLogEntries')}</h3>
            <p className="ui-subtle tnum mt-1 text-sm">
              {t('admin.totalEntries', { count: totalEntries })}
            </p>
          </div>
          <AuditLogExport />
        </div>

        {/* Table */}
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-line">
            <thead className="bg-surface-muted">
              <tr>
                <th scope="col" className="px-4 py-3 text-left text-2xs font-semibold uppercase tracking-wide text-faint">
                  {t('admin.timestamp')}
                </th>
                <th scope="col" className="px-4 py-3 text-left text-2xs font-semibold uppercase tracking-wide text-faint">
                  {t('admin.user')}
                </th>
                <th scope="col" className="px-4 py-3 text-left text-2xs font-semibold uppercase tracking-wide text-faint">
                  {t('admin.action')}
                </th>
                <th scope="col" className="px-4 py-3 text-left text-2xs font-semibold uppercase tracking-wide text-faint">
                  {t('admin.resource')}
                </th>
                <th scope="col" className="px-4 py-3 text-left text-2xs font-semibold uppercase tracking-wide text-faint">
                  {t('admin.outcome')}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {logs.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-12 text-center text-sm text-faint">
                    {t('admin.noAuditLogs')}
                  </td>
                </tr>
              ) : (
                logs.map((log: AuditLogEntry) => (
                  <tr
                    key={log.id}
                    onClick={() => setSelectedLog(log)}
                    className="cursor-pointer transition-colors duration-fast hover:bg-surface-muted/60"
                  >
                    <td className="tnum whitespace-nowrap px-4 py-3 text-sm text-ink">
                      {new Date(log.timestamp).toLocaleString()}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">
                      <div className="text-sm font-medium text-ink">{log.userName}</div>
                      <div className="text-xs text-faint">{log.userRole}</div>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">
                      <Badge variant="info">{log.actionType}</Badge>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-sm text-ink">
                      {log.resource}
                      {log.resourceId && (
                        <div className="font-mono text-xs text-faint">{log.resourceId}</div>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">
                      <Badge variant={log.outcome === 'success' ? 'success' : 'danger'} dot>
                        {log.outcome}
                      </Badge>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="flex items-center justify-between border-t border-line px-5 py-3">
            <div className="tnum text-sm text-faint">
              {t('admin.pageOf', { page, total: totalPages })}
            </div>
            <div className="flex gap-2">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page === 1}
              >
                {t('common.previous')}
              </Button>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                disabled={page === totalPages}
              >
                {t('common.next')}
              </Button>
            </div>
          </div>
        )}
      </div>

      {/* Detail Modal */}
      {selectedLog && (
        <AuditLogDetail log={selectedLog} onClose={() => setSelectedLog(null)} />
      )}
    </>
  );
}
