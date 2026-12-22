import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { setShellHidden } from '../hooks/usePageHidden';
import { SettingsProvider } from '../SettingsContext';
import { PautaI } from './pauta-i/PautaI';
import { PautaII } from './pauta-ii/PautaII';
import { Claves } from './claves/Claves';
import { ClaveSol } from './clave-sol/ClaveSol';
import { createStaffDeck } from './module-one/staff';

vi.mock('../components/Staff', () => ({ Staff: () => <div>Staff diagram</div> }));
vi.mock('../components/GuitarTab', () => ({ GuitarTab: () => <div>Guitar tab</div> }));
afterEach(() => { cleanup(); vi.useRealTimers(); });

describe.each([
  ['Staff I', PautaI, 'pauta-i'], ['Staff II', PautaII, 'pauta-ii'], ['Clefs', Claves, 'claves'], ['Treble Clef', ClaveSol, 'clave-sol'],
] as const)('%s timed rounds', (_name, Game, id) => {
  // Answers the first round of the deck the game builds with this Math.random.
  const answerFirstRound = (deck: ReturnType<typeof createStaffDeck>) => {
    const { choices, correct } = deck[0];
    fireEvent.click(screen.getByRole('button', { name: choices.find(c => c.value === correct)!.label }));
  };
  const seededDeck = () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.37);
    return createStaffDeck(id, 'en', 'letter');
  };

  it.each(['manual', 'auto'])('resets after a timeout with %s advance', advanceMode => {
    vi.useFakeTimers();
    localStorage.setItem('musicgame.settings', JSON.stringify({ language: 'en', advanceMode, difficulty: 'hard' }));
    render(<SettingsProvider><Game onExit={() => {}} /></SettingsProvider>);
    act(() => vi.advanceTimersByTime(4000));
    const answers = () => within(screen.getByRole('main')).getAllByRole('button').filter(b => b.textContent !== 'Continue');
    expect(answers().every(b => (b as HTMLButtonElement).disabled)).toBe(true);
    // The missed round is explained, so it waits for Continue in both modes.
    act(() => vi.advanceTimersByTime(5000));
    expect(screen.getByText('Round 1 of 10')).toBeDefined();
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
    expect(screen.getByText('Round 2 of 10')).toBeDefined();
    expect(answers().every(b => !(b as HTMLButtonElement).disabled)).toBe(true);
    act(() => vi.advanceTimersByTime(3900));
    expect(answers().every(b => !(b as HTMLButtonElement).disabled)).toBe(true);
    act(() => vi.advanceTimersByTime(100));
    expect(answers().every(b => (b as HTMLButtonElement).disabled)).toBe(true);
  });

  it('holds the timer and the automatic advance while settings are open', () => {
    vi.useFakeTimers();
    const deck = seededDeck();
    localStorage.setItem('musicgame.settings', JSON.stringify({ language: 'en', notation: 'letter', advanceMode: 'auto', difficulty: 'hard' }));
    render(<SettingsProvider><Game onExit={() => {}} /></SettingsProvider>);
    const settings = () => fireEvent.click(screen.getByRole('button', { name: 'Settings' }));
    const close = () => fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    const feedback = () => screen.queryByRole('region', { name: 'Answer feedback' });
    act(() => vi.advanceTimersByTime(2000));
    settings();
    act(() => vi.advanceTimersByTime(10000));
    expect(feedback()).toBeNull();
    close();
    act(() => vi.advanceTimersByTime(1500));
    expect(feedback()).toBeNull();
    answerFirstRound(deck);
    expect(feedback()!.textContent).toContain('Correct!');
    settings();
    act(() => vi.advanceTimersByTime(5000));
    expect(screen.getByText('Round 1 of 10')).toBeDefined();
    close();
    act(() => vi.advanceTimersByTime(800));
    expect(screen.getByText('Round 1 of 10')).toBeDefined();
    act(() => vi.advanceTimersByTime(100));
    expect(screen.getByText('Round 2 of 10')).toBeDefined();
  });

  it('cancels a pending automatic advance when the player leaves', () => {
    vi.useFakeTimers();
    const deck = seededDeck();
    localStorage.setItem('musicgame.settings', JSON.stringify({ language: 'en', notation: 'letter', advanceMode: 'auto' }));
    const { unmount } = render(<SettingsProvider><Game onExit={() => {}} /></SettingsProvider>);
    answerFirstRound(deck);
    // jsdom queues a zero-delay timer for each localStorage write; flush those.
    act(() => vi.advanceTimersByTime(0));
    expect(vi.getTimerCount()).toBe(1);
    unmount();
    expect(vi.getTimerCount()).toBe(0);
  });

  it('holds the timer while the window is hidden in the tray', () => {
    vi.useFakeTimers();
    localStorage.setItem('musicgame.settings', JSON.stringify({ language: 'en', advanceMode: 'manual', difficulty: 'hard' }));
    render(<SettingsProvider><Game onExit={() => {}} /></SettingsProvider>);
    const feedback = () => screen.queryByRole('region', { name: 'Answer feedback' });
    act(() => vi.advanceTimersByTime(2000));
    act(() => setShellHidden(true));
    act(() => vi.advanceTimersByTime(60000));
    expect(feedback()).toBeNull();
    act(() => setShellHidden(false));
    act(() => vi.advanceTimersByTime(1900));
    expect(feedback()).toBeNull();
    act(() => vi.advanceTimersByTime(100));
    expect(feedback()).not.toBeNull();
  });
});

