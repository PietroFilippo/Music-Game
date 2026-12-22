import { isPracticeId, type PracticeId } from '../practice/ids';
import { clampTempo } from '../practice/progress';
import { PROGRESS_CHANGED, readStored, writeStored } from './storage';

// What was practiced: for each exercise, the tempo each of its parts goes on
// from, its best clean tempo and its last tries; the timed sessions and the
// free play, with their notes. It is the player who says whether a try was clean.

const KEY = 'musicgame.practice';
/** The storage key, so other tabs' changes can be noticed. */
export const PRACTICE_KEY = KEY;
/** Tries kept for each exercise, the newest ones… */
const MAX_RUNS = 200;
/** …and, for the time practiced lately, those of this many days, up to a limit. */
const LATELY = 31 * 24 * 60 * 60 * 1000;
const MAX_LATELY = 1000;
export const MAX_NOTE = 2000;

export interface PracticeRun {
  /** When it ended, as an ISO date. */
  at: string;
  part: string;
  tempo: number;
  /** What the player said; null when they did not. */
  clean: boolean | null;
  seconds: number;
  /** Chord changes in a counted exercise. */
  count?: number;
  /** The measure it stayed on, from 1, when it was not the whole part. */
  measure?: number;
  /** The clock it was played under, which counts its time: when its session began, or free play. */
  within?: string;
}
export interface PartRecord {
  /** Where to go on from. */
  tempo?: number;
  /** The fastest clean try of the whole part, or the most changes counted. */
  best?: number;
}
export interface ExerciseRecord { parts: Record<string, PartRecord>; runs: PracticeRun[] }
export interface FreePlay { at: string; seconds: number; note: string }
/** What a try is `within` while the free-play clock runs. */
export const FREE_PLAY = 'free';
/** A timed session, known by when it began. */
export interface PracticeSession {
  /** When it was last practiced, which can be days after it began. */
  at: string;
  from: string;
  /** Time practiced, without the pauses. */
  seconds: number;
  /** The length it was planned for. */
  minutes: number;
  /** What was practiced, in order. */
  exercises: PracticeId[];
  /** For the next time. */
  note: string;
}
export interface PracticeLog { exercises: Partial<Record<PracticeId, ExerciseRecord>>; freePlay: FreePlay[]; sessions: PracticeSession[] }

const isObject = (value: unknown): value is Record<string, unknown> => !!value && typeof value === 'object' && !Array.isArray(value);
const isAmount = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value) && value >= 0;
const isDate = (value: unknown): value is string => typeof value === 'string' && !Number.isNaN(Date.parse(value));
/** Entries in the order of their dates, one for each: most are known by their date. */
function inOrder<T extends { at: string }>(entries: T[], key: (entry: T) => string = entry => entry.at): T[] {
  const known = new Map(entries.map(entry => [key(entry), entry]));
  return [...known.values()].sort((a, b) => a.at.localeCompare(b.at));
}
const byStart = (session: PracticeSession) => session.from;
/** Without the tries that there is no need to keep. */
const trim = (runs: PracticeRun[], now = Date.now()): PracticeRun[] => {
  if (runs.length <= MAX_RUNS) return runs;
  const since = new Date(now - LATELY).toISOString();
  return runs.slice(-MAX_LATELY).filter((run, i, all) => i >= all.length - MAX_RUNS || run.at >= since);
};
/** Dates written in one way, so they compare as text. */
const dateOf = (at: string) => new Date(at).toISOString();

function parseRun(value: unknown): PracticeRun[] {
  if (!isObject(value) || !isDate(value.at) || typeof value.part !== 'string' || !isAmount(value.tempo) || !isAmount(value.seconds)) return [];
  const { measure, within } = value;
  // Without them it would pass for a try of the whole part, or count twice.
  if (measure !== undefined && !(Number.isInteger(measure) && (measure as number) > 0)) return [];
  if (within !== undefined && within !== FREE_PLAY && !isDate(within)) return [];
  return [{
    at: dateOf(value.at), part: value.part, tempo: Math.min(value.tempo, clampTempo(value.tempo)), seconds: value.seconds,
    clean: typeof value.clean === 'boolean' ? value.clean : null,
    ...(isAmount(value.count) && { count: value.count }),
    ...(measure !== undefined && { measure: measure as number }),
    ...(within !== undefined && { within: within === FREE_PLAY ? FREE_PLAY : dateOf(within as string) }),
  }];
}

function parseParts(value: unknown): Record<string, PartRecord> {
  if (!isObject(value)) return {};
  // No part is called "constructor": a name every object has would be found where nothing was saved.
  return Object.fromEntries(Object.entries(value).filter(([id, part]) => !(id in Object.prototype) && isObject(part)).map(([id, part]) => {
    const { tempo, best } = part as Record<string, unknown>;
    return [id, { ...(isAmount(tempo) && { tempo: clampTempo(tempo) }), ...(isAmount(best) && { best }) }];
  }));
}

