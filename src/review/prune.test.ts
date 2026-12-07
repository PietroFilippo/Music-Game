import { describe, expect, it, vi } from 'vitest';
import { createQuestionPool } from '../games/module-two/questions';
import { getAttempts, recordAttempt } from '../store/attempts';
import { PROGRESS_CHANGED } from '../store/transfer';
import { pruneStaleAttempts } from './prune';

describe('pruning stale answer history', () => {
  it('drops records of questions a topic no longer asks and keeps the rest', () => {
    const live = createQuestionPool('oitavas', 'en', 'letter')[0].id;
    recordAttempt('oitavas', live, 'wrong', 1200);
    recordAttempt('oitavas', 'removed-question', 'wrong', 900);
    recordAttempt('intervalos', 'also-removed', 'correct', 900);
    const changed = vi.fn();
    window.addEventListener(PROGRESS_CHANGED, changed);

    expect(pruneStaleAttempts()).toBe(2);
    expect(Object.keys(getAttempts('oitavas'))).toEqual([live]);
    expect(getAttempts('intervalos')).toEqual({});
    expect(changed).toHaveBeenCalledTimes(1);

    // Nothing left to remove: no write, no event.
    expect(pruneStaleAttempts()).toBe(0);
    expect(changed).toHaveBeenCalledTimes(1);
    window.removeEventListener(PROGRESS_CHANGED, changed);
  });

  it('leaves topics it cannot rebuild alone', () => {
    recordAttempt('oitavas', 'kept-because-unregistered', 'wrong', 900);
    expect(pruneStaleAttempts({})).toBe(0);
    expect(Object.keys(getAttempts('oitavas'))).toEqual(['kept-because-unregistered']);
  });
});
