import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react';
import {
  BarNote, Barline, Beam, Curve, Dot, Formatter, Fraction, Stave, StaveNote, StaveTie, StemmableNote, TabNote, TabStave, Tuplet, Voice, type Tickable,
} from 'vexflow/bravura';
import { useI18n } from '../hooks/useI18n';
import { useMediaQuery } from '../hooks/useMediaQuery';
import { writtenVexKey } from '../music/guitar';
import { drawnSigns, splitKey, type DrawnSign } from '../music/keys';
import type { MeasureNote } from '../music/measure';
import {
  beamGroups, countMarks, eventTicks, isMeasureRest, isRest, lineTicks, markText, METERS, placeEvents, TICKS_PER_QUARTER, tripletsOf, writtenKey,
  type NoteEvent, type PlacedEvent, type RhythmEvent, type RhythmLine,
} from '../music/timing';
import {
  CLEF_ROOM, drawHalo, drawLoco, drawOttava, drawStrings, drawSwingMark, drawSwingWord, fitDrawing, hideTabLines, INK, inkNote, keyRoom, lineLayout,
  openLineWidth, READOUT_FONT, SIGNATURE_ROOM, STAFF_AND_TAB_HEIGHT, STAFF_ONLY_HEIGHT, startDrawing, STRING_NAMES_WIDTH, styleStave, SWING_ABOVE, TAB_FONT,
  TIED_IN_ROOM, isFineValue, measureRooms, measureWidths, valueRoom, type DrawingContext, type LineLayout,
} from './notation';
import { useStringNames } from './useStringNames';
import { usePaletteVersion } from '../theme/useTheme';

interface SingleMeasureProps {
  notes: MeasureNote[];
  label: string;
  /** A note to point at: ringed on the staff, its number and string lit in the tab. */
  highlightIndex?: number;
  /** False draws the staff alone, shorter, when a tab would give the answer away. */
  tab?: boolean;
  /** Notes `from`–`to` under an 8va bracket; a note after it is marked "loco". */
  ottava?: { from: number; to: number };
  line?: never;
}

interface LineProps {
  /** Measures in a meter, with rests, dots, ties and a pickup. */
  line: RhythmLine;
  label: string;
  /** A note or rest to point at, by its place in the line: ringed, in the accent. */
  highlightIndex?: number;
  /** Tab under the staff when every note has a place on the neck (default); false draws the staff alone. */
  tab?: boolean;
  /** An event, by its place in the line, drawn as a dashed box with a question mark instead of its glyph. */
  placeholder?: number;
  /** The counts written under the staff: silent ones in parentheses. */
  counts?: boolean;
  /** What each event is called, by its place in the line, written under the staff where the counts would be ('' for none). */
  names?: readonly string[];
  /** Keep the room the counts or names take without drawing them, so a drawing with them can replace this one in place. */
  countRoom?: boolean;
  /**
   * The drawing units to lay the line out in. The two-pane quiz passes its pane's room, since the box
   * around the drawing there is shrink-wrapped; elsewhere the container is measured.
   */
  available?: number;
  /** The drawing's width when the measures share one line. */
  width?: number;
  /** Slurs, each from one note to another by their places in the line: a curve between different pitches. */
  slurs?: [number, number][];
  /**
   * False draws every value on one staff in one run, with no bar lines before the final one (it never wraps):
   * where the bar lines go is the question. Rings, boxes, counts and tab are not drawn then.
   */
  barLines?: boolean;
  /** False draws a dashed box with a question mark in place of the time signature: the meter is the question. */
  signature?: boolean;
  /**
   * How a line on one system shares its width among its measures: by their natural widths (the default), or as a
   * line without bar lines spaces them (by their values and their counts, see measureRooms), so a line drawn at an
   * open line's width keeps its notes about where the open line had them and neither a busy measure nor a long
   * held note crowds its counts.
   */
  spacing?: 'measures' | 'values';
  notes?: never;
  ottava?: never;
}

type Props = SingleMeasureProps | LineProps;

/**
 * Written guitar notation of a measure, with rhythmic tab below unless `tab`
 * is false. `notes` draws one complete 4/4 measure; `line` draws measures of
 * any meter, one per line on phones and side by side when there is room.
 */
export function MeasureNotation(props: Props) {
  if (!props.line) return <SingleMeasure {...props} />;
  return props.barLines === false ? <OpenLineNotation {...props} /> : <LineNotation {...props} />;
}

const HEIGHT = STAFF_AND_TAB_HEIGHT;

/** A complete 4/4 measure, with matching rhythmic tab below written guitar notation. */
function SingleMeasure({ notes, label, highlightIndex, tab: withTab = true, ottava }: SingleMeasureProps) {
  const ref = useRef<HTMLDivElement>(null);
  const width = useMediaQuery('(max-width: 480px)') ? 320 : 500;
  const height = withTab ? HEIGHT : STAFF_ONLY_HEIGHT;
  const names = useStringNames().join('|');
  // Timers and inline lesson arrays must not trigger another VexFlow render.
  const content = JSON.stringify(notes);

  // startDrawing copies the colour behind the drawing, so draw again after a theme change.
  const palette = usePaletteVersion();
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const items: MeasureNote[] = JSON.parse(content);
    const ctx = startDrawing(el, width, height);
    // Without a tab there are no string names to make room for.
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
    // The ring goes behind the notehead, so it is drawn before the notes.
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
  }, [content, width, height, withTab, highlightIndex, names, palette, ottava?.from, ottava?.to]);

  return <div className="vex-stave vex-measure" role="img" aria-label={label} ref={ref} />;
}



