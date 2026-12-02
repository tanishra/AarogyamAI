import { useRef, useState } from 'react';
import { render, screen, fireEvent, within } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useFocusTrap } from '@/lib/useFocusTrap';
import { I18nProvider } from '@/lib/i18n';
import { useToast } from '@/lib/notifications/toast';
import { PasswordResetDialog } from '@/components/admin/PasswordResetDialog';
import type { UserAccount } from '@/lib/api/types';

vi.mock('@/lib/notifications/toast');

/* ------------------------------------------------------------------ */
/* Harnesses                                                           */
/* ------------------------------------------------------------------ */

interface HarnessOptions {
  /** Render an autoFocus attribute on the Cancel button. */
  autoFocus?: boolean;
  /** Render the dialog with no focusable children at all. */
  empty?: boolean;
}

/**
 * Minimal mirror of the real dialog usage in this codebase: a page-level
 * trigger button plus a conditionally rendered role=dialog overlay.
 */
function Harness({ autoFocus = true, empty = false }: HarnessOptions) {
  const [open, setOpen] = useState(false);
  const dialogRef = useRef<HTMLDivElement>(null);
  useFocusTrap(dialogRef, open);

  return (
    <div>
      <button type="button" onClick={() => setOpen(true)}>
        Open dialog
      </button>
      <button type="button">Outside neighbour</button>
      {open && (
        <div className="fixed inset-0">
          <div ref={dialogRef} role="dialog" aria-modal="true" aria-label="Harness dialog">
            {empty ? (
              <p>Nothing focusable here</p>
            ) : (
              <>
                <button type="button">First action</button>
                <input aria-label="Middle input" />
                <button type="button" autoFocus={autoFocus} onClick={() => setOpen(false)}>
                  Cancel
                </button>
                <button type="button" onClick={() => setOpen(false)}>
                  Confirm
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function openHarness() {
  const trigger = screen.getByRole('button', { name: 'Open dialog' });
  trigger.focus();
  fireEvent.click(trigger);
  return trigger;
}

/* Nested harness: inner dialog rendered inside the outer dialog's DOM,
   mirroring UserDetail hosting RoleEditor/PasswordResetDialog & co. */
function NestedHarness() {
  const [outerOpen, setOuterOpen] = useState(false);
  const [innerOpen, setInnerOpen] = useState(false);

  return (
    <div>
      <button type="button" onClick={() => setOuterOpen(true)}>
        Open outer
      </button>
      {outerOpen && (
        <TrappedDialog label="Outer">
          <button type="button">Outer first</button>
          <button type="button" onClick={() => setInnerOpen(true)}>
            Open inner
          </button>
          <button type="button" onClick={() => setOuterOpen(false)}>
            Outer close
          </button>
          {innerOpen && (
            <TrappedDialog label="Inner">
              <button type="button">Inner first</button>
              <button type="button" onClick={() => setInnerOpen(false)}>
                Inner close
              </button>
            </TrappedDialog>
          )}
        </TrappedDialog>
      )}
    </div>
  );
}

function TrappedDialog({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useFocusTrap(ref, true);
  return (
    <div ref={ref} role="dialog" aria-modal="true" aria-label={label}>
      {children}
    </div>
  );
}

/* ------------------------------------------------------------------ */

describe('useFocusTrap', () => {
  it('moves initial focus to the first focusable element when nothing inside is focused', () => {
    render(<Harness autoFocus={false} />);
    // No autoFocus anywhere; note the harness Cancel only autoFocuses when told to.
    openHarness();

    expect(screen.getByRole('button', { name: 'First action' })).toHaveFocus();
  });

  it('respects an existing autoFocus target instead of moving focus', () => {
    render(<Harness />);
    openHarness();

    expect(screen.getByRole('button', { name: 'Cancel' })).toHaveFocus();
  });

  it('wraps Tab from the last focusable element to the first', () => {
    render(<Harness />);
    openHarness();
    const dialog = screen.getByRole('dialog');

    const last = within(dialog).getByRole('button', { name: 'Confirm' });
    last.focus();
    expect(last).toHaveFocus();

    fireEvent.keyDown(last, { key: 'Tab' });

    expect(within(dialog).getByRole('button', { name: 'First action' })).toHaveFocus();
  });

  it('wraps Shift+Tab from the first focusable element to the last', () => {
    render(<Harness />);
    openHarness();
    const dialog = screen.getByRole('dialog');

    const first = within(dialog).getByRole('button', { name: 'First action' });
    first.focus();

    fireEvent.keyDown(first, { key: 'Tab', shiftKey: true });

    expect(within(dialog).getByRole('button', { name: 'Confirm' })).toHaveFocus();
  });

  it('does not move focus or prevent default when tabbing mid-cycle', () => {
    render(<Harness />);
    openHarness();
    const dialog = screen.getByRole('dialog');

    const middle = within(dialog).getByLabelText('Middle input');
    middle.focus();

    const event = new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true });
    middle.dispatchEvent(event);

    // Mid-cycle the trap stays out of the way: default is not prevented and
    // jsdom (which implements no native tab navigation) leaves focus in place.
    expect(event.defaultPrevented).toBe(false);
    expect(middle).toHaveFocus();
  });

  it('recaptures focus when it starts outside the cycle and Tab is pressed', () => {
    render(<Harness />);
    openHarness();
    const dialog = screen.getByRole('dialog');

    // The container itself can end up focused (e.g. programmatic focus or a
    // click on non-focusable dialog chrome); Tab must pull focus into the cycle.
    const container = dialog;
    container.setAttribute('tabindex', '-1');
    container.focus();

    fireEvent.keyDown(container, { key: 'Tab' });

    expect(within(dialog).getByRole('button', { name: 'First action' })).toHaveFocus();
  });

  it('focuses the container itself when the dialog has no focusable elements', () => {
    render(<Harness empty />);
    openHarness();

    const dialog = screen.getByRole('dialog');
    expect(dialog).toHaveAttribute('tabindex', '-1');
    expect(dialog).toHaveFocus();

    // Tab must not throw or escape; focus stays trapped on the container.
    fireEvent.keyDown(dialog, { key: 'Tab' });
    expect(dialog).toHaveFocus();
  });

  it('pulls programmatic outside focus back into the dialog', () => {
    render(<Harness />);
    openHarness();
    const dialog = screen.getByRole('dialog');

    const outside = screen.getByRole('button', { name: 'Outside neighbour' });
    outside.focus();

    expect(document.activeElement).not.toBe(outside);
    expect(dialog.contains(document.activeElement)).toBe(true);
  });

  it('restores focus to the trigger element after the dialog closes', () => {
    render(<Harness />);
    const trigger = openHarness();
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    // autoFocus landed inside the dialog, not on the trigger.
    expect(trigger).not.toHaveFocus();

    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Cancel' }));

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
  });

  it('restores focus to the trigger when no autoFocus stole focus first', () => {
    render(<Harness autoFocus={false} />);
    const trigger = openHarness();

    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Confirm' }));

    expect(trigger).toHaveFocus();
  });

  it('skips restore when the original trigger no longer exists', () => {
    function DisappearingTrigger() {
      const [open, setOpen] = useState(false);
      const ref = useRef<HTMLDivElement>(null);
      useFocusTrap(ref, open);
      return (
        <div>
          {!open && (
            <button type="button" onClick={() => setOpen(true)}>
              Vanishing trigger
            </button>
          )}
          {open && (
            <div ref={ref} role="dialog" aria-modal="true" aria-label="Vanishing">
              <button type="button" autoFocus onClick={() => setOpen(false)}>
                Close
              </button>
            </div>
          )}
        </div>
      );
    }

    render(<DisappearingTrigger />);
    const trigger = screen.getByRole('button', { name: 'Vanishing trigger' });
    trigger.focus();
    fireEvent.click(trigger);

    fireEvent.click(screen.getByRole('button', { name: 'Close' }));

    // No crash, no focus on a detached node.
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(document.activeElement).not.toBe(trigger);
  });

  it('only the innermost nested trap cycles focus', () => {
    render(<NestedHarness />);
    fireEvent.click(screen.getByRole('button', { name: 'Open outer' }));
    const outer = screen.getByRole('dialog', { name: 'Outer' });

    // Sanity: outer trap is live before the inner dialog exists.
    const outerClose = within(outer).getByRole('button', { name: 'Outer close' });
    outerClose.focus();
    fireEvent.keyDown(outerClose, { key: 'Tab' });
    expect(within(outer).getByRole('button', { name: 'Outer first' })).toHaveFocus();

    fireEvent.click(within(outer).getByRole('button', { name: 'Open inner' }));
    const inner = screen.getByRole('dialog', { name: 'Inner' });

    // Tab inside the inner dialog must cycle within the inner dialog only,
    // even though the outer dialog's trap listener is also present.
    const innerClose = within(inner).getByRole('button', { name: 'Inner close' });
    innerClose.focus();
    fireEvent.keyDown(innerClose, { key: 'Tab' });
    expect(within(inner).getByRole('button', { name: 'Inner first' })).toHaveFocus();

    const innerFirst = within(inner).getByRole('button', { name: 'Inner first' });
    fireEvent.keyDown(innerFirst, { key: 'Tab', shiftKey: true });
    expect(innerClose).toHaveFocus();
  });

  it('returns focus into the outer dialog when the inner one closes', () => {
    render(<NestedHarness />);
    fireEvent.click(screen.getByRole('button', { name: 'Open outer' }));
    const outer = screen.getByRole('dialog', { name: 'Outer' });

    const openInner = within(outer).getByRole('button', { name: 'Open inner' });
    openInner.focus();
    fireEvent.click(openInner);

    const inner = screen.getByRole('dialog', { name: 'Inner' });
    fireEvent.click(within(inner).getByRole('button', { name: 'Inner close' }));

    // Inner closed: focus is back inside the outer dialog (on its opener),
    // and the outer trap is topmost again.
    expect(screen.queryByRole('dialog', { name: 'Inner' })).not.toBeInTheDocument();
    expect(outer.contains(document.activeElement)).toBe(true);

    const outerClose = within(outer).getByRole('button', { name: 'Outer close' });
    outerClose.focus();
    fireEvent.keyDown(outerClose, { key: 'Tab' });
    expect(within(outer).getByRole('button', { name: 'Outer first' })).toHaveFocus();
  });
});

/* ------------------------------------------------------------------ */
/* Integration through a real dialog component                         */
/* ------------------------------------------------------------------ */

const RESET_USER: UserAccount = {
  id: 'u-reset',
  name: 'Rahul Mehta',
  email: 'rahul.mehta@example.com',
  role: 'Doctor',
  isActive: true,
  mfaEnabled: false,
  lastPasswordChange: '2024-01-01T00:00:00Z',
  createdAt: '2023-01-01T00:00:00Z',
};

describe('useFocusTrap — PasswordResetDialog integration', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(useToast).mockReturnValue({
      showToast: vi.fn(),
      toasts: [],
      removeToast: vi.fn(),
    });
  });

  function renderDialog() {
    const queryClient = new QueryClient({
      defaultOptions: { mutations: { retry: false } },
    });
    return render(
      <I18nProvider>
        <QueryClientProvider client={queryClient}>
          <PasswordResetDialog user={RESET_USER} />
        </QueryClientProvider>
      </I18nProvider>,
    );
  }

  it('cycles Tab and Shift+Tab within the confirmation dialog and restores focus', () => {
    renderDialog();

    const trigger = screen.getByRole('button', { name: 'Reset Password' });
    trigger.focus();
    fireEvent.click(trigger);

    const dialog = screen.getByRole('dialog');
    const cancel = within(dialog).getByRole('button', { name: 'Cancel' });
    const confirm = within(dialog).getByRole('button', { name: 'Send Reset Link' });

    // autoFocus behaviour preserved: Cancel is the initial focus target.
    expect(cancel).toHaveFocus();

    // Shift+Tab on the first element wraps to the last.
    fireEvent.keyDown(cancel, { key: 'Tab', shiftKey: true });
    expect(confirm).toHaveFocus();

    // Tab on the last element wraps back to the first.
    fireEvent.keyDown(confirm, { key: 'Tab' });
    expect(cancel).toHaveFocus();

    // Closing restores focus to the trigger button.
    fireEvent.click(cancel);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
  });
});
