import { describe, expect, it } from 'vitest';
import type { PracticeRun } from '../store/practice';
import { chartRange, practiceDays } from './history';
import type { PracticeId } from './ids';
import { EXERCISES, exerciseOf, LEVELS, SECTION_IDS, sectionOf } from './library';
import { matches, NO_FILTERS, PLAYED_WITH } from './pick';
import { canSwap, LENGTHS, planSession, swapBlock, type Block, type PlanChoices } from './plan';
import { clearTimed, entryOf, loadTimed, minutesLeft, saveTimed, startTimed, type Timed } from './timed';

const never = { last: () => undefined };
const CHOICES: PlanChoices[] = [null, ...SECTION_IDS].flatMap(section => LEVELS.flatMap(level => [null, ...PLAYED_WITH].flatMap(hands => [true, false].map(reading => ({ section, level, hands, reading })))));
const dice = [0, 0.33, 0.66, 0.99];
const sectionIn = (id?: PracticeId) => sectionOf(exerciseOf(id!).technique);

/** What holds in every session, before and after a swap. */
function checkShape(plan: readonly Block[], what: string) {
  const focus = plan.filter(b => b.kind === 'focus').map(b => sectionIn(b.id));
  // The skill of a session is one, and the other skill is another.
  expect(new Set(focus).size, what).toBe(1);
  for (const { kind, minutes, id } of plan) {
    if (kind === 'other') expect(sectionIn(id), what).not.toBe(focus[0]);
    if (kind === 'reading') expect(sectionIn(id), what).toBe('reading');
    // A long exercise has all the time it needs.
    if (id && kind !== 'warmup' && exerciseOf(id).minutes >= 6) expect(minutes, `${what} ${id}`).toBeGreaterThanOrEqual(exerciseOf(id).minutes);
  }
}

