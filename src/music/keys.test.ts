import { describe, expect, it } from 'vitest';
import { drawnIn, drawnSigns, inSignature, KEY_SIGNATURES, keyScale, pitchReasons, SIGNED_KEYS, signaturePlaces, type KeyId } from './keys';
import { scaleNotes } from './scales';
import { describeKeyedLine, describeSignature, describeSignatureStaff, describeStaffNote } from './staff-place';
import { buildLine, type NoteEvent, type RhythmLine } from './timing';

const line = (key: KeyId, rhythm: string, pitches: string[], marks: Record<number, 'courtesy' | 'unsigned'> = {}): RhythmLine => {
  const built = buildLine('4/4', rhythm, pitches, undefined, { key });
  built.measures.flat().forEach((event, i) => { if (marks[i]) (event as NoteEvent)[marks[i]] = true; });
  return built;
};
const drawn = (l: RhythmLine) => drawnSigns(l).map(s => (s.courtesy ? `(${s.sign})` : s.sign || '-')).join(' ');

/**
 * What a reader plays from the drawing alone, written without the app's own
 * rules: the signature by the circle of fifths, then each sign on its line or
 * space until the barline, and a tie that keeps its note.
 */
function readBack(l: RhythmLine): string[] {
  const count = { C: 0, G: 1, D: 2, A: 3, E: 4, F: -1, Bb: -2 }[l.key!];
  const base: Record<string, string> = {};
  'fcgd'.slice(0, Math.max(0, count)).split('').forEach(x => { base[x] = '#'; });
  'be'.slice(0, Math.max(0, -count)).split('').forEach(x => { base[x] = 'b'; });
  const signs = drawnSigns(l);
  const read: string[] = [];
  let i = 0;
  for (const measure of l.measures) {
    const seen: Record<string, string> = {};
    for (const event of measure) {
      if (event.rest) { read.push(''); i++; continue; }
      const [letter, octave] = [event.pitch![0], event.pitch!.split('/')[1]];
      const previous = l.measures.flat()[i - 1] as NoteEvent | undefined;
      if (previous && !previous.rest && previous.tie) { read.push(read[i - 1]); i++; continue; }
      const { sign } = signs[i];
      if (sign) seen[letter + octave] = sign === 'n' ? '' : sign;
      read.push(`${letter}${seen[letter + octave] ?? base[letter] ?? ''}/${octave}`);
      i++;
    }
  }
  return read;
}

describe('key signatures', () => {
  it('has the notes of both its keys: the major scale and the relative minor', () => {
    for (const key of Object.values(KEY_SIGNATURES)) {
      const name = (n: { letter: string; accidental: string }) => n.letter + n.accidental;
      expect(keyScale(key.id).map(name)).toEqual(scaleNotes(key.major, 'major').map(name));
      expect(keyScale(key.id, 'minor').map(name)).toEqual(scaleNotes(key.minor, 'minor').map(name));
    }
    expect(SIGNED_KEYS.map(k => KEY_SIGNATURES[k].letters.join(''))).toEqual(['F', 'FC', 'FCG', 'FCGD', 'B', 'BE']);
  });

  it('draws a note without the sign its signature gives, and with a natural where it takes one back', () => {
    expect(inSignature('G', 'f/3')).toBe('f#/3');
    expect(inSignature('G', 'g/4')).toBe('g/4');
    expect(inSignature('Bb', 'e/5')).toBe('eb/5');
    expect(drawnIn('G', 'f#/4')).toBe('f/4');
    expect(drawnIn('G', 'f/4')).toBe('fn/4');
    expect(drawnIn('G', 'c#/4')).toBe('c#/4');
    expect(drawnIn('F', 'bb/4')).toBe('b/4');
    expect(drawnIn('F', 'b/4')).toBe('bn/4');
  });

  it('describes a signature by its look, never by its letters or its key', () => {
    expect(signaturePlaces('E')).toEqual(['f/5', 'c/5', 'g/5', 'd/5']);
    expect(describeSignature('D', 'en')).toBe('a key signature of two sharps');
    expect(describeSignature('F', 'pt')).toBe('armadura de clave com um bemol');
    expect(describeSignature('C', 'en')).toBe('no key signature');
    expect(describeSignatureStaff('A', 'en')).toBe('Treble staff, a key signature of three sharps: on the 5th line, in the 3rd space, in the space just above the staff.');
    expect(describeSignatureStaff('Bb', 'pt')).toBe('Pauta na clave de sol, armadura de clave com dois bemóis: na 3ª linha, no 4º espaço.');
    expect(describeStaffNote('f/4', 'en', { signature: 'D' })).toBe('Treble staff, a key signature of two sharps: one note in the 1st space from the bottom.');
    expect(describeStaffNote('fn/4', 'pt', { signature: 'G' })).toBe('Pauta na clave de sol, armadura de clave com um sustenido: uma nota no 1º espaço, contando de baixo, com bequadro.');
  });
});

