import { useEffect, useRef } from 'react';
import { Accidental, Articulation, Barline, Beam, Curve, Dot, Formatter, Modifier, Stave, StaveNote, StaveTie, Tuplet, Voice } from 'vexflow/bravura';
import { drawHalo, INK, startDrawing, styleStave, TEXT_FONT, type DrawingContext } from '../components/notation';
import { KEY_SIGNATURES } from '../music/keys';
import { TICKS_PER_QUARTER } from '../music/timing';
import { usePaletteVersion } from '../theme/useTheme';
import { middleOf, NAMES_ROOM, placeOf, type Chunk } from './layout';
import { BAR_TICKS, BEATS, beamed, covered, isPlayed, noteBefore, placeBars, slurred, triplets, type Bar, type PatternEvent } from './pattern';
import { neededSigns, writtenKeys, type StaffRoom } from './staff-room';

interface Props {
  events: readonly PatternEvent[];
  bars: readonly Bar[];
  line: readonly Chunk[];
  width: number;
  beatWidth: number;
  room: StaffRoom;
  /** The first line carries the time signature. */
  first: boolean;
  /** Played once: it ends with a double bar line instead of a repeat sign. */
  once?: boolean;
  /** Slurs and slides as a printed chart draws them (see PatternView). */
  chart?: boolean;
  /** Events to ring, by their place in the pattern. */
  highlight?: readonly number[];
  /** A bar alone, with no clef or time signature, for an answer button. */
  bare?: boolean;
}

/** VexFlow leaves four spaces of 10 units above a staff's top line. */
const ABOVE_STAFF = 40;
const STAFF = 40;
/** How far before its note a tie from the line above comes in. */
const TIE_IN = 24;

const PLAIN = { fillStyle: INK.glyph, strokeStyle: INK.glyph };
const LIT = { fillStyle: INK.highlight, strokeStyle: INK.highlight };

/** One event as VexFlow draws it, with its signs for how it is played; `signs`, the sharps and flats of its notes. */
function staffNote(event: PatternEvent, bars: readonly Bar[], signs: readonly string[], ink: typeof PLAIN): StaveNote {
  const code = `${event.duration}${event.dot ? 'd' : ''}`;
  const keys = writtenKeys(event, bars);
  const dead = event.notes.every(n => n.dead);
  const note = !isPlayed(event)
    ? new StaveNote({ clef: 'treble', keys: [event.duration === 'w' ? 'd/5' : 'b/4'], duration: `${code}r` })
    : new StaveNote({ clef: 'treble', keys: dead ? keys.map(key => `${key}/x`) : keys, duration: code, auto_stem: true });
  if (isPlayed(event) && !dead) signs.forEach((sign, i) => { if (sign) note.addModifier(new Accidental(sign), i); });
  if (event.dot) Dot.buildAndAttach([note], { all: true });
  note.setStyle(ink);
  note.setLedgerLineStyle(ink);
  return note;
}

/** The signs on the side of the heads, once the beams have settled which side that is: a dot or a dash next to them, then an accent. */
function addMarks(event: PatternEvent, note: StaveNote, ink: typeof PLAIN) {
  const below = note.getStemDirection() > 0;
  const side = below ? Modifier.Position.BELOW : Modifier.Position.ABOVE;
  // The accent by its glyph's name, which VexFlow keeps outside the staff, where its lines do not cross it.
  const codes = [event.short && 'a.', event.tenuto && 'a-', event.accent && `articAccent${below ? 'Below' : 'Above'}`].filter((code): code is string => !!code);
  for (const code of codes) {
    const mark = new Articulation(code).setPosition(side);
    if (ink !== PLAIN) mark.setStyle(ink);
    note.addModifier(mark);
  }
}

