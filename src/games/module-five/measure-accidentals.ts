import { drawnSigns, pitchReasons, signatureSign, splitKey, type KeyId } from '../../music/keys';
import type { Accidental } from '../../music/notes';
import { staffStep } from '../../music/staff-place';
import { shuffle } from '../../music/theory';
import { isRest, placeEvents, rhythmId, type NoteEvent, type RhythmLine } from '../../music/timing';
import type { BoardView, Choice, Copy, ModuleTwoQuestion as Question } from '../fretboard/model';
import { noteKey } from '../fretboard/model';
import { FIRST_POSITION, firstPositionOf, parseVexKey, readingCopy } from './common';
import { phraseId } from './first-position';
import { letterAndNeighbor } from './key-signatures';
import { keyCopy, keyedDrawing, keyedLine, keyedSound, realPitches } from './keyed';

// Topic 8, Accidentals in the Measure (docs/ROADMAP.md, Module 5): a sign
// lasts to the barline, on its own line or space only; the natural sign takes
// back a sign or the signature; a tie carries a sign over the barline for the
// tied note; signs in parentheses are reminders. Lines give each note's real
// pitch and the drawing follows from it (src/music/keys.ts), so the staff and
// the answer cannot disagree.

/** A line in first position with the note asked about, counted from 1; `courtesy` lists notes with a reminder. */
export interface SignItem {
  key: KeyId;
  rhythm: string;
  pitches: readonly string[];
  ring: number;
  courtesy?: readonly number[];
}

/**
 * "Which note is ringed?": in half of them a sign written earlier still holds,
 * in the other half it does not reach the note: it ended at the barline, sits
 * in another octave or on the line or space beside, or was only tied over. So
 * forgetting every sign, or keeping every sign, gets about six in ten. In six
 * lines the letter beside the ringed one has a sign too, or has the only one,
 * so the signs do not tell which letter is asked.
 */
