import { render as rtlRender } from '@testing-library/react';
import { useEffect, useRef, type ReactElement } from 'react';
import { Stave } from 'vexflow/bravura';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { MeasureNote } from '../music/measure';
import { SettingsProvider } from '../SettingsContext';
import { MeasureNotation } from './MeasureNotation';
import { drawNotes, fitDrawing, inkNote, startDrawing, styleStave } from './notation';
import { Staff } from './Staff';

// These tests draw with the real VexFlow. jsdom has no layout, so text is
// measured with a stub: about 7 units per character, 10 high.
const prototype = SVGElement.prototype as unknown as { getBBox?: () => DOMRect };
const original = prototype.getBBox;
beforeAll(() => {
  prototype.getBBox = function getBBox(this: SVGElement) {
    return { x: 0, y: 0, width: (this.textContent?.length ?? 1) * 7, height: 10 } as DOMRect;
  };
});
afterAll(() => { prototype.getBBox = original; });

const render = (ui: ReactElement) => rtlRender(<SettingsProvider>{ui}</SettingsProvider>);
const svgOf = (container: HTMLElement) => container.querySelector('svg')!;
const texts = (container: HTMLElement) => [...container.querySelectorAll('svg text')].map(t => t.textContent);
const paths = (container: HTMLElement) => container.querySelectorAll('svg path').length;
/** Where a path starts: the first "M x y" of its outline. */
const start = (path: Element) => path.getAttribute('d')!.match(/M\s*(-?[\d.]+)[\s,]+(-?[\d.]+)/)!.slice(1).map(Number);
/** The y of the staff's bottom line. */
const bottomLine = (container: HTMLElement) => Math.max(...[...container.querySelectorAll('.vf-stave path')].map(p => start(p)[1]));

/** The drawing Staff made before the 8va and the clef with an 8 existed (commit 498949f). */
function OriginalStaff({ noteVexKey, width = 280, height = 140 }: { noteVexKey: string; width?: number; height?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current!;
    const ctx = startDrawing(el, width, height);
    const stave = new Stave(10, 20, width - 30).addClef('treble');
    styleStave(stave).setContext(ctx).draw();
    drawNotes(ctx, stave, [inkNote('treble', noteVexKey)]);
    fitDrawing(el, width, height);
  }, [noteVexKey, width, height]);
  return <div className="vex-stave vex-staff" ref={ref} />;
}

describe('Staff drawn with VexFlow', () => {
  it('draws a plain treble staff exactly as before', () => {
    for (const key of ['e/3', 'c#/4', 'e/6']) {
      const now = render(<Staff noteVexKey={key} height={180} />).container;
      const before = render(<OriginalStaff noteVexKey={key} height={180} />).container;
      // VexFlow numbers its elements as it creates them; everything else must match.
      const markup = (c: HTMLElement) => svgOf(c).outerHTML.replace(/id="vf-auto\d+"/g, '');
      expect(markup(now)).toBe(markup(before));
      expect(now.querySelector('.vex-staff')!.getAttribute('role')).toBeNull();
    }
  });

  it('writes 8va over the note with a dashed bracket ending in a hook', () => {
    const plain = render(<Staff noteVexKey="c/5" height={180} />).container;
    const ottava = render(<Staff noteVexKey="c/5" height={180} ottava label="8va" />).container;
    expect(texts(plain)).toEqual([]);
    expect(texts(ottava)).toEqual(['8', 'va']);
    // The dashes and the hook are strokes the plain staff does not have.
    expect(paths(ottava)).toBeGreaterThan(paths(plain) + 5);
    expect(ottava.querySelector('[role="img"]')!.getAttribute('aria-label')).toBe('8va');
  });

  it('puts an 8 under the treble clef and leaves the note where it was', () => {
    const plain = render(<Staff noteVexKey="e/4" />).container;
    const clef8 = render(<Staff noteVexKey="e/4" clef="treble8" />).container;
    // The 8 is one more glyph: a path in the same colour as the clef, below the staff (not above it, as an 8va clef would be).
    expect(paths(clef8)).toBe(paths(plain) + 1);
    const clefGlyphs = clef8.querySelectorAll('.vf-clef path');
    expect(clefGlyphs).toHaveLength(2);
    // Every point of the 8's outline (M, L, C and Q take x y pairs) lies below the bottom line.
    const numbers = clefGlyphs[1].getAttribute('d')!.match(/-?[\d.]+/g)!.map(Number);
    const ys = numbers.filter((_, i) => i % 2 === 1);
    expect(Math.min(...ys)).toBeGreaterThan(bottomLine(clef8));
    const noteY = (c: HTMLElement) => c.querySelector('.vf-stavenote path')!.getAttribute('d')!.match(/M[\d.]+ ([\d.]+)/)![1];
    expect(noteY(clef8)).toBe(noteY(plain));
  });
});

