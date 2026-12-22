import { describe, expect, it } from 'vitest';
import { OPEN_STRING_MIDI, vexKeyToMidi, type FretPosition } from '../../music/guitar';
import { keyedLetters, SIGNATURES, sortPlaces } from './keys.fixtures';
import type { FretboardQuestion } from '../fretboard/model';
import { keySignatureSubject, REAL_NOTES, SCAN_LINES, scaleMidi, TAP_NOTES } from './key-signatures';
import { createQuestionDeck, createQuestionPool } from './questions';

// Every answer is recomputed here from the test's own table of signatures,
// written out by hand, not from src/music/keys.ts.
const pool = createQuestionPool('armaduras', 'en', 'letter');
const byKind = (kind: string, from = pool) => from.filter(q => q.id.startsWith(`${kind}-`));
const partsOf = (q: FretboardQuestion) => {
  const [, key, ...rest] = q.id.split('-');
  return { key: key as keyof typeof SIGNATURES, rest: rest.join('-') };
};
const choiceOf = (q: FretboardQuestion) => {
  if (q.answer.kind !== 'choice') throw new Error(`${q.id} is not a choice question`);
  return q.answer;
};
/** The real key of a bare line or space under a signature: 'f/4' in G is 'f#/4'. */
const real = (key: keyof typeof SIGNATURES, place: string) => place.replace('/', `${keyedLetters(key)[place[0].toUpperCase()] ?? ''}/`);
const firstPosition = (vexKey: string): FretPosition[] => OPEN_STRING_MIDI
  .map((open, string) => ({ string, fret: vexKeyToMidi(vexKey) - 12 - open })).filter(p => p.fret >= 0 && p.fret <= 4);
const share = <T,>(items: readonly T[], fits: (item: T) => boolean) => items.filter(fits).length / items.length;

describe('key signatures: naming a note under one', () => {
  it('draws the note bare and names it as the signature has it', () => {
    const items = byKind('real');
    expect(items).toHaveLength(30);
    for (const q of items) {
      const { key, rest: place } = partsOf(q);
      const { visual, correct, choices } = choiceOf(q);
      expect(visual, q.id).toEqual({ kind: 'staff', vexKey: place, signature: key });
      const name = real(key, place).split('/')[0];
      expect(correct, q.id).toBe(name[0].toUpperCase() + name.slice(1));
      expect(q.explanation, q.id).toContain(`${correct.replace('#', '♯').replace(/b$/, '♭')}${place.slice(-1)}`);
      // The letter and one beside it, each natural and with the signature's sign: four different sounds.
      const letters = [...new Set(choices.map(c => c.value[0]))];
      expect(letters).toHaveLength(2);
      const apart = Math.abs('CDEFGAB'.indexOf(letters[0]) - 'CDEFGAB'.indexOf(letters[1]));
      expect([1, 6]).toContain(apart);
      const sign = SIGNATURES[key].sign;
      expect(choices.map(c => c.value).sort()).toEqual(letters.flatMap(l => [l, l + sign]).sort());
      expect(new Set(choices.map(c => vexKeyToMidi(`${c.value.toLowerCase()}/4`) % 12)).size, q.id).toBe(4);
      for (const c of choices) {
        expect(['E#', 'B#', 'Fb', 'Cb']).not.toContain(c.value);
        expect(!!c.why, `${q.id} ${c.value}`).toBe(c.value !== correct);
      }
    }
  });

  it('does not give the note away by which choices are in the signature', () => {
    const items = byKind('real').map(q => {
      const { letters, sign } = SIGNATURES[partsOf(q).key];
      const { choices, correct } = choiceOf(q);
      return { correct, inSignature: choices.map(c => c.value).filter(v => letters.some(l => `${l}${sign}` === v)) };
    });
    // Picking a name that is in the signature, whichever note is drawn: the chance of being right, over the bank.
    const right = items.reduce((sum, { correct, inSignature }) => sum + (inSignature.includes(correct) ? 1 / inSignature.length : 0), 0);
    expect(right / items.length).toBeLessThanOrEqual(0.45);
  });

  it('asks at least as often about a note the signature changes, mostly in an octave where no sign is drawn', () => {
    const notes = [...REAL_NOTES, ...TAP_NOTES].flatMap(([key, places]) => places.map(place => ({ key: key as keyof typeof SIGNATURES, place })));
    const changed = notes.filter(({ key, place }) => real(key, place) !== place);
    for (const bank of [REAL_NOTES, TAP_NOTES]) {
      const all = bank.flatMap(([key, places]) => places.map(p => real(key as keyof typeof SIGNATURES, p) !== p));
      expect(share(all, Boolean)).toBeGreaterThanOrEqual(0.5);
      expect(share(all, Boolean)).toBeLessThanOrEqual(0.7);
    }
    expect(share(changed, ({ key, place }) => !SIGNATURES[key].drawn.includes(place))).toBeGreaterThan(0.55);
    // First position only: E3 to G♯5.
    for (const { key, place } of notes) expect(firstPosition(real(key, place)).length, `${key} ${place}`).toBeGreaterThan(0);
  });

  it('accepts exactly the first-position places of the note as the signature has it', () => {
    const items = byKind('tap');
    expect(items).toHaveLength(31);
    for (const q of items) {
      const { key, rest: place } = partsOf(q);
      if (q.answer.kind !== 'board') throw new Error('expected a board');
      expect(q.answer.visual).toEqual({ kind: 'staff', vexKey: place, signature: key });
      expect(q.answer.board.zone).toEqual([0, 4]);
      expect(sortPlaces(q.answer.accepts), q.id).toEqual(sortPlaces(firstPosition(real(key, place))));
      // The neck afterwards lights that note, and shows its letter in the other octaves.
      const markers = q.reveal!.markers!;
      expect(sortPlaces(markers.filter(m => m.tone !== 'plain'))).toEqual(sortPlaces(q.answer.accepts));
      for (const m of markers) expect(Math.abs(OPEN_STRING_MIDI[m.string] + m.fret - vexKeyToMidi(real(key, place))) % 12, q.id).toBe(0);
    }
  });
});

