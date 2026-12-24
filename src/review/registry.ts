import { currentDeal } from '../games/fretboard/deck';
import type { QuizQuestion } from '../games/fretboard/model';
import { createQuestionPool as moduleOnePool, MODULE_ONE_IDS } from '../games/module-one/questions';
import { createQuestionPool as moduleFivePool, MODULE_FIVE_IDS } from '../games/module-five/questions';
import { createQuestionPool as moduleSixPool, MODULE_SIX_IDS } from '../games/module-six/questions';
import { createQuestionPool as moduleFourPool, MODULE_FOUR_IDS } from '../games/module-four/questions';
import { createQuestionPool as moduleThreePool, MODULE_THREE_IDS } from '../games/module-three/questions';
import { createQuestionPool as moduleTwoPool, MODULE_TWO_IDS } from '../games/module-two/questions';
import { seeded } from '../music/theory';
import type { GameId, Language, Notation } from '../types';

// Topics whose questions can be rebuilt from their stored IDs, for review
// sessions and for re-rendering a running quiz in a new language or notation.
// To register a module, add one line below with its createQuestionPool.

/** A question with the game it belongs to. */
export interface QuizItem { gameId: GameId; question: QuizQuestion }

/** Every question of a topic, in a language and notation. */
export type Pool = (language: Language, notation: Notation) => QuizQuestion[];
type Topics = Partial<Record<GameId, Pool>>;

const topics = <Id extends GameId>(ids: readonly Id[], bank: (id: Id, language: Language, notation: Notation) => QuizQuestion[]): Topics =>
  Object.fromEntries(ids.map(id => [id, (l: Language, n: Notation) => bank(id, l, n)]));

export const REVIEW_TOPICS: Topics = {
  ...topics(MODULE_ONE_IDS, moduleOnePool),
  ...topics(MODULE_TWO_IDS, moduleTwoPool),
  ...topics(MODULE_THREE_IDS, moduleThreePool),
  ...topics(MODULE_FOUR_IDS, moduleFourPool),
  ...topics(MODULE_FIVE_IDS, moduleFivePool),
  ...topics(MODULE_SIX_IDS, moduleSixPool),
};

/** Finds a game's questions by ID in its current pool, built from a deal; unknown games and IDs give undefined. */
export function questionLookup(gameId: GameId, language: Language, notation: Notation, from = REVIEW_TOPICS, deal = currentDeal()):
  (id: string) => QuizItem | undefined {
  // Own keys only: a stored ID like "constructor" must not find Object.prototype's.
  const pool = Object.prototype.hasOwnProperty.call(from, gameId) ? from[gameId] : undefined;
  if (!pool) return () => undefined;
  const byId = new Map(seeded(deal, () => pool(language, notation)).map(q => [q.id, q]));
  return id => { const question = byId.get(id); return question && { gameId, question }; };
}

/**
 * The rebuilt question with its choices in the order the old one showed them,
 * when both offer the same values: banks shuffle their choices, and a running
 * round must not move its buttons (or the number keys) when the language changes.
 */
function keepChoiceOrder(old: QuizItem, rebuilt: QuizItem): QuizItem {
  const { question } = rebuilt;
  const before = old.question.answer;
  const after = question.answer;
  if (before.kind !== 'choice' || after.kind !== 'choice' || before.choices.length !== after.choices.length) return rebuilt;
  const order = new Map(before.choices.map((c, i) => [c.value, i]));
  if (after.choices.some(c => !order.has(c.value))) return rebuilt;
  const choices = [...after.choices].sort((a, b) => order.get(a.value)! - order.get(b.value)!);
  return { ...rebuilt, question: { ...question, answer: { ...after, choices } } };
}

/**
 * The same questions in another language or notation, in order, each with its
 * choices in the order they were shown; items that cannot be rebuilt stay as they are.
 */
export function relocalize(items: QuizItem[], language: Language, notation: Notation, from = REVIEW_TOPICS, deal = currentDeal()): QuizItem[] {
  const lookups = new Map<GameId, (id: string) => QuizItem | undefined>();
  return items.map(item => {
    if (!lookups.has(item.gameId)) lookups.set(item.gameId, questionLookup(item.gameId, language, notation, from, deal));
    const rebuilt = lookups.get(item.gameId)!(item.question.id);
    return rebuilt ? keepChoiceOrder(item, rebuilt) : item;
  });
}
