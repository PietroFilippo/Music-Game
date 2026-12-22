import { describe, expect, it, vi } from 'vitest';
import { getAttempts, recordAttempt, resetAttempts } from './attempts';
import { allScores, getScore, mergeScores, parseScores, recordScore, resetScore } from './scores';
import { readStored, saveFailed, writeStored } from './storage';

describe('reading saved data', () => {
  it('parses a value once and again only after it changes, in this tab or another', () => {
    recordScore('pulso-compasso', 80, 'none');
    recordScore('pauta-i', 60, 'none');
    recordAttempt('pulso-compasso', 'bass', 'correct', 900);
    getScore('pulso-compasso');
    getAttempts('pulso-compasso');
    const parse = vi.spyOn(JSON, 'parse');
    for (let i = 0; i < 5; i++) {
      expect(getScore('pulso-compasso')!.last).toBe(80);
      expect(getScore('pauta-i')!.last).toBe(60);
      expect(getAttempts('pulso-compasso').bass.seen).toBe(1);
    }
    expect(parse).not.toHaveBeenCalled();
    parse.mockRestore();
    // Another tab writes the same storage without this module knowing.
    localStorage.setItem('musicgame.scores', JSON.stringify({ 'pulso-compasso': { gameId: 'pulso-compasso', best: 100, last: 100, plays: 2, history: [] } }));
    expect(getScore('pulso-compasso')!.last).toBe(100);
    expect(getScore('pauta-i')).toBeUndefined();
    localStorage.removeItem('musicgame.scores');
    expect(getScore('pulso-compasso')).toBeUndefined();
  });

  it('knows what is not saved until that value is saved', () => {
    expect(saveFailed()).toBe(false);
    const full = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(key => {
      if (key === 'big') throw new DOMException('full', 'QuotaExceededError');
    });
    expect(writeStored('big', 1)).toBe(false);
    // A smaller value that still fits does not make up for the one that was lost.
    expect(writeStored('small', 1)).toBe(true);
    expect(saveFailed()).toBe(true);
    full.mockRestore();
    expect(writeStored('big', 1)).toBe(true);
    expect(saveFailed()).toBe(false);
  });

  it('never changes what it read when a write fails', () => {
    recordScore('pulso-compasso', 80, 'none');
    recordAttempt('pulso-compasso', 'bass', 'correct', 900);
    const before = JSON.stringify([readStored('musicgame.scores'), readStored('musicgame.attempts')]);
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new DOMException('Full', 'QuotaExceededError'); });
    recordScore('pulso-compasso', 10, 'none');
    recordAttempt('pulso-compasso', 'bass', 'wrong', 900);
    recordAttempt('pauta-i', 'g/4', 'wrong', 900);
    resetScore('pulso-compasso');
    resetAttempts('pulso-compasso');
    vi.restoreAllMocks();
    expect(JSON.stringify([readStored('musicgame.scores'), readStored('musicgame.attempts')])).toBe(before);
    expect(getScore('pulso-compasso')).toMatchObject({ last: 80, plays: 1 });
    expect(getAttempts('pulso-compasso').bass).toMatchObject({ seen: 1, last: 'correct' });
  });
});

describe('scores from a damaged or crafted file', () => {
  const play = { percent: 70, date: '2026-12-01T10:00:00.000Z', difficulty: 'none' as const };
  const record = { best: 90, last: 70, plays: 1, history: [play] };

  it('leaves out numbers that are not a percentage or a count of plays', () => {
    const bad = [{ best: 101 }, { last: -1 }, { best: Number.NaN }, { plays: 1.5 }, { plays: -2 }, { plays: 1e300 }];
    for (const over of bad) expect(parseScores({ 'pulso-compasso': { ...record, ...over } }), JSON.stringify(over)).toEqual({});
    const history = [play, { ...play, percent: 700 }, { ...play, percent: '70' }];
    expect(parseScores({ 'pulso-compasso': { ...record, history } })['pulso-compasso']!.history).toEqual([play]);
  });

  it('treats names JavaScript objects already have as plain topics', () => {
    const text = `{"constructor":${JSON.stringify(record)},"__proto__":${JSON.stringify(record)},"pulso-compasso":${JSON.stringify(record)}}`;
    const { merged, topics } = mergeScores(allScores(), parseScores(JSON.parse(text)));
    expect(Object.keys(merged).sort()).toEqual(['__proto__', 'constructor', 'pulso-compasso']);
    expect(topics).toBe(3);
    expect(Object.getPrototypeOf(merged)).toBe(Object.prototype);
  });
});
