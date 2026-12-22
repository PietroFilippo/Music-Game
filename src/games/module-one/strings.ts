import { OPEN_STRING_LETTERS, positionKey, soundingMidi, type FretPosition } from '../../music/guitar';
import type { LetterNote } from '../../music/notes';
import { shuffle } from '../../music/theory';
import { STRINGS, type BoardView, type Copy, type FretboardQuestion } from '../fretboard/model';

const OPEN_NOTE_CHOICES: LetterNote[] = ['E', 'A', 'D', 'G', 'B'];

/** Places to find from their tab: one on each string, at different frets. */
export const TAB_PLACES: readonly FretPosition[] = [
  { string: 5, fret: 3 }, { string: 4, fret: 2 }, { string: 3, fret: 5 }, { string: 2, fret: 0 }, { string: 1, fret: 1 }, { string: 0, fret: 3 },
];

// Strings and Tuning: string numbers, open-string notes and places written as tab. The staff comes later in the
// module, so the feedback plays the string without writing it as notation.
export function stringQuestions(c: Copy): FretboardQuestion[][] {
  const { text, name, short } = c;
  const tuning = [5, 4, 3, 2, 1, 0].map(s => short(OPEN_STRING_LETTERS[s])).join(' – ');
  const openReveal = (s: number): BoardView => ({
    highlightStrings: [s],
    markers: [{ string: s, fret: 0, label: short(OPEN_STRING_LETTERS[s]), tone: 'accent' }],
    stringLabels: 'both',
  });

  const openSound = (s: number) => ({ notes: [soundingMidi({ string: s, fret: 0 })] });

  const highlighted = STRINGS.map((s): FretboardQuestion => ({
    id: `number-${s}`,
    prompt: text('Qual corda está destacada?', 'Which string is highlighted?'),
    answer: {
      kind: 'choice',
      visual: { kind: 'board', board: { highlightStrings: [s], stringLabels: 'none' } },
      choices: c.stringChoices(s),
      correct: String(s),
    },
    explanation: text(
      `É a ${s + 1}ª corda (${name(OPEN_STRING_LETTERS[s])}). A numeração vai da corda mais fina e aguda (1ª) até a mais grossa e grave (6ª); nos diagramas e na tablatura, a 1ª fica em cima.`,
      `It is string ${s + 1} (${name(OPEN_STRING_LETTERS[s])}). Numbering runs from the thinnest, highest string (1) to the thickest, lowest (6); diagrams and tab put string 1 on top.`,
    ),
    reveal: openReveal(s),
  }));

  const openNotes = STRINGS.map((s): FretboardQuestion => {
    const letter = OPEN_STRING_LETTERS[s];
    return {
      id: `open-${s}`,
      prompt: text(`Qual nota soa na ${s + 1}ª corda solta?`, `Which note does open string ${s + 1} play?`),
      answer: {
        kind: 'choice',
        visual: {
          kind: 'board',
          board: { highlightStrings: [s], markers: [{ string: s, fret: 0, label: '?', tone: 'accent' }], stringLabels: 'number' },
        },
        choices: c.letterChoices(shuffle([letter, ...shuffle(OPEN_NOTE_CHOICES.filter(l => l !== letter)).slice(0, 3)])),
        correct: letter,
      },
      explanation: text(
        `Afinação padrão, da 6ª para a 1ª corda: ${tuning}. A ${s + 1}ª corda solta é ${name(letter)}.`,
        `Standard tuning from string 6 to string 1: ${tuning}. Open string ${s + 1} is ${name(letter)}.`,
      ),
      reveal: openReveal(s),
      sound: openSound(s),
    };
  });

  const fromTab = TAB_PLACES.map((place): FretboardQuestion => ({
    id: `tab-${positionKey(place)}`,
    prompt: text('Toque no braço o lugar escrito na tablatura.', 'Tap the place on the neck that the tab shows.'),
    answer: {
      kind: 'board', visual: { kind: 'tab', position: place },
      board: { stringLabels: 'number', showFretNumbers: true, frets: 5 }, accepts: [place],
    },
    explanation: place.fret === 0
      ? text(`O 0 é a corda solta: ${place.string + 1}ª corda solta. A linha de cima da tablatura é a 1ª corda.`,
        `A 0 means the open string: open string ${place.string + 1}. The top line of the tab is string 1.`)
      : text(`A linha diz a corda e o número diz a casa: ${place.string + 1}ª corda, casa ${place.fret}. A linha de cima da tablatura é a 1ª corda.`,
        `The line gives the string and the number gives the fret: string ${place.string + 1}, fret ${place.fret}. The top line of the tab is string 1.`),
    reveal: { markers: [{ ...place, label: String(place.fret), tone: 'accent' }], stringLabels: 'number', showFretNumbers: true, frets: 5 },
    sound: { notes: [soundingMidi(place)] },
  }));

  // E is skipped: two strings share it.
  const tunedTo = [4, 3, 2, 1].map((s): FretboardQuestion => {
    const letter = OPEN_STRING_LETTERS[s];
    return {
      id: `tuned-${s}`,
      prompt: text(`Qual corda solta é afinada em ${name(letter)}?`, `Which open string is tuned to ${name(letter)}?`),
      answer: {
        kind: 'choice',
        visual: { kind: 'board', board: { stringLabels: 'number' } },
        choices: c.stringChoices(s),
        correct: String(s),
      },
      explanation: text(
        `Da 6ª para a 1ª corda: ${tuning}. ${name(letter)} é a ${s + 1}ª corda.`,
        `From string 6 to string 1: ${tuning}. ${name(letter)} is string ${s + 1}.`,
      ),
      reveal: openReveal(s),
      sound: openSound(s),
    };
  });

  return [highlighted, openNotes, fromTab, tunedTo];
}
