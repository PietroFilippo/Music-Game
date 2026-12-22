import type { DiagramNote } from '../../components/StaffDiagram';
import { positionKey, soundingMidi, type FretPosition } from '../../music/guitar';
import { describeNotes, staffPlace } from '../../music/staff-place';
import { shuffle } from '../../music/theory';
import { buildLine, lineSound, timingInSeconds, type RhythmLine, type RhythmTiming } from '../../music/timing';
import type { Language } from '../../types';
import type { Choice, Copy, FretboardQuestion, QuestionVisual } from '../fretboard/model';

// From Sound to Paper: time runs left to right and higher on the staff means
// higher in pitch, on the staff and on the neck, before any note has a name.

export type Contour = 'up' | 'down' | 'arch' | 'valley';
export const CONTOURS: readonly Contour[] = ['up', 'down', 'arch', 'valley'];

/** Four notes each, all between E4 and F5, three for each contour. */
export const CONTOUR_MELODIES: Record<Contour, readonly (readonly string[])[]> = {
  up: [['e/4', 'f/4', 'a/4', 'c/5'], ['g/4', 'a/4', 'b/4', 'd/5'], ['f/4', 'a/4', 'c/5', 'e/5']],
  down: [['d/5', 'b/4', 'a/4', 'g/4'], ['c/5', 'a/4', 'g/4', 'e/4'], ['f/5', 'e/5', 'c/5', 'a/4']],
  arch: [['e/4', 'a/4', 'c/5', 'g/4'], ['g/4', 'c/5', 'b/4', 'f/4'], ['a/4', 'b/4', 'e/5', 'c/5']],
  valley: [['c/5', 'a/4', 'f/4', 'b/4'], ['b/4', 'e/4', 'g/4', 'a/4'], ['e/5', 'c/5', 'b/4', 'd/5']],
};

/** Melodies to hear: each set holds one of every contour, on the same four notes, and any of them can be the one played. */
export const HEARD_SETS: readonly Record<Contour, readonly string[]>[] = [
  { up: ['e/4', 'g/4', 'a/4', 'c/5'], down: ['c/5', 'a/4', 'g/4', 'e/4'], arch: ['e/4', 'a/4', 'c/5', 'g/4'], valley: ['c/5', 'g/4', 'e/4', 'a/4'] },
  { up: ['g/4', 'a/4', 'c/5', 'e/5'], down: ['e/5', 'c/5', 'a/4', 'g/4'], arch: ['g/4', 'c/5', 'e/5', 'a/4'], valley: ['e/5', 'a/4', 'g/4', 'c/5'] },
  { up: ['f/4', 'a/4', 'c/5', 'e/5'], down: ['e/5', 'c/5', 'a/4', 'f/4'], arch: ['f/4', 'c/5', 'e/5', 'a/4'], valley: ['e/5', 'a/4', 'f/4', 'c/5'] },
];

/** Four notes on the staff, no two at the same height, for "which is the highest?". */
export const HEIGHT_NOTES: readonly (readonly string[])[] = [
  ['g/4', 'c/5', 'e/4', 'a/4'],
  ['d/5', 'b/4', 'f/4', 'e/5'],
  ['a/4', 'f/4', 'b/4', 'g/4'],
  ['c/5', 'f/5', 'd/5', 'b/4'],
  ['e/4', 'd/5', 'g/4', 'f/5'],
];

/**
 * Four places on the neck, for "which sounds higher?": all on one string, or all at one fret (0 is open), so one
 * rule decides.
 */
export const HEIGHT_PLACES: readonly { on: 'string' | 'fret'; places: readonly FretPosition[] }[] = [
  { on: 'string', places: [{ string: 0, fret: 5 }, { string: 0, fret: 1 }, { string: 0, fret: 8 }, { string: 0, fret: 3 }] },
  { on: 'string', places: [{ string: 5, fret: 7 }, { string: 5, fret: 10 }, { string: 5, fret: 5 }, { string: 5, fret: 2 }] },
  { on: 'string', places: [{ string: 2, fret: 2 }, { string: 2, fret: 9 }, { string: 2, fret: 4 }, { string: 2, fret: 7 }] },
  { on: 'fret', places: [{ string: 3, fret: 0 }, { string: 0, fret: 0 }, { string: 5, fret: 0 }, { string: 2, fret: 0 }] },
  { on: 'fret', places: [{ string: 4, fret: 0 }, { string: 5, fret: 0 }, { string: 1, fret: 0 }, { string: 3, fret: 0 }] },
  { on: 'fret', places: [{ string: 1, fret: 5 }, { string: 4, fret: 5 }, { string: 2, fret: 5 }, { string: 0, fret: 5 }] },
];

