import { StrictMode } from 'react';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SettingsProvider } from '../../SettingsContext';
import { getAttempts } from '../../store/attempts';
import { getScore } from '../../store/scores';
import { cellName } from '../../test/neck';
import type { FretboardQuestion } from '../fretboard/model';
import { fretboardRound } from '../fretboard/FretboardQuiz';
import { DeckQuiz } from '../DeckQuiz';
import { ModuleOneGame } from './ModuleOneGame';
import { createQuestionDeck, createQuestionPool, MODULE_ONE_IDS, type ModuleOneId } from './questions';

// Notation rendering is exercised in the browser; these tests cover gameplay.
vi.mock('../../components/Staff', () => ({ Staff: ({ label }: { label?: string }) => <div role="img" aria-label={label} /> }));
vi.mock('../../components/StaffDiagram', () => ({ StaffDiagram: ({ label }: { label?: string }) => <div role="img" aria-label={label} /> }));
vi.mock('../../components/GuitarTab', () => ({ GuitarTab: () => <div>Guitar tab</div> }));
vi.mock('../../components/MeasureNotation', () => ({
  MeasureNotation: ({ label }: { label: string }) => <div role="img" aria-label={label} />, RhythmChoice: () => <svg />,
}));
const playTimed = vi.fn();
vi.mock('../../audio/sound', () => ({
  playNotes: () => {}, playTimed: (...args: unknown[]) => playTimed(...args), playEffect: () => {}, stopPlayback: () => {},
}));

afterEach(() => { cleanup(); vi.useRealTimers(); });

const settings = (more: object = {}) => localStorage.setItem('musicgame.settings',
  JSON.stringify({ language: 'en', notation: 'letter', advanceMode: 'manual', ...more }));
const click = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }));
function answer(question: FretboardQuestion, right = true) {
  const a = question.answer;
  if (a.kind === 'choice') return click(a.choices.find(c => (c.value === a.correct) === right)!.label);
  const miss = Array.from({ length: 36 }, (_, i) => ({ string: Math.floor(i / 6), fret: i % 6 }))
    .find(p => !a.accepts.some(x => x.string === p.string && x.fret === p.fret))!;
  return click(cellName(right ? a.accepts[0] : miss));
}
function start(id: ModuleOneId) {
  vi.spyOn(Math, 'random').mockReturnValue(0.37);
  settings();
  const deck = createQuestionDeck(id, 'en', 'letter');
  render(<StrictMode><SettingsProvider><ModuleOneGame id={id} onExit={() => {}} /></SettingsProvider></StrictMode>);
  return deck;
}

describe('module 1 games', () => {
  it.each(MODULE_ONE_IDS)('%s completes, records each answer once, and restarts', id => {
    const deck = start(id);
    for (const question of deck) {
      expect(screen.getByText(question.prompt)).toBeDefined();
      answer(question);
      const said = screen.getByRole('status').textContent!;
      expect(said).toContain('Correct!');
      expect(said).toContain(question.explanationSpoken ?? question.explanation);
      click('Continue');
    }
    expect(screen.getByRole('heading', { name: 'Game complete!' })).toBeDefined();
    expect(getScore(id)).toMatchObject({ plays: 1, last: 100, best: 100 });
    expect(Object.keys(getAttempts(id)).sort()).toEqual(deck.map(q => q.id).sort());
    click('Play again');
    expect(screen.getByText('Round 1 of 10')).toBeDefined();
  });

  it('lists a missed round with what was asked and the right answer', () => {
    const deck = start('notacao-alfabetica');
    deck.forEach((question, i) => { answer(question, i !== 2); click('Continue'); });
    expect(screen.getByText('90%')).toBeDefined();
    const missed = screen.getByRole('listitem').textContent!;
    expect(missed).toContain('Round 3');
    expect(missed).toContain(deck[2].prompt);
    const a = deck[2].answer;
    expect(missed).toContain(a.kind === 'choice' && a.choices.find(c => c.value === a.correct)!.label);
  });

  it('holds a timeout until Continue, gives the next round full time, and cancels pending work on exit', () => {
    vi.useFakeTimers();
    settings({ advanceMode: 'auto', difficulty: 'hard' });
    const { unmount } = render(<SettingsProvider><ModuleOneGame id="notacao-alfabetica" onExit={() => {}} /></SettingsProvider>);
    act(() => vi.advanceTimersByTime(4000));
    expect(screen.getByRole('status').textContent).toContain('Time is up');
    act(() => vi.advanceTimersByTime(10_000));
    expect(screen.getByText('Round 1 of 10')).toBeDefined();
    click('Continue');
    expect(screen.getByText('Round 2 of 10')).toBeDefined();
    act(() => vi.advanceTimersByTime(3900));
    expect(screen.queryByRole('status')).toBeNull();
    act(() => vi.advanceTimersByTime(100));
    expect(screen.getByRole('status').textContent).toContain('Time is up');
    // jsdom queues a zero-delay timer for each localStorage write; flush those.
    act(() => vi.advanceTimersByTime(0));
    unmount();
    expect(vi.getTimerCount()).toBe(0);
    expect(getScore('notacao-alfabetica')).toBeUndefined();
  });
});

