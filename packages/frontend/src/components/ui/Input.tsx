'use client';

import { forwardRef, useId } from 'react';
import { CircleAlert } from 'lucide-react';
import { cn } from './cn';

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  /** Visible label wired to the input via htmlFor. */
  label?: string;
  /** Helper text rendered below the input (hidden when error is set). */
  hint?: string;
  /** Error message rendered below the input; sets aria-invalid. */
  error?: string;
  /** Adornment rendered inside the field's right edge (e.g. a password visibility toggle). */
  trailing?: React.ReactNode;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  { className, label, hint, error, trailing, id, 'aria-describedby': ariaDescribedBy, ...props },
  ref
) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const messageId = error ? `${inputId}-error` : hint ? `${inputId}-hint` : undefined;
  const describedBy = [ariaDescribedBy, messageId].filter(Boolean).join(' ') || undefined;

  return (
    <div className="w-full">
      {label ? (
        <label htmlFor={inputId} className="mb-1.5 block text-sm font-medium text-ink">
          {label}
        </label>
      ) : null}
      <div className="relative">
        <input
          ref={ref}
          id={inputId}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          className={cn(
            'ui-focus-ring h-10 w-full rounded-md border bg-surface px-3 text-sm text-ink transition-colors duration-fast placeholder:text-faint disabled:cursor-not-allowed disabled:bg-surface-muted',
            error ? 'border-danger' : 'border-line',
            error && trailing ? 'pr-16' : error ? 'pr-9' : trailing ? 'pr-10' : null,
            className
          )}
          {...props}
        />
        {error ? (
          <CircleAlert
            aria-hidden
            className={cn(
              'pointer-events-none absolute top-1/2 h-4 w-4 -translate-y-1/2 text-danger',
              trailing ? 'right-10' : 'right-3'
            )}
          />
        ) : null}
        {trailing ? (
          <div className="absolute right-1.5 top-1/2 -translate-y-1/2">{trailing}</div>
        ) : null}
      </div>
      {error ? (
        <p id={`${inputId}-error`} className="mt-1.5 text-sm text-danger">
          {error}
        </p>
      ) : hint ? (
        <p id={`${inputId}-hint`} className="mt-1.5 text-sm text-soft">
          {hint}
        </p>
      ) : null}
    </div>
  );
});
Input.displayName = 'Input';
