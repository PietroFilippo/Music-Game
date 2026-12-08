import { positionKey, samePosition, writtenVexKey, type FretPosition } from '../../music/guitar';
import { shuffle } from '../../music/theory';
import type { Copy, ModuleTwoQuestion as Question } from '../fretboard/model';
import {
  diatonicShift, FIRST_POSITION, firstPositionOf, misreadLetters, notated, parseVexKey, placesOf, readingCopy,
} from './common';

/** The natural notes below the staff, E3 (open string 6) to D4 (open string 4). */
export const LOW_NATURALS = ['e/3', 'f/3', 'g/3', 'a/3', 'b/3', 'c/4', 'd/4'];
/** The notes to find: the naturals and the sharps and flats between them. */
export const LOW_FIND = [...LOW_NATURALS, 'f#/3', 'g#/3', 'bb/3', 'c#/4'];
/**
 * Every natural whose letter comes back in another octave within first
 * position (frets 0–4), up to F5 on the top line: G5, above the staff, is
 * taught with the high notes.
 */
export const OCTAVE_NOTES = [
  'e/3', 'e/4', 'e/5', 'f/3', 'f/4', 'f/5', 'g/3', 'g/4', 'a/3', 'a/4', 'b/3', 'b/4', 'c/4', 'c/5', 'd/4', 'd/5',
];

/** The same letter's other written octaves that also have a place in first position. */
export function otherOctaves(vexKey: string): string[] {
  const { octave } = parseVexKey(vexKey);
  return OCTAVE_NOTES.filter(key => key !== vexKey && key[0] === vexKey[0] && parseVexKey(key).octave !== octave);
}

// Low notes: ledger lines below the staff, E3–D4.
export function lowNoteQuestions(c: Copy): Question[][] {
  const { text } = c;
  const r = readingCopy(c);
  const onGuitar = (vexKey: string) => {
    const [first] = firstPositionOf(vexKey);
    return text(`Na guitarra, na primeira posição: ${c.where(first)}.`, `On the guitar, in first position: ${c.where(first)}.`);
  };

  const name = LOW_NATURALS.map((vexKey): Question => {
    const [first] = firstPositionOf(vexKey);
    const letters = misreadLetters(vexKey);
    return {
      id: `name-${vexKey}`,
      prompt: text('Qual nota está escrita aqui?', 'Which note is written here?'),
      answer: { kind: 'choice', visual: { kind: 'staff', vexKey }, choices: c.letterChoices(shuffle(letters)), correct: letters[0] },
      explanation: text(`${r.named(vexKey)} fica ${r.place(vexKey)}. `, `${r.named(vexKey)} sits ${r.place(vexKey)}. `)
        + `${r.lowRule} ${onGuitar(vexKey)}`,
      reveal: r.placesBoard(vexKey),
      notation: notated(first, vexKey),
    };
  });

  const find = LOW_FIND.map((vexKey): Question => {
    const accepts = placesOf(vexKey);
    const [first] = firstPositionOf(vexKey);
    return {
      id: `find-${vexKey}`,
      prompt: text('Toque em qualquer lugar do braço que dê a nota escrita (casas 0 a 12).',
        'Tap any position that plays the written note (frets 0–12).'),
      answer: {
        kind: 'board', visual: { kind: 'staff', vexKey },
        board: { stringLabels: 'name', showFretNumbers: true }, accepts,
      },
      explanation: `${text(`${r.named(vexKey)} fica ${r.placeAndSign(vexKey)}.`, `${r.named(vexKey)} sits ${r.placeAndSign(vexKey)}.`)} ${r.lowRule} ${
        accepts.length === 1
          ? text(`Nas casas 0 a 12 ela só está na ${c.where(first)}, na primeira posição (casas 0 a 4).`,
            `On frets 0–12 its only place is ${c.where(first)}, in first position (frets 0–4).`)
          : text(`Nas casas 0 a 12: ${r.places(accepts)}. Na primeira posição (casas 0 a 4): ${c.where(first)}.`,
            `On frets 0–12: ${r.places(accepts)}. In first position (frets 0–4): ${c.where(first)}.`)}`,
      reveal: r.placesBoard(vexKey),
      notation: notated(first, vexKey),
    };
  });

  const octave = OCTAVE_NOTES.map((vexKey): Question => {
    const [correct, ...alsoCorrect] = firstPositionOf(vexKey);
    const others = otherOctaves(vexKey);
    // The same letter's other first-position places, then the places of a note
    // misread by one ledger line or space, until there are four choices.
    const candidates = [
      ...others.flatMap(firstPositionOf),
      ...[-2, 2, -1, 1].flatMap(steps => firstPositionOf(diatonicShift(vexKey, steps))),
    ].filter(p => writtenVexKey(p) !== vexKey);
    const picked: FretPosition[] = [correct];
    for (const p of candidates) {
      if (picked.length === 4) break;
      if (!picked.some(q => samePosition(p, q))) picked.push(p);
    }
    const alsoText = alsoCorrect.length ? text(
      ` A mesma nota também está na ${c.where(alsoCorrect[0])}, ainda na primeira posição.`,
      ` The same note is also at ${c.where(alsoCorrect[0])}, still in first position.`,
    ) : '';
    const otherText = others.map(key => `${r.named(key)} ${text('fica', 'sits')} ${r.place(key)} (${firstPositionOf(key).map(c.where).join(text(' ou ', ' or '))})`);
    return {
      id: `octave-${vexKey}`,
      prompt: text('Onde se toca esta nota na primeira posição (casas 0 a 4)?', 'Where do you play this note in first position (frets 0–4)?'),
      answer: { kind: 'choice', visual: { kind: 'staff', vexKey }, choices: r.positionChoices(shuffle(picked)), correct: positionKey(correct) },
      explanation: text(
        `${r.named(vexKey)} fica ${r.place(vexKey)}: ${c.where(correct)}.${alsoText} A mesma letra em outra oitava fica em outro lugar da pauta: ${r.list(otherText)}.`,
        `${r.named(vexKey)} sits ${r.place(vexKey)}: ${c.where(correct)}.${alsoText} The same letter in another octave sits elsewhere on the staff: ${r.list(otherText)}.`,
      ),
      reveal: {
        markers: [vexKey, ...others].flatMap(key => firstPositionOf(key).map(p => r.marker(p, key, key === vexKey ? 'accent' : 'plain'))),
        stringLabels: 'name', showFretNumbers: true, zone: FIRST_POSITION,
      },
      notation: correct,
    };
  });

  return [name, find, octave];
}
