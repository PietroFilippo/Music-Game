import { positionKey, soundingMidi, vexKeyToMidi, writtenVexKey } from '../../music/guitar';
import type { MeasureNote } from '../../music/measure';
import { describeRingedNote } from '../../music/staff-place';
import type { Copy, ModuleTwoQuestion as Question } from '../fretboard/model';
import { measureSound } from '../module-two/reading';
import { FIRST_POSITION, firstPositionOf, notated, placesOf, readingCopy, readingVexKey } from './common';

/** Every written note first position reaches, chromatically: E3 (open string 6) to G♯5 (string 1, fret 4). */
export const FIRST_POSITION_NOTES = Array.from(
  { length: vexKeyToMidi('g#/5') - vexKeyToMidi('e/3') + 1 },
  (_, i) => readingVexKey(vexKeyToMidi('e/3') + i),
);

/**
 * One-measure phrases of four quarter notes that sit in first position:
 * steps and small leaps, most of them crossing strings. Written with naturals
 * and sharps only, as the staff spells a tab position.
 */
export const PHRASES: readonly (readonly string[])[] = [
  ['e/3', 'f/3', 'g/3', 'a/3'],
  ['a/3', 'b/3', 'c/4', 'd/4'],
  ['d/4', 'e/4', 'f/4', 'g/4'],
  ['g/4', 'a/4', 'b/4', 'c/5'],
  ['b/4', 'c/5', 'd/5', 'e/5'],
  ['g/5', 'f/5', 'e/5', 'd/5'],
  ['e/3', 'g/3', 'b/3', 'e/4'],
  ['e/3', 'g#/3', 'b/3', 'e/4'],
  ['g/3', 'b/3', 'd/4', 'g/4'],
  ['a/3', 'c/4', 'e/4', 'a/4'],
  ['a/3', 'c#/4', 'e/4', 'a/4'],
  ['c/4', 'e/4', 'g/4', 'c/5'],
  ['d/4', 'f#/4', 'a/4', 'd/5'],
  ['f#/3', 'g/3', 'a/3', 'b/3'],
  ['b/3', 'c#/4', 'd/4', 'e/4'],
  ['g#/4', 'a/4', 'b/4', 'c/5'],
  ['e/4', 'g/4', 'f/4', 'a/4'],
  ['c/5', 'a/4', 'f/4', 'd/4'],
];

/** A phrase as notes to draw: each at its first-position place (B4 on the open 2nd string). */
export const phraseNotes = (phrase: readonly string[]): MeasureNote[] =>
  phrase.map(vexKey => ({ position: firstPositionOf(vexKey)[0], duration: 'q' }));

/** A stable name for a phrase, from its notes, e.g. "e3.f3.g3.a3". */
export const phraseId = (phrase: readonly string[]) => phrase.map(key => key.replace('/', '')).join('.');

