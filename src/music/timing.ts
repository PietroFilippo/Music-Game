import type { Language } from '../types';
import { GUITAR_WRITTEN_OFFSET, soundingMidi, vexKeyToMidi, type FretPosition } from './guitar';

// When each note and rest of a line of music starts and how long it lasts,
// for Module 5's rhythm topics (rests, eighths, dots and ties, meters). Time
// is measured in quarter notes, whatever the meter: every value used here
// (½, ¼, 1½, ¾…) is exact in floating point, so sums can be compared exactly.

export type Duration = 'w' | 'h' | 'q' | '8' | '16';

/** Each value's length in quarter notes, before any dot. Sixteenths exist for later modules. */
export const DURATION_QUARTERS: Record<Duration, number> = { w: 4, h: 2, q: 1, '8': 0.5, '16': 0.25 };

interface Timed {
  duration: Duration;
  /** A dot adds half the value. */
  dot?: boolean;
}

/** A note: played at a place on the neck (its staff pitch follows), or written at `pitch` for a rhythm-only line. */
export interface NoteEvent extends Timed {
  rest?: false;
  position?: FretPosition;
  /** Written pitch as a VexFlow key, e.g. 'b/4', when there is no position. */
  pitch?: string;
  /** Tied to the next note, which must have the same pitch: one attack, held through both. */
  tie?: boolean;
}

/** Silence for its value. A whole rest alone in a measure lasts the whole measure, in any meter. */
export interface RestEvent extends Timed {
  rest: true;
}

export type RhythmEvent = NoteEvent | RestEvent;
export type Measure = RhythmEvent[];

export type Meter = '4/4' | '3/4' | '2/4' | '6/8' | 'C' | '¢';

/** Measures of one meter. With `pickup`, the first measure is partial and ends on the last beats of the meter. */
export interface RhythmLine {
  meter: Meter;
  measures: Measure[];
  pickup?: boolean;
}

export interface MeterInfo {
  /** The time signature as VexFlow writes it: '4/4', 'C' or 'C|'. */
  signature: string;
  /** A full measure, in quarter notes. */
  quarters: number;
  /** The value counted aloud, in quarter notes: a quarter, an eighth in 6/8 (counted 1–6), a half in ¢ (counted in 2). */
  count: number;
  /** The main beat, in quarter notes; eighths are beamed per beat (a dotted quarter in 6/8). */
  beat: number;
  /** Rests stay inside groups of this length: half a 4/4 measure, so its middle stays visible. */
  group: number;
}

export const METERS: Record<Meter, MeterInfo> = {
  '4/4': { signature: '4/4', quarters: 4, count: 1, beat: 1, group: 2 },
  C: { signature: 'C', quarters: 4, count: 1, beat: 1, group: 2 },
  '3/4': { signature: '3/4', quarters: 3, count: 1, beat: 1, group: 3 },
  '2/4': { signature: '2/4', quarters: 2, count: 1, beat: 1, group: 2 },
  '6/8': { signature: '6/8', quarters: 3, count: 0.5, beat: 1.5, group: 1.5 },
  '¢': { signature: 'C|', quarters: 4, count: 2, beat: 2, group: 2 },
};

export const isRest = (event: RhythmEvent): event is RestEvent => event.rest === true;

/** An event's written length in quarter notes, dot included. */
export const eventQuarters = (event: RhythmEvent) => DURATION_QUARTERS[event.duration] * (event.dot ? 1.5 : 1);

/** A measure that is one whole rest: silence for the whole measure, whatever the meter. */
export const isMeasureRest = (measure: Measure) => measure.length === 1 && isRest(measure[0]) && measure[0].duration === 'w' && !measure[0].dot;

/** How long a measure lasts, in quarter notes. */
export function measureQuarters(measure: Measure, meter: Meter): number {
  if (isMeasureRest(measure)) return METERS[meter].quarters;
  return measure.reduce((total, event) => total + eventQuarters(event), 0);
}

/** A measure fills its meter exactly; a pickup is shorter, but not empty. */
export function fillsMeter(measure: Measure, meter: Meter, { pickup = false } = {}): boolean {
  const length = measureQuarters(measure, meter);
  return pickup ? length > 0 && length < METERS[meter].quarters && !isMeasureRest(measure) : length === METERS[meter].quarters;
}

