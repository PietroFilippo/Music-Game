import { shuffle } from '../../music/theory';
import { isRest, lineSound, parseRhythm, placeEvents, rhythmId, timingInSeconds, type PlacedEvent, type RhythmLine } from '../../music/timing';
import type { Language } from '../../types';
import type { Choice, Copy, ModuleTwoQuestion as Question } from '../fretboard/model';
import {
  atCount, countChoiceBank, countedDrawing, countingSound, COUNTING_TEMPO, countLineChoices, explainWithCounts, HALF, positionChoices,
  positionValue, assignWindows, questionDrawing, readingLine, rhythmInWords, walkLine, type Misreading, type Read,
} from './counting';

// Topic 4, Counting Eighths (docs/ROADMAP.md, Module 5). 4/4 lines of
// first-position notes on the staff alone, with eighth notes beamed in pairs
// per beat and eighth rests. Answers come from the timing model.

const Q = HALF * 2;

export interface RingItem {
  rhythm: string;
  pitches: readonly string[];
  /** The ringed note, by its place in the line from 1. */
  ring: number;
}

/**
 * "On which count does the ringed note start?": the ringed note falls on
 * each of "1 e" to "4 e" three times, in one or two measures. Eighth pairs,
 * eighth rests and half notes before it keep counting each value as one beat
 * from working, and an eighth rest before the ring keeps skipping it from
 * working; neither the ring's place nor the line's length gives the answer.
 */
export const EIGHTH_RING_LINES: readonly RingItem[] = [
  // 1 e
  { rhythm: '8r 8 q h', pitches: ['e/4', 'g/4', 'c/5'], ring: 2 },
  { rhythm: 'q q h | 8 8 8 8 h', pitches: ['c/4', 'd/4', 'e/4', 'g/4', 'f/4', 'e/4', 'd/4', 'c/4'], ring: 5 },
  { rhythm: 'w | 8r 8 h q', pitches: ['g/4', 'a/4', 'b/4', 'c/5'], ring: 3 },
  // 2
  { rhythm: '8r 8 8 8 h', pitches: ['d/4', 'e/4', 'f/4', 'g/4'], ring: 3 },
  { rhythm: '8 8r q h', pitches: ['a/4', 'g/4', 'e/4'], ring: 3 },
  { rhythm: 'h h | 8r 8 q h', pitches: ['g/4', 'e/4', 'c/4', 'd/4', 'e/4'], ring: 5 },
  // 2 e
  { rhythm: 'q 8 8 h', pitches: ['c/4', 'e/4', 'g/4', 'c/5'], ring: 3 },
  { rhythm: '8 8 8 8 h', pitches: ['e/4', 'f/4', 'g/4', 'a/4', 'b/4'], ring: 4 },
  { rhythm: 'h hr | q 8r 8 h', pitches: ['b/3', 'c/4', 'd/4', 'e/4'], ring: 5 },
  // 3
  { rhythm: 'hr 8 8 q', pitches: ['a/4', 'b/4', 'c/5'], ring: 2 },
  { rhythm: '8r 8 q q q', pitches: ['g/4', 'a/4', 'b/4', 'g/4'], ring: 4 },
  { rhythm: 'w | 8r 8 8r 8 h', pitches: ['e/4', 'g/4', 'a/4', 'c/5'], ring: 6 },
  // 3 e
  { rhythm: 'h 8 8 q', pitches: ['d/4', 'f/4', 'a/4', 'f/4'], ring: 3 },
  { rhythm: 'q qr 8 8 q', pitches: ['c/4', 'g/4', 'f/4', 'e/4'], ring: 4 },
  { rhythm: 'q 8 8 h | h 8r 8 q', pitches: ['g/4', 'a/4', 'b/4', 'c/5', 'b/4', 'a/4', 'g/4'], ring: 7 },
  // 4
  { rhythm: 'q 8 8 q q', pitches: ['a/3', 'b/3', 'c/4', 'd/4', 'e/4'], ring: 5 },
  { rhythm: 'hr 8r 8 q', pitches: ['c/5', 'a/4'], ring: 4 },
  { rhythm: '8 8 8r 8 q q | w', pitches: ['g/4', 'f/4', 'd/4', 'c/4', 'd/4', 'e/4'], ring: 6 },
  // 4 e
  { rhythm: 'h q 8 8', pitches: ['c/5', 'a/4', 'g/4', 'a/4'], ring: 4 },
  { rhythm: 'q 8 8 q 8r 8', pitches: ['e/4', 'g/4', 'e/4', 'c/4', 'd/4'], ring: 6 },
  { rhythm: 'w | h q 8r 8', pitches: ['b/4', 'g/4', 'e/4', 'g/4'], ring: 5 },
];

