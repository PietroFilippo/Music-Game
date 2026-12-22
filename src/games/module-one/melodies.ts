import { fretsForVexKey } from '../../music/guitar';
import type { LetterNote } from '../../music/notes';
import { beatsText, valueName } from '../../music/rhythm';
import { describeKeyedLine, describeLine, staffPlace } from '../../music/staff-place';
import { shuffle } from '../../music/theory';
import { lineSound, placeEvents, rhythmId, timingInSeconds, toQuarters, TICKS_PER_QUARTER, writtenKey, type RhythmLine } from '../../music/timing';
import type { BoardView, Choice, Copy, FretboardQuestion, QuestionVisual } from '../fretboard/model';
import { diatonicShift, firstPositionOf, parseVexKey, readingCopy } from '../module-five/common';
import { COUNTING_TEMPO, countingSound, readingLine } from '../module-five/counting';
import { NECK_VIEW } from './neck';
import { melodyId } from './sound';

// First Melodies: the whole module at once. Short original melodies of natural
// notes on strings 1 to 3 (G4 to G5), in whole, half and quarter notes.

export interface Melody {
  rhythm: string;
  pitches: readonly string[];
}

/** Two measures each. `named`, `tapped` and `held` are the notes ringed for each kind of question, counting from 1. */
export const MELODIES: readonly (Melody & { named: readonly number[]; tapped: readonly number[]; held: number })[] = [
  { rhythm: 'q q q q | q q h', pitches: ['g/4', 'b/4', 'a/4', 'b/4', 'c/5', 'a/4', 'g/4'], named: [2, 5], tapped: [3], held: 7 },
  { rhythm: 'q q h | q q h', pitches: ['a/4', 'c/5', 'e/5', 'd/5', 'b/4', 'a/4'], named: [2, 4], tapped: [3, 5], held: 3 },
  { rhythm: 'h h | q q h', pitches: ['g/4', 'b/4', 'd/5', 'c/5', 'b/4'], named: [3], tapped: [1, 4], held: 4 },
  { rhythm: 'q q q q | w', pitches: ['e/5', 'd/5', 'c/5', 'b/4', 'a/4'], named: [1, 5], tapped: [2], held: 5 },
  { rhythm: 'h q q | h h', pitches: ['e/5', 'f/5', 'e/5', 'd/5', 'c/5'], named: [2], tapped: [5], held: 2 },
  { rhythm: 'q q q q | q q h', pitches: ['g/5', 'e/5', 'c/5', 'e/5', 'd/5', 'b/4', 'c/5'], named: [1, 6], tapped: [1, 5], held: 6 },
  { rhythm: 'h q q | w', pitches: ['c/5', 'd/5', 'b/4', 'c/5'], named: [3], tapped: [2], held: 4 },
  { rhythm: 'q h q | q q h', pitches: ['a/4', 'g/4', 'a/4', 'b/4', 'd/5', 'c/5'], named: [2, 6], tapped: [4], held: 2 },
];

