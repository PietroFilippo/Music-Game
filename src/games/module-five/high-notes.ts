import { positionKey, vexKeyToMidi, type FretPosition } from '../../music/guitar';
import { shuffle } from '../../music/theory';
import type { Copy, ModuleTwoQuestion as Question } from '../fretboard/model';
import { diatonicShift, firstPositionOf, misreadLetters, notated, octaveShift, placesOf, readingCopy } from './common';

/** The natural notes above the staff, G5 to E6 (string 1, fret 12). */
export const HIGH_NATURALS = ['g/5', 'a/5', 'b/5', 'c/6', 'd/6', 'e/6'];
/** The notes to find: the naturals and two sharps written above the staff. */
export const HIGH_FIND = [...HIGH_NATURALS, 'g#/5', 'c#/6'];
/** Written under an 8va: played an octave higher, G5 to E6. */
export const OTTAVA_NOTES = ['g/4', 'g#/4', 'a/4', 'b/4', 'c/5', 'c#/5', 'd/5', 'e/5'];
/** Written on the treble clef with an 8 below: played as written. */
export const CLEF8_NOTES = ['e/4', 'f/4', 'g/4', 'a/4', 'b/4', 'c/5', 'd/5', 'e/5'];

/** The lowest-fret place of a written note on frets 0–12. */
const lowest = (vexKey: string) => placesOf(vexKey)[0];

/**
 * Four places that each play a different pitch, the answer first: a choice
 * set where exactly one place sounds right. Candidates off the neck are skipped.
 */
function distinctPlaces(answer: string, candidates: string[]): FretPosition[] {
  const pitches = new Set([vexKeyToMidi(answer)]);
  const picked = [lowest(answer)];
  for (const key of candidates) {
    if (picked.length === 4) break;
    if (pitches.has(vexKeyToMidi(key)) || placesOf(key).length === 0) continue;
    pitches.add(vexKeyToMidi(key));
    picked.push(lowest(key));
  }
  return picked;
}

// High notes: ledger lines above the staff, 8va and the treble clef with an 8.
export function highNoteQuestions(c: Copy): Question[][] {
  const { text } = c;
  const r = readingCopy(c);
  const everywhere = (vexKey: string) => text(`Nas casas 0 a 12: ${r.places(placesOf(vexKey))}.`,
    `On frets 0–12: ${r.places(placesOf(vexKey))}.`);
  // G5 and G♯5 are still under the hand in first position; above them the notes leave it.
  const position = (vexKey: string) => {
    const [first] = firstPositionOf(vexKey);
    return first
      ? text(`Ainda está na primeira posição: ${c.where(first)}.`, `It is still in first position: ${c.where(first)}.`)
      : text(`Acima de ${r.named('g#/5')} as notas saem da primeira posição e ficam nas cordas 1 e 2.`,
        `Above ${r.named('g#/5')} the notes leave first position and lie on strings 1 and 2.`);
  };

  const name = HIGH_NATURALS.map((vexKey): Question => {
    const letters = misreadLetters(vexKey);
    return {
      id: `name-${vexKey}`,
      prompt: text('Qual nota está escrita aqui?', 'Which note is written here?'),
      answer: { kind: 'choice', visual: { kind: 'staff', vexKey }, choices: c.letterChoices(shuffle(letters)), correct: letters[0] },
      explanation: text(`${r.named(vexKey)} fica ${r.place(vexKey)}. `, `${r.named(vexKey)} sits ${r.place(vexKey)}. `)
        + `${r.highRule} ${everywhere(vexKey)}`,
      reveal: r.placesBoard(vexKey),
      notation: lowest(vexKey),
    };
  });

  const find = HIGH_FIND.map((vexKey): Question => ({
    id: `find-${vexKey}`,
    prompt: text('Toque em qualquer posição que toque a nota escrita (casas 0 a 12).',
      'Tap any position that plays the written note (frets 0–12).'),
    answer: {
      kind: 'board', visual: { kind: 'staff', vexKey },
      board: { stringLabels: 'name', showFretNumbers: true }, accepts: placesOf(vexKey),
    },
    explanation: text(`${r.named(vexKey)} fica ${r.place(vexKey)}. `, `${r.named(vexKey)} sits ${r.place(vexKey)}. `)
      + `${r.highRule} ${everywhere(vexKey)} ${position(vexKey)}`,
    reveal: r.placesBoard(vexKey),
    notation: notated(lowest(vexKey), vexKey),
  }));

  const ottavaRule = text(
    'O 8va manda tocar uma oitava acima do escrito até o fim do colchete tracejado (ou até a palavra “loco”).',
    'An 8va means: play an octave higher than written until its dashed bracket ends (or until the word “loco”).',
  );
  const ottava = OTTAVA_NOTES.map((vexKey): Question => {
    const played = octaveShift(vexKey, 1);
    // Played an octave up, the answer; as written; an octave below that; or read one line off.
    const places = distinctPlaces(played, [vexKey, octaveShift(vexKey, -1), diatonicShift(played, -2), diatonicShift(played, 2)]);
    return {
      id: `ottava-${vexKey}`,
      prompt: text('Esta nota está sob um 8va. Onde você a toca?', 'This note is under an 8va. Where do you play it?'),
      answer: {
        kind: 'choice', visual: { kind: 'staff', vexKey, ottava: true },
        choices: r.positionChoices(shuffle(places)), correct: positionKey(places[0]),
      },
      explanation: `${ottavaRule} ${text(
        `${r.named(vexKey)} escrito ${r.place(vexKey)} vira ${r.named(played)}: ${c.where(places[0])}. Sem o 8va, você tocaria ${r.named(vexKey)} na ${c.where(lowest(vexKey))}.`,
        `The written ${r.named(vexKey)}, ${r.place(vexKey)}, becomes ${r.named(played)}: ${c.where(places[0])}. Without the 8va you would play ${r.named(vexKey)} at ${c.where(lowest(vexKey))}.`,
      )}`,
      reveal: r.placesBoard(played),
      notation: places[0],
    };
  });

  const clef8 = CLEF8_NOTES.map((vexKey): Question => {
    // As written, the answer; an octave lower or higher; or read one line off.
    const places = distinctPlaces(vexKey, [octaveShift(vexKey, -1), octaveShift(vexKey, 1), diatonicShift(vexKey, 2), diatonicShift(vexKey, -2)]);
    return {
      id: `clef8-${vexKey}`,
      prompt: text('A clave de sol tem um 8 embaixo. Onde você toca esta nota?', 'The treble clef has an 8 below it. Where do you play this note?'),
      answer: {
        kind: 'choice', visual: { kind: 'staff', vexKey, clef: 'treble8' },
        choices: r.positionChoices(shuffle(places)), correct: positionKey(places[0]),
      },
      explanation: text(
        `O 8 embaixo da clave só avisa que a guitarra soa uma oitava abaixo do que está escrito, o que já vale para toda música de guitarra. Toque como está escrito: ${r.named(vexKey)}, ${r.place(vexKey)}: ${c.where(places[0])}.`,
        `The 8 under the clef only states that the guitar sounds an octave below the written note, which is already true of all guitar music. Play it as written: ${r.named(vexKey)}, ${r.place(vexKey)}: ${c.where(places[0])}.`,
      ),
      reveal: r.placesBoard(vexKey),
      notation: places[0],
    };
  });

  return [name, find, ottava, clef8];
}