describe('key signatures: naming the key', () => {
  it('offers two major and two minor keys, one of them with the signature drawn', () => {
    const items = byKind('key');
    expect(items).toHaveLength(12);
    for (const q of items) {
      const { key, rest: mode } = partsOf(q);
      const { visual, choices, correct } = choiceOf(q);
      expect(visual).toEqual({ kind: 'signature', signature: key });
      expect(correct).toBe(`${key}-${mode}`);
      const names = choices.map(c => c.label.replace('♯', '#').replace('♭', 'b'));
      const withIt = names.filter(name => name === `${SIGNATURES[key].major} major` || name === `${SIGNATURES[key].minor} minor`);
      expect(withIt, q.id).toHaveLength(1);
      expect(withIt[0]).toBe(choices.find(c => c.value === correct)!.label.replace('♯', '#').replace('♭', 'b'));
      expect(withIt[0].endsWith(mode)).toBe(true);
      expect(names.filter(name => name.endsWith('major')), q.id).toHaveLength(2);
      // Four signatures: two keys that share one could both be crossed out.
      expect(new Set(choices.map(c => c.value.split('-')[0])).size, q.id).toBe(4);
      // Each wrong key says its own signature.
      for (const c of choices.filter(c => c.value !== correct)) {
        const [other] = c.value.split('-') as [keyof typeof SIGNATURES];
        const { letters, sign } = SIGNATURES[other];
        for (const l of letters) expect(c.why, q.id).toContain(`${l}${sign === 'b' ? '♭' : '♯'}`);
        expect(c.why).toContain(`${letters.length} `);
      }
      expect(q.explanation).toContain(`${SIGNATURES[key].major.replace('b', '♭')} major`);
      expect(q.explanation).toContain(`${SIGNATURES[key].minor.replace('#', '♯')} minor`);
    }
  });

  it('does not favor a note that is the tonic of two choices', () => {
    const chance = byKind('key').map(q => {
      const { choices, correct } = choiceOf(q);
      const tonic = (label: string) => label.split(' ')[0];
      const doubled = choices.filter(c => choices.filter(o => tonic(o.label) === tonic(c.label)).length > 1);
      const from = doubled.length ? doubled : choices;
      return from.some(c => c.value === correct) ? 1 / from.length : 0;
    });
    expect(chance.reduce((a, b) => a + b, 0) / chance.length).toBeLessThanOrEqual(0.3);
  });

  it('plays the key’s scale from its tonic', () => {
    for (const key of Object.keys(SIGNATURES) as (keyof typeof SIGNATURES)[]) {
      for (const mode of ['major', 'minor'] as const) {
        const scale = scaleMidi(key, mode);
        const steps = mode === 'major' ? [0, 2, 4, 5, 7, 9, 11, 12] : [0, 2, 3, 5, 7, 8, 10, 12];
        expect(scale.map(m => m - scale[0]), `${key} ${mode}`).toEqual(steps);
        expect(scale[0] % 12).toBe(vexKeyToMidi(`${SIGNATURES[key][mode].toLowerCase()}/4`) % 12);
        expect(scale[0]).toBeGreaterThanOrEqual(OPEN_STRING_MIDI[5]);
        expect(scale[7]).toBeLessThanOrEqual(OPEN_STRING_MIDI[0] + 12);
      }
    }
  });
});

