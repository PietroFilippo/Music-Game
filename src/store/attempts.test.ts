import { describe, expect, it } from 'vitest';
import {
  BOX_INTERVAL_DAYS, dueItems, getAttempts, hasAttempts, nextBox, recordAttempt, resetAttempts, weakItems,
} from './attempts';

describe('per-question answer history', () => {
  it('counts answers, tracks the correct streak and averages answer time', () => {
    recordAttempt('notas-braco', 'find-4-C', 'correct', 3000);
    recordAttempt('notas-braco', 'find-4-C', 'correct', 1000);
    expect(getAttempts('notas-braco')['find-4-C']).toMatchObject({ seen: 2, correct: 2, streak: 2, last: 'correct', avgMs: 2000 });
    recordAttempt('notas-braco', 'find-4-C', 'timeout', 8000);
    expect(getAttempts('notas-braco')['find-4-C']).toMatchObject({ seen: 3, correct: 2, streak: 0, last: 'timeout', avgMs: 4000 });
    expect(Number.isNaN(Date.parse(getAttempts('notas-braco')['find-4-C'].lastSeen))).toBe(false);
  });

  it('resets one game or everything', () => {
    recordAttempt('notas-braco', 'board-0:3', 'wrong', 500);
    recordAttempt('pauta-i', 'g/4', 'correct', 500);
    resetAttempts('notas-braco');
    expect(getAttempts('notas-braco')).toEqual({});
    expect(getAttempts('pauta-i')['g/4'].seen).toBe(1);
    resetAttempts();
    expect(getAttempts('pauta-i')).toEqual({});
  });
});

// Local dates, so calendar-day scheduling reads the same in every time zone.
const at = (day: number, hour = 12) => new Date(2026, 9, day, hour).getTime();

describe('Leitner scheduling', () => {
  it('moves a due item up one box per correct answer and back to box 1 on a miss or timeout', () => {
    // Each answer falls on the day the item is due: 1, 3, 7 and 14 days after the one before.
    const answers = [
      ['correct', 1, 2], ['correct', 2, 3], ['correct', 5, 4], ['correct', 12, 5], ['correct', 26, 5],
      ['wrong', 27, 1], ['correct', 27, 2], ['timeout', 28, 1],
    ] as const;
    for (const [result, day, box] of answers) expect(recordAttempt('pauta-i', 'g/4', result, 500, at(day)).box, `day ${day}`).toBe(box);
    expect(nextBox(undefined, 'wrong')).toBe(1);
    expect(nextBox(undefined, 'correct')).toBe(2);
  });

  it('keeps the box when a question is answered right before it is due, however often', () => {
    // A small pool repeats questions within one deck: the first right answer counts, the others are not spaced.
    const deck = [8, 8, 9, 20].map(hour => recordAttempt('pulso-compasso', 'bass', 'correct', 500, at(1, hour)).box);
    expect(deck).toEqual([2, 2, 2, 2]);
    expect(dueItems(['pulso-compasso'], at(2)).map(c => c.itemId)).toEqual(['bass']);
    expect(recordAttempt('pulso-compasso', 'bass', 'correct', 500, at(2)).box).toBe(3);
    // Practised early: still box 3, and the three days run from this answer.
    expect(recordAttempt('pulso-compasso', 'bass', 'correct', 500, at(4)).box).toBe(3);
    expect(dueItems(['pulso-compasso'], at(6))).toEqual([]);
    expect(dueItems(['pulso-compasso'], at(7)).map(c => c.itemId)).toEqual(['bass']);
    // A miss counts whenever it happens, and getting it right again the same day is a first step back.
    expect(recordAttempt('pulso-compasso', 'bass', 'wrong', 500, at(5)).box).toBe(1);
    expect(recordAttempt('pulso-compasso', 'bass', 'correct', 500, at(5)).box).toBe(2);
    expect(recordAttempt('pulso-compasso', 'bass', 'correct', 500, at(5)).box).toBe(2);
  });

  it('schedules each box after its interval in calendar days', () => {
    expect(BOX_INTERVAL_DAYS).toEqual({ 1: 0, 2: 1, 3: 3, 4: 7, 5: 14 });
    recordAttempt('pauta-i', 'miss', 'wrong', 500, at(10, 21));
    recordAttempt('pauta-i', 'once', 'correct', 500, at(10, 21));
    expect(dueItems(['pauta-i'], at(10, 22)).map(c => c.itemId)).toEqual(['miss']);
    // Answered at 9 pm, box 2 is due from midnight, not 24 hours later.
    expect(dueItems(['pauta-i'], at(11, 7)).map(c => c.itemId)).toEqual(['miss', 'once']);
    recordAttempt('pauta-i', 'once', 'correct', 500, at(11, 8));
    expect(getAttempts('pauta-i').once.box).toBe(3);
    expect(dueItems(['pauta-i'], at(13, 23)).map(c => c.itemId)).toEqual(['miss']);
    expect(dueItems(['pauta-i'], at(14, 0)).map(c => c.itemId)).toEqual(['miss', 'once']);
  });

  it('ranks due items first, then by box, accuracy and age', () => {
    const play = (gameId: 'pauta-i' | 'pulso-compasso', itemId: string, results: ('correct' | 'wrong')[], day: number) =>
      results.forEach((result, i) => recordAttempt(gameId, itemId, result, 500, at(day, 8 + i)));
    play('pauta-i', 'known', ['correct'], 1);                        // box 2, due on the 2nd
    play('pauta-i', 'known', ['correct'], 2);                        // box 3, due on the 5th
    play('pauta-i', 'fresh', ['correct'], 9);                        // box 2, not due until the 10th
    play('pauta-i', 'missedOnce', ['correct', 'wrong'], 5);          // box 1, accuracy 1/2
    play('pulso-compasso', 'alwaysMissed', ['wrong', 'wrong'], 6);           // box 1, accuracy 0
    play('pulso-compasso', 'oldMiss', ['correct', 'wrong'], 2);              // box 1, accuracy 1/2, seen earlier
    play('pulso-compasso', 'gotBack', ['wrong', 'correct'], 7);              // box 2, due on the 8th
    const order = weakItems(['pauta-i', 'pulso-compasso'], at(9, 20)).map(c => c.itemId);
    expect(order).toEqual(['alwaysMissed', 'oldMiss', 'missedOnce', 'gotBack', 'known', 'fresh']);
    expect(dueItems(['pauta-i', 'pulso-compasso'], at(9, 20)).map(c => c.itemId)).toEqual(order.slice(0, 5));
    expect(dueItems(['pulso-compasso'], at(9, 20)).map(c => c.gameId)).toEqual(['pulso-compasso', 'pulso-compasso', 'pulso-compasso']);
  });
});