export interface LineItem {
  rhythm: string;
  pitches: readonly string[];
}

/** "Choose the count": eighths in pairs and alone, eighth rests on the beat and on the "e", one or two measures. */
export const EIGHTH_COUNT_LINES: readonly LineItem[] = [
  { rhythm: 'q 8 8 h', pitches: ['e/4', 'g/4', 'a/4', 'g/4'] },
  { rhythm: '8 8 q 8 8 q', pitches: ['c/4', 'd/4', 'e/4', 'f/4', 'g/4', 'e/4'] },
  { rhythm: '8r 8 q h', pitches: ['g/4', 'a/4', 'b/4'] },
  { rhythm: 'q 8 8r h', pitches: ['d/4', 'f/4', 'a/4'] },
  { rhythm: '8 8 8 8 q qr', pitches: ['e/4', 'f/4', 'g/4', 'a/4', 'g/4'] },
  { rhythm: 'h 8 8 8r 8', pitches: ['c/5', 'b/4', 'a/4', 'g/4'] },
  { rhythm: 'qr 8 8 8r 8 q', pitches: ['b/3', 'c/4', 'd/4', 'e/4'] },
  { rhythm: '8 8r 8 8r h', pitches: ['g/4', 'g/4', 'e/4'] },
  { rhythm: 'q 8r 8 q 8r 8', pitches: ['a/4', 'c/5', 'b/4', 'g/4'] },
  { rhythm: '8 8 h 8 8', pitches: ['e/4', 'g/4', 'c/5', 'b/4', 'a/4'] },
  { rhythm: 'hr 8 8 q', pitches: ['d/4', 'e/4', 'f/4'] },
  { rhythm: '8r 8 8r 8 h', pitches: ['c/4', 'e/4', 'g/4'] },
  { rhythm: 'q 8 8 qr 8 8', pitches: ['a/3', 'c/4', 'e/4', 'd/4', 'c/4'] },
  { rhythm: 'h q 8r 8', pitches: ['g/4', 'e/4', 'c/4'] },
  { rhythm: 'w | 8 8 q hr', pitches: ['c/4', 'e/4', 'd/4', 'c/4'] },
  { rhythm: 'q 8 8 h | 8r 8 q h', pitches: ['g/4', 'a/4', 'b/4', 'c/5', 'g/4', 'e/4', 'c/4'] },
];

/** A rhythm to hear and four ways to write it: the right one first, then rhythms a listener could take it for. */
export interface HearItem {
  rhythms: readonly [string, string, string, string];
  /** Every note of every choice on this written pitch, so the contour gives nothing away. */
  pitch: string;
}

/**
 * "Listen: which rhythm is it?": the right measure and three that sound
 * different but close: a pair of eighths on another beat, the rest and the
 * note of an eighth pair swapped, a pair played as a quarter or a quarter
 * split in two. One wrong choice is a step from another wrong choice rather
 * than from the right one, so the drawing most like the other three is not
 * the answer. No two choices start their notes at the same moments.
 */
