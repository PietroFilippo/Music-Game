import type { PracticeId } from './ids';
import { EXERCISES, exerciseOf, LEVELS, sectionOf, type Exercise, type Level, type SectionId } from './library';
import { matches, NO_FILTERS, pickExercise, type PlayedWith } from './pick';

// A timed session: a warm-up, the skill to work on, a few lines to read at first
// sight, another skill for contrast, and music. How long each part lasts follows what teachers do (docs/practice/
// EVIDENCE.md, part 2): no study compares ways to divide a session.

export const LENGTHS = [10, 20, 30] as const;
export type SessionLength = typeof LENGTHS[number];

/** `music` has no exercise: the player's own song, or the skill of the session used in one. */
export const BLOCK_KINDS = ['warmup', 'focus', 'reading', 'other', 'music'] as const;
export type BlockKind = typeof BLOCK_KINDS[number];
export interface Block { kind: BlockKind; minutes: number; id?: PracticeId }

/** The minutes of each block, in the order they come. */
type Shape = Record<BlockKind, number>;
const shape = (warmup: number, focus: number, reading: number, other: number, music: number): Shape => ({ warmup, focus, reading, other, music });
const SHAPES: Record<SessionLength, Shape> = { 10: shape(2, 5, 0, 0, 3), 20: shape(3, 6, 0, 4, 7), 30: shape(4, 8, 0, 6, 12) };
/** With reading: in 20 minutes it takes the place of the other skill. Ten minutes have no room for both a skill and reading. */
const WITH_READING: Record<SessionLength, Shape> = { ...SHAPES, 20: shape(3, 6, 4, 0, 7), 30: shape(4, 8, 4, 4, 10) };
/** The lengths that can have a block of reading beside the skill. */
export const readsIn = (length: SessionLength): boolean => WITH_READING[length].reading > 0;
/** In a session of 30 minutes the skill gets two exercises, unless the first one takes most of its time. */
const SPLIT_FROM = 8;
/** An exercise that takes this long needs a block as long as it is; shorter ones can be cut short or gone over again. */
const LONG = 6;
const fits = (minutes: number) => (e: Exercise) => e.minutes < LONG || e.minutes <= minutes;
const splits = (e: Exercise, minutes: number) => minutes >= SPLIT_FROM && e.minutes < LONG;

export interface PlanChoices {
  /** The section to work on; null for any. */
  section: SectionId | null;
  /** No exercise above this level. */
  level: Level;
  hands: PlayedWith | null;
  /** A block of lines to read at first sight, where there is room for one. */
  reading: boolean;
}

/** With fewer than this many to pick from, the same ones would come up all the time. */
const ENOUGH = 4;
/** The exercises at the level asked for and, when they are few, those of the levels below. */
function atLevel(exercises: readonly Exercise[], level: Level): readonly Exercise[] {
  let found: Exercise[] = [];
  for (let i = LEVELS.indexOf(level); i >= 0 && found.length < ENOUGH; i--) found = [...found, ...exercises.filter(e => e.level === LEVELS[i])];
  return found;
}
/** Leaves the warm-ups to their own block, unless only one exercise would be left: the same one would come up in every session. */
const pastWarmups = (exercises: readonly Exercise[]) => { const rest = exercises.filter(e => !e.warmup); return rest.length > 1 ? rest : exercises; };

/** The skills a session turns to after its focus: the neck and time after the hands, and the hands after those. */
const CONTRAST: Record<SectionId, readonly SectionId[]> = {
  reading: ['scales', 'rhythm', 'chords'],
  fretting: ['scales', 'rhythm'], picking: ['scales', 'rhythm'], arpeggios: ['scales', 'rhythm'], chords: ['scales', 'rhythm'],
  scales: ['chords', 'rhythm', 'arpeggios'], rhythm: ['chords', 'scales', 'picking'],
};

type LastPracticed = (id: PracticeId) => string | undefined;
interface Pick { last: LastPracticed; needsWork?: (id: PracticeId) => boolean; now?: number; random?: () => number }

const without = (exercises: readonly Exercise[], ids: readonly (PracticeId | undefined)[]) => exercises.filter(e => !ids.includes(e.id));
const sectionIn = (id: PracticeId) => sectionOf(exerciseOf(id).technique);

