import { render as rtlRender } from '@testing-library/react';
import { useEffect, useRef, type ReactElement } from 'react';
import { Beam, Formatter, Stave, TabNote, TabStave, Voice } from 'vexflow/bravura';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { writtenVexKey } from '../music/guitar';
import type { MeasureNote } from '../music/measure';
import { buildLine, countLine, type Meter, type RhythmLine } from '../music/timing';
import { SettingsProvider } from '../SettingsContext';
import { MeasureNotation } from './MeasureNotation';
import {
  drawHalo, drawLoco, drawNotes, drawOttava, drawStrings, fitDrawing, hideTabLines, INK, inkNote, STAFF_ONLY_HEIGHT,
  startDrawing, STRING_NAMES_WIDTH, styleStave, TAB_FONT,
} from './notation';
import { Staff } from './Staff';
import { useStringNames } from './useStringNames';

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

/** MeasureNotation as it was before lines of measures existed (commit 7b4f148), for an exact comparison. */
function OriginalMeasure({ notes, label, highlightIndex, tab: withTab = true, ottava }: {
  notes: MeasureNote[]; label: string; highlightIndex?: number; tab?: boolean; ottava?: { from: number; to: number };
}) {
  const ref = useRef<HTMLDivElement>(null);
  const width = 500;
  const height = withTab ? 310 : STAFF_ONLY_HEIGHT;
  const names = useStringNames().join('|');
  const content = JSON.stringify(notes);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const items: MeasureNote[] = JSON.parse(content);
    const ctx = startDrawing(el, width, height);
    const left = withTab ? STRING_NAMES_WIDTH : 10;
    const staff = new Stave(left, 25, width - left - 10).addClef('treble').addTimeSignature('4/4');
    const tab = withTab ? new TabStave(left, 180, width - left - 10).addClef('tab').addTimeSignature('4/4') : null;
    const start = Math.max(staff.getNoteStartX(), tab?.getNoteStartX() ?? 0);
    styleStave(staff);
    staff.setNoteStartX(start).setContext(ctx).draw();
    if (tab) {
      styleStave(tab);
      hideTabLines(tab);
      tab.setNoteStartX(start).setContext(ctx).draw();
      const marked = highlightIndex === undefined ? undefined : items[highlightIndex];
      drawStrings(ctx, tab, names.split('|'), marked?.position.string);
    }
    const staffNotes = items.map(({ position, duration }, i) =>
      inkNote('treble', writtenVexKey(position), i === highlightIndex, duration));
    const tabNotes = tab ? items.map(({ position, duration }, i) => {
      const note = new TabNote({ positions: [{ str: position.string + 1, fret: position.fret }], duration }, duration !== 'w');
      note.render_options.font = TAB_FONT;
      const color = i === highlightIndex ? INK.highlight : INK.glyph;
      note.setStyle({ fillStyle: color, strokeStyle: color });
      return note;
    }) : [];
    const beams = [...Beam.generateBeams(staffNotes), ...(tab ? Beam.generateBeams(tabNotes, { stem_direction: 1 }) : [])];
    beams.forEach(beam => beam.setStyle({ fillStyle: INK.glyph, strokeStyle: INK.glyph }));
    const staffVoice = new Voice({ num_beats: 4, beat_value: 4 }).addTickables(staffNotes);
    const tabVoice = tab ? new Voice({ num_beats: 4, beat_value: 4 }).addTickables(tabNotes) : null;
    const formatter = new Formatter().joinVoices([staffVoice]);
    if (tabVoice) formatter.joinVoices([tabVoice]);
    formatter.format(tabVoice ? [staffVoice, tabVoice] : [staffVoice], width - start - 30);
    if (highlightIndex !== undefined) {
      staffVoice.setStave(staff);
      staffNotes.forEach(note => note.setStave(staff));
      drawHalo(ctx, staffNotes[highlightIndex]);
    }
    staffVoice.draw(ctx, staff);
    if (tab && tabVoice) tabVoice.draw(ctx, tab);
    beams.forEach(beam => beam.setContext(ctx).draw());
    if (ottava) {
      const last = staffNotes[ottava.to];
      drawOttava(ctx, staff, staffNotes.slice(ottava.from, ottava.to + 1), last.getNoteHeadEndX() + 6);
      if (staffNotes[ottava.to + 1]) drawLoco(ctx, staff, staffNotes[ottava.to + 1]);
    }
    fitDrawing(el, width, height);
  }, [content, width, height, withTab, highlightIndex, names, ottava?.from, ottava?.to]);
  return <div className="vex-stave vex-measure" role="img" aria-label={label} ref={ref} />;
}