export const EIGHTH_HEAR_ITEMS: readonly HearItem[] = [
  { rhythms: ['q 8 8 h', '8 8 q h', '8 8 q q q', 'q q h'], pitch: 'g/4' },
  { rhythms: ['8 8 q 8 8 q', 'q 8 8 8 8 q', 'q 8 8 q q', '8 8 q q q'], pitch: 'b/4' },
  { rhythms: ['8r 8 q h', '8 8r q h', '8 8r 8 8 h', 'qr q h'], pitch: 'a/4' },
  { rhythms: ['h 8 8 q', 'h q 8 8', 'q q q 8 8', '8 8 h q'], pitch: 'e/4' },
  { rhythms: ['q 8r 8 h', 'q 8 8r h', 'q 8 8r q q', 'q qr h'], pitch: 'c/5' },
  { rhythms: ['q q h', 'q 8 8 h', '8 8 8 8 h', 'q q q q'], pitch: 'g/4' },
  { rhythms: ['q q 8 8 q', 'q q q 8 8', 'h q 8 8', 'q 8 8 q q'], pitch: 'b/4' },
  { rhythms: ['8 8r 8 8r h', '8r 8 8r 8 h', '8 8r 8 8r q q', '8 8 8 8 h'], pitch: 'a/4' },
  { rhythms: ['hr 8 8 q', 'hr q 8 8', 'hr q q', 'hr q 8r 8'], pitch: 'g/4' },
  { rhythms: ['qr q h', '8r 8 q h', '8r 8 q q q', 'q q h'], pitch: 'e/4' },
  { rhythms: ['h q 8r 8', 'h q 8 8r', 'h qr 8 8r', 'h h'], pitch: 'b/4' },
  { rhythms: ['qr 8 8 h', 'qr q h', 'qr q q q', '8 8 qr h'], pitch: 'c/5' },
  { rhythms: ['8 8 h 8 8', '8 8 h q', 'q h q', 'q h 8 8'], pitch: 'a/4' },
  { rhythms: ['8r 8 8r 8 q q', '8 8r 8 8r q q', '8r 8 q q q', '8 8 8 8 q q'], pitch: 'g/4' },
];

/** What a question asks about, so a deck shows each line once: IDs look like `on-q.8.8.h-3`. */
export const countingSubject = (questionId: string) => questionId.split('-')[1];

/** How many notes a rhythm picks: a note tied from the one before is not picked again. */
export const attacksIn = (rhythm: string) => parseRhythm(rhythm).flat()
  .filter((token, i, all) => !token.rest && !(i > 0 && all[i - 1].tie)).length;

/** A rhythm on one written pitch, for listening: every attack the same note. */
export const onePitchLine = (rhythm: string, pitch: string): RhythmLine =>
  readingLine(rhythm, Array<string>(attacksIn(rhythm)).fill(pitch));

// Onset misreadings: where a learner who misreads the values before the ring would put it, in ticks into its measure.
const before = (line: RhythmLine, ring: number) => {
  const placed = placeEvents(line);
  return placed.filter(p => p.measure === placed[ring].measure && p.index < placed[ring].index);
};
export const onsetMisreadings: Record<string, (earlier: PlacedEvent[]) => number> = {
  'every value as one beat': earlier => earlier.length * Q,
  'eighth rests skipped': earlier => earlier.reduce((sum, p) => sum + (isRest(p.event) && p.event.duration === '8' ? 0 : p.lengthTicks), 0),
  'rests skipped': earlier => earlier.reduce((sum, p) => sum + (isRest(p.event) ? 0 : p.lengthTicks), 0),
  'eighths as quarters': earlier => earlier.reduce((sum, p) => sum + (p.event.duration === '8' ? Q : p.lengthTicks), 0),
};

