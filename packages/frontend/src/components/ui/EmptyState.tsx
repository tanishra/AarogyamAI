import type { LucideIcon } from 'lucide-react';
import { cn } from './cn';
import { Button } from './Button';

export interface EmptyStateProps extends React.HTMLAttributes<HTMLDivElement> {
  /** Lucide icon displayed in a muted tile above the title. */
  icon?: LucideIcon;
  title: string;
  description?: string;
  /** Optional call-to-action rendered as a secondary Button. */
  action?: {
    label: string;
    onClick: () => void;
  };
}

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  className,
  ...props
}: EmptyStateProps) {
  return (
    <div
      className={cn('ui-surface flex flex-col items-center p-8 text-center', className)}
      {...props}
    >
      {Icon ? (
        <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-surface-muted text-faint">
          <Icon className="h-6 w-6" aria-hidden />
        </div>
      ) : null}
      <h3 className="ui-heading text-lg">{title}</h3>
      {description ? <p className="ui-subtle mt-2 max-w-md text-sm">{description}</p> : null}
      {action ? (
        <div className="mt-5">
          <Button variant="secondary" onClick={action.onClick}>
            {action.label}
          </Button>
        </div>
      ) : null}
    </div>
  );
}
