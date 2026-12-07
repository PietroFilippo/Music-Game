import { SEVENTHS, TRIADS, type ChordQuality, type SeventhQuality } from './chords';
import { OPEN_STRING_MIDI, pitchClassAt, soundingMidi, type FretPosition } from './guitar';
import { spelledPitchClass, type SpelledNote } from './notes';

// The teacher's handouts, Arpejos de Tríades.pdf and Tétrades.pdf, as movable
// shapes that can be drawn from any root. Strings use the app's index:
// 0 = 1st string (high E) ... 5 = 6th string (low E).

export interface HandoutDot {
  position: FretPosition;
  /** 0 = root, 1 = third, 2 = fifth, 3 = seventh. */
  toneIndex: number;
  /** "R", "3", "♭3", "5", "♭7"… */
  degree: string;
}

export interface HandoutShape {
  /** Lowest sounding note first. */
  dots: HandoutDot[];
  /** The frets the handout's diagram covers. */
  frets: { from: number; to: number };
  /** The string that holds the root the shape is placed from. */
  rootString: number;
  /** A barre drawn in the handout: one finger across these strings, low to high. */
  barre?: { fret: number; strings: [number, number] };
}

function toneAt(root: SpelledNote, quality: ChordQuality, position: FretPosition): Omit<HandoutDot, 'position'> | null {
  const interval = (pitchClassAt(position) - spelledPitchClass(root) + 12) % 12;
  const toneIndex = quality.tones.findIndex(t => t.semitones % 12 === interval);
  if (toneIndex < 0) return null;
  return { toneIndex, degree: toneIndex === 0 ? 'R' : quality.tones[toneIndex].degree };
}

/** The lowest fret of the root on its string that keeps the whole shape on the neck. */
function rootFret(root: SpelledNote, rootString: number, lowestOffset: number): number {
  const fret = (spelledPitchClass(root) - OPEN_STRING_MIDI[rootString] % 12 + 12) % 12;
  return fret + lowestOffset < 0 ? fret + 12 : fret;
}

const byPitch = (a: HandoutDot, b: HandoutDot) => soundingMidi(a.position) - soundingMidi(b.position);

// Arpejos de Tríades.pdf: five major and five minor diagrams. Each is every
// note of the triad inside a window of four or five frets, found from a root on
// the string that names the shape. The names are those of the CAGED system,
// after the open chord each shape resembles; the handout prints them unnamed,
// in this order, which is also the order they follow up the neck.
export const CAGED_SHAPES = ['A', 'G', 'E', 'D', 'C'] as const;
export type CagedShape = typeof CAGED_SHAPES[number];
export const HANDOUT_TRIADS = ['major', 'minor'] as const;
export type HandoutTriad = typeof HANDOUT_TRIADS[number];

interface PositionWindow { rootString: number; from: number; to: number }

/** Frets relative to the root, which sits on `rootString`. */
const TRIAD_WINDOWS: Record<HandoutTriad, Record<CagedShape, PositionWindow>> = {
  major: {
    A: { rootString: 4, from: -1, to: 2 },
    G: { rootString: 5, from: -3, to: 0 },
    E: { rootString: 5, from: -1, to: 2 },
    D: { rootString: 3, from: -1, to: 3 },
    C: { rootString: 4, from: -3, to: 0 },
  },
  minor: {
    A: { rootString: 4, from: 0, to: 3 },
    G: { rootString: 5, from: -3, to: 0 },
    E: { rootString: 5, from: 0, to: 3 },
    D: { rootString: 3, from: 0, to: 3 },
    C: { rootString: 4, from: -3, to: 1 },
  },
};

export function triadArpeggio(root: SpelledNote, quality: HandoutTriad, shape: CagedShape): HandoutShape {
  const { rootString, from, to } = TRIAD_WINDOWS[quality][shape];
  const r = rootFret(root, rootString, from);
  const dots: HandoutDot[] = [];
  for (let string = 5; string >= 0; string--) {
    for (let fret = r + from; fret <= r + to; fret++) {
      const position = { string, fret };
      const tone = toneAt(root, TRIADS[quality], position);
      if (tone) dots.push({ position, ...tone });
    }
  }
  return { dots: dots.sort(byPitch), frets: { from: r + from, to: r + to }, rootString };
}

// Tétrades.pdf: four voicings with the root in the bass, each drawn for seven
// qualities in this order.
export const HANDOUT_SEVENTH_ORDER: readonly SeventhQuality[] = ['maj7', 'm7', 'm7b5', 'dom7', 'maj7#5', 'mMaj7', 'dim7'];

