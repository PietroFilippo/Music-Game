import { describe, expect, it } from 'vitest';
import { COURSE_MODULES } from '../curriculum';
import { MODULE_FIVE_IDS } from '../games/module-five/questions';
import { createQuestionPool } from '../games/module-two/questions';
import type { Language, Notation } from '../types';
import { questionLookup, relocalize, REVIEW_TOPICS, type QuizItem } from './registry';

describe('review registry', () => {
  it('registers every playable topic, so its questions can be reviewed', () => {
    const unregistered = COURSE_MODULES.flatMap(m => m.games).filter(id => !REVIEW_TOPICS[id]);
    // Add a line to src/review/registry.ts for each topic listed here.
    expect(unregistered).toEqual([]);
  });

  // Stored answer history is keyed by question ID, and isAsked (eligibility.ts) leaves out
  // of review counts the IDs a topic no longer builds. A pool that sampled at
  // random would hide real history, so every pool must be complete and repeatable.
  it('builds the same question IDs every time, in every language and notation', () => {
    for (const [gameId, topic] of Object.entries(REVIEW_TOPICS)) {
      const ids = (language: Language, notation: Notation) =>
        (topic!.pool(language, notation) as { id: string }[]).map(q => q.id).sort();
      const english = ids('en', 'letter');
      expect(new Set(english).size, gameId).toBe(english.length);
      expect(ids('en', 'letter'), gameId).toEqual(english);
      expect(ids('pt', 'solfege'), gameId).toEqual(english);
    }
  }, 30000);

  it('reviews Module 5 topics as fretboard questions, rebuilt in another language', () => {
    for (const id of MODULE_FIVE_IDS) expect(REVIEW_TOPICS[id]?.family, id).toBe('fretboard');
    const english = questionLookup('notas-agudas', 'en', 'letter')('ottava-c/5')!;
    expect(english).toMatchObject({ family: 'fretboard', gameId: 'notas-agudas', question: { id: 'ottava-c/5' } });
    const [portuguese] = relocalize([english], 'pt', 'solfege');
    expect(portuguese.question.prompt).toBe('Esta nota está sob um 8va. Toque no braço onde você a toca (casas 0 a 12).');
    expect(questionLookup('primeira-posicao', 'en', 'letter')('phrase-g4.a4.b4.c5-3')).toBeDefined();
  });

  it('finds questions by ID in the current pool and skips unknown IDs and topics', () => {
    const find = questionLookup('oitavas', 'en', 'letter');
    const id = createQuestionPool('oitavas', 'en', 'letter')[0].id;
    expect(find(id)).toMatchObject({ family: 'fretboard', gameId: 'oitavas', question: { id } });
    expect(find('removed-question')).toBeUndefined();
    expect(questionLookup('claves', 'pt', 'solfege')('bass')).toMatchObject({ family: 'reading', question: { correct: 'F' } });
    expect(questionLookup('claves', 'en', 'letter', {})('bass')).toBeUndefined();
  });

  it('rebuilds items in another language in order and keeps the ones it cannot rebuild', () => {
    const pool = createQuestionPool('intervalos', 'en', 'letter');
    const english = pool.slice(0, 2).map((question): QuizItem => ({ family: 'fretboard', gameId: 'intervalos', question }));
    const stale: QuizItem = { family: 'fretboard', gameId: 'intervalos', question: { ...pool[0], id: 'old-format' } };
    const rebuilt = relocalize([english[1], stale, english[0]], 'pt', 'solfege');
    const portuguese = createQuestionPool('intervalos', 'pt', 'solfege');
    expect(rebuilt.map(i => i.question.id)).toEqual([english[1].question.id, 'old-format', english[0].question.id]);
    expect(rebuilt[0].question.prompt).toBe(portuguese.find(q => q.id === english[1].question.id)!.prompt);
    expect(rebuilt[0].question.prompt).not.toBe(english[1].question.prompt);
    expect(rebuilt[1]).toBe(stale);
  });
});
