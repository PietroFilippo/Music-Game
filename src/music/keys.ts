import { LETTERS, PITCH_CLASS, type Accidental, type LetterNote, type SpelledNote } from './notes';
import { isRest, placeEvents, writtenKey, type NoteEvent, type RhythmLine } from './timing';

// Key signatures and the accidentals written in a measure, for Module 5's
// topics 7 and 8 (docs/ROADMAP.md). A line of music with a `key` gives each
// note its real pitch, spelled ('f#/4'); which signs are drawn follows from
// the signature and the rules here, so the drawing always says what the note
// is. `pitchReasons` explains a note the way a reader finds it.
//
// Two kinds of VexFlow keys are used: a note's real name ('f#/4', never with a
// natural sign), and what is drawn on the staff ('f/4' where the signature
// already makes it sharp, 'fn/4' with a natural sign).

/** A signature by its major key: up to four sharps or two flats; C has none. */
export type KeyId = 'C' | 'G' | 'D' | 'A' | 'E' | 'F' | 'Bb';

export interface KeySignature {
  id: KeyId;
  /** The sign it is written with, '' for none. */
  sign: Accidental;
  /** The letters it changes, in the order they are written. */
  letters: readonly LetterNote[];
  major: SpelledNote;
  /** The relative minor: the same signature, a minor third below. */
  minor: SpelledNote;
}

/** The order signs join a signature in: sharps F, C, G, D; flats B, E. */
export const SHARP_ORDER: readonly LetterNote[] = ['F', 'C', 'G', 'D'];
export const FLAT_ORDER: readonly LetterNote[] = ['B', 'E'];

const note = (name: string): SpelledNote => ({ letter: name[0] as LetterNote, accidental: name.slice(1) as Accidental });
const signature = (id: KeyId, minor: string, sign: Accidental, count: number): KeySignature => ({
  id, sign, letters: (sign === 'b' ? FLAT_ORDER : SHARP_ORDER).slice(0, count), major: note(id), minor: note(minor),
});

export const KEY_SIGNATURES: Record<KeyId, KeySignature> = {
  C: signature('C', 'A', '', 0),
  G: signature('G', 'E', '#', 1),
  D: signature('D', 'B', '#', 2),
  A: signature('A', 'F#', '#', 3),
  E: signature('E', 'C#', '#', 4),
  F: signature('F', 'D', 'b', 1),
  Bb: signature('Bb', 'G', 'b', 2),
};

/** The signatures with sharps or flats, in teaching order. */
export const SIGNED_KEYS: readonly KeyId[] = ['G', 'D', 'A', 'E', 'F', 'Bb'];

/** Where each sign of a signature is drawn on the treble staff: the top line for F♯, the 3rd line for B♭… */
const SHARP_PLACES: Partial<Record<LetterNote, string>> = { F: 'f/5', C: 'c/5', G: 'g/5', D: 'd/5' };
const FLAT_PLACES: Partial<Record<LetterNote, string>> = { B: 'b/4', E: 'e/5' };
export function signaturePlaces(key: KeyId): string[] {
  const { sign, letters } = KEY_SIGNATURES[key];
  return letters.map(l => (sign === 'b' ? FLAT_PLACES : SHARP_PLACES)[l]!);
}

/** What the signature does to a letter: '#', 'b', or '' when it leaves it alone. */
export const signatureSign = (key: KeyId, letter: LetterNote): Accidental =>
  (KEY_SIGNATURES[key].letters.includes(letter) ? KEY_SIGNATURES[key].sign : '');

/** A key split into its line or space ('f/4') and what is written after its letter ('#', 'b', 'n' or ''). */
export function splitKey(vexKey: string): { place: string; letter: LetterNote; sign: string } {
  const [name, octave] = vexKey.split('/');
  return { place: `${name[0].toLowerCase()}/${octave}`, letter: name[0].toUpperCase() as LetterNote, sign: name.slice(1) };
}

const withSign = (place: string, sign: string) => place.replace('/', `${sign}/`);

/** The real name of a note drawn without a sign under a signature: 'f/4' in D major is 'f#/4'. */
export const inSignature = (key: KeyId, place: string): string => withSign(splitKey(place).place, signatureSign(key, splitKey(place).letter));

/** How a real note is drawn on its own under a signature: without a sign where the signature gives it, 'fn/4' where it cancels it. */
export function drawnIn(key: KeyId, real: string): string {
  const { place, letter, sign } = splitKey(real);
  return sign === signatureSign(key, letter) ? place : withSign(place, sign || 'n');
}

/** The seven notes of a signature's major or minor scale from its tonic. */
export function keyScale(key: KeyId, mode: 'major' | 'minor' = 'major'): SpelledNote[] {
  const tonic = KEY_SIGNATURES[key][mode];
  const from = LETTERS.indexOf(tonic.letter);
  return LETTERS.map((_, i) => LETTERS[(from + i) % 7]).map(letter => ({ letter, accidental: signatureSign(key, letter) }));
}

// Lines of music with a key -------------------------------------------------------

/** A sign drawn before a note, in parentheses when it is only a reminder. */
export interface DrawnSign {
  sign: '' | '#' | 'b' | 'n';
  courtesy: boolean;
}

