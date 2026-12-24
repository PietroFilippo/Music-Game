import { TICKS_PER_QUARTER } from '../music/timing';
import { BAR_TICKS, beamed, BEATS, isPlayed, notesPerBeat, type Bar, type PatternEvent } from './pattern';

// Where a pattern's notes go on the page. Every beat takes the same width, on
// every line, so the distance between two numbers is the time between them:
// three notes to a click stand wider apart than four, and the line of the
// play-along moves at a steady speed. Bars that do not fit a line are split at
// a beat, without a bar line there.

/** Room at the left for the string names. */
export const NAMES_ROOM = 26;
/** Room for the clef, and for the clef and the time signature on the first line. */
const HEAD = 38;
const HEAD_FIRST = 60;
/** More of it for a key signature: for each of its signs, and once after them. */
const KEY_SIGN = 11;
const KEY_PAD = 14;
/** From a bar line to the bar's first note, and from the end of the last beat to a line's end. */
const BAR_PAD = 18;
const END_PAD = 6;
/** More of it when a bar's first written note has a sharp or flat before it. */
const SIGN_ROOM = 14;
/** The least room a note takes, the least a beat takes, and the most a beat is stretched to. */
const NOTE_ROOM = 24;
const MIN_BEAT = 46;
/** On the staff: the least a beat takes, a note, a sign before it, and the flag of the one before. */
const STAFF_BEAT = 36;
const STAFF_NOTE = 15;
const STAFF_SIGN = 12;
const STAFF_FLAG = 7;
const MAX_BEAT = 150;
/** A line may be drawn down to this share of its natural size to take one more bar. */
const MIN_SHRINK = 0.88;
/** And a bar, before it is split; more so in a line to read, and in a chart shown in a question: both are read in one piece. */
const MIN_SHRINK_BAR = 0.85;
const MIN_SHRINK_READ = 0.77;
/** Without a container to measure. */
const DEFAULT_WIDTH = 640;

export interface Chunk {
  bar: number;
  /** The ticks of the pattern it covers. */
  from: number;
  to: number;
  /** Its left edge, the place of its first tick and its right edge. */
  x: number;
  start: number;
  end: number;
  /** Whether a bar line closes it. */
  closes: boolean;
}

export interface PatternLayout {
  width: number;
  beatWidth: number;
  lines: Chunk[][];
}

const beatsOf = (chunk: { from: number; to: number }) => (chunk.to - chunk.from) / TICKS_PER_QUARTER;

interface Options {
  /** The width to fill, in drawing units. */
  available?: number;
  /** Leaves room for a sign before a bar's first note. */
  signs?: boolean;
  /** How many sharps or flats its key signature has, on every line. */
  keySigns?: number;
  /** The least a beat takes on the staff (`staffBeat`). */
  beat?: number;
  /** A line to read: no fret has two digits, so the staff alone says how close its notes can be. */
  reads?: boolean;
  /** Drawn as a printed chart, in a question or a lesson. */
  chart?: boolean;
  /** The notes of the pattern's fullest beat, when they are already known. */
  fullest?: number;
}

/** The room a key signature takes after the clef. */
export const keyRoom = (signs: number): number => (signs ? signs * KEY_SIGN + KEY_PAD : 0);

const fullestBeat = (events: readonly PatternEvent[], bars: number) =>
  Math.max(1, ...Array.from({ length: bars }, (_, b) => notesPerBeat(events, b)).flat());

/**
 * The least width of a beat that keeps the notes on a staff apart: by the time
 * between each two, the sign before the second and the flag of the first. The
 * first note of a bar has its own room for a sign.
 */
export function staffBeat(events: readonly PatternEvent[], signs: readonly (readonly string[])[]): number {
  const flagged = new Set(beamed(events).filter(group => group.length === 1).flat());
  return Math.max(STAFF_BEAT, ...events.map((event, i) => {
    if (event.onset === 0) return 0;
    const before = events[i - 1];
    const room = STAFF_NOTE + (signs[i].some(Boolean) ? STAFF_SIGN : 0) + (flagged.has(before) ? STAFF_FLAG : 0);
    return (room * TICKS_PER_QUARTER) / (event.start - before.start);
  }));
}

