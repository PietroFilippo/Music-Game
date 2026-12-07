import type { GameId } from '../types';
import { readStored, removeStored, writeStored } from './storage';

// Per-question answer history, the basis for reviewing weak spots.
// Question IDs are stable, so an item's history survives across plays.
const KEY = 'musicgame.attempts';

export type AttemptResult = 'correct' | 'wrong' | 'timeout';
const RESULTS: readonly AttemptResult[] = ['correct', 'wrong', 'timeout'];

/** Leitner box: 1 holds new misses, 5 holds well-known items. */
export type Box = 1 | 2 | 3 | 4 | 5;

// Days until an item is due again, by box, counted in calendar days from its
// last answer: box 1 is due at once, box 2 the next day, then 3, 7 and 14 days.
// A correct answer moves an item up one box; a miss or timeout sends it back to
// box 1. Calendar days rather than 24-hour periods, so an item answered in the
// evening is due the next morning.
export const BOX_INTERVAL_DAYS: Readonly<Record<Box, number>> = { 1: 0, 2: 1, 3: 3, 4: 7, 5: 14 };

export interface ItemRecord {
  seen: number;
  correct: number;
  /** Consecutive correct answers; any miss resets it. */
  streak: number;
  last: AttemptResult;
  lastSeen: string;
  /** Average time to answer, in milliseconds. */
  avgMs: number;
  /** Saved since scheduling began; older records get one from their streak when read. */
  box: Box;
}

type Attempts = Partial<Record<GameId, Record<string, unknown>>>;

const isObject = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === 'object' && !Array.isArray(value);
const isCount = (value: unknown): value is number => Number.isInteger(value) && (value as number) >= 0;
const isBox = (value: unknown): value is Box => Number.isInteger(value) && (value as number) >= 1 && (value as number) <= 5;

/** Records saved before scheduling have no box: each correct answer since the last miss is one step up from box 1. */
export const boxFromStreak = (streak: number): Box => Math.min(5, 1 + streak) as Box;

export function nextBox(previous: Box | undefined, result: AttemptResult): Box {
  return result === 'correct' ? Math.min(5, (previous ?? 1) + 1) as Box : 1;
}

// Saved data may be hand-edited, truncated or from an older version. A record
// without a box predates scheduling and is fine; any other missing or invalid
// field makes it unusable, so it is skipped rather than used for arithmetic,
// and the next answer to that question starts a fresh record.
function readItem(raw: unknown): ItemRecord | null {
  if (!isObject(raw)) return null;
  const { seen, correct, streak, last, lastSeen, avgMs, box } = raw;
  if (!isCount(seen) || !isCount(correct) || !isCount(streak) || seen === 0 || correct > seen || streak > correct) return null;
  if (typeof avgMs !== 'number' || !Number.isFinite(avgMs) || avgMs < 0) return null;
  if (!RESULTS.includes(last as AttemptResult) || typeof lastSeen !== 'string') return null;
  if (box !== undefined && !isBox(box)) return null;
  return { seen, correct, streak, last: last as AttemptResult, lastSeen, avgMs, box: box ?? boxFromStreak(streak) };
}

function readAll(): Attempts {
  const saved = readStored(KEY);
  return isObject(saved) ? saved as Attempts : {};
}

type AllItems = Partial<Record<GameId, Record<string, ItemRecord>>>;

/** The well-formed answer records in saved or imported data, by game and question. */
export function parseAttempts(saved: unknown): AllItems {
  if (!isObject(saved)) return {};
  const out: AllItems = {};
  for (const [gameId, items] of Object.entries(saved)) {
    if (!isObject(items)) continue;
    const valid: Record<string, ItemRecord> = {};
    for (const [id, raw] of Object.entries(items)) {
      const item = readItem(raw);
      if (item) valid[id] = item;
    }
    if (Object.keys(valid).length) out[gameId as GameId] = valid;
  }
  return out;
}

