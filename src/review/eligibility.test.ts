import { describe, expect, it, vi } from 'vitest';
import {
  allAttempts, dueItems, getAttempts, hasAnyHistory, historyChecked, importReplaces, nextDueAt, parseAttempts, recordAttempt,
  resetAttempts, setAskedTest, type ItemRecord,
} from '../store/attempts';
import { PROGRESS_CHANGED } from '../store/storage';
import { buildExport, checkImport } from '../store/transfer';
import { isAsked } from './eligibility';

// Real IDs from before the 2026-12-07 voicing change: the first shape is still
// in the quiz; the second, 1–7–3–5 on strings 5–3–2–1, is not.
const KEPT = 'degree-C-maj7-3:10_2:12_1:12_0:12-1';
const DROPPED = 'order-C-maj7-4:3_2:4_1:5_0:3';
const TOPIC = 'tetrades-formacoes';
const due = () => dueItems([TOPIC], Date.now() + 1000).map(c => c.itemId).sort();
const record = (over: Partial<ItemRecord> = {}): ItemRecord =>
  ({ seen: 1, correct: 0, streak: 0, last: 'wrong', lastSeen: '2026-12-01T10:00:00.000Z', avgMs: 900, box: 1, ...over });

describe('answers to questions this build no longer asks', () => {
  it('knows which questions this build asks', () => {
    expect(isAsked(TOPIC, KEPT)).toBe(true);
    expect(isAsked(TOPIC, DROPPED)).toBe(false);
    expect(isAsked('constructor' as never, 'x')).toBe(false);
    expect(isAsked('__proto__' as never, 'x')).toBe(false);
  });

  it('leaves them out of review counts without touching the stored history', () => {
    recordAttempt(TOPIC, KEPT, 'wrong', 1500);
    recordAttempt(TOPIC, DROPPED, 'wrong', 1500);
    const stored = localStorage.getItem('musicgame.attempts');
    // Before the banks load, Home and Stats wait; nothing is filtered yet.
    expect(historyChecked()).toBe(false);
    expect(due()).toEqual([DROPPED, KEPT].sort());
    setAskedTest(isAsked);
    expect(due()).toEqual([KEPT]);
    expect(nextDueAt([TOPIC])).not.toBeNull();
    // Stored, exported and counted for Reset exactly as before.
    expect(localStorage.getItem('musicgame.attempts')).toBe(stored);
    expect(Object.keys((buildExport('en').attempts as Record<string, object>)[TOPIC]).sort()).toEqual([DROPPED, KEPT].sort());
  });

  it('holds for answers written later, by an import or another tab', () => {
    setAskedTest(isAsked);
    const file = JSON.stringify({ ...buildExport('en'), attempts: { [TOPIC]: { [KEPT]: record(), [DROPPED]: record() } } });
    const check = checkImport(file);
    expect(check.ok && check.apply()).toBe(true);
    expect(due()).toEqual([KEPT]);
    // Another tab of an older build answers the dropped question again.
    recordAttempt(TOPIC, DROPPED, 'wrong', 900);
    expect(due()).toEqual([KEPT]);
  });
});

describe('importing answer history', () => {
  it('adds nothing when you import your own export, and does not rewrite the history', () => {
    recordAttempt(TOPIC, KEPT, 'wrong', 1500);
    recordAttempt(TOPIC, DROPPED, 'wrong', 1500);
    const check = checkImport(JSON.stringify(buildExport('en')));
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

describe('stored question IDs, dates and averages', () => {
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

  it('replaces a stored record only with one whose last answer is later', () => {
    const at = (ms: number) => new Date(ms).toISOString();
    const now = Date.now();
    const stored = record({ lastSeen: at(now), seen: 5, box: 5, streak: 5, correct: 5, last: 'correct' });
    expect(importReplaces(stored, record({ lastSeen: at(now + 3600_000), seen: 1 }))).toBe(true);
    // An older record never replaces a newer one, however many answers it has:
    // the same day, ten answers ending in a miss must not undo a newer box 5.
    expect(importReplaces(stored, record({ lastSeen: at(now - 3600_000), seen: 10, last: 'wrong' }))).toBe(false);
    // The same instant: more answers win; a tie keeps the stored record.
    expect(importReplaces(stored, record({ lastSeen: at(now), seen: 6 }))).toBe(true);
    expect(importReplaces(stored, record({ lastSeen: at(now), seen: 5 }))).toBe(false);
    // Only full ISO dates and times of real days are readable; unreadable ones never win and always lose.
    expect(importReplaces(stored, record({ lastSeen: '9999', seen: 99 }))).toBe(false);
    expect(importReplaces(stored, record({ lastSeen: '2026-02-30T10:00:00Z', seen: 99 }))).toBe(false);
    expect(importReplaces(record({ lastSeen: 'not-a-date', seen: 99 }), stored)).toBe(true);
    expect(importReplaces(record({ lastSeen: '2026-12-01T10:00Z' }), record({ lastSeen: '2026-12-01T13:30+03:00', seen: 2 }))).toBe(true);
  });

  it('keeps newer history after a clock that ran fast was corrected', () => {
    // Fourteen answers saved while the clock was two days fast; the backup is from before.
    const fast = new Date(Date.now() + 2 * 86_400_000).toISOString();
    localStorage.setItem('musicgame.attempts', JSON.stringify({ [TOPIC]: { [KEPT]: record({ seen: 14, correct: 10, lastSeen: fast }) } }));
    const backup = record({ seen: 4, correct: 2, lastSeen: new Date(Date.now() - 3 * 86_400_000).toISOString() });
    const check = checkImport(JSON.stringify({ ...buildExport('en'), attempts: { [TOPIC]: { [KEPT]: backup } } }));
    expect(check.ok && check.answers).toBe(0);
    if (check.ok) check.apply();
    expect(getAttempts(TOPIC)[KEPT].seen).toBe(14);
  });

  it('keeps a finite average answer time, however large the stored one', () => {
    localStorage.setItem('musicgame.attempts', JSON.stringify({ [TOPIC]: { [KEPT]: record({ seen: 2, avgMs: Number.MAX_VALUE }) } }));
    const next = recordAttempt(TOPIC, KEPT, 'correct', 1000);
    expect(Number.isFinite(next.avgMs)).toBe(true);
    expect(getAttempts(TOPIC)[KEPT]).toBeDefined();
  });

  it('offers Reset for history under any topic, even one the course no longer has', () => {
    localStorage.setItem('musicgame.attempts', JSON.stringify({ 'old-topic': { y: record() } }));
    expect(hasAnyHistory()).toBe(true);
    resetAttempts();
    expect(hasAnyHistory()).toBe(false);
    expect(allAttempts()).toEqual({});
  });
});
