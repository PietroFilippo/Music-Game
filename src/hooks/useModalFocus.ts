import { useEffect, useRef, type KeyboardEvent, type MouseEvent, type PointerEvent, type RefObject } from 'react';
import { closeOnBack } from './useRoute';

// What Tab stops at; a hidden control, such as the file input behind Import, is skipped.
const FOCUSABLE = 'button:not([disabled]), input:not([disabled]), select:not([disabled]), [href], [tabindex]'
  .split(', ').map(control => `${control}:not([hidden], [tabindex="-1"])`).join(', ');

// Behavior shared by modal dialogs: focus moves inside on open (to `initial` if
// given), Tab stays inside, Escape, the browser's Back and a press on the
// backdrop close it, and focus returns to the element that opened the dialog.
export function useModalFocus(onClose: () => void, initial?: RefObject<HTMLElement>) {
  const panel = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    (initial?.current ?? panel.current)?.focus();
    // Back to the control that opened it, or to the screen's title when the dialog removed that control.
    return () => {
      if (opener?.isConnected) opener.focus?.();
      else document.querySelector<HTMLElement>('h1[tabindex]')?.focus();
    };
  }, []);

  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => closeOnBack(() => close.current()), []);

  // Only a press that starts on the backdrop closes: dragging a slider or a
  // text selection out of the dialog also ends in a click on it.
  const pressed = useRef(false);
  const backdrop = {
    onPointerDown: (e: PointerEvent) => { pressed.current = e.target === e.currentTarget; },
    onClick: (e: MouseEvent) => {
      if (e.target === e.currentTarget && pressed.current) onClose();
      pressed.current = false;
    },
  };

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Escape') {
      e.stopPropagation();
      onClose();
      return;
    }
    if (e.key !== 'Tab' || !panel.current) return;
    const items = [...panel.current.querySelectorAll<HTMLElement>(FOCUSABLE)];
    if (items.length === 0) return;
    const first = items[0];
    const last = items[items.length - 1];
    if (e.shiftKey && (document.activeElement === first || document.activeElement === panel.current)) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  };

  return { panel, onKeyDown, backdrop };
}
