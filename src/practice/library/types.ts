import type { PracticeId } from '../ids';
import type { Bar, ClickMode } from '../pattern';
import type { Text } from '../text';

/** The sections of the library and the techniques in each, in the order they are listed. */
export const SECTIONS = {
  reading: ['rhythm-reading', 'melody-reading'],
  fretting: ['muting', 'independence', 'legato', 'shifts', 'bends', 'vibrato'],
  picking: ['alternate', 'string-changes', 'palm-muting', 'hybrid', 'fingerstyle', 'tapping'],
  arpeggios: ['triads', 'sevenths', 'sweep'],
  chords: ['open-chords', 'power-chords', 'barre', 'inversions', 'shells', 'double-stops'],
  scales: ['fretboard', 'positions', 'three-per-string', 'pentatonic', 'phrasing'],
  rhythm: ['subdivisions', 'metronome', 'strumming', 'sixteenths', 'swing'],
} as const;
export type SectionId = keyof typeof SECTIONS;
export type Technique = typeof SECTIONS[SectionId][number];
export const SECTION_IDS = Object.keys(SECTIONS) as SectionId[];
export const sectionOf = (technique: Technique): SectionId =>
  SECTION_IDS.find(id => (SECTIONS[id] as readonly Technique[]).includes(technique))!;

export const LEVELS = ['easy', 'medium', 'hard'] as const;
export type Level = typeof LEVELS[number];
/** Where a technique is heard most. An exercise without any is typical of none: it is for everyone. */
export const STYLES = ['rock', 'metal', 'blues', 'jazz', 'funk', 'country', 'folk', 'classical'] as const;
export type Style = typeof STYLES[number];
/** What plays the strings: a pick, the fingers, either one, or both together. */
export const HANDS = ['pick', 'fingers', 'any', 'hybrid'] as const;
export type Hands = typeof HANDS[number];

/** A chord to hold, 6th string first: "x32010", with its fingers "x32-1-" ("-" where none is needed). */
export interface Grip { name: string; chart: string; fingers: string }

/** One step or version of an exercise: what is played, and how fast. */
export interface Part {
  id: string;
  name: Text;
  bars: Bar[];
  /** Makes a new line from a seed, with more of the written notes in `weak` when it can; `bars` is one of them. */
  deal?: (seed: number, weak?: readonly string[]) => Bar[];
  /** The same in another key, by its pitch class from C; `bars` is one of them. */
  inKey?: (pitch: number) => Bar[];
  /** How `inKey` names its keys: by a scale, or by the root of its chords. */
  keyNames?: 'major' | 'minor' | 'root';
  /** Beats a minute to begin at and to aim for. */
  tempo: { start: number; goal: number };
  /** What to know about this part only. */
  note?: Text;
  /** Its notes, "A C# E": shown with it, and checked against its tab by the tests. */
  notes?: string;
  ring?: boolean;
  /** Marks how many notes each click holds. */
  groups?: boolean;
  clicks?: ClickMode;
  grips?: Grip[];
}

export interface Exercise {
  id: PracticeId;
  technique: Technique;
  level: Level;
  styles: Style[];
  /** About how long to spend on it, in minutes. */
  minutes: number;
  hands: Hands;
  /** Gentle enough to begin a session with. */
  warmup?: boolean;
  title: Text;
  /** What it is for, in a sentence. */
  purpose: Text;
  /** Exercises that make this one easier when done first. */
  before?: PracticeId[];
  how: Text[];
  parts: Part[];
  /** How to tell it is learned. */
  done: Text;
  faults: { fault: Text; fix: Text }[];
  /** Where to use it in music. */
  music: Text;
  /** Read from the staff: its lines are made anew, played once, and their tab is hidden until then. */
  reads?: true;
  /** Counted against the clock instead of played to it: how many in this many seconds. */
  count?: { seconds: number; goal: number };
}