// First position: the index finger on fret 1, one finger per fret, frets 0–4.
export function firstPositionQuestions(c: Copy): Question[][] {
  const { text } = c;
  const r = readingCopy(c);
  const board = { stringLabels: 'name' as const, showFretNumbers: true, zone: FIRST_POSITION };
  const handRule = text(
    'Na primeira posição o indicador fica na casa 1 e cada dedo cuida de uma casa: casa 1, dedo 1; casa 4, dedo 4.',
    'In first position the index finger sits at fret 1 and each finger takes one fret: fret 1, finger 1; fret 4, finger 4.',
  );
  // Where the note is in first position, with its finger, and where else it sounds.
  const located = (vexKey: string) => {
    const first = firstPositionOf(vexKey);
    const outside = placesOf(vexKey).filter(p => p.fret > FIRST_POSITION[1]);
    // "open string 2", or "string 5, fret 1 (finger 1)".
    const here = r.or(first.map(p => (p.fret === 0 ? c.where(p) : `${c.where(p)} (${text('dedo', 'finger')} ${p.fret})`)));
    const elsewhere = outside.length ? text(
      ` A mesma nota também está ${r.atPlaces(outside)}, mas fora da primeira posição: ali a mão sai das casas 0 a 4.`,
      ` The same pitch is also ${r.atPlaces(outside)}, but outside first position: there the hand leaves frets 0–4.`,
    ) : '';
    const twice = first.length > 1 ? text(
      ' É a única nota com dois lugares na primeira posição.',
      ' It is the only note with two places in first position.',
    ) : '';
    return `${r.named(vexKey)}, ${r.placeAndSign(vexKey)}: ${here}.${twice}${elsewhere}`;
  };
  const reveal = (vexKey: string) => ({ ...board, markers: firstPositionOf(vexKey).map(p => r.marker(p, vexKey)) });

  const find = FIRST_POSITION_NOTES.map((vexKey): Question => {
    const accepts = firstPositionOf(vexKey);
    return {
      id: `find-${vexKey}`,
      prompt: text('Toque esta nota na primeira posição (casas 0 a 4).', 'Tap this note in first position (frets 0–4).'),
      answer: { kind: 'board', visual: { kind: 'staff', vexKey }, board, accepts },
      explanation: located(vexKey),
      reveal: reveal(vexKey),
      notation: notated(accepts[0], vexKey),
    };
  });

  // B4 has two places in first position, so two right fingers; it is left out.
  const fingerChoices = [0, 1, 2, 3, 4].map(n => ({
    value: String(n),
    label: n === 0 ? text('Corda solta', 'Open string')
      : text(`Dedo ${n} (${['indicador', 'médio', 'anelar', 'mínimo'][n - 1]})`, `Finger ${n} (${['index', 'middle', 'ring', 'little'][n - 1]})`),
  }));
  const whichFinger = FIRST_POSITION_NOTES.filter(vexKey => firstPositionOf(vexKey).length === 1).map((vexKey): Question => {
    const [p] = firstPositionOf(vexKey);
    return {
      id: `finger-${vexKey}`,
      prompt: text('Na primeira posição, qual dedo toca esta nota?', 'In first position, which finger plays this note?'),
      answer: { kind: 'choice', visual: { kind: 'staff', vexKey }, choices: fingerChoices, correct: String(p.fret) },
      explanation: `${located(vexKey)} ${p.fret === 0
        ? text('Corda solta: nenhum dedo pressiona a corda.', 'Open string: no finger presses the string.')
        : handRule}`,
      reveal: reveal(vexKey),
      notation: notated(p, vexKey),
    };
  });

  // Screen readers hear which note is ringed and where it sits, but not its name.
  const measureLabel = (vexKey: string, index: number) => text(
    `Compasso em 4/4 só na pauta, sem tablatura, com quatro semínimas: ${describeRingedNote(vexKey, index, 'pt')}.`,
    `4/4 measure on the staff alone, without tab, with four quarter notes: ${describeRingedNote(vexKey, index, 'en')}.`,
  );
  const phrase = PHRASES.flatMap(keys => {
    const notes = phraseNotes(keys);
    return keys.map((vexKey, index): Question => {
      const accepts = firstPositionOf(vexKey);
      const route = notes.map(n => c.where(n.position)).join(' – ');
      return {
        id: `phrase-${phraseId(keys)}-${index + 1}`,
        prompt: text(`Toque na primeira posição (casas 0 a 4) a nota circulada, a ${index + 1}ª do compasso.`,
          `Tap the ringed note, note ${index + 1} of the measure, in first position (frets 0–4).`),
        answer: {
          kind: 'board',
          visual: { kind: 'measure', notes, label: measureLabel(vexKey, index), highlight: index, tab: false },
          board, accepts,
        },
        explanation: `${located(vexKey)} ${text(
          `Lida em posição, a frase inteira fica sob a mão: ${route}. Quatro semínimas, uma por tempo.`,
          `Read in position, the whole phrase stays under the hand: ${route}. Four quarter notes, one per beat.`,
        )}`,
        reveal: {
          ...board,
          markers: [
            ...notes.filter(n => !accepts.some(a => positionKey(a) === positionKey(n.position)))
              .map(n => r.marker(n.position, writtenVexKey(n.position), 'plain')),
            ...accepts.map(p => r.marker(p, vexKey)),
          ],
        },
        notation: accepts[0],
        sound: measureSound(notes),
      };
    });
  });

  return [find, whichFinger, phrase];
}

/** The sounding pitches of a phrase, for Listen buttons. */
export const phraseMidi = (phrase: readonly string[]) => phraseNotes(phrase).map(n => soundingMidi(n.position));
