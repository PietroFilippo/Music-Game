import type { PracticeId } from './ids';
import { SECTION_IDS, SECTIONS, sectionOf, type Exercise, type Hands, type Level, type SectionId, type Style, type Technique } from './library/types';

/** A whole section, or one of its techniques. */
export type Area = SectionId | Technique;
export const AREAS: readonly Area[] = SECTION_IDS.flatMap(id => [id, ...SECTIONS[id]]);

/** How long an exercise takes: up to 3 minutes, 4 or 5, or more. */
export const TIMES = ['short', 'medium', 'long'] as const;
export type Time = typeof TIMES[number];
const timeOf = (minutes: number): Time => (minutes <= 3 ? 'short' : minutes <= 5 ? 'medium' : 'long');

/** What is in the player's hand. Both suit an exercise that takes either; a pick alone does not make it fingerstyle. */
export const PLAYED_WITH = ['pick', 'fingers'] as const;
export type PlayedWith = typeof PLAYED_WITH[number];
const SUITS: Record<PlayedWith, readonly Hands[]> = { pick: ['pick', 'any', 'hybrid'], fingers: ['fingers', 'any'] };

export interface Filters {
  area: Area | null;
  level: Level | null;
  style: Style | null;
  time: Time | null;
  hands: PlayedWith | null;
  warmup: boolean;
}
export const NO_FILTERS: Filters = { area: null, level: null, style: null, time: null, hands: null, warmup: false };

export const matches = (e: Exercise, { area, level, style, time, hands, warmup }: Filters): boolean =>
  (!area || e.technique === area || sectionOf(e.technique) === area) && (!level || e.level === level) && (!style || e.styles.includes(style))
  && (!time || timeOf(e.minutes) === time) && (!hands || SUITS[hands].includes(e.hands)) && (!warmup || !!e.warmup);

/** Without accents or capitals, so "pestana" and "tríade" are found however they are typed. */
const plain = (text: string) => text.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();

/** Whether a text has every word of a search, whole or in part and in any order. */
export function hasWords(text: string, search: string): boolean {
  const inside = plain(text);
  return plain(search).split(/\s+/).every(word => inside.includes(word));
}

const DAY = 24 * 60 * 60 * 1000;
/** An exercise not practiced for this long, or never, is as likely as it gets. */
const LONG_AGO = 14;
/** How many of the last ones are left out while there are others. */
const RECENT = 3;
/** How much more likely is one that the quizzes ask for. */
const LEAN = 3;

/**
 * Picks an exercise at random: the longer ago it was practiced, the more
 * likely, and more so when the quizzes say it `needsWork`. The last few
 * practiced, and those `skipped` a moment ago, are left out while there are
 * others.
 */
export function pickExercise(
  exercises: readonly Exercise[], last: (id: PracticeId) => string | undefined, skipped: readonly PracticeId[] = [],
  now = Date.now(), random = Math.random, needsWork: (id: PracticeId) => boolean = () => false,
): Exercise | null {
  if (!exercises.length) return null;
  const dated = exercises.map(exercise => ({ exercise, at: Date.parse(last(exercise.id) ?? '') || 0 }));
  const recent = dated.filter(e => e.at > 0).sort((a, b) => b.at - a.at).slice(0, RECENT).map(e => e.exercise.id);
  const without = (ids: readonly PracticeId[]) => dated.filter(e => !ids.includes(e.exercise.id));
  const pool = [without([...recent, ...skipped]), without(skipped), without(skipped.slice(-1)), dated].find(p => p.length > 0)!;
  const weights = pool.map(e => (1 + Math.min(LONG_AGO, Math.max(0, now - e.at) / DAY)) * (needsWork(e.exercise.id) ? LEAN : 1));
  let at = random() * weights.reduce((sum, w) => sum + w, 0);
  return (pool.find((_, i) => (at -= weights[i]) < 0) ?? pool[pool.length - 1]).exercise;
}
