import {
  allAttempts, hasOwn, newerRecord, retiredAttempts, saveAllAttempts, saveRetiredAttempts, type ItemRecord,
} from '../store/attempts';
import { PROGRESS_CHANGED } from '../store/transfer';
import type { GameId } from '../types';
import { REVIEW_TOPICS } from './registry';

/** The `detail` of the PROGRESS_CHANGED event this module dispatches. */
export const RECONCILED = 'reconciled';

type Items = Record<string, ItemRecord>;
type AllItems = Partial<Record<GameId, Items>>;

const put = (items: Items, id: string, record: ItemRecord) => {
  items[id] = hasOwn(items, id) ? newerRecord(items[id], record) : record;
};
const withGame = (all: AllItems, gameId: string, items: Items): AllItems => {
  const next = { ...all };
  if (Object.keys(items).length > 0) next[gameId as GameId] = items;
  else delete next[gameId as GameId];
  return next;
};

/**
 * Keeps the active answer records to questions the course still asks. Records
 * of questions a topic no longer builds (such as the voicings Module 4 dropped
 * on 2026-12-07) move to the set-aside records, so Home's review counts match
 * what a session can show; set-aside records whose question is back return.
 * Nothing is deleted, and exports hold both.
 *
 * Each record is written to its new place before it is removed from the old
 * one, so a write that fails (storage full) can leave a record in both places
 * for a while, never in neither. `saved` is false when that happened.
 *
 * Relies on every topic building the same complete set of question IDs each
 * time, in every language and notation, which registry.test.ts checks. Topics
 * the registry does not know are left as they are.
 */
export function reconcileAttempts(topics = REVIEW_TOPICS): { retired: number; restored: number; saved: boolean } {
  let active: AllItems = allAttempts();
  let retired: AllItems = retiredAttempts();
  const leaving: [GameId, Items][] = [];
  const returning: [GameId, Items][] = [];
  const gameIds = new Set([...Object.keys(active), ...Object.keys(retired)]);
  for (const gameId of gameIds) {
    const topic = hasOwn(topics, gameId) ? topics[gameId as GameId] : undefined;
    if (!topic) continue;
    const live = new Set((topic.pool('en', 'letter') as { id: string }[]).map(q => q.id));
    const out = Object.entries(hasOwn(active, gameId) ? active[gameId as GameId]! : {}).filter(([id]) => !live.has(id));
    const back = Object.entries(hasOwn(retired, gameId) ? retired[gameId as GameId]! : {}).filter(([id]) => live.has(id));
    if (out.length > 0) leaving.push([gameId as GameId, Object.fromEntries(out)]);
    if (back.length > 0) returning.push([gameId as GameId, Object.fromEntries(back)]);
  }
  const counts = {
    retired: leaving.reduce((n, [, items]) => n + Object.keys(items).length, 0),
    restored: returning.reduce((n, [, items]) => n + Object.keys(items).length, 0),
  };
  if (counts.retired === 0 && counts.restored === 0) return { ...counts, saved: true };

  // 1. Copy leaving records into the set-aside store.
  for (const [gameId, items] of leaving) {
    const into = { ...(retired[gameId] ?? {}) };
    for (const [id, record] of Object.entries(items)) put(into, id, record);
    retired = withGame(retired, gameId, into);
  }
  if (leaving.length > 0 && !saveRetiredAttempts(retired)) return { ...counts, saved: false };

  // 2. Rewrite the active store: without the leaving records, with the returning ones.
  for (const [gameId, items] of leaving) {
    const kept = { ...(active[gameId] ?? {}) };
    for (const id of Object.keys(items)) delete kept[id];
    active = withGame(active, gameId, kept);
  }
  for (const [gameId, items] of returning) {
    const into = { ...(active[gameId] ?? {}) };
    for (const [id, record] of Object.entries(items)) put(into, id, record);
    active = withGame(active, gameId, into);
  }
  const savedActive = saveAllAttempts(active);

  // 3. Only then drop the returning records from the set-aside store.
  let savedRetired = true;
  if (savedActive && returning.length > 0) {
    for (const [gameId, items] of returning) {
      const left = { ...(retired[gameId] ?? {}) };
      for (const id of Object.keys(items)) delete left[id];
      retired = withGame(retired, gameId, left);
    }
    savedRetired = saveRetiredAttempts(retired);
  }

  // Screens read progress when they render; ask them to read it again.
  window.dispatchEvent(new CustomEvent(PROGRESS_CHANGED, { detail: RECONCILED }));
  return { ...counts, saved: savedActive && savedRetired };
}
