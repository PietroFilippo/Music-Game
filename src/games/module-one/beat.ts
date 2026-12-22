import { beatsText, valueName } from '../../music/rhythm';
import { describeLine } from '../../music/staff-place';
import { buildLine, placeEvents, rhythmId, toQuarters, TICKS_PER_QUARTER, type Duration, type RhythmLine } from '../../music/timing';
import { shuffle } from '../../music/theory';
import type { Choice, Copy, FretboardQuestion, QuestionVisual } from '../fretboard/model';
import { capital } from '../module-five/common';
import {
  countedDrawing, countingSound, explainWithCounts, hearQuestion, onePitchLine, questionDrawing, rhythmInWords, walkLine, type HearItem,
} from '../module-five/counting';

// Beat and Measure: a steady beat grouped in fours, with whole, half and
// quarter notes only. Rests and eighth notes are counted in Module 5.

export interface BeatItem {
  rhythm: string;
  pitches: readonly string[];
  /** The ringed (or boxed) note, counting from 1 across the line. */
  mark: number;
}

/** "On which beat does the ringed note start?": each of the four beats is the answer three times. */
export const BEAT_ITEMS: readonly BeatItem[] = [
  { rhythm: 'w | h q q', pitches: ['g/4', 'a/4', 'b/4', 'g/4'], mark: 2 },
  { rhythm: 'q h q | w', pitches: ['c/5', 'd/5', 'b/4', 'c/5'], mark: 4 },
  { rhythm: 'q q q q | h h', pitches: ['g/4', 'a/4', 'b/4', 'd/5', 'c/5', 'a/4'], mark: 5 },
  { rhythm: 'q h q', pitches: ['g/4', 'b/4', 'a/4'], mark: 2 },
  { rhythm: 'q q q q', pitches: ['e/5', 'd/5', 'c/5', 'b/4'], mark: 2 },
  { rhythm: 'h h | q q h', pitches: ['b/4', 'd/5', 'c/5', 'b/4', 'a/4'], mark: 4 },
  { rhythm: 'q q h', pitches: ['a/4', 'c/5', 'b/4'], mark: 3 },
  { rhythm: 'h h', pitches: ['g/4', 'd/5'], mark: 2 },
  { rhythm: 'w | h q q', pitches: ['e/5', 'd/5', 'c/5', 'd/5'], mark: 3 },
  { rhythm: 'h q q', pitches: ['d/5', 'c/5', 'a/4'], mark: 3 },
  { rhythm: 'q h q', pitches: ['b/4', 'a/4', 'g/4'], mark: 3 },
  { rhythm: 'q q h | h q q', pitches: ['g/4', 'b/4', 'd/5', 'c/5', 'b/4', 'g/4'], mark: 6 },
];

/** "Which value completes the measure?": the marked value is drawn as a box. */
export const COMPLETE_ITEMS: readonly BeatItem[] = [
  { rhythm: 'q q h', pitches: ['g/4', 'a/4', 'b/4'], mark: 3 },
  { rhythm: 'h q q', pitches: ['c/5', 'b/4', 'a/4'], mark: 1 },
  { rhythm: 'q h q', pitches: ['a/4', 'c/5', 'b/4'], mark: 2 },
  { rhythm: 'h h', pitches: ['d/5', 'b/4'], mark: 2 },
  { rhythm: 'h q q', pitches: ['g/4', 'b/4', 'd/5'], mark: 3 },
  { rhythm: 'q q h', pitches: ['e/5', 'd/5', 'c/5'], mark: 1 },
  { rhythm: 'q h q', pitches: ['b/4', 'g/4', 'a/4'], mark: 3 },
  { rhythm: 'q q q q', pitches: ['c/5', 'b/4', 'a/4', 'g/4'], mark: 4 },
  { rhythm: 'h h | w', pitches: ['g/4', 'b/4', 'a/4'], mark: 3 },
  { rhythm: 'w | q q h', pitches: ['c/5', 'd/5', 'e/5', 'c/5'], mark: 1 },
  { rhythm: 'h q q | w', pitches: ['d/5', 'c/5', 'b/4', 'g/4'], mark: 4 },
];

