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
      {TABS.map((tab) => (
        <div
          key={tab.id}
          role="tabpanel"
          id={panelId(tab.id, idPrefix)}
          aria-labelledby={panelTabId(tab.id, idPrefix)}
          hidden={activeTab !== tab.id}
        >
          {tab.id} panel content
        </div>
      ))}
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

  it('resolves every tab\'s aria-controls to an existing panel, active or not', () => {
    render(<TabsHarness idPrefix="outer-" />);

    for (const tab of TABS) {
      const tabElement = document.getElementById(panelTabId(tab.id, 'outer-'));
      expect(tabElement).not.toBeNull();
      const controlledPanelId = requiredAttribute(tabElement as HTMLElement, 'aria-controls');
      expect(controlledPanelId).toBe(panelId(tab.id, 'outer-'));
      const controlledPanel = document.getElementById(controlledPanelId);
      expect(controlledPanel).not.toBeNull();
      expect(controlledPanel).toHaveAttribute('aria-labelledby', panelTabId(tab.id, 'outer-'));
    }
  });

  it('resolves an inactive tab\'s aria-controls to an existing hidden panel', () => {
    render(<TabsHarness />);

    // 'second' is inactive on initial render; its panel must still exist in the DOM.
    const inactivePanel = document.getElementById(panelId('second'));
    expect(inactivePanel).not.toBeNull();
    expect(inactivePanel).toHaveAttribute('hidden');

    const inactiveTab = getTab('Second');
    expect(requiredAttribute(inactiveTab, 'aria-controls')).toBe(panelId('second'));
    expect(document.getElementById(requiredAttribute(inactiveTab, 'aria-controls'))).toBe(inactivePanel);
  });

  it('toggles panel visibility after tab selection while cross-references stay fixed', () => {
    render(<TabsHarness idPrefix="inner-" />);

    fireEvent.click(getTab('Third'));

    const activeTab = getTab('Third');
    const visiblePanel = screen.getByRole('tabpanel');
    expect(visiblePanel).toHaveAttribute('id', panelId('third', 'inner-'));
    expect(visiblePanel).toHaveAttribute('aria-labelledby', panelTabId('third', 'inner-'));
    expect(visiblePanel).not.toHaveAttribute('hidden');
    expect(activeTab).toHaveAttribute('aria-controls', visiblePanel.id);
    expect(document.getElementById(requiredAttribute(activeTab, 'aria-controls'))).toBe(visiblePanel);

    // Inactive panels remain mounted but hidden.
    const firstPanel = document.getElementById(panelId('first', 'inner-'));
    const secondPanel = document.getElementById(panelId('second', 'inner-'));
    expect(firstPanel).toHaveAttribute('hidden');
    expect(secondPanel).toHaveAttribute('hidden');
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
