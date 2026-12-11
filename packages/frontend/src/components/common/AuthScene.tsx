'use client';

import clsx from 'clsx';
import { ShieldPlus } from 'lucide-react';
import React from 'react';

interface AuthSceneProps {
  title: string;
  subtitle: string;
  icon?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}

export function AuthScene({ title, subtitle, icon, children, className }: AuthSceneProps) {
  return (
    <div className={clsx('grid min-h-screen bg-bg lg:grid-cols-2', className)}>
      <main className="flex min-h-screen items-center justify-center px-4 py-10 sm:px-8 lg:min-h-0 lg:py-16">
        <div className="w-full max-w-md">
          {/* Compact product mark — the brand panel below is hidden on small screens. */}
          <div className="mb-8 flex items-center gap-3 lg:hidden">
            <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-brand-soft text-brand">
              <ShieldPlus aria-hidden className="h-5 w-5" />
            </span>
            <div>
              <p className="font-display text-base font-bold leading-tight text-ink">AarogyamAI</p>
              <p className="mt-0.5 text-xs text-soft">AI-assisted intake. Physician-approved decisions.</p>
            </div>
          </div>

          <div className="ui-surface w-full p-6 sm:p-8">
            {icon ? (
              <div className="mb-5 flex h-11 w-11 items-center justify-center rounded-lg bg-brand-soft text-brand">
                {icon}
              </div>
            ) : null}
            <h1 className="ui-heading text-2xl font-bold">{title}</h1>
            <p className="ui-subtle mt-2 text-sm leading-relaxed">{subtitle}</p>
            <div className="mt-6">{children}</div>
          </div>
        </div>
      </main>

      <aside
        className="hidden border-l border-line bg-surface-muted bg-cover bg-center lg:flex lg:items-center lg:justify-center"
        style={{ backgroundImage: "url('/images/auth-panel.svg')" }}
      >
        <div className="flex max-w-sm flex-col items-center rounded-xl bg-surface/80 px-12 py-10 text-center shadow-sm backdrop-blur-sm">
          <span className="flex h-14 w-14 items-center justify-center rounded-xl bg-brand-soft text-brand">
            <ShieldPlus aria-hidden className="h-7 w-7" />
          </span>
          <p className="ui-heading mt-6 text-2xl font-bold">AarogyamAI</p>
          <p className="ui-subtle mt-2 text-sm leading-relaxed">
            AI-assisted intake. Physician-approved decisions.
          </p>
        </div>
      </aside>
    </div>
  );
}
