import { describe, expect, it } from 'vitest';
import {
  addFreePlay, allPractice, lastPracticed, mergePractice, parsePractice, practiceRecord, recordRun, removeFreePlay, resetExercises, saveTempo, settleRun, type PracticeRun,
} from './practice';
import { buildExport, checkImport } from './transfer';

const run = (at: string, extra: Partial<PracticeRun> = {}): PracticeRun => ({ at: `2026-12-${at}T10:00:00.000Z`, part: 'wait', tempo: 60, clean: null, seconds: 20, ...extra });

describe('what was practiced', () => {
  it('keeps a try, then what the player says of it', () => {
    saveTempo('sweep-three', 'wait', 60);
    expect(lastPracticed('sweep-three')).toBeUndefined();
    const first = run('01');
    recordRun('sweep-three', first);
    expect(practiceRecord('sweep-three')!.runs[0].clean).toBeNull();
    settleRun('sweep-three', first.at, { clean: true }, { tempo: 64, result: 60 });
    const second = run('02', { tempo: 64 });
    recordRun('sweep-three', second);
    settleRun('sweep-three', second.at, { clean: false }, { tempo: 58 });
    expect(practiceRecord('sweep-three')).toMatchObject({ parts: { wait: { tempo: 58, best: 60 } }, runs: [{ clean: true }, { clean: false }] });
    expect(lastPracticed('sweep-three')).toBe(second.at);
  });

  it('never lowers the best, and forgets the oldest tries', () => {
    for (let i = 0; i < 205; i++) recordRun('two-chords', run('01', { at: new Date(1e12 + i * 1000).toISOString(), part: 'c-am' }));
    const { runs } = practiceRecord('two-chords')!;
    expect(runs).toHaveLength(200);
    settleRun('two-chords', runs[0].at, { count: 40 }, { result: 40 });
    settleRun('two-chords', runs[1].at, { count: 31 }, { result: 31 });
    expect(practiceRecord('two-chords')!.parts['c-am'].best).toBe(40);
  });

  it('reads only what is well formed', () => {
    expect(parsePractice('no')).toEqual({ exercises: {}, freePlay: [] });
    expect(parsePractice({
      exercises: { 'sweep-three': { parts: { wait: { tempo: 'x', best: 50 }, odd: 3 }, runs: [run('01'), { at: 'never' }, null] }, unknown: { parts: {}, runs: [] } },
      freePlay: [{ at: 'bad', seconds: 1, note: '' }, { at: '2026-12-01T10:00:00Z', seconds: 90, note: 'ok' }],
    })).toEqual({
      exercises: { 'sweep-three': { parts: { wait: { best: 50 } }, runs: [run('01')] } },
      freePlay: [{ at: '2026-12-01T10:00:00Z', seconds: 90, note: 'ok' }],
    });
  });

  it('clears the exercises and keeps the free-play notes', () => {
    recordRun('swing', run('01'));
    addFreePlay({ at: '2026-12-01T10:00:00Z', seconds: 90, note: 'a riff' });
    resetExercises();
    expect(allPractice()).toEqual({ exercises: {}, freePlay: [{ at: '2026-12-01T10:00:00Z', seconds: 90, note: 'a riff' }] });
    removeFreePlay('2026-12-01T10:00:00Z');
    expect(allPractice().freePlay).toEqual([]);
  });

  it('merges another device’s: tries by date, the higher best, the tempo of the last one to practice', () => {
    const here = parsePractice({ exercises: { swing: { parts: { a: { tempo: 90, best: 100 }, b: { tempo: 70 } }, runs: [run('01'), run('03')] } } });
    const there = parsePractice({ exercises: { swing: { parts: { a: { tempo: 80, best: 110 }, c: { tempo: 50 } }, runs: [run('01'), run('02'), run('04')] } }, freePlay: [{ at: '2026-12-01T10:00:00Z', seconds: 5, note: '' }] });
    const { merged, added } = mergePractice(here, there);
    expect(added).toBe(3);
    expect(merged.exercises.swing!.runs.map(r => r.at)).toEqual(['01', '02', '03', '04'].map(d => run(d).at));
    expect(merged.exercises.swing!.parts).toEqual({ a: { tempo: 80, best: 110 }, b: { tempo: 70 }, c: { tempo: 50 } });
    // The other way round, the newer tempo stays.
    expect(mergePractice(there, here).merged.exercises.swing!.parts.a).toEqual({ tempo: 80, best: 110 });
    expect(mergePractice(merged, there).added).toBe(0);
  });

  it('travels in an export', () => {
    recordRun('swing', run('01'));
    const text = JSON.stringify(buildExport('en'));
    localStorage.clear();
    const check = checkImport(text);
    expect(check).toMatchObject({ ok: true, plays: 0, answers: 0, practice: 1 });
    if (check.ok) check.apply();
    expect(lastPracticed('swing')).toBe(run('01').at);
    // An export from before the practice section.
    expect(checkImport(JSON.stringify({ app: 'musicgame', version: 1, scores: {}, attempts: {} }))).toMatchObject({ ok: true, practice: 0 });
  });
});
