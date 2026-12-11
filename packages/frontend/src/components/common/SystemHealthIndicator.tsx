'use client';

import { useState, useEffect } from 'react';
import { ChevronDown, TriangleAlert } from 'lucide-react';
import { cn } from '@/components/ui';

interface HealthStatus {
  status: 'healthy' | 'degraded' | 'down' | 'idle';
  lastSuccessfulRequest: Date | null;
  averageResponseTime: number;
  consecutiveFailures: number;
}

// Persisted apiHealth older than this no longer describes the live API —
// show an idle dot instead of replaying a stale status.
const HEALTH_STALE_MS = 90_000;

export function SystemHealthIndicator() {
  const [health, setHealth] = useState<HealthStatus>({
    status: 'idle',
    lastSuccessfulRequest: new Date(),
    averageResponseTime: 0,
    consecutiveFailures: 0,
  });
  const [isExpanded, setIsExpanded] = useState(false);
  // Updated on each health poll so relative-time rendering stays pure
  // (no Date.now() during render).
  const [lastCheckedAt, setLastCheckedAt] = useState(() => Date.now());

  useEffect(() => {
    // Monitor API health from localStorage (updated by API interceptor)
    const checkHealth = () => {
      setLastCheckedAt(Date.now());
      const healthData = localStorage.getItem('apiHealth');
      if (healthData) {
        try {
          const parsed = JSON.parse(healthData);
          const stale = !parsed.updatedAt || Date.now() - parsed.updatedAt > HEALTH_STALE_MS;
          setHealth(
            stale
              ? {
                  status: 'idle',
                  lastSuccessfulRequest: null,
                  averageResponseTime: 0,
                  consecutiveFailures: 0,
                }
              : {
                  status: parsed.status || 'healthy',
                  lastSuccessfulRequest: parsed.lastSuccessfulRequest ? new Date(parsed.lastSuccessfulRequest) : null,
                  averageResponseTime: parsed.averageResponseTime || 0,
                  consecutiveFailures: parsed.consecutiveFailures || 0,
                },
          );
        } catch (e) {
          console.error('Failed to parse health data', e);
        }
      }
    };

    checkHealth();
    const interval = setInterval(checkHealth, 5000); // Check every 5 seconds

    return () => clearInterval(interval);
  }, []);

  const getStatusColor = () => {
    switch (health.status) {
      case 'healthy':
        return 'bg-success';
      case 'degraded':
        return 'bg-warning';
      case 'down':
        return 'bg-danger';
      default:
        return 'bg-faint';
    }
  };

  const getStatusText = () => {
    switch (health.status) {
      case 'healthy':
        return 'All Systems Operational';
      case 'degraded':
        return 'Performance Degraded';
      case 'down':
        return 'System Unavailable';
      default:
        return 'Idle';
    }
  };

  const formatResponseTime = (ms: number) => {
    if (ms < 1000) return `${Math.round(ms)}ms`;
    return `${(ms / 1000).toFixed(2)}s`;
  };

  const formatLastRequest = (date: Date | null) => {
    if (!date) return 'Never';
    const seconds = Math.floor((lastCheckedAt - date.getTime()) / 1000);
    if (seconds < 60) return `${seconds}s ago`;
    const minutes = Math.floor(seconds / 60);
    if (minutes < 60) return `${minutes}m ago`;
    const hours = Math.floor(minutes / 60);
    return `${hours}h ago`;
  };

  return (
    <div className="fixed bottom-4 right-4 z-50">
      <div className="ui-surface overflow-hidden">
        {/* Compact View */}
        <button
          onClick={() => setIsExpanded(!isExpanded)}
          aria-expanded={isExpanded}
          aria-controls="system-health-details"
          className="ui-focus-ring flex w-full items-center gap-2 px-4 py-2 transition-colors duration-fast hover:bg-surface-muted"
        >
          <div className={cn('h-2 w-2 rounded-full', getStatusColor())} />
          <span role="status" aria-live="polite" className="text-xs font-medium text-soft">{getStatusText()}</span>
          <ChevronDown
            aria-hidden
            className={cn('h-4 w-4 text-faint transition-transform duration-fast', isExpanded && 'rotate-180')}
          />
        </button>

        {/* Expanded View */}
        {isExpanded && (
          <div id="system-health-details" className="space-y-3 border-t border-line p-4">
            <div>
              <div className="mb-1 text-2xs font-semibold uppercase tracking-wide text-faint">Status</div>
              <div className="flex items-center gap-2">
                <div className={cn('h-3 w-3 rounded-full', getStatusColor())} />
                <span className="text-sm text-ink">{getStatusText()}</span>
              </div>
            </div>

            <div>
              <div className="mb-1 text-2xs font-semibold uppercase tracking-wide text-faint">Response Time</div>
              <div className="tnum text-sm text-ink">
                {formatResponseTime(health.averageResponseTime)}
                {health.averageResponseTime > 5000 && (
                  <span className="ml-2 inline-flex items-center gap-1 text-xs text-warning">
                    <TriangleAlert aria-hidden className="h-3 w-3" /> Slow
                  </span>
                )}
              </div>
            </div>

            <div>
              <div className="mb-1 text-2xs font-semibold uppercase tracking-wide text-faint">Last Request</div>
              <div className="tnum text-sm text-ink">
                {formatLastRequest(health.lastSuccessfulRequest)}
              </div>
            </div>

            {health.consecutiveFailures > 0 && (
              <div role="alert" className="flex items-center gap-1.5 rounded-md border border-danger/40 bg-danger-soft p-2">
                <TriangleAlert aria-hidden className="h-3.5 w-3.5 text-danger" />
                <div className="tnum text-xs font-semibold text-danger">
                  {health.consecutiveFailures} consecutive failures
                </div>
              </div>
            )}

            <div className="border-t border-line pt-2">
              <div className="text-xs text-faint">
                Version: 1.0.0 • Deployed: {new Date().toLocaleDateString()}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
