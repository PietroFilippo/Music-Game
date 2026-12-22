import { allPractice, keepSession, noteSession, practiceRecord, type PracticeSession } from '../store/practice';
import { readStored, removeStored, writeStored } from '../store/storage';
import { isPracticeId, type PracticeId } from './ids';
import { BLOCK_KINDS, LENGTHS, type Block, type SessionLength } from './plan';

// The timed session under way. It is saved as it goes, so leaving the screen
// or reloading the page pauses it instead of losing it.

export interface Timed {
  length: SessionLength;
  blocks: Block[];
  /** The block being practiced. */
  index: number;
  /** Milliseconds practiced in each block. */
  spent: number[];
  /** When it began, as an ISO date, by which it is known; and when it was last practiced. */
  from: string;
  last: string;
  /** Which run of it writes here: whoever begins or goes on with it takes it, and any other one, in another tab, stops. */
  owner: string;
}

/** The storage key, so another tab's changes can be noticed. */
export const TIMED_KEY = 'musicgame.practiceTimed';
/** A block, or a session, shorter than this was only passed through: it leaves nothing behind. */
export const SHORTEST = 30_000;

export const startTimed = (length: SessionLength, blocks: Block[], now = new Date()): Timed =>
  ({ length, blocks, index: 0, spent: blocks.map(() => 0), from: now.toISOString(), last: now.toISOString(), owner: '' });

const isDate = (value: unknown): value is string => typeof value === 'string' && !Number.isNaN(Date.parse(value));
const isTime = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value) && value >= 0;
function parseBlock(value: unknown): Block[] {
  const { kind, minutes, id } = (value && typeof value === 'object' ? value : {}) as Partial<Record<keyof Block, unknown>>;
  const known = BLOCK_KINDS.find(k => k === kind);
  if (!known || !isTime(minutes) || minutes === 0) return [];
  if (known === 'music') return [{ kind: known, minutes }];
  return typeof id === 'string' && isPracticeId(id) ? [{ kind: known, minutes, id }] : [];
}

// The session as it is, when it could not be saved: kept for as long as the app is open.
let unsaved: Timed | null = null;
// It gives way to what another tab writes, before any screen here reads that.
window.addEventListener('storage', event => { if (event.key === null || event.key === TIMED_KEY) unsaved = null; });

export function loadTimed(): Timed | null {
  if (unsaved) return unsaved;
  const saved = readStored(TIMED_KEY) as Partial<Record<keyof Timed, unknown>> | null | undefined;
  if (!saved || typeof saved !== 'object' || !Array.isArray(saved.blocks)) return null;
  const blocks = saved.blocks.flatMap(parseBlock);
  const { index, spent, from, last, owner } = saved;
  const length = LENGTHS.find(n => n === saved.length);
  // A block this version does not know would shift the ones after it.
  if (!length || blocks.length !== saved.blocks.length || !blocks.length) return null;
  if (!isTime(index) || !Number.isInteger(index) || index >= blocks.length ) return null;
  if (!Array.isArray(spent) || spent.length !== blocks.length || !spent.every(isTime)) return null;
  if (!isDate(from) || !isDate(last)) return null;
  return {
    length, blocks, index, spent, from: new Date(from).toISOString(), last: new Date(Math.max(Date.parse(from), Date.parse(last))).toISOString(), owner: typeof owner === 'string' ? owner : '',
  };
}

/** False when it could not be saved. */
export function saveTimed(timed: Timed): boolean {
  const saved = writeStored(TIMED_KEY, timed);
  unsaved = saved ? null : timed;
  return saved;
}

/** Forgets a session, unless another one is under way by now. */
export function clearTimed(from: string): void {
  if (loadTimed()?.from !== from) return;
  unsaved = null;
  removeStored(TIMED_KEY);
}
/** Has whichever tab is running a session stop, for another clock that begins to count: one of them at a time. */
export function pauseTimed(): void {
  const timed = loadTimed();
  if (timed?.owner) saveTimed({ ...timed, owner: '' });
}

export const total = ({ spent }: Timed): number => spent.reduce((sum, ms) => sum + ms, 0);
/** Milliseconds left in the block under way. */
export const leftInBlock = ({ blocks, index, spent }: Timed): number => Math.max(0, blocks[index].minutes * 60_000 - spent[index]);
export const minutesLeft = (timed: Timed): number =>
  Math.max(1, Math.ceil((leftInBlock(timed) + timed.blocks.slice(timed.index + 1).reduce((sum, b) => sum + b.minutes * 60_000, 0)) / 60_000));

/** What to keep of a session, or null when it was too short. It is dated when it was last practiced, however late it is ended. */
export function entryOf(timed: Timed): PracticeSession | null {
  if (total(timed) < SHORTEST) return null;
  const tried = (id: PracticeId) => !!practiceRecord(id)?.runs.some(run => run.within === timed.from);
  return {
    at: timed.last, from: timed.from, seconds: Math.round(total(timed) / 1000), minutes: timed.length,
    exercises: timed.blocks.flatMap(({ id }, i) => (id && (timed.spent[i] >= SHORTEST || tried(id)) ? [id] : [])), note: '',
  };
}
/**
 * Keeps an ended session, and forgets it as one under way. It stays under way
 * when it could not be kept: false then, to try again. By that time another
 * tab may have gone further with it: what that one has is left alone, and
 * "elsewhere" says that the session is no longer this tab's to write.
 */
export function keepEnded(entry: PracticeSession): 'here' | 'elsewhere' | false {
  const under = loadTimed();
  if (under?.from === entry.from && under.last > entry.at) return 'elsewhere';
  const there = allPractice().sessions.find(session => session.from === entry.from);
  const further = !!there && there.at >= entry.at;
  const kept = !further ? keepSession(entry) : !entry.note || !!there.note || noteSession(entry.from, entry.note);
  if (!kept) return false;
  clearTimed(entry.from);
  return further ? 'elsewhere' : 'here';
}
/** Ends a session without its closing screen. */
export function closeTimed(timed: Timed): boolean {
  const entry = entryOf(timed);
  if (entry) return keepEnded(entry) !== false;
  clearTimed(timed.from);
  return true;
}
