import { vexKeyToMidi } from '../music/guitar';
import { KEY_SIGNATURES, keyScale, type KeyId } from '../music/keys';
import { fifthRoute, fingerNumber, firstPositionOf } from '../music/positions';
import type { ScaleKind } from '../music/scales';
import { randomFrom, shuffle, seeded, type Random } from '../music/theory';
import { DURATION_TICKS, TICKS_PER_QUARTER, type Duration } from '../music/timing';
import { bar, BAR_TICKS, type Bar } from './pattern';

// Lines to read at first sight, made anew each time: four measures of 4/4 whose
// last note is long. A rhythm is put together from halves of a measure, so the
// middle of each one can always be seen, except where a tie goes over it. A
// melody moves mostly by step, has a chord note on every strong beat, turns
// back after a leap and ends at home; what does not come out that way is
// thrown away and made again. The same seed gives the same line.

const BARS = 4;
const HALF = BAR_TICKS / 2;
/** Halves of a measure before the last one, which is always a long note. */
const FREE_HALVES = BARS * 2 - 1;

export interface RhythmStyle {
  /** What half a measure can hold, written as in a pattern. */
  plain: readonly string[];
  /** What the line is about: three halves of it at least. */
  about: readonly string[];
  /** What every line of it has somewhere: a rest ("r"), a dot (".") */
  has?: readonly string[];
  /** Notes held over the middle of a measure or over a bar line, one or two in a line. */
  ties?: boolean;
  /** The strokes of a hand that never stops, down and up at every so many ticks. */
  strokes?: 24 | 12;
}

const oneOf = <T,>(items: readonly T[], random: Random): T => items[Math.floor(random() * items.length)];
/** One of several, each as likely as its weight. */
function weighted<T>(items: readonly T[], weight: (item: T) => number, random: Random): T {
  let at = random() * items.reduce((sum, item) => sum + weight(item), 0);
  return items.find(item => (at -= weight(item)) < 0) ?? items[items.length - 1];
}

/** A note or a rest of a line, and whether it is held from the one before instead of played. */
interface Value { start: number; ticks: number; rest: boolean; held: boolean }
interface Rhythm { bars: string[]; values: Value[] }

const ticksOf = (token: string) => {
  const [, duration, dot, triplet] = token.match(/^(w|h|q|16|8)(\.?)(t?)r?$/)!;
  return DURATION_TICKS[duration as Duration] * (dot ? 1.5 : 1) * (triplet ? 2 / 3 : 1);
};

/** Four measures of rhythm. With a `motif`, the third often goes like the first, as in most tunes. */
function rhythmOf(style: RhythmStyle, random: Random, motif: boolean): Rhythm | null {
  const about = new Set(seeded(Math.floor(random() * 2 ** 31), () => shuffle([...Array(FREE_HALVES).keys()])).slice(0, 3 + Math.floor(random() * 2)));
  const halves = Array.from({ length: FREE_HALVES }, (_, i) => oneOf(about.has(i) ? style.about : style.plain, random));
  if (motif && random() < 0.6) [halves[4], halves[5]] = [halves[0], halves[1]];
  halves.push('h');
  if (halves.filter(half => style.about.includes(half)).length < 3) return null;
  const bars = Array.from({ length: BARS }, (_, i) => `${halves[i * 2]} ${halves[i * 2 + 1]}`);
  // Two measures in a row that go alike leave little to read, and two long notes everywhere even less.
  if (bars.some((b, i) => i > 0 && b === bars[i - 1]) || bars.filter(b => b === 'h h').length > 1) return null;
  if (style.has?.some(mark => !bars.some(b => b.includes(mark)))) return null;
  let at = 0;
  const values = bars.join(' ').split(' ').map((token): Value => {
    const value = { start: at, ticks: ticksOf(token), rest: token.endsWith('r'), held: false };
    at += value.ticks;
    return value;
  });
  if (style.ties) {
    const can = values.flatMap((value, i) => {
      const before = values[i - 1];
      return before && value.start % HALF === 0 && !value.rest && !before.rest && before.ticks <= TICKS_PER_QUARTER ? [i] : [];
    });
    if (!can.length) return null;
    const first = oneOf(can, random);
    // A second one, away from the first.
    const second = can.filter(i => Math.abs(i - first) > 3);
    for (const i of [first, ...(second.length ? [oneOf(second, random)] : [])]) values[i].held = true;
  }
  return { bars, values };
}

interface Played { place: string; finger?: string }

