'use client';

import clsx from 'clsx';
import React from 'react';

interface PageHeaderProps {
  title: string;
  subtitle?: string;
  badge?: string;
  actions?: React.ReactNode;
  className?: string;
}

export function PageHeader({ title, subtitle, badge, actions, className }: PageHeaderProps) {
  return (
    <header
      className={clsx(
        'ui-surface mb-6 flex flex-col gap-4 px-6 py-5 sm:flex-row sm:items-center sm:justify-between',
        className
      )}
    >
      <div>
        <div className="flex items-center gap-3">
          <h1 className="ui-heading text-[clamp(1.35rem,2vw,1.75rem)] font-semibold tracking-[-0.02em]">{title}</h1>
          {badge ? (
            <span className="ui-chip border-transparent bg-brand-soft text-brand-strong">
              {badge}
            </span>
          ) : null}
        </div>
        {subtitle ? <p className="ui-subtle mt-1.5 max-w-3xl text-sm leading-relaxed">{subtitle}</p> : null}
      </div>
      {actions ? <div className="flex items-center gap-2">{actions}</div> : null}
    </header>
  );
}
