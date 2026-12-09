import { beatsText, valueName } from '../../music/rhythm';
import { describeLine } from '../../music/staff-place';
import { shuffle } from '../../music/theory';
import {
  buildLine, countLine, DURATION_TICKS, isRest, lineSound, METERS, placeEvents, proseCounts, rhythmId, spokenCounts, TICKS_PER_QUARTER,
  toQuarters, type Duration, type PlacedEvent, type RhythmLine,
} from '../../music/timing';
import type { Language } from '../../types';
import type { Choice, Copy, ModuleTwoQuestion as Question, QuestionSound, QuestionVisual } from '../fretboard/model';
import { firstPositionOf } from './common';

// Topic 3, Rests (docs/ROADMAP.md, Module 5). Every line is in 4/4 and every
// note sits in first position, as Phase 1 taught; the staff is drawn alone.
// Answers come from the timing model (src/music/timing.ts), never typed here.

const Q = TICKS_PER_QUARTER;

/** A 4/4 line of first-position notes: a rhythm (see parseRhythm) and the pitch of each attack. */
export const restLine = (rhythm: string, pitches: readonly string[]): RhythmLine =>
  buildLine('4/4', rhythm, pitches, key => ({ position: firstPositionOf(key)[0] }));

/** Rests are heard against a soft click on every count, at 80 quarter notes a minute. */
export const RESTS_TEMPO = 80;
/** What Listen plays for a line: a measure of clicks to count in, then the rhythm with a click on every beat. */
export const restSound = (line: RhythmLine): QuestionSound => ({ rhythm: lineSound(line, { tempo: RESTS_TEMPO, clicks: true }) });

interface Item {
  rhythm: string;
  pitches: readonly string[];
  /** The ringed note or rest, or the value behind the "?" box, by its place in the line from 1. */
  ring?: number;
}

/**
 * "On which beat does the ringed note start?" Whole beats only: an eighth
 * rest always follows an eighth note on a beat, so the next note starts on a
 * beat. Beat 1 is only ever the first note of a second measure, so second
 * measures also open with rests, and their first note falls on any beat:
 * neither the number of measures nor the ring's place gives the answer. A
 * half value or an eighth pair before the ring keeps counting each symbol as
 * one beat from working, and the rests before beats 3 and 4 are never a lone
 * quarter rest or an eighth rest after a note, so neither counting each rest
 * as one beat nor skipping rests works either.
 */
