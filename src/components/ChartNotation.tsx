import { useEffect, useMemo, useRef } from 'react';
import { Barline, Beam, Dot, Formatter, Glyph, Stave, StaveNote, StaveTie, Voice } from 'vexflow/bravura';
import { useI18n } from '../hooks/useI18n';
import { useMediaQuery } from '../hooks/useMediaQuery';
import { chartLine, eventsOf, jumpText, onsetsOf, type Chart, type ChartSign } from '../music/chart';
import { drawnSigns } from '../music/keys';
import { beamGroups, eventTicks, isRest, METERS, type RhythmEvent } from '../music/timing';
import { chordText } from '../practice/text';
import { usePaletteVersion } from '../theme/useTheme';
import { chartLayout, valueRooms, writtenChords, type ChartLayout } from './chart-layout';
import { RING_CLEAR, tripletMarks, useAvailableUnits } from './MeasureNotation';
import { drawHalo, drawSwingMark, fitDrawing, INK, inkNote, READOUT_FONT, startDrawing, styleStave, TEXT_FONT, type DrawingContext } from './notation';

interface Props {
  chart: Chart;
  /** What a screen reader says for it (see describeChart). */
  label: string;
  /** The drawing units to lay it out in, where the container cannot be measured (the quiz's stage). */
  available?: number;
  /** A value to ring: its measure and its place in it, from 0. */
  ringed?: { measure: number; event: number };
  /** A sign to ring, by the measure it is written on. */
  ringedSign?: { measure: number; sign: ChartSign };
  /** A measure to mark, from 0: the one the question starts from. */
  marked?: number;
  /** The measure being played, which a light follows. */
  playing?: number | null;
  /** The measures' numbers under them. */
  numbers?: boolean;
}

const STAFF = 40;

/** A value of a chart as VexFlow draws it: a note, a rest, a slash head with its stem, or a slash of one beat, which has none. */
function chartNote(event: RhythmEvent, kind: 'notes' | 'strums' | 'slashes', sign?: { sign: string; courtesy: boolean }): StaveNote {
  const code = `${event.duration}${event.dot ? 'd' : ''}`;
  let note: StaveNote;
  if (isRest(event)) note = new StaveNote({ clef: 'treble', keys: [event.duration === 'w' ? 'd/5' : 'b/4'], duration: `${code}r` });
  else if (kind === 'notes') {
    const [name, octave] = event.pitch!.split('/');
    return withDot(inkNote('treble', `${name[0]}${sign?.sign ?? ''}/${octave}`, false, code, sign?.courtesy), event);
  } else note = new StaveNote({ clef: 'treble', keys: ['b/4'], duration: `${code}s`, stem_direction: -1 });
  note.setStyle({ fillStyle: INK.glyph, strokeStyle: INK.glyph });
  if (kind === 'slashes') note.setStemStyle({ fillStyle: 'transparent', strokeStyle: 'transparent' });
  return withDot(note, event);
}

function withDot(note: StaveNote, event: RhythmEvent): StaveNote {
  if (event.dot) {
    Dot.buildAndAttach([note], { all: true });
    Dot.getDots(note).forEach(dot => dot.setStyle({ fillStyle: INK.glyph, strokeStyle: INK.glyph }));
  }
  return note;
}

const headX = (note: StaveNote) => (note.getNoteHeadBeginX() + note.getNoteHeadEndX()) / 2;

