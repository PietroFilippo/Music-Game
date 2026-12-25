import type { LoopClick, LoopPlan, LoopVoice } from '../audio/loop';
import { parseChord } from '../practice/pattern';
import { soundingMidi } from './guitar';
import type { KeyId } from './keys';
import { LETTERS, PITCH_CLASS, type Accidental, type LetterNote, type SpelledNote } from './notes';
import {
  eventTicks, isRest, METERS, noteMidi, parseRhythm, swungTick, type Measure, type Meter, type NoteEvent, type RhythmEvent, type RhythmLine,
} from './timing';

// A guitar chart: measures of melody, of slashes to strum or of written strums,
// with chord symbols above them and the signs that say which measure comes
// next (docs/ROADMAP.md, Module 6). The order they are played in, the chord at
// any moment and the sound all follow from the measures, so no answer of the
// chart topics is typed by hand.

/** A chord symbol over a measure, at a beat from 1. Written as the practice library writes them: "Amaj7", "D/F#", "N.C.". */
export interface ChartChord { symbol: string; beat: number }

/**
 * What a measure asks to play: a melody; slashes, a beat each, to strum as fits; a strummed rhythm, written with
 * slash heads; or the measure before it again (%).
 */
export type ChartContent = { notes: Measure } | { strums: Measure } | 'slashes' | 'same';

/** The jump written at the end of a measure: back to the start or to the segno, then on to the end, to Fine or to the coda. */
export interface Jump { to: 'start' | 'segno'; until: 'end' | 'fine' | 'coda' }

export interface ChartMeasure {
  chords: ChartChord[];
  content: ChartContent;
  /** A repeat opens before it. */
  start?: boolean;
  /** A repeat closes after it: how many times the passage is played in all. */
  end?: number;
  /** Under the bracket of these times through: [1] for a first ending. */
  ending?: number[];
  segno?: boolean;
  /** The coda starts here. */
  coda?: boolean;
  /** "To Coda" after it. */
  toCoda?: boolean;
  /** "Fine" after it. */
  fine?: boolean;
  jump?: Jump;
}

/** What is written on a measure besides its notes, for a question that rings one of them. */
export type ChartSign = 'start' | 'end' | 'ending' | 'segno' | 'coda' | 'toCoda' | 'fine' | 'jump' | 'same' | 'chord' | 'slashes' | 'strums';

export interface Chart {
  meter: Meter;
  key?: KeyId;
  swing?: boolean;
  measures: ChartMeasure[];
}

/** "G" over beat 1; "G D" one after another, two to a 4/4 measure; "G@1 D@4" at the beats given; "" for none, the last chord goes on. */
export function parseChords(text: string, meter: Meter): ChartChord[] {
  const symbols = text.trim().split(/\s+/).filter(Boolean);
  const beats = METERS[meter].measure / METERS[meter].beat;
  return symbols.map((token, i) => {
    const [symbol, beat] = token.split('@');
    return { symbol, beat: beat ? Number(beat) : 1 + (i * beats) / symbols.length };
  });
}

/** One measure of a chart, from its chords and its content. */
export const measure = (chords: string, content: ChartContent = 'slashes', signs: Omit<ChartMeasure, 'chords' | 'content'> = {}, meter: Meter = '4/4'): ChartMeasure =>
  ({ chords: parseChords(chords, meter), content, ...signs });

/** A strummed rhythm as text ("q q 8 8 q"), its attacks on the middle line as slash heads are. */
export function strums(rhythm: string): { strums: Measure } {
  return {
    strums: parseRhythm(rhythm)[0].map((t): RhythmEvent => {
      const timed = { duration: t.duration, ...(t.dot && { dot: true }), ...(t.triplet && { triplet: true }) };
      return t.rest ? { ...timed, rest: true } : { ...timed, pitch: 'b/4', ...(t.tie && { tie: true }) };
    }),
  };
}

const beatsIn = (meter: Meter) => METERS[meter].measure / METERS[meter].beat;

/** What a measure holds as it is played: a % is the measure before it. */
export function contentOf(chart: Chart, index: number): Exclude<ChartContent, 'same'> {
  const { content } = chart.measures[index];
  if (content !== 'same') return content;
  if (index === 0) throw new Error('A chart cannot start with a repeated measure');
  return contentOf(chart, index - 1);
}

/** The values of a measure as events: slashes are a quarter each, on the beats. */
export function eventsOf(chart: Chart, index: number): RhythmEvent[] {
  const content = contentOf(chart, index);
  if (content === 'slashes') return Array.from({ length: beatsIn(chart.meter) }, () => ({ duration: 'q' as const, pitch: 'b/4' }));
  return 'notes' in content ? content.notes : content.strums;
}

