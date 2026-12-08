import { StrictMode } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { FretPosition } from '../../music/guitar';
import { SettingsProvider } from '../../SettingsContext';
import { getAttempts } from '../../store/attempts';
import { getScore } from '../../store/scores';
import type { FretboardQuestion } from '../fretboard/model';
import { describeStaffNote } from '../../music/staff-place';
import { ModuleFiveGame } from './ModuleFiveGame';
import { createQuestionDeck, MODULE_FIVE_IDS, type ModuleFiveId } from './questions';

// Notation rendering is exercised in the browser; these tests cover gameplay and what each drawing is asked for.
vi.mock('../../components/Staff', () => ({
  Staff: ({ noteVexKey, ottava, clef, label }: { noteVexKey?: string; ottava?: boolean; clef?: string; label?: string }) =>
    <div role="img" aria-label={label ?? 'Staff'}>{`Staff ${noteVexKey}${ottava ? ' 8va' : ''}${clef === 'treble8' ? ' clef 8' : ''}`}</div>,
}));
vi.mock('../../components/GuitarTab', () => ({ GuitarTab: () => <div>Guitar tab</div> }));
vi.mock('../../components/MeasureNotation', () => ({
  MeasureNotation: ({ label, tab = true, highlightIndex }: { label: string; tab?: boolean; highlightIndex?: number }) =>
    <div role="img" aria-label={label}>{`Measure ${tab ? 'with tab' : 'staff only'}, ringed ${highlightIndex}`}</div>,
}));
const playNotes = vi.fn();
const playTimed = vi.fn();
vi.mock('../../audio/sound', () => ({
  playNotes: (...args: unknown[]) => playNotes(...args), playTimed: (...args: unknown[]) => playTimed(...args), playEffect: () => {},
}));

const cellName = (p: FretPosition) =>
  p.fret === 0 ? `String ${p.string + 1}, open` : `String ${p.string + 1}, fret ${p.fret}`;

function answerCorrectly(question: FretboardQuestion) {
  const { answer } = question;
  if (answer.kind === 'choice') {
    fireEvent.click(screen.getByRole('button', { name: answer.choices.find(c => c.value === answer.correct)!.label }));
  } else {
    fireEvent.click(screen.getByRole('button', { name: cellName(answer.accepts[0]) }));
  }
}

const continueQuiz = () => fireEvent.click(screen.getByRole('button', { name: 'Continue' }));

function startGame(id: ModuleFiveId, random = 0.37) {
  vi.spyOn(Math, 'random').mockReturnValue(random);
  localStorage.setItem('musicgame.settings', JSON.stringify({ language: 'en', notation: 'letter', advanceMode: 'manual' }));
  const deck = createQuestionDeck(id, 'en', 'letter');
  render(<StrictMode><SettingsProvider><ModuleFiveGame id={id} onExit={() => {}} /></SettingsProvider></StrictMode>);
  return deck;
}

// Answers rounds correctly until the first one that matches, which is left unanswered.
function playUntil(deck: FretboardQuestion[], match: (q: FretboardQuestion) => boolean) {
  const index = deck.findIndex(match);
  expect(index).toBeGreaterThanOrEqual(0);
  for (const question of deck.slice(0, index)) {
    answerCorrectly(question);
    continueQuiz();
  }
  return deck[index];
}

describe('module 5 games', () => {
  it.each(MODULE_FIVE_IDS)('%s completes, records once, and restarts', id => {
    const deck = startGame(id);
    for (const question of deck) {
      expect(screen.getByText(question.prompt)).toBeDefined();
      answerCorrectly(question);
      expect(screen.getByRole('status').textContent).toContain('Correct!');
      continueQuiz();
    }
    expect(screen.getByRole('heading', { name: 'Game complete!' })).toBeDefined();
    expect(getScore(id)).toMatchObject({ plays: 1, last: 100, best: 100 });
    expect(Object.keys(getAttempts(id)).sort()).toEqual(deck.map(q => q.id).sort());
    fireEvent.click(screen.getByRole('button', { name: 'Play again' }));
    expect(screen.getByText('Round 1 of 10')).toBeDefined();
  });

  it('marks a first-position answer outside frets 0–4 wrong and explains where the note is', () => {
    const deck = startGame('primeira-posicao');
    const question = playUntil(deck, q => q.id.startsWith('find-') && q.answer.kind === 'board'
      && q.answer.accepts.length === 1 && q.answer.accepts[0].fret > 0 && q.answer.accepts[0].string < 5);
    if (question.answer.kind !== 'board') throw new Error('expected a board answer');
    const [p] = question.answer.accepts;
    // The same pitch on the next lower string, five frets up (four across strings 2 and 3).
    const elsewhere = { string: p.string + 1, fret: p.fret + (p.string === 1 ? 4 : 5) };
    fireEvent.click(screen.getByRole('button', { name: cellName(elsewhere) }));
    expect(screen.getByRole('status').textContent).toContain('Let’s review');
    expect(question.explanation).toContain('outside first position');
  });

  it('draws a phrase on the staff alone, rings the note, and plays the phrase in rhythm', () => {
    const deck = startGame('primeira-posicao');
    const question = playUntil(deck, q => q.id.startsWith('phrase-'));
    if (question.answer.kind !== 'board' || question.answer.visual?.kind !== 'measure') throw new Error('expected a phrase');
    // The label says which note is ringed and where it sits, not its name.
    const measure = screen.getByRole('img', { name: question.answer.visual.label });
    expect(question.answer.visual.label).toContain(`note ${question.answer.visual.highlight! + 1} is ringed`);
    expect(measure.textContent).toBe(`Measure staff only, ringed ${question.answer.visual.highlight}`);
    answerCorrectly(question);
    playTimed.mockClear();
    fireEvent.click(screen.getByRole('button', { name: 'Listen' }));
    expect(playTimed).toHaveBeenCalledWith(question.sound!.notes.map((midi, i) => ({ midi, start: i * 0.6, length: 0.6 })), []);
    expect(question.sound!.notes).toHaveLength(4);
  });

  it('draws the 8va bracket and the treble clef with an 8, named by where the note sits', () => {
    let deck = startGame('notas-agudas', 0.37);
    let question = playUntil(deck, q => q.id.startsWith('ottava-'));
    const key = question.id.slice('ottava-'.length);
    expect(screen.getByRole('img', { name: describeStaffNote(key, 'en', { ottava: true }) }).textContent).toBe(`Staff ${key} 8va`);
    expect(describeStaffNote(key, 'en', { ottava: true })).toMatch(/under an 8va bracket\.$/);
    answerCorrectly(question);
    continueQuiz();
    // The rest of the deck until a clef-8 round comes up.
    deck = deck.slice(deck.indexOf(question) + 1);
    question = playUntil(deck, q => q.id.startsWith('clef8-'));
    const clefKey = question.id.slice('clef8-'.length);
    expect(screen.getByRole('img', { name: describeStaffNote(clefKey, 'en', { clef: 'treble8' }) }).textContent)
      .toBe(`Staff ${clefKey} clef 8`);
  });

  it('names every staff question by where its note sits, for screen readers', () => {
    const deck = startGame('notas-graves');
    const question = deck.find(q => q.answer.kind === 'choice' && q.answer.visual.kind === 'staff')
      ?? deck.find(q => q.answer.kind === 'board' && q.answer.visual?.kind === 'staff')!;
    playUntil(deck, q => q === question);
    const key = question.id.slice(question.id.indexOf('-') + 1);
    expect(screen.getByRole('img', { name: describeStaffNote(key, 'en') }).textContent).toBe(`Staff ${key}`);
  });
});
