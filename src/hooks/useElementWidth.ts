import { useLayoutEffect, useState, type RefObject } from 'react';

// The content width of an element, updated as it resizes; `fallback` where
// nothing is laid out (tests) or ResizeObserver is unavailable. The first
// measurement is taken before the first paint, so what is drawn from the width
// is never shown laid out from the fallback and then laid out again.
export function useElementWidth(ref: RefObject<HTMLElement | null>, fallback: number): number {
  const [width, setWidth] = useState(fallback);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const style = getComputedStyle(el);
    const edges = ['paddingLeft', 'paddingRight', 'borderLeftWidth', 'borderRightWidth'] as const;
    const content = edges.reduce((w, edge) => w - (parseFloat(style[edge]) || 0), el.getBoundingClientRect().width);
    if (content > 0) setWidth(Math.round(content));
    if (typeof ResizeObserver === 'undefined') return;
    let frame = 0;
    const observer = new ResizeObserver(([entry]) => {
      // Coalesce a drag-resize into one update per frame.
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => setWidth(Math.round(entry.contentRect.width)));
    });
    observer.observe(el);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, [ref]);
  return width;
}
