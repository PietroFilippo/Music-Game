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

/** Own keys only: a stored ID such as "constructor" must not find Object.prototype's. */
export const hasOwn = (object: object, key: string) => Object.prototype.hasOwnProperty.call(object, key);

/** Sets a key as plain data: assigning "__proto__" would replace the object's prototype instead. */
export function setOwn<T>(object: Record<string, T>, key: string, value: T): void {
  Object.defineProperty(object, key, { value, enumerable: true, writable: true, configurable: true });
}

/** The well-formed answer records in saved or imported data, by game and question. */
export function parseAttempts(saved: unknown): AllItems {
  if (!isObject(saved)) return {};
  const out: Record<string, Record<string, ItemRecord>> = {};
  for (const [gameId, items] of Object.entries(saved)) {
    if (!isObject(items)) continue;
    const valid: Record<string, ItemRecord> = {};
    for (const [id, raw] of Object.entries(items)) {
      const item = readItem(raw);
      if (item) setOwn(valid, id, item);
    }
    if (Object.keys(valid).length) setOwn(out, gameId, valid);
  }
  return out as AllItems;
}

/** Every saved answer record, for exporting progress. */
export const allAttempts = (): AllItems => parseAttempts(readStored(KEY));

export function saveAllAttempts(all: AllItems): boolean {
  return writeStored(KEY, all);
}

/** A record's last answer in epoch ms; an unreadable date counts as older than any real one. */
const answeredAt = (r: ItemRecord) => {
  const ms = Date.parse(r.lastSeen);
  return Number.isNaN(ms) ? -Infinity : ms;
};

/**
 * Which of two records of one question to keep when an import meets stored
 * history: the later answer, and on a tie the one with more answers, then more
 * correct ones. The choice depends only on the records.
 */
export function newerRecord(a: ItemRecord, b: ItemRecord): ItemRecord {
  const order = (r: ItemRecord) => [answeredAt(r), r.seen, r.correct, r.streak, r.box, r.avgMs, r.last] as const;
  const x = order(a);
  const y = order(b);
  for (let i = 0; i < x.length; i++) {
    if (x[i] !== y[i]) return x[i] > y[i] ? a : b;
  }
  return a;
}

// Answer history is one store that only answers, imports and Reset change.
// Stored answers to questions this build no longer asks (such as the voicings
// Module 4 dropped on 2026-12-07) stay in it: they are exported, and count
// again if their question returns. Review counts, due dates and Stats leave
// them out, using a list of their IDs that src/review/eligibility.ts works out
// once per build and again after an import or a change from another tab. Until
// the list is known, Home holds back review counts.
const HIDDEN_KEY = 'musicgame.attempts.hidden';
export const HISTORY_KEYS = [KEY, HIDDEN_KEY] as const;
type HiddenIds = Partial<Record<GameId, ReadonlySet<string>>>;
// The list for this page when storage refused to keep it.
let unsaved: HiddenIds | null = null;

const toSets = (ids: Record<string, unknown>): HiddenIds => Object.fromEntries(Object.entries(ids)
  .filter(([, list]) => Array.isArray(list))
  .map(([gameId, list]) => [gameId, new Set((list as unknown[]).filter((id): id is string => typeof id === 'string'))]));

/** IDs of stored answers to questions this build no longer asks; null until worked out for this build. */
export function hiddenIds(): HiddenIds | null {
  const saved = readStored(HIDDEN_KEY);
  if (isObject(saved) && saved.build === __BUILD_ID__ && isObject(saved.ids)) return toSets(saved.ids);
  return unsaved;
}

/** Whether review counts can be shown: the hidden IDs are known for this build. */
export const historyChecked = () => hiddenIds() !== null;

/** Saves the hidden IDs for this build; if storage refuses, they still hold for this page. */
export function setHiddenIds(ids: Record<string, string[]>): void {
  unsaved = writeStored(HIDDEN_KEY, { build: __BUILD_ID__, ids }) ? null : toSets(ids);
}

/** After an import: the stored answers may include IDs this build does not ask, so the list must be worked out again. */
export function forgetHiddenIds(): void {
  unsaved = null;
  removeStored(HIDDEN_KEY);
}

/** Drops this page's unsaved list, as when another tab changed the history. */
export function dropUnsavedHiddenIds(): void {
  unsaved = null;
}


/**
 * Adds imported answer history to this. For a question answered in both
 * places, the more recent record wins: adding counts together would count the
 * same answers twice when a file is imported again.
 */
export function mergeAttempts(current: AllItems, incoming: AllItems): { merged: AllItems; changed: number } {
  const merged = { ...current } as Record<string, Record<string, ItemRecord>>;
  let changed = 0;
  for (const [gameId, items] of Object.entries(incoming) as [GameId, Record<string, ItemRecord>][]) {
    const mine = { ...(hasOwn(current, gameId) ? current[gameId] : {}) } as Record<string, ItemRecord>;
    for (const [id, item] of Object.entries(items)) {
      if (hasOwn(mine, id) && newerRecord(mine[id], item) === mine[id]) continue;
      setOwn(mine, id, item);
      changed += 1;
    }
    setOwn(merged, gameId, mine);
  }
  return { merged: merged as AllItems, changed };
}

export function recordAttempt(gameId: GameId, itemId: string, result: AttemptResult, ms: number, now = Date.now()): ItemRecord {
  const all = readAll();
  const items = hasOwn(all, gameId) && isObject(all[gameId]) ? all[gameId]! : {};
  const prev = (hasOwn(items, itemId) ? readItem(items[itemId]) : null) ?? undefined;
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
  const updated = { ...items };
  setOwn(updated, itemId, next);
  setOwn(all as Record<string, unknown>, gameId, updated);
  writeStored(KEY, all);
  return next;
}

export function getAttempts(gameId: GameId): Record<string, ItemRecord> {
  const all = readAll();
  const items = hasOwn(all, gameId) ? all[gameId] : undefined;
  if (!isObject(items)) return {};
  const out: Record<string, ItemRecord> = {};
  for (const [id, raw] of Object.entries(items)) {
    const item = readItem(raw);
    if (item) setOwn(out, id, item);
  }
  return out;
}

const visible = (gameId: GameId, hidden: HiddenIds | null) => {
  const gone = hidden?.[gameId];
  return Object.entries(getAttempts(gameId)).filter(([id]) => !gone?.has(id));
};

/** Whether any of these games has answer history, hidden answers included (Stats offers Reset for them). */
export function hasAttempts(gameIds: readonly GameId[]): boolean {
  return gameIds.some(id => Object.keys(getAttempts(id)).length > 0);
}

/** Whether any answer history is stored at all, under any topic, even one the course no longer has. */
export const hasAnyHistory = () => Object.keys(allAttempts()).length > 0;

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
  const hidden = hiddenIds();
  const candidates = gameIds.flatMap(gameId => visible(gameId, hidden).map(([itemId, record]) => ({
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
  const hidden = hiddenIds();
  const times = gameIds.flatMap(gameId => visible(gameId, hidden).map(([, record]) => dueAt(record)));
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
    return;
  }
  const all = readAll();
  delete all[gameId];
  writeStored(KEY, all);
}
