import { useEffect, type RefObject } from 'react';

// What changes when another screen takes the window: where the page is
// scrolled, and where the keyboard is. The desktop app scrolls #root instead
// of the window.

const root = () => document.getElementById('root');

export const pageScroll = (): number => window.scrollY + (root()?.scrollTop ?? 0);

export function scrollPage(top: number): void {
  window.scrollTo(0, top);
  root()?.scrollTo?.(0, top);
}

/**
 * Focuses a new screen's title or question, so the keyboard and screen readers
 * start there: the control that led to it is gone, which leaves the focus on
 * the page itself. A control that still has the focus keeps it.
 */
export function focusIfLost(target: HTMLElement | null | undefined): void {
  const at = document.activeElement;
  if (!at || at === document.body || !at.isConnected) target?.focus({ preventScroll: true });
}

/** Focuses a screen's title when the screen opens. The title needs `tabIndex={-1}`. */
export function useScreenTitle(title: RefObject<HTMLElement | null>): void {
  useEffect(() => focusIfLost(title.current), []);
}
