import { keepSession, type PracticeSession } from '../store/practice';
import { readStored, removeStored, writeStored } from '../store/storage';
import { isPracticeId } from './ids';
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
  /** When it began, as an ISO date. */
  from: string;
}

const KEY = 'musicgame.practiceTimed';
/** A block, or a session, shorter than this was only passed through: it leaves nothing behind. */
export const SHORTEST = 30_000;

export const startTimed = (length: SessionLength, blocks: Block[], now = new Date()): Timed =>
  ({ length, blocks, index: 0, spent: blocks.map(() => 0), from: now.toISOString() });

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

export function loadTimed(): Timed | null {
  if (unsaved) return unsaved;
  const saved = readStored(KEY) as Partial<Record<keyof Timed, unknown>> | null | undefined;
  if (!saved || typeof saved !== 'object' || !Array.isArray(saved.blocks)) return null;
  const blocks = saved.blocks.flatMap(parseBlock);
  const { index, spent, from } = saved;
  const length = LENGTHS.find(n => n === saved.length);
  // A block this version does not know would shift the ones after it.
  if (!length || blocks.length !== saved.blocks.length || !blocks.length) return null;
  if (!isTime(index) || !Number.isInteger(index) || index >= blocks.length ) return null;
  if (!Array.isArray(spent) || spent.length !== blocks.length || !spent.every(isTime)) return null;
  if (typeof from !== 'string' || Number.isNaN(Date.parse(from))) return null;
  return { length, blocks, index, spent, from: new Date(from).toISOString() };
}

/** False when it could not be saved. */
export function saveTimed(timed: Timed): boolean {
  const saved = writeStored(KEY, timed);
  unsaved = saved ? null : timed;
  return saved;
}

export function clearTimed(): void {
  unsaved = null;
  removeStored(KEY);
}

export const total = ({ spent }: Timed): number => spent.reduce((sum, ms) => sum + ms, 0);
/** Milliseconds left in the block under way. */
export const leftInBlock = ({ blocks, index, spent }: Timed): number => Math.max(0, blocks[index].minutes * 60_000 - spent[index]);
export const minutesLeft = (timed: Timed): number =>
  Math.ceil((leftInBlock(timed) + timed.blocks.slice(timed.index + 1).reduce((sum, b) => sum + b.minutes * 60_000, 0)) / 60_000);

/** Ends a session: what to keep of it, or null when it was too short. */
export function endTimed(timed: Timed, now = new Date()): PracticeSession | null {
  clearTimed();
  if (total(timed) < SHORTEST) return null;
  return {
    at: now.toISOString(), from: timed.from, seconds: Math.round(total(timed) / 1000), minutes: timed.length,
    exercises: timed.blocks.flatMap(({ id }, i) => (id && timed.spent[i] >= SHORTEST ? [id] : [])), note: '',
  };
}
/** Ends a session without its closing screen. False when it could not be saved. */
export function closeTimed(timed: Timed): boolean {
  const entry = endTimed(timed);
  return !entry || keepSession(entry);
}