/** One event of a line, placed in time. */
export interface PlacedEvent {
  event: RhythmEvent;
  /** Its measure, from 0. */
  measure: number;
  /** Its place in the measure, from 0. */
  index: number;
  /** Its place in the line, from 0. */
  flat: number;
  /** Where it starts in its measure, in quarter notes from the barline before count 1 (a pickup starts late). */
  onset: number;
  /** The same, in eighth notes. */
  eighths: number;
  /** The same, in the counts of the meter from 1: 2.5 is "2 e" in 4/4, 4 is the fourth eighth in 6/8. */
  beat: number;
  /** Where it starts in the line, in quarter notes from the first event. */
  start: number;
  /** How long it lasts, in quarter notes. */
  length: number;
}

/** Every event of the line with its onset, in order. */
export function placeEvents(line: RhythmLine): PlacedEvent[] {
  const info = METERS[line.meter];
  const placed: PlacedEvent[] = [];
  let start = 0;
  line.measures.forEach((measure, m) => {
    const length = measureQuarters(measure, line.meter);
    let onset = line.pickup && m === 0 ? info.quarters - length : 0;
    measure.forEach((event, index) => {
      const duration = isMeasureRest(measure) ? length : eventQuarters(event);
      placed.push({
        event, measure: m, index, flat: placed.length,
        onset, eighths: onset * 2, beat: onset / info.count + 1, start, length: duration,
      });
      onset += duration;
      start += duration;
    });
  });
  return placed;
}

/** How many times the strings are picked: tied notes are one attack. */
export function attackCount(line: RhythmLine): number {
  const events = line.measures.flat();
  return events.filter((event, i) => !isRest(event) && !(i > 0 && tiedFrom(events[i - 1]))).length;
}

const tiedFrom = (event: RhythmEvent) => !isRest(event) && !!event.tie;
const pitchOf = (event: NoteEvent) => event.pitch ?? (event.position && `${event.position.string}:${event.position.fret}`);

const quartersText = (q: number) => `${q} ${q === 1 ? 'quarter' : 'quarters'}`;

/**
 * Where a rest breaks the rules of writing rests, or '' when it does not.
 * Rests are written so the beats stay visible: a measure of silence is one
 * whole rest; no other rest crosses the middle of a 4/4 measure (or the
 * group of its meter); a rest of a beat or more starts on a multiple of its
 * own length within the group; and two equal rests that one rest could write
 * are written as that rest.
 */
function restProblem(measure: Measure, meter: Meter, i: number, onsets: number[]): string {
  const info = METERS[meter];
  const event = measure[i];
  if (!isRest(event)) return '';
  if (isMeasureRest(measure)) return '';
  const where = `value ${i + 1} (a rest)`;
  if (event.duration === 'w' && !event.dot) return `${where}: a whole rest fills a whole measure on its own`;
  if (measure.every(isRest) && measureQuarters(measure, meter) === info.quarters) {
    return `${where}: a measure of silence is one whole rest`;
  }
  const onset = onsets[i];
  const length = eventQuarters(event);
  const groupStart = Math.floor(onset / info.group) * info.group;
  if (onset + length > groupStart + info.group) {
    return `${where}: crosses the group at ${quartersText(groupStart + info.group)}`;
  }
  const unit = DURATION_QUARTERS[event.duration];
  if ((onset - groupStart) % unit !== 0) return `${where}: starts off its own value`;
  const next = measure[i + 1];
  if (next && isRest(next) && !event.dot && !next.dot && next.duration === event.duration) {
    const joined = 2 * unit;
    const fits = (onset - groupStart) % joined === 0 && onset + joined <= groupStart + info.group;
    if (fits && Object.values(DURATION_QUARTERS).includes(joined)) return `${where}: with the next rest, one rest of ${quartersText(joined)}`;
  }
  return '';
}

/** What is wrong with the line, in words; empty when every measure fills its meter and every rest and tie is written well. */
export function lineProblems(line: RhythmLine): string[] {
  const problems: string[] = [];
  const placed = placeEvents(line);
  line.measures.forEach((measure, m) => {
    const pickup = !!line.pickup && m === 0;
    if (!fillsMeter(measure, line.meter, { pickup })) {
      problems.push(`measure ${m + 1}: ${quartersText(measureQuarters(measure, line.meter))} in ${line.meter}`);
    }
    const onsets = placed.filter(p => p.measure === m).map(p => p.onset);
    measure.forEach((_, i) => {
      const problem = restProblem(measure, line.meter, i, onsets);
      if (problem) problems.push(`measure ${m + 1}, ${problem}`);
    });
  });
  placed.forEach(({ event, measure, index }, i) => {
    if (!tiedFrom(event)) return;
    const next = placed[i + 1]?.event;
    if (!next || isRest(next) || pitchOf(next) !== pitchOf(event as NoteEvent)) {
      problems.push(`measure ${measure + 1}, note ${index + 1}: a tie needs a next note of the same pitch`);
    }
  });
  return problems;
}