/** One measure to hear and four ways to write it, the right one first: the others move another way or change the rhythm. */
export const HEARD_MELODIES: readonly (readonly Melody[])[] = [
  [
    { rhythm: 'q q h', pitches: ['g/4', 'a/4', 'b/4'] }, { rhythm: 'q q h', pitches: ['b/4', 'a/4', 'g/4'] },
    { rhythm: 'h q q', pitches: ['g/4', 'a/4', 'b/4'] }, { rhythm: 'q q h', pitches: ['g/4', 'd/5', 'a/4'] },
  ],
  [
    { rhythm: 'h q q', pitches: ['c/5', 'b/4', 'a/4'] }, { rhythm: 'h q q', pitches: ['a/4', 'b/4', 'c/5'] },
    { rhythm: 'q q h', pitches: ['c/5', 'b/4', 'a/4'] }, { rhythm: 'h q q', pitches: ['c/5', 'g/4', 'b/4'] },
  ],
  [
    { rhythm: 'q q q q', pitches: ['e/5', 'c/5', 'd/5', 'b/4'] }, { rhythm: 'q q q q', pitches: ['b/4', 'c/5', 'd/5', 'e/5'] },
    { rhythm: 'q q q q', pitches: ['b/4', 'd/5', 'c/5', 'e/5'] }, { rhythm: 'h q q', pitches: ['e/5', 'c/5', 'b/4'] },
  ],
  [
    { rhythm: 'h h', pitches: ['g/4', 'd/5'] }, { rhythm: 'h h', pitches: ['d/5', 'g/4'] },
    { rhythm: 'h h', pitches: ['d/5', 'd/5'] }, { rhythm: 'q q h', pitches: ['g/4', 'd/5', 'd/5'] },
  ],
  [
    { rhythm: 'q h q', pitches: ['a/4', 'd/5', 'b/4'] }, { rhythm: 'q h q', pitches: ['d/5', 'a/4', 'b/4'] },
    { rhythm: 'h q q', pitches: ['a/4', 'd/5', 'b/4'] }, { rhythm: 'q h q', pitches: ['a/4', 'b/4', 'd/5'] },
  ],
  [
    { rhythm: 'q q h', pitches: ['d/5', 'e/5', 'f/5'] }, { rhythm: 'q q h', pitches: ['f/5', 'e/5', 'd/5'] },
    { rhythm: 'q h q', pitches: ['d/5', 'e/5', 'f/5'] }, { rhythm: 'q q h', pitches: ['d/5', 'd/5', 'd/5'] },
  ],
  [
    { rhythm: 'q q q q', pitches: ['g/4', 'b/4', 'd/5', 'b/4'] }, { rhythm: 'q q q q', pitches: ['d/5', 'b/4', 'g/4', 'b/4'] },
    { rhythm: 'q q q q', pitches: ['g/4', 'b/4', 'd/5', 'g/5'] }, { rhythm: 'q h q', pitches: ['g/4', 'b/4', 'd/5'] },
  ],
  [
    { rhythm: 'h q q', pitches: ['e/5', 'c/5', 'a/4'] }, { rhythm: 'h q q', pitches: ['a/4', 'c/5', 'e/5'] },
    { rhythm: 'q q h', pitches: ['e/5', 'c/5', 'a/4'] }, { rhythm: 'h q q', pitches: ['e/5', 'a/4', 'e/5'] },
  ],
];

export const melodyKey = ({ rhythm, pitches }: Melody) => `${rhythmId(rhythm)}-${melodyId(pitches)}`;
export const melodyLine = ({ rhythm, pitches }: Melody): RhythmLine => readingLine(rhythm, pitches);

