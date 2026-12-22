import type { Language } from '../../types';
import { drawnIn, KEY_SIGNATURES, type KeyId } from '../../music/keys';
import { describeKeyedLine } from '../../music/staff-place';
import { buildLine, isRest, lineSound, writtenKey, type NoteEvent, type RhythmLine } from '../../music/timing';
import type { FretPosition } from '../../music/guitar';
import type { LetterNote } from '../../music/notes';
import type { Copy, QuestionSound, QuestionVisual } from '../fretboard/model';
import { firstPositionOf, parseVexKey, type ReadingCopy } from './common';

// Shared by Module 5's phase 3 topics (docs/ROADMAP.md, topics 7, 8 and 10):
// 4/4 lines with a key, whose notes are given by their real pitch and drawn
// with the signs the key asks for (src/music/keys.ts), and the wording about keys.

/** Notes whose sign is a reminder (`courtesy`) or left out of the drawing (`unsigned`), by their place in the line. */
export interface SignMarks {
  courtesy?: readonly number[];
  unsigned?: number;
}

/** A 4/4 line in a key: a rhythm (see parseRhythm), the real pitch of each attack, and where each is played (first position unless given). */
export function keyedLine(key: KeyId, rhythm: string, pitches: readonly string[], marks: SignMarks = {},
  place: (pitch: string) => FretPosition = pitch => firstPositionOf(pitch)[0]): RhythmLine {
  const line = buildLine('4/4', rhythm, pitches, pitch => ({ position: place(pitch), pitch }), { key });
  let at = 0;
  return {
    ...line,
    measures: line.measures.map(measure => measure.map(event => {
      const i = at++;
      if (isRest(event)) return event;
      return { ...event, ...(marks.courtesy?.includes(i) ? { courtesy: true } : {}), ...(marks.unsigned === i ? { unsigned: true } : {}) };
    })),
  };
}

/** The real pitch of each event of a line, by its place; '' for a rest. */
export const realPitches = (line: RhythmLine) => line.measures.flat().map(e => (isRest(e) ? '' : writtenKey(e as NoteEvent)));

/** A line's notes in rhythm, for Listen: no clicks, since these questions are about pitch. */
export const keyedSound = (line: RhythmLine): QuestionSound => ({ rhythm: lineSound(line, { tempo: 80 }) });

/** The line on the staff alone, keeping room for the names the feedback writes under it. */
export const keyedDrawing = (line: RhythmLine, language: Language, highlight?: number): QuestionVisual => ({
  kind: 'rhythm', line, tab: false, countRoom: true, highlight, label: describeKeyedLine(line, language, { highlight }),
});

/** Module 5's wording about keys and signs. */
export function keyCopy(c: Copy, r: ReadingCopy) {
  const { text } = c;
  const mode = { major: text('maior', 'major'), minor: text('menor', 'minor') };
  /** "D major" or "Ré maior"; "B minor" or "Si menor". */
  const keyName = (key: KeyId, as: 'major' | 'minor' = 'major') => `${c.spelled(KEY_SIGNATURES[key][as])} ${mode[as]}`;
  /** The letters a signature changes as the notes they become: "F♯ and C♯". */
  const signedNotes = (key: KeyId) => {
    const { letters, sign } = KEY_SIGNATURES[key];
    return r.list(letters.map((letter: LetterNote) => c.spelled({ letter, accidental: sign })));
  };
  /** A note's name without its octave, from its real pitch: "F♯". */
  const noteName = (real: string) => c.spelled(parseVexKey(real));
  /** The same, short, for a name written under its note. */
  const shortName = (real: string) => c.shortSpelled(parseVexKey(real));
  /** The line drawn again with every note's name under it, the ringed one lit. */
  const namedDrawing = (line: RhythmLine, highlight?: number): QuestionVisual => {
    const names = realPitches(line).map(p => (p ? shortName(p) : ''));
    return {
      kind: 'rhythm', line, tab: false, names, highlight,
      label: `${describeKeyedLine(line, c.language, { highlight })} ${text('Nomes escritos embaixo', 'Names written below')}: ${names.filter(Boolean).join(', ')}.`,
    };
  };
  return { keyName, signedNotes, noteName, shortName, namedDrawing };
}

export type KeyCopy = ReturnType<typeof keyCopy>;

/** A real note as a staff drawing on its own under a signature: with a sign only where the signature does not give it. */
export const drawnAlone = (key: KeyId, real: string): QuestionVisual => ({ kind: 'staff', vexKey: drawnIn(key, real), signature: key });
