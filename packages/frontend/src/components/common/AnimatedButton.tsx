'use client';

import clsx from 'clsx';
import React from 'react';

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger';
type Size = 'sm' | 'md' | 'lg';

interface AnimatedButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
}

/**
 * @deprecated Prefer `Button` from `@/components/ui`. Kept for legacy call
 * sites; now renders the same quiet token styling (no gradients, no lift).
 */
export function AnimatedButton({
  className,
  variant = 'primary',
  size = 'md',
  children,
  ...props
}: AnimatedButtonProps) {
  return (
    <button
      className={clsx(
        'ui-focus-ring inline-flex items-center justify-center gap-2 rounded-md font-semibold transition-colors duration-fast',
        'disabled:cursor-not-allowed disabled:opacity-60',
        {
          'bg-brand text-white hover:bg-brand-strong': variant === 'primary',
          'border border-line bg-surface text-ink hover:bg-surface-muted': variant === 'secondary',
          'text-soft hover:bg-surface-muted hover:text-ink': variant === 'ghost',
          'bg-danger text-white hover:bg-danger/90': variant === 'danger',
          'h-8 px-3 text-sm': size === 'sm',
          'h-10 px-4 text-sm': size === 'md',
          'h-11 px-5 text-base': size === 'lg',
        },
        className
      )}
      {...props}
    >
      {children}
    </button>
  );
}