// Lines of measures (Module 5's rhythm topics).

/** Room after the time signature before the first value. */
const SIGNATURE_GAP = 8;
/** How much farther from its note a ringed note's dot is drawn, so that the ring does not run into it. */
export const RING_CLEAR = 4;
/** The room a hidden time signature's box takes after the clef: about what the signature would. */
const SIGNATURE_BOX = 26;

const durationCode = (event: RhythmEvent) => `${event.duration}${event.dot ? 'd' : ''}`;
// A whole rest hangs from the 4th line; the others sit on or around the middle line.
const restKey = (event: RhythmEvent) => (event.duration === 'w' ? 'd/5' : 'b/4');
/** What is drawn for a note: its own sharp or flat, or, in a line with a key, the sign it needs there (see drawnSigns). */
function noteKey(event: NoteEvent, drawn?: DrawnSign) {
  if (!drawn) return writtenKey(event);
  return splitKey(writtenKey(event)).place.replace('/', `${drawn.sign}/`);
}

/**
 * A value hidden behind the "?" box is drawn as an invisible quarter rest, so
 * neither its beam nor the room it takes gives the missing value away. A whole
 * measure of silence stays a centered whole rest: the box sits in the middle.
 */
const PLACEHOLDER: RhythmEvent = { duration: 'q', rest: true };
const hiddenAs = (event: RhythmEvent, wholeMeasure: boolean) => (wholeMeasure ? event : PLACEHOLDER);

function staffTickable(event: RhythmEvent, { highlighted, hidden, wholeMeasure, drawn }: {
  highlighted: boolean; hidden: boolean; wholeMeasure: boolean; drawn?: DrawnSign;
}): StaveNote {
  const shown = hidden ? hiddenAs(event, wholeMeasure) : event;
  const color = hidden ? 'transparent' : highlighted ? INK.highlight : INK.glyph;
  const note = isRest(shown)
    ? new StaveNote({ clef: 'treble', keys: [restKey(shown)], duration: `${durationCode(shown)}r` })
    : inkNote('treble', noteKey(shown, drawn), highlighted, durationCode(shown), drawn?.courtesy);
  if (hidden || isRest(shown)) note.setStyle({ fillStyle: color, strokeStyle: color });
  if (shown.dot) {
    Dot.buildAndAttach([note], { all: true });
    Dot.getDots(note).forEach(dot => dot.setStyle({ fillStyle: color, strokeStyle: color }));
  }
  if (wholeMeasure) note.setCenterAlignment(true);
  return note;
}

function tabTickable(event: RhythmEvent, { highlighted, tiedOver, hidden, wholeMeasure }: {
  highlighted: boolean; tiedOver: boolean; hidden: boolean; wholeMeasure: boolean;
}): Tickable {
  const shown = hidden ? hiddenAs(event, wholeMeasure) : event;
  if (isRest(shown) || !shown.position) {
    // Rests take their time in the tab without a sign of their own; the staff shows them.
    const rest = new StaveNote({ clef: 'treble', keys: ['b/4'], duration: `${durationCode(shown)}r` });
    rest.setStyle({ fillStyle: 'transparent', strokeStyle: 'transparent' });
    return rest;
  }
  const { position } = shown;
  // A note tied over is not picked again: tab writes its number in parentheses.
  const fret = tiedOver ? `(${position.fret})` : String(position.fret);
  const note = new TabNote({ positions: [{ str: position.string + 1, fret }], duration: durationCode(shown) }, shown.duration !== 'w');
  note.render_options.font = TAB_FONT;
  const color = highlighted ? INK.highlight : INK.glyph;
  note.setStyle({ fillStyle: color, strokeStyle: color });
  return note;
}

/** The dot of a dotted value in the tab, just after its number (VexFlow draws none on a tab note). */
function drawTabDot(ctx: DrawingContext, note: TabNote, color: string) {
  const [position] = note.getPositions();
  ctx.save();
  ctx.setFont(TAB_FONT);
  const center = note.getAbsoluteX() + note.getGlyphProps().getWidth() / 2;
  const x = center + ctx.measureText(String(position.fret)).width / 2 + 4;
  ctx.setFillStyle(color);
  ctx.beginPath();
  ctx.arc(x, note.getYs()[0], 2, 0, Math.PI * 2, false);
  ctx.fill();
  ctx.restore();
}

const centerX = (note: StaveNote) => (note.getNoteHeadBeginX() + note.getNoteHeadEndX()) / 2;
const isFine = (events: readonly PlacedEvent[]) => events.some(p => isFineValue(p.event));

