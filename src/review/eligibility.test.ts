import { describe, expect, it, vi } from 'vitest';
import {
  allAttempts, dueItems, forgetHiddenIds, getAttempts, hasAnyHistory, hiddenIds, historyChecked, newerRecord, nextDueAt,
  parseAttempts, recordAttempt, resetAttempts, setHiddenIds, type ItemRecord,
} from '../store/attempts';
import { buildExport, checkImport, PROGRESS_CHANGED } from '../store/transfer';
import { checkHistory } from './eligibility';

// Real IDs from before the 2026-12-07 voicing change: the first shape is still
// in the quiz; the second, 1–7–3–5 on strings 5–3–2–1, is not.
const KEPT = 'degree-C-maj7-3:10_2:12_1:12_0:12-1';
const DROPPED = 'order-C-maj7-4:3_2:4_1:5_0:3';
const TOPIC = 'tetrades-formacoes';
const due = () => dueItems([TOPIC], Date.now() + 1000).map(c => c.itemId).sort();
const record = (over: Partial<ItemRecord> = {}): ItemRecord =>
  ({ seen: 1, correct: 0, streak: 0, last: 'wrong', lastSeen: '2026-12-01T10:00:00.000Z', avgMs: 900, box: 1, ...over });

describe('answers to questions this build no longer asks', () => {
  it('leaves them out of review counts without touching the stored history', () => {
    recordAttempt(TOPIC, KEPT, 'wrong', 1500);
    recordAttempt(TOPIC, DROPPED, 'wrong', 1500);
    const stored = localStorage.getItem('musicgame.attempts');
    expect(due()).toEqual([DROPPED, KEPT].sort());
    expect(checkHistory()).toEqual({ [TOPIC]: [DROPPED] });
    expect(due()).toEqual([KEPT]);
    expect(nextDueAt([TOPIC])).not.toBeNull();
    // Stored, exported and counted for Reset exactly as before.
    expect(localStorage.getItem('musicgame.attempts')).toBe(stored);
    expect(Object.keys(buildExport('en').attempts as object)).toEqual([TOPIC]);
    expect(Object.keys(getAttempts(TOPIC)).sort()).toEqual([DROPPED, KEPT].sort());
  });

  it('counts an answer again when its question returns', () => {
    recordAttempt(TOPIC, KEPT, 'wrong', 1500);
    setHiddenIds({ [TOPIC]: [KEPT] });
    expect(due()).toEqual([]);
    checkHistory();
    expect(due()).toEqual([KEPT]);
  });

  it('is known per build, and forgotten after an import even if the app closes before checking', () => {
    recordAttempt(TOPIC, DROPPED, 'wrong', 1500);
    checkHistory();
    expect(historyChecked()).toBe(true);
    // A list saved by another build does not count.
    localStorage.setItem('musicgame.attempts.hidden', JSON.stringify({ build: 'older', ids: {} }));
    expect(historyChecked()).toBe(false);
    checkHistory();
    const file = JSON.stringify({ ...buildExport('en'), attempts: { [TOPIC]: { [KEPT]: record() } } });
    const check = checkImport(file);
    expect(check.ok && check.apply()).toBe(true);
    // The import dropped the saved list: the next start works it out again.
    expect(localStorage.getItem('musicgame.attempts.hidden')).toBeNull();
    expect(historyChecked()).toBe(false);
  });

  it('keeps the list for this page when storage refuses to save it', () => {
    recordAttempt(TOPIC, DROPPED, 'wrong', 1500);
    forgetHiddenIds();
    const spy = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new DOMException('full', 'QuotaExceededError'); });
    checkHistory();
    spy.mockRestore();
    expect(historyChecked()).toBe(true);
    expect(due()).toEqual([]);
    expect(localStorage.getItem('musicgame.attempts.hidden')).toBeNull();
  });

  it('skips topics the registry does not know', () => {
    localStorage.setItem('musicgame.attempts', JSON.stringify({ constructor: { x: record() }, 'old-topic': { y: record() } }));
    expect(() => checkHistory()).not.toThrow();
    expect(hiddenIds()).toEqual({});
  });
});