/** How fast these melodies play: four even notes, without clicks, since the beat comes later in the module. */
export const MELODY_TEMPO = 80;
const evenLine = (keys: readonly string[]): RhythmLine => buildLine('4/4', keys.map(() => 'q').join(' '), keys);
/** Even notes one after another, as Listen plays them. */
export const evenSound = (keys: readonly string[]): RhythmTiming => lineSound(evenLine(keys), { tempo: MELODY_TEMPO });

/** Where each note of a drawn melody sits, for the choices' names: "1st line, 2nd line, 3rd space…". */
export const placesInWords = (keys: readonly string[], language: Language) => {
  const places = keys.map(key => staffPlace(key, language).replace(/^(na|no|on the|in the) /, '')).join(', ');
  return places[0].toUpperCase() + places.slice(1);
};

/** A short name for a melody in question IDs, e.g. "e4.g4.a4.c5". */
export const melodyId = (keys: readonly string[]) => keys.map(key => key.replace('/', '')).join('.');

export function soundQuestions(c: Copy): FretboardQuestion[][] {
  const { text, language } = c;
  const drawing = (keys: readonly string[], numbered = false, highlight?: number): QuestionVisual => ({
    kind: 'notes', clef: 'none',
    notes: keys.map((vexKey, i): DiagramNote => ({
      vexKey, duration: 'q', ...(numbered ? { label: String(i + 1) } : {}), ...(i === highlight ? { highlight: true } : {}),
    })),
    label: describeNotes(keys, language, { clef: false }),
  });
  const contourLabel: Record<Contour, string> = {
    up: text('Sobe', 'Goes up'),
    down: text('Desce', 'Goes down'),
    arch: text('Sobe e depois desce', 'Goes up, then down'),
    valley: text('Desce e depois sobe', 'Goes down, then up'),
  };
  const contourWhy: Record<Contour, string> = {
    up: text('Cada nota está mais acima na pauta do que a anterior: o som sobe, do grave para o agudo.',
      'Each note sits higher on the staff than the one before: the sound goes up, from low to high.'),
    down: text('Cada nota está mais abaixo na pauta do que a anterior: o som desce, do agudo para o grave.',
      'Each note sits lower on the staff than the one before: the sound goes down, from high to low.'),
    arch: text('As notas vão para cima na pauta e depois voltam para baixo: o som sobe e depois desce.',
      'The notes climb the staff and then come back down: the sound goes up, then down.'),
    valley: text('As notas vão para baixo na pauta e depois voltam para cima: o som desce e depois sobe.',
      'The notes go down the staff and then climb back: the sound goes down, then up.'),
  };

  const contour = CONTOURS.flatMap(shape => CONTOUR_MELODIES[shape].map((keys): FretboardQuestion => ({
    id: `shape-${melodyId(keys)}`,
    prompt: text('Lendo da esquerda para a direita, o que a melodia faz?', 'Reading from left to right, what does the melody do?'),
    answer: {
      kind: 'choice', visual: drawing(keys),
      choices: CONTOURS.map(value => ({ value, label: contourLabel[value] })), correct: shape,
    },
    explanation: contourWhy[shape],
    sound: { rhythm: evenSound(keys) },
  })));

  const heard = HEARD_SETS.flatMap(set => CONTOURS.map((shape): FretboardQuestion => {
    const rhythm = evenSound(set[shape]);
    return {
      id: `hear-${melodyId(set[shape])}`,
      prompt: text('Ouça a melodia e escolha o desenho dela.', 'Listen to the melody and pick its drawing.'),
      answer: {
        kind: 'choice',
        visual: { kind: 'listen', rhythm, label: text('Quatro notas, uma depois da outra.', 'Four notes, one after another.') },
        choices: shuffle(CONTOURS.map((value): Choice => ({
          value: melodyId(set[value]), label: placesInWords(set[value], language), notation: evenLine(set[value]),
        }))),
        correct: melodyId(set[shape]),
      },
      explanation: `${text('Você ouviu esta melodia.', 'This is the melody you heard.')} ${contourWhy[shape]}`,
      feedbackVisual: drawing(set[shape]),
      sound: { rhythm },
      timeScale: 1.5,
      extraSeconds: Math.round(2 * timingInSeconds(rhythm).duration),
    };
  }));

  const numbered = (noun: string): Choice[] => [1, 2, 3, 4].map(n => ({ value: String(n), label: `${noun} ${n}` }));
  const highest = <T,>(items: readonly T[], height: (item: T) => number, most: boolean) => {
    const heights = items.map(height);
    return heights.indexOf(most ? Math.max(...heights) : Math.min(...heights));
  };

  const onStaff = HEIGHT_NOTES.flatMap(keys => [true, false].map((high): FretboardQuestion => {
    const step = (key: string) => Number(key.split('/')[1]) * 7 + 'cdefgab'.indexOf(key[0]);
    const at = highest(keys, step, high);
    return {
      id: `${high ? 'highest' : 'lowest'}-${melodyId(keys)}`,
      prompt: high ? text('Qual destas notas é a mais aguda?', 'Which of these notes is the highest?')
        : text('Qual destas notas é a mais grave?', 'Which of these notes is the lowest?'),
      answer: { kind: 'choice', visual: drawing(keys, true), choices: numbered(text('Nota', 'Note')), correct: String(at + 1) },
      explanation: high
        ? text(`A nota ${at + 1} é a que está mais acima na pauta, então é a mais aguda. A ordem da esquerda para a direita só diz qual toca primeiro.`,
          `Note ${at + 1} sits highest on the staff, so it is the highest in pitch. The order from left to right only says which one plays first.`)
        : text(`A nota ${at + 1} é a que está mais abaixo na pauta, então é a mais grave. A ordem da esquerda para a direita só diz qual toca primeiro.`,
          `Note ${at + 1} sits lowest on the staff, so it is the lowest in pitch. The order from left to right only says which one plays first.`),
      feedbackVisual: drawing(keys, true, at),
      sound: { rhythm: evenSound(keys) },
    };
  }));

  const onNeck = HEIGHT_PLACES.flatMap(({ on, places }) => [true, false].map((high): FretboardQuestion => {
    const at = highest(places, soundingMidi, high);
    const board = (answered: boolean) => ({
      markers: places.map((p, i) => ({ ...p, label: String(i + 1), tone: (answered && i === at ? 'accent' : 'plain') as 'accent' | 'plain' })),
      stringLabels: 'none' as const,
    });
    const which = text(`A posição ${at + 1}`, `Place ${at + 1}`);
    const rule = on === 'string'
      ? text('Na mesma corda, quanto mais perto do corpo da guitarra (à direita no desenho) você aperta, mais agudo é o som.',
        'On one string, the closer to the guitar’s body you press (to the right in the drawing), the higher the sound.')
      : text(`${places[0].fret === 0 ? 'Entre as cordas soltas' : 'Na mesma casa'}, as cordas mais finas soam mais agudas. No desenho, a mais fina é a linha de cima.`,
        `${places[0].fret === 0 ? 'Among the open strings' : 'At the same fret'}, thinner strings sound higher. In the drawing, the thinnest is the top line.`);
    return {
      id: `${high ? 'higher' : 'lower'}-${places.map(positionKey).join('.')}`,
      prompt: high ? text('Qual destas posições soa mais aguda?', 'Which of these places sounds the highest?')
        : text('Qual destas posições soa mais grave?', 'Which of these places sounds the lowest?'),
      answer: { kind: 'choice', visual: { kind: 'board', board: board(false) }, choices: numbered(text('Posição', 'Place')), correct: String(at + 1) },
      explanation: `${rule} ${high ? text(`${which} é a mais aguda.`, `${which} is the highest.`) : text(`${which} é a mais grave.`, `${which} is the lowest.`)}`,
      reveal: board(true),
      sound: { notes: places.map(soundingMidi), spacing: 0.7 },
    };
  }));

  return [contour, heard, onStaff, onNeck];
}
