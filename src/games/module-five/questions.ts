import type { Language, Notation } from '../../types';
import { balancedDeck } from '../fretboard/deck';
import { createCopy, type FretboardQuestion } from '../fretboard/model';
import { firstPositionQuestions } from './first-position';
import { highNoteQuestions } from './high-notes';
import { lowNoteQuestions } from './low-notes';

export { NECK_FRETS } from '../fretboard/model';

/** Module 5's built topics, in course order; later phases insert topics 3–8 before notas-agudas. */
export const MODULE_FIVE_IDS = ['notas-graves', 'primeira-posicao', 'notas-agudas'] as const;
export type ModuleFiveId = typeof MODULE_FIVE_IDS[number];

// Question groups, one per question type.
export function createQuestionGroups(id: ModuleFiveId, language: Language, notation: Notation): FretboardQuestion[][] {
  const copy = createCopy(language, notation);
  switch (id) {
    case 'notas-graves': return lowNoteQuestions(copy);
    case 'primeira-posicao': return firstPositionQuestions(copy);
    case 'notas-agudas': return highNoteQuestions(copy);
  }
}

export function createQuestionPool(id: ModuleFiveId, language: Language, notation: Notation): FretboardQuestion[] {
  return createQuestionGroups(id, language, notation).flat();
}

export function createQuestionDeck(id: ModuleFiveId, language: Language, notation: Notation): FretboardQuestion[] {
  return balancedDeck(createQuestionGroups(id, language, notation));
}