/** Misreadings of a measure of eighths, for count choices. */
const swap = (values: Read[], i: number) => [...values.slice(0, i), values[i + 1], values[i], ...values.slice(i + 2)];
const startsOf = (values: Read[]) => values.reduce<number[]>((all, _, i) => [...all, i === 0 ? 0 : all[i - 1] + values[i - 1].ticks], []);
export const EIGHTH_MISREADINGS: Misreading[] = [
  // Every eighth, note or rest, counted as a whole beat.
  values => (values.some(v => v.duration === '8') ? [values.map(v => (v.duration === '8' ? { ...v, ticks: Q } : v))] : []),
  // A rest read as a note.
  values => values.flatMap((v, i) => (v.rest ? [values.map((w, k) => (k === i ? { ...w, rest: false } : w))] : [])),
  // A flagged eighth (no other eighth note in its beat) read as a rest, or a tied note heard as silence: a note
  // beamed to another never looks like a rest, so that misreading is not offered.
  values => {
    const starts = startsOf(values);
    const beat = (i: number) => Math.floor(starts[i] / Q);
    const flagged = (i: number) => values[i].duration === '8' && !values[i].dot
      && !values.some((w, k) => k !== i && !w.rest && w.duration === '8' && beat(k) === beat(i));
    const tiedTo = (i: number) => i > 0 && values[i - 1].tie;
    return values.flatMap((v, i) => (!v.rest && (flagged(i) || tiedTo(i)) ? [values.map((w, k) => (k === i ? { ...w, rest: true } : w))] : []));
  },
  // The rest and the note of a beat's eighth pair in each other's place: "1 (e)" read as "(1) e".
  values => values.flatMap((v, i) => (v.duration === '8' && values[i + 1]?.duration === '8' && v.rest !== values[i + 1].rest
    && startsOf(values)[i] % Q === 0 ? [swap(values, i)] : [])),
  // A beat's eighth pair read before or after its neighbor (a value of whole beats): the "e" after the wrong number.
  values => {
    const starts = startsOf(values);
    const wholeBeats = (v: Read | undefined) => !!v && v.ticks >= Q && v.ticks % Q === 0;
    return values.flatMap((v, i) => {
      if (v.duration !== '8' || values[i + 1]?.duration !== '8' || starts[i] % Q !== 0) return [];
      const pair = values.slice(i, i + 2);
      const out: Read[][] = [];
      if (wholeBeats(values[i - 1])) out.push([...values.slice(0, i - 1), ...pair, values[i - 1], ...values.slice(i + 2)]);
      if (wholeBeats(values[i + 2])) out.push([...values.slice(0, i), values[i + 2], ...pair, ...values.slice(i + 3)]);
      return out;
    });
  },
  // An eighth rest read as a quarter rest.
  values => values.flatMap((v, i) => (v.rest && v.duration === '8' ? [values.map((w, k) => (k === i ? { ...w, ticks: Q } : w))] : [])),
];

let countBank: string[][][][] | undefined;
const eighthCountBank = () => (countBank ??= countChoiceBank(
  EIGHTH_COUNT_LINES.map(item => readingLine(item.rhythm, item.pitches)), EIGHTH_MISREADINGS,
));

