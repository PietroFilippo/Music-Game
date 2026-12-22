import { soundingMidi } from '../../music/guitar';
import type { LetterNote } from '../../music/notes';
import { describeNotes, staffPlace, staffStep } from '../../music/staff-place';
import { shuffle } from '../../music/theory';
import type { Copy, FretboardQuestion, QuestionVisual } from '../fretboard/model';
import { capital, diatonicShift, firstPositionOf, parseVexKey } from '../module-five/common';

// Treble Clef and Landmark Notes: G (the clef's line), B and the high E, which
// are also three open strings, and the notes counted from them.

/** The landmarks: written G4, B4 and E5, the open 3rd, 2nd and 1st strings. */
export const LANDMARKS = ['g/4', 'b/4', 'e/5'] as const;
/** The notes this topic names: the landmarks and the notes around them, F4 to F5. */
export const LANDMARK_NOTES = ['f/4', 'g/4', 'a/4', 'b/4', 'c/5', 'd/5', 'e/5', 'f/5'] as const;

/** From a named landmark to the note in question, one or two places away. */
export const FROM_LANDMARK: readonly [string, string][] = [
  ['g/4', 'a/4'], ['g/4', 'f/4'], ['g/4', 'b/4'], ['g/4', 'e/4'],
  ['b/4', 'c/5'], ['b/4', 'a/4'], ['b/4', 'd/5'], ['b/4', 'g/4'],
  ['e/5', 'd/5'], ['e/5', 'f/5'], ['e/5', 'c/5'],
];

/** "Which of these is B?": no letter appears twice among the four. */
export const FIND_NOTE: Record<string, readonly string[]> = {
  'f/4': ['g/4', 'a/4', 'f/4', 'e/4'],
  'g/4': ['b/4', 'g/4', 'f/4', 'a/4'],
  'a/4': ['a/4', 'c/5', 'g/4', 'b/4'],
  'b/4': ['g/4', 'd/5', 'a/4', 'b/4'],
  'c/5': ['d/5', 'b/4', 'c/5', 'a/4'],
  'd/5': ['e/5', 'd/5', 'b/4', 'c/5'],
  'e/5': ['c/5', 'f/5', 'd/5', 'e/5'],
  'f/5': ['f/5', 'd/5', 'c/5', 'e/5'],
};

/** The landmark a written note is counted from: the nearest, the clef's G in a tie. */
export const landmarkFor = (key: string) => [...LANDMARKS]
  .sort((a, b) => Math.abs(staffStep(a) - staffStep(key)) - Math.abs(staffStep(b) - staffStep(key)))[0];

