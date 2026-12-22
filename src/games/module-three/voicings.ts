import { inversionOf } from '../../music/chord-shapes';
import { chordNotes, spellsCleanly, TRIADS } from '../../music/chords';
import { shuffle } from '../../music/theory';
import { noteKey, type Copy } from '../fretboard/model';
import { baseQuestion, chordKey, hiddenBoard, markedBoard, namedBoard, notesOf, positionsOf, ROOTS, shapeKey, symbol, VOICING_EXAMPLES, type TriadExample, type TriadQuestion } from './common';

export function voicingQuestions(c: Copy): TriadQuestion[][] {
  const { text } = c;
  const inversionNames = [text('Posição fundamental', 'Root position'), text('1ª inversão', '1st inversion'), text('2ª inversão', '2nd inversion')];
  const inversion = VOICING_EXAMPLES.map((e): TriadQuestion => {
    const i = inversionOf(e.root, TRIADS[e.quality], positionsOf(e.shape));
    // Examples are ordered by sounding pitch, not by fret or string number.
    const bass = e.shape[0];
    return {
      ...baseQuestion(c, e),
      id: `inversion-${chordKey(e)}-${shapeKey(e.shape)}`,
      prompt: text(`Qual é a inversão de ${symbol(c, e)} neste grupo de cordas?`, `Which inversion of ${symbol(c, e)} is on this string set?`),
      answer: { kind: 'choice', visual: { kind: 'board', board: namedBoard(c, e) }, choices: shuffle([0, 1, 2]).map(value => ({ value: String(value), label: inversionNames[value] })), correct: String(i) },
      explanation: `${baseQuestion(c, e).explanation} ${text('O baixo é', 'The bass is')} ${c.spelled(notesOf(e)[bass.toneIndex])} (${bass.degree}): ${inversionNames[bass.toneIndex]}.`,
    };
  });
  const degree = VOICING_EXAMPLES.map((e, index): TriadQuestion => {
    const target = e.shape[index % 3];
    return {
      ...baseQuestion(c, e),
      id: `degree-${chordKey(e)}-${shapeKey(e.shape)}-${index % 3}`,
      prompt: text(`Qual é o grau da nota marcada em ${symbol(c, e)}?`, `What is the degree of the marked note in ${symbol(c, e)}?`),
      answer: { kind: 'choice', visual: { kind: 'board', board: markedBoard(e.shape, target) },
        choices: shuffle(['R', '3', '♭3', '5']).map(value => ({ value, label: value })), correct: target.degree },
      explanation: `${baseQuestion(c, e).explanation} ${c.spelled(notesOf(e)[target.toneIndex])} = ${target.degree} (${c.where(target.position)}).`,
    };
  });
  const root = VOICING_EXAMPLES.map((e): TriadQuestion => ({
    ...baseQuestion(c, e),
    id: `root-${chordKey(e)}-${shapeKey(e.shape)}`,
    prompt: text(`Toque a fundamental de ${symbol(c, e)} entre as três posições marcadas.`, `Tap the root of ${symbol(c, e)} among the three marked positions.`),
    answer: { kind: 'board', board: hiddenBoard(e.shape), accepts: positionsOf(e.shape.filter(t => t.toneIndex === 0)) },
  }));
  // The chord, the same root with the other quality, and the chords found by taking the third or the
  // fifth for the root, as one does reading the bass note of an inversion. When those spell
  // awkwardly (over F♯ major), other chords that contain the root.
  const chordChoices = (e: TriadExample) => {
    const other = e.quality === 'major' ? 'minor' as const : 'major' as const;
    const [root, third, fifth] = chordNotes(e.root, TRIADS[e.quality])!;
    const near = [{ root, quality: other }, { root: third, quality: other }, { root: fifth, quality: e.quality }];
    const rest = shuffle(ROOTS.filter(r => noteKey(r) !== noteKey(root)).flatMap(r => [{ root: r, quality: e.quality }, { root: r, quality: other }]))
      .filter(o => chordNotes(o.root, TRIADS[o.quality])?.some(n => noteKey(n) === noteKey(root)));
    const others = [...near, ...rest].filter(o => spellsCleanly(o.root, TRIADS[o.quality])).slice(0, 3);
    return shuffle([{ root, quality: e.quality }, ...others]).map(o => ({ value: chordKey(o), label: symbol(c, o) }));
  };
  const chord = VOICING_EXAMPLES.map((e): TriadQuestion => ({
    ...baseQuestion(c, e),
    id: `chord-${chordKey(e)}-${shapeKey(e.shape)}`,
    prompt: text('Qual acorde tem estas três notas?', 'Which chord has these three notes?'),
    answer: { kind: 'choice', visual: { kind: 'board', board: namedBoard(c, e) }, choices: chordChoices(e), correct: chordKey(e) },
  }));
  return [inversion, degree, root, chord];
}