/** The ring around an event's note, long enough to take in the dot or the dash next to its head, which would sit on a round one. */
function drawRing(ctx: DrawingContext, event: PatternEvent, note: StaveNote) {
  if (!event.short && !event.tenuto) {
    drawHalo(ctx, note);
    return;
  }
  const r = 10.5;
  const k = r * 0.55;
  const x = (note.getNoteHeadBeginX() + note.getNoteHeadEndX()) / 2;
  const [y] = note.getYs();
  const below = note.getStemDirection() > 0;
  const [top, bottom] = [y - (below ? 0 : 8), y + (below ? 8 : 0)];
  ctx.save();
  ctx.setFillStyle(INK.halo);
  ctx.setStrokeStyle(INK.highlight);
  ctx.setLineWidth(1.5);
  ctx.beginPath();
  ctx.moveTo(x - r, top);
  ctx.bezierCurveTo(x - r, top - k, x - k, top - r, x, top - r);
  ctx.bezierCurveTo(x + k, top - r, x + r, top - k, x + r, top);
  ctx.lineTo(x + r, bottom);
  ctx.bezierCurveTo(x + r, bottom + k, x + k, bottom + r, x, bottom + r);
  ctx.bezierCurveTo(x - k, bottom + r, x - r, bottom + k, x - r, bottom);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

/** A slide's slanted line, from one head to the next. */
function drawSlide(ctx: DrawingContext, from: StaveNote, to: StaveNote) {
  const [y1, y2] = [from.getYs()[0], to.getYs()[0]];
  // Between two notes a step apart it still has to slant.
  const slant = Math.abs(y2 - y1) < 6 ? Math.sign(y2 - y1) * 2 : 0;
  ctx.save();
  ctx.setStrokeStyle(INK.glyph);
  ctx.setLineWidth(1.4);
  ctx.beginPath();
  ctx.moveTo(from.getNoteHeadEndX() + 3, y1 - slant);
  ctx.lineTo(to.getNoteHeadBeginX() - 3, y2 + slant);
  ctx.stroke();
  ctx.restore();
}

function drawLine(el: HTMLDivElement, { events, bars, line, width, beatWidth, room: { height, top }, first, once, chart, highlight, bare }: Props) {
  const ctx = startDrawing(el, width, height);
  const svg = el.querySelector('svg');
  svg?.setAttribute('viewBox', `0 0 ${width} ${height}`);
  // As wide as its line, like the tab below it.
  svg?.removeAttribute('width');
  svg?.removeAttribute('height');
  svg?.style.removeProperty('width');
  svg?.style.removeProperty('height');
  const end = line[line.length - 1];
  const left = bare ? line[0].x : NAMES_ROOM;
  const stave = new Stave(left, top - ABOVE_STAFF, end.end - left);
  if (!bare) stave.addClef('treble');
  const { key } = bars[0];
  if (key && KEY_SIGNATURES[key].letters.length) stave.addKeySignature(key);
  if (first) stave.addTimeSignature('4/4');
  stave.setEndBarType(end.to === bars.length * BAR_TICKS ? (once ? Barline.type.END : Barline.type.REPEAT_END) : end.closes ? Barline.type.SINGLE : Barline.type.NONE);
  styleStave(stave).setContext(ctx).draw();
  ctx.save();
  ctx.setStrokeStyle(INK.line);
  ctx.setLineWidth(1);
  for (const chunk of line.slice(0, -1)) {
    if (!chunk.closes) continue;
    ctx.beginPath();
    ctx.moveTo(chunk.end, top);
    ctx.lineTo(chunk.end, top + STAFF);
    ctx.stroke();
  }
  ctx.restore();

  const ink = PLAIN;
  const lit = new Set(highlight?.map(i => events[i]));
  const inkOf = (event: PatternEvent) => (lit.has(event) ? LIT : PLAIN);
  const signs = neededSigns(events, bars, line[0].from);
  const inLine = events.filter(e => placeOf(line, e.start, beatWidth) !== null);
  // Half of a bar whose one long note is on the line before.
  if (!inLine.length) return ctx;
  const notes = inLine.map(event => staffNote(event, bars, signs[events.indexOf(event)], inkOf(event)));
  const noteOf = (event: PatternEvent) => notes[inLine.indexOf(event)];
  // Triplets change their notes' lengths, so they are made before the notes are laid out.
  const tuplets = triplets(inLine).map(group =>
    new Tuplet(group.events.map(noteOf), { num_notes: group.count, notes_occupied: group.count === 6 ? 4 : 2, ratioed: false, bracketed: !group.joined }));
  const beams = beamed(inLine).filter(group => group.length > 1).map(group => new Beam(group.map(noteOf), true));
  for (const event of inLine) addMarks(event, noteOf(event), inkOf(event));

  const beats = line.reduce((sum, c) => sum + (c.to - c.from) / TICKS_PER_QUARTER, 0);
  const voice = new Voice({ num_beats: beats, beat_value: 4 }).setMode(Voice.Mode.SOFT).addTickables(notes);
  new Formatter().joinVoices([voice]).format([voice], beats * beatWidth);
  voice.setStave(stave);
  // Each note goes over its number: spacing in proportion to time takes the place of VexFlow's.
  inLine.forEach((event, i) => {
    const note = notes[i];
    note.setStave(stave);
    const context = note.checkTickContext();
    const offset = note.getAbsoluteX() - context.getX();
    context.setX(middleOf(line, event, beatWidth) - note.getGlyphWidth() / 2 - offset);
  });
  // Rings go behind the heads.
  inLine.forEach((event, i) => { if (lit.has(event) && isPlayed(event)) drawRing(ctx, event, notes[i]); });
  voice.draw(ctx, stave);
  beams.forEach(beam => { beam.setStyle(ink); beam.setContext(ctx).draw(); });
  ctx.setFillStyle(INK.glyph);
  tuplets.forEach(tuplet => tuplet.setContext(ctx).draw());
  // A held note is tied to the one before it; a slur joins a hammer-on, pull-off, slide or release to where it comes from.
  // Across two lines, each has its half: the first tells the reader not to stop there.
  const onLine = (e: PatternEvent | undefined) => (e && inLine.includes(e) ? noteOf(e) : undefined);
  // In a chart one slur, higher than a tie, covers all that a stroke of the pick sounds; a slide that is picked again has none.
  const phrases = chart ? slurred(events, ['h', 'p', 's', 'r']) : [];
  const drawn = new Set<PatternEvent>();
  for (const group of phrases) {
    const [from, to] = [onLine(group[0]), onLine(group[group.length - 1])];
    if (!from || !to) continue;
    // Flatter over close notes, or it would come to a point.
    const rise = Math.min(20, 5 + (to.getNoteHeadBeginX() - from.getNoteHeadEndX()) / 5);
    new Curve(from, to, { cps: [{ x: 0, y: rise }, { x: 0, y: rise }], thickness: 1.6 }).setStyle(PLAIN).setContext(ctx).draw();
    group.slice(1).forEach(event => drawn.add(event));
  }
  for (const event of events) {
    if (!event.reach || event.notes.length !== 1) continue;
    const [from, to] = [noteBefore(events, event), event].map(onLine);
    if (chart && from && to && (event.reach === 's' || event.reach === 'S')) drawSlide(ctx, from, to);
    if ((!from && !to) || drawn.has(event) || event.reach === 'S') continue;
    const tie = new StaveTie({ first_note: from, last_note: to, first_indices: [0], last_indices: [0] });
    // VexFlow starts the second half where the staff's notes may, which is on the clef here.
    if (!from) tie.render_options.first_x_shift = placeOf(line, event.start, beatWidth)! - TIE_IN - stave.getTieStartX();
    tie.setContext(ctx).draw();
  }
  return ctx;
}

/** A drawn choice's size in drawing units, and where its staff, its first note and its words go: the same for every choice. */
const CHOICE = { width: 300, height: 114, top: 34, first: 24, beat: 67, words: 109 };

/**
 * A bar drawn small on the staff, for an answer button: with its accents,
 * dots, dashes and crossed heads, and "P.M." or "let ring" with its dashed
 * line under it. Every choice has the same size, and its ink follows the
 * button's text color. The button names it in words.
 */
export function PatternChoice({ bars }: { bars: readonly Bar[] }) {
  const ref = useRef<HTMLDivElement>(null);
  const palette = usePaletteVersion();
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const { width, height, top, first, beat, words } = CHOICE;
    const events = placeBars(bars.slice(0, 1));
    const line = [{ bar: 0, from: 0, to: BAR_TICKS, x: 3, start: first, end: width - 3, closes: true }];
    const ctx = drawLine(el, { events, bars, line, width, beatWidth: beat, room: { height, top }, first: false, once: true, bare: true });
    const at = (event: PatternEvent) => first + (event.start * beat * BEATS) / BAR_TICKS;
    ctx.save();
    ctx.setFillStyle(INK.glyph);
    ctx.setStrokeStyle(INK.glyph);
    ctx.setFont(TEXT_FONT, 13, 400, 'italic');
    for (const [mark, text] of [['palm', 'P.M.'], ['rings', 'let ring']] as const) {
      for (const group of covered(events, mark)) {
        const x = at(group[0]) - 6;
        ctx.fillText(text, x, words);
        const to = at(group[group.length - 1]) + 6;
        const y = words - 4;
        for (let dash = x + ctx.measureText(text).width + 5; dash < to; dash += 8) stroke(ctx, dash, y, Math.min(dash + 4, to), y);
        if (group.length > 1) stroke(ctx, to, y, to, y + 5);
      }
    }
    ctx.restore();
  }, [bars, palette]);
  return <div className="vex-stave vex-choice" ref={ref} />;
}

function stroke(ctx: DrawingContext, x1: number, y1: number, x2: number, y2: number) {
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

/** One line of a pattern on the staff, each note over its number in the tab below. */
export function PatternStaff(props: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const palette = usePaletteVersion();
  const { events, bars, line, width, beatWidth, room, first, once, chart, highlight } = props;
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (first) {
      drawLine(el, props);
      return;
    }
    // Each line takes a while on a slow phone: after the first they are drawn one by one, so the page is not held.
    const later = window.setTimeout(() => drawLine(el, props));
    return () => window.clearTimeout(later);
  }, [events, bars, line, width, beatWidth, room, first, once, chart, highlight, palette]);
  return <div ref={ref} />;
}