/** The exercises that a block of so many minutes can hold, without the ones already `used`. */
function candidates(
  kind: BlockKind, minutes: number, { section, level, hands }: PlanChoices, focus: SectionId | null, used: readonly (PracticeId | undefined)[],
): readonly Exercise[] {
  const playable = without(EXERCISES.filter(e => matches(e, { ...NO_FILTERS, hands })), used);
  const inside = (id: SectionId | null) => (e: Exercise) => !id || sectionOf(e.technique) === id;
  // The gentle side of the focus, or any warm-up when there is no focus to follow.
  if (kind === 'warmup') return playable.filter(e => e.warmup && inside(focus)(e));
  const pool = playable.filter(fits(minutes));
  if (kind === 'reading') return atLevel(pool.filter(inside('reading')), level);
  // Reading is a skill to work on when it is asked for; otherwise it has a block of its own.
  const skill = section ? inside(section) : (e: Exercise) => sectionOf(e.technique) !== 'reading';
  if (kind === 'focus') return atLevel(pastWarmups(pool.filter(e => skill(e) && LEVELS.indexOf(e.level) <= LEVELS.indexOf(level))), level);
  return atLevel(pool.filter(e => !focus || CONTRAST[focus].includes(sectionOf(e.technique))), level);
}

/** The blocks around a focus: a second exercise for it, the warm-up and the contrast follow from it. */
function planAround(length: SessionLength, choices: PlanChoices, focus: PracticeId, { last, needsWork, now, random }: Pick): Block[] {
  const section = sectionIn(focus);
  const { warmup, focus: focusTime, reading, other, music } = (choices.reading && section !== 'reading' ? WITH_READING : SHAPES)[length];
  const used: (PracticeId | undefined)[] = [focus];
  const pick = (kind: BlockKind, minutes: number, about: SectionId | null) => {
    const id = pickExercise(candidates(kind, minutes, { ...choices, section }, about, used), last, [], now, random, needsWork)?.id;
    used.push(id);
    return id;
  };
  // The warm-up first: the second exercise of the skill would take its gentle side away.
  const first = pick('warmup', warmup, section) ?? pick('warmup', warmup, null);
  const second = splits(exerciseOf(focus), focusTime) ? pick('focus', focusTime / 2, section) : undefined;
  const lines = reading > 0 ? pick('reading', reading, null) : undefined;
  const contrast = other > 0 ? pick('other', other, section) : undefined;
  return [
    ...(first ? [{ kind: 'warmup' as const, minutes: warmup, id: first }] : []),
    { kind: 'focus', minutes: second ? focusTime / 2 : focusTime, id: focus },
    ...(second ? [{ kind: 'focus' as const, minutes: focusTime / 2, id: second }] : []),
    ...(lines ? [{ kind: 'reading' as const, minutes: reading, id: lines }] : []),
    ...(contrast ? [{ kind: 'other' as const, minutes: other, id: contrast }] : []),
    { kind: 'music', minutes: music },
  ];
}

/**
 * A session of the given length. The focus is picked first, since the rest
 * follows from it; exercises not practiced lately come up more, and none
 * comes up twice.
 */
export function planSession(length: SessionLength, choices: PlanChoices, pick: Pick): Block[] {
  const focus = pickExercise(candidates('focus', SHAPES[length].focus, choices, null, []), pick.last, [], pick.now, pick.random, pick.needsWork)!;
  return planAround(length, choices, focus.id, pick);
}

/**
 * Another exercise for one block; the same plan when there is no other.
 * `skipped` are the ones offered there before. A new focus of another skill,
 * or one that takes another share of the time, brings its own blocks along.
 */
export function swapBlock(plan: readonly Block[], index: number, length: SessionLength, choices: PlanChoices, skipped: readonly PracticeId[], pick: Pick): Block[] {
  const { kind, id, minutes } = plan[index];
  const first = plan.findIndex(b => b.kind === 'focus');
  const focus = plan[first]?.id;
  if (!id || !focus) return [...plan];
  const section = sectionIn(focus);
  const focusTime = SHAPES[length].focus;
  const used = plan.map(b => b.id);
  // The second exercise of a skill stays in it; asked for another warm-up, any will do.
  const others = index === first ? candidates(kind, focusTime, choices, null, used)
    : candidates(kind, minutes, { ...choices, section }, kind === 'warmup' ? null : section, used);
  const found = pickExercise(others, pick.last, skipped, pick.now, pick.random, pick.needsWork);
  if (!found) return [...plan];
  if (index === first && (sectionOf(found.technique) !== section || splits(found, focusTime) !== splits(exerciseOf(focus), focusTime))) {
    return planAround(length, choices, found.id, pick);
  }
  return plan.map((b, i) => (i === index ? { ...b, id: found.id } : b));
}

/** Whether a block has another exercise to offer. */
export const canSwap = (plan: readonly Block[], index: number, length: SessionLength, choices: PlanChoices): boolean =>
  swapBlock(plan, index, length, choices, [], { last: () => undefined }).some((b, i) => b.id !== plan[i]?.id);