/** Where each value of a measure starts, in ticks. */
export function onsetsOf(events: readonly RhythmEvent[]): number[] {
  let at = 0;
  return events.map(event => { const onset = at; at += eventTicks(event); return onset; });
}

/** The chord symbols that sound in a measure: a % takes those of the measure it repeats. */
export function chordsOf(chart: Chart, index: number): ChartChord[] {
  const { chords, content } = chart.measures[index];
  return content === 'same' && !chords.length ? chordsOf(chart, index - 1) : chords;
}

/** The chord in force at a moment of a measure: the last symbol before it, however many measures back it was written. */
export function chordAt(chart: Chart, index: number, onsetTicks: number): string | null {
  const { beat } = METERS[chart.meter];
  for (let m = index; m >= 0; m--) {
    const before = chordsOf(chart, m).filter(c => m < index || (c.beat - 1) * beat <= onsetTicks);
    if (before.length) return before[before.length - 1].symbol;
  }
  return null;
}

/** A measure as it is reached: which one, and which time through its repeat. */
export interface Played { index: number; pass: number }

/**
 * The measures in the order they are played. A passage between repeat signs is
 * played as often as its closing sign says, each time through its own ending;
 * a repeat with no opening sign goes back to the start, or to the last repeat's
 * end. After D.C. or D.S. repeats are not taken again: the last ending is
 * played, and Fine and "To Coda", passed over until then, count. (`again`
 * takes them all once more, as a reader who does not know that would.)
 */
export function playOrder(chart: Chart, { again = false } = {}): Played[] {
  const { measures } = chart;
  const order: Played[] = [];
  let from = 0;
  let pass = 1;
  let jumped: Jump | null = null;
  /** The number of the last ending in the row of endings a measure belongs to. */
  const lastEnding = (i: number) => {
    let first = i;
    let last = i;
    while (measures[first - 1]?.ending) first--;
    while (measures[last + 1]?.ending) last++;
    return Math.max(...measures.slice(first, last + 1).flatMap(m => m.ending ?? []));
  };
  for (let i = 0; i < measures.length;) {
    const m = measures[i];
    if (order.length > 400) throw new Error('A chart that never ends');
    if (m.start && from !== i) { from = i; pass = 1; }
    const once = !!jumped && !again;
    if (m.ending && !m.ending.includes(once ? lastEnding(i) : pass)) { i++; continue; }
    order.push({ index: i, pass: once ? 1 : pass });
    if (jumped?.until === 'fine' && m.fine) break;
    if (jumped?.until === 'coda' && m.toCoda) {
      i = measures.findIndex(c => c.coda);
      continue;
    }
    if (m.end && !once && pass < m.end) { pass++; i = from; continue; }
    if (m.jump && !jumped) {
      jumped = m.jump;
      i = m.jump.to === 'start' ? 0 : measures.findIndex(c => c.segno);
      from = i;
      pass = 1;
      continue;
    }
    i++;
    // Past the end of a repeat, or its last ending, the next one starts here.
    if (m.end || (m.ending && !measures[i]?.ending)) { from = i; pass = 1; }
  }
  return order;
}

/** What is wrong with a chart, in words; empty when it can be read and played to its end. */
export function chartProblems(chart: Chart): string[] {
  const problems: string[] = [];
  const { measures } = chart;
  const count = (has: (m: ChartMeasure) => unknown) => measures.filter(has).length;
  measures.forEach((m, i) => {
    const where = `measure ${i + 1}`;
    if (m.content !== 'slashes' && m.content !== 'same') {
      const events = 'notes' in m.content ? m.content.notes : m.content.strums;
      const length = events.reduce((sum, e) => sum + eventTicks(e), 0);
      if (length !== METERS[chart.meter].measure) problems.push(`${where}: ${length} ticks in ${chart.meter}`);
    }
    if (m.content === 'same' && (i === 0 || m.start || m.ending)) problems.push(`${where}: a % needs the measure before it in the same passage`);
    // Where strums are written out, a new chord is struck: its symbol stands over a strum or a rest, over the one that is
    // pushed ahead of the bar line too, and never inside a value or over one that is only held. (Under a melody's held
    // note the chord may change: someone else plays it.)
    if (typeof m.content === 'object' && 'strums' in m.content) {
      const events = m.content.strums;
      const onsets = onsetsOf(events);
      const before = i > 0 ? eventsOf(chart, i - 1) : [];
      for (const { symbol, beat } of m.chords) {
        const tick = (beat - 1) * METERS[chart.meter].beat;
        const over = onsets.filter(onset => onset <= tick).length - 1;
        if (isRest(events[over])) continue;
        const previous = over > 0 ? events[over - 1] : before[before.length - 1];
        if (onsets[over] !== tick || (previous && !isRest(previous) && previous.tie)) problems.push(`${where}: ${symbol} over a strum held from before`);
      }
    }
    // A reader who comes back here must find a chord.
    if ((i === 0 || m.start || m.segno || m.coda || m.ending) && m.chords[0]?.beat !== 1 && measures.some(c => c.chords.length)) problems.push(`${where}: no chord where a passage starts`);
    if (m.jump && i < measures.length - 1 && m.jump.until !== 'coda') problems.push(`${where}: nothing after ${jumpText(m.jump)} is ever played`);
  });
  if (count(m => m.segno) !== (measures.some(m => m.jump?.to === 'segno') ? 1 : 0)) problems.push('a segno and a D.S. go together');
  const coda = measures.some(m => m.jump?.until === 'coda') ? 1 : 0;
  if (count(m => m.coda) !== coda || count(m => m.toCoda) !== coda) problems.push('a coda, a "To Coda" and an "al Coda" go together');
  if (count(m => m.fine) !== (measures.some(m => m.jump?.until === 'fine') ? 1 : 0)) problems.push('a Fine and an "al Fine" go together');
  // Without a place to jump to there is no order to follow.
  if (problems.some(problem => problem.includes('go together'))) return problems;
  const played = new Set(playOrder(chart).map(p => p.index));
  measures.forEach((_, i) => { if (!played.has(i)) problems.push(`measure ${i + 1} is never played`); });
  return problems;
}

