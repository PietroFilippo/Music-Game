import { allAttempts, saveAllAttempts } from '../store/attempts';
import { PROGRESS_CHANGED } from '../store/transfer';
import type { GameId } from '../types';
import { REVIEW_TOPICS } from './registry';

/**
 * Forgets answer history for questions a topic no longer asks, such as the
 * voicings Module 4 dropped when it adopted the handout's layouts. Review
 * sessions already skip those IDs, but Home would keep counting them as due.
 *
 * Safe because a topic builds the same question IDs every time, in every
 * language and notation (registry.test.ts checks this). Topics the registry
 * does not know are left alone. Returns how many records were removed.
 */
export function pruneStaleAttempts(topics = REVIEW_TOPICS): number {
  const all = allAttempts();
  let removed = 0;
  for (const gameId of Object.keys(all) as GameId[]) {
    const topic = topics[gameId];
    const items = all[gameId];
    if (!topic || !items) continue;
    const current = new Set((topic.pool('en', 'letter') as { id: string }[]).map(q => q.id));
    for (const id of Object.keys(items)) {
      if (current.has(id)) continue;
      delete items[id];
      removed += 1;
    }
    if (Object.keys(items).length === 0) delete all[gameId];
  }
  if (removed > 0) {
    saveAllAttempts(all);
    // Screens read progress when they render; ask them to read it again.
    window.dispatchEvent(new Event(PROGRESS_CHANGED));
  }
  return removed;
}