/** A dashed outline, with a gap every few units, around a box. */
function dashedRect(ctx: DrawingContext, left: number, top: number, right: number, bottom: number) {
  for (let y = top; y < bottom; y += 7) {
    ctx.beginPath();
    ctx.moveTo(left, y);
    ctx.lineTo(left, Math.min(y + 4, bottom));
    ctx.moveTo(right, y);
    ctx.lineTo(right, Math.min(y + 4, bottom));
    ctx.stroke();
  }
  for (let x = left; x < right; x += 7) {
    ctx.beginPath();
    ctx.moveTo(x, top);
    ctx.lineTo(Math.min(x + 4, right), top);
    ctx.moveTo(x, bottom);
    ctx.lineTo(Math.min(x + 4, right), bottom);
    ctx.stroke();
  }
}

/** A dashed box with a question mark where the time signature goes: the meter to work out. */
function drawSignatureBox(ctx: DrawingContext, stave: Stave, x: number) {
  const top = stave.getYForLine(0) - 2;
  const bottom = stave.getYForLine(4) + 2;
  const half = 11;
  ctx.save();
  ctx.setStrokeStyle(INK.highlight);
  ctx.setFillStyle(INK.halo);
  ctx.setLineWidth(1.5);
  ctx.beginPath();
  ctx.rect(x - half, top, half * 2, bottom - top);
  ctx.fill();
  dashedRect(ctx, x - half, top, x + half, bottom);
  ctx.setFillStyle(INK.highlight);
  ctx.setFont(READOUT_FONT, 20, 700);
  ctx.fillText('?', x - ctx.measureText('?').width / 2, (top + bottom) / 2 + 7);
  ctx.restore();
}

/**
 * Puts a fine measure's values between `from` and `to`, each with room for itself and more by its length, so that
 * neither sixteenths nor the counts under a long note crowd. VexFlow's own spacing gives a half note after a run of
 * triplets hardly more room than one of them. The tab shares its notes' places.
 */
function spaceValues(events: readonly PlacedEvent[], notes: readonly StaveNote[], from: number, to: number) {
  const rooms = events.map(p => valueRoom(p.event));
  const scale = (to - from) / rooms.reduce((sum, room) => sum + room, 0);
  let x = from;
  notes.forEach((note, i) => {
    const context = note.checkTickContext();
    // From where the context puts the middle of the head to where it should be.
    context.setX(context.getX() + x - centerX(note));
    x += rooms[i] * scale;
  });
}

/**
 * The 3 over each triplet, with a bracket where its notes are not under one beam. VexFlow shortens the notes when
 * it is made, so it is made before they are laid out. It goes on the stems' side, or `above` whatever the stems do.
 */
export function tripletMarks(line: RhythmLine, events: readonly Pick<PlacedEvent, 'event' | 'flat'>[], notes: readonly StemmableNote[], above = false): Tuplet[] {
  const at = new Map(events.map((p, i) => [p.flat, notes[i]]));
  return tripletsOf(line).triplets.filter(({ flats }) => at.has(flats[0])).map(({ flats, joined }) => {
    const inside = flats.map(flat => at.get(flat)!);
    // A rest has no stem to go by.
    const rest = (i: number) => isRest(events.find(p => p.flat === flats[i])!.event);
    const stemmed = inside.find((_, i) => !rest(i)) ?? inside[0];
    // VexFlow leaves room for the stem a rest would have, and up: over notes with their stems down that puts the 3
    // too high, out of a drawn choice. The rest takes its neighbors' side.
    inside.forEach((note, i) => { if (rest(i)) note.setStemDirection(stemmed.getStemDirection()); });
    return new Tuplet(inside, {
      num_notes: 3, notes_occupied: 2, ratioed: false, bracketed: !joined,
      location: above || stemmed.getStemDirection() > 0 ? Tuplet.LOCATION_TOP : Tuplet.LOCATION_BOTTOM,
    });
  });
}

/** Beams over the short notes of each beat, as the timing model groups them, in the glyph color. */
function beamsOf(placed: PlacedEvent[], groups: number[][], notes: StemmableNote[], stems?: 1): Beam[] {
  const at = new Map(placed.map((p, i) => [p.flat, notes[i]]));
  if (stems) for (const group of groups) for (const flat of group) at.get(flat)!.setStemDirection(stems);
  return groups.map(group => new Beam(group.map(flat => at.get(flat)!), !stems)
    .setStyle({ fillStyle: INK.glyph, strokeStyle: INK.glyph }) as Beam);
}

