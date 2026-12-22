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

const KEY = 'musicgame.practiceSession';
/** One left running stops by itself at three hours. */
export const LONGEST = 3 * 60 * 60 * 1000;
export const NEW_SESSION: Session = { before: 0, since: null, note: '' };

export function loadSession(): Session {
  const saved = readStored(KEY) as Partial<Record<keyof Session, unknown>> | null | undefined;
  if (!saved || typeof saved !== 'object') return NEW_SESSION;
  const { before, since, note } = saved;
  const time = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value) && value >= 0;
  return { before: time(before) ? before : 0, since: time(since) ? since : null, note: typeof note === 'string' ? note.slice(0, MAX_NOTE) : '' };
}

export function saveSession(session: Session): void {
  if (session.before === 0 && session.since === null && !session.note) removeStored(KEY);
  else writeStored(KEY, session);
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