describe('the plan of a session', () => {
  it('fills the time asked for, whatever the choices, and never repeats an exercise', () => {
    for (const length of LENGTHS) {
      for (const choices of CHOICES) {
        for (const at of dice) {
          const plan = planSession(length, choices, { ...never, random: () => at });
          const what = `${length} ${JSON.stringify(choices)}`;
          expect(plan.reduce((sum, b) => sum + b.minutes, 0), what).toBe(length);
          const ids = plan.flatMap(b => (b.id ? [b.id] : []));
          expect(new Set(ids).size, what).toBe(ids.length);
          expect(plan[0], what).toMatchObject({ kind: 'warmup' });
          expect(exerciseOf(plan[0].id!).warmup, what).toBe(true);
          expect(plan.at(-1), what).toEqual({ kind: 'music', minutes: expect.any(Number) });
          // Reading has a block of its own unless it is the skill of the session, and in 20 minutes it takes the other skill's.
          const reads = choices.reading && choices.section !== 'reading' && length > 10;
          expect(plan.some(b => b.kind === 'reading'), what).toBe(reads);
          expect(plan.some(b => b.kind === 'other'), what).toBe(length === 30 || (length === 20 && !reads));
          if (!choices.section) expect(sectionIn(plan.find(b => b.kind === 'focus')!.id), what).not.toBe('reading');
          checkShape(plan, what);
          for (const id of ids) {
            const e = exerciseOf(id);
            // Nothing the hands asked for cannot play, and nothing harder than the level.
            expect(matches(e, { ...NO_FILTERS, hands: choices.hands }), `${what} ${id}`).toBe(true);
            expect(LEVELS.indexOf(e.level), `${what} ${id}`).toBeLessThanOrEqual(LEVELS.indexOf(choices.level));
          }
        }
      }
    }
  });

  it('works on the section asked for, then on another one', () => {
    for (const section of SECTION_IDS) {
      const plan = planSession(20, { section, level: 'medium', hands: null, reading: false }, { ...never, random: () => 0.5 });
      expect(sectionIn(plan.find(b => b.kind === 'focus')!.id)).toBe(section);
      expect(sectionIn(plan.find(b => b.kind === 'other')!.id)).not.toBe(section);
    }
  });

  it('puts the reading after the skill, and can leave it out', () => {
    const kinds = (length: 10 | 20 | 30, reading: boolean) =>
      planSession(length, { section: 'chords', level: 'medium', hands: null, reading }, { ...never, random: () => 0 }).map(b => `${b.kind} ${b.minutes}`);
    expect(kinds(20, true)).toEqual(['warmup 3', 'focus 6', 'reading 4', 'music 7']);
    expect(kinds(30, true).slice(-3)).toEqual(['reading 4', 'other 4', 'music 10']);
    expect(kinds(20, false)).toEqual(['warmup 3', 'focus 6', 'other 4', 'music 7']);
    expect(kinds(10, true)).toEqual(kinds(10, false));
  });

  it('leans to what the quizzes say needs work', () => {
    const counted = (needsWork?: (id: PracticeId) => boolean) => Array.from({ length: 100 }, (_, i) =>
      planSession(20, { section: 'scales', level: 'medium', hands: null, reading: true }, { ...never, needsWork, random: () => i / 100 })
        .find(b => b.kind === 'focus')!.id).filter(id => id === 'scale-any-key').length;
    expect(counted(id => id === 'scale-any-key')).toBeGreaterThan(counted() * 1.8);
  });

  it('gives the focus of half an hour two exercises, or all of its time to a long one', () => {
    const focus = (level: 'easy' | 'hard', at: number) => planSession(30, { section: 'arpeggios', level, hands: null, reading: false }, { ...never, random: () => at }).filter(b => b.kind === 'focus');
    expect(focus('easy', 0).map(b => b.minutes)).toEqual([4, 4]);
    expect(dice.flatMap(at => focus('hard', at)).filter(b => b.id === 'sweep-long')).toMatchObject([{ minutes: 8 }]);
  });

  it('has enough to choose from at every level, and keeps the warm-ups for the warm-up where it can', () => {
    const focuses = (level: 'easy' | 'hard') => new Set(Array.from({ length: 50 }, (_, i) =>
      planSession(10, { section: null, level, hands: null, reading: false }, { ...never, random: () => i / 50 }).find(b => b.kind === 'focus')!.id!));
    expect(focuses('hard').size).toBeGreaterThan(10);
    expect([...focuses('easy')].some(id => exerciseOf(id).warmup)).toBe(false);
    // In half an hour too, the warm-up stays with its skill where that has one.
    for (let i = 0; i < 50; i++) {
      const plan = planSession(30, { section: null, level: 'easy', hands: null, reading: false }, { ...never, random: () => i / 50 });
      expect(sectionIn(plan[0].id), String(i)).toBe(sectionIn(plan[1].id));
    }
  });

  it('swaps a block for another of its kind, and stays a session whatever is swapped', () => {
    for (const length of LENGTHS) {
      for (const choices of CHOICES) {
        const what = `${length} ${JSON.stringify(choices)}`;
        const plan = planSession(length, choices, { ...never, random: () => 0.4 });
        plan.forEach((block, i) => {
          if (!canSwap(plan, i, length, choices)) return;
          for (const at of dice) {
            const swapped = swapBlock(plan, i, length, choices, [block.id!], { ...never, random: () => at });
            expect(swapped.some(b => b.id === block.id && b.kind === block.kind), what).toBe(false);
            expect(swapped.reduce((sum, b) => sum + b.minutes, 0), what).toBe(length);
            expect(new Set(swapped.flatMap(b => b.id ?? [])).size, what).toBe(swapped.length - 1);
            if (choices.section) expect(sectionIn(swapped.find(b => b.kind === 'focus')!.id), what).toBe(choices.section);
            checkShape(swapped, what);
            // Only a new skill, or a new division of its time, changes the other blocks.
            if (block.kind !== 'focus') expect(swapped.filter((_, k) => k !== i), what).toEqual(plan.filter((_, k) => k !== i));
          }
        });
      }
    }
    const plan = planSession(10, { section: null, level: 'easy', hands: null, reading: false }, never);
    expect(canSwap(plan, plan.length - 1, 10, { section: null, level: 'easy', hands: null, reading: false })).toBe(false);
  });

  it('brings back what was not practiced lately', () => {
    const now = Date.parse('2026-12-22T12:00:00Z');
    const easy = EXERCISES.filter(e => e.level === 'easy' && !e.warmup && sectionOf(e.technique) === 'chords').map(e => e.id);
    const last = (id: PracticeId) => (id === easy[0] ? undefined : new Date(now - 60_000).toISOString());
    const plans = dice.map(at => planSession(10, { section: 'chords', level: 'easy', hands: null, reading: false }, { last, now, random: () => at }));
    expect(new Set(plans.map(p => p[1].id))).toEqual(new Set([easy[0]]));
  });
});