/** Every saved answer record, for exporting progress. */
export const allAttempts = (): AllItems => parseAttempts(readStored(KEY));

export function saveAllAttempts(all: AllItems): boolean {
  return writeStored(KEY, all);
}

/** Own keys only: a stored ID such as "constructor" must not find Object.prototype's. */
export const hasOwn = (object: object, key: string) => Object.prototype.hasOwnProperty.call(object, key);

/**
 * Which of two records of one question to keep: the later answer, and on a
 * tie the one with more answers, then more correct ones. The choice depends
 * only on the records, never on where each copy was stored.
 */
export function newerRecord(a: ItemRecord, b: ItemRecord): ItemRecord {
  const order = (r: ItemRecord) => [r.lastSeen, r.seen, r.correct, r.streak, r.box, r.avgMs, r.last] as const;
  const x = order(a);
  const y = order(b);
  for (let i = 0; i < x.length; i++) {
    if (x[i] !== y[i]) return x[i] > y[i] ? a : b;
  }
  return a;
}

// Records of questions the course no longer asks, set aside by
// reconcileAttempts (src/review/reconcile.ts) rather than deleted: exports stay
// complete, and a question that comes back finds its history. Review counts,
// due dates and Stats read only the active records above.
const RETIRED_KEY = 'musicgame.attempts.retired';

export const retiredAttempts = (): AllItems => parseAttempts(readStored(RETIRED_KEY));

export function saveRetiredAttempts(all: AllItems): boolean {
  if (Object.keys(all).length > 0) return writeStored(RETIRED_KEY, all);
  removeStored(RETIRED_KEY);
  return true;
}

// Whether the records have been sorted into active and retired since the
// last change that could unsettle them: a new build may ask different
// questions, and an import may bring retired ones back. Until App has
// reconciled them, Home holds back review counts. The build is remembered, so
// an ordinary start skips the check.
const CHECKED_KEY = 'musicgame.attempts.checkedBuild';
let unchecked = false;

export const historyUnchecked = () => unchecked;
export const needsHistoryCheck = () => unchecked || readStored(CHECKED_KEY) !== __BUILD_ID__;
export function markHistoryUnchecked(): void {
  unchecked = true;
}
export function markHistoryChecked(): void {
  unchecked = false;
  writeStored(CHECKED_KEY, __BUILD_ID__);
}

/**
 * Adds imported answer history to this. For a question answered in both
 * places, the more recent record wins: adding counts together would count the
 * same answers twice when a file is imported again.
 */
export function mergeAttempts(current: AllItems, incoming: AllItems): { merged: AllItems; changed: number } {
  const merged: AllItems = { ...current };
  let changed = 0;
  for (const [gameId, items] of Object.entries(incoming) as [GameId, Record<string, ItemRecord>][]) {
    const mine = { ...(hasOwn(current, gameId) ? current[gameId] : {}) };
    for (const [id, item] of Object.entries(items)) {
      if (hasOwn(mine, id) && newerRecord(mine[id], item) === mine[id]) continue;
      mine[id] = item;
      changed += 1;
    }
    merged[gameId] = mine;
  }
  return { merged, changed };
}

export function recordAttempt(gameId: GameId, itemId: string, result: AttemptResult, ms: number, now = Date.now()): ItemRecord {
  const all = readAll();
  const items = hasOwn(all, gameId) && isObject(all[gameId]) ? all[gameId]! : {};
  // A question can return while its record is still set aside; carry on from the newer record.
  const active = hasOwn(items, itemId) ? readItem(items[itemId]) : null;
  const retired = retiredAttempts()[gameId];
  const setAside = retired && hasOwn(retired, itemId) ? retired[itemId] : null;
  const prev = (active && setAside ? newerRecord(active, setAside) : active ?? setAside) ?? undefined;
  const seen = (prev?.seen ?? 0) + 1;
  const next: ItemRecord = {
    seen,
    correct: (prev?.correct ?? 0) + (result === 'correct' ? 1 : 0),
    streak: result === 'correct' ? (prev?.streak ?? 0) + 1 : 0,
    last: result,
    lastSeen: new Date(now).toISOString(),
    avgMs: Math.round(((prev?.avgMs ?? 0) * (seen - 1) + Math.max(0, ms)) / seen),
    box: nextBox(prev?.box, result),
  };
  // Only this item is rewritten; other records keep their saved form.
  all[gameId] = { ...items, [itemId]: next };
  writeStored(KEY, all);
  return next;
}

