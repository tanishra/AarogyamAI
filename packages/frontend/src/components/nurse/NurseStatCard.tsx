'use client';

import clsx from 'clsx';
import type { LucideIcon } from 'lucide-react';

interface NurseStatCardProps {
  label: string;
  value: string | number;
  hint?: string;
  icon?: LucideIcon;
  tone?: 'default' | 'success' | 'warning' | 'danger';
}

/**
 * Quiet metric card for nurse work surfaces — flat ui-surface, token colors,
 * tabular figures. Mirrors the patient StatCard pattern for consistency;
 * kept nurse-local so the shared common StatTile API stays untouched.
 */
export function NurseStatCard({ label, value, hint, icon: Icon, tone = 'default' }: NurseStatCardProps) {
  return (
    <div className="ui-surface p-4">
      <div className="flex items-center justify-between gap-2">
        <p className="text-2xs font-semibold uppercase tracking-[0.12em] text-faint">{label}</p>
        {Icon ? <Icon className="h-4 w-4 shrink-0 text-faint" aria-hidden /> : null}
      </div>
      <p className="tnum mt-2 truncate text-2xl font-semibold leading-none text-ink">{value}</p>
      {hint ? (
        <p
          className={clsx('mt-1.5 truncate text-xs leading-snug', {
            'text-faint': tone === 'default',
            'text-success': tone === 'success',
            'text-warning': tone === 'warning',
            'text-danger': tone === 'danger',
          })}
        >
          {hint}
        </p>
      ) : null}
    </div>
  );
}
