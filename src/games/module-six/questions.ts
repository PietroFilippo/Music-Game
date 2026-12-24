import type { Language, Notation } from '../../types';
import { dealDeck, ROUNDS } from '../fretboard/deck';
import { createCopy, type QuizQuestion } from '../fretboard/model';
import { markQuestions } from './marks';
import { repeatQuestions } from './repeats';
import { sixteenthQuestions } from './sixteenths';
import { slashQuestions } from './slashes';
import { slurQuestions } from './slurs';
import { swingQuestions } from './swing';
import { syncopationQuestions } from './syncopation';
import { tripletQuestions } from './triplets';
import { wholeChartQuestions } from './whole-chart';

/** Module 6's topics, in course order. */
export const MODULE_SIX_IDS = [
  'semicolcheias', 'colcheia-pontuada', 'articulacoes', 'tercinas', 'swing',
  'ligados-bends', 'cifras-ritmo', 'repeticoes', 'partitura-inteira',
] as const;
export type ModuleSixId = typeof MODULE_SIX_IDS[number];

// Question groups, one per question type.
export function createQuestionGroups(id: ModuleSixId, language: Language, notation: Notation): QuizQuestion[][] {
  const copy = createCopy(language, notation);
  switch (id) {
    case 'semicolcheias': return sixteenthQuestions(copy);
    case 'colcheia-pontuada': return syncopationQuestions(copy);
    case 'articulacoes': return markQuestions(copy);
    case 'tercinas': return tripletQuestions(copy);
    case 'swing': return swingQuestions(copy);
    case 'ligados-bends': return slurQuestions(copy);
    case 'cifras-ritmo': return slashQuestions(copy);
    case 'repeticoes': return repeatQuestions(copy);
    case 'partitura-inteira': return wholeChartQuestions(copy);
  }
}

export function createQuestionPool(id: ModuleSixId, language: Language, notation: Notation): QuizQuestion[] {
  return createQuestionGroups(id, language, notation).flat();
}

/**
 * What a question asks about, so a deck shows it once: a rhythm, a marked line or a chart. IDs are
 * `<type>-<subject>` or `<type>-<subject>-<detail>`, and the subject has no dash of its own.
 */
export const questionSubject = (questionId: string) => questionId.split('-')[1];

export function createQuestionDeck(id: ModuleSixId, language: Language, notation: Notation): QuizQuestion[] {
  return dealDeck(() => createQuestionGroups(id, language, notation), ROUNDS, q => questionSubject(q.id));
}
