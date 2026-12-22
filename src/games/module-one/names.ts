import { LETTERS, noteLabel, type LetterNote } from '../../music/notes';
import { shuffle } from '../../music/theory';
import type { Choice, Copy, FretboardQuestion, QuestionVisual } from '../fretboard/model';

// Note Names: the seven names in order, up and down, and their letters and solfège.

/** The name `steps` places up (or down, when negative) the cycle. */
export const nameAfter = (letter: LetterNote, steps: number): LetterNote => LETTERS[(((LETTERS.indexOf(letter) + steps) % 7) + 7) % 7];

/**
 * Four names in a row around the answer, which can be any of the four: with it always in the same place among
 * them, the choices would give it away. `mistaken` is a name that a likely mistake leads to, at most three away.
 */
export function nearbyNames(c: Copy, letter: LetterNote, mistaken = letter): Choice[] {
  const rows = [0, 1, 2, 3].map(from => [0, 1, 2, 3].map(k => nameAfter(letter, k - from))).filter(row => row.includes(mistaken));
  return c.letterChoices(shuffle(shuffle(rows)[0]));
}

export function nameQuestions(c: Copy): FretboardQuestion[][] {
  const { text, name, language } = c;
  /** A row to read, whose names do not break in two ("B / Ti"). */
  const shown = (items: string[]): QuestionVisual => ({ kind: 'text', text: items.map(item => item.replace(/ /g, '\u00a0')).join(' → '), asked: true });
  /** One and two places from the starting note, both ways: going the wrong way, or skipping when it should not, has a choice. */
  const around = (letter: LetterNote) => c.letterChoices(shuffle([1, -1, 2, -2].map(k => nameAfter(letter, k))));
  const cycle = (from: LetterNote, count: number, step: 1 | -1 = 1) => Array.from({ length: count }, (_, i) => name(nameAfter(from, i * step)));
  const upward = text(`A ordem para cima: ${cycle('C', 8).join(' → ')}, e o ciclo recomeça.`, `The order going up: ${cycle('C', 8).join(' → ')}, and the cycle starts again.`);
  const downward = text(`A ordem para baixo: ${cycle('C', 8, -1).join(' → ')}, e o ciclo recomeça.`, `The order going down: ${cycle('C', 8, -1).join(' → ')}, and the cycle starts again.`);

  // IDs from before this bank also taught the order: "C-true" asks for the letter of Do, "C-false" for the solfège name of C.
  const translate = LETTERS.flatMap(letter => [false, true].map((toLetter): FretboardQuestion => ({
    id: `${letter}-${toLetter}`,
    prompt: toLetter ? text('Qual letra representa esta nota?', 'Which letter stands for this note?')
      : text('Que nota esta letra representa?', 'Which solfège name goes with this letter?'),
    answer: {
      kind: 'choice',
      visual: { kind: 'text', text: noteLabel(letter, toLetter ? 'solfege' : 'letter', language), asked: true },
      choices: shuffle([letter, ...shuffle(LETTERS.filter(l => l !== letter)).slice(0, 3)])
        .map(value => ({ value, label: noteLabel(value, toLetter ? 'letter' : 'solfege', language) })),
      correct: letter,
    },
    explanation: text(
      `${letter} = ${noteLabel(letter, 'solfege', 'pt')}. As letras seguem a mesma ordem das notas: ${LETTERS.map(l => `${l} ${noteLabel(l, 'solfege', 'pt')}`).join(', ')}.`,
      `${letter} = ${noteLabel(letter, 'solfege', 'en')}. The letters follow the same order as the solfège names: ${LETTERS.map(l => `${l} ${noteLabel(l, 'solfege', 'en')}`).join(', ')}.`,
    ),
  })));

  const neighbor = LETTERS.flatMap(letter => ([1, -1] as const).map((step): FretboardQuestion => {
    const correct = nameAfter(letter, step);
    return {
      id: `${step > 0 ? 'above' : 'below'}-${letter}`,
      prompt: step > 0 ? text(`Subindo, qual nota vem logo depois de ${name(letter)}?`, `Going up, which note comes right after ${name(letter)}?`)
        : text(`Descendo, qual nota vem logo depois de ${name(letter)}?`, `Going down, which note comes right after ${name(letter)}?`),
      answer: { kind: 'choice', visual: shown([name(letter), '?']), choices: around(letter), correct },
      explanation: `${name(letter)} → ${name(correct)}. ${step > 0 ? upward : downward}`,
    };
  }));

  const missing = LETTERS.flatMap(letter => ([1, -1] as const).map((step): FretboardQuestion => {
    // Four notes in a row with the third one hidden; the choices are the four that the row does not show.
    const row = cycle(nameAfter(letter, -2 * step), 4, step);
    return {
      id: `missing-${step > 0 ? 'up' : 'down'}-${letter}`,
      prompt: step > 0 ? text('As notas estão subindo. Qual falta?', 'The notes are going up. Which one is missing?')
        : text('As notas estão descendo. Qual falta?', 'The notes are going down. Which one is missing?'),
      answer: { kind: 'choice', visual: shown(row.map((n, i) => (i === 2 ? '?' : n))), choices: c.letterChoices(shuffle([0, 2, 3, 4].map(k => nameAfter(letter, k * step)))), correct: letter },
      explanation: `${row.join(' → ')}. ${step > 0 ? upward : downward}`,
    };
  }));

  const skip = LETTERS.flatMap(letter => ([1, -1] as const).map((step): FretboardQuestion => {
    const correct = nameAfter(letter, 2 * step);
    const between = nameAfter(letter, step);
    return {
      id: `skip-${step > 0 ? 'up' : 'down'}-${letter}`,
      prompt: step > 0 ? text(`Subindo a partir de ${name(letter)}, pule uma nota. Em qual você chega?`, `Going up from ${name(letter)}, skip one note. Which one do you land on?`)
        : text(`Descendo a partir de ${name(letter)}, pule uma nota. Em qual você chega?`, `Going down from ${name(letter)}, skip one note. Which one do you land on?`),
      answer: { kind: 'choice', visual: shown([name(letter), '…', '?']), choices: around(letter), correct },
      explanation: text(
        `${name(letter)} → (${name(between)}) → ${name(correct)}: ${name(between)} é a nota pulada. ${step > 0 ? upward : downward}`,
        `${name(letter)} → (${name(between)}) → ${name(correct)}: ${name(between)} is the one skipped. ${step > 0 ? upward : downward}`,
      ),
    };
  }));

  return [translate, neighbor, missing, skip];
}
