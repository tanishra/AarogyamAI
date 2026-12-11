'use client';

import { forwardRef, useId } from 'react';
import { CircleAlert } from 'lucide-react';
import { cn } from './cn';

export interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  /** Visible label wired to the textarea via htmlFor. */
  label?: string;
  /** Helper text rendered below the textarea (hidden when error is set). */
  hint?: string;
  /** Error message rendered below the textarea; sets aria-invalid. */
  error?: string;
}

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(function Textarea(
  { className, label, hint, error, id, 'aria-describedby': ariaDescribedBy, rows = 3, ...props },
  ref
) {
  const generatedId = useId();
  const textareaId = id ?? generatedId;
  const messageId = error ? `${textareaId}-error` : hint ? `${textareaId}-hint` : undefined;
  const describedBy = [ariaDescribedBy, messageId].filter(Boolean).join(' ') || undefined;

  return (
    <div className="w-full">
      {label ? (
        <label htmlFor={textareaId} className="mb-1.5 block text-sm font-medium text-ink">
          {label}
        </label>
      ) : null}
      <div className="relative">
        <textarea
          ref={ref}
          id={textareaId}
          rows={rows}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          className={cn(
            'ui-focus-ring min-h-20 w-full rounded-md border bg-surface px-3 py-2 text-sm text-ink transition-colors duration-fast placeholder:text-faint disabled:cursor-not-allowed disabled:bg-surface-muted',
            error ? 'border-danger pr-9' : 'border-line',
            className
          )}
          {...props}
        />
        {error ? (
          <CircleAlert
            aria-hidden
            className="pointer-events-none absolute right-3 top-3 h-4 w-4 text-danger"
          />
        ) : null}
      </div>
      {error ? (
        <p id={`${textareaId}-error`} className="mt-1.5 text-sm text-danger">
          {error}
        </p>
      ) : hint ? (
        <p id={`${textareaId}-hint`} className="mt-1.5 text-sm text-soft">
          {hint}
        </p>
      ) : null}
    </div>
  );
});
Textarea.displayName = 'Textarea';