/** A ring around a rest, which has no notehead to sit behind. */
function drawRestHalo(ctx: DrawingContext, rest: StaveNote) {
  const box = rest.getBoundingBox();
  const r = Math.max(box.getW(), box.getH()) / 2 + 5;
  ctx.save();
  ctx.setFillStyle(INK.halo);
  ctx.setStrokeStyle(INK.highlight);
  ctx.setLineWidth(1.5);
  ctx.beginPath();
  ctx.arc(box.getX() + box.getW() / 2, box.getY() + box.getH() / 2, r, 0, Math.PI * 2, false);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

/** A dashed box over the staff with a question mark: the value to work out. Its size never depends on the value. */
function drawPlaceholder(ctx: DrawingContext, stave: Stave, note: StaveNote) {
  const x = centerX(note);
  const top = stave.getYForLine(0) - 8;
  const bottom = stave.getYForLine(4) + 8;
  const half = 17;
  ctx.save();
  ctx.setStrokeStyle(INK.highlight);
  ctx.setFillStyle(INK.halo);
  ctx.setLineWidth(1.5);
  ctx.beginPath();
  ctx.rect(x - half, top, half * 2, bottom - top);
  ctx.fill();
  for (let y = top; y < bottom; y += 7) {
    ctx.beginPath();
    ctx.moveTo(x - half, y);
    ctx.lineTo(x - half, Math.min(y + 4, bottom));
    ctx.moveTo(x + half, y);
    ctx.lineTo(x + half, Math.min(y + 4, bottom));
    ctx.stroke();
  }
  for (let dx = -half; dx < half; dx += 7) {
    ctx.beginPath();
    ctx.moveTo(x + dx, top);
    ctx.lineTo(Math.min(x + dx + 4, x + half), top);
    ctx.moveTo(x + dx, bottom);
    ctx.lineTo(Math.min(x + dx + 4, x + half), bottom);
    ctx.stroke();
  }
  ctx.setFillStyle(INK.highlight);
  ctx.setFont(READOUT_FONT, 20, 700);
  ctx.fillText('?', x - ctx.measureText('?').width / 2, (top + bottom) / 2 + 7);
  ctx.restore();
}

/**
 * The drawing units the container offers, so a line wraps where it would
 * otherwise shrink too far: the width of the nearest block around the drawing
 * (a lesson figure is shrink-wrapped, so its parent), divided by the CSS
 * scale the layout applies to notation. Undefined until measured, and where
 * ResizeObserver is missing (tests).
 */
export function useAvailableUnits(ref: RefObject<HTMLDivElement | null>, enabled: boolean): number | undefined {
  const [units, setUnits] = useState<number>();
  // Measured before the first paint, so a phone does not see the drawing redrawn at another size.
  useLayoutEffect(() => {
    const el = ref.current;
    if (!enabled || !el || typeof ResizeObserver === 'undefined') return;
    let box = el.parentElement;
    while (box && box.tagName === 'FIGURE') box = box.parentElement;
    if (!box) return;
    const container = box;
    let frame = 0;
    const measure = () => {
      const style = getComputedStyle(container);
      const inner = container.clientWidth - (parseFloat(style.paddingLeft) || 0) - (parseFloat(style.paddingRight) || 0);
      const scale = parseFloat(getComputedStyle(el).getPropertyValue('--notation-scale')) || 1;
      // Rounded to 10 units, so dragging a window edge does not redraw on every frame.
      if (inner > 0) setUnits(Math.floor(inner / scale / 10) * 10);
    };
    const observer = new ResizeObserver(() => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(measure);
    });
    observer.observe(container);
    measure();
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, [ref, enabled]);
  return units;
}

function LineNotation({
  line, label, highlightIndex, tab = true, placeholder, counts = false, countRoom = false, names: called, width: requested, available: given,
  slurs, signature = true, spacing = 'measures',
}: LineProps) {
  const ref = useRef<HTMLDivElement>(null);
  const { lang } = useI18n();
  const measured = useAvailableUnits(ref, given === undefined);
  // Before the container is measured (and in tests), a phone gets its 320-unit lines.
  const phone = useMediaQuery('(max-width: 480px)');
  const available = given ?? measured ?? (phone ? 320 : undefined);
  const layout = lineLayout(line, { available, tab, counts: counts || countRoom || !!called, width: requested });
  const { width, height } = layout;
  const names = useStringNames().join('|');
  const content = JSON.stringify(line);
  const shape = JSON.stringify(layout);
  const slurred = JSON.stringify(slurs ?? []);
  const naming = JSON.stringify(called ?? []);
  const palette = usePaletteVersion();

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const data: RhythmLine = JSON.parse(content);
    const { systems, tab: withTab }: LineLayout = JSON.parse(shape);
    const info = METERS[data.meter];
    const placed = placeEvents(data);
    // With a key, the signature is drawn on every line and each note only with the sign it needs.
    const signs = data.key ? drawnSigns(data) : undefined;
    const widths = measureWidths(data);
    const ctx = startDrawing(el, width, height);
    const left = withTab ? STRING_NAMES_WIDTH : 10;
    const staffNotes: StaveNote[] = [];
    const staves: Stave[] = [];
    // Where each measure's notes would start, after its clef and time signature.
    const afterClef: number[] = [];
    const lit = highlightIndex === undefined ? undefined : placed[highlightIndex]?.event;
    // Eighths are beamed per main beat: a quarter, a dotted quarter in 6/8, a half in cut time.
    const groups = [new Fraction(info.beat / (TICKS_PER_QUARTER / 2), 8)];
    const tiedFromBefore = (flat: number) => flat > 0 && !isRest(placed[flat - 1].event) && !!(placed[flat - 1].event as NoteEvent).tie;

    systems.forEach(({ measures, staffY, tabY }) => {
      // Share the line's width among its measures in proportion to their natural widths, or to their values.
      const rooms = spacing === 'values' ? measureRooms(data) : [];
      const natural = measures.map(m => (spacing === 'values' ? rooms[m] : widths[m]));
      const opensTied = measures[0] > 0 && tiedFromBefore(placed.find(p => p.measure === measures[0])!.flat);
      const header = CLEF_ROOM + keyRoom(data.key) + (measures[0] === 0 ? SIGNATURE_ROOM : 0);
      const room = width - left - 10 - header;
      const total = natural.reduce((a, b) => a + b, 0);
      if (withTab) {
        // The strings run under the whole line, named once at its start.
        const strings = new TabStave(left, tabY, width - left - 10);
        drawStrings(ctx, strings, names.split('|'), lit && !isRest(lit) ? lit.position?.string : undefined);
      }
      let x = left;
      measures.forEach((m, i) => {
        const w = (i === 0 ? header : 0) + room * (natural[i] / total);
        const staff = new Stave(x, staffY, w);
        const tabStave = withTab ? new TabStave(x, tabY, w) : null;
        if (i === 0) {
          staff.addClef('treble');
          if (data.key && keyRoom(data.key)) staff.addKeySignature(data.key);
          tabStave?.addClef('tab');
        } else {
          staff.setBegBarType(Barline.type.NONE);
          tabStave?.setBegBarType(Barline.type.NONE);
        }
        if (m === 0 && signature) {
          staff.addTimeSignature(info.signature);
          tabStave?.addTimeSignature(info.signature);
        }
        // A line that opens with a note tied over from the line before leaves room for the end of the tie.
        afterClef[m] = Math.max(staff.getNoteStartX(), tabStave?.getNoteStartX() ?? 0);
        // A hidden time signature's box takes about the signature's room.
        const box = m === 0 && !signature ? SIGNATURE_BOX : 0;
        // A little air after the time signature, where a rest would otherwise sit tight against it.
        const start = afterClef[m] + box + (i === 0 && opensTied ? TIED_IN_ROOM : 0) + (m === 0 ? SIGNATURE_GAP : 0);
        styleStave(staff).setNoteStartX(start).setContext(ctx).draw();
        if (box) drawSignatureBox(ctx, staff, afterClef[m] + box / 2 + 2);
        if (tabStave) {
          styleStave(tabStave);
          hideTabLines(tabStave);
          tabStave.setNoteStartX(start).setContext(ctx).draw();
        }
        staves[m] = staff;

        const events = placed.filter(p => p.measure === m);
        const wholeMeasure = isMeasureRest(data.measures[m]);
        const notes = events.map(p => staffTickable(p.event, {
          highlighted: p.flat === highlightIndex, hidden: p.flat === placeholder, wholeMeasure, drawn: signs?.[p.flat],
        }));
        const tabs = tabStave ? events.map(p => tabTickable(p.event, {
          highlighted: p.flat === highlightIndex, tiedOver: tiedFromBefore(p.flat), hidden: p.flat === placeholder, wholeMeasure,
        })) : [];
        const beats = { num_beats: info.measure / (TICKS_PER_QUARTER / 4), beat_value: 16 };
        const voice = new Voice(beats).setMode(Voice.Mode.SOFT).addTickables(notes);
        const tabVoice = tabStave ? new Voice(beats).setMode(Voice.Mode.SOFT).addTickables(tabs) : null;
        // A pickup is beamed by where it falls in its measure (VexFlow would group it from its first note);
        // full measures keep VexFlow's beaming, which groups them the same way.
        const pickupMeasure = !!data.pickup && m === 0;
        const fine = isFine(events);
        const beamed = beamGroups(data).filter(group => events.some(p => p.flat === group[0]));
        // The triplets take the beamed stems' side, so the beams come first; the notes' lengths are set before the layout.
        const beams = [
          ...(pickupMeasure || fine ? beamsOf(events, beamed, notes) : Beam.generateBeams(notes, { groups })),
          ...(!tabStave ? [] : fine ? beamsOf(events, beamed, tabs as TabNote[], 1) : Beam.generateBeams(tabs as TabNote[], { stem_direction: 1, groups })),
        ];
        const tuplets = [...tripletMarks(data, events, notes), ...(tabStave ? tripletMarks(data, events, tabs as TabNote[], true) : [])];
        beams.forEach(beam => beam.setStyle({ fillStyle: INK.glyph, strokeStyle: INK.glyph }));
        const formatter = new Formatter().joinVoices([voice]);
        if (tabVoice) formatter.joinVoices([tabVoice]);
        formatter.format(tabVoice ? [voice, tabVoice] : [voice], Math.max(40, staff.getNoteEndX() - start - 14));
        voice.setStave(staff);
        notes.forEach(note => note.setStave(staff));
        if (fine) spaceValues(events, notes, start + 9, staff.getNoteEndX() - 4);
        // Rings go behind what they mark, so they are drawn first.
        events.forEach((p, k) => {
          if (p.flat !== highlightIndex || p.flat === placeholder) return;
          if (isRest(p.event)) drawRestHalo(ctx, notes[k]);
          else {
            drawHalo(ctx, notes[k]);
            // Its dot stands clear of the ring, where it can be read.
            Dot.getDots(notes[k]).forEach(dot => dot.setXShift(dot.getXShift() + RING_CLEAR));
          }
        });
        voice.draw(ctx, staff);
        if (tabVoice && tabStave) {
          tabVoice.draw(ctx, tabStave);
          events.forEach((p, k) => {
            const tabNote = tabs[k];
            if (p.event.dot && p.flat !== placeholder && tabNote instanceof TabNote) {
              drawTabDot(ctx, tabNote, p.flat === highlightIndex ? INK.highlight : INK.glyph);
            }
          });
        }
        beams.forEach(beam => beam.setContext(ctx).draw());
        ctx.setFillStyle(INK.glyph);
        tuplets.forEach(tuplet => tuplet.setContext(ctx).draw());
        events.forEach((p, k) => { if (p.flat === placeholder) drawPlaceholder(ctx, staff, notes[k]); });
        staffNotes.push(...notes);
        x += w;
      });
    });

    if (data.swing) drawSwingMark(ctx, staves[0].getX() + 4, staves[0].getYForLine(0) - SWING_ABOVE);

    // Ties, also over the barline. Across two lines, the first half runs to the end of its line
    // and the second starts just after the next line clef, in the room left before the note.
    const systemOf = (m: number) => systems.findIndex(system => system.measures.includes(m));
    placed.forEach((p, i) => {
      if (isRest(p.event) || !p.event.tie) return;
      const next = placed[i + 1];
      if (!next || isRest(next.event)) return;
      if (systemOf(p.measure) === systemOf(next.measure)) {
        new StaveTie({ first_note: staffNotes[i], last_note: staffNotes[i + 1], first_indices: [0], last_indices: [0] }).setContext(ctx).draw();
        return;
      }
      new StaveTie({ first_note: staffNotes[i], first_indices: [0] }).setContext(ctx).draw();
      const after = new StaveTie({ last_note: staffNotes[i + 1], last_indices: [0] });
      // VexFlow starts it where the notes start; move it back to just after the clef.
      after.render_options.first_x_shift = afterClef[next.measure] + 2 - staves[next.measure].getTieStartX();
      after.setContext(ctx).draw();
    });
    // Slurs join different pitches, on one line only (the lesson's tie-or-slur comparison).
    for (const [from, to] of JSON.parse(slurred) as [number, number][]) {
      // Higher than a tie, which hugs the noteheads: a slur arches over the phrase.
      new Curve(staffNotes[from], staffNotes[to], { cps: [{ x: 0, y: 22 }, { x: 0, y: 22 }], thickness: 2 })
        .setStyle({ fillStyle: INK.glyph, strokeStyle: INK.glyph }).setContext(ctx).draw();
    }

    if (counts) {
      const marks = countMarks(data, lang).map(mark => {
        const staff = staves[mark.measure];
        const here = placed[mark.flat];
        if (isMeasureRest(data.measures[mark.measure])) {
          // A whole-measure rest sits in the middle; its counts spread across the measure.
          const from = staff.getNoteStartX() + 12;
          const to = staff.getNoteEndX() - 12;
          return { ...mark, x: from + (to - from) * ((mark.onsetTicks + info.count / 2) / info.measure) };
        }
        // A count inside a value sits between it and the next one, in proportion to time.
        const x = centerX(staffNotes[mark.flat]);
        const after = placed[mark.flat + 1];
        const nextX = after && after.measure === here.measure ? centerX(staffNotes[mark.flat + 1]) : staff.getNoteEndX() - 6;
        return { ...mark, x: x + (nextX - x) * ((mark.onsetTicks - here.onsetTicks) / here.lengthTicks) };
      });
      // The syllables inside a beat are smaller where the beat is split in three or four, and smaller still on a
      // phone, where two of them would touch.
      const inside = data.measures.map((_, m) => {
        const own = marks.filter(mark => mark.measure === m);
        if (!isFine(placed.filter(p => p.measure === m))) return 14;
        const widths = (size: number) => own.map(mark => {
          ctx.setFont(READOUT_FONT, mark.onsetTicks % info.count === 0 ? 14 : size, mark.attack ? 700 : 500);
          return ctx.measureText(markText(mark)).width;
        });
        const fits = (size: number) => {
          const wide = widths(size);
          return own.every((mark, i) => i === 0 || mark.x - own[i - 1].x >= (wide[i] + wide[i - 1]) / 2 + 2.5);
        };
        return [12, 11, 10].find(fits) ?? 9.5;
      });
      for (const mark of marks) {
        const text = markText(mark);
        ctx.save();
        ctx.setFont(READOUT_FONT, mark.onsetTicks % info.count === 0 ? 14 : inside[mark.measure], mark.attack ? 700 : 500);
        ctx.setFillStyle(mark.silent ? INK.muted : mark.attack ? INK.glyph : INK.label);
        ctx.fillText(text, mark.x - ctx.measureText(text).width / 2, systems[systemOf(mark.measure)].countsY);
        ctx.restore();
      }
    }
    (JSON.parse(naming) as string[]).forEach((name, i) => {
      if (!name || !staffNotes[i]) return;
      ctx.save();
      ctx.setFont(READOUT_FONT, 14, i === highlightIndex ? 700 : 500);
      ctx.setFillStyle(i === highlightIndex ? INK.highlight : INK.label);
      ctx.fillText(name, centerX(staffNotes[i]) - ctx.measureText(name).width / 2, systems[systemOf(placed[i].measure)].countsY);
      ctx.restore();
    });
    fitDrawing(el, width, height);
  }, [content, shape, width, height, highlightIndex, placeholder, counts, naming, names, palette, lang, slurred, signature, spacing]);

  // Lines of several measures take a smaller scale where layouts give notation a large one (the lesson panel),
  // and those with a key a little smaller still: their signs take room.
  const multi = line.measures.length > 1 ? ` vex-line-multi${line.key ? ' vex-line-keyed' : ''}` : '';
  return <div className={`vex-stave vex-measure${multi}`} role="img" aria-label={label} ref={ref} />;
}



