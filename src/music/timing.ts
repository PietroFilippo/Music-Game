import type { Language } from '../types';
import { GUITAR_WRITTEN_OFFSET, soundingMidi, vexKeyToMidi, writtenVexKey, type FretPosition } from './guitar';
import type { KeyId } from './keys';

// When each note and rest of a line of music starts and how long it lasts,
// for the rhythm topics of Module 5 (rests, eighths, dots and ties, meters)
// and Module 6 (sixteenths, triplets, swing). Time is counted in integer
// ticks, 48 to a quarter note, so sixteenths, dots and triplets add up
// exactly; quarter notes are a derived view for display.

export type Duration = 'w' | 'h' | 'q' | '8' | '16';

/** Ticks in a quarter note: divisible by 2, 3, 4, 8 and 16. */
export const TICKS_PER_QUARTER = 48;

/** Each value's length in ticks, before any dot or triplet. */
export const DURATION_TICKS: Record<Duration, number> = { w: 192, h: 96, q: 48, '8': 24, '16': 12 };

/** Ticks as quarter notes, for display: 72 ticks are 1.5 quarters. */
export const toQuarters = (ticks: number) => ticks / TICKS_PER_QUARTER;

/** Each value's length in quarter notes, before any dot. */
export const DURATION_QUARTERS = Object.fromEntries(
  Object.entries(DURATION_TICKS).map(([d, t]) => [d, toQuarters(t)]),
) as Record<Duration, number>;

interface Timed {
  duration: Duration;
  /** A dot adds half the value. */
  dot?: boolean;
  /** One of a triplet: three in the time of two, so two thirds of its value. */
  triplet?: boolean;
}

/** A note: played at a place on the neck (its staff pitch follows), or written at `pitch` for a rhythm-only line. */
export interface NoteEvent extends Timed {
  rest?: false;
  position?: FretPosition;
  /** Written pitch as a VexFlow key, e.g. 'b/4': the note when there is no position, its spelling when there is one. */
  pitch?: string;
  /** Tied to the next note, which must sound the same pitch: one attack, held through both. */
  tie?: boolean;
  /** In a line with a `key`: drawn with its sign in parentheses though it needs none, as a reminder. */
  courtesy?: boolean;
  /** In a line with a `key`: drawn without the sign it needs, which is the question. */
  unsigned?: boolean;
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
  /**
   * The key signature, drawn at the start of every line of music. With one (C for none at all), each note is drawn
   * with a sign only where it needs it (see drawnSigns); without one, every sharp or flat is drawn on its note.
   */
  key?: KeyId;
  /** Marked "swing" above its first measure: eighths are written even and played long and short. */
  swing?: boolean;
}

export interface MeterInfo {
  /** The time signature as VexFlow writes it: '4/4', 'C' or 'C|'. */
  signature: string;
  /** A full measure, in ticks. */
  measure: number;
  /** The value counted aloud, in ticks: a quarter, an eighth in 6/8 (counted 1–6), a half in ¢ (counted in 2). */
  count: number;
  /** The main beat, in ticks: a dotted quarter in 6/8, a half in ¢. Eighths are beamed per beat. */
  beat: number;
  /** Rests stay inside groups of this length: half a 4/4 measure, so its middle stays visible. */
  group: number;
  /** Compound time: the beat is a dotted value, split in three. */
  compound: boolean;
  /** A full measure, in quarter notes (a derived view). */
  quarters: number;
}

const meter = (signature: string, measure: number, count: number, beat: number, group: number, compound = false): MeterInfo =>
  ({ signature, measure, count, beat, group, compound, quarters: toQuarters(measure) });
const Q = TICKS_PER_QUARTER;

