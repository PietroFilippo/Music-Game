import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import App from './App';
import { loadSettings } from './SettingsContext';
import { askedTestLoaded, getAttempts, recordAttempt } from './store/attempts';
import { getScore, recordScore, resetAllScores } from './store/scores';

// Notation rendering is exercised in the browser.
vi.mock('./components/Staff', () => ({ Staff: () => <div>Staff diagram</div> }));
vi.mock('./components/GuitarTab', () => ({ GuitarTab: () => <div>Guitar tab</div> }));

describe('settings and storage', () => {
  it('replaces invalid saved settings with defaults', () => {
    localStorage.setItem('musicgame.settings', JSON.stringify({
      language: 'fr', notation: 'letter', advanceMode: 7, autoAdvanceDelayMs: 99999, difficulty: 'hard', sound: 'loud',
    }));
    expect(loadSettings()).toEqual({
      language: 'en', notation: 'letter', advanceMode: 'auto', autoAdvanceDelayMs: 900, difficulty: 'hard', sound: true,
      appearance: 'system', theme: 'mint', customTheme: { canvas: '#151816', accent: '#7fe0b4' },
    });
    localStorage.setItem('musicgame.settings', 'not json');
    expect(loadSettings().language).toBe('en');
  });

  it.each([
    [['pt-BR', 'en-US'], 'pt'],
    [['pt'], 'pt'],
    [['es-ES', 'pt-PT', 'en'], 'pt'],
    [['en-GB', 'pt-BR'], 'en'],
    [['fr-FR'], 'en'],
    [[], 'en'],
  ])('starts in the browser’s language when the app speaks it: %j is %s', (languages, expected) => {
    vi.spyOn(navigator, 'languages', 'get').mockReturnValue(languages);
    expect(loadSettings().language).toBe(expected);
  });

  it('asks for the browser’s one language where it lists none', () => {
    vi.spyOn(navigator, 'languages', 'get').mockReturnValue([]);
    vi.spyOn(navigator, 'language', 'get').mockReturnValue('pt-BR');
    expect(loadSettings().language).toBe('pt');
  });

  it('keeps the saved language whatever the browser’s', () => {
    vi.spyOn(navigator, 'languages', 'get').mockReturnValue(['pt-BR']);
    localStorage.setItem('musicgame.settings', JSON.stringify({ language: 'en' }));
    expect(loadSettings().language).toBe('en');
  });

  it('keeps working when browser storage is blocked', () => {
    const blocked = () => { throw new DOMException('Storage is disabled', 'SecurityError'); };
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(blocked);
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(blocked);
    vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(blocked);

    render(<App />);
    // The browser's language is English here; switching languages works without storage.
    fireEvent.click(screen.getByRole('button', { name: 'Settings' }));
    fireEvent.click(screen.getByRole('button', { name: 'Português' }));
    fireEvent.click(screen.getByRole('button', { name: 'Fechar' }));
    expect(screen.getByRole('heading', { name: 'Aprenda a ler música na guitarra' })).toBeDefined();
    const module1 = within(screen.getByRole('region', { name: 'Fundamentos de leitura musical' }));
    const toggle = module1.getByRole('button', { name: /Ocultar tópicos/ });
    fireEvent.click(toggle);
    expect(toggle.getAttribute('aria-expanded')).toBe('false');

    expect(recordScore('pauta-i', 80, 'none')).toMatchObject({ plays: 1, last: 80 });
    expect(getScore('pauta-i')).toBeUndefined();
    expect(() => resetAllScores()).not.toThrow();
  });
});

describe('review weak spots', () => {
  it('opens from the module card and records answers without a score', async () => {
    localStorage.setItem('musicgame.settings', JSON.stringify({ language: 'en', notation: 'letter', advanceMode: 'manual' }));
    recordAttempt('notas-teclado', 'D', 'wrong', 900);
    render(<App />);
    const module1 = () => within(screen.getByRole('region', { name: 'Music-reading foundations' }));
    // A fresh start: the review appears once the question banks have loaded.
    fireEvent.click(await module1().findByRole('button', { name: 'Review weak spots · 1' }, { timeout: 10000 }));
    expect(await screen.findByText('Round 1 of 1', {}, { timeout: 10000 })).toBeDefined();
    expect(screen.getByRole('heading', { name: 'Review · Module 1' })).toBeDefined();
    fireEvent.click(screen.getByRole('button', { name: 'D' }));
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
    expect(screen.getByRole('heading', { name: 'Review complete' })).toBeDefined();
    fireEvent.click(screen.getByRole('button', { name: 'Back to course' }));
    expect(module1().queryByRole('button', { name: /Review weak spots/ })).toBeNull();
    expect(module1().getByText('Nothing to review today')).toBeDefined();
    expect(getAttempts('notas-teclado').D).toMatchObject({ seen: 2, box: 2 });
    expect(getScore('notas-teclado')).toBeUndefined();
    // A cold start loads the question banks before Home offers review, and the session loads them too.
  });
});

