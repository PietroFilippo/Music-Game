import { fretsForVexKey, GUITAR_WRITTEN_OFFSET, positionKey, soundingMidi, vexKeyToMidi, type FretPosition } from '../../music/guitar';
import { shuffle } from '../../music/theory';
import type { Copy, ModuleTwoQuestion as Question } from '../fretboard/model';
import { diatonicShift, firstPositionOf, misreadLetters, notated, octaveShift, placesOf, readingCopy } from './common';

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
/** Written on the treble clef with an 8 below: played as written. */
export const CLEF8_NOTES = ['e/4', 'f/4', 'g/4', 'a/4', 'b/4', 'c/5', 'd/5', 'e/5'];
/**
 * 8va choices may name frets past 12: C6–E6 are on string 1 at frets 8–12 and
 * on string 2 at frets 13–17, and the answer alternates between the two.
 * Choices are text, so the neck drawn after answering shows frets up to 17.
 */
export const OTTAVA_FRETS = 17;

/**
 * Each 8va question's answer string and its wrong choices, as [written note,
 * string]; the frets come from guitar.ts. The wrong notes are the misreadings:
 * playing it as written (ignoring the 8va), a line or a space off, or the
 * accidental ignored. Their strings are chosen so that no pattern in the
 * labels gives the answer away: across the five questions the answer is never
 * the highest or lowest fret or pitch, nor the lower or higher fret on the
 * string named most often, and it moves between strings 1 and 2 and between
 * the 2nd-lowest and 2nd-highest fret. There is always a choice above it.
 */
export const OTTAVA_CHOICES: Record<string, { answer: number; wrong: [string, number][] }> = {
  'c/5': { answer: 0, wrong: [['c/5', 1], ['a/5', 1], ['d/6', 0]] },
  'c#/5': { answer: 1, wrong: [['c#/5', 1], ['d/6', 1], ['e/6', 0]] },
  'd/5': { answer: 0, wrong: [['d/5', 1], ['e/6', 1], ['f/6', 0]] },
  'eb/5': { answer: 1, wrong: [['eb/5', 1], ['c/6', 0], ['e/6', 1]] },
  'e/5': { answer: 0, wrong: [['e/5', 0], ['c/6', 0], ['g/6', 0]] },
};

/** A written note's place on one string, up to fret 17 on strings 1 and 2. */
function onString(vexKey: string, string: number): FretPosition {
  const place = reachable(vexKey, OTTAVA_FRETS).find(p => p.string === string);
  if (!place) throw new Error(`${vexKey} has no place on string ${string + 1}`);
  return place;
}

/** The lowest-fret place of a written note on frets 0–12. */
const lowest = (vexKey: string) => placesOf(vexKey)[0];

/** Where 8va questions may place a note: frets 0–12, and past them only on strings 1 and 2, up to `maxFret`. */
const reachable = (vexKey: string, maxFret: number) => fretsForVexKey(vexKey, maxFret).filter(p => p.fret <= 12 || p.string <= 1);

/**
 * The answer and three wrong places, each at the place of its pitch nearest
 * the answer's fret, so where a choice sits on the neck gives nothing away.
 * Every choice plays a different pitch, so exactly one is right. Frets past 12
 * are used only on strings 1 and 2, and only up to `maxFret`.
 */
function choicePlaces(answer: FretPosition, wrong: string[], maxFret: number): FretPosition[] {
  const picked = [answer];
  const pitches = new Set([soundingMidi(answer) + GUITAR_WRITTEN_OFFSET]);
  for (const key of wrong) {
    const pitch = vexKeyToMidi(key);
    if (picked.length === 4 || pitches.has(pitch)) continue;
    const place = reachable(key, maxFret)
      .filter(p => !picked.some(q => positionKey(q) === positionKey(p)))
      .sort((a, b) => Math.abs(a.fret - answer.fret) - Math.abs(b.fret - answer.fret) || a.string - b.string)[0];
    if (!place) continue;
    pitches.add(pitch);
    picked.push(place);
  }
  return picked;
}