describe('saved answer history', () => {
  const save = (value: unknown) => localStorage.setItem('musicgame.attempts', JSON.stringify(value));

  it('derives a box for records saved before scheduling without rewriting them', () => {
    const old = (streak: number) => ({
      seen: 8, correct: 6, streak, last: streak ? 'correct' : 'wrong', lastSeen: new Date(at(1)).toISOString(), avgMs: 900,
    });
    save({ 'pauta-i': { a: old(0), b: old(1), c: old(3), d: old(6) } });
    expect(Object.values(getAttempts('pauta-i')).map(r => r.box)).toEqual([1, 2, 4, 5]);
    expect(dueItems(['pauta-i'], at(2)).map(c => c.itemId)).toEqual(['a', 'b']);
    recordAttempt('pulso-compasso', 'treble', 'correct', 500);
    expect(JSON.parse(localStorage.getItem('musicgame.attempts')!)['pauta-i'].c).toEqual(old(3));
    // The next answer continues from the derived box.
    expect(recordAttempt('pauta-i', 'c', 'correct', 500, at(8)).box).toBe(5);
    expect(recordAttempt('pauta-i', 'b', 'wrong', 500, at(8))).toMatchObject({ box: 1, seen: 9, correct: 6, streak: 0 });
  });

  it('skips corrupt and partial records instead of doing arithmetic on them', () => {
    const valid = { seen: 4, correct: 3, streak: 2, last: 'correct', lastSeen: 'yesterday', avgMs: 812.5 };
    save({
      'pauta-i': {
        ok: valid,
        boxed: { ...valid, box: 4 },
        badBox: { ...valid, box: 9 },
        fractionalBox: { ...valid, box: 2.5 },
        slowText: { ...valid, avgMs: 'fast' },
        noLast: { ...valid, last: undefined },
        oddLast: { ...valid, last: 'maybe' },
        noDate: { ...valid, lastSeen: 17 },
        tooManyCorrect: { ...valid, correct: 5 },
        longStreak: { ...valid, streak: 4 },
        negative: { ...valid, seen: -1 },
        fractional: { ...valid, seen: 4.5 },
        stringCount: { ...valid, seen: '4' },
        neverSeen: { ...valid, seen: 0, correct: 0, streak: 0 },
        empty: {}, text: 'oops', list: [1, 2], none: null,
      },
      'pulso-compasso': 'broken',
      'clave-sol': [],
    });
    expect(getAttempts('pauta-i')).toEqual({ ok: { ...valid, box: 3 }, boxed: { ...valid, box: 4 } });
    expect(getAttempts('pulso-compasso')).toEqual({});
    // An unreadable date counts as due now.
    expect(dueItems(['pauta-i', 'pulso-compasso', 'clave-sol'], at(1)).map(c => c.itemId)).toEqual(['ok', 'boxed']);
    // The next answer to a skipped question starts over.
    expect(recordAttempt('pulso-compasso', 'bass', 'wrong', 500)).toMatchObject({ seen: 1, box: 1 });
    expect(recordAttempt('pauta-i', 'slowText', 'correct', 500)).toMatchObject({ seen: 1, correct: 1, avgMs: 500, box: 2 });
    expect(JSON.parse(localStorage.getItem('musicgame.attempts')!)['pauta-i'].badBox).toEqual({ ...valid, box: 9 });
    save('not an object');
    expect(weakItems(['pauta-i'])).toEqual([]);
    expect(hasAttempts(['pauta-i'])).toBe(false);
    save([{ seen: 1 }]);
    expect(recordAttempt('pauta-i', 'g/4', 'correct', 500).seen).toBe(1);
    expect(Object.keys(getAttempts('pauta-i'))).toEqual(['g/4']);
  });
});
