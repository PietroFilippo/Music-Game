import type { FretPosition } from '../../music/guitar';

// The tests' own table of the signatures taught, written out by hand so the
// banks are checked against something other than src/music/keys.ts.
export const SIGNATURES = {
  G: { sign: '#', letters: ['F'], drawn: ['f/5'], major: 'G', minor: 'E' },
  D: { sign: '#', letters: ['F', 'C'], drawn: ['f/5', 'c/5'], major: 'D', minor: 'B' },
  A: { sign: '#', letters: ['F', 'C', 'G'], drawn: ['f/5', 'c/5', 'g/5'], major: 'A', minor: 'F#' },
  E: { sign: '#', letters: ['F', 'C', 'G', 'D'], drawn: ['f/5', 'c/5', 'g/5', 'd/5'], major: 'E', minor: 'C#' },
  F: { sign: 'b', letters: ['B'], drawn: ['b/4'], major: 'F', minor: 'D' },
  Bb: { sign: 'b', letters: ['B', 'E'], drawn: ['b/4', 'e/5'], major: 'Bb', minor: 'G' },
};

/** The sign a signature gives each letter it changes: { F: '#', C: '#' } in D major; none in C. */
export function keyedLetters(key: string): Record<string, string | undefined> {
  const signature = SIGNATURES[key as keyof typeof SIGNATURES];
  return signature ? Object.fromEntries(signature.letters.map(l => [l, signature.sign])) : {};
}

export const sortPlaces = (places: readonly FretPosition[]) => places
  .map(({ string, fret }) => ({ string, fret })).sort((a, b) => a.string - b.string || a.fret - b.fret);