/** "Which of these measures is full?": the first adds up to four beats, the others to more or fewer. */
export const FULL_ITEMS: readonly (readonly string[])[] = [
  ['h q q', 'h q', 'h h q', 'q q q'],
  ['q h q', 'q h h', 'q q h q', 'q h'],
  ['h h', 'h h q', 'h q', 'q q q'],
  ['w', 'w q', 'q h', 'h h q'],
  ['q q q q', 'q q q', 'q q q q q', 'q q q h'],
  ['q q h', 'q q q h', 'q q', 'q h h'],
];

/** Rhythms to hear on one note: the first is played. Any two of a question's four differ in when a note starts. */
export const HEAR_ITEMS: readonly HearItem[] = [
  { rhythms: ['q q h', 'h q q', 'q h q', 'q q q q'], pitch: 'g/4' },
  { rhythms: ['h q q', 'q q h', 'q h q', 'h h'], pitch: 'b/4' },
  { rhythms: ['q h q', 'h q q', 'q q h', 'q q q q'], pitch: 'a/4' },
  { rhythms: ['h h', 'w', 'h q q', 'q q h'], pitch: 'c/5' },
  { rhythms: ['q q q q', 'q q h', 'h h', 'q h q'], pitch: 'g/4' },
  { rhythms: ['w', 'h h', 'h q q', 'q q q q'], pitch: 'b/4' },
];

const line = (rhythm: string, pitches: readonly string[]): RhythmLine => buildLine('4/4', rhythm, pitches);
const VALUES: readonly Duration[] = ['w', 'h', 'q', '8'];