describe('MeasureNotation keeps a single measure as it was', () => {
  const mixed: MeasureNote[] = [
    { position: { string: 1, fret: 3 }, duration: 'h' }, { position: { string: 1, fret: 5 }, duration: 'q' },
    { position: { string: 1, fret: 7 }, duration: '8' }, { position: { string: 1, fret: 5 }, duration: '8' },
  ];
  const cases: [string, Parameters<typeof OriginalMeasure>[0]][] = [
    ['with tab and a ringed note', { notes: mixed, label: 'm', highlightIndex: 2 }],
    ['on the staff alone', { notes: mixed, label: 'm', highlightIndex: 0, tab: false }],
    ['under an 8va bracket', { notes: mixed, label: 'm', tab: false, ottava: { from: 0, to: 1 } }],
    ['with plain quarters', { notes: [0, 1, 2, 3].map(fret => ({ position: { string: 2, fret }, duration: 'q' as const })), label: 'm' }],
  ];
  it.each(cases)('draws a measure %s exactly as before', (_, props) => {
    const markup = (c: HTMLElement) => svgOf(c).outerHTML.replace(/id="vf-auto\d+"/g, '');
    const now = render(<MeasureNotation {...props} />).container;
    const before = render(<OriginalMeasure {...props} />).container;
    expect(markup(now)).toBe(markup(before));
  });
});

// Lines of measures, drawn with the real VexFlow.
/** The y of every point of a path's outline. */
const ys = (path: Element) => path.getAttribute('d')!.match(/-?[\d.]+/g)!.map(Number).filter((_, i) => i % 2 === 1);
const xsOf = (el: Element) => [...el.querySelectorAll('path')]
  .flatMap(p => p.getAttribute('d')!.match(/-?[\d.]+/g)!.map(Number).filter((_, i) => i % 2 === 0));
/** The heights of the first stave's five lines, top to bottom. */
const staffLines = (c: HTMLElement) => [...new Set([...c.querySelector('.vf-stave')!.querySelectorAll('path')].map(p => start(p)[1]))]
  .sort((a, b) => a - b);
const rhythm = (meter: Meter, text: string, pitches: string[] = []) => buildLine(meter, text, pitches);
const B = (n: number) => Array<string>(n).fill('b/4');
function phone(narrow: boolean) {
  window.matchMedia = ((query: string) => ({
    matches: narrow && query === '(max-width: 480px)', media: query, addEventListener: () => {}, removeEventListener: () => {},
  })) as unknown as typeof window.matchMedia;
}
type LineOptions = { highlightIndex?: number; placeholder?: number; counts?: boolean; countRoom?: boolean };
const drawLine = (line: RhythmLine, props: LineOptions = {}) =>
  render(<MeasureNotation line={line} label="line" tab={false} {...props} />).container;

