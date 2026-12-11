'use client';

import { useEffect, useState } from 'react';
import { TriangleAlert } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { useI18n } from '@/lib/i18n';

const WARNING_THRESHOLD_MS = 5 * 60 * 1000; // 5 minutes

export function SessionManager() {
  const { sessionExpiresAt, refreshAccessToken, logout } = useAuth();
  const { t } = useI18n();
  const [showWarning, setShowWarning] = useState(false);
  const [timeRemaining, setTimeRemaining] = useState<string>('');

  useEffect(() => {
    if (!sessionExpiresAt) {
      // Nothing to warn about without an active session; the render below
      // already hides the banner when sessionExpiresAt is null.
      return;
    }

    const checkSession = () => {
      const now = new Date().getTime();
      const expiresAt = sessionExpiresAt.getTime();
      const remaining = expiresAt - now;

      if (remaining <= 0) {
        // Session expired
        logout();
        return;
      }

      if (remaining <= WARNING_THRESHOLD_MS) {
        // Show warning
        setShowWarning(true);
        const minutes = Math.floor(remaining / 60000);
        const seconds = Math.floor((remaining % 60000) / 1000);
        setTimeRemaining(`${minutes}:${seconds.toString().padStart(2, '0')}`);
      } else {
        setShowWarning(false);
      }
    };

    // Check immediately
    checkSession();

    // Check every second
    const interval = setInterval(checkSession, 1000);

    return () => clearInterval(interval);
  }, [sessionExpiresAt, logout]);

  const handleExtendSession = async () => {
    try {
      await refreshAccessToken();
      setShowWarning(false);
    } catch (error) {
      console.error('Failed to extend session:', error);
    }
  };

  if (!showWarning || !sessionExpiresAt) {
    return null;
  }

  return (
    <div role="alert" className="fixed inset-x-0 top-0 z-50 border-b border-warning/40 bg-warning-soft p-4">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4">
        <div className="flex items-center gap-2">
          <TriangleAlert aria-hidden className="h-5 w-5 shrink-0 text-warning" />
          <span className="text-sm font-medium text-warning">
            {t('session.expiring', { time: timeRemaining })}
          </span>
        </div>
        <button
          type="button"
          onClick={handleExtendSession}
          className="ui-focus-ring shrink-0 rounded-md border border-warning/50 bg-surface px-4 py-2 text-sm font-medium text-warning transition-colors duration-fast hover:bg-surface-muted"
        >
          {t('session.extend')}
        </button>
      </div>
    </div>
  );
}