/** A rhythm with what is played at each of its attacks, as bars of a pattern. */
function writeLine({ bars, values }: Rhythm, played: readonly Played[], style: RhythmStyle, rows: Pick<Bar, 'key' | 'flats' | 'respell'>): Bar[] {
  let attack = -1;
  const written = values.map(value => {
    if (value.rest) return null;
    if (!value.held) attack++;
    const { place, finger } = played[attack];
    const down = Math.round((value.start % TICKS_PER_QUARTER) / (style.strokes ?? 1)) % 2 === 0;
    return {
      bar: Math.floor(value.start / BAR_TICKS), note: `${value.held ? '=' : ''}${place}`,
      finger: value.held || !finger ? '-' : finger, stroke: value.held || !style.strokes ? '-' : down ? 'D' : 'U',
    };
  });
  return bars.map((rhythm, i) => {
    const inside = written.filter(w => w?.bar === i).map(w => w!);
    return { ...bar(rhythm, inside.map(w => w.note).join(' '), {
      fingers: inside.map(w => w.finger).join(' '), strokes: inside.map(w => w.stroke).join(' '),
    }), ...rows };
  });
}

/** Far more than any style needs (lines.test.ts): a style that no line can fit is a mistake to be told of, not a page that hangs. */
const TRIES = 20_000;
function found<T>(make: () => T | null): T {
  for (let i = 0; i < TRIES; i++) {
    const made = make();
    if (made) return made;
  }
  throw new Error('No line fits this style');
}

/** A line of rhythm on one note, or on a muted string. */
export function rhythmLine(style: RhythmStyle, place: string, seed: number): Bar[] {
  const random = randomFrom(seed);
  const rhythm = found(() => rhythmOf(style, random, false));
  return writeLine(rhythm, rhythm.values.map(() => ({ place })), style, {});
}

export interface MelodyStyle {
  rhythm: RhythmStyle;
  /** The keys it can be in, by signature. */
  keys: readonly (readonly [KeyId, ScaleKind])[];
  position: 'first' | 'fifth';
  /** The lowest and the highest written note. */
  range: readonly [string, string];
  /** The widest leap, in semitones. */
  leap: number;
  /** Minor with a raised seventh where it goes up to the tonic. */
  raised?: boolean;
}

interface Pitch { key: string; midi: number; /** From 0, the tonic. */ degree: number }

/** The notes of a scale inside a range, from the lowest up. */
function pitchesOf(key: KeyId, mode: ScaleKind, [low, high]: MelodyStyle['range']): Pitch[] {
  const scale = keyScale(key, mode).map((n, degree) => ({ name: `${n.letter.toLowerCase()}${n.accidental}`, degree }));
  return [3, 4, 5, 6].flatMap(octave => scale.map(({ name, degree }) => ({ key: `${name}/${octave}`, midi: vexKeyToMidi(`${name}/${octave}`), degree })))
    .filter(p => p.midi >= vexKeyToMidi(low) && p.midi <= vexKeyToMidi(high)).sort((a, b) => a.midi - b.midi);
}

// The chords behind a melody, as degrees from 0: I, IV, V and vi, or i, iv, v and VI.
const TONIC = [0, 2, 4];
const FOURTH = [3, 5, 0];
const FIFTH = [4, 6, 1];
const SIXTH = [5, 0, 2];
/** Leaps that are hard to hear before playing: the tritone and the sevenths. */
const ROUGH = [6, 10, 11];
/** A fourth or more: after it the line turns back. */
const LEAP = 5;
/** How likely a move is, by its size in steps of the scale. */
const MOVES = [0.6, 4, 2, 1, 1, 0.5, 0.5, 0.4];

