import { describeNotes, staffPlace, staffStep } from '../../music/staff-place';
import { shuffle, TREBLE_POSITIONS, type StaffPosition } from '../../music/theory';
import type { Copy, FretboardQuestion, QuestionVisual } from '../fretboard/model';
import { evenSound } from './sound';

// The Staff: lines, spaces and how far one note is from the next. No clef yet,
// so nothing here names a note.

const PLACES = TREBLE_POSITIONS.map(p => p.vexKey);

/** Two notes that move by a step (to the place next door) or a skip (over one place), up and down. */
export const MOVES: readonly [string, string][] = [
  ['e/4', 'f/4'], ['a/4', 'b/4'], ['c/5', 'd/5'], ['e/5', 'f/5'],
  ['g/4', 'f/4'], ['b/4', 'a/4'], ['d/5', 'c/5'], ['f/5', 'e/5'],
  ['e/4', 'g/4'], ['f/4', 'a/4'], ['b/4', 'd/5'], ['c/5', 'e/5'],
  ['g/4', 'e/4'], ['c/5', 'a/4'], ['d/5', 'b/4'], ['f/5', 'd/5'],
];

/** "Which note is on line 3?": the answer's place, the same number the other way (space 3), and two near it. */
export const WHICH_NOTE: Record<string, readonly string[]> = {
  'e/4': ['g/4', 'e/4', 'f/4', 'a/4'],
  'f/4': ['e/4', 'a/4', 'f/4', 'g/4'],
  'g/4': ['a/4', 'b/4', 'f/4', 'g/4'],
  'a/4': ['g/4', 'c/5', 'a/4', 'b/4'],
  'b/4': ['c/5', 'g/4', 'b/4', 'd/5'],
  'c/5': ['c/5', 'b/4', 'e/5', 'a/4'],
  'd/5': ['b/4', 'e/5', 'c/5', 'd/5'],
  'e/5': ['d/5', 'e/5', 'f/5', 'c/5'],
  'f/5': ['d/5', 'f/5', 'c/5', 'e/5'],
};