export const BEAT_LINES: readonly Item[] = [
  { rhythm: '8 8r h q', pitches: ['e/4', 'f/4', 'g/4'], ring: 3 },
  { rhythm: 'qr h q', pitches: ['g/4', 'e/4'], ring: 2 },
  { rhythm: '8 8r q h', pitches: ['d/4', 'e/4', 'f/4'], ring: 3 },
  { rhythm: 'hr q q', pitches: ['a/3', 'b/3'], ring: 2 },
  { rhythm: 'hr h', pitches: ['b/3'], ring: 2 },
  { rhythm: 'qr 8 8r h', pitches: ['d/4', 'g/4'], ring: 4 },
  { rhythm: 'qr q 8 8r q', pitches: ['c/4', 'e/4', 'g/4'], ring: 5 },
  { rhythm: 'hr qr q', pitches: ['f/4'], ring: 3 },
  { rhythm: 'q 8 8r qr q', pitches: ['e/4', 'g/4', 'c/5'], ring: 5 },
  { rhythm: 'q q hr | q qr h', pitches: ['c/4', 'd/4', 'e/4', 'g/4'], ring: 4 },
  { rhythm: 'h hr | h qr q', pitches: ['g/4', 'e/4', 'c/4'], ring: 3 },
  { rhythm: 'q qr q qr | w', pitches: ['d/5', 'b/4', 'g/4'], ring: 5 },
  { rhythm: 'qr q q qr | h h', pitches: ['f/4', 'a/4', 'c/5', 'a/4'], ring: 5 },
  { rhythm: 'h q qr | q q h', pitches: ['e/4', 'g/4', 'a/4', 'b/4', 'c/5'], ring: 4 },
  { rhythm: 'q h qr | h h', pitches: ['c/5', 'b/4', 'a/4', 'g/4'], ring: 4 },
  { rhythm: 'h h | hr q q', pitches: ['c/4', 'e/4', 'g/4', 'f/4'], ring: 4 },
  { rhythm: 'h h | hr q q', pitches: ['c/4', 'e/4', 'g/4', 'f/4'], ring: 5 },
  { rhythm: 'q q h | qr h q', pitches: ['e/4', 'f/4', 'g/4', 'a/4', 'f/4'], ring: 5 },
  { rhythm: 'w | hr qr q', pitches: ['g/4', 'd/4'], ring: 4 },
  { rhythm: 'h hr | 8 8r h q', pitches: ['a/3', 'c/4', 'b/3', 'c/4'], ring: 5 },
  { rhythm: 'q q q q | hr h', pitches: ['e/4', 'f/4', 'g/4', 'a/4', 'b/4'], ring: 6 },
  { rhythm: 'w | qr q hr', pitches: ['e/5', 'c/5'], ring: 3 },
  { rhythm: 'h h | q 8 8r qr q', pitches: ['c/5', 'a/4', 'f/4', 'g/4', 'e/4'], ring: 7 },
  { rhythm: 'h h | 8 8r qr h', pitches: ['d/4', 'f/4', 'a/4', 'f/4'], ring: 6 },
];

/** "Choose the count": whole beats only, at least one rest. */
export const COUNT_LINES: readonly Item[] = [
  { rhythm: 'h qr q', pitches: ['e/4', 'a/4'] },
  { rhythm: 'h q qr', pitches: ['c/4', 'e/4'] },
  { rhythm: 'h hr', pitches: ['g/4'] },
  { rhythm: 'hr q qr', pitches: ['b/4'] },
  { rhythm: 'q qr q qr', pitches: ['a/3', 'c/4'] },
  { rhythm: 'qr q qr q', pitches: ['e/4', 'g/4'] },
  { rhythm: 'q h qr', pitches: ['d/4', 'f/4'] },
  { rhythm: 'qr h q', pitches: ['f/4', 'd/4'] },
  { rhythm: 'q qr h', pitches: ['b/3', 'd/4'] },
  { rhythm: 'hr h', pitches: ['c/5'] },
  { rhythm: 'q qr h | hr q q', pitches: ['e/4', 'g/4', 'a/4', 'b/4'] },
  { rhythm: 'h hr | qr q h', pitches: ['d/4', 'e/4', 'f/4'] },
  { rhythm: 'qr q q q | h hr', pitches: ['c/4', 'd/4', 'e/4', 'c/4'] },
  { rhythm: 'q q qr q | wr', pitches: ['g/4', 'a/4', 'b/4'] },
];

/**
 * "Which rest completes the measure?": the boxed value (`ring`, the last one
 * by default) is a rest, sometimes an eighth rest before an eighth note; a
 * lone eighth beside the box does not always mean an eighth rest. A measure with nothing else in it takes a whole rest;
 * a whole rest is never the answer elsewhere, and two-measure lines box a
 * value of every kind, in either measure.
 */