export const PITCH_ITEMS: readonly SignItem[] = [
  // Still in force, or carried by a tie.
  { key: 'C', rhythm: 'q q q q', pitches: ['f#/4', 'g/4', 'f#/4', 'e/4'], ring: 3 },
  { key: 'C', rhythm: 'q q q q | h h', pitches: ['f#/4', 'f/4', 'e/4', 'f/4', 'e/4', 'c/4'], ring: 4 },
  { key: 'C', rhythm: 'h q q~ | q q h', pitches: ['e/4', 'g/4', 'f#/4', 'g/4', 'e/4'], ring: 4 },
  { key: 'C', rhythm: 'q q q q', pitches: ['a/4', 'bb/4', 'a/4', 'bb/4'], ring: 4 },
  { key: 'G', rhythm: 'q q q q', pitches: ['f/4', 'e/4', 'f/4', 'g/4'], ring: 3 },
  { key: 'D', rhythm: 'q q q q', pitches: ['d/5', 'c/5', 'b/4', 'c/5'], ring: 4 },
  { key: 'E', rhythm: 'q q q q | w', pitches: ['e/3', 'g/3', 'a/3', 'g/3', 'e/3'], ring: 4 },
  { key: 'F', rhythm: 'q q q q', pitches: ['bb/4', 'b/4', 'c/5', 'b/4'], ring: 4 },
  { key: 'F', rhythm: 'q q q q', pitches: ['g/4', 'eb/4', 'f/4', 'eb/4'], ring: 4 },
  { key: 'Bb', rhythm: 'h h~ | q q h', pitches: ['c/5', 'b/4', 'c/5', 'a/4'], ring: 3 },
  { key: 'C', rhythm: 'q q q q | w', pitches: ['a/4', 'g#/4', 'f#/4', 'g#/4', 'a/4'], ring: 4 },
  { key: 'C', rhythm: 'q q q q | w', pitches: ['c/5', 'bb/4', 'ab/4', 'bb/4', 'c/5'], ring: 4 },
  { key: 'G', rhythm: 'q q q q | w', pitches: ['e/4', 'd#/4', 'c#/4', 'd#/4', 'e/4'], ring: 4 },
  // Out of reach: past the barline, in another octave, on the next line or space, after a tie.
  { key: 'C', rhythm: 'q q q q | q q h', pitches: ['e/4', 'f#/4', 'g#/4', 'a/4', 'g/4', 'f/4', 'e/4'], ring: 5 },
  { key: 'C', rhythm: 'q q q q | w', pitches: ['e/4', 'g#/4', 'a/4', 'b/4', 'c/5'], ring: 3 },
  { key: 'G', rhythm: 'q q q q | w', pitches: ['g/4', 'a/4', 'bb/4', 'a/4', 'g/4'], ring: 4 },
  { key: 'C', rhythm: 'q q q q', pitches: ['c#/4', 'd/4', 'a/4', 'c/5'], ring: 4 },
  { key: 'C', rhythm: 'q q q q', pitches: ['bb/4', 'g/4', 'd/4', 'b/3'], ring: 4 },
  { key: 'C', rhythm: 'h h~ | q q h', pitches: ['a/4', 'g#/4', 'a/4', 'g/4'], ring: 5 },
  { key: 'G', rhythm: 'q q q q', pitches: ['f/4', 'g/4', 'd/5', 'f#/5'], ring: 4 },
  { key: 'D', rhythm: 'q q q q | w', pitches: ['c/4', 'd/4', 'e/4', 'c/4', 'c#/4'], ring: 5 },
  { key: 'A', rhythm: 'h q q | h h', pitches: ['a/4', 'g/4', 'f#/4', 'g#/4', 'a/4'], ring: 4 },
  { key: 'E', rhythm: 'q q q q', pitches: ['d/5', 'b/4', 'g#/4', 'd#/4'], ring: 4 },
  { key: 'F', rhythm: 'q q q q | h h', pitches: ['a/4', 'b/4', 'c/5', 'a/4', 'bb/4', 'a/4'], ring: 5 },
  { key: 'F', rhythm: 'q q q q | q q h', pitches: ['f/4', 'eb/4', 'd/4', 'eb/4', 'c/4', 'e/4', 'f/4'], ring: 6 },
  { key: 'Bb', rhythm: 'h h~ | q q h', pitches: ['a/4', 'b/4', 'c/5', 'bb/4'], ring: 5 },
  // Reminders in parentheses.
  { key: 'C', rhythm: 'q q q q | q q h', pitches: ['a/4', 'g#/4', 'a/4', 'b/4', 'a/4', 'g/4', 'f/4'], ring: 6, courtesy: [6] },
  { key: 'G', rhythm: 'q q q q | h h', pitches: ['e/4', 'f/4', 'e/4', 'd/4', 'f#/4', 'g/4'], ring: 5, courtesy: [5] },
];

/** "Tap the ringed note in first position": the same two halves, on other lines. */
export const TAP_ITEMS: readonly SignItem[] = [
  { key: 'C', rhythm: 'q q q q', pitches: ['c#/4', 'd/4', 'e/4', 'c#/4'], ring: 4 },
  { key: 'C', rhythm: 'q q q q', pitches: ['a/4', 'ab/4', 'g/4', 'ab/4'], ring: 4 },
  { key: 'C', rhythm: 'h h~ | q q h', pitches: ['a/3', 'bb/3', 'a/3', 'g/3'], ring: 3 },
  { key: 'G', rhythm: 'q q q q', pitches: ['d/4', 'f/4', 'g/4', 'f/4'], ring: 4 },
  { key: 'G', rhythm: 'h q q~ | q q h', pitches: ['e/4', 'g/4', 'f/4', 'e/4', 'd/4'], ring: 4 },
  { key: 'D', rhythm: 'q q q q', pitches: ['a/4', 'c/5', 'd/5', 'c/5'], ring: 4 },
  { key: 'A', rhythm: 'q q q q', pitches: ['a/4', 'g/4', 'f#/4', 'g/4'], ring: 4 },
  { key: 'E', rhythm: 'q q q q', pitches: ['e/4', 'd/4', 'c#/4', 'd/4'], ring: 4 },
  { key: 'F', rhythm: 'q q q q', pitches: ['c/4', 'b/3', 'c/4', 'b/3'], ring: 4 },
  { key: 'C', rhythm: 'q q q q | q q h', pitches: ['e/3', 'g#/3', 'a/3', 'b/3', 'a/3', 'g/3', 'a/3'], ring: 6 },
  { key: 'C', rhythm: 'q q q q', pitches: ['g#/3', 'a/3', 'e/4', 'g/4'], ring: 4 },
  { key: 'C', rhythm: 'q q q q', pitches: ['eb/5', 'd/5', 'g/4', 'e/4'], ring: 4 },
  { key: 'G', rhythm: 'q q q q | h h', pitches: ['a/3', 'f/3', 'g/3', 'a/3', 'f#/3', 'g/3'], ring: 5 },
  { key: 'D', rhythm: 'q q q q', pitches: ['c/4', 'd/4', 'a/4', 'c#/5'], ring: 4 },
  { key: 'A', rhythm: 'q q q q | h h', pitches: ['e/4', 'd#/4', 'e/4', 'a/4', 'd/4', 'c#/4'], ring: 5 },
  { key: 'F', rhythm: 'q q q q | q q h', pitches: ['g/4', 'b/4', 'c/5', 'g/4', 'a/4', 'bb/4', 'a/4'], ring: 6 },
  { key: 'Bb', rhythm: 'q q q q | h h', pitches: ['g/4', 'e/4', 'f/4', 'd/4', 'eb/4', 'd/4'], ring: 5 },
  { key: 'Bb', rhythm: 'h h~ | q q h', pitches: ['d/5', 'e/5', 'd/5', 'eb/5'], ring: 5 },
];