describe('moving between screens', () => {
  it('opens a screen at its top with the focus on its title, and Home where it was left', async () => {
    localStorage.setItem('musicgame.settings', JSON.stringify({ language: 'en', notation: 'letter', advanceMode: 'manual' }));
    const scrollTo = vi.mocked(window.scrollTo);
    scrollTo.mockClear();
    vi.stubGlobal('scrollY', 640);
    render(<App />);
    const topic = () => within(screen.getByRole('article', { name: 'Keyboard Notes' }));
    fireEvent.click(topic().getByRole('button', { name: /Learn/ }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Keyboard Notes' }, { timeout: 10000 })).toBeDefined();
    expect(scrollTo).toHaveBeenLastCalledWith(0, 0);
    expect(document.activeElement).toBe(screen.getByRole('heading', { level: 1 }));
    vi.stubGlobal('scrollY', 0);
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(scrollTo).toHaveBeenLastCalledWith(0, 640);
    // The keyboard goes on from the button that opened the lesson.
    expect(document.activeElement).toBe(topic().getByRole('button', { name: /Learn/ }));
    vi.unstubAllGlobals();
  });
});

describe('menu', () => {
  it('lists every topic of Modules 2 and 3 once opened', () => {
    localStorage.setItem('musicgame.settings', JSON.stringify({ language: 'en' }));
    render(<App />);
    const module2 = within(screen.getByRole('region', { name: 'Guitar fretboard and intervals' }));
    expect(module2.getByText('Module 2')).toBeDefined();
    fireEvent.click(module2.getByRole('button', { name: 'Show 7 topics' }));
    expect(module2.getByRole('button', { name: /Hide topics/ }).getAttribute('aria-expanded')).toBe('true');
    const section = within(document.getElementById('module-content-fretboard')!);
    expect(section.getByRole('article', { name: 'Strings and Tuning' })).toBeDefined();
    expect(section.getByRole('article', { name: 'Natural Notes on the Neck' })).toBeDefined();
    expect(section.getByRole('article', { name: 'Sharps and Flats' })).toBeDefined();
    expect(section.getByRole('article', { name: 'Octaves on the Neck' })).toBeDefined();
    expect(section.getByRole('article', { name: 'Intervals' })).toBeDefined();
    expect(section.getByRole('article', { name: 'Major and Minor Scales' })).toBeDefined();
    const reading = within(section.getByRole('article', { name: 'Staff, Tab and Rhythm' }));
    expect(reading.getByRole('button', { name: 'Learn' })).toBeDefined();
    expect(reading.getByRole('button', { name: 'Practice' })).toBeDefined();
    expect(section.queryByRole('heading', { name: 'Coming next' })).toBeNull();
    const module3 = within(screen.getByRole('region', { name: 'Triads, chords and arpeggios' }));
    expect(module3.getByText('Module 3')).toBeDefined();
    fireEvent.click(module3.getByRole('button', { name: 'Show 4 topics' }));
    expect(module3.getByRole('button', { name: /Hide topics/ }).getAttribute('aria-expanded')).toBe('true');
    for (const title of ['Building Triads', 'Inversions and String Sets', 'Triad Arpeggios', 'Triads in Progressions']) {
      const topic = within(module3.getByRole('article', { name: title }));
      expect(topic.getByRole('button', { name: /Learn/ })).toBeDefined();
      expect(topic.getByRole('button', { name: /Practice/ })).toBeDefined();
    }
    expect(module3.queryByText('Coming next')).toBeNull();
  });
});

describe('answer history after a new build', () => {
  it('sets aside answers to dropped questions before Home offers review', async () => {
    localStorage.setItem('musicgame.settings', JSON.stringify({ language: 'en', notation: 'letter' }));
    // One question Module 4 still asks and one it dropped on 2026-12-07; no build has checked them yet.
    recordAttempt('tetrades-formacoes', 'degree-C-maj7-3:10_2:12_1:12_0:12-1', 'wrong', 900);
    recordAttempt('tetrades-formacoes', 'order-C-maj7-4:3_2:4_1:5_0:3', 'wrong', 900);
    render(<App />);
    const module4 = () => within(screen.getByRole('region', { name: 'Seventh chords and harmonic application' }));
    expect(module4().queryByRole('button', { name: /Review weak spots/ })).toBeNull();
    expect(await module4().findByRole('button', { name: 'Review weak spots · 1' }, { timeout: 10000 })).toBeDefined();
  });
});

describe('answer history changed in another tab', () => {
  it('works out the hidden answers again and updates Home', async () => {
    localStorage.setItem('musicgame.settings', JSON.stringify({ language: 'en', notation: 'letter' }));
    render(<App />);
    const module4 = () => within(screen.getByRole('region', { name: 'Seventh chords and harmonic application' }));
    // Once the banks have loaded, another tab (perhaps of an older build) saves answers to a kept and a dropped question.
    await vi.waitFor(() => expect(askedTestLoaded()).toBe(true), { timeout: 10000 });
    recordAttempt('tetrades-formacoes', 'degree-C-maj7-3:10_2:12_1:12_0:12-1', 'wrong', 900);
    recordAttempt('tetrades-formacoes', 'order-C-maj7-4:3_2:4_1:5_0:3', 'wrong', 900);
    window.dispatchEvent(new StorageEvent('storage', { key: 'musicgame.attempts' }));
    expect(await module4().findByRole('button', { name: 'Review weak spots · 1' }, { timeout: 10000 })).toBeDefined();
  });
});
