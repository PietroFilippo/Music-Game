import { describe, expect, it } from 'vitest';
import { COURSE_MODULES } from '../curriculum';
import { currentDeal, newDeal } from '../games/fretboard/deck';
import { MODULE_FIVE_IDS } from '../games/module-five/questions';
import { createQuestionPool } from '../games/module-two/questions';
import type { GameId, Language, Notation } from '../types';
import { questionLookup, relocalize, REVIEW_TOPICS, type Pool, type QuizItem } from './registry';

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
        topic!(language, notation).map(q => q.id).sort();
      const english = ids('en', 'letter');
      expect(new Set(english).size, gameId).toBe(english.length);
      expect(ids('en', 'letter'), gameId).toEqual(english);
      expect(ids('pt', 'solfege'), gameId).toEqual(english);
    }
  });

  it('reviews Module 5 topics rebuilt in another language', () => {
    for (const id of MODULE_FIVE_IDS) expect(REVIEW_TOPICS[id], id).toBeDefined();
    const english = questionLookup('notas-agudas', 'en', 'letter')('ottava-c/5')!;
    expect(english).toMatchObject({ gameId: 'notas-agudas', question: { id: 'ottava-c/5' } });
    const [portuguese] = relocalize([english], 'pt', 'solfege');
    expect(portuguese.question.prompt).toBe('Leia a pauta e toque em um lugar do braço que dê essa nota (casas 0 a 12).');
    expect(questionLookup('primeira-posicao', 'en', 'letter')('phrase-g4.a4.b4.c5-3')).toBeDefined();
  });

  it('finds questions by ID in the current pool and skips unknown IDs and topics', () => {
    const find = questionLookup('oitavas', 'en', 'letter');
    const id = createQuestionPool('oitavas', 'en', 'letter')[0].id;
    expect(find(id)).toMatchObject({ gameId: 'oitavas', question: { id } });
    expect(find('removed-question')).toBeUndefined();
    expect(questionLookup('clave-sol', 'pt', 'solfege')('b/4')).toMatchObject({ question: { answer: { correct: 'B' } } });
    expect(questionLookup('clave-sol', 'en', 'letter', {})('b/4')).toBeUndefined();
  });

  it('rebuilds items in another language in order and keeps the ones it cannot rebuild', () => {
    const pool = createQuestionPool('intervalos', 'en', 'letter');
    const english = pool.slice(0, 2).map((question): QuizItem => ({ gameId: 'intervalos', question }));
    const stale: QuizItem = { gameId: 'intervalos', question: { ...pool[0], id: 'old-format' } };
    const rebuilt = relocalize([english[1], stale, english[0]], 'pt', 'solfege');
    const portuguese = createQuestionPool('intervalos', 'pt', 'solfege');
    expect(rebuilt.map(i => i.question.id)).toEqual([english[1].question.id, 'old-format', english[0].question.id]);
    expect(rebuilt[0].question.prompt).toBe(portuguese.find(q => q.id === english[1].question.id)!.prompt);
    expect(rebuilt[0].question.prompt).not.toBe(english[1].question.prompt);
    expect(rebuilt[1]).toBe(stale);
  });

  it('keeps a running round’s picture and choices, in their places, when the language changes', () => {
    // What a question shows and offers, without its words.
    const shown = ({ question: { answer } }: QuizItem) => {
      const visual = answer.visual;
      const drawn = !visual ? null : visual.kind === 'notes' ? visual.notes.map(n => n.vexKey) : visual.kind === 'board' ? visual.board.markers?.map(m => [m.string, m.fret])
        : visual.kind === 'staff' ? visual.vexKey : visual.kind === 'rhythm' ? visual.line : visual.kind === 'figure' ? visual.value : null;
      return { drawn, choices: answer.kind === 'choice' ? answer.choices.map(c => c.value) : answer.kind === 'board' ? answer.accepts : null };
    };
    for (const [gameId, pool] of Object.entries(REVIEW_TOPICS) as [GameId, Pool][]) {
      newDeal();
      const deal = currentDeal();
      const find = questionLookup(gameId, 'en', 'letter');
      const english = pool('en', 'letter').map(q => find(q.id)!);
      // Another deck may have been dealt since.
      newDeal();
      relocalize(english, 'pt', 'solfege', REVIEW_TOPICS, deal).forEach((item, i) => {
        expect(shown(item), `${gameId} ${item.question.id}`).toEqual(shown(english[i]));
      });
    }
  });
});