/**
 * Every value of a line on one staff, in one run (a SOFT voice, so a missing
 * bar line leaves no gap), with the clef and time signature and only the
 * final bar line: the question "where do the bar lines go?". Eighths are
 * beamed by the beats of their own measures. It never wraps, since a break
 * would show where a bar line goes; `width` sets its width (by default as
 * the values need).
 */
function OpenLineNotation({ line, label, countRoom = false, width: requested }: LineProps) {
  const ref = useRef<HTMLDivElement>(null);
  const width = requested ?? openLineWidth(line);
  const layout = lineLayout(line, { tab: false, counts: countRoom, width });
  const { height } = layout;
  const staffY = layout.systems[0].staffY;
  const content = JSON.stringify(line);
  const palette = usePaletteVersion();

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const data: RhythmLine = JSON.parse(content);
    const placed = placeEvents(data);
    const ctx = startDrawing(el, width, height);
    const staff = new Stave(10, staffY, width - 20).addClef('treble').addTimeSignature(METERS[data.meter].signature);
    staff.setEndBarType(Barline.type.END);
    const start = staff.getNoteStartX() + SIGNATURE_GAP;
    styleStave(staff).setNoteStartX(start).setContext(ctx).draw();
    const notes = placed.map(p => staffTickable(p.event, { highlighted: false, hidden: false, wholeMeasure: false }));
    const voice = new Voice({ num_beats: lineTicks(data) / (TICKS_PER_QUARTER / 4), beat_value: 16 }).setMode(Voice.Mode.SOFT).addTickables(notes);
    const beams = beamsOf(placed, beamGroups(data), notes);
    new Formatter().joinVoices([voice]).format([voice], Math.max(40, staff.getNoteEndX() - start - 18));
    voice.draw(ctx, staff);
    beams.forEach(beam => beam.setContext(ctx).draw());
    placed.forEach((p, i) => {
      if (isRest(p.event) || !p.event.tie || !notes[i + 1]) return;
      new StaveTie({ first_note: notes[i], last_note: notes[i + 1], first_indices: [0], last_indices: [0] }).setContext(ctx).draw();
    });
    fitDrawing(el, width, height);
  }, [content, width, height, staffY, palette]);

  return <div className="vex-stave vex-measure vex-line-multi" role="img" aria-label={label} ref={ref} />;
}



