import { isRest, lineTicks, METERS, placeEvents, swungTick, type RhythmLine } from './timing';
import type { LoopClick, LoopPlan } from '../audio/loop';

// Judging a rhythm that the learner taps along to clicks (docs/ROADMAP.md,
// Module 6). Only where each note starts counts, not how long it is held. A
// steady delay is not a mistake: screens, wireless speakers and people add
// one, so the taps may all be early or late by the same amount.

/** Where each note of a line is picked, in ticks from its start: tied notes once, swung where the line says so. */
export function attackTicks(line: RhythmLine): number[] {
  const placed = placeEvents(line);
  return placed.filter(({ event }, i) => {
    const before = placed[i - 1]?.event;
    return !isRest(event) && !(before && !isRest(before) && before.tie);
  }).map(p => (line.swing && !p.event.triplet ? swungTick(p.startTicks) : p.startTicks));
}

/** The furthest a tap may be from its note, in seconds, and the least and most that the notes around it allow. */
const TOLERANCE = { share: 0.4, least: 0.07, most: 0.14 };
/** The most a steady delay (or a steady hurry) may be, in seconds and as a share of the shortest time between two notes. */
const LAG = { late: 0.12, early: 0.05, share: 0.35 };
/** A second tap this soon after another, in seconds, is one finger bouncing. */
const BOUNCE = 0.06;

export interface TapResult {
  /** How far from each note its tap fell, in seconds after the steady delay is taken away: negative early, null for none. */
  offsets: (number | null)[];
  /** Where the taps that belong to no note fell, in seconds, with the steady delay taken away. */
  extra: number[];
  /** The steady delay, in seconds. */
  lag: number;
  /** How far a tap may be from its note, in seconds. */
  tolerance: number;
  /** Every note tapped in time, and nothing else. */
  ok: boolean;
}

/** The notes each tap belongs to when all of them are moved by `lag`: in order, each to the nearest tap still free. */
function matchTaps(notes: readonly number[], taps: readonly number[], lag: number, tolerance: number) {
  let free = 0;
  const used = new Set<number>();
  const offsets = notes.map(note => {
    let best = -1;
    for (let i = free; i < taps.length; i++) {
      const off = taps[i] - lag - note;
      if (off > tolerance) break;
      if (off >= -tolerance && (best < 0 || Math.abs(off) < Math.abs(taps[best] - lag - note))) best = i;
    }
    if (best < 0) return null;
    free = best + 1;
    used.add(best);
    return taps[best] - lag - note;
  });
  return { offsets, extra: taps.filter((_, i) => !used.has(i)).map(tap => tap - lag) };
}

/**
 * Compares the moments tapped with the moments the notes start, both in seconds and in order. `rival` is where the
 * notes would start in the rhythm this one is easily taken for (a swung line played straight): a tap then has to be
 * nearer to its note than halfway to the rival's.
 */
export function judgeTaps(notes: readonly number[], tapped: readonly number[], rival: readonly number[] = []): TapResult {
  const taps = tapped.filter((tap, i) => i === 0 || tap - tapped[i - 1] > BOUNCE);
  const shortest = Math.min(Infinity, ...notes.slice(1).map((note, i) => note - notes[i]));
  const apart = rival.map(other => Math.min(...notes.map(note => Math.abs(note - other)))).filter(gap => gap > 0.001);
  const tolerance = Math.min(TOLERANCE.most, Math.max(TOLERANCE.least, shortest * TOLERANCE.share), ...apart.map(gap => gap / 2));
  // The delay that puts the most taps on notes with the fewest left over, then the one that puts them closest.
  const steps = (limit: number) => Math.floor(Math.min(limit, shortest * LAG.share) / 0.005);
  let best = { ...matchTaps(notes, taps, 0, tolerance), lag: 0 };
  const cost = ({ offsets, extra }: Pick<TapResult, 'offsets' | 'extra'>) => {
    const met = offsets.filter((o): o is number => o !== null);
    return (offsets.length - met.length + extra.length) * 10 + Math.sqrt(met.reduce((sum, o) => sum + o * o, 0) / Math.max(1, met.length));
  };
  for (let step = -steps(LAG.early); step <= steps(LAG.late); step++) {
    const lag = step * 0.005;
    const match = { ...matchTaps(notes, taps, lag, tolerance), lag };
    if (cost(match) < cost(best) - 1e-9) best = match;
  }
  return { ...best, tolerance, ok: best.offsets.every(o => o !== null) && best.extra.length === 0 };
}

/** The clicks a line is tapped to: a measure to count in (two of 2/4), then one on every count, and nothing of the rhythm itself. */
export function tapPlan(line: RhythmLine): LoopPlan {
  const { count, beat, measure, compound } = METERS[line.meter];
  const clicksOver = (length: number): LoopClick[] => Array.from({ length: length / count }, (_, i) => {
    const tick = i * count;
    return { tick, level: tick % measure === 0 ? 2 : tick % beat === 0 ? 1 : 0 };
  });
  // Two measures of 2/4, one of anything longer: two clicks are too few to find the time.
  const countIn = measure < 3 * beat && !compound ? 2 * measure : measure;
  return { beat, length: lineTicks(line), voices: [], clicks: clicksOver(lineTicks(line)), countIn: { length: countIn, clicks: clicksOver(countIn) } };
}

/** Seconds a tick lasts at a tempo in the meter's beats. */
export const tickSeconds = (line: RhythmLine, tempo: number) => 60 / (tempo * METERS[line.meter].beat);

/** What the round records of the best try, "4/5+1": notes tapped in time, notes in all, taps too many. */
export const tapScore = ({ offsets, extra }: Pick<TapResult, 'offsets' | 'extra'>) =>
  `${offsets.filter(o => o !== null).length}/${offsets.length}+${extra.length}`;

export function readTapScore(score: string): { met: number; notes: number; extra: number } {
  const [met, notes, extra] = score.split(/[/+]/).map(Number);
  return { met, notes, extra };
}