function melodyOf(style: MelodyStyle, random: Random): { rhythm: Rhythm; pitches: Pitch[]; key: KeyId } | null {
  const [key, mode] = oneOf(style.keys, random);
  const pool = pitchesOf(key, mode, style.range);
  const rhythm = rhythmOf(style.rhythm, random, true);
  if (!rhythm) return null;
  const attacks = rhythm.values.filter(v => !v.rest && !v.held);
  const chords = [TONIC, oneOf([FOURTH, FIFTH], random), oneOf([TONIC, FOURTH, SIXTH], random), FIFTH];
  const chosen: Pitch[] = [];
  for (const [i, { start }] of attacks.entries()) {
    const chord = chords[Math.floor(start / BAR_TICKS)];
    const strong = start % HALF === 0;
    const [before, earlier] = [chosen[i - 1], chosen[i - 2]];
    const last = i === attacks.length - 1;
    const options = pool.filter(p => {
      if (!before) return TONIC.includes(p.degree);
      const move = p.midi - before.midi;
      if (Math.abs(move) > style.leap || ROUGH.includes(Math.abs(move))) return false;
      const steps = pool.indexOf(p) - pool.indexOf(before);
      if (earlier) {
        const came = before.midi - earlier.midi;
        if (Math.abs(came) >= LEAP && (steps === 0 || Math.sign(move) === Math.sign(came) || Math.abs(steps) > 2)) return false;
        if (steps === 0 && came === 0) return false;
      }
      // Home, by a step, or from the fifth below or above it.
      if (last) return p.degree === 0 && (Math.abs(steps) === 1 || (before.degree === 4 && Math.abs(steps) > 1));
      return chord.includes(p.degree) || (!strong && Math.abs(steps) <= 1);
    });
    if (!options.length) return null;
    const direction = earlier ? Math.sign(before.midi - earlier.midi) : 0;
    chosen.push(before ? weighted(options, p => {
      const steps = pool.indexOf(p) - pool.indexOf(before);
      return (MOVES[Math.abs(steps)] ?? 0.2) * (direction !== 0 && Math.sign(steps) === direction ? 1.5 : 1);
    }, random) : oneOf(options, random));
  }
  const pitches = style.raised ? raise(chosen) : chosen;
  return pitches && worthReading(pitches, key) ? { rhythm, pitches, key } : null;
}

/** Raises each seventh that goes up to the tonic; null when there is none, or when it would come after its natural self or by an awkward step. */
function raise(pitches: readonly Pitch[]): Pitch[] | null {
  const raised = pitches.map((p, i) => {
    const next = pitches[i + 1];
    return p.degree === 6 && next?.degree === 0 && next.midi > p.midi ? { ...p, key: p.key.replace('/', '#/'), midi: p.midi + 1 } : p;
  });
  const awkward = raised.some((p, i) => {
    const before = raised[i - 1];
    if (!before) return false;
    const move = Math.abs(p.midi - before.midi);
    return ROUGH.includes(move) || (move === 1 && p.degree === before.degree) || (move === 3 && (p.degree + 7 - before.degree) % 7 === 1);
  });
  return awkward || raised.every((p, i) => p === pitches[i]) ? null : raised;
}

/** Enough different notes, no going to and fro between two of them, and the signature put to use. */
function worthReading(pitches: readonly Pitch[], key: KeyId): boolean {
  const names = pitches.map(p => p.key);
  if (new Set(names).size < Math.min(5, Math.ceil(names.length / 2))) return false;
  if (names.some((n, i) => i >= 4 && n === names[i - 2] && n === names[i - 4] && names[i - 1] === names[i - 3])) return false;
  const { letters } = KEY_SIGNATURES[key];
  return letters.length === 0 || names.filter(n => letters.some(l => l.toLowerCase() === n[0])).length >= 2;
}

/** How many lines are made to take the one with the most notes to work on. */
const CHOICE = 8;

/** A melody to read, with as many of the notes in `weak` as a few tries give. */
export function melodyLine(style: MelodyStyle, seed: number, weak: readonly string[] = []): Bar[] {
  const random = randomFrom(seed);
  const made = Array.from({ length: weak.length ? CHOICE : 1 }, () => found(() => melodyOf(style, random)));
  const worked = (line: typeof made[number]) => new Set(line.pitches.map(p => p.key).filter(k => weak.includes(k))).size;
  const { rhythm, pitches, key } = made.reduce((best, line) => (worked(line) > worked(best) ? line : best));
  const keys = pitches.map(p => p.key);
  const places = style.position === 'first' ? keys.map(k => firstPositionOf(k)[0]) : fifthRoute(keys);
  // A note played again stays on its string, though fifth position may have two places for it.
  keys.forEach((k, i) => { if (k === keys[i - 1]) places[i] = places[i - 1]; });
  const flats = KEY_SIGNATURES[key].sign === 'b';
  return writeLine(rhythm, places.map(p => ({
    place: `${p.string + 1}/${p.fret}`,
    // In first position each finger has its fret.
    finger: p.fret === 0 ? '-' : String(style.position === 'first' ? p.fret : fingerNumber(p)),
  })), style.rhythm, {
    key, ...(flats && { flats }),
    // D minor's raised seventh: in a key with flats the same fret would be written as one.
    ...(flats && style.raised && { respell: 'db=c#' }),
  });
}
