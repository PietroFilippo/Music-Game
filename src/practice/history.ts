import type { PracticeRun } from '../store/practice';

/** One day of a part: its fastest clean try, or the last one tried when none came out clean. */
export interface PracticeDay {
  /** When that try ended. */
  at: string;
  /** Beats a minute, or chord changes in a counted exercise. */
  value: number;
  /** Null when the player did not say. */
  clean: boolean | null;
}

const dayOf = (at: string) => new Date(at).toDateString();

/**
 * How a part went, a point for each day it was played whole: one measure alone
 * goes faster, and a line read before is no longer at first sight: neither says
 * anything of the part. Days without any practice are no
 * gaps, only the next point.
 */
export function practiceDays(runs: readonly PracticeRun[], part: string, counted: boolean): PracticeDay[] {
  const days = new Map<string, PracticeDay>();
  for (const run of runs) {
    if (run.part !== part || run.measure !== undefined || run.seen) continue;
    const value = counted ? run.count : run.tempo;
    if (!value) continue;
    const clean = counted || run.clean;
    const best = days.get(dayOf(run.at));
    if (!best || (clean && (!best.clean || value >= best.value)) || (!clean && !best.clean)) days.set(dayOf(run.at), { at: run.at, value, clean });
  }
  return [...days.values()];
}

/** The scale of a chart: from a little under the lowest value to a little over the highest one, in round numbers. */
export function chartRange(values: readonly number[]): [low: number, high: number] {
  const [low, high] = [Math.min(...values), Math.max(...values)];
  const step = high - low > 60 ? 20 : 10;
  return [Math.max(0, Math.floor((low - 1) / step) * step), Math.ceil((high + 1) / step) * step];
}
