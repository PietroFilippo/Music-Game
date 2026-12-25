import { chartLine, chordsOf, eventsOf, jumpText, type Chart, type ChartMeasure } from '../music/chart';
import { drawnSigns, KEY_SIGNATURES } from '../music/keys';
import { staffStep } from '../music/staff-place';
import { beamGroups, eventTicks, isRest, writtenKey, type Meter, type RhythmEvent } from '../music/timing';

// Where a chart's measures go on the page (ChartNotation draws them): up to
// four to a line, fewer on a phone, every line as wide as the others. Above
// each staff a row for the chord symbols and, where a line needs it, one for
// endings, segno and coda; below it one for the measures' numbers and for
// "Fine", "D.C." and "D.S.".

/** Measures to a line at most, as charts usually have. */
const PER_LINE = 4;
const LEFT = 6;
const CLEF = 48;
const SIGNATURE = 30;
/** A chart may be drawn down to this share of its natural size before a line gives up a measure, and up to this many times it. */
const MIN_SHRINK = 0.85;
const MAX_STRETCH = 1.35;
const STAFF = 40;
const STEM = 36;
/** Room for a triplet's 3 beyond the stems, and air between it and a chord symbol. */
const TRIPLET = 24;
/** The least a chart is drawn in. */
const MIN_WIDTH = 300;

export interface ChartLineLayout {
  measures: number[];
  /** Each measure's left edge and width; the first one's holds the clef and signatures. */
  x: number[];
  widths: number[];
  /** The staff's top line, and the baselines of the rows around it. */
  staffTop: number;
  chordsY: number;
  signsY: number;
  belowY: number;
  /** The band the line takes. */
  y: number;
  height: number;
}

export interface ChartLayout { width: number; height: number; lines: ChartLineLayout[] }

/** Signs written over the chord symbols. */
const hasSigns = (m: ChartMeasure) => !!(m.ending || m.segno || m.coda || m.toCoda || (m.end && m.end > 2));

/** About how wide a chord symbol is drawn. */
export const symbolRoom = (symbol: string) => 10 + 9 * symbol.length;

/** The room a measure's values take, their signs and its chord symbols included. */
export function measureRoom(chart: Chart, index: number): number {
  const m = chart.measures[index];
  const signs = m.start ? 18 : 0;
  const ends = m.end ? 10 : 0;
  const chords = m.chords.reduce((sum, c) => sum + symbolRoom(c.symbol), 0);
  // The number at its left and "D.S. al Coda" at its right share the row below.
  const below = m.jump || m.fine ? 30 + 7.5 * (m.jump ? jumpText(m.jump) : 'Fine').length : 0;
  const least = Math.max(chords + 12, below, m.toCoda ? 92 : 0);
  if (m.content === 'same') return Math.max(64, least) + signs + ends;
  if (m.content === 'slashes') return Math.max(28 + 21 * eventsOf(chart, index).length, least) + signs + ends;
  const values = valueRooms(eventsOf(chart, index), chart.meter).reduce((sum, room) => sum + room, 0);
  return Math.max(30 + values + 11 * signsIn(chart, index), least) + signs + ends;
}

/**
 * The room of each value of a measure in a chart, where notes stand closer than in a line to study: for itself, more
 * by its length, and for its flag when no beam joins it to a neighbor.
 */
export function valueRooms(events: readonly RhythmEvent[], meter: Meter): number[] {
  const beamed = new Set(beamGroups({ meter, measures: [[...events]] }).flat());
  return events.map((event, i) => 13 + eventTicks(event) / 4.5
    + (!isRest(event) && (event.duration === '8' || event.duration === '16') && !beamed.has(i) ? 7 : 0));
}

/** How many sharps, flats and naturals a measure's notes are written with. */
function signsIn(chart: Chart, index: number): number {
  const line = chartLine(chart);
  const before = line.measures.slice(0, index).reduce((sum, events) => sum + events.length, 0);
  return drawnSigns(line).slice(before, before + line.measures[index].length).filter(s => s.sign).length;
}

