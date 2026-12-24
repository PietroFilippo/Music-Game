import { spelledLabel, type Accidental, type LetterNote } from '../music/notes';
import type { Language, Notation } from '../types';

/** A text of the practice section in both languages. */
export interface Text { pt: string; en: string }

const NOTE = /\{([A-G])([#b]?)\}/g;

/**
 * A text in the learner's language and note names. Notes are marked in it, as
 * in "from {C} to {F#}", so chord names beside them ("Am", "C7") stay as they
 * are. Like the lessons, "Both" writes solfège in Portuguese and letters in English.
 */
export function prose(text: Text, language: Language, notation: Notation): string {
  const format = notation !== 'both' ? notation : language === 'pt' ? 'solfege' : 'letter';
  return text[language].replace(NOTE, (_, letter: LetterNote, accidental: Accidental) => spelledLabel({ letter, accidental }, format, language));
}

// The library names chords in one way; each language has its own symbols for these (music/chords.ts).
const SYMBOLS: [RegExp, Text][] = [
  [/maj7$/, { pt: '7M', en: 'maj7' }],
  [/maj9$/, { pt: '7M(9)', en: 'maj9' }],
  [/m7b5$/, { pt: 'm7(♭5)', en: 'm7♭5' }],
  [/m9$/, { pt: 'm7(9)', en: 'm9' }],
  [/([A-G][#b]?)9$/, { pt: '$17(9)', en: '$19' }],
  [/([A-G][#b]?)13$/, { pt: '$17(13)', en: '$113' }],
  [/dim$/, { pt: 'm(♭5)', en: '°' }],
  [/aug$/, { pt: '(♯5)', en: '+' }],
];

/** A chord's name as its language writes it: "Amaj7" is A7M in Portuguese. */
export function chordText(name: string, language: Language): string {
  const symbol = SYMBOLS.find(([pattern]) => pattern.test(name));
  return (symbol ? name.replace(symbol[0], symbol[1][language]) : name).replace(/(^|\/)([A-G])b/g, '$1$2♭').replace(/(^|\/)([A-G])#/g, '$1$2♯');
}