describe('module 1 drawings and sounds', () => {
  /** One question on its own. */
  function show(id: ModuleOneId, questionId: string) {
    settings();
    const question = createQuestionPool(id, 'en', 'letter').find(q => q.id === questionId)!;
    render(<SettingsProvider><DeckQuiz title="One" scoreAs={null} onExit={() => {}} render={fretboardRound}
      createDeck={() => [{ gameId: id, question }]} /></SettingsProvider>);
    return question;
  }
  const drawing = () => within(screen.getByRole('main')).getAllByRole('img')[0].getAttribute('aria-label');

  it('describe what is drawn, and leave out the answer where the place is what is asked', () => {
    show('pauta-i', 'b/4');
    expect(drawing()).toBe('Staff without a clef, with one note; its line or space is what the question asks.');
    cleanup();
    show('pauta-i', 'move-e/4-g/4');
    expect(drawing()).toBe('Staff without a clef, 2 notes from left to right, lines and spaces counted from the bottom: 1) on the 1st line; 2) on the 2nd line.');
    cleanup();
    show('clave-sol', 'from-g/4-a/4');
    expect(drawing()).toBe('Treble staff, 2 notes from left to right, lines and spaces counted from the bottom: 1) on the 2nd line, labeled G; 2) in the 2nd space.');
    cleanup();
    show('nome-figuras', 'half');
    expect(drawing()).toBe('A hollow notehead with a stem');
  });

  it('play a melody in the question, and draw it again in the feedback', () => {
    const question = show('som-partitura', 'hear-e4.g4.a4.c5');
    expect(screen.getAllByRole('button', { name: /line|space/ })).toHaveLength(4);
    click('Listen');
    expect(playTimed).toHaveBeenCalledTimes(1);
    const [notes, clicks] = playTimed.mock.calls[0];
    // Written E4, G4, A4 and C5 sound an octave lower; no clicks before the beat is taught.
    expect(notes.map((n: { midi: number }) => n.midi)).toEqual([52, 55, 57, 60]);
    expect(clicks).toEqual([]);
    answer(question);
    expect(screen.getByRole('region', { name: 'Answer feedback' }).textContent).toContain('This is the melody you heard.');
    expect(within(screen.getByRole('region', { name: 'Answer feedback' })).getByRole('img').getAttribute('aria-label')).toContain('1) on the 1st line');
  });

  it('offer figures as pictures named by their look', () => {
    const question = show('nome-figuras', 'pick-whole');
    const buttons = screen.getAllByRole('button', { name: /notehead/ });
    expect(buttons).toHaveLength(4);
    expect(buttons.every(b => b.querySelector('svg.rhythm-figure'))).toBe(true);
    answer(question);
    expect(screen.getByRole('status').textContent).toContain('Whole note: a hollow notehead without a stem.');
  });
});
