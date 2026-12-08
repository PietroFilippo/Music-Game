import { fretsForVexKey } from '../../music/guitar';
import { shuffle } from '../../music/theory';
import type { BoardView, Copy, ModuleTwoQuestion as Question } from '../fretboard/model';
import { firstPositionOf, misreadLetters, notated, octaveShift, placesOf, readingCopy } from './common';

/** The natural notes above the staff, G5 to E6 (string 1, fret 12). */
export const HIGH_NATURALS = ['g/5', 'a/5', 'b/5', 'c/6', 'd/6', 'e/6'];
/** The notes to find: the naturals and two sharps written above the staff. */
export const HIGH_FIND = [...HIGH_NATURALS, 'g#/5', 'c#/6'];
/**
 * Written under an 8va: notes at the top of the staff, C5–E5, played C6–E6,
 * which would otherwise need two or three ledger lines. Single notes are a
 * drill of the sign; in real music an 8va covers a passage.
 */
export const OTTAVA_NOTES = ['c/5', 'c#/5', 'd/5', 'eb/5', 'e/5'];
/**
 * Written on the treble clef with an 8 below, played as written: C5–E5, which
 * the 8va group writes too (the same notes, the opposite rule), and notes above
 * the staff. Each also has its lower octave on frets 0–12, where a learner who
 * plays the clef's 8 as an instruction would tap.
 */
export const CLEF8_NOTES = ['c/5', 'd/5', 'e/5', 'g/5', 'a/5', 'c/6'];
/** Past fret 12, C6–E6 are also on string 2 (frets 13–17); the explanation names those places. */
const OTTAVA_FRETS = 17;

/** The lowest-fret place of a written note on frets 0–12. */
const lowest = (vexKey: string) => placesOf(vexKey)[0];

/** Where a note can be played on frets 0–12, and past them on strings 1 and 2 up to `maxFret`. */
const reachable = (vexKey: string, maxFret: number) => fretsForVexKey(vexKey, maxFret).filter(p => p.fret <= 12 || p.string <= 1);

const ANSWER_BOARD: BoardView = { stringLabels: 'name', showFretNumbers: true };