// A rhythm drawn small inside an answer button (a "listen and pick the notation" question).

/** A drawn choice's size in drawing units: one measure, the staff without clef or time signature. */
export const CHOICE_WIDTH = 300;
export const CHOICE_HEIGHT = 84;
// The staff's top line sits this far down, leaving room for stems up from A4 and down from B4, and for G5 above the staff.
const CHOICE_STAFF_Y = -16;

interface RhythmChoiceProps {
  /** One measure; every note between E4 and G5 (a triplet's not on A4, where the 3 would not fit), so all choices share one size. */
  line: RhythmLine;
  /** Bar lines drawn over the line's values instead of its own (a barring to choose), at the same places in every choice. */
  bars?: { at: number[]; slots: number[] };
}

/** A barring choice's width: as its values need, at least a one-measure choice's. */
const barringWidth = (line: RhythmLine, slots: number) =>
  Math.max(CHOICE_WIDTH, Math.round(36 + line.measures.flat().reduce((sum, e) => sum + 26 + 4 * Math.min(4, eventTicks(e) / TICKS_PER_QUARTER), 0) + 12 * slots));

/**
 * One measure on a staff without clef or time signature, for an answer button:
 * the question states the meter, and every choice has the same size, so four
 * of them line up and none moves when the round is answered. The ink follows
 * the button's text color (see .answer-drawing), so a right or wrong answer's
 * colored button keeps it readable. The button names it in words.
 */
