'use client';

import React from 'react';
import { Button } from '@/components/ui';

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger';
type Size = 'sm' | 'md' | 'lg';

interface AnimatedButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
}

/**
 * @deprecated Prefer `Button` from `@/components/ui`. Kept for legacy call
 * sites; delegates to the shared Button so every consumer gets the flat
 * token styling (no gradients, no lift, no scale-hover).
 */
export function AnimatedButton({ variant = 'primary', size = 'md', ...props }: AnimatedButtonProps) {
  return <Button variant={variant} size={size} {...props} />;
}