export const METERS: Record<Meter, MeterInfo> = {
  '4/4': meter('4/4', 4 * Q, Q, Q, 2 * Q),
  C: meter('C', 4 * Q, Q, Q, 2 * Q),
  '3/4': meter('3/4', 3 * Q, Q, Q, 3 * Q),
  '2/4': meter('2/4', 2 * Q, Q, Q, 2 * Q),
  '6/8': meter('6/8', 3 * Q, Q / 2, 3 * Q / 2, 3 * Q / 2, true),
  '¢': meter('C|', 4 * Q, 2 * Q, 2 * Q, 2 * Q),
};

export const isRest = (event: RhythmEvent): event is RestEvent => event.rest === true;

/** An event's written length in ticks, dot and triplet included. */
export const eventTicks = (event: RhythmEvent) => (DURATION_TICKS[event.duration] * (event.dot ? 3 : 2) * (event.triplet ? 2 : 3)) / 6;

/** An event's written length in quarter notes, dot included. */
export const eventQuarters = (event: RhythmEvent) => toQuarters(eventTicks(event));

/** A measure that is one whole rest: silence for the whole measure, whatever the meter. */
export const isMeasureRest = (measure: Measure) => measure.length === 1 && isRest(measure[0]) && measure[0].duration === 'w' && !measure[0].dot;

/** How long a measure lasts, in ticks. */
export function measureTicks(measure: Measure, meter: Meter): number {
  if (isMeasureRest(measure)) return METERS[meter].measure;
  return measure.reduce((total, event) => total + eventTicks(event), 0);
}

/** How long a measure lasts, in quarter notes. */
export const measureQuarters = (measure: Measure, meter: Meter) => toQuarters(measureTicks(measure, meter));

/** A measure fills its meter exactly; a pickup is shorter, but not empty. */
export function fillsMeter(measure: Measure, meter: Meter, { pickup = false } = {}): boolean {
  const length = measureTicks(measure, meter);
  return pickup ? length > 0 && length < METERS[meter].measure && !isMeasureRest(measure) : length === METERS[meter].measure;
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
  /** Where it starts in its measure, in ticks from the barline before count 1 (a pickup starts late). */
  onsetTicks: number;
  /** Where it starts in the line, in ticks from the first event. */
  startTicks: number;
  /** How long it lasts, in ticks. */
  lengthTicks: number;
  /** The onset, length and start in quarter notes, and the onset in eighths: derived views for display. */
  onset: number;
  length: number;
  start: number;
  eighths: number;
  /** The onset in the counts of the meter from 1: 2.5 is "2 e" in 4/4, 4 is the fourth eighth in 6/8. */
  beat: number;
}

/** Every event of the line with its onset, in order. */
export function placeEvents(line: RhythmLine): PlacedEvent[] {
  const info = METERS[line.meter];
  const placed: PlacedEvent[] = [];
  let start = 0;
  line.measures.forEach((measure, m) => {
    const length = measureTicks(measure, line.meter);
    let onset = line.pickup && m === 0 ? info.measure - length : 0;
    measure.forEach((event, index) => {
      const duration = isMeasureRest(measure) ? length : eventTicks(event);
      placed.push({
        event, measure: m, index, flat: placed.length,
        onsetTicks: onset, startTicks: start, lengthTicks: duration,
        onset: toQuarters(onset), length: toQuarters(duration), start: toQuarters(start),
        eighths: onset / (Q / 2), beat: onset / info.count + 1,
      });
      onset += duration;
      start += duration;
    });
  });
  return placed;
}

/** The ticks of a whole line. */
export function lineTicks(line: RhythmLine): number {
  return line.measures.reduce((total, measure) => total + measureTicks(measure, line.meter), 0);
}

const tiedFrom = (event: RhythmEvent) => !isRest(event) && !!event.tie;

/** How many times the strings are picked: tied notes are one attack. */
export function attackCount(line: RhythmLine): number {
  const events = line.measures.flat();
  return events.filter((event, i) => !isRest(event) && !(i > 0 && tiedFrom(events[i - 1]))).length;
}