describe('the session under way', () => {
  const blocks = [{ kind: 'warmup' as const, minutes: 2, id: 'pressure' as const }, { kind: 'focus' as const, minutes: 5, id: 'swing' as const }, { kind: 'music' as const, minutes: 3 }];
  const at = (timed: Partial<Timed>): Timed => ({ ...startTimed(10, blocks, new Date('2026-12-22T10:00:00Z')), ...timed });

  it('is read back as it was saved, and not at all when something in it is not known', () => {
    const timed = at({ index: 1, spent: [120_000, 30_500, 0] });
    saveTimed(timed);
    expect(loadTimed()).toEqual(timed);
    expect(minutesLeft(timed)).toBe(8);
    for (const damage of [{ index: 9 }, { spent: [1] }, { from: 'then' }, { last: 3 }, { length: 11 }, { blocks: [...blocks, { kind: 'focus', minutes: 5, id: 'gone' }] }]) {
      localStorage.setItem('musicgame.practiceTimed', JSON.stringify({ ...timed, ...damage }));
      expect(loadTimed(), JSON.stringify(damage)).toBeNull();
    }
  });

  it('ends with what was practiced for a while, not what was passed over, dated by its last minute', () => {
    const last = '2026-12-22T10:09:00.000Z';
    expect(entryOf(at({ index: 2, spent: [120_000, 5000, 180_000], last }))).toEqual({
      at: last, from: '2026-12-22T10:00:00.000Z', seconds: 305, minutes: 10, exercises: ['pressure'], note: '',
    });
    expect(entryOf(at({ spent: [20_000, 0, 0] }))).toBeNull();
    expect(minutesLeft(at({ index: 2, spent: [120_000, 300_000, 180_000] }))).toBe(1);
    saveTimed(at({}));
    // The computer's clock was set back while it ran.
    localStorage.setItem('musicgame.practiceTimed', JSON.stringify(at({ last: '2026-12-22T09:00:00.000Z' })));
    expect(loadTimed()).toMatchObject({ last: '2026-12-22T10:00:00.000Z' });
    // Only the one meant: another may have begun since.
    clearTimed('2026-12-22T11:00:00.000Z');
    expect(loadTimed()).not.toBeNull();
    clearTimed('2026-12-22T10:00:00.000Z');
    expect(loadTimed()).toBeNull();
  });
});

describe('the history of a part', () => {
  const run = (day: number, tempo: number, clean: boolean | null, extra: Partial<PracticeRun> = {}): PracticeRun =>
    ({ at: new Date(2026, 11, day, 12, tempo % 60).toISOString(), part: 'a', tempo, clean, seconds: 20, ...extra });

  it('has a point for each day: the fastest clean try, or the last one tried', () => {
    const runs = [run(1, 60, true), run(1, 70, true), run(1, 80, false), run(2, 72, false), run(2, 65, null), run(3, 90, true, { measure: 2 }), run(3, 95, true, { seen: true }), run(4, 74, true, { part: 'b' })];
    expect(practiceDays(runs, 'a', false).map(d => [d.value, d.clean])).toEqual([[70, true], [65, null]]);
  });

  it('counts changes instead of tempo where the exercise does', () => {
    expect(practiceDays([run(1, 0, null, { count: 31 }), run(1, 0, null, { count: 28 }), run(2, 0, null)], 'a', true).map(d => d.value)).toEqual([31]);
  });

  it('leaves room around the values', () => {
    expect(chartRange([80, 60, 84])).toEqual([50, 90]);
    expect(chartRange([60, 160])).toEqual([40, 180]);
    expect(chartRange([5])).toEqual([0, 10]);
  });
});