export interface SeventhFormation {
  id: string;
  /** Degrees from the bass up, as the handout titles the row. */
  formula: readonly number[];
  rootString: number;
  /**
   * Frets relative to the root, written like a chord chart from the 6th string
   * to the 1st; x = not played.
   */
  shapes: Record<SeventhQuality, string>;
  barres?: Partial<Record<SeventhQuality, { offset: number; strings: [number, number] }>>;
  /** Shapes the handout replaces by hand with a different voicing. */
  redrawn?: readonly SeventhQuality[];
}

export const SEVENTH_FORMATIONS: readonly SeventhFormation[] = [
  {
    id: '1735-6', formula: [1, 7, 3, 5], rootString: 5,
    shapes: {
      maj7: '0 x 1 1 0 x', m7: '0 x 0 0 0 x', m7b5: '0 x 0 0 -1 x', dom7: '0 x 0 1 0 x',
      'maj7#5': '0 x 1 1 1 x', mMaj7: '0 x 1 0 0 x', dim7: '0 x -1 0 -1 x',
    },
  },
  {
    id: '1573-4', formula: [1, 5, 7, 3], rootString: 3,
    shapes: {
      maj7: 'x x 0 2 2 2', m7: 'x x 0 2 1 1', m7b5: 'x x 0 1 1 1', dom7: 'x x 0 2 1 2',
      'maj7#5': 'x x 0 3 2 2', mMaj7: 'x x 0 2 2 1', dim7: 'x x 0 1 0 1',
    },
  },
  {
    id: '1357-5', formula: [1, 3, 5, 7], rootString: 4,
    shapes: {
      maj7: 'x 0 -1 -3 -3 x', m7: 'x 0 -2 0 -2 x', m7b5: 'x 0 -2 -4 -4 x', dom7: 'x 0 -1 0 -2 x',
      'maj7#5': 'x 0 -1 -2 -3 x', mMaj7: 'x 0 -2 -3 -3 x', dim7: 'x 0 -2 -4 -5 x',
    },
    // In 1–3–5–7 order these two would need a five-fret stretch; the handout
    // draws R–♭3–♭7–R and R–3–♭7–R by hand instead.
    barres: { m7: { offset: -2, strings: [3, 1] } },
    redrawn: ['m7', 'dom7'],
  },
  {
    id: '1573-5', formula: [1, 5, 7, 3], rootString: 4,
    shapes: {
      maj7: 'x 0 2 1 2 x', m7: 'x 0 2 0 1 x', m7b5: 'x 0 1 0 1 x', dom7: 'x 0 2 0 2 x',
      'maj7#5': 'x 0 3 1 2 x', mMaj7: 'x 0 2 1 1 x', dim7: 'x 0 1 -1 1 x',
    },
    barres: { m7: { offset: 0, strings: [4, 2] }, dom7: { offset: 0, strings: [4, 2] } },
  },
];

/** Offsets by string index (0 = 1st string), null where the string is not played. */
export function parseChart(chart: string): (number | null)[] {
  const cells = chart.trim().split(/\s+/);
  if (cells.length !== 6) throw new Error(`A chord chart needs six strings: "${chart}"`);
  return cells.map(c => (c === 'x' ? null : Number(c))).reverse();
}

export function seventhVoicing(root: SpelledNote, formation: SeventhFormation, quality: SeventhQuality): HandoutShape {
  const offsets = parseChart(formation.shapes[quality]);
  const played = offsets.filter((o): o is number => o !== null);
  const r = rootFret(root, formation.rootString, Math.min(...played));
  const dots = offsets.flatMap((offset, string): HandoutDot[] => {
    if (offset === null) return [];
    const position = { string, fret: r + offset };
    const tone = toneAt(root, SEVENTHS[quality], position);
    return tone ? [{ position, ...tone }] : [];
  });
  const barre = formation.barres?.[quality];
  return {
    dots: dots.sort(byPitch),
    frets: { from: r + Math.min(...played), to: r + Math.max(...played) },
    rootString: formation.rootString,
    // A barre at fret 0 would sit behind the nut: there the strings are simply open.
    ...(barre && r + barre.offset > 0 && { barre: { fret: r + barre.offset, strings: barre.strings } }),
  };
}

/** Roots offered for the handouts, spelled as chord charts usually spell them. */
export const HANDOUT_ROOTS: readonly SpelledNote[] = [
  { letter: 'C', accidental: '' }, { letter: 'C', accidental: '#' }, { letter: 'D', accidental: '' },
  { letter: 'E', accidental: 'b' }, { letter: 'E', accidental: '' }, { letter: 'F', accidental: '' },
  { letter: 'F', accidental: '#' }, { letter: 'G', accidental: '' }, { letter: 'A', accidental: 'b' },
  { letter: 'A', accidental: '' }, { letter: 'B', accidental: 'b' }, { letter: 'B', accidental: '' },
];
