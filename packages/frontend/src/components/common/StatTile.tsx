'use client';

import clsx from 'clsx';
import React from 'react';

interface StatTileProps {
  label: string;
  value: string | number;
  trend?: string;
  icon?: React.ReactNode;
  tone?: 'default' | 'success' | 'warning' | 'danger';
}

export function StatTile({ label, value, trend, icon, tone = 'default' }: StatTileProps) {
  return (
    <div className="ui-surface ui-surface-hover animate-fade-in p-5">
      <div className="mb-3 flex items-start justify-between gap-3">
        <p className="text-2xs font-semibold uppercase tracking-[0.08em] text-faint">{label}</p>
        {icon ? (
          <span className="flex h-8 w-8 items-center justify-center rounded-md bg-surface-muted text-soft">
            {icon}
          </span>
        ) : null}
      </div>
      <p className="tnum text-[1.75rem] font-semibold leading-none tracking-[-0.02em] text-ink">{value}</p>
      {trend ? (
        <p
          className={clsx('mt-2 text-xs leading-snug', {
            'text-faint': tone === 'default',
            'text-success': tone === 'success',
            'text-warning': tone === 'warning',
            'text-danger': tone === 'danger',
          })}
        >
          {trend}
        </p>
      ) : null}
    </div>
  );
}
