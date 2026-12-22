import { StrictMode } from 'react';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SettingsProvider } from '../../SettingsContext';
import { getAttempts } from '../../store/attempts';
import { getScore } from '../../store/scores';
import { ModuleOneGame } from './ModuleOneGame';
import { createQuestionDeck, MODULE_ONE_IDS } from './questions';
import { createStaffDeck, STAFF_GAME_IDS } from './staff';

// Notation rendering is exercised in the browser; these tests cover gameplay.
vi.mock('../../components/Staff', () => ({ Staff: ({ label }: { label?: string }) => <div role="img" aria-label={label}>Staff diagram</div> }));
vi.mock('../../components/GuitarTab', () => ({ GuitarTab: () => <div>Guitar tab</div> }));

afterEach(() => { cleanup(); vi.useRealTimers(); });

describe('module 1 games', () => {
  it.each(MODULE_ONE_IDS)('%s completes, records once, and restarts with fresh progress', id => {
    vi.spyOn(Math, 'random').mockReturnValue(0.37);
    localStorage.setItem('musicgame.settings', JSON.stringify({ language: 'en', advanceMode: 'manual' }));
    const deck = createQuestionDeck(id, 'en', 'both');
    render(<StrictMode><SettingsProvider><ModuleOneGame id={id} onExit={() => {}} /></SettingsProvider></StrictMode>);
    for (const question of deck) {
      const correct = question.choices.find(c => c.value === question.correct)!;
      fireEvent.click(screen.getByRole('button', { name: correct.label }));
      expect(screen.getByRole('status').textContent).toContain('Correct!');
      expect((screen.getByRole('button', { name: correct.label }) as HTMLButtonElement).disabled).toBe(true);
      fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
    }
    expect(screen.getByRole('heading', { name: 'Game complete!' })).toBeDefined();
    expect(getScore(id)).toMatchObject({ plays: 1, last: 100, best: 100 });
    expect(getScore(id)!.history).toHaveLength(1);
    fireEvent.click(screen.getByRole('button', { name: 'Play again' }));
    expect(screen.getByText('Round 1 of 10')).toBeDefined();
    const wrong = deck[0].choices.find(c => c.value !== deck[0].correct)!;
    fireEvent.click(screen.getByRole('button', { name: wrong.label }));
    expect(screen.getByRole('status').textContent).toContain('Let’s review');
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
    expect(screen.getByLabelText('Correct: 0')).toBeDefined();
    expect(screen.getByLabelText('Wrong: 1')).toBeDefined();
    expect(getScore(id)!.plays).toBe(1);
  });

  // The question's drawing; the counts in the header are images to screen readers too.
  const drawing = () => within(screen.getByRole('main')).getAllByRole('img')[0].getAttribute('aria-label')!;

  it('describes each drawing without giving the answer away', () => {
    localStorage.setItem('musicgame.settings', JSON.stringify({ language: 'en', notation: 'letter', advanceMode: 'manual' }));
    const described = (id: Parameters<typeof ModuleOneGame>[0]['id']) => {
      const view = render(<SettingsProvider><ModuleOneGame id={id} onExit={() => {}} /></SettingsProvider>);
      const before = drawing();
      view.unmount();
      return before;
    };
    expect(described('nome-notas')).toMatch(/^Treble staff: one note (on|in) the \d\w\w (line|space) from the bottom\.$/);
    expect(described('claves')).toMatch(/^Staff with the (treble|alto|bass) clef$/);
    expect(described('nome-figuras')).toMatch(/^A (hollow|filled) notehead with/);
    expect(described('notas-teclado')).toMatch(/The highlighted white key is (just|between)/);
    // Staff I asks for the line or space, so it is said only once answered.
    render(<SettingsProvider><ModuleOneGame id="pauta-i" onExit={() => {}} /></SettingsProvider>);
    expect(drawing()).toBe('Treble staff with one note; its line or space is what the question asks');
    fireEvent.click(screen.getAllByRole('button', { name: /^(line|space) \d$/ })[0]);
    expect(drawing()).toMatch(/one note (on|in) the/);
  });

  it('holds a timeout until Continue, gives the next round full time, and cancels pending work on exit', () => {
    vi.useFakeTimers();
    localStorage.setItem('musicgame.settings', JSON.stringify({ language: 'en', advanceMode: 'auto', difficulty: 'hard' }));
    const { unmount } = render(<SettingsProvider><ModuleOneGame id="notacao-alfabetica" onExit={() => {}} /></SettingsProvider>);
    act(() => vi.advanceTimersByTime(4000));
    expect(screen.getByRole('status').textContent).toContain('Time is up');
    act(() => vi.advanceTimersByTime(10_000));
    expect(screen.getByText('Round 1 of 10')).toBeDefined();
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
    expect(screen.getByText('Round 2 of 10')).toBeDefined();
    expect(screen.queryByRole('status')).toBeNull();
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

describe('original module 1 games', () => {
  it.each(STAFF_GAME_IDS)('%s plays from its bank and records answers under the bank IDs', id => {
    vi.spyOn(Math, 'random').mockReturnValue(0.37);
    localStorage.setItem('musicgame.settings', JSON.stringify({ language: 'en', notation: 'letter', advanceMode: 'manual' }));
    const deck = createStaffDeck(id, 'en', 'letter');
    render(<SettingsProvider><ModuleOneGame id={id} onExit={() => {}} /></SettingsProvider>);
    for (const question of deck) {
      expect(screen.getByText(question.prompt)).toBeDefined();
      fireEvent.click(screen.getByRole('button', { name: question.choices.find(c => c.value === question.correct)!.label }));
      expect(screen.getByRole('status').textContent).toContain(question.explanation);
      fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
    }
    expect(getScore(id)).toMatchObject({ plays: 1, last: 100 });
    expect(Object.keys(getAttempts(id)).sort()).toEqual([...new Set(deck.map(q => q.id))].sort());
  });

  it('replays a question missed in several rounds only once', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.37);
    localStorage.setItem('musicgame.settings', JSON.stringify({ language: 'en', notation: 'letter', advanceMode: 'manual' }));
    const deck = createStaffDeck('claves', 'en', 'letter');
    render(<SettingsProvider><ModuleOneGame id="claves" onExit={() => {}} /></SettingsProvider>);
    const missedId = deck[0].id;
    for (const question of deck) {
      const pick = question.choices.find(c => (c.value === question.correct) !== (question.id === missedId))!;
      fireEvent.click(screen.getByRole('button', { name: pick.label }));
      fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
    }
    const misses = deck.filter(q => q.id === missedId).length;
    expect(misses).toBeGreaterThan(1);
    expect(screen.getByText(`To review (${misses})`)).toBeDefined();
    fireEvent.click(screen.getByRole('button', { name: 'Review this one' }));
    expect(screen.getByText('Round 1 of 1')).toBeDefined();
    expect(getAttempts('claves')[missedId]).toMatchObject({ seen: misses, box: 1 });
  });
});

describe('module 1 results', () => {
  it('lists the missed rounds with the right answers', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.37);
    localStorage.setItem('musicgame.settings', JSON.stringify({ language: 'en', advanceMode: 'manual' }));
    const deck = createQuestionDeck('notas-teclado', 'en', 'both');
    render(<SettingsProvider><ModuleOneGame id="notas-teclado" onExit={() => {}} /></SettingsProvider>);
    deck.forEach((question, i) => {
      const pick = i === 2 ? question.choices.find(c => c.value !== question.correct)! : question.choices.find(c => c.value === question.correct)!;
      fireEvent.click(screen.getByRole('button', { name: pick.label }));
      if (i === 2) expect(screen.getByRole('status').textContent).toContain(`Answer: ${question.choices.find(c => c.value === question.correct)!.label}`);
      fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
    });
    expect(screen.getByText('90%')).toBeDefined();
    expect(screen.getByText('To review (1)')).toBeDefined();
    const missed = screen.getByRole('listitem');
    expect(missed.textContent).toContain('Round 3');
    expect(missed.textContent).toContain(deck[2].prompt);
    expect(missed.textContent).toContain(deck[2].choices.find(c => c.value === deck[2].correct)!.label);
  });
});
