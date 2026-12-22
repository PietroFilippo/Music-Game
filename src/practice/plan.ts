import type { PracticeId } from './ids';
import { EXERCISES, LEVELS, sectionOf, type Exercise, type Level, type SectionId } from './library';
import { matches, NO_FILTERS, pickExercise, type PlayedWith } from './pick';

// A timed session: a warm-up, the skill to work on, another skill for contrast,
// and music. How long each part lasts follows what teachers do (docs/practice/
// EVIDENCE.md, part 2): no study compares ways to divide a session.

export const LENGTHS = [10, 20, 30] as const;
export type SessionLength = typeof LENGTHS[number];

/** `music` has no exercise: the player's own song, or the skill of the session used in one. */
export const BLOCK_KINDS = ['warmup', 'focus', 'other', 'music'] as const;
export type BlockKind = typeof BLOCK_KINDS[number];
export interface Block { kind: BlockKind; minutes: number; id?: PracticeId }

const SHAPES: Record<SessionLength, readonly [warmup: number, focus: number, other: number, music: number]> = {
  10: [2, 5, 0, 3],
  20: [3, 6, 4, 7],
  30: [4, 8, 6, 12],
};
/** In a session of 30 minutes the skill gets two exercises, unless the first one takes most of its time. */
const SPLIT_FROM = 8;
const LONG = 6;

export interface PlanChoices {
  /** The section to work on; null for any. */
  section: SectionId | null;
  /** No exercise above this level; the ones at it come first. */
  level: Level;
  hands: PlayedWith | null;
}

/** The candidates of a block at the level asked for, or, when there are none, at the nearest one below. */
function atLevel(exercises: readonly Exercise[], level: Level): readonly Exercise[] {
  for (let i = LEVELS.indexOf(level); i >= 0; i--) {
    const found = exercises.filter(e => e.level === LEVELS[i]);
    if (found.length) return found;
  }
  return [];
}

/** The skills a session turns to after its focus: the neck and time after the hands, and the hands after those. */
const CONTRAST: Record<SectionId, readonly SectionId[]> = {
  fretting: ['scales', 'rhythm'], picking: ['scales', 'rhythm'], arpeggios: ['scales', 'rhythm'], chords: ['scales', 'rhythm'],
  scales: ['chords', 'rhythm', 'arpeggios'], rhythm: ['chords', 'scales', 'picking'],
};

type LastPracticed = (id: PracticeId) => string | undefined;
interface Pick { last: LastPracticed; now?: number; random?: () => number }

/** The exercises a block can hold, before leaving out the ones already in the session. */
function candidates(kind: BlockKind, { section, level, hands }: PlanChoices, focus: SectionId | null): readonly Exercise[] {
  const playable = EXERCISES.filter(e => matches(e, { ...NO_FILTERS, hands }));
  // The gentle side of the focus, or any warm-up when there is no focus to follow.
  if (kind === 'warmup') return playable.filter(e => e.warmup && (!focus || sectionOf(e.technique) === focus));
  if (kind === 'focus') return atLevel(section ? playable.filter(e => sectionOf(e.technique) === section) : playable, level);
  return atLevel(playable.filter(e => !focus || CONTRAST[focus].includes(sectionOf(e.technique))), level);
}

const without = (exercises: readonly Exercise[], ids: readonly (PracticeId | undefined)[]) => exercises.filter(e => !ids.includes(e.id));

/**
 * A session of the given length. The focus is picked first, since the warm-up
 * and the other skill follow from it; exercises not practiced lately come up
 * more, and none comes up twice.
 */
export function planSession(length: SessionLength, choices: PlanChoices, { last, now, random }: Pick): Block[] {
  const [warmup, focusTime, other, music] = SHAPES[length];
  const pick = (from: readonly Exercise[]) => pickExercise(from, last, [], now, random)?.id;
  const focus = pick(candidates('focus', choices, null))!;
  const { technique, minutes } = EXERCISES.find(e => e.id === focus)!;
  const section = sectionOf(technique);
  const second = focusTime >= SPLIT_FROM && minutes < LONG
    ? pick(without(candidates('focus', { ...choices, section }, section), [focus])) : undefined;
  const first = pick(without(candidates('warmup', choices, section), [focus, second])) ?? pick(without(candidates('warmup', choices, null), [focus, second]));
  const contrast = other > 0 ? pick(without(candidates('other', choices, section), [focus, second, first])) : undefined;
  return [
    ...(first ? [{ kind: 'warmup' as const, minutes: warmup, id: first }] : []),
    { kind: 'focus', minutes: second ? focusTime / 2 : focusTime, id: focus },
    ...(second ? [{ kind: 'focus' as const, minutes: focusTime / 2, id: second }] : []),
    ...(contrast ? [{ kind: 'other' as const, minutes: other, id: contrast }] : []),
    { kind: 'music', minutes: music },
  ];
}

/** Another exercise for one block; the same plan when there is no other. `skipped` are the ones offered there before. */
export function swapBlock(plan: readonly Block[], index: number, choices: PlanChoices, skipped: readonly PracticeId[], { last, now, random }: Pick): Block[] {
  const block = plan[index];
  const focus = plan.find(b => b.kind === 'focus');
  const section = focus?.id ? sectionOf(EXERCISES.find(e => e.id === focus.id)!.technique) : null;
  // A second exercise for the skill stays in its section.
  const wanted = block.kind === 'focus' && block !== focus ? { ...choices, section } : choices;
  // Asked for another warm-up, any of them will do.
  const others = without(candidates(block.kind, wanted, block.kind === 'warmup' ? null : section), plan.map(b => b.id));
  const found = pickExercise(others, last, skipped, now, random);
  return plan.map((b, i) => (i === index && found ? { ...b, id: found.id } : b));
}

/** Whether a block has another exercise to offer. */
export const canSwap = (plan: readonly Block[], index: number, choices: PlanChoices): boolean =>
  !!plan[index].id && swapBlock(plan, index, choices, [], { last: () => undefined })[index].id !== plan[index].id;
