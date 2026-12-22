import { fretsForVexKey, positionKey } from '../../music/guitar';
import type { LetterNote } from '../../music/notes';
import { describeNotes, staffPlace } from '../../music/staff-place';
import { shuffle } from '../../music/theory';
import type { BoardView, Copy, FretboardQuestion, QuestionVisual } from '../fretboard/model';
import { capital, diatonicShift, firstPositionOf, parseVexKey, readingCopy } from '../module-five/common';

// From the Staff to the Neck: the notes on the staff, E4 to G5, in first position.

/** Written E4 (string 4, fret 2) to G5 (string 1, fret 3): the natural notes on and just above the staff. */
export const NECK_NOTES = ['e/4', 'f/4', 'g/4', 'a/4', 'b/4', 'c/5', 'd/5', 'e/5', 'f/5', 'g/5'] as const;
/** The frets these questions draw: first position and one more. */
export const NECK_VIEW = 5;
/** Every place on those frets that plays the written note; the first is the one in first position. */
export const shownPlaces = (key: string) => fretsForVexKey(key, NECK_VIEW);

/** Four written notes for "which one is played there?": the answer, two neighbors and one on another string. */
export const PLACE_NOTES: Record<string, readonly string[]> = {
  'e/4': ['f/4', 'e/4', 'a/4', 'g/4'],
  'f/4': ['e/4', 'g/4', 'c/5', 'f/4'],
  'g/4': ['g/4', 'b/4', 'a/4', 'f/4'],
  'a/4': ['b/4', 'g/4', 'a/4', 'c/5'],
  'b/4': ['a/4', 'b/4', 'e/5', 'c/5'],
  'c/5': ['d/5', 'f/5', 'b/4', 'c/5'],
  'd/5': ['c/5', 'g/5', 'd/5', 'e/5'],
  'e/5': ['e/5', 'd/5', 'b/4', 'f/5'],
  'f/5': ['g/5', 'c/5', 'f/5', 'e/5'],
  'g/5': ['d/5', 'g/5', 'f/5', 'e/5'],
};

export function neckQuestions(c: Copy): FretboardQuestion[][] {
  const { text, language } = c;
  const r = readingCopy(c);
  const letterOf = (key: string): LetterNote => parseVexKey(key).letter;
  const called = (key: string) => c.name(letterOf(key));
  const place = (key: string) => firstPositionOf(key)[0];
  const board = (markers: BoardView['markers'] = []): BoardView => ({ markers, stringLabels: 'both', showFretNumbers: true, frets: NECK_VIEW });
  const reveal = (key: string) => board(shownPlaces(key).map((p, i) => r.marker(p, key, i === 0 ? 'accent' : 'plain')));

  /** "D is on the 4th line: string 2, fret 3." and the other places the drawing shows, if any. */
  const located = (key: string) => {
    const others = shownPlaces(key).slice(1);
    return `${text(`${called(key)} fica ${staffPlace(key, 'pt')}`, `${called(key)} is ${staffPlace(key, 'en')}`)}: ${c.where(place(key))}.${others.length
      ? text(` O mesmo som também está ${r.atPlaces(others)}.`, ` The same sound is also ${r.atPlaces(others)}.`) : ''}`;
  };

  const nameIt = NECK_NOTES.map((key): FretboardQuestion => ({
    id: key,
    prompt: text('Qual é o nome desta nota?', 'What is the name of this note?'),
    answer: {
      kind: 'choice', visual: { kind: 'staff', vexKey: key },
      choices: c.letterChoices(shuffle([0, 1, -1, -2].map(n => letterOf(diatonicShift(key, n))))), correct: letterOf(key),
    },
    explanation: located(key),
    reveal: reveal(key),
    notation: place(key),
  }));

  const tap = NECK_NOTES.map((key): FretboardQuestion => ({
    id: `tap-${key}`,
    prompt: text('Toque no braço a nota escrita.', 'Tap the written note on the neck.'),
    answer: { kind: 'board', visual: { kind: 'staff', vexKey: key }, board: board(), accepts: shownPlaces(key) },
    explanation: located(key),
    reveal: reveal(key),
    notation: place(key),
  }));

  const drawing = (keys: readonly string[], highlight?: number): QuestionVisual => ({
    kind: 'notes', clef: 'treble',
    notes: keys.map((vexKey, i) => ({ vexKey, label: String(i + 1), highlight: i === highlight })),
    label: describeNotes(keys, language),
  });
  const written = NECK_NOTES.map((key): FretboardQuestion => {
    const keys = PLACE_NOTES[key];
    const index = keys.indexOf(key);
    const where = c.where(place(key));
    return {
      id: `written-${positionKey(place(key))}`,
      prompt: text(`Qual destas notas é tocada na ${where}?`, `Which of these notes is played on ${where}?`),
      answer: {
        kind: 'choice', visual: drawing(keys),
        choices: [1, 2, 3, 4].map(n => ({ value: String(n), label: `${text('Nota', 'Note')} ${n}` })), correct: String(index + 1),
      },
      explanation: `${text(`É a nota ${index + 1}.`, `It is note ${index + 1}.`)} ${capital(located(key))}`,
      feedbackVisual: drawing(keys, index),
      reveal: reveal(key),
      notation: place(key),
    };
  });

  return [nameIt, tap, written];
}
