import { isPracticeId, type PracticeId } from '../practice/ids';
import { readStored, writeStored } from './storage';

// What was practiced: for each exercise, the tempo each of its parts goes on
// from, its best clean tempo and its last tries; and the free-play sessions
// with their notes. It is the player who says whether a try was clean.

const KEY = 'musicgame.practice';
/** The storage key, so other tabs' changes can be noticed. */
export const PRACTICE_KEY = KEY;
/** Tries kept for each exercise, the newest ones. */
const MAX_RUNS = 200;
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
}
export interface PartRecord {
  /** Where to go on from. */
  tempo?: number;
  /** The fastest clean try of the whole part, or the most changes counted. */
  best?: number;
}
export interface ExerciseRecord { parts: Record<string, PartRecord>; runs: PracticeRun[] }
export interface FreePlay { at: string; seconds: number; note: string }
export interface PracticeLog { exercises: Partial<Record<PracticeId, ExerciseRecord>>; freePlay: FreePlay[] }

const isObject = (value: unknown): value is Record<string, unknown> => !!value && typeof value === 'object' && !Array.isArray(value);
const isAmount = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value) && value >= 0;
const isDate = (value: unknown): value is string => typeof value === 'string' && !Number.isNaN(Date.parse(value));
const byDate = (a: { at: string }, b: { at: string }) => a.at.localeCompare(b.at);

function parseRun(value: unknown): PracticeRun[] {
  if (!isObject(value) || !isDate(value.at) || typeof value.part !== 'string' || !isAmount(value.tempo) || !isAmount(value.seconds)) return [];
  return [{
    at: value.at, part: value.part, tempo: value.tempo, seconds: value.seconds,
    clean: typeof value.clean === 'boolean' ? value.clean : null,
    ...(isAmount(value.count) && { count: value.count }),
  }];
}

function parseParts(value: unknown): Record<string, PartRecord> {
  if (!isObject(value)) return {};
  return Object.fromEntries(Object.entries(value).filter(([id, part]) => id !== '__proto__' && isObject(part)).map(([id, part]) => {
    const { tempo, best } = part as Record<string, unknown>;
    return [id, { ...(isAmount(tempo) && { tempo }), ...(isAmount(best) && { best }) }];
  }));
}

/** The well-formed part of saved or imported data: it may be edited, damaged, or from another version. */
export function parsePractice(saved: unknown): PracticeLog {
  const log: PracticeLog = { exercises: {}, freePlay: [] };
  if (!isObject(saved)) return log;
  if (isObject(saved.exercises)) {
    for (const [id, record] of Object.entries(saved.exercises)) {
      if (!isPracticeId(id) || !isObject(record)) continue;
      log.exercises[id] = { parts: parseParts(record.parts), runs: Array.isArray(record.runs) ? record.runs.flatMap(parseRun) : [] };
    }
  }
  if (Array.isArray(saved.freePlay)) {
    log.freePlay = saved.freePlay.flatMap((entry): FreePlay[] => (
      isObject(entry) && isDate(entry.at) && isAmount(entry.seconds) && typeof entry.note === 'string'
        ? [{ at: entry.at, seconds: entry.seconds, note: entry.note.slice(0, MAX_NOTE) }] : []));
  }
  return log;
}

// The checked log by the saved value it came from: the same object as long as nothing was saved since.
const checked = new WeakMap<object, PracticeLog>();

/** Everything practiced. It is shared between calls: copy it before changing anything in it. */
export function allPractice(): PracticeLog {
  const saved = readStored(KEY);
  if (!isObject(saved)) return { exercises: {}, freePlay: [] };
  let log = checked.get(saved);
  if (!log) checked.set(saved, log = parsePractice(saved));
  return log;
}
export const saveAllPractice = (log: PracticeLog): boolean => writeStored(KEY, log);

export const practiceRecord = (id: PracticeId): ExerciseRecord | undefined => allPractice().exercises[id];
/** When an exercise was last practiced, as an ISO date. */
export const lastPracticed = (id: PracticeId): string | undefined => practiceRecord(id)?.runs.at(-1)?.at;

