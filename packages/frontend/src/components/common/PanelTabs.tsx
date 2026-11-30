'use client';

import { useRef } from 'react';
import clsx from 'clsx';

export interface PanelTab<T extends string> {
  id: T;
  label: string;
  count?: number;
}

interface PanelTabsProps<T extends string> {
  tabs: PanelTab<T>[];
  value: T;
  onChange: (tab: T) => void;
  idPrefix?: string;
}

export function panelTabId(tabId: string, idPrefix = '') {
  return `tab-${idPrefix}${tabId}`;
}

export function panelId(tabId: string, idPrefix = '') {
  return `panel-${idPrefix}${tabId}`;
}

export function PanelTabs<T extends string>({ tabs, value, onChange, idPrefix = '' }: PanelTabsProps<T>) {
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const focusAndSelect = (index: number) => {
    const tab = tabs[index];
    if (!tab) return;
    onChange(tab.id);
    tabRefs.current[index]?.focus();
  };

  const onKeyDown = (event: React.KeyboardEvent, index: number) => {
    let nextIndex: number | null = null;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % tabs.length;
    else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + tabs.length) % tabs.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = tabs.length - 1;
    if (nextIndex !== null) {
      event.preventDefault();
      focusAndSelect(nextIndex);
    }
  };

  return (
    <div className="ui-surface mb-6 p-2.5">
      <div className="flex flex-wrap gap-2.5" role="tablist" aria-orientation="horizontal">
        {tabs.map((tab, index) => {
          const active = tab.id === value;
          return (
            <button
              key={tab.id}
              ref={(el) => {
                tabRefs.current[index] = el;
              }}
              role="tab"
              id={panelTabId(tab.id, idPrefix)}
              aria-selected={active}
              aria-controls={active ? panelId(tab.id, idPrefix) : undefined}
              tabIndex={active ? 0 : -1}
              onClick={() => onChange(tab.id)}
              onKeyDown={(event) => onKeyDown(event, index)}
              className={clsx(
                'ui-focus-ring inline-flex items-center gap-2 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition-all duration-300',
                active
                  ? 'bg-gradient-to-r from-blue-600 to-cyan-500 text-white shadow-md shadow-blue-500/20'
                  : 'bg-white/85 text-slate-600 hover:-translate-y-0.5 hover:bg-slate-50 hover:text-slate-900'
              )}
            >
              <span>{tab.label}</span>
              {typeof tab.count === 'number' ? (
                <span
                  className={clsx(
                    'rounded-full px-2 py-0.5 text-xs',
                    active ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-600'
                  )}
                >
                  {tab.count}
                </span>
              ) : null}
            </button>
          );
        })}
      </div>
    </div>
  );
}
