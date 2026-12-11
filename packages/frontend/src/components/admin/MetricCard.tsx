'use client';

import { ArrowDown, ArrowRight, ArrowUp, TriangleAlert } from 'lucide-react';
import { useI18n } from '@/lib/i18n';

interface MetricCardProps {
  title: string;
  value: string | number;
  subtitle?: string;
  trend?: 'up' | 'down' | 'neutral';
  trendValue?: string;
  warning?: boolean;
  icon?: React.ReactNode;
}

export default function MetricCard({
  title,
  value,
  subtitle,
  trend,
  trendValue,
  warning,
  icon,
}: MetricCardProps) {
  const { t } = useI18n();
  const trendColors = {
    up: 'text-success',
    down: 'text-danger',
    neutral: 'text-soft',
  };

  const trendIcons = {
    up: ArrowUp,
    down: ArrowDown,
    neutral: ArrowRight,
  };

  const TrendIcon = trend ? trendIcons[trend] : null;

  return (
    <div className={`ui-surface p-5 ${warning ? 'border-warning/60' : ''}`}>
      <div className="flex items-start justify-between gap-3">
        <div className="flex-1">
          <p className="text-2xs font-semibold uppercase tracking-[0.08em] text-faint">{title}</p>
          <p className="tnum mt-2 text-3xl font-semibold text-ink">{value}</p>
          {subtitle && <p className="ui-subtle mt-1 text-sm">{subtitle}</p>}
          {trend && trendValue && TrendIcon && (
            <div className={`mt-2 flex items-center gap-1 text-sm ${trendColors[trend]}`}>
              <TrendIcon aria-hidden className="h-4 w-4" />
              <span className="tnum">{trendValue}</span>
            </div>
          )}
          {warning && (
            <div className="mt-2 flex items-center gap-1.5 text-sm text-warning">
              <TriangleAlert aria-hidden className="h-4 w-4" />
              <span>{t('admin.belowThreshold')}</span>
            </div>
          )}
        </div>
        {icon && <div className="flex h-9 w-9 items-center justify-center rounded-md bg-surface-muted text-faint">{icon}</div>}
      </div>
    </div>
  );
}