export function beatQuestions(c: Copy): FretboardQuestion[][] {
  const { text, language } = c;
  const beats = (ticks: number) => beatsText(toQuarters(ticks), language);
  /** "half note (2 beats) + quarter note (1 beat)". */
  const added = (values: { event: { duration: Duration }; lengthTicks: number }[]) =>
    values.map(p => `${valueName(p.event, language)} (${beats(p.lengthTicks)})`).join(' + ');
  const total = (values: { lengthTicks: number }[]) => values.reduce((sum, p) => sum + p.lengthTicks, 0);

  const onBeat = BEAT_ITEMS.map(({ rhythm, pitches, mark }): FretboardQuestion => {
    const music = line(rhythm, pitches);
    const target = placeEvents(music)[mark - 1];
    const beat = target.onsetTicks / TICKS_PER_QUARTER + 1;
    const where = music.measures.length > 1
      ? text(`no tempo ${beat} do compasso ${target.measure + 1}`, `on beat ${beat} of measure ${target.measure + 1}`)
      : text(`no tempo ${beat}`, `on beat ${beat}`);
    return {
      id: `beat-${rhythmId(rhythm)}-${mark}`,
      prompt: text('Em qual tempo do compasso começa a nota circulada?', 'On which beat of the measure does the ringed note start?'),
      answer: {
        kind: 'choice', visual: questionDrawing(music, language, { highlight: mark - 1 }),
        choices: [1, 2, 3, 4].map(n => ({ value: String(n), label: text(`Tempo ${n}`, `Beat ${n}`) })), correct: String(beat),
      },
      ...explainWithCounts(music, language, walkLine(music, language), `${text(`A nota circulada começa ${where}.`, `The ringed note starts ${where}.`)}${music.measures.length > 1
        ? text(' A contagem volta ao 1 depois de cada barra de compasso.', ' The count goes back to 1 after every bar line.') : ''}`),
      feedbackVisual: countedDrawing(music, language, mark - 1),
      sound: countingSound(music),
      timeScale: 1.5,
    };
  });

  const complete = COMPLETE_ITEMS.map(({ rhythm, pitches, mark }): FretboardQuestion => {
    const music = line(rhythm, pitches);
    const placed = placeEvents(music);
    const box = placed[mark - 1];
    const others = placed.filter(p => p.measure === box.measure && p !== box);
    const answer = box.event.duration;
    const name = valueName({ duration: answer }, language);
    const missing = toQuarters(box.lengthTicks);
    const boxed: QuestionVisual = {
      kind: 'rhythm', line: music, tab: false, countRoom: true, placeholder: mark - 1, label: describeLine(music, language, { placeholder: mark - 1 }),
    };
    const why = others.length
      ? text(
        `Sem o “?”, o compasso tem ${added(others)}${others.length > 1 ? `, ${beats(total(others))} ao todo` : ''}. Em 4/4 cabem 4 tempos, então ${missing === 1 ? 'falta' : 'faltam'} ${beats(box.lengthTicks)}: uma ${name}.`,
        `Without the “?”, the measure has ${added(others)}${others.length > 1 ? `, ${beats(total(others))} in all` : ''}. A 4/4 measure holds 4 beats, so ${beats(box.lengthTicks)} ${missing === 1 ? 'is' : 'are'} missing: a ${name}.`,
      )
      : text(`O “?” está sozinho no compasso ${box.measure + 1}, então precisa durar os 4 tempos: uma ${name}.`,
        `The “?” is alone in measure ${box.measure + 1}, so it has to last all 4 beats: a ${name}.`);
    return {
      id: `complete-${rhythmId(rhythm)}-${mark}`,
      prompt: text('Qual figura vai no lugar do “?” para completar o compasso?', 'Which note goes in place of the “?” to complete the measure?'),
      answer: { kind: 'choice', visual: boxed, choices: VALUES.map(d => ({ value: d, label: capital(valueName({ duration: d }, language)) })), correct: answer },
      explanation: why,
      feedbackVisual: countedDrawing(music, language, mark - 1),
      sound: countingSound(music),
      timeScale: 1.5,
    };
  });

  const full = FULL_ITEMS.map((rhythms): FretboardQuestion => {
    const lines = rhythms.map(rhythm => onePitchLine(rhythm, 'b/4'));
    const sums = lines.map(l => added(placeEvents(l)));
    const totals = lines.map(l => beats(total(placeEvents(l))));
    return {
      id: `full-${rhythmId(rhythms[0])}`,
      prompt: text('Qual destes compassos está completo em 4/4?', 'Which of these measures is complete in 4/4?'),
      answer: {
        kind: 'choice', visual: { kind: 'text', text: '4/4' },
        choices: shuffle(lines.map((l, i): Choice => ({
          value: rhythmId(rhythms[i]), label: rhythmInWords(l, language), notation: l,
          ...(i ? { why: text(`O compasso que você escolheu soma ${totals[i]}.`, `The measure you picked adds up to ${totals[i]}.`) } : {}),
        }))),
        correct: rhythmId(rhythms[0]),
      },
      explanation: text(`Em 4/4, cada compasso soma 4 tempos. O completo é ${sums[0]}${lines[0].measures[0].length > 1 ? ' = 4 tempos' : ''}.`,
        `In 4/4, every measure adds up to 4 beats. The complete one is ${sums[0]}${lines[0].measures[0].length > 1 ? ' = 4 beats' : ''}.`),
      feedbackVisual: countedDrawing(lines[0], language),
      sound: countingSound(lines[0]),
      timeScale: 2,
    };
  });

  const heard = HEAR_ITEMS.map(item => hearQuestion(c, item, {
    prompt: text('Ouça o ritmo e escolha como ele é escrito.', 'Listen to the rhythm and pick how it is written.'),
    lead: text('Você ouviu:', 'You heard:'),
  }));

  return [onBeat, complete, full, heard];
}