export function melodyQuestions(c: Copy): FretboardQuestion[][] {
  const { text, language } = c;
  const r = readingCopy(c);
  const letterOf = (key: string): LetterNote => parseVexKey(key).letter;
  const capital = (s: string) => s[0].toUpperCase() + s.slice(1);

  /** The melody again with its notes' names under the staff. */
  const named = (line: RhythmLine, highlight?: number): QuestionVisual => {
    const names = placeEvents(line).map(p => (p.event.rest ? '' : c.short(letterOf(writtenKey(p.event)))));
    return {
      kind: 'rhythm', line, tab: false, names, highlight,
      label: `${describeKeyedLine(line, language, { highlight })} ${text('Nomes escritos embaixo', 'Names written below')}: ${names.join(', ')}.`,
    };
  };
  const read = (line: RhythmLine, highlight: number, label = describeKeyedLine(line, language, { highlight })): QuestionVisual =>
    ({ kind: 'rhythm', line, tab: false, countRoom: true, highlight, label });
  /** "The ringed note is C, in the 3rd space: string 2, fret 1." */
  const located = (key: string) => text(
    `A nota circulada é ${c.name(letterOf(key))}, ${staffPlace(key, 'pt')}: ${c.where(firstPositionOf(key)[0])}.`,
    `The ringed note is ${c.name(letterOf(key))}, ${staffPlace(key, 'en')}: ${c.where(firstPositionOf(key)[0])}.`,
  );
  const wholeMelody = (melody: Melody) => text(`A melodia inteira: ${melody.pitches.map(p => c.short(letterOf(p))).join(' – ')}.`,
    `The whole melody: ${melody.pitches.map(p => c.short(letterOf(p))).join(' – ')}.`);
  const board = (markers: BoardView['markers'] = []): BoardView => ({ markers, stringLabels: 'both', showFretNumbers: true, frets: NECK_VIEW });
  /** The melody's notes in first position, the ringed one lit. */
  const melodyBoard = (melody: Melody, key: string) => board([...new Set(melody.pitches)]
    .map(p => r.marker(firstPositionOf(p)[0], p, p === key ? 'accent' : 'plain')));

  const nameIt = MELODIES.flatMap(melody => melody.named.map((n): FretboardQuestion => {
    const line = melodyLine(melody);
    const key = melody.pitches[n - 1];
    return {
      id: `name-${melodyKey(melody)}-${n}`,
      prompt: text('Qual é o nome da nota circulada?', 'What is the name of the ringed note?'),
      answer: {
        kind: 'choice', visual: read(line, n - 1),
        choices: c.letterChoices(shuffle([0, 1, -1, -2].map(k => letterOf(diatonicShift(key, k))))), correct: letterOf(key),
      },
      explanation: `${located(key)} ${wholeMelody(melody)}`,
      feedbackVisual: named(line, n - 1),
      sound: countingSound(line),
      timeScale: 1.5,
    };
  }));

  const tap = MELODIES.flatMap(melody => melody.tapped.map((n): FretboardQuestion => {
    const line = melodyLine(melody);
    const key = melody.pitches[n - 1];
    return {
      id: `tap-${melodyKey(melody)}-${n}`,
      prompt: text('Toque no braço a nota circulada.', 'Tap the ringed note on the neck.'),
      answer: { kind: 'board', visual: read(line, n - 1), board: board(), accepts: fretsForVexKey(key, NECK_VIEW) },
      explanation: `${located(key)} ${wholeMelody(melody)}`,
      feedbackVisual: named(line, n - 1),
      reveal: melodyBoard(melody, key),
      sound: countingSound(line),
      timeScale: 1.5,
    };
  }));

  const held = MELODIES.map((melody): FretboardQuestion => {
    const line = melodyLine(melody);
    const target = placeEvents(line)[melody.held - 1];
    const beats = toQuarters(target.lengthTicks);
    const start = target.onsetTicks / TICKS_PER_QUARTER + 1;
    const value = valueName(target.event, language);
    const during = Array.from({ length: beats }, (_, i) => start + i);
    return {
      id: `held-${melodyKey(melody)}-${melody.held}`,
      prompt: text('Quantos tempos dura a nota circulada?', 'How many beats does the ringed note last?'),
      answer: {
        kind: 'choice', visual: read(line, melody.held - 1, describeLine(line, language, { highlight: melody.held - 1 })),
        choices: [1, 2, 3, 4].map(n => ({ value: String(n), label: beatsText(n, language) })), correct: String(beats),
      },
      explanation: text(
        `É uma ${value}: ${beatsText(beats, 'pt')}. Ela soa ${beats === 1 ? `no tempo ${start}` : `nos tempos ${r.list(during.map(String))}`} do compasso ${target.measure + 1}.`,
        `It is a ${value}: ${beatsText(beats, 'en')}. It sounds on ${beats === 1 ? `beat ${start}` : `beats ${r.list(during.map(String))}`} of measure ${target.measure + 1}.`,
      ),
      feedbackVisual: { kind: 'rhythm', line, tab: false, counts: true, highlight: melody.held - 1, label: describeLine(line, language, { highlight: melody.held - 1 }) },
      sound: countingSound(line),
      timeScale: 1.5,
    };
  });

  const inWords = (melody: Melody) => capital(placeEvents(melodyLine(melody))
    .map((p, i) => `${c.short(letterOf(melody.pitches[i]))} (${valueName(p.event, language)})`).join(', '));
  const heard = HEARD_MELODIES.map((melodies): FretboardQuestion => {
    const [right] = melodies;
    const line = melodyLine(right);
    const rhythm = lineSound(line, { tempo: COUNTING_TEMPO, clicks: true });
    return {
      id: `hear-${melodyKey(right)}`,
      prompt: text('Ouça a melodia e escolha a partitura dela.', 'Listen to the melody and pick its notation.'),
      answer: {
        kind: 'choice',
        visual: {
          kind: 'listen', rhythm,
          label: text('Um compasso em 4/4, depois de quatro cliques para contar.', 'One measure of 4/4, after four clicks to count you in.'),
        },
        choices: shuffle(melodies.map((m): Choice => ({ value: melodyKey(m), label: inWords(m), notation: melodyLine(m) }))),
        correct: melodyKey(right),
      },
      explanation: text(`Você ouviu: ${inWords(right)}. Compare primeiro se a melodia sobe ou desce, depois qual nota dura mais.`,
        `You heard: ${inWords(right)}. First compare whether the melody goes up or down, then which note lasts longest.`),
      feedbackVisual: named(line),
      sound: { rhythm },
      timeScale: 1.5,
      extraSeconds: Math.round(2 * timingInSeconds(rhythm).duration),
    };
  });

  return [nameIt, tap, held, heard];
}
