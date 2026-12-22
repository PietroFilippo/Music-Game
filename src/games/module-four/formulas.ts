import { chordSymbol, SEVENTHS, spellsCleanly } from '../../music/chords';
import { OPEN_STRING_MIDI, soundingMidi } from '../../music/guitar';
import { spelledPitchClass } from '../../music/notes';
import { shuffle } from '../../music/theory';
import { noteKey, type Copy } from '../fretboard/model';
import { baseQuestion, board, chordKey, describeChord, exactPositions, noteChoices, notesOf, qualityChoices, SEVENTH_EXAMPLES, symbol, VOICING_EXAMPLES, type SeventhQuestion } from './common';

export function formulaQuestions(c: Copy): SeventhQuestion[][] {
  const { text } = c;
  const spell = SEVENTH_EXAMPLES.flatMap(e => [1, 2, 3].map((i): SeventhQuestion => ({
    ...baseQuestion(c, e), id: `spell-${chordKey(e)}-${i}`,
    prompt: text(`Qual nota é o grau ${SEVENTHS[e.quality].tones[i].degree} de ${symbol(c, e)}?`, `Which note is degree ${SEVENTHS[e.quality].tones[i].degree} of ${symbol(c, e)}?`),
    answer: { kind: 'choice', visual: { kind: 'text', text: SEVENTHS[e.quality].tones.map(t => t.degree).join(' – ') }, choices: noteChoices(c, notesOf(e)[i]), correct: noteKey(notesOf(e)[i]) },
  })));
  const quality = SEVENTH_EXAMPLES.map((e): SeventhQuestion => ({
    ...baseQuestion(c, e), id: `quality-${chordKey(e)}`,
    prompt: text(`Qual é a qualidade desta tétrade com fundamental ${c.spelled(e.root)}?`, `What is the quality of this seventh chord with root ${c.spelled(e.root)}?`),
    answer: { kind: 'choice', visual: { kind: 'text', text: notesOf(e).map(c.spelled).join(' – '), asked: true }, choices: qualityChoices(c, e.quality), correct: e.quality },
  }));
  // Suffixes in the learner's language only: 7+ is a major seventh in Brazil and an augmented fifth in American charts.
  const suffixes = (quality: keyof typeof SEVENTHS) => {
    const list = SEVENTHS[quality].alternatives[c.language];
    const note = quality === 'maj7'
      ? text('7+ é uma grafia brasileira de 7M, e não uma quinta aumentada.', 'In Brazilian charts, 7+ also means maj7, not an augmented fifth.')
      : quality === 'dim7' ? text('dim pode indicar a tríade ou a tétrade: confira o contexto.', 'dim on its own can mean the triad or this seventh chord: check the context.') : '';
    return `${list.length ? ` ${text('Sufixos alternativos', 'Alternative suffixes')}: ${list.join(', ')}.` : ''}${note && ` ${note}`}`;
  };
  const symbols = SEVENTH_EXAMPLES.map((e): SeventhQuestion => ({
    ...baseQuestion(c, e), id: `symbol-${chordKey(e)}`,
    prompt: text(`Qual cifra representa ${c.spelled(e.root)} com os graus abaixo?`, `Which symbol represents ${c.spelled(e.root)} with the degrees below?`),
    answer: { kind: 'choice', visual: { kind: 'text', text: SEVENTHS[e.quality].tones.map(t => t.degree).join(' – '), asked: true }, choices: qualityChoices(c, e.quality, true, e.root), correct: e.quality },
    explanation: `${describeChord(c, e)} PT ${chordSymbol(e.root, SEVENTHS[e.quality], 'pt')} = EN ${chordSymbol(e.root, SEVENTHS[e.quality], 'en')}.${suffixes(e.quality)}`,
  }));
  const changed = SEVENTH_EXAMPLES.flatMap(e => {
    const next = ({ maj7: 'dom7', dom7: 'm7', m7: 'm7b5', m7b5: 'dim7' } as const)[e.quality as 'maj7' | 'dom7' | 'm7' | 'm7b5'];
    if (!next || !spellsCleanly(e.root, SEVENTHS[next])) return [];
    const to = { root: e.root, quality: next };
    const i = SEVENTHS[e.quality].tones.findIndex((t, i) => t.semitones !== SEVENTHS[next].tones[i].semitones);
    // The tone that changes falls one semitone: one fret back on its string, so it cannot start on an open one.
    const { shape } = VOICING_EXAMPLES.find(v => chordKey(v) === chordKey(e) && v.shape.some(t => t.toneIndex === i && t.position.fret > 0))!;
    const fall = shape.map(t => ({ ...t, position: { ...t.position, fret: t.position.fret - Number(t.toneIndex === i) } }));
    const strum = (tones: typeof shape, at: number) => tones.map((t, k) => ({ midi: soundingMidi(t.position), start: at + k, length: 60 }));
    return [{
      ...baseQuestion(c, e), id: `changed-${chordKey(e)}-${next}`,
      prompt: text(`De ${symbol(c, e)} para ${symbol(c, to)}, qual grau muda?`, `From ${symbol(c, e)} to ${symbol(c, to)}, which degree changes?`),
      answer: { kind: 'choice' as const, visual: { kind: 'text' as const, text: `${symbol(c, e)} → ${symbol(c, to)}` }, choices: shuffle([0, 1, 2, 3]).map(value => ({ value: String(value), label: text(['Fundamental', 'Terça', 'Quinta', 'Sétima'][value], ['Root', 'Third', 'Fifth', 'Seventh'][value]) })), correct: String(i) },
      explanation: `${describeChord(c, e)} ${describeChord(c, to)} ${c.spelled(notesOf(e)[i])} (${SEVENTHS[e.quality].tones[i].degree}) → ${c.spelled(notesOf(to)[i])} (${SEVENTHS[next].tones[i].degree}).`,
      // Both chords: the first shape with its tone in the background, the new one marked; one after the other.
      reveal: board([
        ...shape.map(t => ({ ...t.position, label: t.degree, tone: t.toneIndex === i ? 'quiet' as const : t.toneIndex === 0 ? 'root' as const : 'plain' as const })),
        ...fall.filter(t => t.toneIndex === i).map(t => ({ ...t.position, label: SEVENTHS[next].tones[i].degree, tone: 'accent' as const })),
      ]),
      sound: { rhythm: { tempo: 60, beat: 48, length: 144, countIn: 0, clicks: [], notes: [...strum(shape, 0), ...strum(fall, 72)] } },
    }];
  });
  const seventh = SEVENTH_EXAMPLES.map((e): SeventhQuestion => {
    const root = { string: 5, fret: (spelledPitchClass(e.root) - OPEN_STRING_MIDI[5] % 12 + 12) % 12 };
    const accepts = exactPositions(soundingMidi(root) + SEVENTHS[e.quality].tones[3].semitones);
    const degree = SEVENTHS[e.quality].tones[3].degree;
    return {
      ...baseQuestion(c, e), id: `seventh-${chordKey(e)}`,
      prompt: text(`Toque a sétima (${degree}) de ${symbol(c, e)} acima da fundamental marcada ${c.spelled(e.root)} (R), na altura exata.`, `Tap the seventh (${degree}) of ${symbol(c, e)} above the marked root ${c.spelled(e.root)} (R), at the exact pitch.`),
      answer: { kind: 'board', board: board([{ ...root, label: 'R', tone: 'root' }]), accepts },
      reveal: board([{ ...root, label: 'R', tone: 'root' }, ...accepts.map(p => ({ ...p, label: degree, tone: 'accent' as const }))]),
      sound: { notes: [soundingMidi(root), soundingMidi(accepts[0])], spacing: 0.03 },
      explanation: `${describeChord(c, e)} ${text('A sétima está', 'The seventh is')} ${SEVENTHS[e.quality].tones[3].semitones} ${text('semitons acima de R.', 'semitones above R.')} ${e.quality === 'dim7' ? text('♭♭7 é uma sétima diminuta: soa como 6, mas mantém o nome da sétima.', '♭♭7 is a diminished seventh: it sounds like 6 but keeps the letter name of the seventh.') : ''}`,
    };
  });
  return [spell, quality, symbols, changed, seventh];
}