/** The syllable counted at an onset (quarter notes into the measure): "1"…, or "e" in Portuguese and "&" in English halfway; null off that grid. */
export function countSyllable(onset: number, meter: Meter, language: Language): string | null {
  const counts = onset / METERS[meter].count;
  if (Number.isInteger(counts)) return String(counts + 1);
  if (Number.isInteger(counts * 2)) return language === 'pt' ? 'e' : '&';
  return null;
}

/** Whether an onset falls on a main beat: every count in 4/4, 1 and 4 in 6/8, 1 and 2 in ¢. */
export const isMainBeat = (onset: number, meter: Meter) => Number.isInteger(onset / METERS[meter].beat);

/** One syllable of a counted line. */
export interface CountMark {
  measure: number;
  /** Quarter notes into its measure. */
  onset: number;
  /** Quarter notes into the line. */
  start: number;
  text: string;
  /** It falls in a rest: counted silently, written in parentheses. */
  silent: boolean;
  /** A note is picked here (not a note held or tied over). */
  attack: boolean;
  /** The event sounding or silent here, by its place in the line. */
  flat: number;
}

/**
 * The counts of a line: every count of the meter, and the syllable of any
 * event that starts between counts (an eighth on "e"). Counts that fall in a
 * rest are silent.
 */
export function countMarks(line: RhythmLine, language: Language): CountMark[] {
  const info = METERS[line.meter];
  const placed = placeEvents(line);
  const marks: CountMark[] = [];
  line.measures.forEach((_, m) => {
    const events = placed.filter(p => p.measure === m);
    if (!events.length) return;
    const first = events[0].onset;
    const end = events[events.length - 1].onset + events[events.length - 1].length;
    const onsets = new Set<number>();
    for (let count = 0; count * info.count < end; count++) if (count * info.count >= first) onsets.add(count * info.count);
    for (const p of events) onsets.add(p.onset);
    for (const onset of [...onsets].sort((a, b) => a - b)) {
      const text = countSyllable(onset, line.meter, language);
      if (text === null) continue;
      const here = events.find(p => p.onset <= onset && onset < p.onset + p.length)!;
      const before = placed[here.flat - 1];
      const attack = !isRest(here.event) && here.onset === onset && !(before && tiedFrom(before.event));
      marks.push({ measure: m, onset, start: here.start + onset - here.onset, text, silent: isRest(here.event), attack, flat: here.flat });
    }
  });
  return marks;
}

/** A count as written: silent counts in parentheses, e.g. "(2)". */
export const markText = (mark: CountMark) => (mark.silent ? `(${mark.text})` : mark.text);

/** The line counted aloud, e.g. "1 (2) 3 4", with " | " between measures. */
export function countLine(line: RhythmLine, language: Language): string {
  const marks = countMarks(line, language);
  return line.measures.map((_, m) => marks.filter(k => k.measure === m).map(markText).join(' ')).join(' | ');
}

/** Rhythmic playback: when each note starts and how long it sounds, in quarter notes, at `tempo` quarter notes per minute. */
export interface RhythmTiming {
  tempo: number;
  /** The whole line, in quarter notes. */
  length: number;
  /** One entry per sounding pitch it goes with. */
  notes: { start: number; length: number }[];
  /** A soft click on each count, to count along; `accent` on each measure's first count. */
  clicks?: { start: number; accent: boolean }[];
}

/** The sounding pitch of a note (the guitar sounds an octave below the written note). */
export function noteMidi(event: NoteEvent): number {
  if (event.position) return soundingMidi(event.position);
  if (event.pitch) return vexKeyToMidi(event.pitch) - GUITAR_WRITTEN_OFFSET;
  throw new Error('A note needs a position or a pitch');
}

