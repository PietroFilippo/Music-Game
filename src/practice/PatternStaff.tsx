import { useEffect, useRef } from 'react';
import { Accidental, Articulation, Barline, Beam, Dot, Formatter, Modifier, Stave, StaveNote, StaveTie, Tuplet, Voice } from 'vexflow/bravura';
import { INK, startDrawing, styleStave } from '../components/notation';
import { KEY_SIGNATURES } from '../music/keys';
import { TICKS_PER_QUARTER } from '../music/timing';
import { usePaletteVersion } from '../theme/useTheme';
import { middleOf, NAMES_ROOM, placeOf, type Chunk } from './layout';
import { BAR_TICKS, beamed, isPlayed, triplets, type Bar, type PatternEvent } from './pattern';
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
}

/** VexFlow leaves four spaces of 10 units above a staff's top line. */
const ABOVE_STAFF = 40;
const STAFF = 40;
/** How far before its note a tie from the line above comes in. */
const TIE_IN = 24;

function drawLine(el: HTMLDivElement, { events, bars, line, width, beatWidth, room: { height, top }, first, once }: Props) {
  const ctx = startDrawing(el, width, height);
  const svg = el.querySelector('svg');
  svg?.setAttribute('viewBox', `0 0 ${width} ${height}`);
  // As wide as its line, like the tab below it.
  svg?.removeAttribute('width');
  svg?.removeAttribute('height');
  svg?.style.removeProperty('width');
  svg?.style.removeProperty('height');
  const end = line[line.length - 1];
  const stave = new Stave(NAMES_ROOM, top - ABOVE_STAFF, end.end - NAMES_ROOM).addClef('treble');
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

  const ink = { fillStyle: INK.glyph, strokeStyle: INK.glyph };
  const signs = neededSigns(events, bars, line[0].from);
  const inLine = events.filter(e => placeOf(line, e.start, beatWidth) !== null);
  // Half of a bar whose one long note is on the line before.
  if (!inLine.length) return;
  const notes = inLine.map(event => {
    const code = `${event.duration}${event.dot ? 'd' : ''}`;
    const keys = writtenKeys(event, bars);
    const dead = event.notes.every(n => n.dead);
    const note = !isPlayed(event)
      ? new StaveNote({ clef: 'treble', keys: [event.duration === 'w' ? 'd/5' : 'b/4'], duration: `${code}r` })
      : new StaveNote({ clef: 'treble', keys: dead ? keys.map(key => `${key}/x`) : keys, duration: code, auto_stem: true });
    if (isPlayed(event) && !dead) {
      signs[events.indexOf(event)].forEach((sign, i) => { if (sign) note.addModifier(new Accidental(sign), i); });
    }
    if (event.dot) Dot.buildAndAttach([note], { all: true });
    note.setStyle(ink);
    note.setLedgerLineStyle(ink);
    return note;
  });
  const noteOf = (event: PatternEvent) => notes[inLine.indexOf(event)];
  // Triplets change their notes' lengths, so they are made before the notes are laid out.
  const tuplets = triplets(inLine).map(group =>
    new Tuplet(group.events.map(noteOf), { num_notes: group.count, notes_occupied: group.count === 6 ? 4 : 2, ratioed: false, bracketed: !group.joined }));
  const beams = beamed(inLine).filter(group => group.length > 1).map(group => new Beam(group.map(noteOf), true));
  // A staccato dot, on the side of the heads.
  for (const event of inLine) {
    if (!event.short) continue;
    const note = noteOf(event);
    note.addModifier(new Articulation('a.').setPosition(note.getStemDirection() > 0 ? Modifier.Position.BELOW : Modifier.Position.ABOVE));
  }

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
  voice.draw(ctx, stave);
  beams.forEach(beam => { beam.setStyle(ink); beam.setContext(ctx).draw(); });
  ctx.setFillStyle(INK.glyph);
  tuplets.forEach(tuplet => tuplet.setContext(ctx).draw());
  // A held note is tied to the one before it; a slur joins a hammer-on, pull-off, slide or release to where it comes from.
  // Across two lines, each has its half: the first tells the reader not to stop there.
  for (const event of events) {
    if (!event.reach || event.notes.length !== 1) continue;
    const { string } = event.notes[0];
    const before = [...events].reverse().find(e => e.start < event.start && e.notes.some(n => n.string === string));
    const [from, to] = [before, event].map(e => (e && inLine.includes(e) ? noteOf(e) : undefined));
    if (!from && !to) continue;
    const tie = new StaveTie({ first_note: from, last_note: to, first_indices: [0], last_indices: [0] });
    // VexFlow starts the second half where the staff's notes may, which is on the clef here.
    if (!from) tie.render_options.first_x_shift = placeOf(line, event.start, beatWidth)! - TIE_IN - stave.getTieStartX();
    tie.setContext(ctx).draw();
  }
}

/** One line of a pattern on the staff, each note over its number in the tab below. */
export function PatternStaff(props: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const palette = usePaletteVersion();
  const { events, bars, line, width, beatWidth, room, first, once } = props;
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (first) return drawLine(el, props);
    // Each line takes a while on a slow phone: after the first they are drawn one by one, so the page is not held.
    const later = window.setTimeout(() => drawLine(el, props));
    return () => window.clearTimeout(later);
  }, [events, bars, line, width, beatWidth, room, first, once, palette]);
  return <div ref={ref} />;
}