/** The well-formed part of saved or imported data: it may be edited, damaged, or from another version. */
export function parsePractice(saved: unknown): PracticeLog {
  const log: PracticeLog = { exercises: {}, freePlay: [], sessions: [] };
  if (!isObject(saved)) return log;
  if (isObject(saved.exercises)) {
    for (const [id, record] of Object.entries(saved.exercises)) {
      if (!isPracticeId(id) || !isObject(record)) continue;
      log.exercises[id] = { parts: parseParts(record.parts), runs: Array.isArray(record.runs) ? inOrder(record.runs.flatMap(parseRun)) : [] };
    }
  }
  if (Array.isArray(saved.freePlay)) {
    log.freePlay = inOrder(saved.freePlay.flatMap((entry): FreePlay[] => (
      isObject(entry) && isDate(entry.at) && isAmount(entry.seconds) && typeof entry.note === 'string'
        ? [{ at: dateOf(entry.at), seconds: entry.seconds, note: entry.note.slice(0, MAX_NOTE) }] : [])));
  }
  if (Array.isArray(saved.sessions)) {
    log.sessions = inOrder(saved.sessions.flatMap((entry): PracticeSession[] => (
      isObject(entry) && isDate(entry.at) && isDate(entry.from) && dateOf(entry.from) <= dateOf(entry.at)
      && isAmount(entry.seconds) && isAmount(entry.minutes) && Array.isArray(entry.exercises)
        ? [{
          at: dateOf(entry.at), from: dateOf(entry.from), seconds: entry.seconds, minutes: entry.minutes,
          exercises: entry.exercises.filter((id): id is PracticeId => typeof id === 'string' && isPracticeId(id)),
          note: typeof entry.note === 'string' ? entry.note.slice(0, MAX_NOTE) : '',
        }] : [])), byStart);
  }
  return log;
}

const NOTHING: PracticeLog = { exercises: {}, freePlay: [], sessions: [] };
// The checked log by the saved value it came from: the same object as long as nothing was saved since.
const checked = new WeakMap<object, PracticeLog>();

/** Everything practiced. It is shared between calls: copy it before changing anything in it. */
export function allPractice(): PracticeLog {
  const saved = readStored(KEY);
  if (!isObject(saved)) return NOTHING;
  let log = checked.get(saved);
  if (!log) checked.set(saved, log = parsePractice(saved));
  return log;
}
export const saveAllPractice = (log: PracticeLog): boolean => writeStored(KEY, log);

/** Saves the log and has the open screens read it again: a try can end after the list behind it was drawn. */
function save(log: PracticeLog): boolean {
  const saved = saveAllPractice(log);
  if (saved) window.dispatchEvent(new Event(PROGRESS_CHANGED));
  return saved;
}

export const practiceRecord = (id: PracticeId): ExerciseRecord | undefined => allPractice().exercises[id];
/** When an exercise was last practiced, as an ISO date. */
export const lastPracticed = (id: PracticeId): string | undefined => practiceRecord(id)?.runs.at(-1)?.at;

function update(id: PracticeId, change: (record: ExerciseRecord) => ExerciseRecord): boolean {
  const log = allPractice();
  return save({ ...log, exercises: { ...log.exercises, [id]: change(log.exercises[id] ?? { parts: {}, runs: [] }) } });
}

/** Remembers the tempo a part was left at. */
export const saveTempo = (id: PracticeId, part: string, tempo: number): boolean =>
  update(id, record => ({ ...record, parts: { ...record.parts, [part]: { ...record.parts[part], tempo } } }));

const add = (runs: PracticeRun[], run: PracticeRun) => trim([...runs, run]);
/** Adds a try as it ends, before the player says how it went. */
export const recordRun = (id: PracticeId, run: PracticeRun): boolean =>
  update(id, record => ({ ...record, runs: add(record.runs, run) }));

/**
 * Adds the player's answer to a try, with what it leaves for the next one: the
 * tempo to go on from and, when it counts, a result. A try that could not be
 * saved when it ended is saved now, with its answer.
 */
export function settleRun(
  id: PracticeId, run: PracticeRun, answer: Partial<Pick<PracticeRun, 'clean' | 'count'>>, { tempo, result }: { tempo?: number; result?: number } = {},
): boolean {
  return update(id, record => {
    const settled = { ...run, ...answer };
    const part = record.parts[run.part] ?? {};
    return {
      parts: {
        ...record.parts,
        [run.part]: { ...part, ...(tempo !== undefined && { tempo }), ...(result !== undefined && { best: Math.max(result, part.best ?? 0) }) },
      },
      runs: record.runs.some(r => r.at === run.at) ? record.runs.map(r => (r.at === run.at ? settled : r)) : add(record.runs, settled),
    };
  });
}

