'use client';

import React, { createContext, useContext, useState, useCallback, useEffect } from 'react';
import { WifiOff } from 'lucide-react';
import { isNetworkError } from '@/lib/errors';

interface ConnectivityContextValue {
  isOnline: boolean;
  consecutiveFailures: number;
  recordFailure: (error: unknown) => void;
  recordSuccess: () => void;
  retry: () => void;
}

const ConnectivityContext = createContext<ConnectivityContextValue | undefined>(undefined);

const MAX_CONSECUTIVE_FAILURES = 3;

export function ConnectivityProvider({ children }: { children: React.ReactNode }) {
  const [isOnline, setIsOnline] = useState(true);
  const [consecutiveFailures, setConsecutiveFailures] = useState(0);
  const [showAlert, setShowAlert] = useState(false);

  // Monitor browser online/offline events
  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      setConsecutiveFailures(0);
      setShowAlert(false);
    };

    const handleOffline = () => {
      setIsOnline(false);
      setShowAlert(true);
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  const recordFailure = useCallback((error: unknown) => {
    if (isNetworkError(error)) {
      setConsecutiveFailures((prev) => {
        const newCount = prev + 1;
        if (newCount >= MAX_CONSECUTIVE_FAILURES) {
          setShowAlert(true);
        }
        return newCount;
      });
    }
  }, []);

  const recordSuccess = useCallback(() => {
    setConsecutiveFailures(0);
    setShowAlert(false);
  }, []);

  const retry = useCallback(() => {
    setConsecutiveFailures(0);
    setShowAlert(false);
  }, []);

  const value: ConnectivityContextValue = {
    isOnline,
    consecutiveFailures,
    recordFailure,
    recordSuccess,
    retry,
  };

  return (
    <ConnectivityContext.Provider value={value}>
      {children}
      {showAlert && <ConnectivityAlertBanner onRetry={retry} isOnline={isOnline} />}
    </ConnectivityContext.Provider>
  );
}

export function useConnectivity() {
  const context = useContext(ConnectivityContext);
  if (!context) {
    throw new Error('useConnectivity must be used within ConnectivityProvider');
  }
  return context;
}

interface ConnectivityAlertBannerProps {
  onRetry: () => void;
  isOnline: boolean;
}

function ConnectivityAlertBanner({ onRetry, isOnline }: ConnectivityAlertBannerProps) {
  return (
    <div
      role="alert"
      className="fixed inset-x-0 top-0 z-50 border-b border-danger/40 bg-danger-soft px-4 py-3 shadow-sm"
    >
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <WifiOff aria-hidden className="h-6 w-6 shrink-0 text-danger" />
          <div>
            <p className="font-semibold text-danger">
              {isOnline ? 'Connection Issues' : 'No Internet Connection'}
            </p>
            <p className="text-sm text-danger">
              {isOnline
                ? 'Unable to reach the server. Please check your connection.'
                : 'You are currently offline. Please check your internet connection.'}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onRetry}
          className="ui-focus-ring shrink-0 rounded-md border border-danger/40 bg-surface px-4 py-2 text-sm font-medium text-danger transition-colors duration-fast hover:bg-surface-muted"
        >
          Retry
        </button>
      </div>
    </div>
  );
}