/** A jump as charts print it, the same in every language: "D.S. al Coda". */
export const jumpText = ({ to, until }: Jump) => `${to === 'start' ? 'D.C.' : 'D.S.'}${until === 'end' ? '' : until === 'fine' ? ' al Fine' : ' al Coda'}`;

/** The chart's notes as a line of music, whole rests where there are none, for the signs its key asks for. */
export const chartLine = (chart: Chart): RhythmLine => ({
  meter: chart.meter,
  key: chart.key ?? 'C',
  measures: chart.measures.map(({ content }): Measure => (typeof content === 'object' && 'notes' in content ? content.notes : [{ duration: 'w', rest: true }])),
});

// Chords ---------------------------------------------------------------------------

/** A way to play each chord the charts use, 6th string first. */
export const VOICINGS: Record<string, string> = {
  C: 'x32010', D: 'xx0232', E: '022100', F: '133211', G: '320003', A: 'x02220', B: 'x24442', Bb: 'x13331',
  Am: 'x02210', Bm: 'x24432', Cm: 'x35543', Dm: 'xx0231', Em: '022000', 'F#m': '244222', 'C#m': 'x46654', Gm: '355333',
  C7: 'x32310', D7: 'xx0212', E7: '020100', G7: '320001', A7: 'x02020', B7: 'x21202', F7: '131211',
  Am7: 'x02010', Bm7: 'x20202', Dm7: 'xx0211', Em7: '020000', 'F#m7': '242222', Gm7: '353333',
  Cmaj7: 'x32000', Dmaj7: 'xx0222', Fmaj7: 'xx3210', Gmaj7: '320002', Amaj7: 'x02120', Bbmaj7: 'x13231',
  'C/E': '032010', 'C/G': '332010', 'C/B': 'x2x010', 'D/F#': '200232', 'D/A': 'x00232', 'G/B': 'x20003', 'G/D': 'xx0003', 'Am/G': '302210', 'Am/C': 'x32210',
  'A/C#': 'x42220', 'A/E': '002220', 'E/G#': '422100', 'F/A': 'x03211', 'F/C': 'x33211', 'Dm/C': 'x30231', 'Em/B': 'x22000', 'Dm/F': '100231',
  E5: '022xxx', A5: 'x022xx', G5: '355xxx', D5: 'xx023x',
};

const QUALITIES: Record<string, number[]> = { '5': [0, 7], '': [0, 4, 7], m: [0, 3, 7], '7': [0, 4, 7, 10], m7: [0, 3, 7, 10], maj7: [0, 4, 7, 11] };

const spelledFrom = (name: string): SpelledNote => ({ letter: name[0] as LetterNote, accidental: name.slice(1) as Accidental });
export const pitchClassOf = ({ letter, accidental }: SpelledNote) => (PITCH_CLASS[letter] + (accidental === '#' ? 1 : accidental === 'b' ? 11 : 0)) % 12;

export interface ParsedChord {
  root: SpelledNote;
  /** What follows the root: "m", "7", "maj7", "5"… */
  quality: string;
  /** The note after the slash, which the chord stands on; its root without one. */
  bass: SpelledNote;
  /** The pitch classes of its tones, from the root. */
  tones: number[];
}

