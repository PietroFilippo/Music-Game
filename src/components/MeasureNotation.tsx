import { useEffect, useRef } from 'react';
import {
  Barline, Beam, Dot, Formatter, Fraction, Stave, StaveNote, StaveTie, TabNote, TabStave, Voice, type Tickable,
} from 'vexflow/bravura';
import { useI18n } from '../hooks/useI18n';
import { useMediaQuery } from '../hooks/useMediaQuery';
import { writtenVexKey } from '../music/guitar';
import type { MeasureNote } from '../music/measure';
import {
  countMarks, isMeasureRest, isRest, METERS, placeEvents, type NoteEvent, type RhythmEvent, type RhythmLine,
} from '../music/timing';
import {
  drawHalo, drawLoco, drawOttava, drawStrings, fitDrawing, hideTabLines, INK, inkNote, READOUT_FONT, STAFF_ONLY_HEIGHT,
  startDrawing, STRING_NAMES_WIDTH, styleStave, TAB_FONT, type DrawingContext,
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
  /** Keep the room the counts take without drawing them, so a drawing with counts can replace this one in place. */
  countRoom?: boolean;
  /** The drawing's width when the measures share one line; phones always draw 320 per line. */
  width?: number;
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
  return props.line ? <LineNotation {...props} /> : <SingleMeasure {...props} />;
}

const HEIGHT = 310;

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

// ---------------------------------------------------------------------------
// Lines of measures (Module 5's rhythm topics).

/** Phones draw each measure on its own line, this wide. */
const PHONE_WIDTH = 320;
/** The room the counts take under the staff. */
export const COUNT_ROOM = 30;
// The staff of each line starts this far down its band, as in the single measure.
const STAFF_Y = 25;
const TAB_Y = 180;
// Room for the clef (and the time signature on the first line) at the start of a line.
const CLEF_ROOM = 45;
const SIGNATURE_ROOM = 30;

const hasTab = (line: RhythmLine, tab: boolean) => tab && line.measures.flat().every(e => isRest(e) || !!e.position);

/** How wide each measure's notes are drawn when the measures share a line. */
function contentWidth(measure: RhythmEvent[], pickup: boolean) {
  if (pickup) return 50 + 45 * measure.length;
  return Math.min(420, 260 + 30 * Math.max(0, measure.length - 4));
}

export interface LineLayout {
  width: number;
  height: number;
  /** The measures on each line of the drawing. */
  systems: number[][];
  tab: boolean;
}

/** The size of a line's drawing: one measure per line on phones, or all side by side. */
export function lineLayout(line: RhythmLine, { narrow = false, tab = true, counts = false, width }: {
  narrow?: boolean; tab?: boolean; counts?: boolean; width?: number;
} = {}): LineLayout {
  const withTab = hasTab(line, tab);
  const band = (withTab ? HEIGHT : STAFF_ONLY_HEIGHT) + (counts ? COUNT_ROOM : 0);
  const indices = line.measures.map((_, m) => m);
  if (narrow) return { width: PHONE_WIDTH, height: band * indices.length, systems: indices.map(m => [m]), tab: withTab };
  const left = withTab ? STRING_NAMES_WIDTH : 10;
  const natural = line.measures.length === 1 && !line.pickup ? 500
    : left + CLEF_ROOM + SIGNATURE_ROOM + line.measures.reduce((sum, m, i) => sum + contentWidth(m, !!line.pickup && i === 0), 0) + 10;
  return { width: width ?? natural, height: band, systems: [indices], tab: withTab };
}

const durationCode = (event: RhythmEvent) => `${event.duration}${event.dot ? 'd' : ''}`;
// A whole rest hangs from the 4th line; the others sit on or around the middle line.
const restKey = (event: RhythmEvent) => (event.duration === 'w' ? 'd/5' : 'b/4');
const noteKey = (event: NoteEvent) => (event.position ? writtenVexKey(event.position) : event.pitch!);

function staffTickable(event: RhythmEvent, { highlighted, hidden, wholeMeasure }: { highlighted: boolean; hidden: boolean; wholeMeasure: boolean }): StaveNote {
  const color = hidden ? 'transparent' : highlighted ? INK.highlight : INK.glyph;
  const note = isRest(event)
    ? new StaveNote({ clef: 'treble', keys: [restKey(event)], duration: `${durationCode(event)}r` })
    : inkNote('treble', noteKey(event), highlighted, durationCode(event));
  if (hidden) {
    // A placeholder keeps the event's room and beat; a box is drawn over it instead.
    note.setStyle({ fillStyle: color, strokeStyle: color });
    note.setLedgerLineStyle({ fillStyle: color, strokeStyle: color });
  } else if (isRest(event)) {
    note.setStyle({ fillStyle: color, strokeStyle: color });
  }
  if (event.dot) {
    Dot.buildAndAttach([note], { all: true });
    Dot.getDots(note).forEach(dot => dot.setStyle({ fillStyle: color, strokeStyle: color }));
  }
  if (wholeMeasure) note.setCenterAlignment(true);
  return note;
}

