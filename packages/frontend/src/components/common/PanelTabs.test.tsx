import { useState } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { PanelTabs, panelId, panelTabId, type PanelTab } from './PanelTabs';

type TestTab = 'first' | 'second' | 'third';

const TABS: PanelTab<TestTab>[] = [
  { id: 'first', label: 'First' },
  { id: 'second', label: 'Second' },
  { id: 'third', label: 'Third' },
];

function TabsHarness({ idPrefix }: { idPrefix?: string }) {
  const [activeTab, setActiveTab] = useState<TestTab>('first');

  return (
    <>
      <PanelTabs tabs={TABS} value={activeTab} onChange={setActiveTab} idPrefix={idPrefix} />
      <div
        role="tabpanel"
        id={panelId(activeTab, idPrefix)}
        aria-labelledby={panelTabId(activeTab, idPrefix)}
      >
        {activeTab} panel content
      </div>
    </>
  );
}

function getTab(name: string) {
  return screen.getByRole('tab', { name });
}

function requiredAttribute(element: HTMLElement, attribute: string): string {
  const value = element.getAttribute(attribute);
  if (value === null) {
    throw new Error(`Missing required attribute: ${attribute}`);
  }
  return value;
}

describe('PanelTabs', () => {
  it('renders a tablist with active and inactive tab semantics', () => {
    render(<TabsHarness />);

    expect(screen.getByRole('tablist')).toBeInTheDocument();
    expect(screen.getAllByRole('tab')).toHaveLength(3);

    const first = getTab('First');
    const second = getTab('Second');
    const third = getTab('Third');

    expect(first).toHaveAttribute('aria-selected', 'true');
    expect(first.tabIndex).toBe(0);
    expect(second).toHaveAttribute('aria-selected', 'false');
    expect(second.tabIndex).toBe(-1);
    expect(third).toHaveAttribute('aria-selected', 'false');
    expect(third.tabIndex).toBe(-1);
  });

  it('changes selection and roving tabindex on click', () => {
    render(<TabsHarness />);

    fireEvent.click(getTab('Second'));

    expect(getTab('First')).toHaveAttribute('aria-selected', 'false');
    expect(getTab('First').tabIndex).toBe(-1);
    expect(getTab('Second')).toHaveAttribute('aria-selected', 'true');
    expect(getTab('Second').tabIndex).toBe(0);
    expect(screen.getByRole('tabpanel')).toHaveTextContent('second panel content');
  });

  it('moves selection and focus with ArrowRight, ArrowLeft, Home, and End', () => {
    render(<TabsHarness />);

    getTab('First').focus();
    fireEvent.keyDown(getTab('First'), { key: 'ArrowRight' });
    expect(getTab('Second')).toHaveAttribute('aria-selected', 'true');
    expect(getTab('Second')).toHaveFocus();

    fireEvent.keyDown(getTab('Second'), { key: 'ArrowLeft' });
    expect(getTab('First')).toHaveAttribute('aria-selected', 'true');
    expect(getTab('First')).toHaveFocus();

    fireEvent.keyDown(getTab('First'), { key: 'End' });
    expect(getTab('Third')).toHaveAttribute('aria-selected', 'true');
    expect(getTab('Third')).toHaveFocus();

    fireEvent.keyDown(getTab('Third'), { key: 'Home' });
    expect(getTab('First')).toHaveAttribute('aria-selected', 'true');
    expect(getTab('First')).toHaveFocus();
  });

  it('resolves aria-controls and aria-labelledby cross-references with prefixed ids', () => {
    render(<TabsHarness idPrefix="outer-" />);

    const activeTab = getTab('First');
    const panel = screen.getByRole('tabpanel');

    expect(activeTab).toHaveAttribute('id', panelTabId('first', 'outer-'));
    expect(panel).toHaveAttribute('id', panelId('first', 'outer-'));
    expect(activeTab).toHaveAttribute('aria-controls', panel.id);
    expect(panel).toHaveAttribute('aria-labelledby', activeTab.id);

    const controlledPanelId = requiredAttribute(activeTab, 'aria-controls');
    const labellingTabId = requiredAttribute(panel, 'aria-labelledby');
    expect(document.getElementById(controlledPanelId)).toBe(panel);
    expect(document.getElementById(labellingTabId)).toBe(activeTab);
  });

  it('updates the active panel cross-reference after tab selection', () => {
    render(<TabsHarness idPrefix="inner-" />);

    fireEvent.click(getTab('Third'));

    const activeTab = getTab('Third');
    const panel = screen.getByRole('tabpanel');
    expect(panel).toHaveAttribute('id', panelId('third', 'inner-'));
    expect(panel).toHaveAttribute('aria-labelledby', panelTabId('third', 'inner-'));
    expect(activeTab).toHaveAttribute('aria-controls', panel.id);
    expect(document.getElementById(requiredAttribute(activeTab, 'aria-controls'))).toBe(panel);
  });

  it('keeps tab and panel ids unique across simultaneous prefixed instances', () => {
    render(
      <>
        <TabsHarness idPrefix="outer-" />
        <TabsHarness idPrefix="inner-" />
      </>,
    );

    const outerTab = document.getElementById(panelTabId('first', 'outer-'));
    const innerTab = document.getElementById(panelTabId('first', 'inner-'));
    const outerPanel = document.getElementById(panelId('first', 'outer-'));
    const innerPanel = document.getElementById(panelId('first', 'inner-'));

    expect(outerTab).not.toBeNull();
    expect(innerTab).not.toBeNull();
    expect(outerPanel).not.toBeNull();
    expect(innerPanel).not.toBeNull();
    expect(outerTab).not.toBe(innerTab);
    expect(outerPanel).not.toBe(innerPanel);
    expect(outerTab).toHaveAttribute('aria-controls', panelId('first', 'outer-'));
    expect(innerTab).toHaveAttribute('aria-controls', panelId('first', 'inner-'));
  });
});
