import { readStored, writeStored } from '../store/storage';
import { LEVELS, SECTION_IDS, STYLES } from './library/types';
import { CLICK_MODES, type ClickMode } from './pattern';
import { AREAS, NO_FILTERS, PLAYED_WITH, TIMES, type Filters } from './pick';
import { LENGTHS, type PlanChoices, type SessionLength } from './plan';
import { clampTempo } from './progress';

export const VIEWS = ['exercises', 'session', 'metronome', 'free'] as const;
export type View = typeof VIEWS[number];

export const BEATS_IN_BAR = [2, 3, 4, 5, 6, 7] as const;
export const SUBDIVISIONS = [1, 2, 3, 4] as const;
export interface MetronomePrefs {
  tempo: number;
  beats: typeof BEATS_IN_BAR[number];
  /** Clicks in a beat. */
  subdivision: typeof SUBDIVISIONS[number];
  /** Which beats of a bar of four it clicks on. */
  on: ClickMode;
  /** The first beat of the bar stands out. */
  accent: boolean;
}

export interface SessionPrefs extends PlanChoices { length: SessionLength }

/** How the practice section was last left, so it reopens the same way. */
export interface PracticePrefs {
  view: View;
  filters: Filters;
  /** The staff above an exercise's tab. */
  staff: boolean;
  /** Whether a play-along sounds the notes too, or only the clicks. */
  notes: boolean;
  metronome: MetronomePrefs;
  /** The last timed session asked for. */
  session: SessionPrefs;
}

const KEY = 'musicgame.practicePrefs';
const DEFAULTS: PracticePrefs = {
  view: 'exercises', filters: NO_FILTERS, staff: true, notes: false,
  metronome: { tempo: 80, beats: 4, subdivision: 1, on: 'every', accent: true },
  session: { length: 20, section: null, level: 'easy', hands: null, reading: true },
};

type Saved<T> = Partial<Record<keyof T, unknown>>;
const fields = <T,>(value: unknown): Saved<T> => (value && typeof value === 'object' ? value : {}) as Saved<T>;
const oneOf = <T, F>(value: unknown, allowed: readonly T[], fallback: F): T | F => (allowed.includes(value as T) ? value as T : fallback);
const flag = (value: unknown, fallback: boolean) => (typeof value === 'boolean' ? value : fallback);

export function loadPrefs(): PracticePrefs {
  const saved = fields<PracticePrefs>(readStored(KEY));
  const filters = fields<Filters>(saved.filters);
  const metronome = fields<MetronomePrefs>(saved.metronome);
  const usual = DEFAULTS.metronome;
  const session = fields<SessionPrefs>(saved.session);
  return {
    view: oneOf(saved.view, VIEWS, DEFAULTS.view),
    filters: {
      area: oneOf(filters.area, AREAS, null), level: oneOf(filters.level, LEVELS, null), style: oneOf(filters.style, STYLES, null),
      time: oneOf(filters.time, TIMES, null), hands: oneOf(filters.hands, PLAYED_WITH, null), warmup: filters.warmup === true,
    },
    staff: flag(saved.staff, DEFAULTS.staff),
    notes: flag(saved.notes, DEFAULTS.notes),
    metronome: {
      tempo: typeof metronome.tempo === 'number' && metronome.tempo > 0 ? clampTempo(metronome.tempo) : usual.tempo,
      beats: oneOf(metronome.beats, BEATS_IN_BAR, usual.beats),
      subdivision: oneOf(metronome.subdivision, SUBDIVISIONS, usual.subdivision),
      on: oneOf(metronome.on, CLICK_MODES, usual.on),
      accent: flag(metronome.accent, usual.accent),
    },
    session: {
      length: oneOf(session.length, LENGTHS, DEFAULTS.session.length), section: oneOf(session.section, SECTION_IDS, null),
      level: oneOf(session.level, LEVELS, DEFAULTS.session.level), hands: oneOf(session.hands, PLAYED_WITH, null),
      reading: flag(session.reading, DEFAULTS.session.reading),
    },
  };
}

export const savePrefs = (patch: Partial<PracticePrefs>): boolean => writeStored(KEY, { ...loadPrefs(), ...patch });
