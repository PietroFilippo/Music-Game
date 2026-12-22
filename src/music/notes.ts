import type { Language, Notation } from '../types';

export type LetterNote = 'C' | 'D' | 'E' | 'F' | 'G' | 'A' | 'B';
export const LETTERS: LetterNote[] = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];

// Semitones above C.
export const PITCH_CLASS: Record<LetterNote, number> = {
  C: 0,
  D: 2,
  E: 4,
  F: 5,
  G: 7,
  A: 9,
  B: 11,
};

const PT_SOLFEGE: Record<LetterNote, string> = {
  C: 'Dó',
  D: 'Ré',
  E: 'Mi',
  F: 'Fá',
  G: 'Sol',
  A: 'Lá',
  B: 'Si',
};

const EN_SOLFEGE: Record<LetterNote, string> = {
  C: 'Do',
  D: 'Re',
  E: 'Mi',
  F: 'Fa',
  G: 'Sol',
  A: 'La',
  B: 'Ti',
};

const SOLFEGE_BY_LANGUAGE: Record<Language, Record<LetterNote, string>> = {
  pt: PT_SOLFEGE,
  en: EN_SOLFEGE,
};

export function noteLabel(letter: LetterNote, notation: Notation, language: Language = 'pt'): string {
  const solfege = SOLFEGE_BY_LANGUAGE[language][letter];

  switch (notation) {
    case 'letter':
      return letter;
    case 'solfege':
      return solfege;
    case 'both':
      return `${letter} / ${solfege}`;
  }
}

// Compact label for small diagram markers: solfege when requested, otherwise the letter.
export function shortNoteLabel(letter: LetterNote, notation: Notation, language: Language = 'pt'): string {
  return noteLabel(letter, notation === 'solfege' ? 'solfege' : 'letter', language);
}

/**
 * Lesson prose in the learner's note names. Portuguese text is written in
 * solfège and English text in letters; this swaps the names when the setting
 * asks for the other kind only. "Both" keeps the text as written: the diagrams
 * and choices carry the second name. Names in lowercase ("clave de sol") and
 * letters joined together ("EADGBE") are left alone.
 */
export function inNotation(prose: string, notation: Notation, language: Language): string {
  if (language === 'pt') {
    if (notation !== 'letter') return prose;
    return prose.replace(/(^|\P{L})(Dó|Ré|Mi|Fá|Sol|Lá|Si)(?!\p{L})/gu,
      (_, before: string, name: string) => before + LETTERS.find(l => PT_SOLFEGE[l] === name)!);
  }
  if (notation !== 'solfege') return prose;
  // "A" opening a sentence is the article, except in the name of a scale: "A natural minor".
  return prose.replace(/(^|[^A-Za-z])([A-G])(?![A-Za-z])/g, (found, before: string, letter: LetterNote, at: number) =>
    letter === 'A' && /(^|[.:?!“(]\s*)$/.test(prose.slice(0, at) + before) && /^ (?!natural minor)[a-z0-9]/.test(prose.slice(at + found.length))
      ? found
      : before + EN_SOLFEGE[letter]);
}

export function naturalForPitchClass(pitchClass: number): LetterNote | null {
  return LETTERS.find(l => PITCH_CLASS[l] === pitchClass) ?? null;
}

// Name any of the 12 pitch classes. Notes between naturals get both spellings, e.g. C♯ / D♭.
export function pitchClassLabel(pitchClass: number, notation: Notation, language: Language = 'pt'): string {
  const natural = naturalForPitchClass(pitchClass);
  if (natural) return noteLabel(natural, notation, language);
  const below = naturalForPitchClass(pitchClass - 1)!;
  const above = naturalForPitchClass(pitchClass + 1)!;
  const spell = (format: 'letter' | 'solfege') =>
    `${noteLabel(below, format, language)}♯ / ${noteLabel(above, format, language)}♭`;
  return notation === 'both' ? `${spell('letter')} · ${spell('solfege')}` : spell(notation);
}

export type Accidental = '' | '#' | 'b';

// A note name with one spelling, e.g. F♯ or G♭ for the same pitch class.
export interface SpelledNote {
  letter: LetterNote;
  accidental: Accidental;
}

const ACCIDENTAL_SIGN: Record<Accidental, string> = { '': '', '#': '♯', b: '♭' };
const ACCIDENTAL_SHIFT: Record<Accidental, number> = { '': 0, '#': 1, b: -1 };

export function spelledPitchClass({ letter, accidental }: SpelledNote): number {
  return (PITCH_CLASS[letter] + ACCIDENTAL_SHIFT[accidental] + 12) % 12;
}

// Natural notes keep their name; others are spelled as a sharp or a flat.
export function spell(pitchClass: number, prefer: '#' | 'b'): SpelledNote {
  const pc = ((pitchClass % 12) + 12) % 12;
  const natural = naturalForPitchClass(pc);
  if (natural) return { letter: natural, accidental: '' };
  return prefer === '#'
    ? { letter: naturalForPitchClass(pc - 1)!, accidental: '#' }
    : { letter: naturalForPitchClass(pc + 1)!, accidental: 'b' };
}

export function spelledLabel(note: SpelledNote, notation: Notation, language: Language = 'pt'): string {
  const sign = ACCIDENTAL_SIGN[note.accidental];
  const named = (format: 'letter' | 'solfege') => `${noteLabel(note.letter, format, language)}${sign}`;
  return notation === 'both' ? `${named('letter')} / ${named('solfege')}` : named(notation);
}

export function shortPitchClassLabel(pitchClass: number, notation: Notation, language: Language = 'pt'): string {
  const natural = naturalForPitchClass(pitchClass);
  if (natural) return shortNoteLabel(natural, notation, language);
  return `${shortNoteLabel(naturalForPitchClass(pitchClass - 1)!, notation, language)}♯`;
}