export function layoutPattern(
  events: readonly PatternEvent[], bars: number, { available = DEFAULT_WIDTH, signs = false, keySigns = 0, beat = 0, reads = false, chart = false, fullest = fullestBeat(events, bars) }: Options = {},
): PatternLayout {
  const pad = BAR_PAD + (signs ? SIGN_ROOM : 0);
  const natural = Math.max(beat, reads ? 0 : MIN_BEAT, reads ? 0 : fullest * NOTE_ROOM);
  const head = (first: boolean) => NAMES_ROOM + (first ? HEAD_FIRST : HEAD) + keyRoom(keySigns);
  const room = (beats: number, chunks: number, first: boolean) =>
    head(first) + chunks * pad + beats * natural + END_PAD;
  const limit = available / MIN_SHRINK;
  // A bar stays whole where a line can hold it; otherwise it is split in halves, or into its beats.
  const split = [1, 2, BEATS].find(parts => room(BEATS / parts, 1, true) <= available / (reads || chart ? MIN_SHRINK_READ : MIN_SHRINK_BAR)) ?? BEATS;
  const step = BAR_TICKS / split;
  const pieces = Array.from({ length: bars * split }, (_, i) => ({
    bar: Math.floor(i / split), from: i * step, to: (i + 1) * step, closes: (i + 1) % split === 0,
  }));

  const beatsIn = (line: typeof pieces) => line.reduce((sum, piece) => sum + beatsOf(piece), 0);
  const fill = (most: number) => {
    const lines: (typeof pieces)[] = [];
    for (const piece of pieces) {
      const last = lines[lines.length - 1];
      // Parts of a bar never share a line: the room left before a bar would come between two of its beats.
      if (split === 1 && last && last.length < most && room(beatsIn(last) + beatsOf(piece), last.length + 1, lines.length === 1) <= limit) last.push(piece);
      else lines.push([piece]);
    }
    return lines;
  };
  // As few lines as it takes, sharing the bars: four in two and two, not in three and one.
  const packed = fill(Infinity);
  const shared = fill(Math.ceil(pieces.length / packed.length));
  const lines = shared.length === packed.length ? shared : packed;
  // One beat width for every line: as wide as the fullest line allows.
  const beatWidth = Math.min(MAX_BEAT, ...lines.map((line, i) =>
    natural + Math.max(0, available - room(beatsIn(line), line.length, i === 0)) / beatsIn(line)));
  const placed = lines.map((line, i) => {
    let x = head(i === 0);
    return line.map((piece): Chunk => {
      const start = x + pad;
      const end = start + beatsOf(piece) * beatWidth;
      const chunk = { ...piece, x, start, end };
      x = end;
      return chunk;
    });
  });
  const width = Math.ceil(Math.max(...placed.map(line => line[line.length - 1].end)) + END_PAD);
  return { width, beatWidth, lines: placed };
}

/**
 * How large a pattern is drawn in `pixels`, from `least` to `most`: as large as
 * it goes without needing another line, and no larger once it takes three.
 */
export function fitScale(events: readonly PatternEvent[], bars: number, { pixels, least, most, ...options }: Omit<Options, 'available' | 'fullest'> & { pixels: number; least: number; most: number }): number {
  const fullest = fullestBeat(events, bars);
  const linesAt = (scale: number) => layoutPattern(events, bars, { ...options, available: pixels / scale, fullest }).lines.length;
  const lines = linesAt(least);
  if (lines > 2) return least;
  let scale = least;
  while (scale + 0.1 <= most + 0.001 && linesAt(scale + 0.1) === lines) scale += 0.1;
  return scale;
}

// The rows of the tab's drawing, in drawing units: the space between two strings, and the height of each row.
export const GAP = 14;
export const STEM = 34;
export const STRINGS = 5 * GAP;
const CHORDS = 20;
const GROUPS = 20;
const COUNTS = 20;
const TRIPLETS = 13;
const STEMS = 40;
const UNDER = 14;
/** More under the strings where a note has two signs, one below the other: an accent and a staccato dot. */
export const SECOND_SIGN = 8;
const ROW = 19;

/** Where each row that a pattern uses starts, on every line of it, and the height of a line of tab. */
export function tabRows(events: readonly PatternEvent[], bars: readonly Bar[], { groups = false, ring = false }: { groups?: boolean; ring?: boolean } = {}) {
  let y = 2;
  const row = (used: boolean, height: number) => { const at = y; if (used) y += height; return at; };
  return {
    chords: row(events.some(e => e.chord), CHORDS) + 14,
    groups: row(groups, GROUPS) + 13,
    counts: row(true, COUNTS) + 14,
    triplets: row(events.some(e => e.triplet), TRIPLETS) + 11,
    stems: row(true, STEMS),
    strings: row(true, STRINGS + UNDER + (events.some(e => e.accent && (e.short || e.tenuto)) ? SECOND_SIGN : 0)),
    strokes: row(events.some(e => e.stroke), ROW) + 9,
    fingers: row(events.some(e => e.finger), ROW) + 13,
    degrees: row(bars.some(b => b.root), ROW) + 13,
    marks: row(ring || events.some(e => e.palm || e.rings), ROW) + 13,
    height: y + 2,
  };
}

/** The place of a tick on a line, or null when another line holds it. */
export function placeOf(line: readonly Chunk[], tick: number, beatWidth: number): number | null {
  const chunk = line.find(c => c.from <= tick && tick < c.to);
  return chunk ? chunk.start + ((tick - chunk.from) / TICKS_PER_QUARTER) * beatWidth : null;
}

/** Where an event is drawn: at its tick, or a whole rest in the middle of its bar, or of the part of it on this line. */
export function middleOf(line: readonly Chunk[], event: PatternEvent, beatWidth: number): number {
  const x = placeOf(line, event.start, beatWidth)!;
  if (isPlayed(event) || event.duration !== 'w') return x;
  const chunk = line.find(c => c.from === event.start)!;
  return x + ((beatsOf(chunk) - 1) / 2) * beatWidth;
}