export const COMPLETE_LINES: readonly Item[] = [
  { rhythm: 'q q h | wr', pitches: ['c/4', 'e/4', 'g/4'] },
  { rhythm: 'h h | wr', pitches: ['e/4', 'c/4'] },
  { rhythm: 'q q q q | wr', pitches: ['g/4', 'f/4', 'e/4', 'd/4'] },
  { rhythm: 'wr | h h', pitches: ['a/3', 'b/3'], ring: 1 },
  { rhythm: 'wr | q h q', pitches: ['d/4', 'e/4', 'c/4'], ring: 1 },
  { rhythm: 'wr', pitches: [], ring: 1 },
  { rhythm: '8 8 8r 8 hr', pitches: ['g/4', 'a/4', 'b/4'] },
  { rhythm: 'h hr', pitches: ['a/4'] },
  { rhythm: '8 8 q hr', pitches: ['c/4', 'd/4', 'e/4'] },
  { rhythm: 'q q h | q q hr', pitches: ['g/4', 'a/4', 'b/4', 'c/5', 'b/4'] },
  { rhythm: 'w | qr q hr', pitches: ['f/4', 'a/4'] },
  { rhythm: 'h h | h hr', pitches: ['c/5', 'g/4', 'e/4'] },
  { rhythm: 'q q q qr', pitches: ['g/3', 'a/3', 'b/3'] },
  { rhythm: 'h 8r 8 qr', pitches: ['c/5', 'b/4'] },
  { rhythm: 'q 8 8 q qr', pitches: ['f/4', 'e/4', 'd/4', 'c/4'] },
  { rhythm: 'w | h q qr', pitches: ['e/4', 'g/4', 'f/4'] },
  { rhythm: 'h h | q h qr', pitches: ['d/4', 'f/4', 'a/4', 'g/4'] },
  { rhythm: 'q q h | qr q q qr', pitches: ['c/4', 'd/4', 'e/4', 'g/4', 'e/4'] },
  { rhythm: 'q q q 8 8r', pitches: ['c/4', 'd/4', 'e/4', 'f/4'] },
  { rhythm: 'h q 8 8r', pitches: ['g/4', 'a/4', 'b/4'] },
  { rhythm: 'h q 8r 8', pitches: ['d/5', 'b/4', 'g/4'], ring: 3 },
  { rhythm: 'w | q q q 8 8r', pitches: ['g/4', 'e/4', 'f/4', 'g/4', 'c/5'] },
  { rhythm: 'h h | q 8r 8 h', pitches: ['e/4', 'g/4', 'a/4', 'f/4', 'e/4'], ring: 4 },
  { rhythm: 'q q h | q h 8 8r', pitches: ['a/3', 'b/3', 'c/4', 'e/4', 'd/4', 'c/4'] },
];

/** "Which rest is ringed?": each of the four rests, the whole rest always alone in its measure. */
export const NAME_LINES: readonly Item[] = [
  { rhythm: 'wr | q q h', pitches: ['e/4', 'f/4', 'g/4'], ring: 1 },
  { rhythm: 'q h q | wr', pitches: ['g/4', 'b/4', 'd/5'], ring: 4 },
  { rhythm: 'wr | w', pitches: ['c/4'], ring: 1 },
  { rhythm: 'h q q | wr', pitches: ['a/4', 'g/4', 'f/4'], ring: 4 },
  { rhythm: 'hr 8 8 q', pitches: ['c/4', 'd/4', 'e/4'], ring: 1 },
  { rhythm: 'q 8 8 hr', pitches: ['e/4', 'f/4', 'g/4'], ring: 4 },
  { rhythm: 'w | hr h', pitches: ['g/4', 'e/4'], ring: 2 },
  { rhythm: 'h hr | w', pitches: ['b/3', 'c/4'], ring: 2 },
  { rhythm: 'q qr 8 8 q', pitches: ['d/4', 'e/4', 'f/4', 'g/4'], ring: 2 },
  { rhythm: 'qr q h | w', pitches: ['e/4', 'g/4', 'c/5'], ring: 1 },
  { rhythm: 'h q qr | h h', pitches: ['c/5', 'a/4', 'f/4', 'e/4'], ring: 3 },
  { rhythm: '8 8 qr h', pitches: ['b/4', 'a/4', 'g/4'], ring: 3 },
  { rhythm: 'q 8 8r h', pitches: ['g/3', 'a/3', 'b/3'], ring: 3 },
  { rhythm: 'h 8 8r q', pitches: ['d/4', 'f/4', 'a/4'], ring: 3 },
  { rhythm: 'q q 8 8r q', pitches: ['c/4', 'e/4', 'g/4', 'c/5'], ring: 4 },
  { rhythm: 'q 8r 8 h', pitches: ['e/4', 'g/4', 'e/4'], ring: 2 },
];

