'use client';

import React, { createContext, useContext, useState, useCallback, useEffect } from 'react';
import { CircleAlert, CircleCheck, Info, TriangleAlert, X, type LucideIcon } from 'lucide-react';
import { cn } from '@/components/ui';

export type ToastType = 'success' | 'error' | 'info' | 'warning';

export interface Toast {
  id: string;
  type: ToastType;
  message: string;
  duration?: number;
}

interface ToastContextValue {
  toasts: Toast[];
  showToast: (type: ToastType, message: string, duration?: number) => void;
  removeToast: (id: string) => void;
}

const ToastContext = createContext<ToastContextValue | undefined>(undefined);
const TOAST_EVENT = 'app:show-toast';

type ToastEventPayload = {
  type: ToastType;
  message: string;
  duration?: number;
};

// Backward-compatible helper used across older components.
export function showToast(message: string, type: ToastType = 'info', duration = 5000) {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(
    new CustomEvent<ToastEventPayload>(TOAST_EVENT, {
      detail: { type, message, duration },
    })
  );
}

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);

  const removeToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((toast) => toast.id !== id));
  }, []);

  const showToast = useCallback(
    (type: ToastType, message: string, duration: number = 5000) => {
      const id = `toast-${Date.now()}-${Math.random()}`;
      const toast: Toast = { id, type, message, duration };

      setToasts((prev) => [...prev, toast]);

      if (duration > 0) {
        setTimeout(() => {
          removeToast(id);
        }, duration);
      }
    },
    [removeToast]
  );

  useEffect(() => {
    const handleShowToast = (event: Event) => {
      const custom = event as CustomEvent<ToastEventPayload>;
      const payload = custom.detail;
      if (!payload?.message || !payload?.type) return;
      showToast(payload.type, payload.message, payload.duration);
    };

    window.addEventListener(TOAST_EVENT, handleShowToast);
    return () => window.removeEventListener(TOAST_EVENT, handleShowToast);
  }, [showToast]);

  return (
    <ToastContext.Provider value={{ toasts, showToast, removeToast }}>
      {children}
      <ToastContainer toasts={toasts} onRemove={removeToast} />
    </ToastContext.Provider>
  );
}

export function useToast() {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error('useToast must be used within ToastProvider');
  }
  return context;
}

function ToastContainer({ toasts, onRemove }: { toasts: Toast[]; onRemove: (id: string) => void }) {
  if (toasts.length === 0) return null;

  return (
    <div className="fixed top-4 right-4 z-50 space-y-2 max-w-md">
      {toasts.map((toast) => (
        <ToastItem key={toast.id} toast={toast} onRemove={onRemove} />
      ))}
    </div>
  );
}

const TOAST_STYLES: Record<ToastType, { icon: LucideIcon; iconClass: string; accentClass: string }> = {
  success: { icon: CircleCheck, iconClass: 'text-success', accentClass: 'border-success/40' },
  error: { icon: CircleAlert, iconClass: 'text-danger', accentClass: 'border-danger/40' },
  info: { icon: Info, iconClass: 'text-brand', accentClass: 'border-brand/40' },
  warning: { icon: TriangleAlert, iconClass: 'text-warning', accentClass: 'border-warning/50' },
};

function ToastItem({ toast, onRemove }: { toast: Toast; onRemove: (id: string) => void }) {
  const { icon: Icon, iconClass, accentClass } = TOAST_STYLES[toast.type];

  return (
    <div
      className={cn(
        'ui-surface animate-slide-in flex min-w-[300px] items-center gap-3 px-4 py-3 shadow-lg',
        accentClass
      )}
      role="alert"
    >
      <Icon aria-hidden className={cn('h-5 w-5 shrink-0', iconClass)} />
      <span className="flex-1 text-sm text-ink">{toast.message}</span>
      <button
        type="button"
        onClick={() => onRemove(toast.id)}
        className="ui-focus-ring -m-1 shrink-0 rounded-sm p-1 text-faint transition-colors hover:text-soft"
        aria-label="Close"
      >
        <X aria-hidden className="h-4 w-4" />
      </button>
    </div>
  );
}
