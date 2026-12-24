import { StrictMode } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { COURSE_MODULES } from '../curriculum';
import { createQuestionPool } from '../games/module-two/questions';
import { createQuestionPool as createModuleFivePool } from '../games/module-five/questions';
import { t } from '../i18n';
import { SettingsProvider } from '../SettingsContext';
import { getAttempts, recordAttempt } from '../store/attempts';
import { getScore, recordScore } from '../store/scores';
import { cellName } from '../test/neck';
import type { QuizItem } from './registry';
import { ReviewSession } from './ReviewSession';
import { buildReviewDeck } from './session';

vi.mock('../components/Staff', () => ({ Staff: () => <div>Staff diagram</div> }));
vi.mock('../components/GuitarTab', () => ({ GuitarTab: () => <div>Guitar tab</div> }));
vi.mock('../components/MeasureNotation', () => ({ MeasureNotation: ({ label }: { label: string }) => <div role="img" aria-label={label}>Measure</div> }));
vi.mock('../audio/sound', () => ({ playNotes: () => {}, playEffect: () => {}, stopPlayback: () => {} }));

const click = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }));

function answer(item: QuizItem, correct: boolean) {
  const { answer: a } = item.question;
  if (a.kind === 'choice') return click(a.choices.find(c => (c.value === a.correct) === correct)!.label);
  if (a.kind === 'tap') throw new Error('A tapped rhythm is tested in TapAnswer.test.tsx');
  const wrong = Array.from({ length: 78 }, (_, i) => ({ string: Math.floor(i / 13), fret: i % 13 }))
    .find(p => !a.accepts.some(x => x.string === p.string && x.fret === p.fret))!;
  click(cellName(correct ? a.accepts[0] : wrong));
}

function start(moduleId: string) {
  vi.spyOn(Math, 'random').mockReturnValue(0.37);
  localStorage.setItem('musicgame.settings', JSON.stringify({ language: 'en', notation: 'letter', advanceMode: 'manual' }));
  const module = COURSE_MODULES.find(m => m.id === moduleId)!;
  const deck = buildReviewDeck(module.games, 'en', 'letter');
  const onExit = vi.fn();
  render(<StrictMode><SettingsProvider><ReviewSession moduleId={moduleId} onExit={onExit} /></SettingsProvider></StrictMode>);
  return { deck, onExit };
}

describe('Review weak spots', () => {
  it('runs a short session across topics, updating answer history but never scores', () => {
    recordScore('clave-sol', 70, 'none');
    recordScore('notacao-alfabetica', 90, 'easy');
    recordAttempt('clave-sol', 'b/4', 'wrong', 900);
    recordAttempt('notacao-alfabetica', 'above-D', 'timeout', 900);
    recordAttempt('nome-notas', 'tap-e/4', 'wrong', 900);
    recordAttempt('pauta-i', 'g/4', 'correct', 900); // due tomorrow
    recordAttempt('nome-notas', 'z/9', 'wrong', 900); // no longer in the bank
    const scores = localStorage.getItem('musicgame.scores');
    const { deck } = start('foundations');

    expect(deck.map(i => i.gameId).sort()).toEqual(['clave-sol', 'nome-notas', 'notacao-alfabetica']);
    expect(screen.getByRole('heading', { name: 'Review · Module 1' })).toBeDefined();
    expect(screen.getByText('Round 1 of 3')).toBeDefined();
    expect(document.querySelectorAll('.segs span')).toHaveLength(3);
    deck.forEach((item, i) => {
      expect(document.querySelector('.question-topic')!.textContent).toBe(t(`games.${item.gameId}`, 'en'));
      expect(screen.getByText(item.question.prompt)).toBeDefined();
      answer(item, i !== 1);
      click('Continue');
    });

    expect(screen.getByRole('heading', { name: 'Review complete' })).toBeDefined();
    expect(screen.getByText('2 of 3 correct')).toBeDefined();
    expect(screen.queryByText('New best')).toBeNull();
    expect(localStorage.getItem('musicgame.scores')).toBe(scores);
    expect(getScore('nome-notas')).toBeUndefined();
    const record = (item: QuizItem) => getAttempts(item.gameId)[item.question.id];
    expect(record(deck[0])).toMatchObject({ seen: 2, last: 'correct', box: 2 });
    expect(record(deck[1])).toMatchObject({ seen: 2, last: 'wrong', box: 1 });
    expect(record(deck[2])).toMatchObject({ seen: 2, last: 'correct', box: 2 });
    expect(getAttempts('pauta-i')['g/4'].seen).toBe(1);

    // Starting over picks up what is still due: the question missed again.
    click('Play again');
    expect(screen.getByText('Round 1 of 1')).toBeDefined();
    expect(screen.getByText(deck[1].question.prompt)).toBeDefined();
  });

  it('keeps a question’s extra reading time in a review', () => {
    const count = createModuleFivePool('pausas', 'en', 'letter').find(q => q.id.startsWith('count-'))!;
    recordAttempt('pausas', count.id, 'wrong', 900);
    vi.spyOn(Math, 'random').mockReturnValue(0.37);
    localStorage.setItem('musicgame.settings', JSON.stringify({ language: 'en', notation: 'letter', advanceMode: 'manual', difficulty: 'easy' }));
    render(<SettingsProvider><ReviewSession moduleId="reading" onExit={() => {}} /></SettingsProvider>);
    expect(screen.getByText(count.prompt)).toBeDefined();
    // Comparing count lines gets twice the easy 15 seconds.
    expect(screen.getByRole('timer').getAttribute('aria-label')).toBe('30 seconds left');
  });

  it('offers no other review once nothing is due', () => {
    const pool = createQuestionPool('notas-braco', 'en', 'letter');
    const board = pool.find(q => q.answer.kind === 'board')!;
    const choice = pool.find(q => q.answer.kind === 'choice')!;
    recordAttempt('notas-braco', board.id, 'wrong', 900);
    recordAttempt('notas-braco', choice.id, 'wrong', 900);
    const { deck } = start('fretboard');
    expect(deck).toHaveLength(2);
    deck.forEach(item => { answer(item, true); click('Continue'); });
    expect(screen.getByRole('heading', { name: 'Review complete' })).toBeDefined();
    expect(getScore('notas-braco')).toBeUndefined();
    expect(getAttempts('notas-braco')[board.id]).toMatchObject({ seen: 2, box: 2 });
    // Nothing is due any more, so there is no other review to play.
    expect(screen.queryByRole('button', { name: 'Play again' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Back to course' }).className).toContain('btn-primary');
  });

  it('says when nothing is due', () => {
    recordAttempt('clave-sol', 'b/4', 'correct', 900);
    const { onExit } = start('foundations');
    expect(screen.getByRole('heading', { name: 'Nothing to review right now' })).toBeDefined();
    click('Back to course');
    expect(onExit).toHaveBeenCalled();
  });
});
