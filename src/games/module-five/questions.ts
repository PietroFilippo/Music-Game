import type { Language, Notation } from '../../types';
import { balancedDeck, ROUNDS } from '../fretboard/deck';
import { createCopy, type FretboardQuestion } from '../fretboard/model';
import { octaveShift } from './common';
import { fifthPositionQuestions, fifthSubject } from './fifth-position';
import { firstPositionQuestions } from './first-position';
import { highNoteQuestions } from './high-notes';
import { lowNoteQuestions } from './low-notes';
import { dotTieQuestions } from './dots-ties';
import { countingSubject, eighthQuestions } from './eighths';
import { meterQuestions, meterSubject } from './meters';
import { restQuestions, restSubject } from './rests';

export { NECK_FRETS } from '../fretboard/model';

/** Module 5's built topics, in course order; phase 3 inserts topics 7 and 8 before notas-agudas. */
export const MODULE_FIVE_IDS = ['notas-graves', 'primeira-posicao', 'pausas', 'colcheias', 'ponto-ligadura', 'formulas-compasso', 'notas-agudas', 'quinta-posicao'] as const;
export type ModuleFiveId = typeof MODULE_FIVE_IDS[number];

// Question groups, one per question type.
export function createQuestionGroups(id: ModuleFiveId, language: Language, notation: Notation): FretboardQuestion[][] {
  const copy = createCopy(language, notation);
  switch (id) {
    case 'notas-graves': return lowNoteQuestions(copy);
    case 'primeira-posicao': return firstPositionQuestions(copy);
    case 'pausas': return restQuestions(copy);
    case 'colcheias': return eighthQuestions(copy);
    case 'ponto-ligadura': return dotTieQuestions(copy);
    case 'formulas-compasso': return meterQuestions(copy);
    case 'notas-agudas': return highNoteQuestions(copy);
    case 'quinta-posicao': return fifthPositionQuestions(copy);
  }
}

export function createQuestionPool(id: ModuleFiveId, language: Language, notation: Notation): FretboardQuestion[] {
  return createQuestionGroups(id, language, notation).flat();
}

/**
 * What a question asks about, so a deck asks it once: a note (naming it,
 * finding it and its finger are one subject; an 8va question is about the
 * note it plays) or a phrase. IDs look like `find-bb/3` or `phrase-e3.f3.g3.a3-2`.
 */
export function questionSubject(questionId: string): string {
  const [kind, ...rest] = questionId.split('-');
  const key = rest.join('-');
  if (kind === 'phrase') return `phrase:${key.slice(0, key.lastIndexOf('-'))}`;
  return `note:${kind === 'ottava' ? octaveShift(key, 1) : key}`;
}

// First and Fifth Position ask a note's place and its finger, and ring every
// note of a phrase, so their decks keep one question per note and per phrase;
// the rhythm topics show each line once. The other topics' small groups share their few
// notes, so there it would unbalance decks.
export function createQuestionDeck(id: ModuleFiveId, language: Language, notation: Notation): FretboardQuestion[] {
  const subject = id === 'primeira-posicao' ? (q: FretboardQuestion) => questionSubject(q.id)
    : id === 'pausas' ? (q: FretboardQuestion) => restSubject(q.id)
      : id === 'colcheias' || id === 'ponto-ligadura' ? (q: FretboardQuestion) => countingSubject(q.id)
        : id === 'formulas-compasso' ? (q: FretboardQuestion) => meterSubject(q.id)
          : id === 'quinta-posicao' ? (q: FretboardQuestion) => fifthSubject(q.id) : undefined;
  return balancedDeck(createQuestionGroups(id, language, notation), ROUNDS, subject);
}