describe('signs drawn in a line with a key', () => {
  it('writes a sign once per measure on its own line or space, and cancels it with a natural', () => {
    expect(drawn(line('C', 'q q q q | q q h', ['f#/4', 'g/4', 'f#/4', 'f/4', 'f/4', 'f#/4', 'f#/4']))).toBe('# - - n - # -');
    // Another octave is another line: it needs its own sign.
    expect(drawn(line('C', 'q q q q', ['f#/4', 'f#/5', 'f/5', 'f#/4']))).toBe('# # n -');
    expect(drawn(line('G', 'q q q q | w', ['f#/4', 'f/4', 'f/4', 'f#/5', 'f#/4']))).toBe('- n - - -');
    expect(drawn(line('Bb', 'q q q q', ['eb/4', 'e/4', 'eb/4', 'ab/4']))).toBe('- n b b');
  });

  it('carries a sign over the barline by a tie, for the tied note only', () => {
    const l = line('C', 'h q q~ | q q h', ['e/4', 'g/4', 'f#/4', 'f#/4', 'f#/4']);
    expect(drawn(l)).toBe('- - # - # -');
    expect(pitchReasons(l).map(r => r!.by)).toEqual(['plain', 'plain', 'own', 'tie', 'own', 'earlier']);
    expect(pitchReasons(l)[3]).toEqual({ by: 'tie', from: 2 });
    // The tied note may have no sign of its own: the one still in force there, two notes before, is what the tie carries.
    const inForce = line('C', 'q q h~ | h h', ['f#/4', 'g/4', 'f#/4', 'e/4']);
    expect(drawn(inForce)).toBe('# - - - -');
    expect(pitchReasons(inForce)[3]).toEqual({ by: 'tie', from: 0 });
  });

  it('draws a reminder in parentheses, and leaves out a sign that is asked for', () => {
    const reminded = line('C', 'h h | h h', ['f#/4', 'g/4', 'f/4', 'a/4'], { 2: 'courtesy' });
    expect(drawn(reminded)).toBe('# - (n) -');
    expect(pitchReasons(reminded)[2]).toEqual({ by: 'plain', courtesy: true, barline: 0 });
    expect(drawn(line('G', 'h h', ['f#/4', 'f/4'], { 1: 'unsigned' }))).toBe('- -');
  });

  it('says what decides each note and which signs do not reach it', () => {
    const reasons = (l: RhythmLine) => pitchReasons(l).map(r => JSON.stringify(r));
    expect(reasons(line('C', 'q q q q | w', ['c#/4', 'c/5', 'c#/4', 'g/4', 'c/4']))).toEqual([
      '{"by":"own"}', '{"by":"plain","octave":0}', '{"by":"earlier","from":0}', '{"by":"plain"}', '{"by":"plain","barline":0}',
    ]);
    // The signature comes back after the barline.
    expect(reasons(line('D', 'h h | w', ['f/4', 'c#/5', 'f#/4']))).toEqual(['{"by":"own"}', '{"by":"signature"}', '{"by":"signature","barline":0}']);
    // The nearest sign on the line is what counts: one taken back in its own measure is no trap in the next.
    expect(reasons(line('C', 'h h | w', ['g#/4', 'g/4', 'g/4']))[2]).toBe('{"by":"plain"}');
    expect(reasons(line('C', 'q q q q', ['g#/4', 'g/4', 'a/4', 'g/4']))[3]).toBe('{"by":"earlier","from":1}');
  });

  it('reads back as the notes it was written from, for every line of random notes', () => {
    const random = (seed => () => (seed = (seed * 16807) % 2147483647) / 2147483647)(7);
    const pick = <T,>(items: readonly T[]) => items[Math.floor(random() * items.length)];
    for (let n = 0; n < 400; n++) {
      const key = pick(Object.keys(KEY_SIGNATURES) as KeyId[]);
      const pitches = Array.from({ length: 8 }, () => `${pick(['f', 'g', 'c', 'b', 'e'])}${pick(['', '#', 'b'])}/${pick([4, 5])}`);
      const rhythm = pick(['q q q q | q q q q', 'q q q q~ | q 8 8 q q', 'q q~ q q | 8 8 q q q']);
      const attacks = { 'q q q q | q q q q': 8, 'q q q q~ | q 8 8 q q': 8, 'q q~ q q | 8 8 q q q': 8 }[rhythm]!;
      const l = line(key, rhythm, pitches.slice(0, attacks));
      expect(readBack(l), `${key} ${rhythm} ${pitches}`).toEqual(l.measures.flat().map(e => (e as NoteEvent).pitch));
    }
  });

  it('always gives a sign as the reason where it names one, in lines of random notes with ties', () => {
    const random = (seed => () => (seed = (seed * 16807) % 2147483647) / 2147483647)(11);
    const pick = <T,>(items: readonly T[]) => items[Math.floor(random() * items.length)];
    for (let n = 0; n < 400; n++) {
      const key = pick(Object.keys(KEY_SIGNATURES) as KeyId[]);
      const [rhythm, attacks] = pick([['q q q q~ | q q q q', 7], ['q q h~ | h~ h | q q h', 6], ['q 8 8 h~ | q q h', 6]] as const);
      const l = line(key, rhythm, Array.from({ length: attacks }, () => `${pick(['f', 'g', 'b'])}${pick(['', '#', 'b'])}/4`));
      const signs = drawnSigns(l);
      for (const why of pitchReasons(l)) {
        for (const at of [why!.from, why!.octave, why!.barline]) if (at !== undefined) expect(signs[at].sign, JSON.stringify(l)).not.toBe('');
      }
    }
  });

  it('describes the line for screen readers by places and signs, without naming a note', () => {
    const l = line('G', 'q q h~ | h h', ['f/4', 'g/4', 'f/4', 'f#/4'], { 4: 'courtesy' });
    expect(describeKeyedLine(l, 'en', { highlight: 2 })).toBe(
      'Staff alone, in 4/4, a key signature of one sharp, lines and spaces counted from the bottom. Measure 1: 1) in the 1st space, with a natural sign; 2) on the 2nd line; 3) in the 1st space, tied to the next note, ringed. Measure 2: 4) in the 1st space; 5) in the 1st space, with a sharp in parentheses.');
    expect(describeKeyedLine(l, 'en', { tab: true })).toMatch(/^Staff with tab below, in 4\/4, /);
    expect(describeKeyedLine(l, 'pt', { tab: true })).toMatch(/^Pauta com tablatura embaixo, em 4\/4, /);
    expect(describeKeyedLine(line('C', 'h h', ['c#/4', 'c/4']), 'pt')).toBe(
      'Pauta sem tablatura, em 4/4, sem armadura de clave, linhas e espaços contados de baixo: 1) na 1ª linha suplementar inferior, com sustenido; 2) na 1ª linha suplementar inferior, com bequadro.');
  });
});
