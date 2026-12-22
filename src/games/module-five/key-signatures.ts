import { vexKeyToMidi, GUITAR_WRITTEN_OFFSET } from '../../music/guitar';
import { inSignature, KEY_SIGNATURES, keyScale, signaturePlaces, soundsAs, splitKey, type KeyId } from '../../music/keys';
import { LETTERS, type Accidental, type LetterNote, type SpelledNote } from '../../music/notes';
import { staffStep } from '../../music/staff-place';
import { shuffle } from '../../music/theory';
import type { BoardView, Choice, Copy, ModuleTwoQuestion as Question } from '../fretboard/model';
import { noteKey } from '../fretboard/model';
import { diatonicShift, FIRST_POSITION, firstPositionOf, notated, parseVexKey, readingCopy } from './common';
import { assignNumberWindows } from './counting';
import { phraseId } from './first-position';
import { keyCopy, keyedDrawing, keyedLine, keyedSound, realPitches } from './keyed';

// Topic 7, Key Signatures (docs/ROADMAP.md, Module 5): up to four sharps and
// two flats. Notes are drawn without signs of their own, and what each one is
// follows from the signature (src/music/keys.ts). Everything is in first
// position, E3 to G♯5: the notes above it are topic 9's.

/** A key and the lines and spaces asked under its signature. */
type Drawn = readonly (readonly [KeyId, readonly string[]])[];

/**
 * "Which note is this?": half are notes the signature changes, most of them in
 * another octave than the one the sign is written in; the rest are notes it
 * leaves alone, most of them beside one it changes, so a choice being in the
 * signature does not make it the answer. E and B under sharps are left to
 * TAP_NOTES: a choice of E♯ or B♯ would show which letter is meant, since the
 * other letter's name is never an odd one.
 */
export const REAL_NOTES: Drawn = [
  ['G', ['f/4', 'f/3', 'g/3', 'c/5', 'g/4']],
  ['D', ['c/4', 'f/3', 'd/4', 'g/4', 'd/5']],
  ['A', ['g/3', 'c/4', 'g/4', 'd/4', 'a/4']],
  ['E', ['d/4', 'f/4', 'g/3', 'd/5', 'a/3', 'a/4']],
  ['F', ['b/3', 'b/4', 'e/4', 'a/4']],
  ['Bb', ['e/4', 'b/3', 'd/5', 'a/3', 'd/4']],
];

/** "Tap this note": other lines and spaces, two in three of them changed. */
export const TAP_NOTES: Drawn = [
  ['G', ['f/3', 'f/4', 'f/5', 'b/4', 'e/4']],
  ['D', ['c/4', 'f/3', 'c/5', 'f/5', 'g/3']],
  ['A', ['g/4', 'c/5', 'g/3', 'f/4', 'd/5']],
  ['E', ['d/4', 'd/5', 'g/5', 'c/4', 'a/4', 'e/5']],
  ['F', ['b/3', 'b/4', 'e/5', 'g/4']],
  ['Bb', ['b/4', 'e/4', 'b/3', 'e/5', 'a/4', 'd/5']],
];