export function landmarkQuestions(c: Copy): FretboardQuestion[][] {
  const { text, name, language } = c;
  const letterOf = (key: string): LetterNote => parseVexKey(key).letter;
  const called = (key: string) => name(letterOf(key));
  const at = (key: string) => staffPlace(key, language);

  const landmarkText: Record<string, string> = {
    'g/4': text(`${called('g/4')} fica na 2ª linha, a linha em volta da qual a clave se enrola.`, `${called('g/4')} is on the 2nd line, the line the clef curls around.`),
    'b/4': text(`${called('b/4')} fica na 3ª linha, a do meio da pauta.`, `${called('b/4')} is on the 3rd line, the middle of the staff.`),
    'e/5': text(`O ${called('e/5')} agudo fica no 4º espaço, o último da pauta.`, `High ${called('e/5')} is in the 4th space, the top one.`),
  };
  /** The way from a landmark to the note, place by place: "from G on the 2nd line, up: A". */
  const route = (from: string, to: string) => {
    const steps = staffStep(to) - staffStep(from);
    const names = Array.from({ length: Math.abs(steps) }, (_, i) => called(diatonicShift(from, Math.sign(steps) * (i + 1)))).join(', ');
    return steps > 0
      ? text(`A partir de ${called(from)}, ${at(from)}, suba: ${names}.`, `From ${called(from)}, ${at(from)}, go up: ${names}.`)
      : text(`A partir de ${called(from)}, ${at(from)}, desça: ${names}.`, `From ${called(from)}, ${at(from)}, go down: ${names}.`);
  };
  const explain = (key: string) => (landmarkText[key]
    ?? `${route(landmarkFor(key), key)} ${text(`${called(key)} fica ${at(key)}.`, `${called(key)} is ${at(key)}.`)}`);
  /** The answer and the notes around it, so counting one place off has a choice of its own. */
  const near = (key: string) => c.letterChoices(shuffle([0, 1, -1, 2].map(n => letterOf(diatonicShift(key, n)))));
  const numbered = (keys: readonly string[], highlight?: number): QuestionVisual => ({
    kind: 'notes', clef: 'treble',
    notes: keys.map((vexKey, i) => ({ vexKey, label: String(i + 1), highlight: i === highlight })),
    label: describeNotes(keys, language),
  });
  const noteChoices = [1, 2, 3, 4].map(n => ({ value: String(n), label: `${text('Nota', 'Note')} ${n}` }));

  const nameIt = LANDMARK_NOTES.map((key): FretboardQuestion => ({
    id: key,
    prompt: text('Qual nota está na pauta?', 'Which note is on the staff?'),
    answer: { kind: 'choice', visual: { kind: 'staff', vexKey: key }, choices: near(key), correct: letterOf(key) },
    explanation: explain(key),
    notation: firstPositionOf(key)[0],
  }));

  const find = LANDMARK_NOTES.map((key): FretboardQuestion => {
    const keys = FIND_NOTE[key];
    const index = keys.indexOf(key);
    return {
      id: `find-${key}`,
      prompt: text(`Qual destas notas é ${called(key)}?`, `Which of these notes is ${called(key)}?`),
      answer: { kind: 'choice', visual: numbered(keys), choices: noteChoices, correct: String(index + 1) },
      explanation: `${text(`É a nota ${index + 1}.`, `It is note ${index + 1}.`)} ${explain(key)}`,
      feedbackVisual: numbered(keys, index),
      notation: firstPositionOf(key)[0],
    };
  });

  const from = FROM_LANDMARK.map(([start, target]): FretboardQuestion => {
    const drawing = (answered: boolean): QuestionVisual => ({
      kind: 'notes', clef: 'treble',
      notes: [{ vexKey: start, label: called(start) }, { vexKey: target, label: answered ? called(target) : '?', highlight: answered }],
      label: describeNotes([start, target], language, { names: [called(start), answered ? called(target) : undefined] }),
    });
    return {
      id: `from-${start}-${target}`,
      prompt: text(`A primeira nota é ${called(start)}. Qual é a segunda?`, `The first note is ${called(start)}. Which is the second?`),
      answer: { kind: 'choice', visual: drawing(false), choices: near(target), correct: letterOf(target) },
      explanation: `${route(start, target)} ${text('Cada linha e cada espaço é uma nota da sequência.', 'Every line and every space is one note of the sequence.')}`,
      feedbackVisual: drawing(true),
      sound: { notes: [start, target].map(key => soundingMidi(firstPositionOf(key)[0])), spacing: 0.7 },
    };
  });

  const openString = LANDMARKS.flatMap((key): FretboardQuestion[] => {
    const [{ string }] = firstPositionOf(key);
    const spot = { string, fret: 0 };
    const others = LANDMARKS.filter(k => k !== key);
    // The three landmarks and a note next to this one.
    const keys = [others[0], ...(string === 1 ? [key, 'c/5'] : ['a/4', key]), others[1]];
    const index = keys.indexOf(key);
    const fact = text(`${capital(c.where(spot))}: ${called(key)}.`, `${capital(c.where(spot))}: ${called(key)}.`);
    return [{
      id: `open-${key}`,
      prompt: text('Qual corda solta toca esta nota?', 'Which open string plays this note?'),
      answer: { kind: 'choice', visual: { kind: 'staff', vexKey: key }, choices: c.stringChoices(string), correct: String(string) },
      explanation: `${landmarkText[key]} ${fact}`,
      notation: spot,
    }, {
      id: `which-open-${string}`,
      prompt: text(`Qual destas notas é a ${string + 1}ª corda solta?`, `Which of these notes is open string ${string + 1}?`),
      answer: { kind: 'choice', visual: numbered(keys), choices: noteChoices, correct: String(index + 1) },
      explanation: `${text(`É a nota ${index + 1}.`, `It is note ${index + 1}.`)} ${fact} ${landmarkText[key]}`,
      feedbackVisual: numbered(keys, index),
      notation: spot,
    }];
  });

  return [nameIt, find, from, openString];
}
