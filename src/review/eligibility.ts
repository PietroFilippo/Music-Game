import { allAttempts, hasOwn } from '../store/attempts';
import type { GameId } from '../types';
import { REVIEW_TOPICS } from './registry';

const asked = new Map<string, ReadonlySet<string>>();

/**
 * Whether this build asks a question: review counts, due dates and Stats leave
 * out stored answers to questions it does not (see src/store/attempts.ts).
 * A topic's question IDs are built on first use and kept for the page. Topics
 * the registry does not know are never asked.
 *
 * Relies on every topic building the same complete set of question IDs each
 * time, in every language and notation, which registry.test.ts checks.
 */
export function isAsked(gameId: GameId, itemId: string): boolean {
  if (!hasOwn(REVIEW_TOPICS, gameId)) return false;
  let ids = asked.get(gameId);
  if (!ids) {
    ids = new Set((REVIEW_TOPICS[gameId]!.pool('en', 'letter') as { id: string }[]).map(q => q.id));
    asked.set(gameId, ids);
  }
  return ids.has(itemId);
}

/** Builds the question IDs of every topic with stored answers now, so Home's first count does not wait on them. */
export function prepareAskedTest(): void {
  for (const gameId of Object.keys(allAttempts())) isAsked(gameId as GameId, '');
}