export function RhythmChoice({ line, bars }: RhythmChoiceProps) {
  return bars || line.measures.length > 1
    ? <BarredChoice line={line} bars={bars ?? measureBars(line)} />
    : <MeasureChoice line={line} />;
}

/** Bar lines between a line's own measures, in ticks from its start. */
function measureBars(line: RhythmLine) {
  const at = placeEvents(line).filter((p, i, all) => i > 0 && p.measure !== all[i - 1].measure).map(p => p.startTicks);
  return { at, slots: at };
}

/**
 * Values on a staff without clef or time signature, with bar lines at `bars.at`:
 * every place in `bars.slots` takes a bar line's room, drawn or not, so the
 * four barrings of one line keep each value at the same place. Beams follow
 * the line's own beats, which no barring offered crosses.
 */
function BarredChoice({ line, bars }: { line: RhythmLine; bars: { at: number[]; slots: number[] } }) {
  const ref = useRef<HTMLDivElement>(null);
  const content = JSON.stringify(line);
  const barred = JSON.stringify(bars);
  const width = barringWidth(line, bars.slots.length);
  const palette = usePaletteVersion();
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const data: RhythmLine = JSON.parse(content);
    const { at, slots }: { at: number[]; slots: number[] } = JSON.parse(barred);
    const placed = placeEvents(data);
    const ctx = startDrawing(el, width, CHOICE_HEIGHT);
    // No bar line at the start, which could read as one of the choice's, and a final bar line at the end, as on the
    // line the question draws.
    const staff = new Stave(4, CHOICE_STAFF_Y, width - 8).setBegBarType(Barline.type.NONE).setEndBarType(Barline.type.END);
    styleStave(staff).setNoteStartX(staff.getX() + 16).setContext(ctx).draw();
    const notes = placed.map(p => staffTickable(p.event, { highlighted: false, hidden: false, wholeMeasure: false }));
    const tickables: Tickable[] = [];
    placed.forEach((p, i) => {
      if (i > 0 && slots.includes(p.startTicks)) {
        const bar = new BarNote(Barline.type.SINGLE);
        const color = at.includes(p.startTicks) ? INK.glyph : 'transparent';
        bar.setStyle({ fillStyle: color, strokeStyle: color });
        tickables.push(bar);
      }
      tickables.push(notes[i]);
    });
    const voice = new Voice({ num_beats: lineTicks(data) / (TICKS_PER_QUARTER / 4), beat_value: 16 }).setMode(Voice.Mode.SOFT).addTickables(tickables);
    const beams = beamsOf(placed, beamGroups(data), notes);
    new Formatter().joinVoices([voice]).format([voice], staff.getNoteEndX() - staff.getNoteStartX() - 14);
    voice.draw(ctx, staff);
    beams.forEach(beam => beam.setContext(ctx).draw());
    placed.forEach((p, i) => {
      if (isRest(p.event) || !p.event.tie || !notes[i + 1]) return;
      new StaveTie({ first_note: notes[i], last_note: notes[i + 1], first_indices: [0], last_indices: [0] }).setContext(ctx).draw();
    });
    fitDrawing(el, width, CHOICE_HEIGHT);
    el.querySelector('svg')?.style.setProperty('width', '100%');
  }, [content, barred, width, palette]);
  return <div className="vex-stave vex-choice vex-barring" ref={ref} />;
}

