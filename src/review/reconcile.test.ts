import { describe, expect, it, vi } from 'vitest';
import { allAttempts, dueItems, getAttempts, recordAttempt, resetAttempts, retiredAttempts } from '../store/attempts';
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

    expect(reconcileAttempts()).toEqual({ retired: 1, restored: 0 });
    expect(due()).toEqual([KEPT]);
    expect(Object.keys(retiredAttempts()[TOPIC]!)).toEqual([DROPPED]);
    expect((changed.mock.calls[0][0] as CustomEvent).detail).toBe(RECONCILED);
    // Nothing left to move: no write, no event.
    expect(reconcileAttempts()).toEqual({ retired: 0, restored: 0 });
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
    expect(back).toEqual({ retired: 0, restored: 1 });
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
});
