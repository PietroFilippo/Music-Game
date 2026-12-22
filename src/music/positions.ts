import { fretsForVexKey, type FretPosition } from './guitar';

// Which place of the neck a written note has with the hand in one position:
// the course's reading topics ask for it, and the practice section's reading
// lines are laid out by it.

/** First position: the index finger on fret 1, one finger per fret, frets 0–4. */
export const FIRST_POSITION: [number, number] = [0, 4];
/** The written note's places in first position: one, or two for B4, the open string first. */
export const firstPositionOf = (vexKey: string): FretPosition[] => fretsForVexKey(vexKey, FIRST_POSITION[1]);

/** Fifth position: the index finger on fret 5, one finger per fret, frets 5–8. */
export const FIFTH_POSITION: [number, number] = [5, 8];
/** What its stretches add: the index finger back to fret 4, the little finger forward to fret 9. */
export const STRETCH_BACK = FIFTH_POSITION[0] - 1;
export const STRETCH_FORWARD = FIFTH_POSITION[1] + 1;

export const inFifthHand = (p: FretPosition) => p.fret >= FIFTH_POSITION[0] && p.fret <= FIFTH_POSITION[1];

/**
 * The written note's places in fifth position: the one on frets 5–8 or, for a
 * note they do not have, the places a stretch reaches (two for C♯4, F♯4, B4
 * and G♯5).
 */
export function fifthPositionOf(vexKey: string): FretPosition[] {
  const reached = fretsForVexKey(vexKey, STRETCH_FORWARD).filter(p => p.fret >= STRETCH_BACK);
  const still = reached.filter(inFifthHand);
  return still.length ? still : reached;
}

/** The finger's number in fifth position, stretched or not. */
export const fingerNumber = ({ fret }: FretPosition) => Math.min(4, Math.max(1, fret - STRETCH_BACK));

/**
 * Where note `i` of a phrase is played in fifth position. A note that needs a
 * stretch takes the finger the notes beside it leave free: B4 before C5, which
 * needs the index finger at fret 5, goes to the little finger at fret 9. With
 * both free it is the index finger's, the easier stretch.
 */
export function fifthPlaceAt(pitches: readonly string[], i: number): FretPosition {
  const beside = [pitches[i - 1], pitches[i + 1]].filter(key => key !== undefined).map(fifthPositionOf)
    .filter(places => places.length === 1).map(([p]) => fingerNumber(p));
  const clashes = (p: FretPosition) => beside.filter(finger => finger === fingerNumber(p)).length;
  return fifthPositionOf(pitches[i]).reduce((best, p) => (clashes(p) < clashes(best) ? p : best));
}

/** Where each note of a phrase that fits fifth position is played there. */
export const fifthRoute = (pitches: readonly string[]) => pitches.map((_, i) => fifthPlaceAt(pitches, i));
