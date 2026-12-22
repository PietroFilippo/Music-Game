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
// A correct answer moves an item up one box if it was due; a miss or timeout
// sends it back to box 1. Quizzes also ask questions that are not due, and small
// pools repeat within one deck: a correct answer then restarts the interval but
// keeps the box, or a single play could push an item to box 5 with no spacing.
// Calendar days rather than 24-hour periods, so an item answered in the evening
// is due the next morning.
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

/** The box after an answer. `due`: whether the item was due when answered; a first answer always counts as due. */
export function nextBox(previous: Box | undefined, result: AttemptResult, due = true): Box {
  if (result !== 'correct') return 1;
  if (previous !== undefined && !due) return previous;
  return Math.min(5, (previous ?? 1) + 1) as Box;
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

// A copy of the saved history's outer object, so a change to it cannot reach the shared one (see readStored).
function readAll(): Attempts {
  const saved = readStored(KEY);
  return isObject(saved) ? { ...saved } as Attempts : {};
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

// A full ISO 8601 date and time with its offset, as toISOString writes it.
const ISO_INSTANT = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d{1,9})?)?(Z|[+-]\d{2}:\d{2})$/;

/**
 * A record's last answer as a UTC instant in ms, or null unless it is a full
 * ISO 8601 date and time of a real calendar day: the parser would roll
 * 30 February over to 2 March.
 */
const answeredAt = (r: ItemRecord): number | null => {
  if (!ISO_INSTANT.test(r.lastSeen)) return null;
  const ms = Date.parse(r.lastSeen);
  if (Number.isNaN(ms)) return null;
  const [year, month, day] = r.lastSeen.slice(0, 10).split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day ? ms : null;
};

/**
 * Whether an imported record of one question replaces the stored one: when
 * its last answer is later, as importing has always worked. At the same
 * instant the one with more answers wins, and a tie keeps the stored record.
 * A record with an unreadable date never replaces a readable one, and is
 * replaced by one. Two histories that diverged on two devices cannot be
 * combined into one record this way; docs/ROADMAP.md lists that gap.
 */
export function importReplaces(stored: ItemRecord, incoming: ItemRecord): boolean {
  const before = answeredAt(stored);
  const after = answeredAt(incoming);
  if (after === null) return false;
  if (before === null) return true;
  if (after !== before) return after > before;
  return incoming.seen > stored.seen;
}

// Answer history is one store that only answers, imports and Reset change.
// Answers to questions this build no longer asks (such as the voicings Module 4
// dropped on 2026-12-07) stay in it: they are exported, and count again if
// their question returns. Review counts, due dates and Stats leave them out,
// asking a test that comes from the question banks (src/review/eligibility.ts).
// The banks load outside the startup bundle, so App provides the test once they
// have loaded; until then Home and Stats hold back review counts. The test is
// about questions, not records, so it holds for answers written later, by an
// import or by another tab, and nothing about it is saved.
export const ATTEMPTS_KEY = KEY;
type AskedTest = (gameId: GameId, itemId: string) => boolean;
let asked: AskedTest | null = null;
let askedIsFallback = false;

/** Whether review counts can be shown: App has provided the test, or given up and shows them unfiltered. */
export const historyChecked = () => asked !== null;
/** Whether the real test is in place, rather than the unfiltered fallback. */
export const askedTestLoaded = () => asked !== null && !askedIsFallback;

/** Installs the test; `fallback` marks the unfiltered stand-in used when the banks cannot load. */
export function setAskedTest(test: AskedTest | null, { fallback = false } = {}): void {
  asked = test;
  askedIsFallback = test !== null && fallback;
}

/**
 * Adds imported answer history to this. For a question answered in both
 * places, one record is kept (see importReplaces): adding counts together
 * would count the same answers twice when a file is imported again.
 */
export function mergeAttempts(current: AllItems, incoming: AllItems): { merged: AllItems; changed: number } {
  const merged = { ...current } as Record<string, Record<string, ItemRecord>>;
  let changed = 0;
  for (const [gameId, items] of Object.entries(incoming) as [GameId, Record<string, ItemRecord>][]) {
    const mine = { ...(hasOwn(current, gameId) ? current[gameId] : {}) } as Record<string, ItemRecord>;
    for (const [id, item] of Object.entries(items)) {
      if (hasOwn(mine, id) && !importReplaces(mine[id], item)) continue;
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
    avgMs: Math.round((prev?.avgMs ?? 0) + (Math.max(0, ms) - (prev?.avgMs ?? 0)) / seen),
    box: nextBox(prev?.box, result, !prev || dueAt(prev) <= now),
  };
  // Only this item is rewritten; other records keep their saved form.
  const updated = { ...items };
  setOwn(updated, itemId, next);
  setOwn(all as Record<string, unknown>, gameId, updated);
  writeStored(KEY, all);
  return next;
}

// Checked records by the saved topic they came from: the same object as long as nothing was saved since.
const checkedItems = new WeakMap<object, Readonly<Record<string, ItemRecord>>>();

export function getAttempts(gameId: GameId): Readonly<Record<string, ItemRecord>> {
  const all = readStored(KEY);
  const items = isObject(all) && hasOwn(all, gameId) ? all[gameId] : undefined;
  if (!isObject(items)) return {};
  const known = checkedItems.get(items);
  if (known) return known;
  const out: Record<string, ItemRecord> = {};
  for (const [id, raw] of Object.entries(items)) {
    const item = readItem(raw);
    if (item) setOwn(out, id, item);
  }
  checkedItems.set(items, out);
  return out;
}

const visible = (gameId: GameId) => Object.entries(getAttempts(gameId)).filter(([id]) => !asked || asked(gameId, id));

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
  const candidates = gameIds.flatMap(gameId => visible(gameId).map(([itemId, record]) => ({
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
  const times = gameIds.flatMap(gameId => visible(gameId).map(([, record]) => dueAt(record)));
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
