'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { getSessions, revokeOtherSessions, revokeSession } from '@/lib/api/services/sessions';
import { useI18n } from '@/lib/i18n';
import { Badge } from '@/components/ui';
import { Skeleton } from '@/components/common';

/**
 * Active-sessions management — list own sessions, revoke any of them.
 * Backend enforces ownership server-side; UI is convenience only.
 */
export function SessionsSection() {
  const queryClient = useQueryClient();
  const { t } = useI18n();
  const { data: sessions, isLoading } = useQuery({
    queryKey: ['sessions'],
    queryFn: getSessions,
  });

  const revoke = useMutation({
    mutationFn: revokeSession,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['sessions'] }),
  });

  const revokeOthers = useMutation({
    mutationFn: revokeOtherSessions,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['sessions'] }),
  });

  const otherCount = sessions?.filter((s) => !s.current).length ?? 0;

  return (
    <div className="ui-surface ui-surface-hover p-5">
      <div className="flex items-center justify-between">
        <h3 className="text-2xs font-semibold uppercase tracking-[0.12em] text-faint">{t('session.active')}</h3>
        {otherCount > 0 && (
          <button
            type="button"
            onClick={() => revokeOthers.mutate()}
            disabled={revokeOthers.isPending}
            className="ui-focus-ring rounded-md border border-danger/40 bg-surface px-2 py-1 text-xs font-medium text-danger transition-colors duration-fast hover:bg-danger-soft disabled:opacity-50"
          >
            {t('session.revokeOthers', { count: otherCount })}
          </button>
        )}
      </div>
      <p className="mt-1 text-xs text-soft">
        {t('session.help')}
      </p>
      <div className="mt-3 space-y-2">
        {isLoading ? (
          <>
            <Skeleton className="h-9 w-full" />
            <Skeleton className="h-9 w-full" />
          </>
        ) : !sessions?.length ? (
          <p className="text-xs text-soft">{t('session.none')}</p>
        ) : (
          sessions.map((s) => (
            <div
              key={s.sessionId}
              className="flex items-center justify-between rounded-md border border-line bg-surface-muted px-3 py-2 text-xs"
            >
              <div className="min-w-0">
                <p className="truncate font-medium text-ink">
                  {s.userAgent || t('session.unknownDevice')}
                  {s.current && (
                    <Badge variant="success" className="ml-2">
                      {t('session.thisDevice')}
                    </Badge>
                  )}
                </p>
                <p className="tnum text-faint">
                  {s.ipAddress} · {t('session.since', { time: new Date(s.createdAt).toLocaleString() })}
                </p>
              </div>
              {!s.current && (
                <button
                  type="button"
                  onClick={() => revoke.mutate(s.sessionId)}
                  disabled={revoke.isPending}
                  className="ui-focus-ring ml-3 shrink-0 rounded-md border border-danger/40 bg-surface px-2 py-1 font-medium text-danger transition-colors duration-fast hover:bg-danger-soft disabled:opacity-50"
                >
                  {t('session.revoke')}
                </button>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
}
