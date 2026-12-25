import { Accidental, Formatter, Renderer, Stave, StaveNote, TabStave, Voice } from 'vexflow/bravura';
import { drawnSigns, KEY_SIGNATURES, type KeyId } from '../music/keys';
import { staffStep } from '../music/staff-place';
import { countMarks, eventTicks, isRest, TICKS_PER_QUARTER, writtenKey, type Measure, type RhythmEvent, type RhythmLine } from '../music/timing';

// Notation is drawn in the app's own colours instead of on a paper card
// (docs/design/REDESIGN.md, section 10): lines a step quieter than the
// fretboard strings, glyphs in the text colour, a highlighted note in the
// accent with a ring, numbers and string names in the muted colour.
export const INK = {
  line: 'var(--staff-line)',
  glyph: 'var(--fg)',
  highlight: 'var(--accent)',
  halo: 'var(--accent-soft)',
  label: 'var(--fg-2)',
  muted: 'var(--muted)',
};
export const READOUT_FONT = "Bahnschrift, 'Segoe UI Variable Display', 'Segoe UI', system-ui, sans-serif";
export const TEXT_FONT = "'Segoe UI Variable Text', 'Segoe UI', system-ui, sans-serif";
/** Tab numbers, in the readout face. */
export const TAB_FONT = `11pt ${READOUT_FONT}`;
/** Octave signs, in the italic serif engravers use for them. */
const OTTAVA_FONT = "Georgia, 'Times New Roman', serif";

export type DrawingContext = ReturnType<Renderer['getContext']>;

// The colour behind the drawing: the first ancestor with an opaque background.
// It is a snapshot, so components that draw redraw on usePaletteVersion().
function backgroundBehind(el: HTMLElement): string {
  for (let node: HTMLElement | null = el; node; node = node.parentElement) {
    const color = getComputedStyle(node).backgroundColor;
    const alpha = color.match(/rgba\([^)]*,\s*([\d.]+)\)/);
    if (color && color !== 'transparent' && (!alpha || Number(alpha[1]) === 1)) return color;
  }
  return 'var(--bg)';
}

/** A fresh SVG drawing in `el`, with the ink colours set. */
export function startDrawing(el: HTMLDivElement, width: number, height: number): DrawingContext {
  el.innerHTML = '';
  const renderer = new Renderer(el, Renderer.Backends.SVG);
  renderer.resize(width, height);
  const ctx = renderer.getContext();
  // Tab numbers clear a box behind themselves so they read over the line.
  ctx.setBackgroundFillStyle(backgroundBehind(el));
  ctx.setFillStyle(INK.glyph);
  ctx.setStrokeStyle(INK.glyph);
  return ctx;
}

/** Lines and barlines in the line colour; clefs and time signatures in the glyph colour. */
export function styleStave<T extends Stave>(stave: T): T {
  stave.setStyle({ strokeStyle: INK.line, fillStyle: INK.line });
  stave.setDefaultLedgerLineStyle({ strokeStyle: INK.glyph, fillStyle: INK.glyph });
  for (const modifier of stave.getModifiers()) {
    const color = modifier.getCategory() === 'Barline' ? INK.line : INK.glyph;
    modifier.setStyle({ strokeStyle: color, fillStyle: color });
  }
  return stave;
}

/**
 * Scales the finished drawing with CSS, so VexFlow's layout is untouched:
 * the surrounding layout sets `--notation-scale`, and the drawing never grows
 * wider than its container.
 */
export function fitDrawing(el: HTMLDivElement, width: number, height: number) {
  const svg = el.querySelector('svg');
  if (!svg) return;
  svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
  svg.removeAttribute('width');
  svg.removeAttribute('height');
  svg.style.width = `calc(${width}px * var(--notation-scale, 1))`;
  svg.style.height = 'auto';
}

/** A note in the glyph colour, or the accent when highlighted; `courtesy` puts its accidental in parentheses. */
export function inkNote(clef: string, vexKey: string, highlighted = false, duration = 'w', courtesy = false): StaveNote {
  const note = new StaveNote({ clef, keys: [vexKey], duration, auto_stem: true });
  const accidental = vexKey.split('/')[0].slice(1);
  if (accidental) {
    const sign = new Accidental(accidental);
    if (courtesy) sign.setAsCautionary();
    note.addModifier(sign, 0);
  }
  const color = highlighted ? INK.highlight : INK.glyph;
  note.setStyle({ fillStyle: color, strokeStyle: color });
  note.setLedgerLineStyle({ fillStyle: color, strokeStyle: color });
  return note;
}