function tabTickable(event: RhythmEvent, { highlighted, tiedOver }: { highlighted: boolean; tiedOver: boolean }): Tickable {
  if (isRest(event) || !event.position) {
    // Rests take their time in the tab without a sign of their own; the staff shows them.
    const rest = new StaveNote({ clef: 'treble', keys: ['b/4'], duration: `${durationCode(event)}r` });
    rest.setStyle({ fillStyle: 'transparent', strokeStyle: 'transparent' });
    return rest;
  }
  const { position } = event;
  // A note tied over is not picked again: tab writes its number in parentheses.
  const fret = tiedOver ? `(${position.fret})` : String(position.fret);
  const note = new TabNote({ positions: [{ str: position.string + 1, fret }], duration: durationCode(event) }, event.duration !== 'w');
  note.render_options.font = TAB_FONT;
  const color = highlighted ? INK.highlight : INK.glyph;
  note.setStyle({ fillStyle: color, strokeStyle: color });
  if (event.dot) Dot.buildAndAttach([note], { all: true });
  return note;
}

const centerX = (note: StaveNote) => (note.getNoteHeadBeginX() + note.getNoteHeadEndX()) / 2;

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

/** A dashed box over the staff with a question mark: the value to work out. */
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

function LineNotation({ line, label, highlightIndex, tab = true, placeholder, counts = false, countRoom = false, width: requested }: LineProps) {
  const ref = useRef<HTMLDivElement>(null);
  const { lang } = useI18n();
  const narrow = useMediaQuery('(max-width: 480px)');
  const layout = lineLayout(line, { narrow, tab, counts: counts || countRoom, width: requested });
  const { width, height } = layout;
  const names = useStringNames().join('|');
  const content = JSON.stringify(line);
  const palette = usePaletteVersion();

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const data: RhythmLine = JSON.parse(content);
    const info = METERS[data.meter];
    const { systems, tab: withTab } = lineLayout(data, { narrow, tab, counts: counts || countRoom, width });
    const band = height / systems.length;
    const placed = placeEvents(data);
    const ctx = startDrawing(el, width, height);
    const left = withTab ? STRING_NAMES_WIDTH : 10;
    const staffNotes: StaveNote[] = [];
    const tabNotes: Tickable[] = [];
    const staves: Stave[] = [];
    const lit = highlightIndex === undefined ? undefined : placed[highlightIndex]?.event;
    const groups = [new Fraction(info.beat * 2, 8)];

    systems.forEach((measures, s) => {
      const y = s * band;
      // Share the line's width among its measures in proportion to their natural widths.
      const natural = measures.map(m => contentWidth(data.measures[m], !!data.pickup && m === 0));
      const header = CLEF_ROOM + (measures[0] === 0 ? SIGNATURE_ROOM : 0);
      const room = width - left - 10 - header;
      const total = natural.reduce((a, b) => a + b, 0);
      if (withTab) {
        // The strings run under the whole line, named once at its start.
        const strings = new TabStave(left, y + TAB_Y, width - left - 10);
        drawStrings(ctx, strings, names.split('|'), lit && !isRest(lit) ? lit.position?.string : undefined);
      }
      let x = left;
      measures.forEach((m, i) => {
        const w = (i === 0 ? header : 0) + room * (natural[i] / total);
        const staff = new Stave(x, y + STAFF_Y, w);
        const tabStave = withTab ? new TabStave(x, y + TAB_Y, w) : null;
        if (i === 0) {
          staff.addClef('treble');
          tabStave?.addClef('tab');
        } else {
          staff.setBegBarType(Barline.type.NONE);
          tabStave?.setBegBarType(Barline.type.NONE);
        }
        if (m === 0) {
          staff.addTimeSignature(info.signature);
          tabStave?.addTimeSignature(info.signature);
        }
        const start = Math.max(staff.getNoteStartX(), tabStave?.getNoteStartX() ?? 0);
        styleStave(staff).setNoteStartX(start).setContext(ctx).draw();
        if (tabStave) {
          styleStave(tabStave);
          hideTabLines(tabStave);
          tabStave.setNoteStartX(start).setContext(ctx).draw();
        }
        staves[m] = staff;

        const events = placed.filter(p => p.measure === m);
        const wholeMeasure = isMeasureRest(data.measures[m]);
        const notes = events.map(p => staffTickable(p.event, {
          highlighted: p.flat === highlightIndex, hidden: p.flat === placeholder, wholeMeasure,
        }));
        const tabs = tabStave ? events.map(p => tabTickable(p.event, {
          highlighted: p.flat === highlightIndex,
          tiedOver: p.flat > 0 && !isRest(placed[p.flat - 1].event) && !!(placed[p.flat - 1].event as NoteEvent).tie,
        })) : [];
        const voice = new Voice({ num_beats: info.quarters * 4, beat_value: 16 }).setMode(Voice.Mode.SOFT).addTickables(notes);
        const tabVoice = tabStave ? new Voice({ num_beats: info.quarters * 4, beat_value: 16 }).setMode(Voice.Mode.SOFT).addTickables(tabs) : null;
        const beams = [
          ...Beam.generateBeams(notes, { groups }),
          ...(tabStave ? Beam.generateBeams(tabs as TabNote[], { stem_direction: 1, groups }) : []),
        ];
        beams.forEach(beam => beam.setStyle({ fillStyle: INK.glyph, strokeStyle: INK.glyph }));
        const formatter = new Formatter().joinVoices([voice]);
        if (tabVoice) formatter.joinVoices([tabVoice]);
        formatter.format(tabVoice ? [voice, tabVoice] : [voice], Math.max(40, staff.getNoteEndX() - start - 14));
        voice.setStave(staff);
        notes.forEach(note => note.setStave(staff));
        // Rings go behind what they mark, so they are drawn first.
        events.forEach((p, k) => {
          if (p.flat !== highlightIndex || p.flat === placeholder) return;
          if (isRest(p.event)) drawRestHalo(ctx, notes[k]);
          else drawHalo(ctx, notes[k]);
        });
        voice.draw(ctx, staff);
        if (tabVoice && tabStave) tabVoice.draw(ctx, tabStave);
        beams.forEach(beam => beam.setContext(ctx).draw());
        events.forEach((p, k) => { if (p.flat === placeholder) drawPlaceholder(ctx, staff, notes[k]); });
        staffNotes.push(...notes);
        tabNotes.push(...tabs);
        x += w;
      });
    });

    // Ties, also over the barline; across two lines of a phone, each half goes to its line's edge.
    const systemOf = (m: number) => systems.findIndex(measures => measures.includes(m));
    placed.forEach((p, i) => {
      if (isRest(p.event) || !p.event.tie) return;
      const next = placed[i + 1];
      if (!next || isRest(next.event)) return;
      const ties = systemOf(p.measure) === systemOf(next.measure)
        ? [new StaveTie({ first_note: staffNotes[i], last_note: staffNotes[i + 1], first_indices: [0], last_indices: [0] })]
        : [new StaveTie({ first_note: staffNotes[i], first_indices: [0] }), new StaveTie({ last_note: staffNotes[i + 1], last_indices: [0] })];
      ties.forEach(tie => tie.setContext(ctx).draw());
    });

    if (counts) {
      const marks = countMarks(data, lang);
      marks.forEach(mark => {
        const staff = staves[mark.measure];
        const here = placed[mark.flat];
        const note = staffNotes[mark.flat];
        let x: number;
        if (isMeasureRest(data.measures[mark.measure])) {
          // A whole-measure rest sits in the middle; its counts spread across the measure.
          const from = staff.getNoteStartX() + 12;
          const to = staff.getNoteEndX() - 12;
          x = from + (to - from) * (mark.onset / info.quarters) + (to - from) / (2 * info.quarters);
        } else {
          const after = placed[mark.flat + 1];
          const nextX = after && after.measure === here.measure ? centerX(staffNotes[mark.flat + 1]) : staff.getNoteEndX() - 6;
          x = centerX(note) + (nextX - centerX(note)) * ((mark.onset - here.onset) / here.length);
        }
        const y = staff.getYForLine(4) + 63;
        const text = mark.silent ? `(${mark.text})` : mark.text;
        ctx.save();
        ctx.setFont(READOUT_FONT, 14, mark.attack ? 700 : 500);
        ctx.setFillStyle(mark.silent ? INK.muted : mark.attack ? INK.glyph : INK.label);
        ctx.fillText(text, x - ctx.measureText(text).width / 2, y);
        ctx.restore();
      });
    }
    fitDrawing(el, width, height);
  }, [content, width, height, narrow, tab, highlightIndex, placeholder, counts, countRoom, names, palette, lang]);

  return <div className="vex-stave vex-measure" role="img" aria-label={label} ref={ref} />;
}
