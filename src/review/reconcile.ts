import { allAttempts, retiredAttempts, saveAllAttempts, saveRetiredAttempts, type ItemRecord } from '../store/attempts';
import { PROGRESS_CHANGED } from '../store/transfer';
import type { GameId } from '../types';
import { REVIEW_TOPICS } from './registry';

/** The `detail` of the PROGRESS_CHANGED event this module dispatches, so App does not reconcile again in reply. */
export const RECONCILED = 'reconciled';

type Items = Record<string, ItemRecord>;
const own = (object: object, key: string) => Object.prototype.hasOwnProperty.call(object, key);

/**
 * Keeps the active answer records to questions the course still asks. Records
 * of questions a topic no longer builds (such as the voicings Module 4 dropped
 * on 2026-12-07) move to the retired records, so Home's review counts match
 * what a session can show; retired records whose question is back return.
 * Nothing is deleted, and exports hold both.
 *
 * Relies on every topic building the same complete set of question IDs each
 * time, in every language and notation, which registry.test.ts checks. Topics
 * the registry does not know are left as they are.
 */
export function reconcileAttempts(topics = REVIEW_TOPICS): { retired: number; restored: number } {
  const active = allAttempts();
  const retired = retiredAttempts();
  let retiredCount = 0;
  let restoredCount = 0;
  const gameIds = new Set([...Object.keys(active), ...Object.keys(retired)]);
  for (const gameId of gameIds) {
    const topic = own(topics, gameId) ? topics[gameId as GameId] : undefined;
    if (!topic) continue;
    const live = new Set((topic.pool('en', 'letter') as { id: string }[]).map(q => q.id));
    const kept: Items = {};
    const setAside: Items = { ...(retired[gameId as GameId] ?? {}) };
    for (const [id, record] of Object.entries(active[gameId as GameId] ?? {})) {
      if (live.has(id)) {
        kept[id] = record;
      } else {
        if (!setAside[id] || setAside[id].lastSeen < record.lastSeen) setAside[id] = record;
        retiredCount += 1;
      }
    }
    const back: Items = {};
    for (const [id, record] of Object.entries(setAside)) {
      if (!live.has(id)) continue;
      back[id] = record;
      delete setAside[id];
      restoredCount += 1;
    }
    // A question answered again after its record was set aside keeps the newer record.
    for (const [id, record] of Object.entries(back)) {
      if (!kept[id] || kept[id].lastSeen < record.lastSeen) kept[id] = record;
    }
    if (Object.keys(kept).length > 0) active[gameId as GameId] = kept;
    else delete active[gameId as GameId];
    if (Object.keys(setAside).length > 0) retired[gameId as GameId] = setAside;
    else delete retired[gameId as GameId];
  }
  if (retiredCount > 0 || restoredCount > 0) {
    saveAllAttempts(active);
    saveRetiredAttempts(retired);
    // Screens read progress when they render; ask them to read it again.
    window.dispatchEvent(new CustomEvent(PROGRESS_CHANGED, { detail: RECONCILED }));
  }
  return { retired: retiredCount, restored: restoredCount };
}