export function staffQuestions(c: Copy): FretboardQuestion[][] {
  const { text, language } = c;
  const capital = (s: string) => s[0].toUpperCase() + s.slice(1);
  const placeName = (p: StaffPosition) => (p.kind === 'line'
    ? text(`${p.index}ª linha`, `line ${p.index}`) : text(`${p.index}º espaço`, `space ${p.index}`));
  /** "on line 3", "in space 2"; "na 3ª linha", "no 2º espaço". */
  const there = (p: StaffPosition) => (p.kind === 'line' ? text(`na ${placeName(p)}`, `on ${placeName(p)}`) : text(`no ${placeName(p)}`, `in ${placeName(p)}`));
  const positionOf = (key: string) => TREBLE_POSITIONS.find(p => p.vexKey === key)!;
  const drawing = (keys: readonly string[], numbered: boolean, highlight?: number): QuestionVisual => ({
    kind: 'notes', clef: 'none',
    notes: keys.map((vexKey, i) => ({ vexKey, duration: 'q', ...(numbered ? { label: String(i + 1) } : {}), highlight: i === highlight })),
    label: describeNotes(keys, language, { clef: false }),
  });
  const fromBottom = text('Linhas e espaços são contados de baixo para cima.', 'Lines and spaces are counted from the bottom up.');

  const lines = (n: number) => (n === 0 ? text('nenhuma linha', 'no line') : n === 1 ? text('uma linha', 'one line') : text(`${n} linhas`, `${n} lines`));
  const around = ({ kind, index }: StaffPosition) => (kind === 'line'
    ? text(`Pauta sem clave, com uma nota: uma linha passa pelo meio dela, com ${lines(index - 1)} abaixo e ${lines(5 - index)} acima.`,
      `Staff without a clef, with one note: a line runs through the middle of it, with ${lines(index - 1)} below and ${lines(5 - index)} above.`)
    : text(`Pauta sem clave, com uma nota: nenhuma linha passa pelo meio dela, e há ${lines(index)} abaixo e ${lines(5 - index)} acima.`,
      `Staff without a clef, with one note: no line runs through the middle of it, and there ${index === 1 ? 'is' : 'are'} ${lines(index)} below and ${lines(5 - index)} above.`));

  const place = TREBLE_POSITIONS.map((target, i): FretboardQuestion => {
    // Four places in a row with the answer and the one that shares its number, the space of a line or the line of a
    // space. Where the row starts is random, so the answer is not always the same button.
    const partner = TREBLE_POSITIONS.findIndex(p => p !== target && p.index === target.index);
    const [from] = shuffle([0, 1, 2, 3, 4, 5].filter(first => [i, partner].every(k => k < 0 || (k >= first && k <= first + 3))));
    return {
      id: target.vexKey,
      prompt: text('Em que linha ou espaço está a nota?', 'Where is the note: on which line, or in which space?'),
      answer: {
        kind: 'choice',
        // Where the note sits is the question, so its description counts the lines around it instead of naming the place.
        visual: {
          kind: 'notes', clef: 'none', notes: [{ vexKey: target.vexKey, duration: 'q' }],
          label: around(target),
        },
        choices: TREBLE_POSITIONS.slice(from, from + 4)
          .map(p => ({ value: `${p.kind}-${p.index}`, label: capital(placeName(p)) })),
        correct: `${target.kind}-${target.index}`,
      },
      explanation: `${fromBottom} ${text(`A nota está ${there(target)}.`, `The note is ${there(target)}.`)} ${target.kind === 'line'
        ? text('A linha passa pelo meio da nota.', 'The line runs through the middle of the note.')
        : text('A nota cabe entre duas linhas.', 'The note fits between two lines.')}`,
    };
  });

  const moveLabels: Record<string, string> = {
    '1': text('Sobe por passo', 'Up by a step'), '-1': text('Desce por passo', 'Down by a step'),
    '2': text('Sobe por salto', 'Up by a skip'), '-2': text('Desce por salto', 'Down by a skip'),
  };
  const move = MOVES.map((pair): FretboardQuestion => {
    const steps = staffStep(pair[1]) - staffStep(pair[0]);
    const [from, to] = pair.map(key => staffPlace(key, language));
    return {
      id: `move-${pair.join('-')}`,
      prompt: text('Como a melodia vai da 1ª para a 2ª nota?', 'How does the melody move from the 1st note to the 2nd?'),
      answer: {
        kind: 'choice', visual: drawing(pair, true),
        choices: [1, -1, 2, -2].map(n => ({ value: String(n), label: moveLabels[n] })), correct: String(steps),
      },
      explanation: `${text(`A 1ª nota está ${from}; a 2ª, ${to}.`, `The 1st note is ${from}; the 2nd is ${to}.`)} ${Math.abs(steps) === 1
        ? text('É a posição vizinha, de linha para espaço ou de espaço para linha: um passo.', 'That is the place next door, from a line to a space or a space to a line: a step.')
        : text('Uma posição foi pulada, de linha para linha ou de espaço para espaço: um salto.', 'One place was skipped, from line to line or space to space: a skip.')}`,
      sound: { rhythm: evenSound([...pair]) },
    };
  });

  // Its description says where each note is, which is the answer: without it, there would be none for a screen reader.
  const which = PLACES.map((key): FretboardQuestion => {
    const keys = WHICH_NOTE[key];
    const at = keys.indexOf(key);
    return {
      id: `which-${key}`,
      prompt: text(`Qual destas notas está ${there(positionOf(key))}?`, `Which of these notes is ${there(positionOf(key))}?`),
      answer: {
        kind: 'choice', visual: drawing(keys, true),
        choices: [1, 2, 3, 4].map(n => ({ value: String(n), label: `${text('Nota', 'Note')} ${n}` })), correct: String(at + 1),
      },
      explanation: `${fromBottom} ${text(`A nota ${at + 1} é a que está ${there(positionOf(key))}.`, `Note ${at + 1} is the one ${there(positionOf(key))}.`)}`,
      feedbackVisual: drawing(keys, true, at),
    };
  });

  return [place, move, which];
}