/** The written pitch of a note as a VexFlow key, e.g. 'b/4': its pitch, or the staff note of its place on the neck. */
export function writtenKey(event: NoteEvent): string {
  if (event.pitch) return event.pitch.toLowerCase();
  if (event.position) return writtenVexKey(event.position);
  throw new Error('A note needs a position or a pitch');
}

/** The sounding pitch of a note (the guitar sounds an octave below the written note). */
export function noteMidi(event: NoteEvent): number {
  if (event.position) return soundingMidi(event.position);
  if (event.pitch) return vexKeyToMidi(event.pitch) - GUITAR_WRITTEN_OFFSET;
  throw new Error('A note needs a position or a pitch');
}

const quartersText = (ticks: number) => {
  const q = toQuarters(ticks);
  return `${q} ${q === 1 ? 'quarter' : 'quarters'}`;
};

/**
 * Where a rest breaks the rules of writing rests, or '' when it does not.
 * Rests are written so the beats stay visible: a measure of silence is one
 * whole rest; no other rest crosses the middle of a 4/4 measure (or the
 * group of its meter) or starts off its own value; simple meters take no
 * dotted rests; compound meters take no quarter rest inside a beat; and in
 * 4/4 two quarter rests on beats 1–2 or 3–4 are one half rest. (A silent beat
 * written in several rests is checked per beat.)
 */
function restProblem(measure: Measure, meter: Meter, i: number, onsets: number[]): string {
  const info = METERS[meter];
  const event = measure[i];
  if (!isRest(event) || isMeasureRest(measure)) return '';
  const where = `value ${i + 1} (a rest)`;
  if (event.duration === 'w' && !event.dot) return `${where}: a whole rest fills a whole measure on its own`;
  if (measure.every(isRest) && measureTicks(measure, meter) === info.measure) return `${where}: a measure of silence is one whole rest`;
  if (event.dot && !info.compound) return `${where}: simple time takes no dotted rests`;
  // Compound time writes silence inside a dotted-quarter beat in eighth rests, never a quarter rest
  // (the usual convention: e.g. OpenLearn, Introduction to music theory, 4.2 Grouping rests).
  if (info.compound && event.duration === 'q' && !event.dot) return `${where}: compound time writes silence inside a beat in eighth rests`;
  const onset = onsets[i];
  const length = eventTicks(event);
  const groupStart = Math.floor(onset / info.group) * info.group;
  if (onset + length > groupStart + info.group) return `${where}: crosses the group at ${quartersText(groupStart + info.group)}`;
  const own = eventTicks({ ...event, dot: false });
  // A rest in a triplet starts on a third of its beat.
  if (event.triplet ? (onset % Q) % (Q / 3) !== 0 : (onset - groupStart) % own !== 0) return `${where}: starts off its own value`;
  // A dotted rest stands for a whole beat of compound time, so it starts on one.
  if (event.dot && onset % info.beat !== 0) return `${where}: a dotted rest starts on a beat`;
  // Two quarter rests on beats 1–2 or 3–4 of a 4/4 measure are a half rest. (In 3/4 they stay two, one per beat.)
  const next = measure[i + 1];
  const halfBar = info.group === 2 * Q && info.beat === Q;
  if (halfBar && next && isRest(next) && event.duration === 'q' && next.duration === 'q' && !event.dot && !next.dot
    && (onset - groupStart) === 0) return `${where}: with the next rest, one rest of ${quartersText(2 * Q)}`;
  return '';
}