/** How far the notes of some measures reach above and below the staff, stems included. */
function reach(chart: Chart, measures: readonly number[]) {
  let above = 0;
  let below = 0;
  for (const m of measures) {
    const { content } = chart.measures[m];
    if (typeof content === 'string') continue;
    if ('strums' in content) { below = Math.max(below, STEM - STAFF / 2 + 3); continue; }
    // Under one beam every stem goes the same way: away from the side of the staff where most of its notes are.
    const beamed = beamGroups({ meter: chart.meter, measures: [content.notes] });
    content.notes.forEach((event, i) => {
      if (isRest(event)) return;
      const steps = (beamed.find(group => group.includes(i)) ?? [i]).flatMap(k => { const e = content.notes[k]; return isRest(e) ? [] : [staffStep(writtenKey(e))]; });
      const up = steps.reduce((sum, step) => sum + step - 4, 0) < 0;
      // A beam lies level with its farthest note, or nearly, so the others' stems reach for it.
      const y = (8 - staffStep(writtenKey(event))) * 5;
      const [highest, lowest] = [(8 - Math.max(...steps)) * 5, (8 - Math.min(...steps)) * 5];
      const stem = event.duration === 'w' ? 0 : STEM;
      const three = event.triplet ? TRIPLET : 0;
      above = Math.max(above, up ? stem + three - highest : 6 - y);
      below = Math.max(below, (up ? y + 6 : lowest + stem + three) - STAFF);
    });
  }
  return { above, below };
}

/** Lays a chart out in the drawing units a container offers, or at its natural size. */
export function chartLayout(chart: Chart, available?: number): ChartLayout {
  const keyRoom = chart.key ? KEY_SIGNATURES[chart.key].letters.length * 10 + (KEY_SIGNATURES[chart.key].letters.length ? 6 : 0) : 0;
  const header = (first: boolean) => CLEF + keyRoom + (first ? SIGNATURE : 0);
  const rooms = chart.measures.map((_, i) => measureRoom(chart, i));
  const natural = (line: number[]) => 2 * LEFT + header(line[0] === 0) + line.reduce((sum, i) => sum + rooms[i], 0);
  const limit = available === undefined ? Infinity : Math.max(MIN_WIDTH, available) / MIN_SHRINK;
  const fill = (most: number) => chart.measures.reduce<number[][]>((lines, _, i) => {
    const last = lines[lines.length - 1];
    if (last && last.length < most && natural([...last, i]) <= limit) last.push(i);
    else lines.push([i]);
    return lines;
  }, []);
  // As few lines as it takes, sharing the measures: six in three and three, not in four and two.
  const packed = fill(PER_LINE);
  const shared = fill(Math.ceil(chart.measures.length / packed.length));
  const lines = shared.length === packed.length ? shared : packed;

  const widest = Math.max(...lines.map(natural));
  const width = Math.round(available === undefined ? widest : Math.max(MIN_WIDTH, widest, Math.min(available, widest * MAX_STRETCH)));
  let y = 0;
  const placed = lines.map((measures, k): ChartLineLayout => {
    const head = header(k === 0);
    const room = width - 2 * LEFT - head;
    const total = measures.reduce((sum, i) => sum + rooms[i], 0);
    let at = LEFT;
    const widths = measures.map((i, n) => (n === 0 ? head : 0) + (room * rooms[i]) / total);
    const x = widths.map(w => { const from = at; at += w; return from; });
    const { above, below } = reach(chart, measures);
    const symbols = measures.some(i => chart.measures[i].chords.length);
    const signs = measures.some(i => hasSigns(chart.measures[i]));
    // The swing mark stands where the signs do.
    const over = Math.max(10, above + 8);
    const swing = !!chart.swing && k === 0;
    const top = 6 + (swing ? 30 : signs ? 24 : 0) + (symbols ? 20 : 0) + over;
    const staffTop = y + top;
    const under = Math.max(20, below + 16);
    const line = {
      measures, x, widths, staffTop,
      chordsY: staffTop - over,
      signsY: staffTop - over - (symbols ? 22 : 0),
      belowY: staffTop + STAFF + under,
      y, height: top + STAFF + under + 10,
    };
    y += line.height;
    return line;
  });
  return { width, height: y, lines: placed };
}

/** The chord symbols written over a measure, none over a % (it repeats those before it). */
export const writtenChords = (chart: Chart, index: number) => (chart.measures[index].content === 'same' ? chart.measures[index].chords : chordsOf(chart, index));
