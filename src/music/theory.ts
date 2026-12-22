import type { LetterNote } from './notes';

export interface StaffPosition {
  letter: LetterNote;
  vexKey: string;
  kind: 'line' | 'space';
  index: number;
}

export const TREBLE_POSITIONS: StaffPosition[] = [
  { letter: 'E', vexKey: 'e/4', kind: 'line', index: 1 },
  { letter: 'F', vexKey: 'f/4', kind: 'space', index: 1 },
  { letter: 'G', vexKey: 'g/4', kind: 'line', index: 2 },
  { letter: 'A', vexKey: 'a/4', kind: 'space', index: 2 },
  { letter: 'B', vexKey: 'b/4', kind: 'line', index: 3 },
  { letter: 'C', vexKey: 'c/5', kind: 'space', index: 3 },
  { letter: 'D', vexKey: 'd/5', kind: 'line', index: 4 },
  { letter: 'E', vexKey: 'e/5', kind: 'space', index: 4 },
  { letter: 'F', vexKey: 'f/5', kind: 'line', index: 5 },
];

export type Random = () => number;
/** A row of random numbers from a seed: the same seed gives the same row again (Mulberry32). */
export function randomFrom(seed: number): Random {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

let random: Random = () => Math.random();
/** Runs `build` with every shuffle in it drawn from a seed: the same seed gives the same order again. */
export function seeded<T>(seed: number, build: () => T): T {
  const before = random;
  random = randomFrom(seed);
  try {
    return build();
  } finally {
    random = before;
  }
}

export function shuffle<T>(arr: readonly T[]): T[] {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
