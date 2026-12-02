import { useEffect } from 'react';
import type { RefObject } from 'react';

/**
 * Focus trapping for modal overlay dialogs (WCAG 2.1.2 / 2.4.3).
 *
 * Design notes:
 *
 * — React's `autoFocus` moves focus into the dialog during the commit phase,
 *   i.e. BEFORE any effect (even layout effects) can observe the pre-dialog
 *   focus. A module-level focus-sequence tracker therefore records the last
 *   two focused elements at all times; on activation, if focus is already
 *   inside the container (autoFocus did its job), the restore target is the
 *   element focused just before that — the control that opened the dialog.
 *
 * — Nested dialogs exist in this codebase (e.g. the confirmations rendered by
 *   RoleEditor/AccountStatusToggle/PasswordResetDialog/MFAManager inside the
 *   UserDetail dialog). A module-level activation stack ensures only the
 *   innermost (most recently activated) trap responds to Tab and redirects
 *   stray focus; outer traps resume when inner ones release.
 */

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button:not([disabled])',
  'textarea',
  'input',
  'select',
  '[tabindex]:not([tabindex="-1"])',
].join(', ');

/** Last two elements that received focus, in order. */
let lastFocused: Element | null = null;
let previousFocused: Element | null = null;

if (typeof document !== 'undefined') {
  // Capture-phase `focus` listener: catches every focus change document-wide,
  // including non-bubbling focus events, from module load onwards.
  document.addEventListener(
    'focus',
    (event) => {
      previousFocused = lastFocused;
      lastFocused = event.target as Element;
    },
    true,
  );
}

/** Activation stack; only the topmost trap handles keyboard/focus events. */
const trapStack: symbol[] = [];

function isVisible(element: HTMLElement): boolean {
  let node: HTMLElement | null = element;
  while (node) {
    if (node.hidden) return false;
    const style = window.getComputedStyle(node);
    if (style.display === 'none' || style.visibility === 'hidden' || style.visibility === 'collapse') {
      return false;
    }
    node = node.parentElement;
  }
  return true;
}

/**
 * Traps Tab/Shift+Tab focus cycling inside the referenced container while
 * `active` is true. On activation, focus moves to the first focusable element
 * unless one inside the container already has it (e.g. via `autoFocus`); if
 * the container holds nothing focusable it receives focus itself. On release,
 * focus returns to the element focused before the dialog opened.
 */
export function useFocusTrap(containerRef: RefObject<HTMLElement | null>, active: boolean): void {
  useEffect(() => {
    if (!active) return;
    const container = containerRef.current;
    if (!container) return;

    const id = Symbol('focus-trap');
    trapStack.push(id);

    // Determine the focus-restoration target. If focus is already inside the
    // container, React's autoFocus beat this effect to it — the pre-dialog
    // element is then the previous entry in the module focus sequence.
    let restoreTarget: Element | null = document.activeElement;
    if (restoreTarget && container.contains(restoreTarget)) {
      restoreTarget = previousFocused;
    }

    const getFocusable = (): HTMLElement[] =>
      Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter(
        (element) => !element.hasAttribute('disabled') && isVisible(element),
      );

    // Initial focus: respect an existing autoFocus target (focus already
    // inside); otherwise focus the first focusable element, falling back to
    // the container itself when it holds nothing focusable.
    if (!container.contains(document.activeElement)) {
      const focusable = getFocusable();
      if (focusable.length > 0) {
        focusable[0].focus();
      } else {
        if (!container.hasAttribute('tabindex')) {
          container.setAttribute('tabindex', '-1');
        }
        container.focus();
      }
    }

    const isTopmost = () => trapStack[trapStack.length - 1] === id;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Tab' || !isTopmost()) return;
      const focusable = getFocusable();
      if (focusable.length === 0) {
        // Nothing to cycle through — keep focus on the container.
        event.preventDefault();
        return;
      }
      const currentIndex = focusable.indexOf(document.activeElement as HTMLElement);
      if (event.shiftKey) {
        // On the first element (or outside the cycle) — wrap to the last.
        if (currentIndex <= 0) {
          event.preventDefault();
          focusable[focusable.length - 1].focus();
        }
      } else if (currentIndex === -1 || currentIndex === focusable.length - 1) {
        // On the last element (or outside the cycle) — wrap to the first.
        event.preventDefault();
        focusable[0].focus();
      }
    };

    const onFocusIn = (event: FocusEvent) => {
      if (!isTopmost()) return;
      if (container.contains(event.target as Node)) return;
      // Focus landed outside the dialog (programmatic focus, browser chrome
      // edge cases) — pull it back inside.
      const focusable = getFocusable();
      if (focusable.length > 0) {
        focusable[0].focus();
      } else {
        container.focus();
      }
    };

    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('focusin', onFocusIn);

    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('focusin', onFocusIn);
      const index = trapStack.indexOf(id);
      if (index !== -1) trapStack.splice(index, 1);
      if (restoreTarget instanceof HTMLElement && restoreTarget.isConnected) {
        restoreTarget.focus();
      }
    };
  }, [containerRef, active]);
}
