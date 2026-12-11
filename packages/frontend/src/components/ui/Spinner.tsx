import { cn } from './cn';

export interface SpinnerProps extends React.SVGAttributes<SVGSVGElement> {
  /**
   * Accessible label announced via role="status". Pass `null` when the
   * spinner is purely decorative (e.g. inside a button with aria-busy).
   */
  label?: string | null;
}

export function Spinner({ className, label = 'Loading', ...props }: SpinnerProps) {
  const decorative = label === null;
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      role={decorative ? undefined : 'status'}
      aria-label={decorative ? undefined : label}
      aria-hidden={decorative ? true : undefined}
      className={cn('animate-spin', className)}
      {...props}
    >
      <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" className="opacity-25" />
      <path
        d="M22 12a10 10 0 0 0-10-10"
        stroke="currentColor"
        strokeWidth="4"
        strokeLinecap="round"
      />
    </svg>
  );
}