/**
 * "Which sign does the ringed note need?", the writer's side of the same
 * rules: it is drawn without one. Four in ten need none, so writing the sign of
 * the note's name, or a ♮ for a natural one, gets under six in ten; going by the
 * signature alone, as if no sign came before, gets half. No later note of its
 * measure sits on the same line or space, where it would read by the missing sign.
 */
export const SIGN_ITEMS: readonly SignItem[] = [
  // None: the signature or an earlier sign already gives it, or the barline took it back.
  { key: 'C', rhythm: 'q q q q | h h', pitches: ['g/4', 'f#/4', 'g/4', 'e/4', 'f/4', 'e/4'], ring: 5 },
  { key: 'C', rhythm: 'q q q q', pitches: ['c#/4', 'd/4', 'c#/4', 'd/4'], ring: 3 },
  { key: 'C', rhythm: 'q q q q', pitches: ['bb/4', 'a/4', 'bb/4', 'g/4'], ring: 3 },
  { key: 'C', rhythm: 'q q q q', pitches: ['f#/4', 'g/4', 'd/5', 'f/5'], ring: 4 },
  { key: 'G', rhythm: 'q q q q', pitches: ['g/4', 'f#/4', 'e/4', 'd/4'], ring: 2 },
  { key: 'G', rhythm: 'q q q q | h h', pitches: ['f/4', 'e/4', 'd/4', 'g/4', 'f#/4', 'g/4'], ring: 5 },
  { key: 'D', rhythm: 'q q q q', pitches: ['c/5', 'b/4', 'c/5', 'a/4'], ring: 3 },
  { key: 'F', rhythm: 'q q q q | h h', pitches: ['a/4', 'b/4', 'c/5', 'a/4', 'bb/4', 'a/4'], ring: 5 },
  { key: 'Bb', rhythm: 'q q q q | w', pitches: ['d/4', 'e/4', 'f/4', 'e/4', 'f/4'], ring: 4 },
  // A sharp.
  { key: 'C', rhythm: 'q q q q | h h', pitches: ['a/4', 'g#/4', 'a/4', 'b/4', 'g#/4', 'a/4'], ring: 5 },
  { key: 'C', rhythm: 'q q q q', pitches: ['f#/4', 'a/4', 'd/5', 'f#/5'], ring: 4 },
  { key: 'C', rhythm: 'h h~ | q q h', pitches: ['g/4', 'f#/4', 'g/4', 'f#/4'], ring: 5 },
  { key: 'G', rhythm: 'q q q q', pitches: ['f/4', 'g/4', 'f#/4', 'g/4'], ring: 3 },
  // A flat.
  { key: 'Bb', rhythm: 'q q q q', pitches: ['e/4', 'f/4', 'eb/4', 'd/4'], ring: 3 },
  { key: 'F', rhythm: 'q q q q', pitches: ['b/4', 'c/5', 'bb/4', 'a/4'], ring: 3 },
  { key: 'F', rhythm: 'q q q q', pitches: ['g/4', 'f/4', 'eb/4', 'd/4'], ring: 3 },
  // A natural.
  { key: 'C', rhythm: 'q q q q', pitches: ['f#/4', 'g/4', 'a/4', 'f/4'], ring: 4 },
  { key: 'G', rhythm: 'q q q q | w', pitches: ['d/5', 'c#/5', 'd/5', 'c/5', 'b/4'], ring: 4 },
  { key: 'D', rhythm: 'q q q q', pitches: ['d/5', 'c/5', 'b/4', 'a/4'], ring: 2 },
  { key: 'Bb', rhythm: 'q q q q', pitches: ['b/3', 'd/4', 'g/4', 'b/4'], ring: 4 },
  { key: 'C', rhythm: 'q q q q', pitches: ['eb/4', 'd/4', 'c/4', 'e/4'], ring: 4 },
  { key: 'F', rhythm: 'q q q q | w', pitches: ['eb/4', 'd/4', 'c/4', 'e/4', 'f/4'], ring: 4 },
];

