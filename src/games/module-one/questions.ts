import type { Language, Notation } from '../../types';
import { balancedDeck } from '../fretboard/deck';
import { createCopy, type FretboardQuestion } from '../fretboard/model';
import { beatQuestions } from './beat';
import { landmarkQuestions } from './landmarks';
import { melodyQuestions } from './melodies';
import { nameQuestions } from './names';
import { neckQuestions } from './neck';
import { soundQuestions } from './sound';
import { staffQuestions } from './staff';
import { stringQuestions } from './strings';
import { valueQuestions } from './values';

export const MODULE_ONE_IDS = [
  'som-partitura', 'notacao-alfabetica', 'cordas-afinacao', 'pauta-i', 'clave-sol', 'nome-notas',
  'nome-figuras', 'pulso-compasso', 'primeiras-melodias',
] as const;
export type ModuleOneId = typeof MODULE_ONE_IDS[number];

// Question groups, one per question type.
export function createQuestionGroups(id: ModuleOneId, language: Language, notation: Notation): FretboardQuestion[][] {
  const copy = createCopy(language, notation);
  switch (id) {
    case 'som-partitura': return soundQuestions(copy);
    case 'notacao-alfabetica': return nameQuestions(copy);
    case 'cordas-afinacao': return stringQuestions(copy);
    case 'pauta-i': return staffQuestions(copy);
    case 'clave-sol': return landmarkQuestions(copy);
    case 'nome-notas': return neckQuestions(copy);
    case 'nome-figuras': return valueQuestions(copy);
    case 'pulso-compasso': return beatQuestions(copy);
    case 'primeiras-melodias': return melodyQuestions(copy);
  }
}

export function createQuestionPool(id: ModuleOneId, language: Language, notation: Notation): FretboardQuestion[] {
  return createQuestionGroups(id, language, notation).flat();
}

export function createQuestionDeck(id: ModuleOneId, language: Language, notation: Notation): FretboardQuestion[] {
  return balancedDeck(createQuestionGroups(id, language, notation));
}