export function getAttempts(gameId: GameId): Record<string, ItemRecord> {
  const items = readAll()[gameId];
  if (!isObject(items)) return {};
  const out: Record<string, ItemRecord> = {};
  for (const [id, raw] of Object.entries(items)) {
    const item = readItem(raw);
    if (item) out[id] = item;
  }
  return out;
}

/** Whether any of these games has answer history, set-aside records included (Stats offers Reset for them). */
export function hasAttempts(gameIds: readonly GameId[]): boolean {
  const retired = retiredAttempts();
  return gameIds.some(id => Object.keys(getAttempts(id)).length > 0 || Object.keys(retired[id] ?? {}).length > 0);
}

/** When an item is next due, in epoch milliseconds; an unreadable date makes it due now. */
export function dueAt(item: ItemRecord): number {
  const seen = new Date(item.lastSeen);
  if (Number.isNaN(seen.getTime())) return 0;
  return new Date(seen.getFullYear(), seen.getMonth(), seen.getDate() + BOX_INTERVAL_DAYS[item.box]).getTime();
}

export interface ReviewCandidate {
  gameId: GameId;
  itemId: string;
  record: ItemRecord;
  due: boolean;
  accuracy: number;
}

const seenAt = (item: ItemRecord) => Date.parse(item.lastSeen) || 0;

/**
 * Every answered item of these games, weakest first: due items, then the lowest
 * box, then the lowest accuracy, then the longest since last seen.
 */
export function weakItems(gameIds: readonly GameId[], now = Date.now()): ReviewCandidate[] {
  const candidates = gameIds.flatMap(gameId => Object.entries(getAttempts(gameId)).map(([itemId, record]) => ({
    gameId, itemId, record, due: dueAt(record) <= now, accuracy: record.correct / record.seen,
  })));
  return candidates.sort((a, b) => Number(b.due) - Number(a.due) || a.record.box - b.record.box
    || a.accuracy - b.accuracy || seenAt(a.record) - seenAt(b.record));
}

/** Items due for review now, in the same order as `weakItems`. */
export function dueItems(gameIds: readonly GameId[], now = Date.now()): ReviewCandidate[] {
  return weakItems(gameIds, now).filter(c => c.due);
}

/** When the next of these games' answered items comes due, in epoch milliseconds; null without history. */
export function nextDueAt(gameIds: readonly GameId[]): number | null {
  const times = gameIds.flatMap(gameId => Object.values(getAttempts(gameId)).map(dueAt));
  return times.length ? Math.min(...times) : null;
}

/** Calendar days from `now` until `at`: 0 for today, 1 for tomorrow, negative for past days. */
export function calendarDaysUntil(at: number, now = Date.now()): number {
  const day = (ms: number) => { const d = new Date(ms); return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime(); };
  return Math.round((day(at) - day(now)) / 86_400_000);
}

export function resetAttempts(gameId?: GameId): void {
  if (!gameId) {
    removeStored(KEY);
    removeStored(RETIRED_KEY);
    return;
  }
  const all = readAll();
  delete all[gameId];
  writeStored(KEY, all);
  const retired = retiredAttempts();
  delete retired[gameId];
  saveRetiredAttempts(retired);
}

/** Active and retired records together: what an export holds and what an import is compared with. */
export const everyAttempt = (): AllItems => mergeAttempts(allAttempts(), retiredAttempts()).merged;