/** The rests, longest first: the choices of "which rest". */
export const REST_VALUES: readonly Duration[] = ['w', 'h', 'q', '8'];

/** What a question asks about, so a deck shows each line once: IDs look like `beat-qr.q.q.q-2`. */
export const restSubject = (questionId: string) => questionId.split('-')[1];

const capitalize = (s: string) => s[0].toUpperCase() + s.slice(1);
/** The value boxed or ringed in an item, by its place in the line from 0: `ring`, or the last value. */
const markedIndex = (item: Item, line: RhythmLine) => (item.ring ?? line.measures.flat().length) - 1;

export function restQuestions(c: Copy): Question[][] {
  const { text, language } = c;
  const name = (duration: Duration) => valueName({ duration, rest: true }, language);
  const restChoices: Choice[] = REST_VALUES.map(d => ({ value: d, label: capitalize(name(d)) }));

  /** Beats in words: "on beat 2", "on beats 2, 3 and 4"; "no tempo 2", "nos tempos 2, 3 e 4". */
  const onBeats = (beats: number[]) => {
    if (beats.length === 4) return text('nos quatro tempos', 'on all four beats');
    const last = beats[beats.length - 1];
    if (beats.length === 1) return text(`no tempo ${last}`, `on beat ${last}`);
    return text(`nos tempos ${beats.slice(0, -1).join(', ')} e ${last}`, `on beats ${beats.slice(0, -1).join(', ')} and ${last}`);
  };
  /** Where an event sits in its measure: "on beat 2", "on beats 3 and 4", "on the “&” of 2"; "no tempo 2", "nos tempos 3 e 4", "no “e” do 2". */
  const span = (p: PlacedEvent) => {
    const beat = Math.floor(p.onsetTicks / Q) + 1;
    if (p.onsetTicks % Q !== 0) return text(`no “e” do ${beat}`, `on the “&” of ${beat}`);
    return onBeats(Array.from({ length: Math.max(1, Math.ceil(p.lengthTicks / Q)) }, (_, i) => beat + i));
  };
  /** Runs of the same value: a run of quarters on the beat reads "quarter notes on beats 2, 3 and 4". */
  const runs = (events: PlacedEvent[], joinable: (p: PlacedEvent) => boolean) => events.reduce<PlacedEvent[][]>((all, p) => {
    const run = all[all.length - 1];
    const same = run && joinable(p) && joinable(run[0]) && valueName(run[0].event, language) === valueName(p.event, language);
    if (same) run.push(p);
    else all.push([p]);
    return all;
  }, []);
  /** Each note and rest with its beats, measure by measure. */
  const walk = (line: RhythmLine) => {
    const placed = placeEvents(line);
    const quarterOnBeat = (p: PlacedEvent) => p.lengthTicks === Q && p.onsetTicks % Q === 0;
    const parts = line.measures.map((_, m) => runs(placed.filter(p => p.measure === m), quarterOnBeat)
      .map(run => (run.length === 1 ? `${valueName(run[0].event, language)} ${span(run[0])}`
        : `${valueName(run[0].event, language, run.length)} ${onBeats(run.map(p => p.onsetTicks / Q + 1))}`)).join(', '));
    if (parts.length === 1) return `${capitalize(parts[0])}.`;
    return `${parts.map((part, m) => `${m === 0 ? text('Compasso', 'Measure') : text('compasso', 'measure')} ${m + 1}: ${part}`).join('; ')}.`;
  };
  // Count lines in prose: the Portuguese "e" quoted, so it does not read as the word "e";
  // spoken, with the silent beats named, as screen readers skip parentheses.
  const counted = (line: RhythmLine, spoken = false) => {
    const counts = countLine(line, language);
    return `${text('Contagem', 'Counted')}: ${spoken ? spokenCounts(line, language) : proseCounts(counts, language)}.`;
  };
  /** An explanation and its spoken form, built from the same parts. */
  const explained = (build: (counted: (line: RhythmLine) => string) => string) => ({
    explanation: build(line => counted(line)),
    explanationSpoken: build(line => counted(line, true)),
  });

  // The question shows the line with room kept for the counts; the feedback draws it again with them.
  const question = (line: RhythmLine, marks: { highlight?: number; placeholder?: number }): QuestionVisual => ({
    kind: 'rhythm', line, tab: false, countRoom: true, ...marks, label: describeLine(line, language, marks),
  });
  // Screen readers skip parentheses, so the counts in the label say which beats are silent.
  const withCounts = (line: RhythmLine, highlight?: number): QuestionVisual => ({
    kind: 'rhythm', line, tab: false, counts: true, highlight,
    label: `${describeLine(line, language, { highlight })} ${text('Contagem escrita embaixo', 'Counts written below')}: ${spokenCounts(line, language)}.`,
  });
  const listen = (line: RhythmLine) => restSound(line);

  const beatChoices: Choice[] = [1, 2, 3, 4].map(n => ({ value: String(n), label: text(`Tempo ${n}`, `Beat ${n}`) }));
  const beat = BEAT_LINES.map((item): Question => {
    const line = restLine(item.rhythm, item.pitches);
    const ring = markedIndex(item, line);
    const target = placeEvents(line)[ring];
    if (isRest(target.event) || target.onsetTicks % Q !== 0) throw new Error(`${item.rhythm}: value ${ring + 1} is not a note on a beat`);
    const beatNumber = target.onsetTicks / Q + 1;
    const where = line.measures.length > 1
      ? text(`no tempo ${beatNumber} do compasso ${target.measure + 1}`, `on beat ${beatNumber} of measure ${target.measure + 1}`)
      : text(`no tempo ${beatNumber}`, `on beat ${beatNumber}`);
    return {
      id: `beat-${rhythmId(item.rhythm)}-${ring + 1}`,
      prompt: text('Em qual tempo do compasso dela começa a nota circulada?', 'On which beat of its measure does the ringed note start?'),
      answer: {
        kind: 'choice', visual: question(line, { highlight: ring }), choices: beatChoices, correct: String(beatNumber),
      },
      ...explained(count => `${text('Conte todos os tempos, inclusive os das pausas.', 'Count every beat, the rests’ beats too.')} ${walk(line)} ${count(line)} ${text(`A nota circulada começa ${where}.`, `The ringed note starts ${where}.`)}`),
      feedbackVisual: withCounts(line, ring),
      sound: listen(line),
      timeScale: 1.5,
    };
  });

  const count = COUNT_LINES.map((item, i): Question => {
    const line = restLine(item.rhythm, item.pitches);
    const { choices, correct } = countChoices(line, language, { shape: COUNT_SHAPES[i % COUNT_SHAPES.length] });
    return {
      id: `count-${rhythmId(item.rhythm)}`,
      prompt: text('Qual contagem corresponde à partitura? Os tempos em silêncio ficam entre parênteses.',
        'Which count matches the music? Silent beats are in parentheses.'),
      answer: { kind: 'choice', visual: question(line, {}), choices, correct },
      ...explained(count => `${text(
        'A pausa é contada como uma nota: diga os tempos dela em silêncio, que aqui ficam entre parênteses.',
        'A rest is counted like a note: say its beats silently, which here go in parentheses.',
      )} ${walk(line)} ${count(line)}`),
      feedbackVisual: withCounts(line),
      sound: listen(line),
      // Comparing four lines of two measures takes longer still: 10 s even on hard.
      timeScale: line.measures.length > 1 ? 2.5 : 2,
    };
  });

  const measureBeats = METERS['4/4'].measure;
  const complete = COMPLETE_LINES.map((item): Question => {
    const line = restLine(item.rhythm, item.pitches);
    const placed = placeEvents(line);
    const box = placed[markedIndex(item, line)];
    if (!isRest(box.event)) throw new Error(`${item.rhythm}: the boxed value is not a rest`);
    const others = placed.filter(p => p.measure === box.measure && p.flat !== box.flat);
    const used = others.reduce((total, p) => total + p.lengthTicks, 0);
    const left = measureBeats - used;
    // A measure with nothing else is a whole measure of silence: a whole rest, whatever it lasts.
    const answer: Duration = others.length === 0 ? 'w' : REST_VALUES.find(d => d !== 'w' && DURATION_TICKS[d] === left)!;
    // Equal values side by side are added up together: "2 eighth notes (1 beat) + quarter note (1 beat)".
    const groups = runs(others, () => true);
    const values = groups.map(run => `${run.length > 1 ? `${run.length} ` : ''}${valueName(run[0].event, language, run.length)} (${beatsText(toQuarters(run.length * run[0].lengthTicks), language)})`).join(' + ');
    const sum = groups.length > 1 ? ` = ${beatsText(toQuarters(used), language)}` : '';
    const leftBeats = toQuarters(left);
    const why = others.length === 0
      ? text(
        `O compasso ${box.measure + 1} não tem notas. Um compasso inteiro de silêncio se escreve com uma só pausa de semibreve, pendurada na 4ª linha, em qualquer fórmula de compasso.`,
        `Measure ${box.measure + 1} has no notes. A whole measure of silence is written with a single whole rest, hanging from the 4th line, in any time signature.`,
      )
      : text(
        `No compasso ${box.measure + 1}, além do “?”: ${values}${sum}. O compasso 4/4 tem 4 tempos, então ${leftBeats <= 1 ? 'falta' : 'faltam'} ${beatsText(leftBeats, 'pt')}: a ${name(answer)}.`,
        `In measure ${box.measure + 1}, besides the “?”: ${values}${sum}. A 4/4 measure holds 4 beats, so ${beatsText(leftBeats, 'en')} ${leftBeats <= 1 ? 'is' : 'are'} left: the ${name(answer)}.`,
      );
    return {
      id: `complete-${rhythmId(item.rhythm)}`,
      prompt: text('Qual pausa vai no lugar do “?” para completar o compasso?', 'Which rest goes in place of the “?” to complete the measure?'),
      answer: { kind: 'choice', visual: question(line, { placeholder: box.flat }), choices: restChoices, correct: answer },
      ...explained(count => `${why} ${count(line)}`),
      feedbackVisual: withCounts(line, box.flat),
      sound: listen(line),
      timeScale: 1.5,
    };
  });

  const looks: Record<Duration, string> = {
    w: text(
      'Ela fica pendurada na 4ª linha: é a pausa de semibreve, que marca um compasso inteiro de silêncio. A pausa de mínima é parecida, mas fica sentada sobre a 3ª linha.',
      'It hangs from the 4th line: the whole rest, which marks a whole measure of silence. The half rest looks alike but sits on the 3rd line.',
    ),
    h: text(
      'Ela fica sentada sobre a 3ª linha: é a pausa de mínima, que vale 2 tempos. A pausa de semibreve é parecida, mas fica pendurada na 4ª linha.',
      'It sits on the 3rd line: the half rest, worth 2 beats. The whole rest looks alike but hangs from the 4th line.',
    ),
    q: text('O zigue-zague de pé é a pausa de semínima, que vale 1 tempo.', 'The upright zigzag is the quarter rest, worth 1 beat.'),
    '8': text(
      'A pausa em forma de 7, com uma bolinha no alto, é a pausa de colcheia: vale meio tempo.',
      'The rest shaped like a 7, with a dot at the top, is the eighth rest: worth half a beat.',
    ),
    '16': '',
  };
  const ringedRest = NAME_LINES.map((item): Question => {
    const line = restLine(item.rhythm, item.pitches);
    const ring = markedIndex(item, line);
    const target = placeEvents(line)[ring];
    if (!isRest(target.event)) throw new Error(`${item.rhythm}: value ${ring + 1} is not a rest`);
    const { duration } = target.event;
    const where = line.measures.length > 1
      ? text(`No compasso ${target.measure + 1}, ela fica ${span(target)}.`, `In measure ${target.measure + 1} it falls ${span(target)}.`)
      : text(`Aqui ela fica ${span(target)}.`, `Here it falls ${span(target)}.`);
    return {
      id: `rest-${rhythmId(item.rhythm)}-${ring + 1}`,
      prompt: text('Qual é a pausa circulada?', 'Which rest is ringed?'),
      answer: { kind: 'choice', visual: question(line, { highlight: ring }), choices: restChoices, correct: duration },
      ...explained(count => `${looks[duration]} ${duration === 'w' ? '' : `${where} `}${count(line)}`),
      feedbackVisual: withCounts(line, ring),
      sound: listen(line),
    };
  });

  return [beat, count, complete, ringedRest];
}

