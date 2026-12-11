'use client';

import clsx from 'clsx';
import React from 'react';

interface AppShellProps {
  children: React.ReactNode;
  className?: string;
  tone?: 'default' | 'patient' | 'nurse' | 'doctor' | 'dpo';
}

const TONE_BACKGROUNDS: Record<NonNullable<AppShellProps['tone']>, string> = {
  default: 'bg-bg',
  patient: 'bg-bg',
  dpo: 'bg-bg',
  nurse: 'bg-accent-soft/45',
  doctor: 'bg-brand-soft/45',
};

export function AppShell({ children, className, tone = 'default' }: AppShellProps) {
  return (
    <div
      className={clsx(
        'min-h-screen px-4 py-7 sm:px-6 sm:py-8 lg:px-8 lg:py-9',
        TONE_BACKGROUNDS[tone],
        className
      )}
    >
      <div className="mx-auto w-full max-w-7xl animate-fade-up">{children}</div>
    </div>
  );
}
