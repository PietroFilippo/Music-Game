import { StrictMode } from 'react';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { SettingsProvider } from '../../SettingsContext';
import { getAttempts } from '../../store/attempts';
import { getScore } from '../../store/scores';
import { cellName } from '../../test/neck';
import type { QuizQuestion } from '../fretboard/model';
import { numbersOf, ROAD_CHARTS, type RoadChartId } from './repeats';
import { ModuleSixGame } from './ModuleSixGame';
import { createQuestionDeck, createQuestionGroups, MODULE_SIX_IDS, questionSubject, type ModuleSixId } from './questions';

// Notation is checked in the browser; these tests cover gameplay and what each drawing is asked for.
vi.mock('../../components/MeasureNotation', () => ({
  MeasureNotation: ({ label, counts }: { label: string; counts?: boolean }) => <div role="img" aria-label={label}>{counts ? 'with counts' : 'plain'}</div>,
  RhythmChoice: () => <div className="choice-drawing" />,
}));
vi.mock('../../components/GuitarTab', () => ({ GuitarTab: () => <div>Guitar tab</div> }));
vi.mock('../../components/Staff', () => ({ Staff: () => <div>Staff</div> }));
vi.mock('../../practice/PatternStaff', () => ({ PatternStaff: () => null, PatternChoice: () => <span className="choice-drawing" /> }));
vi.mock('../../components/ChartNotation', () => ({ ChartNotation: ({ label }: { label: string }) => <div role="img" aria-label={label}>chart</div> }));
// The pad has tests of its own (TapAnswer.test.tsx): here a try is a button.
vi.mock('../../components/TapAnswer', async original => ({
  ...await original<typeof import('../../components/TapAnswer')>(),
  TapAnswer: ({ disabled, onAnswer }: { disabled: boolean; onAnswer: (score: string, ok: boolean) => void }) => (
    <>
      <button type="button" disabled={disabled} onClick={() => onAnswer('4/4+0', true)}>good try</button>
      <button type="button" disabled={disabled} onClick={() => onAnswer('2/4+1', false)}>bad try</button>
    </>
  ),
}));
vi.mock('../../audio/sound', () => ({
  playNotes: () => () => {}, playTimed: () => () => {}, playEffect: () => {}, stopPlayback: () => {}, claimPlayback: () => () => {}, audioContext: () => null,
}));

function answer(question: QuizQuestion, right = true) {
  const { answer: a } = question;
  if (a.kind === 'tap') fireEvent.click(screen.getByRole('button', { name: right ? 'good try' : 'bad try' }));
  else if (a.kind === 'choice') fireEvent.click(screen.getByRole('button', { name: a.choices.find(c => (c.value === a.correct) === right)!.label }));
  else fireEvent.click(screen.getByRole('button', { name: cellName(right ? a.accepts[0] : { string: a.accepts[0].string, fret: a.accepts[0].fret + 1 }) }));
}
const next = () => fireEvent.click(screen.getByRole('button', { name: 'Continue' }));

function start(id: ModuleSixId, random = 0.37) {
  vi.spyOn(Math, 'random').mockReturnValue(random);
  localStorage.setItem('musicgame.settings', JSON.stringify({ language: 'en', notation: 'letter', advanceMode: 'manual' }));
  const deck = createQuestionDeck(id, 'en', 'letter');
  render(<StrictMode><SettingsProvider><ModuleSixGame id={id} onExit={() => {}} /></SettingsProvider></StrictMode>);
  return deck;
}

/** Answers rounds until one that matches, which is left open. */
function playUntil(deck: QuizQuestion[], match: (q: QuizQuestion) => boolean) {
  const index = deck.findIndex(match);
  expect(index).toBeGreaterThanOrEqual(0);
  for (const question of deck.slice(0, index)) { answer(question); next(); }
  return deck[index];
}

describe('module 6 games', () => {
  it.each(MODULE_SIX_IDS)('%s completes, records once, and restarts', id => {
    const deck = start(id);
    for (const question of deck) {
      expect(screen.getByText(question.prompt)).toBeDefined();
      answer(question);
      expect(screen.getByRole('region', { name: 'Answer feedback' }).textContent).toContain('Correct!');
      next();
    }
    expect(screen.getByRole('heading', { name: 'Game complete!' })).toBeDefined();
    expect(getScore(id)).toMatchObject({ plays: 1, last: 100, best: 100 });
    expect(Object.keys(getAttempts(id)).sort()).toEqual(deck.map(q => q.id).sort());
    fireEvent.click(screen.getByRole('button', { name: 'Play again' }));
    expect(screen.getByText('Round 1 of 10')).toBeDefined();
  });

  it.each(MODULE_SIX_IDS)('%s deals ten rounds of different subjects, shared among its question types', id => {
    const groups = createQuestionGroups(id, 'en', 'letter');
    for (let i = 0; i < 20; i++) {
      const deck = createQuestionDeck(id, 'en', 'letter');
      expect(deck).toHaveLength(10);
      expect(new Set(deck.map(q => questionSubject(q.id))).size).toBe(10);
      const types = groups.map(group => deck.filter(q => group.some(g => g.id === q.id)).length);
      expect(Math.max(...types) - Math.min(...types)).toBeLessThanOrEqual(1);
    }
  });

  it('asks where a road chart goes, then draws it again with its order and Listen, and says what was misread', () => {
    const deck = start('repeticoes');
    const question = playUntil(deck, q => q.id.startsWith('order-'));
    expect(screen.queryByRole('list', { name: 'Order of the measures' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Listen' })).toBeNull();
    answer(question, false);
    const feedback = screen.getByRole('region', { name: 'Answer feedback' });
    expect(feedback.textContent).toContain('That order');
    const order = [...within(feedback).getByRole('list', { name: 'Order of the measures' }).querySelectorAll('li')].map(li => Number(li.textContent));
    expect(order).toEqual(numbersOf(ROAD_CHARTS[question.id.split('-')[1] as RoadChartId]));
    expect(within(feedback).getByRole('button', { name: 'Listen' })).toBeDefined();
  });

  it('takes a tapped rhythm as an answer, and lists a missed one with its count', () => {
    const deck = start('semicolcheias');
    const question = playUntil(deck, q => q.id.startsWith('tap-'));
    answer(question, false);
    const feedback = screen.getByRole('region', { name: 'Answer feedback' });
    expect(feedback.textContent).toContain('Let’s review');
    expect(within(feedback).getByText('with counts')).toBeDefined();
    next();
    for (const left of deck.slice(deck.indexOf(question) + 1)) { answer(left); next(); }
    expect(getAttempts('semicolcheias')[question.id]).toMatchObject({ correct: 0, seen: 1 });
    expect(screen.getByText('2 of 4 notes in time · 1 tap too many')).toBeDefined();
  });
});
