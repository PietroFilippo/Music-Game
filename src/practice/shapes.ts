import { OPEN_STRING_MIDI } from '../music/guitar';
import type { ScaleKind } from '../music/scales';
import { bar, type Bar } from './pattern';
import { nameOf, writtenKey } from './staff-room';

// Shapes that move along the neck: written once, from the root A or D, and
// played from any root by moving every fret by the same distance. None of them
// has an open string, so its fingers stay the same everywhere.

/** How a key is written: its root's name, and what its notes need to be spelled right on the staff. */
export interface Spelling { root: string; flats?: boolean; respell?: string }

// By pitch class from C. A scale has seven letters, one of each; a triad is
// written from the roots of the Reference screen, the same for major and minor.
const MAJOR: readonly Spelling[] = [
  { root: 'C' }, { root: 'Db', flats: true }, { root: 'D' }, { root: 'Eb', flats: true }, { root: 'E' }, { root: 'F', flats: true },
  { root: 'F#', respell: 'f=e#' }, { root: 'G' }, { root: 'Ab', flats: true }, { root: 'A' }, { root: 'Bb', flats: true }, { root: 'B' },
];
const MINOR: readonly Spelling[] = [
  { root: 'C', flats: true }, { root: 'C#' }, { root: 'D', flats: true }, { root: 'Eb', flats: true, respell: 'b=cb' }, { root: 'E' }, { root: 'F', flats: true },
  { root: 'F#' }, { root: 'G', flats: true }, { root: 'G#' }, { root: 'A' }, { root: 'Bb', flats: true }, { root: 'B' },
];
/** The chord on a root: its triad is spelled like the scale, but for the two roots that have two names. */
const chordSpelling = (pitch: number, mode: ScaleKind): Spelling => {
  if (pitch === 1) return { root: 'C#', ...(mode === 'major' && { respell: 'f=e#' }) };
  if (pitch === 8) return { root: 'Ab', flats: true, ...(mode === 'minor' && { respell: 'b=cb' }) };
  return (mode === 'major' ? MAJOR : MINOR)[pitch];
};
const scaleSpelling = (pitch: number, mode: ScaleKind): Spelling => (mode === 'major' ? MAJOR : MINOR)[pitch];
/** The name of a key's root, as the exercise that is played in it writes it: "Db", "C#". */
export const keyRoot = (pitch: number, names: 'major' | 'minor' | 'root'): string =>
  (names === 'root' ? chordSpelling(pitch, 'major') : scaleSpelling(pitch, names)).root;

const fretsOf = (row: string) => [...row.matchAll(/\/(\d+)/g)].map(m => Number(m[1]));
const moved = (row: string, by: number) => row.replace(/\/(\d+)/g, (_, fret) => `/${Number(fret) + by}`);

/** How far to move rows written from the pitch `from` to play them from `to`: as low on the neck as fretted notes allow. */
function distance(rows: readonly string[], from: number, to: number): number {
  const lowest = Math.min(...rows.flatMap(fretsOf));
  const by = (((to - from) % 12) + 12) % 12;
  // The lowest finger ends on a fret from 1 to 12.
  return by - 12 * Math.floor((lowest + by - 1) / 12);
}

/** The highest fret of the keys that are drawn: past it the body of the guitar is in the way. Any key can still be chosen. */
const COMFORTABLE = 14;
export const staysLow = (bars: readonly Bar[]): boolean => bars.every(b => b.events.every(e => e.notes.every(n => n.fret <= COMFORTABLE)));
/** A key at random, other than the one there is. */
export function drawKey(inKey: (pitch: number) => Bar[], not?: number): number {
  const keys = Array.from({ length: 12 }, (_, p) => p).filter(p => p !== not && staysLow(inKey(p)));
  return keys[Math.floor(Math.random() * keys.length)];
}