const tiedInto = (events: RhythmLine['measures'][number], i: number) => i > 0 && !isRest(events[i - 1]) && !!(events[i - 1] as NoteEvent).tie;

/**
 * The sign each event of a line is drawn with, by its place in the line. A
 * note gets one where it differs from what is in force on its own line or
 * space: the signature, or the last sign before it in its measure. A note tied
 * over needs none, and leaves the new measure as the signature has it. A
 * `courtesy` note gets its sign as a reminder; an `unsigned` one is drawn bare
 * (the sign it needs is the question). Rests get none.
 */
export function drawnSigns(line: RhythmLine): DrawnSign[] {
  const key = line.key ?? 'C';
  const events = line.measures.flat();
  const inForce = new Map<string, string>();
  let measure = 0;
  return placeEvents(line).map((p, i) => {
    if (p.measure !== measure) {
      inForce.clear();
      measure = p.measure;
    }
    const none: DrawnSign = { sign: '', courtesy: false };
    if (isRest(p.event) || tiedInto(events, i)) return none;
    const { place, letter, sign } = splitKey(writtenKey(p.event));
    const before = inForce.get(place) ?? signatureSign(key, letter);
    const shown = (sign || 'n') as DrawnSign['sign'];
    inForce.set(place, sign);
    if (p.event.unsigned) return none;
    if (sign !== before) return { sign: shown, courtesy: false };
    return p.event.courtesy ? { sign: shown, courtesy: true } : none;
  });
}

/** Why a note is the pitch it is, as a reader works it out. */
export interface PitchReason {
  /**
   * What decides it: a sign of its own, an earlier sign in its measure
   * (`from`), a tie that brings a sign over the barline (`from`), the signature, or
   * nothing at all (a plain natural).
   */
  by: 'own' | 'earlier' | 'tie' | 'signature' | 'plain';
  from?: number;
  /** Its own sign is only a reminder: without it the note would be the same. */
  courtesy?: boolean;
  /** What does not reach it, though a hasty reader may think so: the nearest sign on the same letter in another octave, or before the barline. */
  octave?: number;
  barline?: number;
}

/**
 * How each note of a line gets its pitch, from the signs as drawn. `octave`
 * and `barline` name a sign (by its place in the line) that says something
 * else and does not apply: one written on the same letter in another octave of
 * this measure, or one on this very line or space in the measure before.
 */
export function pitchReasons(line: RhythmLine): (PitchReason | undefined)[] {
  const key = line.key ?? 'C';
  const placed = placeEvents(line);
  const events = line.measures.flat();
  const signs = drawnSigns(line);
  const written = placed.map(p => (isRest(p.event) ? undefined : splitKey(writtenKey(p.event))));
  // What a sign makes of its note, in the terms names use: a natural is ''.
  const means = (sign: string) => (sign === 'n' ? '' : sign);
  // The note a chain of ties started from.
  const start = (i: number): number => (tiedInto(events, i) ? start(i - 1) : i);
  const lastSign = (i: number, fits: (j: number) => boolean) => {
    for (let j = i - 1; j >= 0; j--) if (signs[j].sign && !signs[j].courtesy && fits(j)) return j;
    return undefined;
  };
  return placed.map((p, i) => {
    const here = written[i];
    if (!here || isRest(p.event)) return undefined;
    const samePlace = (j: number) => written[j]?.place === here.place;
    const inMeasure = lastSign(i, j => samePlace(j) && placed[j].measure === p.measure && !tiedInto(events, j));
    const signed = signatureSign(key, here.letter);
    const ignored: Pick<PitchReason, 'octave' | 'barline'> = {};
    if (!signs[i].sign || signs[i].courtesy) {
      const octave = lastSign(i, j => placed[j].measure === p.measure && written[j]?.letter === here.letter && !samePlace(j));
      if (octave !== undefined && means(signs[octave].sign) !== here.sign) ignored.octave = octave;
      const barline = lastSign(i, j => samePlace(j) && placed[j].measure === p.measure - 1);
      // The last sign there: one already taken back before the barline is no trap.
      if (barline !== undefined && means(signs[barline].sign) !== here.sign && inMeasure === undefined) ignored.barline = barline;
    }
    if (tiedInto(events, i)) {
      const first = start(i);
      // Within one measure a tie changes nothing; over the barline it is what keeps the sign: the tied note's own,
      // or one still in force there from earlier in its measure.
      if (placed[first].measure !== p.measure && here.sign !== signed) {
        const from = signs[first].sign ? first : lastSign(first, j => samePlace(j) && placed[j].measure === placed[first].measure);
        return { by: 'tie', from: from ?? first };
      }
    }
    if (signs[i].sign && !signs[i].courtesy) return { by: 'own' };
    const courtesy = signs[i].courtesy ? { courtesy: true } : {};
    if (inMeasure !== undefined) return { by: 'earlier', from: inMeasure, ...courtesy, ...ignored };
    return { by: signed ? 'signature' : 'plain', ...courtesy, ...ignored };
  });
}

/** Whether two spelled notes sound the same pitch class. */
export const soundsAs = (a: SpelledNote, b: SpelledNote) => {
  const pc = (n: SpelledNote) => (PITCH_CLASS[n.letter] + (n.accidental === '#' ? 1 : n.accidental === 'b' ? 11 : 0)) % 12;
  return pc(a) === pc(b);
};
