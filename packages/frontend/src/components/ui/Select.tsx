'use client';

import { forwardRef, useId } from 'react';
import { ChevronDown, CircleAlert } from 'lucide-react';
import { cn } from './cn';

export interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  /** Visible label wired to the select via htmlFor. */
  label?: string;
  /** Helper text rendered below the select (hidden when error is set). */
  hint?: string;
  /** Error message rendered below the select; sets aria-invalid. */
  error?: string;
}

export const Select = forwardRef<HTMLSelectElement, SelectProps>(function Select(
  { className, label, hint, error, id, 'aria-describedby': ariaDescribedBy, children, ...props },
  ref
) {
  const generatedId = useId();
  const selectId = id ?? generatedId;
  const messageId = error ? `${selectId}-error` : hint ? `${selectId}-hint` : undefined;
  const describedBy = [ariaDescribedBy, messageId].filter(Boolean).join(' ') || undefined;

  return (
    <div className="w-full">
      {label ? (
        <label htmlFor={selectId} className="mb-1.5 block text-sm font-medium text-ink">
          {label}
        </label>
      ) : null}
      <div className="relative">
        <select
          ref={ref}
          id={selectId}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          className={cn(
            'ui-focus-ring h-10 w-full appearance-none rounded-md border bg-surface pl-3 text-sm text-ink transition-colors duration-fast disabled:cursor-not-allowed disabled:bg-surface-muted',
            error ? 'border-danger pr-14' : 'border-line pr-9',
            className
          )}
          {...props}
        >
          {children}
        </select>
        {error ? (
          <CircleAlert
            aria-hidden
            className="pointer-events-none absolute right-8 top-1/2 h-4 w-4 -translate-y-1/2 text-danger"
          />
        ) : null}
        <ChevronDown
          aria-hidden
          className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-faint"
        />
      </div>
      {error ? (
        <p id={`${selectId}-error`} className="mt-1.5 text-sm text-danger">
          {error}
        </p>
      ) : hint ? (
        <p id={`${selectId}-hint`} className="mt-1.5 text-sm text-soft">
          {hint}
        </p>
      ) : null}
    </div>
  );
});
Select.displayName = 'Select';