const SYMBOL: Record<string, string> = { '#': '♯', b: '♭', n: '♮' };
export const NO_SIGN = 'none';

const capital = (s: string) => s[0].toUpperCase() + s.slice(1);
const itemId = (item: SignItem) => `${item.key}-${rhythmId(item.rhythm)}-${phraseId(item.pitches)}-${item.ring}`;

export function accidentalMeasureQuestions(c: Copy): Question[][] {
  const { text } = c;
  const r = readingCopy(c);
  const k = keyCopy(c, r);
  const lineOf = (item: SignItem) => keyedLine(item.key, item.rhythm, item.pitches, { courtesy: item.courtesy?.map(n => n - 1) });
  const board: BoardView = { stringLabels: 'name', showFretNumbers: true, zone: FIRST_POSITION };

  /** The sign drawn on a note, with where it is: "o ♯ da nota 2" / "the ♯ on note 2". */
  const signOn = (line: RhythmLine, i: number) => text(`o ${SYMBOL[drawnSigns(line)[i].sign]} da nota ${i + 1}`, `the ${SYMBOL[drawnSigns(line)[i].sign]} on note ${i + 1}`);
  /** That a sign does not reach the notes on the line or space beside its own. */
  const besideOnly = (line: RhythmLine, sign: number) => text(
    `${capital(signOn(line, sign))} vale só na sua linha ou no seu espaço, não nos do lado.`,
    `${capital(signOn(line, sign))} counts on its own line or space only, not on the next one.`,
  );

  /** Why the note at `i` is what it is, as a reader works it out from the signs drawn. */
  const because = (line: RhythmLine, i: number) => {
    const key = line.key!;
    const real = realPitches(line)[i];
    const { letter } = splitKey(real);
    const plain = c.name(letter);
    const it = k.noteName(real);
    const why = pitchReasons(line)[i]!;
    const n = i + 1;
    const parts: string[] = [];
    if (why.octave !== undefined) {
      parts.push(text(
        `${capital(signOn(line, why.octave))} está no ${plain} de outra oitava: vale só na sua linha ou no seu espaço.`,
        `${capital(signOn(line, why.octave))} is on the ${plain} in another octave: it counts on its own line or space only.`,
      ));
    }
    if (why.barline !== undefined) parts.push(endedAtBarline(c, signOn(line, why.barline), tiedOver(line, i)));
    const beside = signBeside(line, i);
    if ((why.by === 'plain' || why.by === 'signature') && why.barline === undefined && why.octave === undefined && beside !== undefined) parts.push(besideOnly(line, beside));
    const signed = signatureSign(key, letter);
    const decides = {
      own: () => text(`A nota ${n} tem o seu próprio sinal, ${SYMBOL[drawnSigns(line)[i].sign]}: é ${it}.`, `Note ${n} has a sign of its own, ${SYMBOL[drawnSigns(line)[i].sign]}: it is ${it}.`),
      earlier: () => text(
        `${capital(signOn(line, why.from!))} vale até a barra de compasso para esta linha ou este espaço: a nota ${n} também é ${it}.`,
        `${capital(signOn(line, why.from!))} holds until the barline on this line or space: note ${n} is ${it} too.`,
      ),
      tie: () => text(
        `A ligadura leva ${signOn(line, why.from!)} por cima da barra de compasso: a nota ${n} continua ${it}, sem outro sinal.`,
        `The tie carries ${signOn(line, why.from!)} over the barline: note ${n} is still ${it}, with no new sign.`,
      ),
      signature: () => text(
        `${why.barline !== undefined ? 'Volta a valer a armadura' : 'Vale a armadura'}, com ${k.signedNotes(key)}: a nota ${n} é ${it}.`,
        `The key signature${why.barline !== undefined ? ' applies again' : ' applies'}, with ${k.signedNotes(key)}: note ${n} is ${it}.`,
      ),
      plain: () => text(
        `Nenhum sinal alcança a nota ${n}${signed || key === 'C' ? '' : `, e ${plain} não está na armadura`}: é ${it} natural.`,
        `No sign reaches note ${n}${signed || key === 'C' ? '' : `, and ${plain} is not in the signature`}: it is ${it} natural.`,
      ),
    }[why.by]();
    parts.push(decides);
    if (why.courtesy) {
      parts.push(text('O sinal entre parênteses é só um lembrete: sem ele, a nota seria a mesma.', 'The sign in parentheses is only a reminder: without it the note would be the same.'));
    }
    return parts.join(' ');
  };

  /** The other spelling a hasty reader might give the note: with the sign that does not reach it, or without the one that does. */
  const misread = (line: RhythmLine, i: number): Exclude<Accidental, ''> => {
    const { letter, sign } = splitKey(realPitches(line)[i]);
    if (sign) return sign as '#' | 'b';
    const why = pitchReasons(line)[i]!;
    const from = why.barline ?? why.octave ?? why.from ?? signBeside(line, i);
    const near = from === undefined ? '' : drawnSigns(line)[from].sign;
    if (near === '#' || near === 'b') return near;
    return signatureSign(line.key!, letter) || '#';
  };
  const whyWrong = (line: RhythmLine, i: number) => {
    const why = pitchReasons(line)[i]!;
    const over = tiedOver(line, i);
    if (why.barline !== undefined) {
      return over !== undefined
        ? text(`Seria assim se a ligadura levasse ${signOn(line, why.barline)} além da nota ${over + 1}.`, `That would be so if the tie carried ${signOn(line, why.barline)} past note ${over + 1}.`)
        : text(`Seria assim se ${signOn(line, why.barline)} passasse da barra de compasso.`, `That would be so if ${signOn(line, why.barline)} went past the barline.`);
    }
    if (why.octave !== undefined) return text(`Seria assim se ${signOn(line, why.octave)} valesse para todas as oitavas.`, `That would be so if ${signOn(line, why.octave)} counted in every octave.`);
    if (why.by === 'own') return text(`Falta contar o ${SYMBOL[drawnSigns(line)[i].sign]} escrito nela.`, `That leaves out the ${SYMBOL[drawnSigns(line)[i].sign]} written on it.`);
    if (why.by === 'earlier' || why.by === 'tie') return text(`Falta contar ${signOn(line, why.from!)}.`, `That leaves out ${signOn(line, why.from!)}.`);
    const beside = signBeside(line, i);
    return beside === undefined ? undefined : besideOnly(line, beside);
  };

  /** Whether an editor might add a reminder: a different sign was near, before the barline or in another octave. */
  const reminds = (line: RhythmLine, i: number) => {
    const why = pitchReasons(line)[i]!;
    return why.barline !== undefined || why.octave !== undefined;
  };

  let turn = 0;
  const pitch = PITCH_ITEMS.map((item): Question => {
    const line = lineOf(item);
    const ring = item.ring - 1;
    const answer = parseVexKey(realPitches(line)[ring]);
    const choices = letterAndNeighbor(answer.letter, misread(line, ring), turn++, signedLetters(line, ring)).map((note): Choice => {
      const why = note.letter !== answer.letter
        ? text(`Essa nota fica na linha ou no espaço ao lado: aqui está escrito ${c.name(answer.letter)}.`, `That note sits on the next line or space: this one is ${c.name(answer.letter)}.`)
        : note.accidental === answer.accidental ? undefined : whyWrong(line, ring);
      return { value: noteKey(note), label: c.spelled(note), ...(why ? { why } : {}) };
    });
    return {
      id: `pitch-${itemId(item)}`,
      prompt: text('Qual é a nota circulada?', 'Which note is the ringed one?'),
      answer: { kind: 'choice', visual: keyedDrawing(line, c.language, ring), choices: shuffle(choices), correct: noteKey(answer) },
      explanation: because(line, ring),
      feedbackVisual: k.namedDrawing(line, ring),
      sound: keyedSound(line),
      timeScale: 1.5,
    };
  });

  const tap = TAP_ITEMS.map((item): Question => {
    const line = lineOf(item);
    const ring = item.ring - 1;
    const real = realPitches(line)[ring];
    const accepts = firstPositionOf(real);
    const places = accepts.map(p => (p.fret === 0 ? c.where(p) : `${c.where(p)} (${text('dedo', 'finger')} ${p.fret})`));
    return {
      id: `tap-${itemId(item)}`,
      prompt: text('Toque a nota circulada na primeira posição (casas 0 a 4).', 'Tap the ringed note in first position (frets 0–4).'),
      answer: { kind: 'board', visual: keyedDrawing(line, c.language, ring), board, accepts },
      explanation: `${because(line, ring)} ${text(`Na primeira posição: ${r.or(places)}.`, `In first position: ${r.or(places)}.`)}`,
      reveal: { ...board, markers: accepts.map(p => r.marker(p, real)) },
      feedbackVisual: k.namedDrawing(line, ring),
      sound: keyedSound(line),
      timeScale: 1.5,
    };
  });

  const signChoices: Choice[] = [
    { value: '#', label: text('Sustenido (♯)', 'Sharp (♯)') },
    { value: 'b', label: text('Bemol (♭)', 'Flat (♭)') },
    { value: 'n', label: text('Bequadro (♮)', 'Natural (♮)') },
    { value: NO_SIGN, label: text('Nenhum', 'None') },
  ];
  const signName = { '#': text('um sustenido (♯)', 'a sharp (♯)'), b: text('um bemol (♭)', 'a flat (♭)'), n: text('um bequadro (♮)', 'a natural (♮)') };
  const sign = SIGN_ITEMS.map((item): Question => {
    const line = lineOf(item);
    const ring = item.ring - 1;
    const real = realPitches(line)[ring];
    const needed = drawnSigns(line)[ring].sign;
    const target = `${k.noteName(real)}${splitKey(real).sign ? '' : text(' natural', ' natural')}`;
    // What the note would be without a sign: the reason a sign is needed, or not.
    const bare = bareReading(item);
    const now = text(`Sem sinal, a nota ${item.ring} seria ${k.noteName(bare)}`, `Without a sign, note ${item.ring} would be ${k.noteName(bare)}`);
    const explanation = needed
      ? `${bareReason(c, line, ring, bare, signOn)} ${text(`${now}; para soar ${target}, precisa de ${signName[needed]}.`, `${now}; to sound ${target}, it needs ${signName[needed]}.`)}`
      : `${because(line, ring)} ${reminds(line, ring)
        ? text('Não precisa de sinal; um lembrete entre parênteses seria opcional.', 'It needs no sign; a reminder in parentheses would be optional.')
        : text('Não precisa de outro sinal.', 'It needs no sign of its own.')}`;
    const asked = keyedLine(item.key, item.rhythm, item.pitches, { unsigned: ring });
    return {
      id: `sign-${itemId(item)}`,
      prompt: text(`A nota circulada deve soar ${target}. Que sinal é preciso escrever antes dela?`, `The ringed note should sound ${target}. Which sign must be written before it?`),
      answer: { kind: 'choice', visual: keyedDrawing(asked, c.language, ring), choices: signChoices, correct: needed || NO_SIGN },
      explanation,
      feedbackVisual: k.namedDrawing(line, ring),
      sound: keyedSound(line),
      timeScale: 1.5,
    };
  });

  return [pitch, tap, sign];
}

