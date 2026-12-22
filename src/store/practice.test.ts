import { describe, expect, it } from 'vitest';
import {
  addFreePlay, allPractice, keepSession, lastPracticed, mergePractice, noteSession, parsePractice, practicedSince, practiceRecord, recordRun, removeFreePlay, removeSession,
  resetExercises, saveTempo, settleRun, type PracticeRun, type PracticeSession,
} from './practice';
import { buildExport, checkImport } from './transfer';

const run = (at: string, extra: Partial<PracticeRun> = {}): PracticeRun => ({ at: `2026-12-${at}T10:00:00.000Z`, part: 'wait', tempo: 60, clean: null, seconds: 20, ...extra });
const session = (day: string, extra: Partial<PracticeSession> = {}): PracticeSession =>
  ({ at: `2026-12-${day}T10:20:00.000Z`, from: `2026-12-${day}T09:50:00.000Z`, seconds: 1200, minutes: 20, exercises: ['swing'], note: '', ...extra });

describe('what was practiced', () => {
  it('keeps a try, then what the player says of it', () => {
    saveTempo('sweep-three', 'wait', 60);
    expect(lastPracticed('sweep-three')).toBeUndefined();
    const first = run('01');
    recordRun('sweep-three', first);
    expect(practiceRecord('sweep-three')!.runs[0].clean).toBeNull();
    settleRun('sweep-three', first, { clean: true }, { tempo: 64, result: 60 });
    const second = run('02', { tempo: 64 });
    recordRun('sweep-three', second);
    settleRun('sweep-three', second, { clean: false }, { tempo: 58 });
    expect(practiceRecord('sweep-three')).toMatchObject({ parts: { wait: { tempo: 58, best: 60 } }, runs: [{ clean: true }, { clean: false }] });
    expect(lastPracticed('sweep-three')).toBe(second.at);
  });

  it('saves a try with its answer when there was no room for it before', () => {
    settleRun('swing', run('01'), { clean: true }, { tempo: 64, result: 60 });
    expect(practiceRecord('swing')).toEqual({ parts: { wait: { tempo: 64, best: 60 } }, runs: [run('01', { clean: true })] });
  });

  it('never lowers the best, and forgets the oldest tries', () => {
    for (let i = 0; i < 205; i++) recordRun('two-chords', run('01', { at: new Date(1e12 + i * 1000).toISOString(), part: 'c-am' }));
    const { runs } = practiceRecord('two-chords')!;
    expect(runs).toHaveLength(200);
    settleRun('two-chords', runs[0], { count: 40 }, { result: 40 });
    settleRun('two-chords', runs[1], { count: 31 }, { result: 31 });
    expect(practiceRecord('two-chords')!.parts['c-am'].best).toBe(40);
  });

  it('reads only what is well formed', () => {
    expect(parsePractice('no')).toEqual({ exercises: {}, freePlay: [], sessions: [] });
    expect(parsePractice({
      exercises: { 'sweep-three': { parts: { wait: { tempo: 'x', best: 50 }, odd: 3 }, runs: [run('02'), { at: 'never' }, run('01'), null, run('02')] }, unknown: { parts: {}, runs: [] } },
      freePlay: [{ at: 'bad', seconds: 1, note: '' }, { at: '2026-12-01T10:00:00Z', seconds: 90, note: 'ok' }],
      sessions: [session('02', { exercises: ['swing', 'gone' as 'swing'] }), { ...session('03'), from: 'then' }, session('01', { at: '2026-11-30T00:00:00.000Z' })],
    })).toEqual({
      exercises: { 'sweep-three': { parts: { wait: { best: 50 } }, runs: [run('01'), run('02')] } },
      freePlay: [{ at: '2026-12-01T10:00:00.000Z', seconds: 90, note: 'ok' }],
      // The clock was set back while it ran.
      sessions: [session('01', { at: session('01').from }), session('02')],
    });
  });

  it('clears the exercises and keeps the sessions and free play', () => {
    recordRun('swing', run('01'));
    keepSession(session('01'));
    addFreePlay({ at: '2026-12-01T10:00:00.000Z', seconds: 90, note: 'a riff' });
    resetExercises();
    expect(allPractice()).toEqual({ exercises: {}, freePlay: [{ at: '2026-12-01T10:00:00.000Z', seconds: 90, note: 'a riff' }], sessions: [session('01')] });
    removeSession(session('01').from);
    expect(allPractice().sessions).toEqual([]);
    removeFreePlay('2026-12-01T10:00:00.000Z');
    expect(allPractice().freePlay).toEqual([]);
  });

  it('keeps the tries of the last month beyond the usual number, for the time practiced lately', () => {
    const now = Date.now();
    for (let i = 0; i < 230; i++) recordRun('swing', run('01', { at: new Date(now - (230 - i) * 60_000).toISOString() }));
    expect(practicedSince(new Date(now - 86_400_000))).toBe(230 * 20);
  });

  it('counts the tries of a session by themselves while that is not kept', () => {
    recordRun('swing', run('01', { within: session('01').from }));
    recordRun('swing', run('02', { within: 'free' }));
    expect(practicedSince(new Date('2026-11-01'))).toBe(20);
    keepSession(session('01'));
    expect(practicedSince(new Date('2026-11-01'))).toBe(1200);
  });

  it('refuses a try whose measure or clock is damaged, since it would pass for another kind', () => {
    const read = (extra: object) => parsePractice({ exercises: { swing: { parts: {}, runs: [{ ...run('01'), ...extra }] } } }).exercises.swing!.runs;
    expect(read({ measure: 2, within: 'free', seen: true })).toEqual([run('01', { measure: 2, within: 'free', seen: true })]);
    for (const extra of [{ measure: '2' }, { measure: 0 }, { measure: 1.5 }, { within: 'then' }, { within: 3 }, { seen: 'yes' }]) expect(read(extra), JSON.stringify(extra)).toEqual([]);
  });

  it('removes one of two sessions that ended at the same moment', () => {
    keepSession(session('01'));
    keepSession(session('01', { from: '2026-12-01T09:00:00.000Z' }));
    removeSession('2026-12-01T09:00:00.000Z');
    expect(allPractice().sessions).toEqual([session('01')]);
  });

  it('knows a session by its beginning, so ending it twice is one session', () => {
    keepSession(session('01', { seconds: 100 }));
    keepSession(session('01', { at: '2026-12-01T10:30:00.000Z', seconds: 180 }));
    expect(allPractice().sessions).toMatchObject([{ seconds: 180 }]);
  });

  it('writes the note of a session over the one before', () => {
    keepSession(session('01'));
    noteSession(session('01').from, 'slower');
    expect(allPractice().sessions).toEqual([session('01', { note: 'slower' })]);
    // Deleted in the meantime, it does not come back.
    removeSession(session('01').from);
    expect(noteSession(session('01').from, 'faster')).toBe(true);
    expect(allPractice().sessions).toEqual([]);
  });

  it('counts the time of a try once, inside its session or alone', () => {
    // The first is one of the session's; the second is alone, though the session was still under way.
    recordRun('swing', run('01', { within: session('01').from }));
    recordRun('swing', run('01', { at: '2026-12-01T10:05:00.000Z', seconds: 10 }));
    recordRun('swing', run('02', { seconds: 30 }));
    keepSession(session('01'));
    addFreePlay({ at: '2026-12-02T12:00:00.000Z', seconds: 90, note: '' });
    recordRun('swing', run('02', { at: '2026-12-02T11:59:00.000Z', within: 'free' }));
    expect(practicedSince(new Date('2026-11-01'))).toBe(1200 + 10 + 30 + 90);
    expect(practicedSince(new Date('2026-12-02T00:00:00Z'))).toBe(30 + 90);
  });

  it('never plays a damaged tempo, and trusts no name every object has', () => {
    const parts = (saved: string) => parsePractice({ exercises: { swing: { parts: JSON.parse(saved), runs: [] } } }).exercises.swing!.parts;
    expect(parts('{"a":{"tempo":0},"b":{"tempo":1e9},"constructor":{"tempo":60},"__proto__":{"tempo":60}}')).toEqual({ a: { tempo: 30 }, b: { tempo: 240 } });
  });

  describe('merging another device’s', () => {
    const log = (parts: object, runs: PracticeRun[]) => parsePractice({ exercises: { swing: { parts, runs } } });
    const swing = (merged: ReturnType<typeof mergePractice>['merged']) => merged.exercises.swing!;

    it('joins tries by date, keeps the higher best, and each part’s tempo from its last try', () => {
      const here = log({ a: { tempo: 95, best: 100 }, b: { tempo: 70 } }, [run('01', { part: 'b' }), run('05', { part: 'a' })]);
      const there = log({ a: { tempo: 60, best: 110 }, b: { tempo: 80 }, c: { tempo: 50 } }, [run('01', { part: 'b' }), run('02', { part: 'a' }), run('06', { part: 'b' })]);
      const { merged, changes } = mergePractice(here, there);
      expect(swing(merged).runs.map(r => r.at)).toEqual(['01', '02', '05', '06'].map(d => run(d).at));
      // Practicing part b later says nothing about part a.
      expect(swing(merged).parts).toEqual({ a: { tempo: 95, best: 110 }, b: { tempo: 80 }, c: { tempo: 50 } });
      expect(changes).toBe(5);
      expect(mergePractice(merged, there).changes).toBe(0);
    });

    it('takes the answer to a try, and a tempo with no try yet', () => {
      const asked = log({ wait: { tempo: 60 } }, [run('01')]);
      const answered = log({ wait: { tempo: 64, best: 60 } }, [run('01', { clean: true })]);
      expect(mergePractice(asked, answered)).toMatchObject({ changes: 2, merged: { exercises: { swing: { parts: { wait: { tempo: 64, best: 60 } }, runs: [{ clean: true }] } } } });
      expect(mergePractice(answered, asked)).toMatchObject({ changes: 0, merged: { exercises: { swing: { parts: { wait: { tempo: 64 } }, runs: [{ clean: true }] } } } });
      expect(mergePractice(parsePractice({}), log({ wait: { tempo: 70 } }, [])).changes).toBe(1);
    });

    it('takes a note that only the other one has, and keeps its own', () => {
      const of = (note: string) => parsePractice({ sessions: [session('01', { note })], freePlay: [{ at: '2026-12-02T10:00:00.000Z', seconds: 60, note }] });
      expect(mergePractice(of(''), of('slower'))).toMatchObject({ changes: 2, merged: { sessions: [{ note: 'slower' }], freePlay: [{ note: 'slower' }] } });
      expect(mergePractice(of('mine'), of('theirs'))).toMatchObject({ changes: 0, merged: { sessions: [{ note: 'mine' }], freePlay: [{ note: 'mine' }] } });
      expect(mergePractice(of('mine'), of('')).changes).toBe(0);
      // The rest of the entry is still this one's.
      const longer = parsePractice({ sessions: [session('01', { seconds: 1500 })] });
      expect(mergePractice(longer, of('slower')).merged.sessions).toEqual([session('01', { seconds: 1500, note: 'slower' })]);
    });

    it('counts nothing it has no room to keep', () => {
      const runs = (from: number, n: number) => Array.from({ length: n }, (_, i) => run('01', { at: new Date(1e12 + (from + i) * 1000).toISOString() }));
      const full = log({}, runs(1000, 200));
      expect(mergePractice(full, log({}, runs(0, 50))).changes).toBe(0);
      expect(mergePractice(full, log({}, runs(1200, 3)))).toMatchObject({ changes: 3 });
      // A tempo whose own tries are no longer kept gives way only to later ones.
      const old = log({ b: { tempo: 95 } }, runs(1000, 200));
      const of = (from: number) => log({ b: { tempo: 64 } }, runs(from, 1).map(r => ({ ...r, part: 'b' })));
      expect(swing(mergePractice(old, of(0)).merged).parts.b.tempo).toBe(95);
      expect(swing(mergePractice(old, of(1500)).merged).parts.b.tempo).toBe(64);
    });
  });

  it('travels in an export', () => {
    recordRun('swing', run('01'));
    keepSession(session('02', { note: 'next: 70' }));
    const text = JSON.stringify(buildExport('en'));
    localStorage.clear();
    const check = checkImport(text);
    expect(check).toMatchObject({ ok: true, plays: 0, answers: 0, practice: 2 });
    if (check.ok) check.apply();
    expect(lastPracticed('swing')).toBe(run('01').at);
    expect(allPractice().sessions).toEqual([session('02', { note: 'next: 70' })]);
    // An export from before the practice section.
    expect(checkImport(JSON.stringify({ app: 'musicgame', version: 1, scores: {}, attempts: {} }))).toMatchObject({ ok: true, practice: 0 });
  });
});
