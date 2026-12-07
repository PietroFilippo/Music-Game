import { describe, expect, it, vi } from 'vitest';
import { allAttempts, dueItems, everyAttempt, getAttempts, recordAttempt, resetAttempts, retiredAttempts } from '../store/attempts';
import { buildExport, checkImport, PROGRESS_CHANGED } from '../store/transfer';
import { reconcileAttempts, RECONCILED } from './reconcile';

// Real IDs from before the 2026-12-07 voicing change: the first shape is still
// in the quiz; the second, 1–7–3–5 on strings 5–3–2–1, is not.
const KEPT = 'degree-C-maj7-3:10_2:12_1:12_0:12-1';
const DROPPED = 'order-C-maj7-4:3_2:4_1:5_0:3';
const TOPIC = 'tetrades-formacoes';
const due = () => dueItems([TOPIC], Date.now() + 1000).map(c => c.itemId).sort();

describe('reconciling answer history with the questions the course asks', () => {
  it('sets aside records of retired questions without losing them', () => {
    recordAttempt(TOPIC, KEPT, 'wrong', 1500);
    recordAttempt(TOPIC, DROPPED, 'wrong', 1500);
    expect(due()).toEqual([DROPPED, KEPT].sort());
    const changed = vi.fn();
    window.addEventListener(PROGRESS_CHANGED, changed);

    expect(reconcileAttempts()).toEqual({ retired: 1, restored: 0, saved: true });
    expect(due()).toEqual([KEPT]);
    expect(Object.keys(retiredAttempts()[TOPIC]!)).toEqual([DROPPED]);
    expect((changed.mock.calls[0][0] as CustomEvent).detail).toBe(RECONCILED);
    // Nothing left to move: no write, no event.
    expect(reconcileAttempts()).toEqual({ retired: 0, restored: 0, saved: true });
    expect(changed).toHaveBeenCalledTimes(1);
    window.removeEventListener(PROGRESS_CHANGED, changed);
  });

  it('exports retired records and sets them aside again after an import', () => {
    recordAttempt(TOPIC, KEPT, 'wrong', 1500);
    recordAttempt(TOPIC, DROPPED, 'wrong', 1500);
    reconcileAttempts();
    const file = JSON.stringify(buildExport('en'));
    expect(Object.keys((JSON.parse(file).attempts)[TOPIC]).sort()).toEqual([DROPPED, KEPT].sort());

    // Importing your own export adds nothing, retired records included.
    const again = checkImport(file);
    expect(again.ok && again.answers).toBe(0);

    // On another device: the import brings both back, then reconciling sets one aside.
    resetAttempts();
    const fresh = checkImport(file);
    expect(fresh.ok && fresh.answers).toBe(2);
    if (fresh.ok) fresh.apply();
    expect(Object.keys(getAttempts(TOPIC)).sort()).toEqual([DROPPED, KEPT].sort());
    reconcileAttempts();
    expect(due()).toEqual([KEPT]);
    expect(Object.keys(retiredAttempts()[TOPIC]!)).toEqual([DROPPED]);
  });

  it('brings a record back when its question returns, keeping the newer answer', () => {
    recordAttempt('oitavas', 'comes-back', 'wrong', 900, Date.parse('2026-12-01T10:00:00Z'));
    reconcileAttempts({ oitavas: { family: 'fretboard', pool: () => [] } });
    expect(getAttempts('oitavas')).toEqual({});
    recordAttempt('oitavas', 'comes-back', 'correct', 900, Date.parse('2026-12-05T10:00:00Z'));
    const back = reconcileAttempts({ oitavas: { family: 'fretboard', pool: () => [{ id: 'comes-back' } as never] } });
    expect(back).toEqual({ retired: 0, restored: 1, saved: true });
    expect(getAttempts('oitavas')['comes-back'].last).toBe('correct');
    expect(retiredAttempts()).toEqual({});
  });

  it('leaves topics it does not know alone, even ones named like object properties', () => {
    localStorage.setItem('musicgame.attempts', JSON.stringify({
      constructor: { x: { seen: 1, correct: 0, streak: 0, last: 'wrong', lastSeen: '2026-12-01T10:00:00.000Z', avgMs: 900, box: 1 } },
    }));
    recordAttempt(TOPIC, DROPPED, 'wrong', 1500);
    expect(() => reconcileAttempts()).not.toThrow();
    expect(Object.keys(allAttempts())).toEqual(['constructor']);
    expect(Object.keys(retiredAttempts())).toEqual([TOPIC]);
  });

  it('clears retired records on reset', () => {
    recordAttempt(TOPIC, DROPPED, 'wrong', 1500);
    reconcileAttempts();
    resetAttempts(TOPIC);
    expect(retiredAttempts()).toEqual({});
    recordAttempt(TOPIC, DROPPED, 'wrong', 1500);
    reconcileAttempts();
    resetAttempts();
    expect(retiredAttempts()).toEqual({});
  });

  it('never loses a record when storage refuses a write', () => {
    recordAttempt(TOPIC, KEPT, 'wrong', 1500);
    recordAttempt(TOPIC, DROPPED, 'wrong', 1500);
    const setItem = Storage.prototype.setItem;
    const refuse = (key: string) => vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, k: string, v: string) {
      if (k === key) throw new DOMException('full', 'QuotaExceededError');
      setItem.call(this, k, v);
    });
    // The set-aside store is full: nothing moves.
    let spy = refuse('musicgame.attempts.retired');
    expect(reconcileAttempts().saved).toBe(false);
    expect(Object.keys(getAttempts(TOPIC)).sort()).toEqual([DROPPED, KEPT].sort());
    spy.mockRestore();
    // The active store is full: the record is copied but not yet removed.
    spy = refuse('musicgame.attempts');
    expect(reconcileAttempts().saved).toBe(false);
    spy.mockRestore();
    expect(Object.keys(getAttempts(TOPIC))).toContain(DROPPED);
    expect(Object.keys(retiredAttempts()[TOPIC]!)).toEqual([DROPPED]);
    // The next check finishes the move.
    expect(reconcileAttempts()).toMatchObject({ retired: 1, saved: true });
    expect(Object.keys(getAttempts(TOPIC))).toEqual([KEPT]);
    expect(Object.keys(everyAttempt()[TOPIC]!).sort()).toEqual([DROPPED, KEPT].sort());
  });

  it('carries on from a set-aside record when its question is answered before it returns', () => {
    const record = { seen: 3, correct: 3, streak: 3, last: 'correct', lastSeen: '2026-11-01T10:00:00.000Z', avgMs: 900, box: 4 };
    localStorage.setItem('musicgame.attempts.retired', JSON.stringify({ [TOPIC]: { [KEPT]: record } }));
    expect(recordAttempt(TOPIC, KEPT, 'correct', 900)).toMatchObject({ seen: 4, correct: 4, box: 5 });
    expect(reconcileAttempts()).toMatchObject({ restored: 1, saved: true });
    expect(getAttempts(TOPIC)[KEPT]).toMatchObject({ seen: 4, correct: 4, box: 5 });
    expect(retiredAttempts()).toEqual({});
  });

  it('keeps a question named like an object property', () => {
    const record = { seen: 1, correct: 0, streak: 0, last: 'wrong', lastSeen: '2026-12-01T10:00:00.000Z', avgMs: 900, box: 1 };
    localStorage.setItem('musicgame.attempts', JSON.stringify({ [TOPIC]: { constructor: record } }));
    reconcileAttempts();
    expect(Object.keys(retiredAttempts()[TOPIC]!)).toEqual(['constructor']);
    expect(JSON.parse(JSON.stringify(buildExport('en'))).attempts[TOPIC]).toEqual({ constructor: record });
  });

  it('picks the same copy of a duplicated record wherever each copy is stored', () => {
    const base = { correct: 0, streak: 0, last: 'wrong', lastSeen: '2026-12-01T10:00:00.000Z', avgMs: 900, box: 1 };
    localStorage.setItem('musicgame.attempts', JSON.stringify({ [TOPIC]: { [DROPPED]: { ...base, seen: 2 } } }));
    localStorage.setItem('musicgame.attempts.retired', JSON.stringify({ [TOPIC]: { [DROPPED]: { ...base, seen: 5 } } }));
    const before = buildExport('en').attempts;
    reconcileAttempts();
    expect(buildExport('en').attempts).toEqual(before);
    expect(retiredAttempts()[TOPIC]![DROPPED].seen).toBe(5);
  });

  it('merges an import again at confirmation, keeping answers given since the preview', () => {
    recordAttempt(TOPIC, KEPT, 'wrong', 1500, Date.parse('2026-12-01T10:00:00Z'));
    const file = JSON.stringify(buildExport('en'));
    resetAttempts();
    const check = checkImport(file);
    recordAttempt(TOPIC, KEPT, 'correct', 1500, Date.parse('2026-12-06T10:00:00Z'));
    expect(check.ok && check.apply()).toBe(true);
    expect(getAttempts(TOPIC)[KEPT]).toMatchObject({ last: 'correct', lastSeen: '2026-12-06T10:00:00.000Z' });
  });

  it('reports an import that storage refused, without clearing set-aside records', () => {
    recordAttempt(TOPIC, DROPPED, 'wrong', 1500);
    reconcileAttempts();
    const file = JSON.stringify({ ...buildExport('en'), attempts: { [TOPIC]: { [KEPT]: retiredAttempts()[TOPIC]![DROPPED] } } });
    const spy = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new DOMException('full', 'QuotaExceededError'); });
    const check = checkImport(file);
    expect(check.ok && check.apply()).toBe(false);
    spy.mockRestore();
    expect(Object.keys(retiredAttempts()[TOPIC]!)).toEqual([DROPPED]);
  });
});

