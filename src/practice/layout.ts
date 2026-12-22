import { TICKS_PER_QUARTER } from '../music/timing';
import { BAR_TICKS, BEATS, isPlayed, notesPerBeat, type PatternEvent } from './pattern';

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
/** In a line to read, where no fret has two digits, a phone holds a whole bar: the least a beat takes there, a note, and a sign before one. */
const TIGHT_BEAT = 36;
const TIGHT_NOTE = 15;
const TIGHT_SIGN = 12;
const MAX_BEAT = 150;
/** A line may be drawn down to this share of its natural size before it is split. */
const MIN_SHRINK = 0.88;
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
  /** The least a beat takes, instead of what its fullest beat asks for. */
  beat?: number;
  /** The notes of the pattern's fullest beat, when they are already known. */
  fullest?: number;
}

/** The room a key signature takes after the clef. */
export const keyRoom = (signs: number): number => (signs ? signs * KEY_SIGN + KEY_PAD : 0);

const fullestBeat = (events: readonly PatternEvent[], bars: number) =>
  Math.max(1, ...Array.from({ length: bars }, (_, b) => notesPerBeat(events, b)).flat());

/**
 * The least width of a beat that keeps the notes of a line to read apart: by
 * the time between each two, and the sign before the second. The first of a
 * bar has its own room for one.
 */
export const tightBeat = (events: readonly PatternEvent[], signs: readonly (readonly string[])[]): number =>
  Math.max(TIGHT_BEAT, ...events.map((event, i) => (event.onset === 0 ? 0
    : ((TIGHT_NOTE + (signs[i].some(Boolean) ? TIGHT_SIGN : 0)) * TICKS_PER_QUARTER) / (event.start - events[i - 1].start))));

export function layoutPattern(
  events: readonly PatternEvent[], bars: number, { available = DEFAULT_WIDTH, signs = false, keySigns = 0, beat, fullest = fullestBeat(events, bars) }: Options = {},
): PatternLayout {
  const pad = BAR_PAD + (signs ? SIGN_ROOM : 0);
  const natural = beat ?? Math.max(MIN_BEAT, fullest * NOTE_ROOM);
  const head = (first: boolean) => NAMES_ROOM + (first ? HEAD_FIRST : HEAD) + keyRoom(keySigns);
  const room = (beats: number, chunks: number, first: boolean) =>
    head(first) + chunks * pad + beats * natural + END_PAD;
  const limit = available / MIN_SHRINK;
  // A bar stays whole where a line can hold it; otherwise it is split in halves, or into its beats.
  const split = [1, 2, BEATS].find(parts => room(BEATS / parts, 1, true) <= limit) ?? BEATS;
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
