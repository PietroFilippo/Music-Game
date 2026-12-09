import { render } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { useLayoutEffect, useRef } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useElementWidth } from './useElementWidth';

function Probe({ seen }: { seen: number[] }) {
  const ref = useRef<HTMLDivElement>(null);
  const width = useElementWidth(ref, 600);
  // Layout effects run before the browser paints: the last width seen here is the one painted.
  useLayoutEffect(() => { seen.push(width); });
  return <div ref={ref} style={{ paddingLeft: '4px', paddingRight: '6px' }} />;
}

afterEach(() => vi.restoreAllMocks());

describe('useElementWidth', () => {
  it('measures the content width before the first paint, not after a resize', () => {
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({ width: 821.6 } as DOMRect);
    const seen: number[] = [];
    render(<Probe seen={seen} />);
    // 821.6 less 10 px of padding, rounded as ResizeObserver's measurements are.
    expect(seen.at(-1)).toBe(812);
  });

  it('keeps the fallback where nothing is laid out', () => {
    const seen: number[] = [];
    render(<Probe seen={seen} />);
    expect(seen).toEqual([600]);
  });

  it('keeps the scrollbar’s room on the page and in the desktop window, so a page that starts scrolling shifts nothing', () => {
    const css = (file: string) => readFileSync(resolve(process.cwd(), 'src/styles', file), 'utf8');
    expect(css('base.css')).toContain('html:not(.desktop) { scrollbar-gutter: stable; }');
    expect(css('desktop.css')).toMatch(/\.desktop #root \{[^}]*scrollbar-gutter: stable;/);
  });
});
