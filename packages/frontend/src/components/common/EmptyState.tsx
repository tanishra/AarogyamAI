'use client';

import React from 'react';

interface EmptyStateProps {
  title: string;
  description?: string;
  icon?: React.ReactNode;
  action?: React.ReactNode;
}

export function EmptyState({ title, description, icon, action }: EmptyStateProps) {
  return (
    <div className="ui-surface animate-fade-in p-8 text-center">
      {icon ? <div className="mx-auto mb-4 inline-flex rounded-xl bg-surface-muted p-3 text-faint">{icon}</div> : null}
      <h3 className="ui-heading text-lg">{title}</h3>
      {description ? <p className="ui-subtle mx-auto mt-2 max-w-md text-sm">{description}</p> : null}
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}
