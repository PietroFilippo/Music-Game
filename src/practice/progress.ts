// How a try leads to the next one. Rules of thumb, in the order teachers give
// them: raise the tempo a little after a clean try, repeat after a miss, and
// slow down or shorten after a second one.

export const TEMPO = { min: 30, max: 240 };
const FASTER = 1.06;
const SLOWER = 0.9;
/** A pattern goes round at least this many times, and for about this long. */
const LAPS = 3;
const SECONDS = 20;

export const clampTempo = (tempo: number): number => Math.min(TEMPO.max, Math.max(TEMPO.min, Math.round(tempo)));

const barSeconds = (bars: number, tempo: number) => (bars * 4 * 60) / tempo;
/** Times through a pattern in one try. */
export const lapsFor = (bars: number, tempo: number): number => Math.max(LAPS, Math.ceil(SECONDS / barSeconds(bars, tempo)));

export type Verdict =
  /** Clean at the goal: on to the next step. */
  | 'goal'
  /** Clean: a little faster. */
  | 'faster'
  /** Clean in one measure: back to the whole pattern. */
  | 'whole'
  /** Clean, on a line seen before: on to a new one, at the same tempo. */
  | 'learned'
  /** Not yet: once more the same. On a line seen before, always this: the tempo is that of the first time through. */
  | 'again'
  /** Not yet, twice in a row: slower, or one measure alone. */
  | 'slower';

/** What to do after a try, and at what tempo. `misses` counts the tries in a row before it that were not clean. */
export function afterTry({ tempo, goal, whole, clean, misses, seen = false }: {
  tempo: number; goal: number; whole: boolean; clean: boolean; misses: number;
  /** A line to read at first sight, but not for the first time. */
  seen?: boolean;
}): { verdict: Verdict; tempo: number } {
  if (clean && !whole) return { verdict: 'whole', tempo };
  if (clean && seen) return { verdict: 'learned', tempo };
  if (clean && tempo >= goal) return { verdict: 'goal', tempo };
  if (clean) return { verdict: 'faster', tempo: Math.min(goal, Math.max(tempo + 2, Math.round(tempo * FASTER))) };
  if (seen || misses === 0) return { verdict: 'again', tempo };
  return { verdict: 'slower', tempo: clampTempo(tempo * SLOWER) };
}
