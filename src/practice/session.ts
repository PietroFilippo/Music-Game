import { MAX_NOTE } from '../store/practice';
import { readStored, removeStored, writeStored } from '../store/storage';

/** The free-play session under way. It is saved as it goes, so its clock keeps running while another screen is open. */
export interface Session {
  /** Milliseconds counted before the clock was last started. */
  before: number;
  /** When it was last started; null while it is paused. */
  since: number | null;
  note: string;
}

/** The storage key, so another tab's changes can be noticed. */
export const SESSION_KEY = 'musicgame.practiceSession';
/** One left running stops by itself at three hours. */
export const LONGEST = 3 * 60 * 60 * 1000;
export const NEW_SESSION: Session = { before: 0, since: null, note: '' };

// The session as it is, when it could not be saved: kept for as long as the app is open.
let unsaved: Session | null = null;
// Whether saving failed last: as it went, or when it was finished.
let failed = false;
export const sessionFailed = (): boolean => failed;
export const finishFailed = (): void => { failed = true; };

export function loadSession(): Session {
  if (unsaved) return unsaved;
  const saved = readStored(SESSION_KEY) as Partial<Record<keyof Session, unknown>> | null | undefined;
  if (!saved || typeof saved !== 'object') return NEW_SESSION;
  const { before, since, note } = saved;
  const time = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value) && value >= 0;
  return { before: time(before) ? before : 0, since: time(since) ? since : null, note: typeof note === 'string' ? note.slice(0, MAX_NOTE) : '' };
}

/** False when it could not be saved. */
export function saveSession(session: Session): boolean {
  const empty = session.before === 0 && session.since === null && !session.note;
  if (empty) removeStored(SESSION_KEY);
  const saved = empty || writeStored(SESSION_KEY, session);
  unsaved = saved ? null : session;
  failed = !saved;
  return saved;
}

/** Whether the free-play clock is counting; left alone, it stops at its longest. */
export const isRunning = (session: Session, now = Date.now()): boolean => session.since !== null && elapsed(session, now) < LONGEST;
/** Stops the free-play clock, for a timed session that begins to count: one of them at a time. */
export function pauseFreePlay(): void {
  const session = loadSession();
  if (session.since !== null) saveSession({ ...session, before: elapsed(session), since: null });
}

export const elapsed = ({ before, since }: Session, now = Date.now()): number =>
  Math.min(LONGEST, before + (since === null ? 0 : Math.max(0, now - since)));

/** 75 seconds as "1:15", an hour and five minutes as "1:05:00". */
export function clock(ms: number): string {
  const total = Math.floor(ms / 1000);
  const [hours, minutes, seconds] = [Math.floor(total / 3600), Math.floor(total / 60) % 60, total % 60];
  const two = (n: number) => String(n).padStart(2, '0');
  return hours > 0 ? `${hours}:${two(minutes)}:${two(seconds)}` : `${minutes}:${two(seconds)}`;
}