/** What a Listen button plays for a line: one pitch per attack, tied notes merged, rests silent. */
export function lineSound(line: RhythmLine, { tempo = 80, clicks = false } = {}): { notes: number[]; rhythm: RhythmTiming } {
  const notes: number[] = [];
  const timing: RhythmTiming['notes'] = [];
  let held = false;
  for (const { event, start, length } of placeEvents(line)) {
    if (isRest(event)) { held = false; continue; }
    if (held) timing[timing.length - 1].length += length;
    else {
      notes.push(noteMidi(event));
      timing.push({ start, length });
    }
    held = !!event.tie;
  }
  const placed = placeEvents(line);
  const last = placed[placed.length - 1];
  const rhythm: RhythmTiming = { tempo, length: last ? last.start + last.length : 0, notes: timing };
  if (clicks) {
    rhythm.clicks = countMarks(line, 'en')
      .filter(mark => Number.isInteger(mark.onset / METERS[line.meter].count))
      .map(mark => ({ start: mark.start, accent: mark.onset === 0 }));
  }
  return { notes, rhythm };
}

export interface TimedNote { midi: number; start: number; length: number }
export interface TimedClick { start: number; accent: boolean }

/** A rhythm in seconds: onsets and lengths at its tempo, ready to schedule. */
export function timingInSeconds(notes: number[], rhythm: RhythmTiming): { notes: TimedNote[]; clicks: TimedClick[]; duration: number } {
  const second = 60 / rhythm.tempo;
  const timed = rhythm.notes.map((t, i) => ({ midi: notes[i], start: t.start * second, length: t.length * second }));
  const clicks = (rhythm.clicks ?? []).map(c => ({ start: c.start * second, accent: c.accent }));
  return { notes: timed, clicks, duration: rhythm.length * second };
}

/** The playback schedule of a line in seconds at `tempo` quarter notes per minute: tied notes merged, rests silent. */
export function playbackSchedule(line: RhythmLine, tempo: number, { clicks = false } = {}) {
  const { notes, rhythm } = lineSound(line, { tempo, clicks });
  return timingInSeconds(notes, rhythm);
}

/** A rhythm written as text: values w h q 8 16, then d (dotted), r (rest), ~ (tied); measures split by "|". E.g. "q qr h | hd~ q". */
export interface RhythmToken { duration: Duration; dot: boolean; rest: boolean; tie: boolean }

export function parseRhythm(text: string): RhythmToken[][] {
  return text.split('|').map(measure => measure.trim().split(/\s+/).filter(Boolean).map(token => {
    const match = token.match(/^(w|h|q|8|16)(d?)(r?)(~?)$/);
    if (!match) throw new Error(`Unknown rhythm token "${token}"`);
    return { duration: match[1] as Duration, dot: !!match[2], rest: !!match[3], tie: !!match[4] };
  }));
}

/** A stable name for a rhythm: tokens joined by "." and measures by "_", e.g. "q.qr.h_hd~.q". */
export const rhythmId = (text: string) => parseRhythm(text)
  .map(measure => measure.map(t => `${t.duration}${t.dot ? 'd' : ''}${t.rest ? 'r' : ''}${t.tie ? '~' : ''}`).join('.')).join('_');

/** Where a note is written: a place on the neck, or a written pitch for a rhythm-only line. */
export type NotePlace = { position: FretPosition } | { pitch: string };

/**
 * A line from a rhythm and the pitch of each attack, in order: a note tied
 * from the previous one keeps its pitch. `place` turns a written pitch into
 * where the note is written, e.g. its first-position place.
 */
export function buildLine(meter: Meter, rhythm: string, pitches: readonly string[],
  place: (pitch: string) => NotePlace = pitch => ({ pitch }), { pickup = false } = {}): RhythmLine {
  let next = 0;
  let tiedFrom: NotePlace | null = null;
  const measures = parseRhythm(rhythm).map(tokens => tokens.map((t): RhythmEvent => {
    const timed: Timed = t.dot ? { duration: t.duration, dot: true } : { duration: t.duration };
    if (t.rest) {
      if (tiedFrom) throw new Error(`Rhythm "${rhythm}" ties a note to a rest`);
      return { ...timed, rest: true };
    }
    let where = tiedFrom;
    if (!where) {
      if (next >= pitches.length) throw new Error(`Rhythm "${rhythm}" has more notes than pitches`);
      where = place(pitches[next++]);
    }
    tiedFrom = t.tie ? where : null;
    return t.tie ? { ...timed, ...where, tie: true } : { ...timed, ...where };
  }));
  if (next !== pitches.length) throw new Error(`Rhythm "${rhythm}" has ${next} attacks for ${pitches.length} pitches`);
  return pickup ? { meter, measures, pickup: true } : { meter, measures };
}