function MeasureChoice({ line }: { line: RhythmLine }) {
  const ref = useRef<HTMLDivElement>(null);
  const content = JSON.stringify(line);
  const palette = usePaletteVersion();
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const data: RhythmLine = JSON.parse(content);
    const info = METERS[data.meter];
    const placed = placeEvents(data);
    const ctx = startDrawing(el, CHOICE_WIDTH, CHOICE_HEIGHT);
    const staff = new Stave(4, CHOICE_STAFF_Y, CHOICE_WIDTH - 8);
    styleStave(staff).setNoteStartX(staff.getX() + 16).setContext(ctx).draw();
    if (data.swing) drawSwingWord(ctx, staff.getX(), staff.getYForLine(0) - 8);
    const wholeMeasure = isMeasureRest(data.measures[0]);
    const notes = placed.map(p => staffTickable(p.event, { highlighted: false, hidden: false, wholeMeasure }));
    const voice = new Voice({ num_beats: info.measure / (TICKS_PER_QUARTER / 4), beat_value: 16 }).setMode(Voice.Mode.SOFT).addTickables(notes);
    const beams = isFine(placed) ? beamsOf(placed, beamGroups(data), notes)
      : Beam.generateBeams(notes, { groups: [new Fraction(info.beat / (TICKS_PER_QUARTER / 2), 8)] });
    beams.forEach(beam => beam.setStyle({ fillStyle: INK.glyph, strokeStyle: INK.glyph }));
    const tuplets = tripletMarks(data, placed, notes, true);
    new Formatter().joinVoices([voice]).format([voice], staff.getNoteEndX() - staff.getNoteStartX() - 14);
    if (isFine(placed)) {
      notes.forEach(note => note.setStave(staff));
      spaceValues(placed, notes, staff.getNoteStartX() + 9, staff.getNoteEndX() - 4);
    }
    voice.draw(ctx, staff);
    beams.forEach(beam => beam.setContext(ctx).draw());
    tuplets.forEach(tuplet => tuplet.setContext(ctx).draw());
    placed.forEach((p, i) => {
      if (isRest(p.event) || !p.event.tie || !notes[i + 1]) return;
      new StaveTie({ first_note: notes[i], last_note: notes[i + 1], first_indices: [0], last_indices: [0] }).setContext(ctx).draw();
    });
    fitDrawing(el, CHOICE_WIDTH, CHOICE_HEIGHT);
    // The button sizes it: every choice as wide as the others.
    el.querySelector('svg')?.style.setProperty('width', '100%');
  }, [content, palette]);
  return <div className="vex-stave vex-choice" ref={ref} />;
}