describe('key signatures: counting the notes a signature changes', () => {
  const lines = byKind('scan').map(q => {
    const { key, rest } = partsOf(q);
    const pitches = rest.split('.');
    return { q, key, pitches, places: pitches.map(p => `${p[0]}/${p.slice(-1)}`), answer: Number(choiceOf(q).correct) };
  });

  it('counts every changed note, in any octave, on lines whose notes all belong to the key', () => {
    expect(lines).toHaveLength(SCAN_LINES.length);
    for (const { q, key, pitches, places, answer } of lines) {
      pitches.forEach((p, i) => expect(p.replace(/(\d)$/, '/$1'), q.id).toBe(real(key, places[i])));
      expect(answer, q.id).toBe(pitches.filter(p => p.length > 2).length);
      // As the lesson says of real tunes, the last note is the tonic of one of the signature's two keys.
      const last = pitches[pitches.length - 1].slice(0, -1);
      expect([SIGNATURES[key].major, SIGNATURES[key].minor].map(n => n.toLowerCase()), q.id).toContain(last);
      for (const p of pitches) expect(firstPosition(p.replace(/(\d)$/, '/$1')).length, q.id).toBeGreaterThan(0);
      const values = choiceOf(q).choices.map(c => Number(c.value));
      expect(values).toEqual([0, 1, 2, 3].map(i => values[0] + i));
      expect(values[0]).toBeGreaterThanOrEqual(0);
      expect(values[3], q.id).toBeLessThanOrEqual(pitches.length);
      // The feedback names every note; the question's description names none.
      const label = q.feedbackVisual?.kind === 'rhythm' ? q.feedbackVisual.names : undefined;
      expect(label).toEqual(pitches.map(p => p.slice(0, -1)).map(p => (p[0].toUpperCase() + p.slice(1)).replace('#', '♯').replace(/b$/, '♭')));
    }
  });

  it('is not answered by counting the signs, the first sign’s letter, or only where the signs are drawn', () => {
    const rules: Record<string, (l: typeof lines[number]) => number> = {
      signs: l => SIGNATURES[l.key].letters.length,
      firstLetter: l => l.places.filter(p => p[0].toUpperCase() === SIGNATURES[l.key].letters[0]).length,
      whereDrawn: l => l.places.filter(p => SIGNATURES[l.key].drawn.includes(p)).length,
    };
    for (const [name, rule] of Object.entries(rules)) expect(share(lines, l => rule(l) === l.answer), name).toBeLessThanOrEqual(0.4);
    // No answer, and no place among the four numbers, is right too often.
    for (let n = 0; n <= 7; n++) expect(share(lines, l => l.answer === n), String(n)).toBeLessThanOrEqual(0.35);
    for (let i = 0; i < 4; i++) expect(share(lines, l => l.answer - Number(choiceOf(l.q).choices[0].value) === i), `place ${i}`).toBeLessThanOrEqual(0.4);
  });
});

describe('key signatures: decks and wording', () => {
  it('asks about a note under a signature, a signature’s keys and a line at most once a deck', () => {
    expect(keySignatureSubject('real-Bb-e/4')).toBe('note:Bb:e/4');
    expect(keySignatureSubject('tap-Bb-e/4')).toBe('note:Bb:e/4');
    expect(keySignatureSubject('key-G-minor')).toBe('key:G');
    for (let i = 0; i < 200; i++) {
      const subjects = createQuestionDeck('armaduras', 'en', 'letter').map(q => keySignatureSubject(q.id));
      expect(new Set(subjects).size, subjects.join(' ')).toBe(10);
    }
  });

  it('explains from the signature to the note in both languages', () => {
    const find = (from: FretboardQuestion[], id: string) => from.find(q => q.id === id)!.explanation;
    expect(find(pool, 'real-G-f/4')).toBe('The signature has F♯: G major or E minor. This note, in the 1st space, is F: with the signature, F♯4. '
      + 'The sharp is written on the 5th line, but it applies in every octave. In first position: string 4, fret 4 (finger 4).');
    expect(find(pool, 'real-A-d/4')).toContain('is D, which is not in the signature: it stays natural, D4. In first position: open string 4.');
    const pt = createQuestionPool('armaduras', 'pt', 'solfege');
    expect(find(pt, 'tap-Bb-e/5')).toBe('A armadura tem Si♭ e Mi♭: Si♭ maior ou Sol menor. Esta nota, no 4º espaço, é Mi: com a armadura, Mi♭5. '
      + 'Na primeira posição: 2ª corda, casa 4 (dedo 4).');
    expect(find(pt, 'key-Bb-minor')).toContain('o penúltimo, Si♭, é a tônica do tom maior: Si♭ maior. A relativa menor, com a mesma armadura, começa uma terça menor abaixo (três casas): Sol menor.');
    expect(find(pool, 'key-G-minor')).toContain('The last sharp, F♯, is a half step below the major key’s tonic: G major.');
    expect(find(pt, 'key-F-major')).toContain('Um só bemol, Si♭, é Fá maior');
  });
});
