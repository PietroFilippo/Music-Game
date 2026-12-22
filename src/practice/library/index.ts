import { PRACTICE_IDS, type PracticeId } from '../ids';
import { ARPEGGIOS } from './arpeggios';
import { CHORDS } from './chords';
import { FRETTING } from './fretting';
import { PICKING } from './picking';
import { READING } from './reading';
import { RHYTHM } from './rhythm';
import { SCALES } from './scales';
import type { Exercise } from './types';

/** Every exercise, by section and in the order each section lists them. */
export const EXERCISES: readonly Exercise[] = [...READING, ...FRETTING, ...PICKING, ...ARPEGGIOS, ...CHORDS, ...SCALES, ...RHYTHM];

const byId = new Map(EXERCISES.map(e => [e.id, e]));
export const exerciseOf = (id: PracticeId): Exercise => byId.get(id)!;
export const EXERCISE_COUNT = PRACTICE_IDS.length;

export * from './types';