/** Places where two count lines differ: one wrong beat is one change. */
export const countDistance = (a: string, b: string) => {
  const [x, y] = [a.split(' '), b.split(' ')];
  return x.reduce((n, token, i) => n + (token === y[i] ? 0 : 1), 0);
};

/**
 * How a count question's wrong lines are chosen, so that no simple rule (the
 * most or the fewest silent beats, the line farthest from or closest to the
 * others) finds the right one:
 * - `square`: a miscount with fewer silent beats, one with more, and the two
 *   together. Every line is then as far from the others as the right one, and
 *   the right one has neither the most nor the fewest silent beats.
 * - `quieter` / `louder`: miscounts with more / fewer silent beats.
 * - `decoy-quieter` / `decoy-louder`: a miscount with more / fewer silent
 *   beats, and that miscount with a second one that turns back toward the
 *   right line. The decoy sits in the middle of the choices.
 */
export type CountShape = 'square' | 'quieter' | 'louder' | 'decoy-quieter' | 'decoy-louder';
export const COUNT_SHAPES: readonly CountShape[] = ['square', 'quieter', 'decoy-quieter', 'louder', 'square', 'decoy-louder'];

/**
 * The count line of a line of whole beats, with three wrong lines built from
 * plausible miscounts: each value counted as one beat (always offered when it
 * differs from the right line), a rest counted as a note, a half rest counted as one
 * beat, a quarter rest counted as two, the silence a beat late or early, a
 * note read as a rest, and two of these together. Each choice carries its
 * spoken form, as screen readers skip parentheses. Lines of whole beats in
 * quarter-note meters only, for now.
 */