/** A main beat that is wholly silent but written as several rests: one rest takes the beat (three eighth rests in 6/8 are one dotted quarter rest). */
function silentBeatProblems(measure: Measure, meter: Meter, onsets: number[], m: number): string[] {
  const info = METERS[meter];
  if (isMeasureRest(measure)) return [];
  const problems: string[] = [];
  for (let beat = 0; beat < info.measure; beat += info.beat) {
    const inside = measure.map((event, i) => ({ event, onset: onsets[i], end: onsets[i] + eventTicks(event) }))
      .filter(e => e.onset < beat + info.beat && e.end > beat);
    const exact = inside.length > 1 && inside.every(e => isRest(e.event) && e.onset >= beat && e.end <= beat + info.beat);
    const covered = inside.reduce((total, e) => total + (e.end - e.onset), 0) === info.beat;
    if (exact && covered) {
      problems.push(`measure ${m + 1}, beat ${beat / info.beat + 1}: a silent beat is one rest of ${quartersText(info.beat)}`);
    }
  }
  return problems;
}

/** What is wrong with the line, in words; empty when every measure fills its meter and every rest and tie is written well. */
export function lineProblems(line: RhythmLine): string[] {
  const problems: string[] = [];
  const placed = placeEvents(line);
  line.measures.forEach((measure, m) => {
    const pickup = !!line.pickup && m === 0;
    if (!fillsMeter(measure, line.meter, { pickup })) {
      problems.push(`measure ${m + 1}: ${quartersText(measureTicks(measure, line.meter))} in ${line.meter}`);
    }
    // A pickup is the notes that lead in: it starts with a note, so it is never silence.
    if (pickup && measure.length > 0 && isRest(measure[0])) problems.push('measure 1: a pickup starts with a note');
    const onsets = placed.filter(p => p.measure === m).map(p => p.onsetTicks);
    measure.forEach((_, i) => {
      const problem = restProblem(measure, line.meter, i, onsets);
      if (problem) problems.push(`measure ${m + 1}, ${problem}`);
    });
    problems.push(...silentBeatProblems(measure, line.meter, onsets, m));
  });
  problems.push(...tripletsOf(line).broken.map(p => `measure ${p.measure + 1}, value ${p.index + 1}: outside a whole triplet`));
  // A tie joins two notes of the same written pitch, wherever each is played on the neck
  // (B4 on the open 2nd string and on the 3rd string, fret 4); F♯ tied to G♭ is not a tie.
  placed.forEach(({ event, measure, index }, i) => {
    if (!tiedFrom(event)) return;
    const next = placed[i + 1]?.event;
    if (!next || isRest(next) || writtenKey(next) !== writtenKey(event as NoteEvent)) {
      problems.push(`measure ${measure + 1}, note ${index + 1}: a tie needs a next note of the same pitch`);
    }
  });
  return problems;
}

/** A triplet: three equal parts of one beat, or of two (three quarters in the time of a half). */
export interface Triplet {
  /** Its events, by their places in the line: three, or fewer when one lasts two parts. */
  flats: number[];
  /** What it fills, in ticks: a beat, or two. */
  ticks: number;
  /** All its notes under one beam, which needs no bracket over the 3. */
  joined: boolean;
}

/** The triplets of a line, in order, and the triplet values that do not make up a whole one. */
export function tripletsOf(line: RhythmLine): { triplets: Triplet[]; broken: PlacedEvent[] } {
  const { beat, compound } = METERS[line.meter];
  const triplets: Triplet[] = [];
  const broken: PlacedEvent[] = [];
  let open: PlacedEvent[] = [];
  const total = () => open.reduce((sum, p) => sum + p.lengthTicks, 0);
  const drop = () => { broken.push(...open); open = []; };
  for (const p of placeEvents(line)) {
    if (!p.event.triplet) { drop(); continue; }
    if (open.length && open[0].measure !== p.measure) drop();
    open.push(p);
    // It fills one beat as soon as it can; otherwise two, which start where a half note would.
    const { onsetTicks } = open[0];
    const ticks = total();
    if (compound || beat !== Q || onsetTicks % Q !== 0 || ticks > 2 * Q) { drop(); continue; }
    if (ticks !== Q && !(ticks === 2 * Q && onsetTicks % (2 * Q) === 0)) continue;
    const short = (e: RhythmEvent) => !isRest(e) && (e.duration === '8' || e.duration === '16');
    triplets.push({ flats: open.map(o => o.flat), ticks, joined: open.every(o => short(o.event)) });
    open = [];
  }
  drop();
  return { triplets, broken };
}