// High notes: ledger lines above the staff, 8va and the treble clef with an 8.
// The 8va and clef-8 questions are answered on the neck, not from a list: a
// list holding both the written note and its octave would show which pair to
// pick. They share one prompt with the plain notes, so the learner has to
// notice the bracket or the 8 on the staff.
export function highNoteQuestions(c: Copy): Question[][] {
  const { text } = c;
  const r = readingCopy(c);
  const sits = (vexKey: string) => text(`${r.named(vexKey)} fica ${r.placeAndSign(vexKey)}.`, `${r.named(vexKey)} sits ${r.placeAndSign(vexKey)}.`);
  const everywhere = (vexKey: string) => text(`Nas casas 0 a 12: ${r.places(placesOf(vexKey))}.`,
    `On frets 0–12: ${r.places(placesOf(vexKey))}.`);
  // G5 and G♯5 are still under the hand in first position; from A5 up the notes
  // leave it: within frets 0–12, A5 and B5 are on strings 1 and 2, C6–E6 on string 1 only.
  const position = (vexKey: string) => {
    const [first] = firstPositionOf(vexKey);
    if (first) {
      return text(`Ainda está na primeira posição: ${c.where(first)} (dedo ${first.fret}).`,
        `It is still in first position: ${c.where(first)} (finger ${first.fret}).`);
    }
    const onlyFirstString = placesOf(vexKey).every(p => p.string === 0);
    return text(
      `A partir de ${r.named('a/5')} as notas saem da primeira posição; nas casas 0 a 12, esta fica ${onlyFirstString ? 'só na 1ª corda' : 'na 1ª e na 2ª corda'}.`,
      `From ${r.named('a/5')} up the notes leave first position; within frets 0–12 this one is ${onlyFirstString ? 'on string 1 only' : 'on strings 1 and 2'}.`,
    );
  };

  const name = HIGH_NATURALS.map((vexKey): Question => {
    const letters = misreadLetters(vexKey);
    return {
      id: `name-${vexKey}`,
      prompt: text('Qual nota está escrita aqui?', 'Which note is written here?'),
      answer: { kind: 'choice', visual: { kind: 'staff', vexKey }, choices: c.letterChoices(shuffle(letters)), correct: letters[0] },
      explanation: `${sits(vexKey)} ${r.highRule} ${everywhere(vexKey)}`,
      reveal: r.placesBoard(vexKey),
      notation: lowest(vexKey),
    };
  });

  const prompt = text('Leia a pauta e toque em um lugar do braço que dê essa nota (casas 0 a 12).', 'Read the staff and tap any place that plays this note (frets 0–12).');
  const find = HIGH_FIND.map((vexKey): Question => ({
    id: `find-${vexKey}`,
    prompt,
    answer: { kind: 'board', visual: { kind: 'staff', vexKey }, board: ANSWER_BOARD, accepts: placesOf(vexKey) },
    explanation: `${sits(vexKey)} ${r.highRule} ${everywhere(vexKey)} ${position(vexKey)}`,
    reveal: r.placesBoard(vexKey),
    notation: notated(lowest(vexKey), vexKey),
  }));

  const ottavaRule = text(
    'O 8va manda tocar uma oitava acima do escrito até o fim do colchete tracejado (ou até a palavra “loco”).',
    'An 8va means: play an octave higher than written until its dashed bracket ends (or until the word “loco”).',
  );
  const ottava = OTTAVA_NOTES.map((vexKey): Question => {
    const played = octaveShift(vexKey, 1);
    const accepts = placesOf(played);
    const higher = reachable(played, OTTAVA_FRETS).filter(p => p.fret > 12);
    return {
      id: `ottava-${vexKey}`,
      prompt,
      answer: { kind: 'board', visual: { kind: 'staff', vexKey, ottava: true }, board: ANSWER_BOARD, accepts },
      explanation: `${ottavaRule} ${text(
        `${r.named(vexKey)}, escrito ${r.placeAndSign(vexKey)}, vira ${r.named(played)}: ${r.places(accepts)}${higher.length ? ` (depois da casa 12, também ${r.atPlaces(higher)})` : ''}. Sem o 8va, você tocaria ${r.named(vexKey)}, por exemplo, na ${c.where(lowest(vexKey))}.`,
        `The written ${r.named(vexKey)}, ${r.placeAndSign(vexKey)}, becomes ${r.named(played)}: ${r.places(accepts)}${higher.length ? ` (past fret 12, also ${r.atPlaces(higher)})` : ''}. Without the 8va you would play ${r.named(vexKey)}, for example at ${c.where(lowest(vexKey))}.`,
      )}`,
      // The neck stays at frets 0–12, so the tap is judged where it was made; no first-position frame, the answer is far from it.
      reveal: r.placesBoard(played, 'accent', undefined, false),
      notation: notated(accepts[0], played),
    };
  });

  const clef8 = CLEF8_NOTES.map((vexKey): Question => {
    const accepts = placesOf(vexKey);
    return {
      id: `clef8-${vexKey}`,
      prompt,
      answer: { kind: 'board', visual: { kind: 'staff', vexKey, clef: 'treble8' }, board: ANSWER_BOARD, accepts },
      explanation: text(
        `O 8 embaixo da clave de sol oitavada só avisa que a guitarra soa uma oitava abaixo do que está escrito, o que já vale para toda música de guitarra; não toque uma oitava abaixo. Toque como está escrito: ${r.named(vexKey)}, ${r.placeAndSign(vexKey)}, ${r.atPlaces(accepts)}.`,
        `The 8 under the clef only states that the guitar sounds an octave below the written note, which is already true of all guitar music; don't play an octave lower. Play it as written: ${r.named(vexKey)}, ${r.placeAndSign(vexKey)}, ${r.atPlaces(accepts)}.`,
      ),
      reveal: r.placesBoard(vexKey),
      notation: notated(accepts[0], vexKey),
    };
  });

  return [name, find, ottava, clef8];
}