function drawChart(el: HTMLDivElement, chart: Chart, { width, height, lines }: ChartLayout, { ringed, ringedSign, numbers, lang }: Pick<Props, 'ringed' | 'ringedSign' | 'numbers'> & { lang: 'pt' | 'en' }) {
  const ctx = startDrawing(el, width, height);
  const info = METERS[chart.meter];
  const line = chartLine(chart);
  const signs = drawnSigns(line);
  const firstOf = line.measures.map((_, i) => line.measures.slice(0, i).reduce((sum, events) => sum + events.length, 0));
  const drawn: DrawnMeasure[] = [];
  const text = (value: string, x: number, y: number, { size = 14, weight = 600, color = INK.glyph, font = TEXT_FONT, align = 'left' }:
  { size?: number; weight?: number; color?: string; font?: string; align?: 'left' | 'right' | 'center' } = {}) => {
    ctx.save();
    ctx.setFont(font, size, weight);
    ctx.setFillStyle(color);
    const w = ctx.measureText(value).width;
    ctx.fillText(value, align === 'left' ? x : align === 'right' ? x - w : x - w / 2, y);
    ctx.restore();
    return w;
  };
  const glyph = (code: string, x: number, y: number, size = 28) => {
    ctx.save();
    ctx.setFillStyle(INK.glyph);
    Glyph.renderGlyph(ctx, x, y, size, code);
    ctx.restore();
  };
  /** A soft box around a sign the question asks about. */
  const ringBox = (x: number, y: number, w: number, h: number) => {
    ctx.save();
    ctx.setFillStyle(INK.halo);
    ctx.setStrokeStyle(INK.highlight);
    ctx.setLineWidth(1.5);
    // A path of its own: VexFlow's rectangle takes no stroke color.
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + w, y);
    ctx.lineTo(x + w, y + h);
    ctx.lineTo(x, y + h);
    ctx.lineTo(x, y);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  };
  const asks = (m: number, sign: ChartSign) => ringedSign?.measure === m && ringedSign.sign === sign;

  lines.forEach(({ measures, x, widths, staffTop, chordsY, signsY, belowY }, k) => {
    measures.forEach((m, i) => {
      const data = chart.measures[m];
      const [left, w] = [x[i], widths[i]];
      const right = left + w;
      const next = chart.measures[m + 1];
      const kind = data.content === 'same' ? 'same' : typeof data.content === 'string' ? 'slashes' : 'notes' in data.content ? 'notes' : 'strums';
      const stave = new Stave(left, staffTop - STAFF, w);
      if (i === 0) {
        stave.addClef('treble');
        if (chart.key && chart.key !== 'C') stave.addKeySignature(chart.key);
        if (k === 0) stave.addTimeSignature(info.signature);
      }
      stave.setBegBarType(data.start ? Barline.type.REPEAT_BEGIN : i === 0 ? Barline.type.SINGLE : Barline.type.NONE);
      stave.setEndBarType(data.end ? Barline.type.REPEAT_END
        // The double bar before a coda, and at the end of the piece.
        : m === chart.measures.length - 1 ? Barline.type.END : next?.coda || data.fine || data.jump ? Barline.type.DOUBLE
          // The next measure's opening repeat draws its own bar, when it stands on this line.
          : next?.start && i < measures.length - 1 ? Barline.type.NONE : Barline.type.SINGLE);
      // Behind the bar lines; how often to play stands over the closing one, and belongs to it.
      if (asks(m, 'start')) ringBox(stave.getNoteStartX() - 18, staffTop - 6, 27, STAFF + 12);
      const times = data.end && data.end > 2 ? staffTop - signsY + 10 : 0;
      if (asks(m, 'end')) ringBox(right - (times ? 28 : 17), staffTop - 6 - times, times ? 33 : 22, STAFF + 12 + times);
      styleStave(stave).setContext(ctx).draw();
      const start = stave.getNoteStartX() + 14;
      const end = right - (data.end ? 14 : 5);

      const events = kind === 'same' ? [] : eventsOf(chart, m);
      if (kind === 'same') {
        const middle = (start - 14 + end) / 2;
        if (asks(m, 'same')) ringBox(middle - 18, staffTop - 5, 36, STAFF + 10);
        glyph('repeat1Bar', middle - 11, staffTop + STAFF / 2, 38);
        drawn[m] = { notes: [], events: [], line: k, slashed: false };
      } else {
        const notes = events.map((event, n) => chartNote(event, kind, kind === 'notes' ? signs[firstOf[m] + n] : undefined));
        const measureLine = { meter: chart.meter, measures: [events] };
        const at = events.map((event, n) => ({ event, flat: n }));
        const beams = kind === 'slashes' ? [] : beamGroups(measureLine)
          .map(group => new Beam(group.map(n => notes[n]), kind === 'notes').setStyle({ fillStyle: INK.glyph, strokeStyle: INK.glyph }) as Beam);
        const tuplets = kind === 'slashes' ? [] : tripletMarks(measureLine, at, notes);
        const voice = new Voice({ num_beats: info.measure / 12, beat_value: 16 }).setMode(Voice.Mode.SOFT).addTickables(notes);
        new Formatter().joinVoices([voice]).format([voice], Math.max(30, end - start));
        voice.setStave(stave);
        notes.forEach(note => note.setStave(stave));
        // Each value by its own length, with room for the signs before the notes.
        const own = kind === 'slashes' ? events.map(() => 1) : valueRooms(events, chart.meter);
        const rooms = own.map((room, n) => room + (kind === 'notes' && signs[firstOf[m] + n + 1]?.sign && n < events.length - 1 ? 11 : 0));
        const scale = (end - start) / rooms.reduce((sum, room) => sum + room, 0);
        let place = start + (kind === 'notes' && signs[firstOf[m]]?.sign ? 9 : 0);
        // A measure of silence has its rest in the middle.
        if (events.length === 1 && isRest(events[0]) && events[0].duration === 'w') place = (start - 14 + end) / 2;
        notes.forEach((note, n) => {
          const context = note.checkTickContext();
          context.setX(context.getX() + place - headX(note));
          place += rooms[n] * scale * (n === 0 && place > start ? (end - place) / (end - start) : 1);
        });
        if (asks(m, 'slashes') || asks(m, 'strums')) ringBox(headX(notes[0]) - 13, staffTop - 5, headX(notes[notes.length - 1]) - headX(notes[0]) + 26, STAFF + 20);
        if (ringed?.measure === m) {
          drawHalo(ctx, notes[ringed.event]);
          // The dot of a ringed note stands clear of the ring, as in MeasureNotation.
          Dot.getDots(notes[ringed.event]).forEach(dot => dot.setXShift(dot.getXShift() + RING_CLEAR));
        }
        voice.draw(ctx, stave);
        beams.forEach(beam => beam.setContext(ctx).draw());
        ctx.setFillStyle(INK.glyph);
        tuplets.forEach(tuplet => tuplet.setContext(ctx).draw());
        drawn[m] = { notes, events, line: k, slashed: kind === 'strums' };
      }

      // Chord symbols start over the value they come in on.
      const onsets = onsetsOf(events);
      const symbols = writtenChords(chart, m).map(({ symbol, beat }) => {
        const tick = (beat - 1) * info.beat;
        const { notes } = drawn[m];
        const on = onsets.indexOf(tick);
        const after = onsets.findIndex(o => o > tick);
        const before = after < 0 ? onsets.length - 1 : after - 1;
        const place = !notes.length || (on === 0 && beat === 1) ? start - 6 : on >= 0 ? headX(notes[on]) - 6
          // A symbol on a beat where no value starts stands between its neighbors.
          : headX(notes[before]) - 6 + ((after < 0 ? end : headX(notes[after])) - headX(notes[before])) * ((tick - onsets[before]) / eventTicks(events[before]));
        return { said: chordText(symbol, lang), place };
      });
      if (asks(m, 'chord') && symbols.length) {
        // All the symbols of the measure: a question about one of them is about how they share it.
        ctx.setFont(TEXT_FONT, 16, 700);
        const last = symbols[symbols.length - 1];
        ringBox(symbols[0].place - 5, chordsY - 17, last.place - symbols[0].place + ctx.measureText(last.said).width + 10, 23);
      }
      for (const { said, place } of symbols) text(said, place, chordsY, { size: 16, weight: 700 });

      // Endings: a bracket over their measures, closed where a repeat closes, open over the last one.
      if (data.ending) {
        const first = !chart.measures[m - 1]?.ending || chart.measures[m - 1].ending!.join() !== data.ending.join();
        const lastOne = !next?.ending || next.ending.join() !== data.ending.join();
        const top = signsY - 17;
        if (first && asks(m, 'ending')) ringBox(left + 1, top - 4, 30, 24);
        ctx.save();
        ctx.setStrokeStyle(INK.glyph);
        ctx.setLineWidth(1.3);
        const stroke = (x1: number, y1: number, x2: number, y2: number) => { ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); };
        stroke(left + (first ? 3 : 0), top, right - (lastOne ? 3 : 0), top);
        if (first) stroke(left + 3, top, left + 3, top + 17);
        if (lastOne && data.end) stroke(right - 3, top, right - 3, top + 17);
        ctx.restore();
        if (first) text(`${data.ending.join(', ')}.`, left + 9, signsY - 1, { size: 13 });
      }
      if (data.segno) {
        if (asks(m, 'segno')) ringBox(left - 3, signsY - 19, 25, 26);
        glyph('segno', left + 2, signsY - 6, 26);
      }
      if (data.coda) {
        if (asks(m, 'coda')) ringBox(left - 3, signsY - 19, 29, 26);
        glyph('coda', left + 3, signsY - 1, 21);
        text('Coda', left + 28, signsY - 1, { size: 13 });
      }
      if (data.toCoda) {
        const from = right - 24;
        ctx.setFont(TEXT_FONT, 13, 600);
        if (asks(m, 'toCoda')) ringBox(from - 9 - ctx.measureText('To Coda').width, signsY - 19, ctx.measureText('To Coda').width + 36, 26);
        glyph('coda', from, signsY - 1, 21);
        text('To Coda', from - 5, signsY - 1, { size: 13, align: 'right' });
      }
      if (data.end && data.end > 2) text(`${data.end}x`, right - 4, signsY - 1, { size: 13, align: 'right' });
      const last = data.jump ? jumpText(data.jump) : data.fine ? 'Fine' : '';
      if (last) {
        ctx.setFont(TEXT_FONT, 13, 700);
        const wide = ctx.measureText(last).width;
        if (asks(m, 'jump') || asks(m, 'fine')) ringBox(right - wide - 9, belowY - 14, wide + 12, 20);
        text(last, right - 3, belowY, { size: 13, weight: 700, align: 'right' });
      }
      if (numbers) text(String(m + 1), (i === 0 ? start - 14 : left) + 5, belowY, { size: 12, weight: 500, color: INK.muted, font: READOUT_FONT });
    });
    if (k === 0 && chart.swing) drawSwingMark(ctx, x[0] + 2, signsY - 1);
  });

  drawTies(ctx, drawn);
  fitDrawing(el, width, height);
}