describe('importing answer history', () => {
  it('adds nothing when you import your own export, and does not rewrite the history', () => {
    recordAttempt(TOPIC, KEPT, 'wrong', 1500);
    recordAttempt(TOPIC, DROPPED, 'wrong', 1500);
    const file = JSON.stringify(buildExport('en'));
    const check = checkImport(file);
    expect(check.ok && check.answers).toBe(0);
    const writes = vi.spyOn(Storage.prototype, 'setItem');
    expect(check.ok && check.apply()).toBe(true);
    expect(writes.mock.calls.filter(([key]) => key === 'musicgame.attempts')).toEqual([]);
    writes.mockRestore();
  });

  it('merges again at confirmation, keeping answers given since the preview', () => {
    recordAttempt(TOPIC, KEPT, 'wrong', 1500, Date.parse('2026-12-01T10:00:00Z'));
    const file = JSON.stringify(buildExport('en'));
    resetAttempts();
    const check = checkImport(file);
    recordAttempt(TOPIC, KEPT, 'correct', 1500, Date.parse('2026-12-06T10:00:00Z'));
    expect(check.ok && check.apply()).toBe(true);
    expect(getAttempts(TOPIC)[KEPT]).toMatchObject({ last: 'correct', lastSeen: '2026-12-06T10:00:00.000Z' });
  });

  it('reports an import that storage refused and leaves the history as it was', () => {
    recordAttempt(TOPIC, DROPPED, 'wrong', 1500);
    const before = localStorage.getItem('musicgame.attempts');
    const file = JSON.stringify({ ...buildExport('en'), attempts: { [TOPIC]: { [KEPT]: record() } } });
    const changed = vi.fn();
    window.addEventListener(PROGRESS_CHANGED, changed);
    const setItem = Storage.prototype.setItem;
    const spy = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, key: string, value: string) {
      if (key === 'musicgame.attempts') throw new DOMException('full', 'QuotaExceededError');
      setItem.call(this, key, value);
    });
    const check = checkImport(file);
    expect(check.ok && check.apply()).toBe(false);
    spy.mockRestore();
    window.removeEventListener(PROGRESS_CHANGED, changed);
    expect(localStorage.getItem('musicgame.attempts')).toBe(before);
    expect(changed).toHaveBeenCalledTimes(1);
  });
});

describe('stored question IDs and dates', () => {
  it('keeps IDs named like object properties through reading, answering, importing and export', () => {
    localStorage.setItem('musicgame.attempts', `{"${TOPIC}":{"__proto__":${JSON.stringify(record())},"constructor":${JSON.stringify(record())}}}`);
    expect(Object.keys(getAttempts(TOPIC)).sort()).toEqual(['__proto__', 'constructor']);
    recordAttempt(TOPIC, '__proto__', 'correct', 900);
    expect(getAttempts(TOPIC)['__proto__']).toMatchObject({ seen: 2, correct: 1 });
    const exported = JSON.parse(JSON.stringify(buildExport('en'))).attempts[TOPIC];
    expect(Object.keys(exported).sort()).toEqual(['__proto__', 'constructor']);
    resetAttempts();
    const file = `{"app":"musicgame","version":1,"exportedAt":"2026-12-07T10:00:00.000Z","language":"en","scores":{},"attempts":{"${TOPIC}":{"__proto__":${JSON.stringify(record())}}}}`;
    const check = checkImport(file);
    expect(check.ok && check.answers).toBe(1);
    if (check.ok) check.apply();
    expect(Object.keys(getAttempts(TOPIC))).toEqual(['__proto__']);
    expect(Object.getPrototypeOf(parseAttempts(JSON.parse(file).attempts)[TOPIC as never])).toBe(Object.prototype);
  });

  it('compares answer times as instants, an unreadable date counting as oldest', () => {
    const fresh = record({ lastSeen: '2026-12-07T10:00:00.000Z', seen: 1 });
    expect(newerRecord(record({ lastSeen: 'not-a-date', seen: 9 }), fresh)).toBe(fresh);
    expect(newerRecord(record({ lastSeen: '2026-12-07T09:00:00Z', seen: 9 }), fresh)).toBe(fresh);
    expect(newerRecord(record({ lastSeen: '2026-12-07T10:00:00Z', seen: 9 }), fresh).seen).toBe(9);
  });

  it('offers Reset for history under any topic, even one the course no longer has', () => {
    localStorage.setItem('musicgame.attempts', JSON.stringify({ 'old-topic': { y: record() } }));
    expect(hasAnyHistory()).toBe(true);
    resetAttempts();
    expect(hasAnyHistory()).toBe(false);
    expect(allAttempts()).toEqual({});
  });
});