export function eighthQuestions(c: Copy): Question[][] {
  const { text, language } = c;
  const lang: Language = language;

  const lines = EIGHTH_RING_LINES.map(item => readingLine(item.rhythm, item.pitches));
  const targets = EIGHTH_RING_LINES.map((item, i) => placeEvents(lines[i])[item.ring - 1]);
  const windows = assignWindows(targets.map(t => t.onsetTicks),
    EIGHTH_RING_LINES.map((item, i) => Object.values(onsetMisreadings).map(f => f(before(lines[i], item.ring - 1)))));
  const ringed = EIGHTH_RING_LINES.map((item, i): Question => {
    const line = lines[i];
    const ring = item.ring - 1;
    const target = targets[i];
    if (isRest(target.event)) throw new Error(`${item.rhythm}: value ${item.ring} is a rest`);
    const start = windows[i];
    const where = line.measures.length > 1
      ? text(`${atCount(target.onsetTicks, lang)} do compasso ${target.measure + 1}`, `${atCount(target.onsetTicks, lang)} of measure ${target.measure + 1}`)
      : atCount(target.onsetTicks, lang);
    return {
      id: `on-${rhythmId(item.rhythm)}-${item.ring}`,
      prompt: text('Em que contagem do seu compasso começa a nota circulada?', 'On which count of its measure does the ringed note start?'),
      answer: {
        kind: 'choice', visual: questionDrawing(line, lang, { highlight: ring }),
        choices: positionChoices(start, lang), correct: positionValue(target.onsetTicks),
      },
      ...explainWithCounts(line, lang, walkLine(line, lang), text(`A nota circulada começa ${where}.`, `The ringed note starts ${where}.`)),
      feedbackVisual: countedDrawing(line, lang, ring),
      sound: countingSound(line),
      timeScale: 1.5,
    };
  });

  const bank = eighthCountBank();
  const counted = EIGHTH_COUNT_LINES.map((item, i): Question => {
    const line = readingLine(item.rhythm, item.pitches);
    const { choices, correct } = countLineChoices(bank[i], lang);
    return {
      id: `count-${rhythmId(item.rhythm)}`,
      prompt: text(
        'Qual contagem corresponde à partitura? Cada tempo é escrito, entre parênteses se estiver em silêncio, e o “e” só onde algo começa.',
        'Which count matches the music? Every beat is written, in parentheses when silent, and the “&” only where something starts.',
      ),
      answer: { kind: 'choice', visual: questionDrawing(line, lang), choices: shuffle(choices), correct },
      ...explainWithCounts(line, lang, walkLine(line, lang)),
      feedbackVisual: countedDrawing(line, lang),
      sound: countingSound(line),
      timeScale: line.measures.length > 1 ? 2.5 : 2,
    };
  });

  const heard = EIGHTH_HEAR_ITEMS.map(item => hearQuestion(c, item, {
    prompt: text('Ouça o ritmo e escolha como ele é escrito.', 'Listen to the rhythm and pick how it is written.'),
    lead: text('Você ouviu:', 'You heard:'),
  }));

  return [ringed, counted, heard];
}

/**
 * A "listen and pick the notation" question: Listen in the question area
 * plays the right rhythm on one note after a measure of clicks; the four
 * choices are drawn, named by their rhythm in words. Shared with Dots and Ties.
 */
export function hearQuestion(c: Copy, item: HearItem, words: { prompt: string; lead: string; after?: string }): Question {
  const { text, language } = c;
  const lines = item.rhythms.map(r => onePitchLine(r, item.pitch));
  const [right] = lines;
  const choices: Choice[] = lines.map((line, i) => ({ value: rhythmId(item.rhythms[i]), label: rhythmInWords(line, language), notation: line }));
  return {
    id: `hear-${rhythmId(item.rhythms[0])}`,
    prompt: words.prompt,
    answer: {
      kind: 'choice',
      visual: {
        kind: 'listen', rhythm: lineSound(right, { tempo: COUNTING_TEMPO, clicks: true }),
        label: text('Um compasso em 4/4, numa nota só, depois de um compasso de cliques para contar.',
          'One measure of 4/4 on a single note, after a measure of clicks to count you in.'),
      },
      choices: shuffle(choices),
      correct: choices[0].value,
    },
    ...explainWithCounts(right, language, `${words.lead} ${walkLine(right, language, false)}`, words.after),
    feedbackVisual: countedDrawing(right, language),
    sound: countingSound(right),
    // Four drawings to compare take half again the base time, and hearing the measure twice (each time
    // after a measure of clicks) is added at every difficulty.
    timeScale: 1.5,
    extraSeconds: Math.round(2 * timingInSeconds(lineSound(right, { tempo: COUNTING_TEMPO, clicks: true })).duration),
  };
}