/** Lines to scan for the notes a signature changes: every note belongs to its key, and each line rests on the major or the minor tonic. */
export const SCAN_LINES: readonly { key: KeyId; rhythm: string; pitches: readonly string[] }[] = [
  { key: 'G', rhythm: 'q q q q | q q h', pitches: ['g/4', 'f#/4', 'e/4', 'd/4', 'c/5', 'b/4', 'g/4'] },
  { key: 'G', rhythm: 'q q q q | q q h', pitches: ['b/4', 'c/5', 'a/4', 'f#/4', 'e/4', 'f#/4', 'g/4'] },
  { key: 'G', rhythm: 'q q q q | q q h', pitches: ['f#/3', 'g/3', 'a/3', 'f#/3', 'g/3', 'f#/3', 'g/3'] },
  { key: 'G', rhythm: 'q q q q | h h', pitches: ['g/3', 'b/3', 'c/4', 'e/4', 'd/4', 'g/3'] },
  { key: 'D', rhythm: 'q q q q | h h', pitches: ['d/4', 'f#/4', 'a/4', 'd/5', 'c#/5', 'd/5'] },
  { key: 'D', rhythm: 'q q q q | q q h', pitches: ['f#/4', 'e/4', 'd/4', 'c#/4', 'e/4', 'f#/4', 'd/4'] },
  { key: 'D', rhythm: 'q q q q | q q h', pitches: ['f#/4', 'e/4', 'c#/4', 'e/4', 'f#/4', 'c#/4', 'd/4'] },
  { key: 'D', rhythm: 'q q q q | h h', pitches: ['d/4', 'e/4', 'g/4', 'a/4', 'b/4', 'd/5'] },
  { key: 'A', rhythm: 'q q q q | h h', pitches: ['a/3', 'c#/4', 'e/4', 'a/4', 'g#/4', 'a/4'] },
  { key: 'A', rhythm: 'q q q q | q q h', pitches: ['c#/5', 'b/4', 'a/4', 'g#/4', 'f#/4', 'g#/4', 'a/4'] },
  { key: 'A', rhythm: 'q q q q | q q h', pitches: ['a/4', 'b/4', 'd/5', 'e/5', 'c#/5', 'b/4', 'a/4'] },
  { key: 'E', rhythm: 'q q q q | q q h', pitches: ['e/3', 'g#/3', 'b/3', 'e/4', 'd#/4', 'b/3', 'e/4'] },
  { key: 'E', rhythm: 'q q q q | q q h', pitches: ['g#/4', 'f#/4', 'e/4', 'd#/4', 'e/4', 'd#/4', 'e/4'] },
  { key: 'E', rhythm: 'q q q q | h h', pitches: ['b/4', 'g#/4', 'a/4', 'f#/4', 'd#/4', 'e/4'] },
  { key: 'F', rhythm: 'q q q q | q q h', pitches: ['bb/3', 'a/3', 'bb/3', 'c/4', 'bb/3', 'a/3', 'd/4'] },
  { key: 'F', rhythm: 'q q q q | q q h', pitches: ['bb/4', 'a/4', 'g/4', 'f/4', 'bb/4', 'g/4', 'f/4'] },
  { key: 'F', rhythm: 'q q q q | h h', pitches: ['c/4', 'd/4', 'f/4', 'g/4', 'e/4', 'f/4'] },
  { key: 'Bb', rhythm: 'q q q q | q q h', pitches: ['f/4', 'g/4', 'a/4', 'c/5', 'eb/5', 'd/5', 'g/4'] },
  { key: 'Bb', rhythm: 'q q q q | q q h', pitches: ['bb/3', 'd/4', 'f/4', 'eb/4', 'd/4', 'c/4', 'bb/3'] },
  { key: 'Bb', rhythm: 'q q q q | q q h', pitches: ['eb/5', 'd/5', 'bb/4', 'a/4', 'eb/4', 'f/4', 'g/4'] },
];

/**
 * "Which key is it?": the three wrong keys for each signature and mode, two
 * major and two minor in all, each with a signature of its own, since two keys
 * that share one could both be crossed out. They are keys with a sign more or
 * fewer, as many of the other sign, or on the same note in the other mode;
 * that a note is the tonic of two choices finds the answer no more than chance.
 */
type NamedKey = readonly [KeyId, 'major' | 'minor'];
export const KEY_CHOICES: readonly { right: NamedKey; wrong: readonly NamedKey[] }[] = [
  { right: ['G', 'major'], wrong: [['D', 'major'], ['Bb', 'minor'], ['F', 'minor']] },
  { right: ['G', 'minor'], wrong: [['D', 'minor'], ['F', 'major'], ['A', 'major']] },
  { right: ['D', 'major'], wrong: [['A', 'major'], ['F', 'minor'], ['G', 'minor']] },
  { right: ['D', 'minor'], wrong: [['G', 'minor'], ['A', 'major'], ['F', 'major']] },
  { right: ['A', 'major'], wrong: [['E', 'major'], ['D', 'minor'], ['G', 'minor']] },
  { right: ['A', 'minor'], wrong: [['E', 'minor'], ['D', 'major'], ['F', 'major']] },
  { right: ['E', 'major'], wrong: [['A', 'major'], ['G', 'minor'], ['D', 'minor']] },
  { right: ['E', 'minor'], wrong: [['A', 'minor'], ['D', 'major'], ['G', 'major']] },
  { right: ['F', 'major'], wrong: [['Bb', 'major'], ['G', 'minor'], ['D', 'minor']] },
  { right: ['F', 'minor'], wrong: [['Bb', 'minor'], ['D', 'major'], ['G', 'major']] },
  { right: ['Bb', 'major'], wrong: [['D', 'major'], ['G', 'minor'], ['F', 'minor']] },
  { right: ['Bb', 'minor'], wrong: [['F', 'minor'], ['G', 'major'], ['D', 'major']] },
];