/** Another note earlier in this measure, on this line or space, that a tie carried over the barline. */
function tiedOver(line: RhythmLine, i: number): number | undefined {
  const placed = placeEvents(line);
  const events = line.measures.flat();
  const pitches = realPitches(line);
  for (let j = i - 1; j > 0 && placed[j].measure === placed[i].measure; j--) {
    const before = events[j - 1];
    if (placed[j - 1].measure !== placed[j].measure && !isRest(before) && (before as NoteEvent).tie
      && splitKey(pitches[j]).place === splitKey(pitches[i]).place) return j;
  }
  return undefined;
}

/** That a sign ended at the barline, or that a tie took it as far as note `over`. */
function endedAtBarline({ text }: Copy, sign: string, over: number | undefined): string {
  return over === undefined
    ? text(`${capital(sign)} valeu só até a barra de compasso.`, `${capital(sign)} lasted only until the barline.`)
    : text(`A ligadura leva ${sign} só até a nota ${over + 1}; para as outras notas, ele acabou na barra de compasso.`,
      `The tie carries ${sign} to note ${over + 1} only; for any other note, it ended at the barline.`);
}

/** The letters with a sign drawn at or before note `i`. */
const signedLetters = (line: RhythmLine, i: number) =>
  realPitches(line).slice(0, i + 1).filter((_, j) => drawnSigns(line)[j].sign).map(pitch => splitKey(pitch).letter);