export function countChoices(line: RhythmLine, language: Language, { shape = 'square' }: { shape?: CountShape } = {}): { choices: Choice[]; correct: string } {
  const info = METERS[line.meter];
  const placed = placeEvents(line);
  if (info.count !== Q || line.pickup || placed.some(p => p.onsetTicks % Q !== 0 || p.lengthTicks % Q !== 0)) {
    throw new Error('Count choices need whole beats in a quarter-note meter');
  }
  const per = info.measure / Q;
  const total = line.measures.length * per;
  const beatAt = (b: number) => placed.find(p => p.startTicks <= b * Q && b * Q < p.startTicks + p.lengthTicks)!;
  const silent = Array.from({ length: total }, (_, b) => isRest(beatAt(b).event));
  const format = (beats: boolean[]) => Array.from({ length: line.measures.length }, (_, m) => beats.slice(m * per, (m + 1) * per)
    .map((quiet, i) => (quiet ? `(${i + 1})` : String(i + 1))).join(' ')).join(' | ');
  const beatsOf = (p: PlacedEvent) => Array.from({ length: p.lengthTicks / Q }, (_, i) => p.startTicks / Q + i);
  const set = (base: boolean[], beats: number[], quiet: boolean) => base.map((x, b) => (beats.includes(b) ? quiet : x));
  const rests = placed.filter(p => isRest(p.event));
  const notes = placed.filter(p => !isRest(p.event));
  // Every value read as one beat, the last one lasting to the end of its measure: the commonest miscount.
  const oneEach = line.measures.flatMap(measure => Array.from({ length: per }, (_, b) => isRest(measure[Math.min(b, measure.length - 1)])));
  const misreads: boolean[][] = [
    oneEach,
    ...rests.map(r => set(silent, beatsOf(r), false)),
    ...rests.filter(r => r.lengthTicks === 2 * Q).map(r => [...silent.slice(0, r.startTicks / Q + 1), ...silent.slice(r.startTicks / Q + 2), false]),
    ...rests.filter(r => r.lengthTicks === Q).map(r => [...silent.slice(0, r.startTicks / Q + 1), true, ...silent.slice(r.startTicks / Q + 1)].slice(0, total)),
    ...rests.filter(r => r.lengthTicks < info.measure).flatMap(r => [1, -1].flatMap(shift => {
      const moved = beatsOf(r).map(b => b + shift);
      const measure = Math.floor(r.startTicks / info.measure);
      if (moved.some(b => Math.floor(b / per) !== measure)) return [];
      return [set(silent, beatsOf(r), false).map((x, b) => (moved.includes(b) ? true : x))];
    })),
    ...notes.map(n => set(silent, beatsOf(n), true)),
  ];
  const correct = format(silent);
  // Two miscounts together: each one's changed beats, where they do not overlap.
  const changed = (m: boolean[]) => m.map((x, b) => x !== silent[b]);
  const together = (a: boolean[], b: boolean[]) => {
    const [x, y] = [changed(a), changed(b)];
    if (x.some((c, i) => c && y[i])) return null;
    return silent.map((s, i) => (x[i] || y[i] ? !s : s));
  };
  const unique = (lines: boolean[][]) => [...new Map(lines.map(l => [format(l), l])).values()].filter(l => format(l) !== correct);
  const present = (lines: (boolean[] | null)[]) => lines.filter((l): l is boolean[] => l !== null);
  const singles = unique(misreads);
  const pairs = unique(present(singles.flatMap((a, i) => singles.slice(i + 1).map(b => together(a, b)))));
  const all = [...singles, ...pairs];
  // Silent beats compared with the right line's: positive is quieter.
  const lean = (l: boolean[]) => l.filter(Boolean).length - silent.filter(Boolean).length;
  let preferred: boolean[][];
  if (shape === 'square') {
    const square = singles.filter(a => lean(a) < 0)
      .flatMap(a => singles.filter(b => lean(b) > 0).map(b => [a, b, together(a, b)] as const))
      .find(([, , both]) => both !== null);
    preferred = square ? present([...square]) : [];
  } else if (shape === 'quieter' || shape === 'louder') {
    preferred = all.filter(l => (shape === 'quieter' ? lean(l) > 0 : lean(l) < 0));
  } else {
    const way = shape === 'decoy-quieter' ? 1 : -1;
    const first = singles.find(l => lean(l) * way > 0) ?? singles[0];
    // The second miscount turns back toward the right line, so the decoy is not the extreme.
    const seconds = unique(present(singles.map(s => together(first, s)))).sort((a, b) => Math.abs(lean(a)) - Math.abs(lean(b)));
    preferred = [first, ...seconds];
  }
  // The one-beat-per-value miscount comes first, so counting each value as a beat never finds the right line.
  const wrong = unique([oneEach, ...preferred, ...all]).slice(0, 3);
  return {
    choices: shuffle([correct, ...wrong.map(format)]).map(value => ({ value, label: value, spoken: spokenCounts(value, language) })),
    correct,
  };
}