/** Whole measures of eighths with a long note at the end, for a run of so many notes: 13, 15, 19 or 23. */
const RUNS: Record<number, readonly string[]> = {
  13: ['8*8', '8*4 h'], 15: ['8*8', '8*6 q'], 19: ['8*8', '8*8', '8 8 h.'], 23: ['8*8', '8*8', '8*6 q'],
};

const words = (row: string) => row.split(' ');
/** Up from note `from` to the top, down to the lowest note, and back to where it began. */
function around(row: string, from: number): string[] {
  const notes = words(row);
  const up = notes.slice(from);
  const down = notes.slice(0, -1).reverse();
  return [...up, ...down, ...notes.slice(1, from + 1)];
}

interface Written { notes: string[]; fingers: string[] }
/** A run as bars of eighths. */
function run({ notes, fingers }: Written, rows: Omit<Bar, 'events'> & { chord?: string }): Bar[] {
  const { chord, flats, root, respell } = rows;
  let at = 0;
  return RUNS[notes.length].map((rhythm, i) => {
    const count = rhythm.split(' ').reduce((sum, token) => sum + Number(token.split('*')[1] ?? 1), 0);
    const [from, to] = [at, at += count];
    return bar(rhythm, notes.slice(from, to).join(' '), {
      fingers: fingers.slice(from, to).join(' '), strokes: 'D U', flats, root, respell, ...(chord && i === 0 && { chords: `${chord} -*${count - 1}` }),
    });
  });
}

/** A triad's arpeggio in one place of the neck, major and then minor. Written in A. */
export interface TriadShape { major: string; majorFingers: string; minor: string; minorFingers: string }
const A = 9;
const pitchAt = (note: string) => { const [string, fret] = note.split('/').map(Number); return (OPEN_STRING_MIDI[string - 1] + fret) % 12; };

/** Major and minor on one root, each from its lowest root to the top, down and back. */
export function triadIn(shape: TriadShape, pitch: number): Bar[] {
  const by = distance([shape.major, shape.minor], A, pitch);
  const quality = (mode: ScaleKind) => {
    const [notes, fingers] = mode === 'major' ? [shape.major, shape.majorFingers] : [shape.minor, shape.minorFingers];
    const from = words(notes).findIndex(note => pitchAt(note) === A);
    const { root, ...spelled } = chordSpelling(pitch, mode);
    return run({ notes: around(moved(notes, by), from), fingers: around(fingers, from) }, { root, chord: mode === 'major' ? root : `${root}m`, ...spelled });
  };
  return [...quality('major'), ...quality('minor')];
}

/** A scale in one place of the neck, from its lowest root up. */
export interface ScaleShape {
  /** The pitch class it is written from. */
  from: number;
  mode: ScaleKind;
  notes: string;
  fingers: string;
  /** Ends its way up on a long note at the top and begins again from there: a scale of two octaves. */
  twice?: boolean;
}

/** Up and down a scale from any root. */
export function scaleIn({ from, mode, notes, fingers, twice }: ScaleShape, pitch: number): Bar[] {
  const by = distance([notes], from, pitch);
  const { flats, respell } = scaleSpelling(pitch, mode);
  // Without a root: degrees are written under the notes of a chord.
  const spelled = { flats, respell };
  const [up, hand] = [words(moved(notes, by)), words(fingers)];
  const back = <T,>(items: T[]) => [...items].reverse();
  if (twice) return [...run({ notes: up, fingers: hand }, spelled), ...run({ notes: back(up), fingers: back(hand) }, spelled)];
  return run({ notes: [...up, ...back(up).slice(1)], fingers: [...hand, ...back(hand).slice(1)] }, spelled);
}

/** The notes of some bars by name, "A C# E", in the order they come. */
export const namesIn = (bars: readonly Bar[]): string => [...new Set(bars.flatMap(b => b.events.flatMap(e => e.notes.map(note => nameOf(writtenKey(note, b))))))].join(' ');
