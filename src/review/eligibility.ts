import { allAttempts, hasOwn, setHiddenIds, setOwn } from '../store/attempts';
import type { GameId } from '../types';
import { REVIEW_TOPICS } from './registry';

/**
 * Works out which stored answers are to questions this build no longer asks,
 * such as the voicings Module 4 dropped on 2026-12-07, and saves their IDs so
 * review counts, due dates and Stats leave them out. It only reads answer
 * history; the answers stay stored, exported, and count again if their
 * question returns.
 *
 * Relies on every topic building the same complete set of question IDs each
 * time, in every language and notation, which registry.test.ts checks. Topics
 * the registry does not know are skipped: nothing reviews them.
 */
export function checkHistory(topics = REVIEW_TOPICS): Record<string, string[]> {
  const stored = allAttempts();
  const hidden: Record<string, string[]> = {};
  for (const gameId of Object.keys(stored)) {
    const topic = hasOwn(topics, gameId) ? topics[gameId as GameId] : undefined;
    if (!topic) continue;
    const live = new Set((topic.pool('en', 'letter') as { id: string }[]).map(q => q.id));
    const gone = Object.keys(stored[gameId as GameId]!).filter(id => !live.has(id));
    if (gone.length > 0) setOwn(hidden, gameId, gone);
  }
  setHiddenIds(hidden);
  return hidden;
}