// A soft ring behind a highlighted notehead, so the highlight never relies on colour alone.
export function drawHalo(ctx: DrawingContext, note: StaveNote) {
  const x = (note.getNoteHeadBeginX() + note.getNoteHeadEndX()) / 2;
  const y = note.getYs()[0];
  ctx.save();
  ctx.setFillStyle(INK.halo);
  ctx.setStrokeStyle(INK.highlight);
  ctx.setLineWidth(1.5);
  ctx.beginPath();
  ctx.arc(x, y, 10.5, 0, Math.PI * 2, false);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

/** Formats whole notes on a stave and draws them, with rings behind the highlighted ones. */
export function drawNotes(ctx: DrawingContext, stave: Stave, notes: StaveNote[], highlighted: boolean[] = []) {
  const voice = new Voice({ num_beats: 4, beat_value: 4 }).setMode(Voice.Mode.SOFT).addTickables(notes);
  new Formatter().joinVoices([voice]).formatToStave([voice], stave);
  voice.setStave(stave);
  notes.forEach(note => note.setStave(stave));
  notes.forEach((note, i) => { if (highlighted[i]) drawHalo(ctx, note); });
  voice.draw(ctx, stave);
}

// The baseline of octave signs: above the staff, and above any of the notes that climbs higher.
const signY = (stave: Stave, notes: StaveNote[]) =>
  Math.min(stave.getYForLine(0) - 12, ...notes.flatMap(n => n.getYs()).map(y => y - 14));

/**
 * An 8va bracket over notes: an italic "8" with a raised "va" at the first
 * note, then a dashed line to `endX` that turns down at its end, where the
 * octave sign stops. Drawn by hand: VexFlow's TextBracket cannot start and
 * end on one note, and draws in its own colours.
 */
export function drawOttava(ctx: DrawingContext, stave: Stave, notes: StaveNote[], endX: number) {
  const x = notes[0].getNoteHeadBeginX() - 4;
  const y = signY(stave, notes);
  ctx.save();
  ctx.setFillStyle(INK.glyph);
  ctx.setStrokeStyle(INK.glyph);
  ctx.setFont(OTTAVA_FONT, 17, 700, 'italic');
  ctx.fillText('8', x, y);
  const eight = ctx.measureText('8').width;
  ctx.setFont(OTTAVA_FONT, 12, 700, 'italic');
  ctx.fillText('va', x + eight + 1, y - 6);
  const lineX = x + eight + ctx.measureText('va').width + 6;
  const lineY = y - 6;
  ctx.setLineWidth(1.2);
  for (let dashX = lineX; dashX < endX; dashX += 9) {
    ctx.beginPath();
    ctx.moveTo(dashX, lineY);
    ctx.lineTo(Math.min(dashX + 5, endX), lineY);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(endX, lineY);
  ctx.lineTo(endX, lineY + 9);
  ctx.stroke();
  ctx.restore();
}

/** "loco" over a note: from here on, play as written. */
export function drawLoco(ctx: DrawingContext, stave: Stave, note: StaveNote) {
  ctx.save();
  ctx.setFillStyle(INK.glyph);
  ctx.setFont(OTTAVA_FONT, 13, 400, 'italic');
  ctx.fillText('loco', note.getNoteHeadBeginX() - 4, signY(stave, [note]) - 4);
  ctx.restore();
}

/** How far above the staff's top line the swing mark's baseline sits, and how tall the mark is. */
export const SWING_ABOVE = 34;
const SWING_HEIGHT = 20;

/**
 * The swing mark as charts print it: "Swing", then a pair of eighths = a
 * quarter and an eighth under a 3. Drawn by hand, since VexFlow's tempo mark
 * holds single notes only. `x`, `y`: where the word's baseline starts.
 */
export function drawSwingMark(ctx: DrawingContext, x: number, y: number) {
  ctx.save();
  ctx.setFillStyle(INK.glyph);
  ctx.setStrokeStyle(INK.glyph);
  ctx.setFont(TEXT_FONT, 14, 700);
  ctx.fillText('Swing', x, y);
  let at = x + ctx.measureText('Swing').width + 9;
  ctx.setFont(TEXT_FONT, 14, 400);
  const word = (text: string, gap: number) => { ctx.fillText(text, at, y); at += ctx.measureText(text).width + gap; };
  ctx.setLineWidth(1.2);
  const line = (x1: number, y1: number, x2: number, y2: number) => { ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); };
  /** A small note with its stem; returns where the stem is. */
  const note = () => {
    ctx.beginPath();
    ctx.arc(at + 3, y - 2, 3, 0, Math.PI * 2, false);
    ctx.fill();
    line(at + 5.6, y - 3, at + 5.6, y - 15);
    return at + 5.6;
  };
  word('(', 1);
  const first = note();
  at += 11;
  const second = note();
  ctx.fillRect(first - 0.6, y - 16, second - first + 1.2, 2.6);
  at += 11;
  word('=', 6);
  const long = note();
  at += 13;
  const short = note();
  ctx.beginPath();
  ctx.moveTo(short, y - 15);
  ctx.bezierCurveTo(short + 1, y - 11, short + 6, y - 10, short + 4, y - 5);
  ctx.stroke();
  // The 3, in a gap of its bracket.
  const middle = (long + short) / 2 - 1;
  line(long - 5, y - 18, long - 5, y - 21);
  line(long - 5, y - 21, middle - 5, y - 21);
  line(middle + 5, y - 21, short + 3, y - 21);
  line(short + 3, y - 21, short + 3, y - 18);
  ctx.setFont(OTTAVA_FONT, 11, 700, 'italic');
  ctx.fillText('3', middle - ctx.measureText('3').width / 2, y - 17);
  ctx.setFont(TEXT_FONT, 14, 400);
  at = short + 9;
  word(')', 0);
  ctx.restore();
}

/** The swing mark in a word, as some charts print it: for a staff too small for the whole mark, such as an answer's. */
export function drawSwingWord(ctx: DrawingContext, x: number, y: number) {
  ctx.save();
  ctx.setFillStyle(INK.glyph);
  ctx.setFont(TEXT_FONT, 13, 700);
  ctx.fillText('Swing', x, y);
  ctx.restore();
}

/** The height of a measure drawn on the staff alone, with room for three ledger lines below it. */
export const STAFF_ONLY_HEIGHT = 165;

/** Room at the left of a tab stave for the string names. */
export const STRING_NAMES_WIDTH = 32;

/** Hides a tab stave's own lines; `drawStrings` draws them like the neck instead. */
export function hideTabLines(stave: TabStave) {
  stave.setConfigForLines(Array.from({ length: 6 }, () => ({ visible: false })));
}

/**
 * The six tab lines drawn like the fretboard's strings: thicker towards the
 * 6th string, named at the left (string 1 on top, as on the neck), and the
 * string being played lit in the accent.
 */
export function drawStrings(ctx: DrawingContext, stave: TabStave, names: readonly string[], lit?: number) {
  const x1 = stave.getX();
  const x2 = x1 + stave.getWidth();
  for (let s = 0; s < 6; s++) {
    const y = stave.getYForLine(s);
    const on = s === lit;
    const color = on ? INK.highlight : INK.muted;
    ctx.save();
    ctx.setStrokeStyle(color);
    ctx.setLineWidth(on ? 3 : 1 + s * 0.3);
    ctx.beginPath();
    ctx.moveTo(x1, y);
    ctx.lineTo(x2, y);
    ctx.stroke();
    ctx.setFont(READOUT_FONT, 11, 600);
    ctx.setFillStyle(color);
    ctx.fillText(names[s], x1 - 9 - ctx.measureText(names[s]).width, y + 3.5);
    ctx.restore();
  }
}

// Lines of measures (MeasureNotation's line mode) ------------------------------

/** The height of a measure drawn with its tab. */
export const STAFF_AND_TAB_HEIGHT = 310;
/** The narrowest a line of measures is drawn; a phone's line is about this wide. */
const MIN_LINE_WIDTH = 320;
/** The room the counts take under the staff of a one-line drawing. */
export const COUNT_ROOM = 30;
/** Room for the clef, and for the time signature on the first line, at the start of a line. */
export const CLEF_ROOM = 45;
export const SIGNATURE_ROOM = 30;
/** Room for a key signature, on every line of a drawing: its signs, and air after them. */
export const keyRoom = (key?: KeyId) => {
  const count = key ? KEY_SIGNATURES[key].letters.length : 0;
  return count ? count * 11 + 8 : 0;
};
/** Room a sign takes before its note, where a line writes its signs one by one. */
const SIGN_ROOM = 12;
/** Room after the clef for a tie coming from the line before. */
export const TIED_IN_ROOM = 26;
/** A line of measures may be drawn down to this share of its natural width before it wraps. */
const MIN_SHRINK = 0.85;
// A one-line drawing puts its staff and tab where the single measure does.
const STAFF_Y = 25;
const TAB_Y = 180;
// In a wrapped drawing each line is as tall as its content: the clef reaches about this far beyond the staff.
const CLEF_ABOVE = 16;
const CLEF_BELOW = 24;
const LINE_PAD = 6;
// Distances from a staff's y to its top and bottom lines, and between lines and steps.
const TOP_LINE = 40;
const STAFF_HEIGHT = 40;
const STEM = 35;
/** Room for a triplet's 3 beyond the stems, clear of the counts under it. */
const TRIPLET_ROOM = 22;

const hasTab = (line: RhythmLine, tab: boolean) => tab && line.measures.flat().every(e => isRest(e) || !!e.position);

/**
 * How wide each measure of a line is drawn when the measures share a line: a line with a key makes room for its signs,
 * also for one left out as the question, so the feedback that draws it can replace the question in place.
 */
export function measureWidths(line: RhythmLine): number[] {
  const signed = { ...line, measures: line.measures.map(m => m.map(e => (isRest(e) ? e : { ...e, unsigned: undefined }))) };
  const signs = line.key ? drawnSigns(signed) : [];
  let at = 0;
  return line.measures.map((measure, m) => {
    const written = signs.slice(at, at + measure.length).reduce((sum, s) => sum + (s.sign ? (s.courtesy ? 2 : 1) : 0), 0);
    at += measure.length;
    return contentWidth(measure, !!line.pickup && m === 0) + SIGN_ROOM * written;
  });
}

/**
 * Sixteenths, triplets and dotted eighths: the timing model's groups beam a measure with any of them, and it is
 * spaced by time. VexFlow beams and spaces the plainer measures, as it always did.
 */
export const isFineValue = (event: RhythmEvent) =>
  !!event.triplet || event.duration === '16' || (event.duration === '8' && !!event.dot);

/** The least room a value of a fine measure takes: for itself, and more by its length, since the counts under a long note need it. */
export const valueRoom = (event: RhythmEvent) => (event.triplet ? 25 : 15) + eventTicks(event) / 4;

/** How wide a measure's notes are drawn when the measures share a line. */
export function contentWidth(measure: Measure, pickup: boolean) {
  if (measure.some(isFineValue)) return Math.max(pickup ? 0 : 240, 20 + 1.2 * measure.reduce((sum, e) => sum + valueRoom(e), 0));
  if (pickup) return 50 + 45 * measure.length;
  return Math.min(420, 260 + 30 * Math.max(0, measure.length - 4));
}

/**
 * The width of a line drawn as one run of values on one staff, with no bar
 * lines before the final one: room for the clef and time signature, and for
 * each value by its length, so a long note takes more room than a short one
 * as on a printed line. It never wraps (a break would show where a bar line
 * goes), so it is kept short.
 */
export function openLineWidth(line: RhythmLine) {
  return Math.round(10 + CLEF_ROOM + SIGNATURE_ROOM + 8 + measureRooms(line).reduce((sum, room) => sum + room, 0) + 30);
}

/** The room a measure's values take in a line without bar lines: each by its length, as a printed line spaces them. */
export function valuesRoom(measure: Measure) {
  return measure.reduce((sum, e) => sum + 30 + 12 * Math.min(4, eventTicks(e) / TICKS_PER_QUARTER), 0);
}

/**
 * The room each measure of an open line takes: what its values need, or what the counts drawn under it in the
 * feedback need (a count about every 24 units), whichever is more. The line drawn again with its bar lines and
 * counts shares its width the same way, so a busy measure and a long held note both keep their counts apart.
 */
export function measureRooms(line: RhythmLine): number[] {
  const marks = countMarks(line, 'en');
  return line.measures.map((measure, m) => Math.max(valuesRoom(measure), 24 * marks.filter(k => k.measure === m).length + 16));
}

/** One line of a drawing: its measures, where it sits, and where its staff, tab and counts go. */
export interface LineSystem {
  measures: number[];
  /** The top of the line's band. */
  y: number;
  height: number;
  /** The y of the line's staff (VexFlow's, a space above the top line) and of its tab. */
  staffY: number;
  tabY: number;
  /** The baseline of the counts under the staff. */
  countsY: number;
}

export interface LineLayout {
  width: number;
  height: number;
  systems: LineSystem[];
  /** Whether tab is drawn: asked for, and every note has a place on the neck. */
  tab: boolean;
}

/** A measure that opens with a note tied over from the one before needs room after the clef for the tie's end. */
const tiedIn = (line: RhythmLine, m: number) => {
  const previous = line.measures[m - 1];
  const last = previous?.[previous.length - 1];
  return !!last && !isRest(last) && !!last.tie;
};

/**
 * How far a wrapped line reaches above and below its staff. In a line with a key the names go right under it, so a
 * note counts with the ring or the natural sign it may have, which are taller than its head.
 */
function reach(line: RhythmLine, measures: number[]) {
  const half = line.key ? 14 : 7;
  // The swing mark stands above the first line.
  let above = line.swing && measures[0] === 0 ? SWING_ABOVE + SWING_HEIGHT : CLEF_ABOVE;
  let below = CLEF_BELOW;
  for (const m of measures) {
    for (const event of line.measures[m]) {
      if (isRest(event)) continue;
      const key = writtenKey(event);
      const y = (8 - staffStep(key)) * 5; // from the top line down
      const stemUp = staffStep(key) < 4;
      const stem = event.duration === 'w' ? 0 : STEM + (event.duration === '8' || event.duration === '16' ? 4 : 0) + (event.triplet ? TRIPLET_ROOM : 0);
      const top = Math.min(y - half, stemUp ? y - stem : y);
      const bottom = Math.max(y + half, stemUp ? y : y + stem);
      above = Math.max(above, -top);
      below = Math.max(below, bottom - STAFF_HEIGHT);
    }
  }
  return { above, below };
}

/**
 * Where a line of measures is drawn. All measures share one line when they
 * fit in `available` units (drawn down to 85 %); otherwise they wrap, as many
 * per line as fit, at least one. One line keeps the single measure's size
 * (500 units for one measure); wrapped lines are as tall as their content, so
 * the staves of one exercise stay close together. Counts (or the notes' names)
 * add room under the staff (between staff and tab when there is tab).
 */
export function lineLayout(line: RhythmLine, { available, tab = true, counts = false, width }: {
  available?: number; tab?: boolean; counts?: boolean; width?: number;
} = {}): LineLayout {
  const withTab = hasTab(line, tab);
  const left = withTab ? STRING_NAMES_WIDTH : 10;
  const header = (m: number) => CLEF_ROOM + keyRoom(line.key) + (m === 0 ? SIGNATURE_ROOM : 0) + (m > 0 && tiedIn(line, m) ? TIED_IN_ROOM : 0);
  const content = measureWidths(line);
  const natural = (measures: number[]) => left + header(measures[0]) + measures.reduce((sum, m) => sum + content[m], 0) + 10;
  const all = line.measures.map((_, m) => m);
  const oneLine = width !== undefined || available === undefined || natural(all) <= available / MIN_SHRINK;

  let groups: number[][] = [all];
  let drawingWidth: number;
  if (oneLine) {
    // A single measure keeps the single measure's 500 units where there is room, and takes the room there is on
    // a phone (never under 320), so its staff is drawn at about the size of a wrapped line's.
    // A measure of sixteenths or triplets that needs more is drawn wider and scaled down, as a line of measures is.
    const single = line.measures.length === 1 && !line.pickup;
    const needed = line.measures[0].some(isFineValue) ? natural(all) : 0;
    const singleWidth = available === undefined ? 500
      : Math.max(MIN_LINE_WIDTH, Math.min(500, available), Math.min(needed, available / MIN_SHRINK));
    drawingWidth = width ?? (single ? singleWidth : natural(all));
  } else {
    groups = [];
    for (const m of all) {
      const last = groups[groups.length - 1];
      // A pickup never sits alone on a line: it leads into the measure after it.
      const afterPickup = !!line.pickup && last?.length === 1 && last[0] === 0;
      if (last && (afterPickup || natural([...last, m]) <= available! / MIN_SHRINK)) last.push(m);
      else groups.push([m]);
    }
    drawingWidth = Math.max(MIN_LINE_WIDTH, Math.min(available!, Math.max(...groups.map(natural)) / MIN_SHRINK));
  }

  const systems: LineSystem[] = [];
  let y = 0;
  for (const measures of groups) {
    let height: number;
    let staffY: number;
    let countsY: number;
    if (withTab) {
      // The counts sit between the staff and the tab.
      height = STAFF_AND_TAB_HEIGHT;
      staffY = y + STAFF_Y;
      countsY = staffY + TOP_LINE + STAFF_HEIGHT + 63;
    } else if (groups.length === 1) {
      height = STAFF_ONLY_HEIGHT + (counts ? COUNT_ROOM : 0);
      staffY = y + STAFF_Y;
      countsY = staffY + TOP_LINE + STAFF_HEIGHT + 63;
    } else {
      const { above, below } = reach(line, measures);
      staffY = y + LINE_PAD + above - TOP_LINE;
      const bottomLine = staffY + TOP_LINE + STAFF_HEIGHT;
      countsY = bottomLine + Math.max(28, below + 16);
      height = (counts ? countsY + 8 : bottomLine + below + LINE_PAD) - y;
    }
    systems.push({ measures, y, height, staffY, tabY: y + TAB_Y, countsY });
    y += height;
  }
  return { width: drawingWidth, height: y, systems, tab: withTab };
}