/** Spellings that no key here uses and that sound as a natural: never offered for a neighboring letter. */
const ODD = ['E#', 'B#', 'Fb', 'Cb'];

/**
 * A letter and one a line or space away, each natural and with `sign`: four
 * notes that all sound different. The neighbor is a `preferred` letter, else
 * the one above or below by turns, unless its altered name would be an odd one
 * or sound as another choice.
 */
export function letterAndNeighbor(letter: LetterNote, sign: Exclude<Accidental, ''>, turn: number, preferred: readonly LetterNote[] = []): SpelledNote[] {
  const both = (l: LetterNote): SpelledNote[] => [{ letter: l, accidental: '' }, { letter: l, accidental: sign }];
  const own = both(letter);
  const fits = [1, -1].map(step => both(LETTERS[(LETTERS.indexOf(letter) + step + 7) % 7]))
    .filter(pair => !ODD.includes(noteKey(pair[1])) && !pair.some(a => own.some(b => soundsAs(a, b))));
  const wanted = fits.filter(([plain]) => preferred.includes(plain.letter));
  const from = wanted.length ? wanted : fits;
  return [...own, ...from[turn % from.length]];
}

export function keySignatureQuestions(c: Copy): Question[][] {
  const { text } = c;
  const r = readingCopy(c);
  const k = keyCopy(c, r);
  const capital = (s: string) => s[0].toUpperCase() + s.slice(1);
  const signWord = (key: KeyId, plural = false) => (KEY_SIGNATURES[key].sign === 'b'
    ? text(plural ? 'bemóis' : 'bemol', plural ? 'flats' : 'flat') : text(plural ? 'sustenidos' : 'sustenido', plural ? 'sharps' : 'sharp'));
  /** "The signature has F♯ and C♯: D major or B minor." */
  const says = (key: KeyId) => text(
    `A armadura tem ${k.signedNotes(key)}: ${k.keyName(key)} ou ${k.keyName(key, 'minor')}.`,
    `The signature has ${k.signedNotes(key)}: ${k.keyName(key)} or ${k.keyName(key, 'minor')}.`,
  );
  /** Why the drawn note is what it is: changed by the signature, in whatever octave, or left alone. */
  const because = (key: KeyId, drawn: string, real: string) => {
    const { letter } = splitKey(drawn);
    const plain = c.name(letter);
    if (!KEY_SIGNATURES[key].letters.includes(letter)) {
      return text(
        `Esta nota, ${r.place(drawn)}, é ${plain}, que não está na armadura: continua natural, ${r.named(real)}.`,
        `This note, ${r.place(drawn)}, is ${plain}, which is not in the signature: it stays natural, ${r.named(real)}.`,
      );
    }
    const written = signaturePlaces(key)[KEY_SIGNATURES[key].letters.indexOf(letter)];
    const elsewhere = written === drawn ? '' : text(
      ` O ${signWord(key)} está escrito ${r.place(written)}, mas vale para todas as oitavas.`,
      ` The ${signWord(key)} is written ${r.place(written)}, but it applies in every octave.`,
    );
    return text(
      `Esta nota, ${r.place(drawn)}, é ${plain}: com a armadura, ${r.named(real)}.${elsewhere}`,
      `This note, ${r.place(drawn)}, is ${plain}: with the signature, ${r.named(real)}.${elsewhere}`,
    );
  };
  const played = (real: string) => {
    const places = firstPositionOf(real).map(p => (p.fret === 0 ? c.where(p) : `${c.where(p)} (${text('dedo', 'finger')} ${p.fret})`));
    return text(`Na primeira posição: ${r.or(places)}.`, `In first position: ${r.or(places)}.`);
  };
  const board: BoardView = { stringLabels: 'name', showFretNumbers: true, zone: FIRST_POSITION };
  /** The note in first position, and the same letter in its other octaves there, each as the signature has it. */
  const octaves = (key: KeyId, drawn: string): BoardView => {
    const others = [-2, -1, 1, 2].map(o => diatonicShift(drawn, 7 * o)).map(place => inSignature(key, place)).filter(real => firstPositionOf(real).length);
    return {
      ...board,
      markers: [
        ...others.flatMap(real => firstPositionOf(real).map(p => r.marker(p, real, 'plain'))),
        ...firstPositionOf(inSignature(key, drawn)).map(p => r.marker(p, inSignature(key, drawn))),
      ],
    };
  };
  const shared = (key: KeyId, drawn: string) => {
    const real = inSignature(key, drawn);
    return {
      explanation: `${says(key)} ${because(key, drawn, real)} ${played(real)}`,
      reveal: octaves(key, drawn),
      sound: { notes: [vexKeyToMidi(real) - GUITAR_WRITTEN_OFFSET] },
    };
  };

  let turn = 0;
  const real = REAL_NOTES.flatMap(([key, drawnNotes]) => drawnNotes.map((drawn): Question => {
    const { letter } = splitKey(drawn);
    const { sign, letters } = KEY_SIGNATURES[key];
    const answer = parseVexKey(inSignature(key, drawn));
    const changed = letters.includes(letter);
    const choices = letterAndNeighbor(letter, sign as '#' | 'b', turn++, letters).map((note): Choice => {
      const why = note.letter !== letter
        ? text(`Essa nota fica na linha ou no espaço ao lado: aqui está escrito ${c.name(letter)}.`, `That note sits on the next line or space: this one is ${c.name(letter)}.`)
        : note.accidental === answer.accidental ? undefined
          : changed ? text(`Isso é ${c.name(letter)} sem a armadura.`, `That is ${c.name(letter)} without the signature.`)
            : text(`A armadura muda só ${k.signedNotes(key)}.`, `The signature changes only ${k.signedNotes(key)}.`);
      return { value: noteKey(note), label: c.spelled(note), ...(why ? { why } : {}) };
    });
    return {
      id: `real-${key}-${drawn}`,
      prompt: text('Com esta armadura, que nota é esta?', 'With this key signature, which note is this?'),
      answer: { kind: 'choice', visual: { kind: 'staff', vexKey: drawn, signature: key }, choices: shuffle(choices), correct: noteKey(answer) },
      ...shared(key, drawn),
    };
  }));

  const tap = TAP_NOTES.flatMap(([key, drawnNotes]) => drawnNotes.map((drawn): Question => ({
    id: `tap-${key}-${drawn}`,
    prompt: text('Veja a armadura e toque esta nota na primeira posição (casas 0 a 4).', 'Read the key signature and tap this note in first position (frets 0–4).'),
    answer: { kind: 'board', visual: { kind: 'staff', vexKey: drawn, signature: key }, board, accepts: firstPositionOf(inSignature(key, drawn)) },
    ...shared(key, drawn),
    notation: { ...notated(firstPositionOf(inSignature(key, drawn))[0], inSignature(key, drawn)), signature: key },
  })));

  const signCount = (key: KeyId) => {
    const n = KEY_SIGNATURES[key].letters.length;
    return `${n} ${signWord(key, n > 1)}`;
  };
  // How the major key is found from its last sign, then its relative minor.
  const naming = (key: KeyId) => {
    const { sign, letters, major } = KEY_SIGNATURES[key];
    const last = c.spelled({ letter: letters[letters.length - 1], accidental: sign });
    const tonic = c.spelled(major);
    if (sign === '#') {
      return text(`O último sustenido, ${last}, fica meio tom abaixo da tônica do tom maior: ${k.keyName(key)}.`,
        `The last sharp, ${last}, is a half step below the major key’s tonic: ${k.keyName(key)}.`);
    }
    return letters.length === 1
      ? text(`Um só bemol, ${last}, é ${k.keyName(key)}: é a armadura para decorar.`, `One flat, ${last}, is ${k.keyName(key)}: the one to memorize.`)
      : text(`Com dois bemóis ou mais, o penúltimo, ${tonic}, é a tônica do tom maior: ${k.keyName(key)}.`, `With two or more flats, the second-to-last, ${tonic}, is the major key’s tonic: ${k.keyName(key)}.`);
  };
  const named = KEY_CHOICES.map(({ right, wrong }): Question => {
    const [key, mode] = right;
    const choices = [right, ...wrong].map(([other, as]): Choice => ({
      value: `${other}-${as}`, label: capital(k.keyName(other, as)),
      ...(other === key ? {} : {
        why: text(`${capital(k.keyName(other, as))} tem ${signCount(other)}: ${k.signedNotes(other)}.`, `${capital(k.keyName(other, as))} has ${signCount(other)}: ${k.signedNotes(other)}.`),
      }),
    }));
    // The signature's notes in first position, and the scale from the key's tonic.
    const altered = KEY_SIGNATURES[key].letters.flatMap(letter => [3, 4, 5].map(o => inSignature(key, `${letter.toLowerCase()}/${o}`)))
      .flatMap(note => firstPositionOf(note).map(p => r.marker(p, note)));
    return {
      id: `key-${key}-${mode}`,
      prompt: text('Qual destes tons tem esta armadura?', 'Which of these keys has this signature?'),
      answer: { kind: 'choice', visual: { kind: 'signature', signature: key }, choices: shuffle(choices), correct: `${key}-${mode}` },
      explanation: `${text(`A armadura tem ${signCount(key)}: ${k.signedNotes(key)}.`, `The signature has ${signCount(key)}: ${k.signedNotes(key)}.`)} ${naming(key)} ${text(
        `A relativa menor, com a mesma armadura, começa uma terça menor abaixo (três casas): ${k.keyName(key, 'minor')}.`,
        `The relative minor, with the same signature, starts a minor third (three frets) below: ${k.keyName(key, 'minor')}.`,
      )}`,
      reveal: { ...board, markers: altered },
      sound: { notes: scaleMidi(key, mode), spacing: 0.35 },
      timeScale: 1.3,
    };
  });

  const lines = SCAN_LINES.map(item => keyedLine(item.key, item.rhythm, item.pitches));
  const changedIn = (key: KeyId, pitches: readonly string[]) => pitches.map((p, i) => ({ p, i })).filter(({ p }) => KEY_SIGNATURES[key].letters.includes(splitKey(p).letter));
  const answers = SCAN_LINES.map(item => changedIn(item.key, item.pitches).length);
  // Misreadings: only where the sign itself is written, only the first sign's letter, one per sign of the signature.
  const windows = assignNumberWindows(answers, SCAN_LINES.map(({ key, pitches }) => {
    const written = signaturePlaces(key).map(staffStep);
    return [
      pitches.filter(p => written.includes(staffStep(p))).length,
      pitches.filter(p => splitKey(p).letter === KEY_SIGNATURES[key].letters[0]).length,
      KEY_SIGNATURES[key].letters.length,
    ];
  }), 0);
  const scan = SCAN_LINES.map((item, n): Question => {
    const line = lines[n];
    const changed = changedIn(item.key, realPitches(line));
    const which = changed.map(({ p, i }) => `${r.named(p)} (${text('nota', 'note')} ${i + 1})`);
    const letters = r.list(KEY_SIGNATURES[item.key].letters.map(l => c.name(l)));
    return {
      id: `scan-${item.key}-${phraseId(item.pitches)}`,
      prompt: text('Quantas notas desta linha a armadura altera? Conte também as repetidas.', 'How many notes in this line does the key signature change? Count repeated ones too.'),
      answer: {
        kind: 'choice', visual: keyedDrawing(line, c.language),
        choices: [0, 1, 2, 3].map(i => String(windows[n] + i)).map(value => ({ value, label: value })), correct: String(answers[n]),
      },
      explanation: `${says(item.key)} ${changed.length
        ? text(`Ela altera todo ${letters}, em qualquer oitava. Nesta linha: ${r.list(which)}.`, `It changes every ${letters}, in any octave. In this line: ${r.list(which)}.`)
        : text(`Ela altera todo ${letters}, e esta linha não tem nenhum: a resposta é 0.`, `It changes every ${letters}, and this line has none: the answer is 0.`)}`,
      feedbackVisual: k.namedDrawing(line),
      sound: keyedSound(line),
      timeScale: 2,
    };
  });

  return [real, tap, named, scan];
}

/** One octave of a key's scale from its tonic, low on the guitar, as sounding pitches. */
export function scaleMidi(key: KeyId, mode: 'major' | 'minor'): number[] {
  const scale = keyScale(key, mode);
  const at = (n: SpelledNote, octave: number) => vexKeyToMidi(`${n.letter.toLowerCase()}${n.accidental}/${octave}`) - GUITAR_WRITTEN_OFFSET;
  // From the tonic nearest above G3, written.
  const start = [3, 4].map(o => at(scale[0], o)).find(m => m >= at({ letter: 'G', accidental: '' }, 3))!;
  const steps = scale.map(n => (at(n, 4) - at(scale[0], 4) + 12) % 12);
  return [...steps, 12].map(s => start + s);
}

/** What a question is about, so a deck asks each note under a signature, each signature's name and each line once. */
export function keySignatureSubject(id: string): string {
  const [kind, key, ...rest] = id.split('-');
  if (kind === 'key') return `key:${key}`;
  return kind === 'scan' ? `scan:${key}:${rest.join('-')}` : `note:${key}:${rest.join('-')}`;
}