/** The syllables inside a beat of a quarter note, by its ticks: its quarters ("1 e & a") and its thirds ("1 trip let"). */
const INSIDE_BEAT: Record<number, Record<Language, string>> = {
  12: { pt: 'i', en: 'e' }, 24: { pt: 'e', en: '&' }, 36: { pt: 'a', en: 'a' },
  16: { pt: 'tri', en: 'trip' }, 32: { pt: 'pla', en: 'let' },
};

/**
 * The syllable counted at an onset (ticks into the measure): "1"…, or halfway
 * between counts "e" in Portuguese and "&" in English. Where a quarter note is
 * counted, sixteenths are "1 i e a" ("1 e & a") and triplets "1 tri pla"
 * ("1 trip let"); null off those grids. In ¢ the half is counted, so quarters
 * are "1 & 2 &" and eighths have no syllable (¢ material keeps to halves and
 * quarters).
 */
export function countSyllable(onsetTicks: number, meter: Meter, language: Language): string | null {
  const { count } = METERS[meter];
  if (onsetTicks % count === 0) return String(onsetTicks / count + 1);
  if (count === Q) return INSIDE_BEAT[onsetTicks % Q]?.[language] ?? null;
  if (onsetTicks % (count / 2) === 0) return language === 'pt' ? 'e' : '&';
  return null;
}

/** Whether an onset (ticks into the measure) falls on a main beat: every count in 4/4, 1 and 4 in 6/8, 1 and 2 in ¢. */
export const isMainBeat = (onsetTicks: number, meter: Meter) => onsetTicks % METERS[meter].beat === 0;

/**
 * The notes drawn under one beam, by their places in the line: eighths and
 * sixteenths (dotted or in triplets too) next to each other in one main beat
 * of their measure (a quarter, a dotted quarter in 6/8, a half in ¢), two or
 * more. A rest, a longer value or the next beat breaks the beam, as VexFlow's
 * beaming does for a full measure; a pickup is grouped by where it falls in
 * its measure.
 */
export function beamGroups(line: RhythmLine): number[][] {
  const { beat } = METERS[line.meter];
  const eighth = (p: PlacedEvent) => !isRest(p.event) && (p.event.duration === '8' || p.event.duration === '16');
  const groups: number[][] = [];
  let current: PlacedEvent[] = [];
  const close = () => {
    if (current.length > 1) groups.push(current.map(p => p.flat));
    current = [];
  };
  for (const p of placeEvents(line)) {
    const last = current[current.length - 1];
    if (!eighth(p)) { close(); continue; }
    if (last && (last.measure !== p.measure || Math.floor(last.onsetTicks / beat) !== Math.floor(p.onsetTicks / beat))) close();
    current.push(p);
  }
  close();
  return groups;
}

