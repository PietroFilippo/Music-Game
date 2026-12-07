import { shuffle } from '../../music/theory';
import type { Copy } from '../fretboard/model';
import { orderedVoicings } from '../../music/chord-shapes';
import { SEVENTH_QUALITIES, SEVENTHS, spellsCleanly } from '../../music/chords';
import { baseQuestion, board, chordKey, degreeChoices, hiddenBoard, markedBoard, notesOf, qualityChoices, ROOTS, rootedBoard, shapeKey, symbol, VOICING_EXAMPLES, type SeventhExample, type SeventhQuestion } from './common';

const ORDERS = ['1–7–3–5', '1–5–7–3', '1–3–5–7', '1–3–7–5'];

// Until 2026-12-07 the bank had five layouts, and the degree marked on each
// shape came from the shape's position in that bank. Shapes still in the quiz
// keep the degree they asked then, so the question ID and its answer history
// stay valid; shapes added since get one from their own key, which does not
// depend on the order of the bank.
const LEGACY_LAYOUTS = [
  { strings: [5, 3, 2, 1], order: [0, 3, 1, 2] },
  { strings: [4, 2, 1, 0], order: [0, 3, 1, 2] },
  { strings: [4, 3, 2, 1], order: [0, 2, 3, 1] },
  { strings: [3, 2, 1, 0], order: [0, 2, 3, 1] },
  { strings: [3, 2, 1, 0], order: [0, 1, 2, 3] },
];
const exampleKey = (e: SeventhExample) => `${chordKey(e)}-${shapeKey(e.shape)}`;
let legacyPositions: Map<string, number> | null = null;
function markedPosition(e: SeventhExample): number {
  legacyPositions ??= new Map(ROOTS.flatMap(root => SEVENTH_QUALITIES.filter(q => spellsCleanly(root, SEVENTHS[q]))
    .flatMap(quality => LEGACY_LAYOUTS.flatMap(l => orderedVoicings(root, SEVENTHS[quality], l.strings, l.order, { maxSpan: 4 })
      .map(shape => exampleKey({ root, quality, shape })))))
    .map((key, i) => [key, i]));
  const key = exampleKey(e);
  return legacyPositions.get(key) ?? [...key].reduce((hash, c) => (hash * 31 + c.charCodeAt(0)) >>> 0, 7);
}
export function voicingQuestions(c: Copy): SeventhQuestion[][] {
  const { text } = c;
  const order = VOICING_EXAMPLES.map((e): SeventhQuestion => {
    const correct = e.shape.map(t => [1, 3, 5, 7][t.toneIndex]).join('–');
    return {
      ...baseQuestion(c, e), id: `order-${chordKey(e)}-${shapeKey(e.shape)}`,
      prompt: text(`Qual é a ordem dos graus de ${symbol(c, e)}, do baixo ao agudo? Ignore as alterações ao escolher a ordem.`, `What is the degree order of ${symbol(c, e)}, from bass to treble? Ignore alterations when choosing the order.`),
      answer: { kind: 'choice', visual: { kind: 'board', board: board(e.shape.map(t => ({ ...t.position, label: c.shortSpelled(notesOf(e)[t.toneIndex]), tone: 'plain' }))) }, choices: shuffle(ORDERS).map(value => ({ value, label: value })), correct },
      explanation: `${baseQuestion(c, e).explanation} ${e.shape.map(t => t.degree).join(' → ')}. ${text('R é o baixo: posição fundamental em todas estas formações.', 'R is the bass: all these voicings are in root position.')}`,
    };
  });
  const degree = VOICING_EXAMPLES.map((e): SeventhQuestion => {
    const target = e.shape[markedPosition(e) % 4];
    return {
      ...baseQuestion(c, e), id: `degree-${chordKey(e)}-${shapeKey(e.shape)}-${target.toneIndex}`,
      prompt: text(`Qual grau está marcado em ${symbol(c, e)}?`, `Which degree is marked in ${symbol(c, e)}?`),
      answer: { kind: 'choice', visual: { kind: 'board', board: markedBoard(e.shape, target) }, choices: degreeChoices(e.quality), correct: target.degree },
      explanation: `${baseQuestion(c, e).explanation} ${c.spelled(notesOf(e)[target.toneIndex])} = ${target.degree}, ${c.where(target.position)}.`,
    };
  });
  const tap = VOICING_EXAMPLES.flatMap(e => [1, 3].map((i): SeventhQuestion => ({
    ...baseQuestion(c, e), id: `tap-${chordKey(e)}-${shapeKey(e.shape)}-${i}`,
    prompt: text(`Toque a ${i === 1 ? 'terça' : 'sétima'} de ${symbol(c, e)} entre as quatro posições marcadas.`, `Tap the ${i === 1 ? 'third' : 'seventh'} of ${symbol(c, e)} among the four marked positions.`),
    answer: { kind: 'board', board: hiddenBoard(e.shape), accepts: e.shape.filter(t => t.toneIndex === i).map(t => t.position) },
  })));
  const quality = VOICING_EXAMPLES.map((e): SeventhQuestion => ({
    ...baseQuestion(c, e), id: `quality-${chordKey(e)}-${shapeKey(e.shape)}`,
    prompt: text(`Qual é a qualidade desta formação com fundamental ${c.spelled(e.root)}?`, `What is the quality of this voicing with root ${c.spelled(e.root)}?`),
    answer: { kind: 'choice', visual: { kind: 'board', board: rootedBoard(e.shape) }, choices: qualityChoices(c, e.quality), correct: e.quality },
  }));
  return [order, degree, tap, quality];
}