// High notes: ledger lines above the staff, 8va and the treble clef with an 8.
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

  const find = HIGH_FIND.map((vexKey): Question => ({
    id: `find-${vexKey}`,
    prompt: text('Toque em qualquer lugar do braço que dê a nota escrita (casas 0 a 12).',
      'Tap any position that plays the written note (frets 0–12).'),
    answer: {
      kind: 'board', visual: { kind: 'staff', vexKey },
      board: { stringLabels: 'name', showFretNumbers: true }, accepts: placesOf(vexKey),
    },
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
    const playedPlaces = reachable(played, OTTAVA_FRETS);
    // The answer is on string 1 (frets 8–12) or string 2 (frets 13–17).
    const { answer: answerString, wrong } = OTTAVA_CHOICES[vexKey];
    const answer = onString(played, answerString);
    const places = [answer, ...wrong.map(([key, string]) => onString(key, string))];
    return {
      id: `ottava-${vexKey}`,
      prompt: text('Esta nota está sob um 8va. Onde você a toca?', 'This note is under an 8va. Where do you play it?'),
      answer: {
        kind: 'choice', visual: { kind: 'staff', vexKey, ottava: true },
        choices: r.positionChoices(shuffle(places)), correct: positionKey(answer),
      },
      explanation: `${ottavaRule} ${text(
        `${r.named(vexKey)}, escrito ${r.placeAndSign(vexKey)}, vira ${r.named(played)}: ${r.places(playedPlaces)}. Sem o 8va, você tocaria ${r.named(vexKey)}, por exemplo, na ${c.where(lowest(vexKey))}.`,
        `The written ${r.named(vexKey)}, ${r.placeAndSign(vexKey)}, becomes ${r.named(played)}: ${r.places(playedPlaces)}. Without the 8va you would play ${r.named(vexKey)}, for example at ${c.where(lowest(vexKey))}.`,
      )}`,
      reveal: { ...r.placesBoard(played, 'accent', OTTAVA_FRETS), markers: playedPlaces.map(p => r.marker(p, played)) },
      notation: notated(answer, played),
    };
  });

  const clef8 = CLEF8_NOTES.map((vexKey, i): Question => {
    // As written, at one of the note's places on frets 0–12 (a different string from note to note).
    const writtenPlaces = placesOf(vexKey);
    const answer = writtenPlaces[i % writtenPlaces.length];
    // Wrong choices: an octave lower or higher, or read a line or a space off; there is always one above.
    const wrong = [
      [octaveShift(vexKey, -1), diatonicShift(vexKey, 2), octaveShift(vexKey, 1)],
      [octaveShift(vexKey, -1), diatonicShift(vexKey, -2), octaveShift(vexKey, 1)],
      [diatonicShift(vexKey, 1), diatonicShift(vexKey, 2), octaveShift(vexKey, 1)],
    ][i % 3];
    const places = choicePlaces(answer, wrong, 12);
    const others = writtenPlaces.filter(p => positionKey(p) !== positionKey(answer));
    return {
      id: `clef8-${vexKey}`,
      prompt: text('Esta nota está na clave de sol oitavada (com um 8 embaixo). Onde você a toca?',
        'The treble clef has an 8 below it. Where do you play this note?'),
      answer: {
        kind: 'choice', visual: { kind: 'staff', vexKey, clef: 'treble8' },
        choices: r.positionChoices(shuffle(places)), correct: positionKey(answer),
      },
      explanation: text(
        `O 8 embaixo da clave de sol oitavada só avisa que a guitarra soa uma oitava abaixo do que está escrito, o que já vale para toda música de guitarra. Toque como está escrito: ${r.named(vexKey)}, ${r.placeAndSign(vexKey)}: ${c.where(answer)}${others.length ? ` (ou ${r.atPlaces(others)})` : ''}.`,
        `The 8 under the clef only states that the guitar sounds an octave below the written note, which is already true of all guitar music. Play it as written: ${r.named(vexKey)}, ${r.placeAndSign(vexKey)}: ${c.where(answer)}${others.length ? ` (or ${others.map(c.where).join(' or ')})` : ''}.`,
      ),
      reveal: r.placesBoard(vexKey),
      notation: answer,
    };
  });

  return [name, find, ottava, clef8];
}