/** One syllable of a counted line. */
export interface CountMark {
  measure: number;
  /** Ticks into its measure. */
  onsetTicks: number;
  /** Ticks into the line. */
  startTicks: number;
  /** The same in quarter notes, for display. */
  onset: number;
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
    const first = events[0].onsetTicks;
    const end = events[events.length - 1].onsetTicks + events[events.length - 1].lengthTicks;
    const onsets = new Set<number>();
    for (let tick = 0; tick < end; tick += info.count) if (tick >= first) onsets.add(tick);
    for (const p of events) onsets.add(p.onsetTicks);
    for (const onset of [...onsets].sort((a, b) => a - b)) {
      const text = countSyllable(onset, line.meter, language);
      if (text === null) continue;
      const here = events.find(p => p.onsetTicks <= onset && onset < p.onsetTicks + p.lengthTicks)!;
      const before = placed[here.flat - 1];
      const attack = !isRest(here.event) && here.onsetTicks === onset && !(before && tiedFrom(before.event));
      marks.push({
        measure: m, onsetTicks: onset, startTicks: here.startTicks + onset - here.onsetTicks, onset: toQuarters(onset),
        text, silent: isRest(here.event), attack, flat: here.flat,
      });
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

/**
 * A count line as screen readers should say it, since they skip parentheses:
 * "1 (2) 3 4 | 1" becomes "1, 2 silent, 3, 4, bar line, 1" ("1, 2 em
 * silêncio, 3, 4, barra de compasso, 1"). In Portuguese the offbeat is said
 * "e do 2", as the explanations write it, since a bare "e" reads as the word
 * "and"; so are the other syllables of a beat. Given the line, each offbeat takes its beat from where it falls, so a
 * line that opens on one (a pickup on the "e" of 4) says "e do 4"; given only
 * the written count, an offbeat with no beat before it is a bare "e".
 */
export function spokenCounts(counts: string | RhythmLine, language: Language): string {
  const pt = language === 'pt';
  const bar = pt ? 'barra de compasso' : 'bar line';
  const say = (syllable: string, beat: string | null, silent: boolean) => {
    const said = /^\d+$/.test(syllable) ? syllable : pt ? (beat ? `${syllable} do ${beat}` : syllable) : syllable === '&' ? 'and' : syllable;
    return silent ? `${said} ${pt ? 'em silêncio' : 'silent'}` : said;
  };
  if (typeof counts !== 'string') {
    const { count } = METERS[counts.meter];
    const marks = countMarks(counts, language);
    return counts.measures.map((_, m) => marks.filter(k => k.measure === m)
      .map(k => say(k.text, String(Math.floor(k.onsetTicks / count) + 1), k.silent)).join(', ')).join(`, ${bar}, `);
  }
  let beat: string | null = null;
  return counts.trim().split(/\s+|\u2011/).map(token => {
    if (token === '|') {
      beat = null;
      return bar;
    }
    const syllable = token.replace(/[()\u201c\u201d]/g, '');
    if (/^\d+$/.test(syllable)) beat = syllable;
    return say(syllable, beat, token.startsWith('('));
  }).join(', ');
}

/** A syllable of a beat split in four or in three, which an eighth's count does not have. */
const SPLIT_BEAT: Record<Language, RegExp> = { pt: /^\(?(i|a|tri|pla)\)?$/, en: /^\(?(e|a|trip|let)\)?$/ };

/** Joins the syllables of a split beat: a hyphen that never ends a line, so "1-e-&-a" stays in one piece. */
const SAME_BEAT = '\u2011';

/**
 * A written count line for prose. Where a beat is split in four or in three,
 * its syllables are joined to its number, "1-i-e-a 2 (3)-e", so that they
 * read as one beat and never as words. Otherwise, in Portuguese, the offbeat
 * syllable is quoted, "1 “e” 2 (“e”)", so it does not read as the word "e" (and).
 */
export function proseCounts(text: string, language: Language): string {
  const tokens = text.split(' ');
  if (tokens.some(token => SPLIT_BEAT[language].test(token))) {
    // A number or a bar line stands apart, and so does what comes right after a bar line.
    return tokens.map((token, i) => (i === 0 ? '' : /^\(?\d|^\|/.test(token) || tokens[i - 1] === '|' ? ' ' : SAME_BEAT) + token).join('');
  }
  if (language !== 'pt') return text;
  return text.split(' ').map(token => token.replace(/^(\(?)e(\)?)$/, '$1“e”$2')).join(' ');
}

/** A note placed in time for playback: its sounding pitch, start and length. */
export interface TimedNote { midi: number; start: number; length: number }
/** A count click: its start, and 2 on a measure's first count, 1 on another main beat, 0 on another count. */
export interface TimedClick { start: number; level: 0 | 1 | 2 }

/** Rhythmic playback in ticks: one array of notes to pluck, and the clicks to count along. */
export interface RhythmTiming {
  /** Main beats per minute: quarter notes in 4/4, dotted quarters in 6/8, halves in ¢. */
  tempo: number;
  /** The main beat, in ticks. */
  beat: number;
  /** Everything, count-in included, in ticks. */
  length: number;
  /** The count-in before the first note, in ticks: one measure of clicks (more before a pickup). */
  countIn: number;
  notes: TimedNote[];
  clicks: TimedClick[];
}

/**
 * Where a moment of a swung line falls: the first half of each beat takes two
 * thirds of it and the second half one, so a pair of written eighths sounds as
 * a quarter and an eighth of a triplet. Triplets written out stay as they are.
 */
export function swungTick(tick: number): number {
  const into = tick % Q;
  return tick - into + (into <= Q / 2 ? (into * 4) / 3 : ((into + Q / 2) * 2) / 3);
}

/**
 * Where a moment of a line sounds, in ticks from its first event: swung by the beats of its measures where the line
 * is marked, and as written otherwise. A pickup may start between two beats, and then sounds a little after its
 * written place, as every "&" does.
 */
export function swingAt(line: RhythmLine): (tick: number) => number {
  if (!line.swing) return tick => tick;
  const from = placeEvents(line)[0]?.onsetTicks ?? 0;
  return tick => swungTick(tick + from) - from;
}

const clickLevel = (onsetTicks: number, meter: Meter): 0 | 1 | 2 =>
  (onsetTicks === 0 ? 2 : isMainBeat(onsetTicks, meter) ? 1 : 0);

/**
 * What a Listen button plays for a line, at `tempo` main beats a minute: one
 * pitch per attack, tied notes merged, rests silent. With `clicks`, a click on
 * every count, louder on main beats and loudest on each measure's first,
 * after a measure of clicks to count in (`countIn`, on with the clicks).
 */
export function lineSound(line: RhythmLine, options: { tempo?: number; clicks?: boolean; countIn?: boolean } = {}): RhythmTiming {
  const { tempo = 80, clicks = false, countIn = clicks } = options;
  const info = METERS[line.meter];
  const placed = placeEvents(line);
  // A pickup comes in on its own beat after the count-in measure, so the clicks keep the measure's shape.
  const lead = countIn ? info.measure + (placed[0]?.onsetTicks ?? 0) : 0;
  // A swung line starts and ends its notes on the swung beat, but for those of a triplet, which are thirds already.
  const swing = swingAt(line);
  const swung = (tick: number, i: number) => (placed[i]?.event.triplet ? tick : swing(tick));
  const notes: TimedNote[] = [];
  let held = false;
  placed.forEach((p, i) => {
    const { event } = p;
    const startTicks = swung(p.startTicks, i);
    const lengthTicks = swung(p.startTicks + p.lengthTicks, i + 1) - startTicks;
    if (isRest(event)) { held = false; return; }
    if (held) notes[notes.length - 1].length += lengthTicks;
    else notes.push({ midi: noteMidi(event), start: lead + startTicks, length: lengthTicks });
    held = !!event.tie;
  });
  const timed: TimedClick[] = [];
  if (clicks) {
    for (let tick = 0; tick < lead; tick += info.count) timed.push({ start: tick, level: clickLevel(tick % info.measure, line.meter) });
    for (const mark of countMarks(line, 'en')) {
      if (mark.onsetTicks % info.count === 0) timed.push({ start: lead + mark.startTicks, level: clickLevel(mark.onsetTicks, line.meter) });
    }
  }
  return { tempo, beat: info.beat, length: lead + lineTicks(line), countIn: lead, notes, clicks: timed };
}

/** A rhythm in seconds at its tempo, ready to schedule: the notes, the clicks and the whole length. */
export function timingInSeconds(rhythm: RhythmTiming): { notes: TimedNote[]; clicks: TimedClick[]; duration: number } {
  const seconds = (ticks: number) => (ticks * 60) / (rhythm.tempo * rhythm.beat);
  return {
    notes: rhythm.notes.map(n => ({ midi: n.midi, start: seconds(n.start), length: seconds(n.length) })),
    clicks: rhythm.clicks.map(c => ({ start: seconds(c.start), level: c.level })),
    duration: seconds(rhythm.length),
  };
}

/**
 * The tempo Listen plays each meter at, in its main beats a minute. Simple
 * meters go at 80 quarter notes; 6/8 at 60 dotted quarters, so its eighths
 * come a little faster than 4/4's but it is still felt in two; ¢ at 60 half
 * notes, which makes its quarter notes faster than C's (120 against 80): cut
 * time is for quick music, felt in two.
 */
export const LISTEN_TEMPO: Record<Meter, number> = { '4/4': 80, C: 80, '3/4': 80, '2/4': 80, '6/8': 60, '¢': 60 };

/** The playback schedule of a line in seconds at `tempo` main beats a minute: tied notes merged, rests silent. */
export function playbackSchedule(line: RhythmLine, tempo: number, options: { clicks?: boolean; countIn?: boolean } = {}) {
  return timingInSeconds(lineSound(line, { tempo, ...options }));
}

/** A rhythm written as text: values w h q 8 16, then d (dotted), t (triplet), r (rest), ~ (tied); measures split by "|". E.g. "q qr h | hd~ q", "8t 8tr 8t". */
export interface RhythmToken { duration: Duration; dot: boolean; triplet: boolean; rest: boolean; tie: boolean }

export function parseRhythm(text: string): RhythmToken[][] {
  return text.split('|').map((measure, m) => {
    const tokens = measure.trim().split(/\s+/).filter(Boolean);
    if (!tokens.length) throw new Error(`Rhythm "${text}" has an empty measure ${m + 1}`);
    return tokens.map(token => {
      const match = token.match(/^(w|h|q|8|16)(d?)(t?)(r?)(~?)$/);
      if (!match) throw new Error(`Unknown rhythm token "${token}"`);
      if (match[4] && match[5]) throw new Error(`Rhythm "${text}" ties a rest ("${token}")`);
      return { duration: match[1] as Duration, dot: !!match[2], triplet: !!match[3], rest: !!match[4], tie: !!match[5] };
    });
  });
}

/** A stable name for a rhythm: tokens joined by "." and measures by "_", e.g. "q.qr.h_hd~.q". */
export const rhythmId = (text: string) => parseRhythm(text)
  .map(measure => measure.map(t => `${t.duration}${t.dot ? 'd' : ''}${t.triplet ? 't' : ''}${t.rest ? 'r' : ''}${t.tie ? '~' : ''}`).join('.')).join('_');

/** Where a note is written: a place on the neck, or a written pitch for a rhythm-only line. */
export type NotePlace = { position: FretPosition; pitch?: string } | { position?: undefined; pitch: string };

/**
 * A line from a rhythm and the pitch of each attack, in order: a note tied
 * from the previous one keeps its pitch. `place` turns a written pitch into
 * where the note is written, e.g. its first-position place (with its pitch
 * too, where the spelling matters). `key` gives the line a key signature.
 */
export function buildLine(meter: Meter, rhythm: string, pitches: readonly string[],
  place: (pitch: string) => NotePlace = pitch => ({ pitch }), { pickup = false, key, swing = false }: { pickup?: boolean; key?: KeyId; swing?: boolean } = {}): RhythmLine {
  let next = 0;
  let tiedFrom: NotePlace | null = null;
  const measures = parseRhythm(rhythm).map(tokens => tokens.map((t): RhythmEvent => {
    const timed: Timed = { duration: t.duration, ...(t.dot && { dot: true }), ...(t.triplet && { triplet: true }) };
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
  return { meter, measures, ...(pickup ? { pickup: true } : {}), ...(key ? { key } : {}), ...(swing ? { swing: true } : {}) };
}