/** The notes of a measure as drawn, for ties that cross a bar line. */
interface DrawnMeasure { notes: StaveNote[]; events: RhythmEvent[]; line: number; slashed: boolean }

/** Ties, over bar lines and from one line to the next. */
function drawTies(ctx: DrawingContext, drawn: DrawnMeasure[]) {
  drawn.forEach(({ notes, events, line, slashed }, m) => events.forEach((event, n) => {
    if (isRest(event) || !event.tie) return;
    const to = n < events.length - 1 ? { note: notes[n + 1], line } : { note: drawn[m + 1]?.notes[0], line: drawn[m + 1]?.line };
    if (!to.note) return;
    if (to.line === line) {
      const tie = new StaveTie({ first_note: notes[n], last_note: to.note, first_indices: [0], last_indices: [0] });
      // Slash heads are wide and tall: the tie goes from the middle of one to the middle of the next, over them.
      if (slashed) Object.assign(tie.render_options, { first_x_shift: -7, last_x_shift: 7, y_shift: 12 });
      tie.setContext(ctx).draw();
    } else {
      new StaveTie({ first_note: notes[n], first_indices: [0] }).setContext(ctx).draw();
      new StaveTie({ last_note: to.note, last_indices: [0] }).setContext(ctx).draw();
    }
  }));
}