/** A chord symbol taken apart. "N.C." is no chord and throws. */
export function parseSymbol(symbol: string): ParsedChord {
  const match = symbol.match(/^([A-G][#b]?)(m7|maj7|m|7|5|)(?:\/([A-G][#b]?))?$/);
  if (!match) throw new Error(`Unknown chord "${symbol}"`);
  const root = spelledFrom(match[1]);
  return { root, quality: match[2], bass: match[3] ? spelledFrom(match[3]) : root, tones: QUALITIES[match[2]].map(semitones => (pitchClassOf(root) + semitones) % 12) };
}

/** The tones of a triad or seventh chord with their names: C, E, G for "C". */
export function spelledTones(symbol: string): SpelledNote[] {
  const { root, tones } = parseSymbol(symbol);
  const from = LETTERS.indexOf(root.letter);
  return tones.map((tone, i) => {
    // A power chord has no third: its second tone is the fifth.
    const letter = LETTERS[(from + (tones.length === 2 ? 4 : 2) * i) % 7];
    const off = (tone - PITCH_CLASS[letter] + 12) % 12;
    return { letter, accidental: (off === 1 ? '#' : off === 11 ? 'b' : '') as Accidental };
  });
}

// Sound ------------------------------------------------------------------------------

/** The time between the strings of a strum, in seconds. */
const STRUM = 0.012;
const MELODY_GAIN = 0.26;
const STRUM_GAIN = 0.11;
/** Chords under a melody stay behind it. */
const UNDER_GAIN = 0.05;

/** A chord strummed at a moment, held until the next one. */
function strumVoices(symbol: string | null, tick: number, ticks: number, gain: number): LoopVoice[] {
  if (!symbol || symbol === 'N.C.') return [];
  const chart = VOICINGS[symbol];
  if (!chart) throw new Error(`No voicing for "${symbol}"`);
  return parseChord(chart).map((note, i) => ({ tick, ticks, midi: soundingMidi(note), gain, tone: 'open', delay: i * STRUM }));
}

export interface ChartSound {
  plan: LoopPlan;
  /** The measure at each lap of the measure's length: the order they are played in. */
  order: Played[];
}

/**
 * What a chart sounds like from its first measure to its last, in the order
 * they are played: the melody with its chords strummed behind it, a strum on
 * every slash, or the strums as written. `order` follows it on the page.
 */
export function chartSound(chart: Chart, order: Played[] = playOrder(chart)): ChartSound {
  const { measure: length, beat } = METERS[chart.meter];
  const voices: LoopVoice[] = [];
  const clicks: LoopClick[] = [];
  let held: LoopVoice[] = [];
  order.forEach(({ index }, k) => {
    const at = k * length;
    const swung = (tick: number, event?: RhythmEvent) => at + (chart.swing && !event?.triplet ? swungTick(tick) : tick);
    const content = contentOf(chart, index);
    const events = eventsOf(chart, index);
    const onsets = onsetsOf(events);
    const melody = typeof content === 'object' && 'notes' in content;
    if (melody) {
      const symbols = chordsOf(chart, index);
      const starts = symbols.map(c => (c.beat - 1) * beat);
      if (starts[0] !== 0) { starts.unshift(0); }
      starts.forEach((start, i) => voices.push(...strumVoices(chordAt(chart, index, start), at + start, (starts[i + 1] ?? length) - start, UNDER_GAIN)));
    }
    events.forEach((event, i) => {
      if (isRest(event)) { held = []; return; }
      const start = swung(onsets[i], event);
      const ticks = swung(onsets[i] + eventTicks(event), events[i + 1]) - start;
      // A note tied over goes on: every string of a strum, or the one note.
      if (held.length) held.forEach(voice => { voice.ticks += ticks; });
      const now = held.length ? held : melody
        ? [{ tick: start, ticks, midi: noteMidi(event), gain: MELODY_GAIN, tone: 'open' as const }]
        : strumVoices(chordAt(chart, index, onsets[i]), start, ticks, STRUM_GAIN);
      if (!held.length) voices.push(...now);
      held = (event as NoteEvent).tie ? now : [];
    });
    for (let b = 0; b * beat < length; b++) clicks.push({ tick: at + b * beat, level: b === 0 ? 2 : 1 });
  });
  return {
    order,
    plan: {
      beat, length: order.length * length, voices, clicks,
      countIn: { length, clicks: Array.from({ length: length / beat }, (_, b) => ({ tick: b * beat, level: b === 0 ? 2 : 1 })) },
    },
  };
}

/** The pitch of the lowest string a voicing plays, for checking what a slash chord stands on. */
export const bassOf = (symbol: string): number => Math.min(...parseChord(VOICINGS[symbol]).map(soundingMidi));