function update(id: PracticeId, change: (record: ExerciseRecord) => ExerciseRecord): boolean {
  const log = allPractice();
  return saveAllPractice({ ...log, exercises: { ...log.exercises, [id]: change(log.exercises[id] ?? { parts: {}, runs: [] }) } });
}

/** Remembers the tempo a part was left at. */
export const saveTempo = (id: PracticeId, part: string, tempo: number): boolean =>
  update(id, record => ({ ...record, parts: { ...record.parts, [part]: { ...record.parts[part], tempo } } }));

/** Adds a try as it ends, before the player says how it went. */
export const recordRun = (id: PracticeId, run: PracticeRun): boolean =>
  update(id, record => ({ ...record, runs: [...record.runs, run].slice(-MAX_RUNS) }));

/** Adds the player's answer to a try, with what it leaves for the next one: the tempo to go on from and, when it counts, a result. */
export function settleRun(
  id: PracticeId, at: string, answer: Partial<Pick<PracticeRun, 'clean' | 'count'>>, { tempo, result }: { tempo?: number; result?: number } = {},
): boolean {
  return update(id, record => {
    const run = record.runs.find(r => r.at === at);
    if (!run) return record;
    const part = record.parts[run.part] ?? {};
    return {
      parts: {
        ...record.parts,
        [run.part]: { ...part, ...(tempo !== undefined && { tempo }), ...(result !== undefined && { best: Math.max(result, part.best ?? 0) }) },
      },
      runs: record.runs.map(r => (r === run ? { ...r, ...answer } : r)),
    };
  });
}

export function addFreePlay(entry: FreePlay): boolean {
  const log = allPractice();
  return saveAllPractice({ ...log, freePlay: [...log.freePlay, { ...entry, note: entry.note.slice(0, MAX_NOTE) }] });
}
export function removeFreePlay(at: string): boolean {
  const log = allPractice();
  return saveAllPractice({ ...log, freePlay: log.freePlay.filter(entry => entry.at !== at) });
}
/** Forgets every try and tempo; the free-play sessions stay. */
export const resetExercises = (): boolean => saveAllPractice({ ...allPractice(), exercises: {} });

/** Joins two lists by date, so the same entry is kept once. */
function union<T extends { at: string }>(mine: T[], theirs: T[]): T[] {
  const known = new Set(mine.map(entry => entry.at));
  return [...mine, ...theirs.filter(entry => !known.has(entry.at))].sort(byDate);
}

/**
 * Adds an imported log to this one: tries and sessions are joined by date, the
 * best result keeps the higher value, and the tempo to go on from is the one of
 * whoever practiced the exercise last. `added` counts what is new.
 */
export function mergePractice(current: PracticeLog, incoming: PracticeLog): { merged: PracticeLog; added: number } {
  const exercises = { ...current.exercises };
  let added = 0;
  for (const [id, theirs] of Object.entries(incoming.exercises) as [PracticeId, ExerciseRecord][]) {
    const mine = current.exercises[id] ?? { parts: {}, runs: [] };
    const runs = union(mine.runs, theirs.runs);
    const newer = (theirs.runs.at(-1)?.at ?? '') > (mine.runs.at(-1)?.at ?? '');
    const parts: Record<string, PartRecord> = { ...theirs.parts, ...mine.parts };
    for (const [part, record] of Object.entries(theirs.parts)) {
      const own = mine.parts[part];
      if (!own) continue;
      const best = Math.max(own.best ?? 0, record.best ?? 0);
      parts[part] = { ...own, ...(newer && record.tempo !== undefined && { tempo: record.tempo }), ...(best > 0 && { best }) };
    }
    added += runs.length - mine.runs.length;
    exercises[id] = { parts, runs: runs.slice(-MAX_RUNS) };
  }
  const freePlay = union(current.freePlay, incoming.freePlay);
  added += freePlay.length - current.freePlay.length;
  return { merged: { exercises, freePlay }, added };
}