/** The nearest sign earlier in the measure on the line or space beside note `i`. */
function signBeside(line: RhythmLine, i: number): number | undefined {
  const placed = placeEvents(line);
  const pitches = realPitches(line);
  for (let j = i - 1; j >= 0 && placed[j].measure === placed[i].measure; j--) {
    if (drawnSigns(line)[j].sign && Math.abs(staffStep(splitKey(pitches[j]).place) - staffStep(splitKey(pitches[i]).place)) === 1) return j;
  }
  return undefined;
}

/** The real pitch the ringed note would have if nothing were written before it. */
function bareReading(item: SignItem): string {
  const line = keyedLine(item.key, item.rhythm, item.pitches);
  const real = realPitches(line);
  const { place, letter } = splitKey(real[item.ring - 1]);
  // The last sign before it in its measure, on its line or space; else the signature.
  const placed = placeEvents(line);
  const signs = drawnSigns(line);
  let sign: string = signatureSign(item.key, letter);
  placed.forEach((p, i) => {
    if (i < item.ring - 1 && p.measure === placed[item.ring - 1].measure && signs[i].sign && splitKey(real[i]).place === place) sign = splitKey(real[i]).sign;
  });
  return place.replace('/', `${sign}/`);
}

/** Why the ringed note, with nothing before it, would not be what it should: what holds there, and which sign does not reach it. */
function bareReason(c: Copy, line: RhythmLine, ring: number, bare: string, signOn: (line: RhythmLine, i: number) => string): string {
  const { text } = c;
  // The same line with the ringed note as it would read bare: its reasons say what holds there.
  let at = 0;
  const read: RhythmLine = { ...line, measures: line.measures.map(m => m.map(e => (at++ === ring && !isRest(e) ? { ...e, pitch: bare } : e))) };
  const why = pitchReasons(read)[ring]!;
  if (why.by === 'earlier') return text(`${capital(signOn(read, why.from!))} ainda vale para esta linha ou este espaço.`, `${capital(signOn(read, why.from!))} still holds on this line or space.`);
  if (why.octave !== undefined) return text(`${capital(signOn(read, why.octave))} vale só na sua oitava.`, `${capital(signOn(read, why.octave))} counts in its own octave only.`);
  if (why.barline !== undefined) return endedAtBarline(c, signOn(read, why.barline), tiedOver(read, ring));
  if (why.by === 'signature') return text('A armadura altera esta nota.', 'The key signature changes this note.');
  return text('Nada altera esta nota até aqui, nem a armadura.', 'Nothing changes this note yet, not even the key signature.');
}

/** What a question is about: its line, so a deck shows each line once. */
export const accidentalSubject = (id: string) => id.split('-').slice(1, 4).join('-');