/**
 * A guitar chart: up to four measures to a line, chord symbols over them, and
 * melodies, slashes or written strums on the staff, with repeats, endings,
 * segno, coda and jumps where charts print them.
 */
export function ChartNotation({ chart, label, available: given, ringed, ringedSign, marked, playing = null, numbers = true }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const { lang } = useI18n();
  const measured = useAvailableUnits(ref, given === undefined);
  const phone = useMediaQuery('(max-width: 480px)');
  const available = given ?? measured ?? (phone ? 330 : undefined);
  const content = JSON.stringify(chart);
  const layout = useMemo(() => chartLayout(JSON.parse(content), available), [content, available]);
  const palette = usePaletteVersion();
  const rings = JSON.stringify([ringed ?? null, ringedSign ?? null]);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const [note, sign] = JSON.parse(rings);
    drawChart(el, JSON.parse(content), layout, { ringed: note ?? undefined, ringedSign: sign ?? undefined, numbers, lang });
  }, [content, layout, rings, numbers, lang, palette]);

  // The marked measure and the one being played are lights over the drawing, so following a playback redraws nothing.
  const box = (m: number) => {
    const line = layout.lines.find(l => l.measures.includes(m));
    if (!line) return undefined;
    const i = line.measures.indexOf(m);
    const pct = (value: number, of: number) => `${(value / of) * 100}%`;
    return { left: pct(line.x[i], layout.width), width: pct(line.widths[i], layout.width), top: pct(line.staffTop - 8, layout.height), height: pct(STAFF + 16, layout.height) };
  };
  return (
    <div className="chart" role="img" aria-label={label}>
      <div className="vex-stave vex-chart" ref={ref} />
      {marked !== undefined && <span className="chart-measure marked" style={box(marked)} />}
      {playing !== null && <span className="chart-measure playing" style={box(playing)} />}
    </div>
  );
}