describe('MeasureNotation drawn with VexFlow', () => {
  const notes: MeasureNote[] = [
    { position: { string: 4, fret: 3 }, duration: 'q' }, { position: { string: 3, fret: 2 }, duration: 'q' },
    { position: { string: 2, fret: 0 }, duration: 'q' }, { position: { string: 1, fret: 1 }, duration: 'q' },
  ];

  it('draws the rhythmic tab under the staff by default', () => {
    const { container } = render(<MeasureNotation notes={notes} label="m" highlightIndex={1} />);
    expect(svgOf(container).getAttribute('viewBox')).toBe('0 0 500 310');
    // String names, then the fret numbers 3, 2, 0, 1.
    expect(texts(container)).toEqual(expect.arrayContaining(['E', 'B', 'G', 'D', 'A', '3', '2', '0', '1']));
  });

  it('draws the staff alone, shorter, when tab is false', () => {
    const { container } = render(<MeasureNotation notes={notes} label="m" highlightIndex={1} tab={false} />);
    expect(svgOf(container).getAttribute('viewBox')).toBe('0 0 500 165');
    expect(texts(container)).toEqual([]);
    expect(container.querySelectorAll('.vf-tabnote')).toHaveLength(0);
    expect(container.querySelectorAll('.vf-stavenote')).toHaveLength(4);
    // The ring behind the asked note.
    expect(container.querySelectorAll('svg circle, svg path[fill="var(--accent-soft)"]').length).toBeGreaterThan(0);
  });

  it('puts notes under an 8va bracket and marks the next one loco', () => {
    const { container } = render(<MeasureNotation notes={notes} label="m" tab={false} ottava={{ from: 0, to: 2 }} />);
    expect(texts(container)).toEqual(['8', 'va', 'loco']);
    const heads = [...container.querySelectorAll('.vf-notehead path')].map(p => start(p)[0]);
    expect(heads).toHaveLength(4);
    // The bracket's hook is its one vertical stroke; it ends after note 3 and before note 4.
    const strokes = [...container.querySelectorAll('svg path')].map(p => p.getAttribute('d')!)
      .map(d => d.match(/^M(-?[\d.]+) (-?[\d.]+)L(-?[\d.]+) (-?[\d.]+)$/)).filter(m => m !== null)
      .map(m => m!.slice(1).map(Number));
    const top = Math.min(...[...container.querySelectorAll('.vf-stave path')].map(p => start(p)[1]));
    const hooks = strokes.filter(([x1, y1, x2, y2]) => x1 === x2 && y1 !== y2 && Math.max(y1, y2) < top);
    expect(hooks).toHaveLength(1);
    expect(hooks[0][0]).toBeGreaterThan(heads[2]);
    expect(hooks[0][0]).toBeLessThan(heads[3]);
    // "loco" stands over note 4, after the hook.
    const loco = [...container.querySelectorAll('svg text')].find(t => t.textContent === 'loco')!;
    const locoX = Number(loco.getAttribute('x'));
    expect(locoX).toBeGreaterThan(hooks[0][0]);
    expect(locoX).toBeLessThanOrEqual(heads[3]);
  });
});
