import { render as rtlRender } from '@testing-library/react';
import { useEffect, useRef, type ReactElement } from 'react';
import { Beam, Formatter, Stave, TabNote, TabStave, Voice } from 'vexflow/bravura';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { writtenVexKey } from '../music/guitar';
import type { MeasureNote } from '../music/measure';
import type { KeyId } from '../music/keys';
import { buildLine, countLine, countMarks, placeEvents, type Meter, type NoteEvent, type RhythmLine } from '../music/timing';
import { SettingsProvider } from '../SettingsContext';
import { CHOICE_HEIGHT, CHOICE_WIDTH, MeasureNotation, RhythmChoice } from './MeasureNotation';
import {
  drawHalo, drawLoco, drawNotes, drawOttava, drawStrings, fitDrawing, hideTabLines, INK, inkNote, lineLayout, STAFF_ONLY_HEIGHT,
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
    const wide = drawLine(line);
    expect(wide.querySelectorAll('.vf-stavetie')).toHaveLength(2);
    // Each tie runs from its first note to the next: it starts after the first notehead begins and
    // ends before the second one ends, the second tie crossing the barline.
    const heads = [...wide.querySelectorAll('.vf-notehead')].map(h => {
      const xs = xsOf(h);
      return { left: Math.min(...xs), right: Math.max(...xs) };
    });
    const ends = [...wide.querySelectorAll('.vf-stavetie path')].map(p => {
      const n = p.getAttribute('d')!.match(/-?[\d.]+/g)!.map(Number);
      return [n[0], n[4]];
    });
    [[1, 2], [2, 3]].forEach(([from, to], i) => {
      const [x1, x2] = ends[i];
      expect(x1).toBeGreaterThan(heads[from].left);
      expect(x1).toBeLessThan(heads[to].left);
      expect(x2).toBeGreaterThan(heads[from].right);
      expect(x2).toBeLessThanOrEqual(heads[to].right);
    });
    const barline = Math.max(...xsOf(wide.querySelectorAll('.vf-stave')[0]));
    expect(ends[1][0]).toBeLessThan(barline);
    expect(ends[1][1]).toBeGreaterThan(barline);
    phone(true);
    const wrapped = drawLine(line);
    // The tie inside measure 1, then the tie over the barline as two halves, one on each line.
    const ties = [...wrapped.querySelectorAll('.vf-stavetie path')].map(p => start(p));
    expect(ties).toHaveLength(3);
    expect(ties[2][1]).toBeGreaterThan(ties[1][1] + 50);
    // The second half starts just after the second line's clef, and ends at its note.
    expect(ties[2][0]).toBeGreaterThan(Math.max(...xsOf(wrapped.querySelectorAll('.vf-clef')[1])));
    expect(ties[2][0]).toBeLessThan(Math.min(...xsOf(wrapped.querySelectorAll('.vf-notehead')[3])));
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
    // Each count stands under its value, or between it and the next value when it falls inside one
    // (the stub measures text at 7 units a character, so a count's middle is x + 3.5 × its length).
    const centers = [...c.querySelectorAll('.vf-stavenote')].map(n => {
      const nx = xsOf(n);
      return (Math.min(...nx) + Math.max(...nx)) / 2;
    });
    const barlines = [...c.querySelectorAll('.vf-stave')].map(s => Math.max(...xsOf(s)));
    const middles = [...c.querySelectorAll('svg text')].map(t => Number(t.getAttribute('x')) + 3.5 * t.textContent!.length);
    countMarks(line, 'en').forEach((mark, i) => {
      const next = placeEvents(line)[mark.flat + 1];
      const limit = next && next.measure === mark.measure ? centers[mark.flat + 1] : barlines[mark.measure];
      expect(middles[i], mark.text).toBeGreaterThanOrEqual(centers[mark.flat] - 2);
      expect(middles[i], mark.text).toBeLessThan(limit);
    });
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
    // Two lines, each only as tall as its content: the staves of one exercise sit close together.
    const [, , vw, vh] = svgOf(narrow).getAttribute('viewBox')!.split(' ').map(Number);
    expect(vw).toBe(320);
    expect(vh).toBeLessThan(2 * STAFF_ONLY_HEIGHT * 0.7);
    const [n1, n2] = corners(narrow);
    expect(n2[1] - n1[1]).toBeGreaterThan(40);
    expect(n2[1] - n1[1]).toBeLessThan(110);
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

  it('gives the box the same place and room whatever value it hides, and no beam', () => {
    // The same visible notes, then a box hiding a half, a quarter or an eighth (the drawing does not check the meter).
    const boxX = (text: string) => {
      const c = drawLine(rhythm('4/4', text, B(2)), { placeholder: 2 });
      const mark = [...c.querySelectorAll('svg text')].find(t => t.textContent === '?')!;
      return Math.round(Number(mark.getAttribute('x')));
    };
    expect(new Set([boxX('q q hr'), boxX('q q qr'), boxX('q q 8r')]).size).toBe(1);
    // A hidden eighth note would otherwise share a beam with the eighth before it.
    expect(drawLine(rhythm('4/4', '8 8 h q', B(4)), { placeholder: 1 }).querySelectorAll('.vf-beam')).toHaveLength(0);
    expect(drawLine(rhythm('4/4', '8 8 h q', B(4))).querySelectorAll('.vf-beam')).toHaveLength(1);
  });

  it('dots a dotted note in the tab too', () => {
    const line = buildLine('4/4', 'hd q', ['x', 'y'], () => ({ position: { string: 1, fret: 3 } }));
    const c = render(<MeasureNotation line={line} label="line" />).container;
    const arcs = [...c.querySelectorAll('svg path')].filter(p => /A/.test(p.getAttribute('d')!)).map(p => start(p)[1]);
    const staffBottom = Math.max(...staffLines(c));
    // One dot after the half note on the staff, one after its number in the tab.
    expect(arcs.filter(y => y <= staffBottom)).toHaveLength(1);
    expect(arcs.filter(y => y > staffBottom + 60)).toHaveLength(1);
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

describe('the layout of a line of measures', () => {
  const four = rhythm('4/4', 'q q q q | h h | w | q q h', B(10));

  it('wraps by the room the container gives, not by the window', () => {
    const perLine = (available?: number) => lineLayout(four, { tab: false, available }).systems.map(s => s.measures.length);
    expect(perLine()).toEqual([4]);
    expect(perLine(1400)).toEqual([4]);
    expect(perLine(700)).toEqual([2, 2]);
    expect(perLine(460)).toEqual([1, 1, 1, 1]);
    expect(perLine(320)).toEqual([1, 1, 1, 1]);
    // A wrapped drawing is as wide as the room, but never narrower than a phone line.
    expect(lineLayout(four, { tab: false, available: 700 }).width).toBe(700);
    expect(lineLayout(four, { tab: false, available: 200 }).width).toBe(320);
  });

  it('makes each wrapped line as tall as its notes, and keeps room for counts only when they are drawn', () => {
    const middle = lineLayout(rhythm('4/4', 'w | w', B(2)), { tab: false, available: 320 });
    const low = lineLayout(rhythm('4/4', 'w | w', ['e/3', 'e/3']), { tab: false, available: 320 });
    expect(low.systems[0].height).toBeGreaterThan(middle.systems[0].height);
    expect(middle.systems[1].y).toBe(middle.systems[0].height);
    const counted = lineLayout(rhythm('4/4', 'w | w', B(2)), { tab: false, available: 320, counts: true });
    expect(counted.height).toBeGreaterThan(middle.height);
    // The counts go under the lowest note.
    for (const system of lineLayout(rhythm('4/4', 'w | w', ['e/3', 'e/3']), { tab: false, available: 320, counts: true }).systems) {
      expect(system.countsY).toBeGreaterThan(system.staffY + 80 + 40);
    }
  });

  it('draws one measure as wide as the room on a phone, so its staff is not shrunk', () => {
    const one = rhythm('4/4', 'q q q 8 8r', B(4));
    const widthFor = (available?: number) => lineLayout(one, { tab: false, available }).width;
    // Where there is room it keeps 500 units; on a phone it takes the room there is, never under 320.
    expect(widthFor()).toBe(500);
    expect(widthFor(900)).toBe(500);
    expect(widthFor(360)).toBe(360);
    expect(widthFor(380)).toBe(380);
    expect(widthFor(300)).toBe(320);
    // So a phone draws it at about the scale of a wrapped two-measure line: 1 unit a pixel.
    phone(true);
    expect(svgOf(drawLine(one)).getAttribute('viewBox')).toBe(`0 0 320 ${STAFF_ONLY_HEIGHT}`);
    expect(svgOf(drawLine(rhythm('4/4', 'w | w', B(2)))).getAttribute('viewBox')!.split(' ')[2]).toBe('320');
    delete (window as { matchMedia?: unknown }).matchMedia;
  });

  it('adds no room under a tab for counts, which sit between staff and tab', () => {
    const withTab = buildLine('4/4', 'w', ['x'], () => ({ position: { string: 1, fret: 3 } }));
    expect(lineLayout(withTab, { counts: true }).height).toBe(310);
    expect(lineLayout(withTab, { counts: false }).height).toBe(310);
    expect(lineLayout(rhythm('4/4', 'w', B(1)), { tab: false, counts: true }).height).toBe(STAFF_ONLY_HEIGHT + 30);
  });
});

describe('a rhythm drawn in an answer button', () => {
  const choice = (text: string) => render(<RhythmChoice line={rhythm('4/4', text, B(text.split(' ').filter(t => !t.includes('r')).length))} />).container;

  it('draws one measure on a staff without clef or time signature, every choice the same size', () => {
    for (const text of ['q 8 8 h', '8 8 8 8 8 8 8 8', 'hr q q', 'w']) {
      const c = choice(text);
      const svg = svgOf(c);
      expect(svg.getAttribute('viewBox')).toBe(`0 0 ${CHOICE_WIDTH} ${CHOICE_HEIGHT}`);
      // The button sizes it, so all four are as wide as each other.
      expect(svg.style.width).toBe('100%');
      expect(c.querySelectorAll('.vf-stave')).toHaveLength(1);
      expect(c.querySelectorAll('.vf-clef, .vf-timesignature')).toHaveLength(0);
      // Nothing is named here: the button is.
      expect(c.querySelector('[role="img"]')).toBeNull();
    }
  });

  it('beams eighths per beat, draws dots and ties, and keeps stems inside the drawing', () => {
    expect(choice('8 8 8 8 q q').querySelectorAll('.vf-beam')).toHaveLength(2);
    expect(choice('8r 8 q h').querySelectorAll('.vf-beam')).toHaveLength(0);
    const dotted = render(<RhythmChoice line={rhythm('4/4', 'qd 8 h~ 8 8', B(4))} />).container;
    expect([...dotted.querySelectorAll('svg path')].filter(p => /A/.test(p.getAttribute('d')!))).toHaveLength(1);
    expect(dotted.querySelectorAll('.vf-stavetie')).toHaveLength(1);
    // A4 is the highest note with stems up and B4 the lowest with stems down: the two reach furthest out.
    for (const key of ['e/4', 'a/4', 'b/4', 'c/5']) {
      const c = render(<RhythmChoice line={rhythm('4/4', '8 8 q h', Array<string>(4).fill(key))} />).container;
      const ysAll = [...c.querySelectorAll('.vf-stem path, .vf-beam path, .vf-notehead path')].flatMap(ys);
      expect(Math.min(...ysAll)).toBeGreaterThan(0);
      expect(Math.max(...ysAll)).toBeLessThan(CHOICE_HEIGHT);
    }
  });
});

describe('a slur in a line', () => {
  it('draws a curve between two different notes, besides any tie', () => {
    const line = rhythm('4/4', 'h h', ['g/4', 'a/4']);
    const plain = render(<MeasureNotation line={line} label="line" tab={false} width={240} />).container;
    const slurred = render(<MeasureNotation line={line} label="line" tab={false} width={240} slurs={[[0, 1]]} />).container;
    expect(paths(slurred)).toBeGreaterThan(paths(plain));
    expect(slurred.querySelectorAll('.vf-stavetie')).toHaveLength(0);
  });
});

describe('a line drawn without its bar lines, or without its time signature', () => {
  it('draws every value on one staff with its clef and signature and only the final bar line, beamed by its own beats', () => {
    const line = rhythm('3/4', 'q | q 8 8 q | h qr', B(6));
    line.pickup = true;
    const c = render(<MeasureNotation line={line} label="open" barLines={false} />).container;
    expect(c.querySelectorAll('.vf-stave')).toHaveLength(1);
    expect(c.querySelectorAll('.vf-clef')).toHaveLength(1);
    expect(c.querySelectorAll('.vf-timesignature')).toHaveLength(1);
    expect(c.querySelectorAll('.vf-barnote')).toHaveLength(0);
    expect(c.querySelectorAll('.vf-stavenote')).toHaveLength(7);
    // The pair on beat 2 of measure 2 shares one beam; nothing else is beamed.
    expect(c.querySelectorAll('.vf-beam')).toHaveLength(1);
    expect(c.querySelector('[role="img"]')!.getAttribute('aria-label')).toBe('open');
    // It never wraps, however narrow the room: a break would show where a bar line goes.
    phone(true);
    expect(render(<MeasureNotation line={line} label="open" barLines={false} />).container.querySelectorAll('.vf-stave')).toHaveLength(1);
    delete (window as { matchMedia?: unknown }).matchMedia;
  });

  it('beams a 6/8 pickup by where it falls, and keeps three eighths of a beat together', () => {
    const line = rhythm('6/8', '8 8 | 8 8 8 qd', B(6));
    line.pickup = true;
    const c = render(<MeasureNotation line={line} label="open" barLines={false} />).container;
    expect(c.querySelectorAll('.vf-beam')).toHaveLength(2);
  });

  it('puts a dashed box with a question mark where the time signature goes', () => {
    const line = rhythm('6/8', '8 8 8 qd | q 8 qd', B(7));
    const hidden = drawLine(line, { signature: false } as LineOptions);
    expect(hidden.querySelectorAll('.vf-timesignature')).toHaveLength(0);
    expect(texts(hidden)).toContain('?');
    const shown = drawLine(line);
    expect(shown.querySelectorAll('.vf-timesignature')).toHaveLength(1);
    expect(texts(shown)).not.toContain('?');
    // The box takes about the signature's room: the first note starts in about the same place.
    const firstX = (c: HTMLElement) => Math.min(...xsOf(c.querySelector('.vf-stavenote')!));
    expect(Math.abs(firstX(hidden) - firstX(shown))).toBeLessThan(12);
  });
});

describe('barrings drawn in answer buttons', () => {
  const line = rhythm('3/4', 'h q | q 8 8 q | qr q q | hd', B(9));
  const Q = 48;
  const slots = [3 * Q, 4 * Q, 6 * Q, 8 * Q, 9 * Q];
  const draw = (at: number[]) => render(<RhythmChoice line={line} bars={{ at, slots }} />).container;
  const visibleBars = (c: HTMLElement) => [...c.querySelectorAll('.vf-barnote')].filter(b => b.getAttribute('fill') !== 'transparent'
    && !b.querySelector('[fill="transparent"]')).length;

  it('draws the same values with bar lines only where the barring puts them', () => {
    const right = draw([3 * Q, 6 * Q, 9 * Q]);
    const wrong = draw([4 * Q, 8 * Q]);
    expect(right.querySelectorAll('.vf-barnote')).toHaveLength(slots.length);
    expect(visibleBars(right)).toBe(3);
    expect(visibleBars(wrong)).toBe(2);
    expect(right.querySelectorAll('.vf-clef, .vf-timesignature')).toHaveLength(0);
    // Every value at the same place in both, so the eye compares bar lines only.
    const noteXs = (c: HTMLElement) => [...c.querySelectorAll('.vf-stavenote')].map(n => Math.min(...xsOf(n)).toFixed(1));
    expect(noteXs(right)).toEqual(noteXs(wrong));
    expect(svgOf(right).getAttribute('viewBox')).toBe(svgOf(wrong).getAttribute('viewBox'));
    expect(right.querySelectorAll('.vf-beam')).toHaveLength(1);
  });

  it('draws a line of several measures with its own bar lines when no barring is given', () => {
    const c = render(<RhythmChoice line={line} />).container;
    expect(c.querySelectorAll('.vf-barnote')).toHaveLength(3);
    expect(visibleBars(c)).toBe(3);
  });
});

describe('a line drawn at an open line’s width', () => {
  it('shares the width by the values and counts when asked, so a busy measure keeps room for its counts', () => {
    const line = rhythm('3/4', 'hd | q 8 8 q | q qr q | hd', B(8));
    const widths = (spacing?: 'values') => {
      const c = render(<MeasureNotation line={line} label="line" tab={false} counts width={560} spacing={spacing} />).container;
      // Each measure's stave: its five lines run from its left edge to its right.
      return [...c.querySelectorAll('.vf-stave')].map(stave => {
        const xs = xsOf(stave);
        return Math.max(...xs) - Math.min(...xs);
      });
    };
    // The busy second measure against the last, a dotted half (the first also holds the clef and signature).
    const spaced = widths('values');
    expect(spaced[1]).toBeGreaterThan(1.5 * spaced[3]);
    // By default the measures keep their natural widths, as every other line in the app does.
    const plain = widths();
    expect(Math.abs(plain[1] - plain[3])).toBeLessThan(5);
  });
});

describe('key signatures and signs drawn with VexFlow', () => {
  const place = (pitch: string) => ({ pitch });
  const keyed = (key: KeyId, rhythm: string, pitches: string[]) => buildLine('4/4', rhythm, pitches, place, { key });
  // VexFlow draws a note's sign inside its notehead group, after the head.
  const signs = (c: HTMLElement) => c.querySelectorAll('.vf-notehead path').length - c.querySelectorAll('.vf-notehead').length;
  /** The places in the line of the notes drawn with a sign. */
  const signedAt = (c: HTMLElement) => [...c.querySelectorAll('.vf-stavenote')]
    .flatMap((n, i) => (n.querySelectorAll('.vf-notehead path').length > n.querySelectorAll('.vf-notehead').length ? [i] : []));
  const signatures = (c: HTMLElement) => [...c.querySelectorAll('.vf-keysignature')].map(g => g.querySelectorAll('path').length);

  it('draws a signature after the clef, and the note as given', () => {
    const { container } = render(<Staff noteVexKey="f/4" signature="A" label="s" />);
    expect(signatures(container)).toEqual([3]);
    expect(signs(container)).toBe(0);
    const plain = render(<Staff noteVexKey="f/4" />).container;
    // The note stays on its line or space, moved right by the signature.
    const head = (c: HTMLElement) => start(c.querySelector('.vf-notehead path')!);
    expect(head(container)[1]).toBe(head(plain)[1]);
    expect(head(container)[0]).toBeGreaterThan(head(plain)[0]);
    expect(signatures(render(<Staff signature="Bb" />).container)).toEqual([2]);
  });

  it('repeats the signature on every line of a wrapped drawing and signs only the notes that need it', () => {
    const line = keyed('D', 'q q q q | q q h', ['f#/4', 'f/4', 'f/4', 'c#/5', 'f#/4', 'c/5', 'c/5']);
    const wide = render(<MeasureNotation line={line} label="l" tab={false} available={900} />).container;
    expect(signatures(wide)).toEqual([2]);
    // One natural in each measure; everything else is in the signature or still in force.
    expect(signs(wide)).toBe(2);
    expect(signedAt(wide)).toEqual([1, 5]);
    const phone = render(<MeasureNotation line={line} label="l" tab={false} available={320} />).container;
    expect(signatures(phone)).toEqual([2, 2]);
    expect(signedAt(phone)).toEqual([1, 5]);
  });

  it('draws every sign of a line without a key on its own note, and no signature', () => {
    const line = buildLine('4/4', 'q q h', ['f#/4', 'f#/4', 'g/4'], place);
    const { container } = render(<MeasureNotation line={line} label="l" tab={false} />);
    expect(signatures(container)).toEqual([]);
    // Without a key every sharp is on its note.
    expect(signs(container)).toBe(2);
    expect(signedAt(container)).toEqual([0, 1]);
    const inC = render(<MeasureNotation line={{ ...line, key: 'C' }} label="l" tab={false} />).container;
    expect(signs(inC)).toBe(1);
    expect(signedAt(inC)).toEqual([0]);
  });

  it('writes the notes’ names under the staff, in the room the counts would take', () => {
    const line = keyed('G', 'q q h', ['f#/4', 'g/4', 'f/4']);
    const named = render(<MeasureNotation line={line} label="l" tab={false} names={['F♯', 'G', 'F']} highlightIndex={2} />).container;
    expect(texts(named)).toEqual(['F♯', 'G', 'F']);
    const lit = [...named.querySelectorAll('svg text')].filter(t => t.getAttribute('fill') === INK.highlight);
    expect(lit.map(t => t.textContent)).toEqual(['F']);
    const room = render(<MeasureNotation line={line} label="l" tab={false} countRoom highlightIndex={2} />).container;
    expect(svgOf(room).getAttribute('viewBox')).toBe(svgOf(named).getAttribute('viewBox'));
    const heads = (c: HTMLElement) => [...c.querySelectorAll('.vf-notehead path')].map(p => start(p).join());
    expect(heads(room)).toEqual(heads(named));
  });

  it('keeps the names clear of a ring or a natural on a very low note, on a wrapped line', () => {
    const line = keyed('G', 'q q q q | h h', ['a/3', 'f/3', 'g/3', 'a/3', 'f#/3', 'g/3']);
    const { systems } = lineLayout(line, { available: 320, tab: false, counts: true });
    expect(systems).toHaveLength(2);
    for (const { staffY, countsY } of systems) {
      // F3 is 70 units under the top line, which is 40 under the staff's y; a natural reaches 14 below its note (a ring
      // 11), and an accented name 13 above its baseline.
      expect(countsY - 13).toBeGreaterThanOrEqual(staffY + 40 + 70 + 14);
    }
  });

  it('puts a reminder in parentheses', () => {
    const line = keyed('C', 'h h | w', ['f#/4', 'g/4', 'f/4']);
    (line.measures[1][0] as NoteEvent).courtesy = true;
    const { container } = render(<MeasureNotation line={line} label="l" tab={false} available={900} />);
    // The sharp, then the natural between its two parentheses.
    expect(signs(container)).toBe(4);
  });
});