describe('MeasureNotation draws lines of measures', () => {
  afterEach(() => { delete (window as { matchMedia?: unknown }).matchMedia; });

  it('hangs the whole rest from the 4th line and sits the half rest on the 3rd', () => {
    const whole = drawLine(rhythm('4/4', 'wr'));
    const half = drawLine(rhythm('4/4', 'h hr', ['b/4']));
    const [, fourth, third] = staffLines(whole);
    const wholeRest = whole.querySelector('.vf-stavenote .vf-notehead path')!;
    expect(Math.min(...ys(wholeRest))).toBeCloseTo(fourth, 0);
    expect(Math.max(...ys(wholeRest))).toBeLessThan(third);
    const halfRest = [...half.querySelectorAll('.vf-stavenote')][1].querySelector('.vf-notehead path')!;
    expect(Math.max(...ys(halfRest))).toBeCloseTo(third, 0);
    expect(Math.min(...ys(halfRest))).toBeGreaterThan(fourth);
    // Rests have no stems: a half note and a half rest draw one stem.
    expect(half.querySelectorAll('.vf-stavenote')).toHaveLength(2);
    expect(half.querySelectorAll('.vf-stem')).toHaveLength(1);
  });

  it('centers a whole-measure rest in its measure', () => {
    const c = drawLine(rhythm('4/4', 'w | wr', ['b/4']));
    const second = c.querySelectorAll('.vf-stave')[1];
    const middle = (Math.min(...xsOf(second)) + Math.max(...xsOf(second))) / 2;
    const rest = c.querySelectorAll('.vf-stavenote')[1].querySelector('.vf-notehead path')!;
    expect(Math.abs(start(rest)[0] - middle)).toBeLessThan(25);
  });

  it('draws a dot after a dotted note and a dotted rest', () => {
    const arcs = (c: HTMLElement) => [...c.querySelectorAll('svg path')].filter(p => /A/.test(p.getAttribute('d')!)).length;
    expect(arcs(drawLine(rhythm('4/4', 'h q q', B(3))))).toBe(0);
    expect(arcs(drawLine(rhythm('4/4', 'hd q', B(2))))).toBe(1);
    expect(arcs(drawLine(rhythm('6/8', 'qd qdr', B(1))))).toBe(2);
  });

  it('ties notes within a measure and over the barline, and splits a tie over two phone lines', () => {
    const line = rhythm('4/4', 'h q~ q~ | h h', ['e/4', 'g/4', 'a/4']);
    expect(drawLine(line).querySelectorAll('.vf-stavetie')).toHaveLength(2);
    phone(true);
    const wrapped = drawLine(line);
    // The tie inside measure 1, then the tie over the barline as two halves, one on each line.
    const ties = [...wrapped.querySelectorAll('.vf-stavetie path')].map(p => start(p));
    expect(ties).toHaveLength(3);
    expect(ties[2][1]).toBeGreaterThan(ties[1][1] + 100);
    // The second half starts after the second line's clef, not on it.
    expect(ties[2][0]).toBeGreaterThan(Math.max(...xsOf(wrapped.querySelectorAll('.vf-clef')[1])));
  });

  it.each([['4/4', 2], ['3/4', 2], ['2/4', 2], ['6/8', 2], ['C', 1], ['¢', 1]] as const)('writes the %s time signature', (meter, glyphs) => {
    expect(drawLine(rhythm(meter, 'wr')).querySelectorAll('.vf-timesignature path')).toHaveLength(glyphs);
  });

  it('tells C from ¢', () => {
    const glyph = (meter: Meter) => drawLine(rhythm(meter, 'wr')).querySelector('.vf-timesignature path')!.getAttribute('d');
    expect(glyph('C')).not.toBe(glyph('¢'));
  });

  it('beams eighths per quarter in 3/4 and per dotted quarter in 6/8', () => {
    const beams = (meter: Meter) => drawLine(rhythm(meter, '8 8 8 8 8 8', B(6))).querySelectorAll('.vf-beam').length;
    expect(beams('3/4')).toBe(3);
    expect(beams('6/8')).toBe(2);
    expect(drawLine(rhythm('4/4', '8 8 8 8 8 8 8 8', B(8))).querySelectorAll('.vf-beam')).toHaveLength(4);
    // A rest breaks the beam.
    expect(drawLine(rhythm('4/4', '8 8r 8 8 h', B(4))).querySelectorAll('.vf-beam')).toHaveLength(1);
  });

  it('writes the counts under the staff, silent ones in parentheses', () => {
    const line = rhythm('4/4', 'q qr h | 8 8r q hr', B(4));
    const c = drawLine(line, { counts: true });
    expect(texts(c).join(' ')).toBe(countLine(line, 'en').replace(' |', ''));
    expect(texts(c)).toEqual(['1', '(2)', '3', '4', '1', '(&)', '2', '(3)', '(4)']);
    const xs = [...c.querySelectorAll('svg text')].map(t => Number(t.getAttribute('x')));
    expect(xs).toEqual([...xs].sort((a, b) => a - b));
    const y = Number(c.querySelector('svg text')!.getAttribute('y'));
    expect(y).toBeGreaterThan(Math.max(...staffLines(c)) + 40);
    // The counts take room below the staff; countRoom keeps it empty.
    const plainWidth = svgOf(drawLine(line)).getAttribute('viewBox')!.split(' ')[2];
    expect(svgOf(c).getAttribute('viewBox')).toBe(`0 0 ${plainWidth} ${STAFF_ONLY_HEIGHT + 30}`);
    const kept = drawLine(line, { countRoom: true });
    expect(texts(kept)).toEqual([]);
    expect(svgOf(kept).getAttribute('viewBox')).toBe(svgOf(c).getAttribute('viewBox'));
  });

  it('counts in Portuguese with "e"', () => {
    localStorage.setItem('musicgame.settings', JSON.stringify({ language: 'pt' }));
    expect(texts(drawLine(rhythm('4/4', '8 8r q hr', B(2)), { counts: true }))).toEqual(['1', '(e)', '2', '(3)', '(4)']);
  });

  it('puts measures side by side when wide and one per line on phones', () => {
    const line = rhythm('4/4', 'q qr h | hr h', B(3));
    const corners = (c: HTMLElement) => [...c.querySelectorAll('.vf-stave')].map(s => start(s.querySelector('path')!));
    const wide = drawLine(line);
    const [w1, w2] = corners(wide);
    expect(w2[1]).toBe(w1[1]);
    expect(w2[0]).toBeGreaterThan(w1[0]);
    expect(Number(svgOf(wide).getAttribute('viewBox')!.split(' ')[2])).toBeGreaterThan(500);
    expect(wide.querySelectorAll('.vf-clef')).toHaveLength(1);
    phone(true);
    const narrow = drawLine(line);
    expect(svgOf(narrow).getAttribute('viewBox')).toBe(`0 0 320 ${2 * STAFF_ONLY_HEIGHT}`);
    const [n1, n2] = corners(narrow);
    expect(n2[1]).toBeGreaterThan(n1[1]);
    expect(n2[0]).toBe(n1[0]);
    // Each line starts with a clef; only the first has the time signature.
    expect(narrow.querySelectorAll('.vf-clef')).toHaveLength(2);
    expect(narrow.querySelectorAll('.vf-timesignature')).toHaveLength(1);
  });

  it('draws a pickup as a short first measure counted from its last beats', () => {
    const line = buildLine('4/4', '8 8 | h h', ['g/4', 'a/4', 'b/4', 'c/5'], undefined, { pickup: true });
    const c = drawLine(line, { counts: true });
    const [pickup, full] = [...c.querySelectorAll('.vf-stave')].map(s => Math.max(...xsOf(s)) - Math.min(...xsOf(s)));
    expect(pickup).toBeLessThan(full);
    expect(texts(c)).toEqual(['4', '&', '1', '2', '3', '4']);
  });

  it('rings a rest and draws a placeholder box with a question mark instead of a value', () => {
    const line = rhythm('4/4', 'q q q qr', B(3));
    const ringed = drawLine(line, { highlightIndex: 3 });
    expect(ringed.querySelectorAll('svg path[fill="var(--accent-soft)"]').length).toBeGreaterThan(0);
    const boxed = drawLine(line, { placeholder: 3 });
    expect(texts(boxed)).toEqual(['?']);
    const hidden = boxed.querySelectorAll('.vf-stavenote')[3];
    expect(hidden.getAttribute('fill')).toBe('transparent');
    expect(boxed.querySelectorAll('.vf-stavenote')[2].getAttribute('fill')).toBe('var(--fg)');
  });

  it('draws rhythmic tab with parentheses for a note tied over, and no tab for pitch-only lines', () => {
    const line = buildLine('4/4', 'h~ q qr', ['x'], () => ({ position: { string: 1, fret: 3 } }));
    const c = render(<MeasureNotation line={line} label="line" />).container;
    expect(texts(c)).toEqual(expect.arrayContaining(['3', '(3)']));
    expect(c.querySelectorAll('.vf-tabnote')).toHaveLength(2);
    const pitchOnly = render(<MeasureNotation line={rhythm('4/4', 'w', ['b/4'])} label="line" />).container;
    expect(pitchOnly.querySelectorAll('.vf-tabnote')).toHaveLength(0);
    expect(svgOf(pitchOnly).getAttribute('viewBox')).toBe(`0 0 500 ${STAFF_ONLY_HEIGHT}`);
  });
});