export function addFreePlay(entry: FreePlay): boolean {
  const log = allPractice();
  return save({ ...log, freePlay: [...log.freePlay, { ...entry, note: entry.note.slice(0, MAX_NOTE) }] });
}
export function removeFreePlay(at: string): boolean {
  const log = allPractice();
  return save({ ...log, freePlay: log.freePlay.filter(entry => entry.at !== at) });
}
/** Adds a session, or replaces it when it was ended twice, in two tabs. */
export function keepSession(entry: PracticeSession): boolean {
  const log = allPractice();
  return save({ ...log, sessions: inOrder([...log.sessions, { ...entry, note: entry.note.slice(0, MAX_NOTE) }], byStart) });
}
/** Writes the note of a session, if it is still there. */
export function noteSession(from: string, note: string): boolean {
  const log = allPractice();
  if (!log.sessions.some(entry => entry.from === from)) return true;
  return save({ ...log, sessions: log.sessions.map(entry => (entry.from === from ? { ...entry, note: note.slice(0, MAX_NOTE) } : entry)) });
}
export function removeSession(from: string): boolean {
  const log = allPractice();
  return save({ ...log, sessions: log.sessions.filter(entry => entry.from !== from) });
}
/** Lets the tries of a session that is not kept count by themselves. */
export function releaseTries(from: string): boolean {
  const log = allPractice();
  const records = Object.entries(log.exercises) as [PracticeId, ExerciseRecord][];
  if (!records.some(([, { runs }]) => runs.some(run => run.within === from))) return true;
  const free = ({ within, ...run }: PracticeRun): PracticeRun => (within === from || within === undefined ? run : { ...run, within });
  return save({ ...log, exercises: Object.fromEntries(records.map(([id, record]) => [id, { ...record, runs: record.runs.map(free) }])) });
}

/** Seconds practiced since a moment: the sessions, the free play, and the tries that neither of their clocks counted. */
export function practicedSince(since: Date, log = allPractice()): number {
  const from = since.toISOString();
  const sum = (entries: readonly { at: string; seconds: number }[]) => entries.reduce((total, { at, seconds }) => total + (at >= from ? seconds : 0), 0);
  const alone = Object.values(log.exercises).flatMap(record => record.runs).filter(run => run.within === undefined);
  return sum(log.sessions) + sum(log.freePlay) + sum(alone);
}

/** Forgets every try and tempo; the sessions and the free play stay. */
export const resetExercises = (): boolean => save({ ...allPractice(), exercises: {} });

const settled = (run: PracticeRun) => run.clean !== null || run.count !== undefined;
/** Whether a part was practiced last in `theirs`, or its last try has its answer only there. */
function isLater(theirs: PracticeRun[], mine: PracticeRun[], part: string): boolean {
  const [their, own] = [theirs, mine].map(runs => runs.filter(run => run.part === part).at(-1));
  if (!their) return false;
  // With no try of it here, it was never practiced, or its tries are older than the oldest one kept.
  if (!own) return mine.length < MAX_RUNS || their.at > mine[0].at;
  return their.at === own.at ? settled(their) && !settled(own) : their.at > own.at;
}

/**
 * Adds an imported log to this one: tries, sessions and free play are joined by date, the
 * best result keeps the higher value, and a part goes on from the tempo of
 * whoever practiced it last. `changes` counts what the import adds or updates.
 */
export function mergePractice(current: PracticeLog, incoming: PracticeLog): { merged: PracticeLog; changes: number } {
  const exercises = { ...current.exercises };
  let changes = 0;
  for (const [id, theirs] of Object.entries(incoming.exercises) as [PracticeId, ExerciseRecord][]) {
    const mine = current.exercises[id] ?? { parts: {}, runs: [] };
    const known = new Map(mine.runs.map(run => [run.at, run]));
    // The same try on both sides keeps the answer that one of them has.
    const news = theirs.runs.filter(run => { const own = known.get(run.at); return !own || (!settled(own) && settled(run)); });
    const runs = trim(inOrder([...mine.runs, ...news]));
    changes += news.filter(run => runs.includes(run)).length;
    const parts = { ...mine.parts };
    for (const [part, record] of Object.entries(theirs.parts)) {
      const own = mine.parts[part] ?? {};
      const tempo = own.tempo === undefined || isLater(theirs.runs, mine.runs, part) ? record.tempo ?? own.tempo : own.tempo;
      const best = Math.max(own.best ?? 0, record.best ?? 0);
      if (tempo !== own.tempo || best !== (own.best ?? 0)) changes++;
      parts[part] = { ...(tempo !== undefined && { tempo }), ...(best > 0 && { best }) };
    }
    exercises[id] = { parts, runs };
  }
  // An entry on both sides is one: this side's, with the other's note where it has none.
  const join = <T extends { at: string; note: string }>(own: T[], theirs: T[], key: (entry: T) => string): T[] => {
    const mine = new Map(own.map(entry => [key(entry), entry]));
    const added = theirs.flatMap((entry): T[] => {
      const same = mine.get(key(entry));
      if (!same) return [entry];
      return !same.note && entry.note ? [{ ...same, note: entry.note }] : [];
    });
    changes += added.length;
    return inOrder([...own, ...added], key);
  };
  const freePlay = join(current.freePlay, incoming.freePlay, entry => entry.at);
  const sessions = join(current.sessions, incoming.sessions, byStart);
  return { merged: { exercises, freePlay, sessions }, changes };
}
