import { forwardRef } from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import type { LucideIcon } from 'lucide-react';
import { cn } from './cn';
import { Spinner } from './Spinner';

const buttonVariants = cva(
  'ui-focus-ring inline-flex items-center justify-center gap-2 rounded-md font-semibold transition-colors duration-fast disabled:cursor-not-allowed disabled:opacity-60',
  {
    variants: {
      variant: {
        primary: 'bg-brand text-white hover:bg-brand-strong',
        secondary: 'border border-line bg-surface text-ink hover:bg-surface-muted',
        ghost: 'text-soft hover:bg-surface-muted hover:text-ink',
        danger: 'bg-danger text-white hover:bg-danger/90',
        subtle: 'bg-brand-soft text-brand hover:bg-brand-soft/70',
      },
      size: {
        sm: 'h-8 px-3 text-sm',
        md: 'h-10 px-4 text-sm',
        lg: 'h-11 px-5 text-base',
      },
    },
    defaultVariants: {
      variant: 'primary',
      size: 'md',
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  /** Shows a spinner, sets aria-busy, and disables the button. */
  loading?: boolean;
  /** Lucide icon rendered before the label. */
  icon?: LucideIcon;
  /** Lucide icon rendered after the label. */
  iconRight?: LucideIcon;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  {
    className,
    variant,
    size,
    loading = false,
    icon: Icon,
    iconRight: IconRight,
    type = 'button',
    disabled,
    children,
    ...props
  },
  ref
) {
  const iconClass = cn('shrink-0', size === 'lg' ? 'h-5 w-5' : 'h-4 w-4');
  return (
    <button
      ref={ref}
      type={type}
      className={cn(buttonVariants({ variant, size }), className)}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...props}
    >
      {loading ? (
        <Spinner label={null} className={iconClass} />
      ) : Icon ? (
        <Icon className={iconClass} aria-hidden />
      ) : null}
      {children}
      {!loading && IconRight ? <IconRight className={iconClass} aria-hidden /> : null}
    </button>
  );
});
Button.displayName = 'Button';
