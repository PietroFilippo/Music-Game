import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { COURSE_MODULES } from './curriculum';
import { TWO_PANE } from './hooks/useMediaQuery';
import { Menu, recommendTopic } from './Menu';
import { SettingsProvider } from './SettingsContext';
import { recordAttempt, setAskedTest } from './store/attempts';
import type { GameId, ScoreRecord } from './types';

// Notation rendering is exercised in the browser.
vi.mock('./components/Staff', () => ({ Staff: () => null }));

const save = (records: Partial<Record<GameId, Pick<ScoreRecord, 'best' | 'last'> & { date: string }>>) => {
  const all = Object.fromEntries(Object.entries(records).map(([id, r]) => [id, {
    gameId: id, best: r!.best, last: r!.last, plays: 1, history: [{ percent: r!.last, date: r!.date, difficulty: 'none' }],
  }]));
  localStorage.setItem('musicgame.scores', JSON.stringify(all));
};

const showMenu = (language: 'en' | 'pt' = 'en') => {
  localStorage.setItem('musicgame.settings', JSON.stringify({ language }));
  const onReview = vi.fn();
  const onLearn = vi.fn();
  const onPlay = vi.fn();
  render(<SettingsProvider><Menu onPlay={onPlay} onLearn={onLearn} onReview={onReview} onNavigate={() => {}} /></SettingsProvider>);
  const card = (name: string) => within(screen.getByRole('region', { name }));
  const pt = language === 'pt';
  return {
    onReview, onLearn, onPlay, card,
    module1: card(pt ? 'Primeiras notas na pauta e na guitarra' : 'First notes on the staff and the guitar'),
    module2: card(pt ? 'Braço da guitarra e intervalos' : 'Guitar fretboard and intervals'),
  };
};

/** Pretends the window is at least 1000 px wide. */
const twoPane = () => vi.stubGlobal('matchMedia', (query: string) => ({
  matches: query === TWO_PANE, addEventListener: () => {}, removeEventListener: () => {},
}));

// Home on its own: every stored answer is to a question the course asks.
beforeEach(() => setAskedTest(() => true));
afterEach(() => vi.unstubAllGlobals());

describe('continue recommendation', () => {
  it('starts with the first topic of the course', () => {
    expect(recommendTopic()).toEqual({ id: 'som-partitura', kind: 'next' });
  });

  it('returns to the most recent topic while its last score is low', () => {
    save({
      'pauta-i': { best: 90, last: 90, date: '2026-10-01T10:00:00Z' },
      'notas-braco': { best: 80, last: 60, date: '2026-10-05T10:00:00Z' },
    });
    expect(recommendTopic()).toEqual({ id: 'notas-braco', kind: 'continue' });
  });

  it('moves on to the next unplayed topic once the recent one went well', () => {
    save({
      'som-partitura': { best: 90, last: 90, date: '2026-10-01T10:00:00Z' },
      'notacao-alfabetica': { best: 100, last: 100, date: '2026-10-02T10:00:00Z' },
    });
    expect(recommendTopic()).toEqual({ id: 'cordas-afinacao', kind: 'next' });
  });

  // Modules 1 and 2 done: reading topics come alongside Modules 3 and 4, not after them.
  // One play a day, in order: the last topic played is the newest, however many there are.
  const done = (ids: string[]) => Object.fromEntries(ids.map((id, i) => [
    id, { best: 90, last: 90, date: new Date(Date.UTC(2026, 9, 1 + i, 10)).toISOString() }]));
  const modulesOneAndTwo = ['som-partitura', 'notacao-alfabetica', 'cordas-afinacao', 'pauta-i', 'clave-sol', 'nome-notas', 'nome-figuras',
    'pulso-compasso', 'primeiras-melodias', 'notas-braco', 'sustenidos-bemois',
    'oitavas', 'intervalos', 'escalas', 'leitura-braco'];

  it('suggests the first reading topic once Module 2 is played, then alternates with Modules 3 and 4, and ends with Module 6', () => {
    const played: string[] = [...modulesOneAndTwo];
    const suggested: string[] = [];
    for (let i = 0; i < 27; i++) {
      save(done(played));
      const pick = recommendTopic();
      expect(pick.kind).toBe('next');
      suggested.push(pick.id);
      played.push(pick.id);
    }
    expect(suggested).toEqual(['notas-graves', 'triades', 'primeira-posicao', 'inversoes-triades', 'pausas', 'arpejos-triades',
      'colcheias', 'triades-progressoes', 'ponto-ligadura', 'tetrades', 'formulas-compasso', 'tetrades-formacoes',
      'armaduras', 'arpejos-tetrades', 'acidentes-compasso', 'tetrades-aplicacao', 'notas-agudas', 'quinta-posicao',
      'semicolcheias', 'colcheia-pontuada', 'articulacoes', 'tercinas', 'swing',
      'ligados-bends', 'cifras-ritmo', 'repeticoes', 'partitura-inteira']);
    // Everything played: the weakest topic comes back.
    save({ ...done(played), 'primeira-posicao': { best: 50, last: 90, date: '2026-09-01T10:00:00Z' } });
    expect(recommendTopic()).toEqual({ id: 'primeira-posicao', kind: 'continue' });
  });

  it('alternates by the side played last when the learner went ahead on one side', () => {
    const ahead = { ...done(modulesOneAndTwo), triades: { best: 90, last: 90, date: '2026-11-02T10:00:00Z' } };
    save(ahead);
    expect(recommendTopic()).toEqual({ id: 'notas-graves', kind: 'next' });
    save({ ...ahead, 'notas-graves': { best: 90, last: 90, date: '2026-11-03T10:00:00Z' } });
    expect(recommendTopic()).toEqual({ id: 'inversoes-triades', kind: 'next' });
  });

  it('still returns to a recent low score before suggesting a reading topic', () => {
    save({ ...done(modulesOneAndTwo), escalas: { best: 70, last: 70, date: '2026-11-30T10:00:00Z' } });
    expect(recommendTopic()).toEqual({ id: 'escalas', kind: 'continue' });
  });
});

describe('the band on top', () => {
  const band = (name: string) => screen.getByRole('region', { name });

  it.each([
    ['en', 'Learn to read music on the guitar', 'Start the first lesson', 'Go straight to the quiz', 'A note on the staff and its place on the guitar neck'],
    ['pt', 'Aprenda a ler música na guitarra', 'Começar a primeira lição', 'Ir direto ao quiz', 'Uma nota na pauta e o lugar dela no braço da guitarra'],
  ] as const)('says what the app is on a first visit and leads to the first lesson [%s]', async (language, title, start, quiz, picture) => {
    const { onLearn, onPlay } = showMenu(language);
    const welcome = band(title);
    expect(within(welcome).getAllByRole('button').map(b => b.textContent!.trim())).toEqual([start, quiz]);
    expect(within(welcome).getByRole('button', { name: start }).className).toContain('btn-primary');
    fireEvent.click(within(welcome).getByRole('button', { name: start }));
    expect(onLearn).toHaveBeenCalledWith('som-partitura');
    fireEvent.click(within(welcome).getByRole('button', { name: quiz }));
    expect(onPlay).toHaveBeenCalledWith('som-partitura');
    expect(await within(welcome).findByRole('img', { name: picture })).toBeDefined();
  });

  it('does without the picture when it cannot load', async () => {
    vi.resetModules();
    vi.doMock('./components/WelcomePicture', () => { throw new Error('offline'); });
    const fresh = { ...await import('./Menu'), ...await import('./SettingsContext') };
    const { container } = render(<fresh.SettingsProvider>
      <fresh.Menu onPlay={() => {}} onLearn={() => {}} onReview={() => {}} onNavigate={() => {}} />
    </fresh.SettingsProvider>);
    expect(container.querySelector('.home-picture')).not.toBeNull();
    await waitFor(() => expect(container.querySelector('.home-picture')).toBeNull());
    expect(band('Learn to read music on the guitar')).toBeDefined();
    vi.doUnmock('./components/WelcomePicture');
    vi.resetModules();
  });

  it('puts the lesson first for a topic not played yet', () => {
    save({ 'som-partitura': { best: 90, last: 90, date: '2026-10-01T10:00:00Z' } });
    showMenu();
    const next = band('Note Names');
    expect(within(next).getAllByRole('button').map(b => b.textContent!.trim())).toEqual(['Lesson', 'Practice']);
    expect(within(next).getByRole('button', { name: 'Lesson' }).className).toContain('btn-primary');
  });

  it('puts the quiz first for a topic to go back to', () => {
    save({ 'pauta-i': { best: 60, last: 60, date: '2026-10-01T10:00:00Z' } });
    showMenu();
    const again = band('The Staff: Lines and Spaces');
    expect(within(again).getAllByRole('button').map(b => b.textContent!.trim())).toEqual(['Practice', 'Lesson']);
    expect(within(again).getByText('Best 60%, last 60%')).toBeDefined();
  });
});

describe('module cards', () => {
  it('shows progress as a ring and the scores on each topic', () => {
    save({ 'pauta-i': { best: 90, last: 80, date: '2026-10-01T10:00:00Z' } });
    const { module1, module2 } = showMenu();
    expect(module1.getByRole('img', { name: '1 of 9 topics' }).textContent).toBe('1/9');
    expect(module2.getByRole('img', { name: '0 of 6 topics' })).toBeDefined();
    const topic = within(module1.getByRole('article', { name: 'The Staff: Lines and Spaces' }));
    expect(topic.getByText('Best 90%, last 80%')).toBeDefined();
    // A topic not played yet shows its title alone.
    expect(module1.getByRole('article', { name: 'Treble Clef and Landmark Notes' }).textContent).not.toMatch(/Best|last/);
  });

  it('shows Module 5 with its ten topics and nothing still to come', () => {
    twoPane();
    const { card } = showMenu();
    const module5 = card('Reading on the guitar');
    expect(module5.getByText('Module 5')).toBeDefined();
    expect(module5.getByRole('img', { name: '0 of 10 topics' })).toBeDefined();
    expect(module5.getByText(/Read melodies on the guitar/)).toBeDefined();
    for (const title of ['Low Notes — Ledger Lines Below', 'First Position', 'Rests', 'Counting Eighths', 'Dots and Ties', 'Time Signatures',
      'Key Signatures', 'Accidentals in the Measure', 'High Notes, 8va and the Clef with an\u00a08', 'Fifth Position']) {
      const topic = within(module5.getByRole('article', { name: title }));
      expect(topic.getByRole('button', { name: 'Learn' })).toBeDefined();
      expect(topic.getByRole('button', { name: 'Practice' })).toBeDefined();
    }
    expect(module5.queryByRole('heading', { name: 'Coming next' })).toBeNull();
    expect(module5.queryByRole('listitem')).toBeNull();
    // In course order: Rests after First Position, then Counting Eighths.
    const topics = module5.getAllByRole('article').map(a => a.getAttribute('aria-label'));
    expect(topics.indexOf('Rests')).toBe(topics.indexOf('First Position') + 1);
    expect(topics.indexOf('Counting Eighths')).toBe(topics.indexOf('Rests') + 1);
    expect(topics.indexOf('Dots and Ties')).toBe(topics.indexOf('Counting Eighths') + 1);
    expect(topics.indexOf('Time Signatures')).toBe(topics.indexOf('Dots and Ties') + 1);
    expect(topics.indexOf('Key Signatures')).toBe(topics.indexOf('Time Signatures') + 1);
    expect(topics.indexOf('Accidentals in the Measure')).toBe(topics.indexOf('Key Signatures') + 1);
  });

  it('names Module 5 and its topics in Portuguese', () => {
    twoPane();
    const { card } = showMenu('pt');
    const module5 = card('Leitura na guitarra');
    expect(module5.getByText('Módulo 5')).toBeDefined();
    expect(module5.getByRole('article', { name: 'Notas Graves — Linhas Suplementares' })).toBeDefined();
    expect(module5.queryByRole('heading', { name: 'Próximos tópicos' })).toBeNull();
    expect(module5.getByRole('article', { name: 'Pausas' })).toBeDefined();
    expect(module5.getByRole('article', { name: 'Contando Colcheias' })).toBeDefined();
    expect(module5.getByRole('article', { name: 'Ponto de Aumento e Ligadura' })).toBeDefined();
    expect(module5.getByRole('article', { name: 'Fórmulas de Compasso' })).toBeDefined();
    expect(module5.getByRole('article', { name: 'Armaduras de Clave' })).toBeDefined();
    expect(module5.getByRole('article', { name: 'Acidentes no Compasso' })).toBeDefined();
    expect(module5.getByRole('article', { name: 'Quinta Posição' })).toBeDefined();
    expect(module5.queryByRole('listitem')).toBeNull();
  });

  it('describes a module until it has answer history', () => {
    const { module2 } = showMenu();
    expect(module2.getByText(/Locate notes on the instrument/)).toBeDefined();
  });

  it('keeps Learn as a named button when it shows only its icon', () => {
    const { onLearn, module1 } = showMenu();
    fireEvent.click(within(module1.getByRole('article', { name: 'Treble Clef and Landmark Notes' })).getByRole('button', { name: 'Learn' }));
    expect(onLearn).toHaveBeenCalledWith('clave-sol');
  });

  it('opens only the suggested topic’s module on narrow screens', () => {
    save({ 'pauta-i': { best: 90, last: 90, date: '2026-10-01T10:00:00Z' } });
    showMenu();
    const open = ['foundations', 'fretboard', 'triads', 'sevenths', 'reading']
      .filter(id => !document.getElementById(`module-content-${id}`)!.hidden);
    expect(open).toEqual(['foundations']);
  });

  it('collapses finished modules on narrow screens and remembers the choice', () => {
    save(Object.fromEntries(COURSE_MODULES[0].games.map(id => [id, { best: 90, last: 90, date: '2026-10-01T10:00:00Z' }])));
    const { module1 } = showMenu();
    const toggle = module1.getByRole('button', { name: /Show 9 topics/ });
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    expect(document.getElementById('module-content-foundations')!.hidden).toBe(true);
    fireEvent.click(toggle);
    expect(document.getElementById('module-content-foundations')!.hidden).toBe(false);
    expect(JSON.parse(localStorage.getItem('musicgame.modules')!).foundations).toBe(true);
  });

  it('remembers only the modules opened or closed, so the next suggested one still opens', () => {
    localStorage.setItem('musicgame.modules', JSON.stringify({ triads: true }));
    fireEvent.click(showMenu().module2.getByRole('button', { name: /Show \d+ topics/ }));
    expect(JSON.parse(localStorage.getItem('musicgame.modules')!)).toEqual({ triads: true, fretboard: true });
    cleanup();
    // With Modules 1 and 2 played, the suggestion is a reading topic: its module opens, though the learner never touched it.
    save(Object.fromEntries(COURSE_MODULES.slice(0, 2).flatMap(m => m.games).map(id => [id, { best: 90, last: 90, date: '2026-10-01T10:00:00Z' }])));
    showMenu();
    expect(document.getElementById('module-content-reading')!.hidden).toBe(false);
    expect(document.getElementById('module-content-sevenths')!.hidden).toBe(true);
  });

  it('opens every module without toggles at two-pane widths', () => {
    twoPane();
    save(Object.fromEntries(COURSE_MODULES[0].games.map(id => [id, { best: 90, last: 90, date: '2026-10-01T10:00:00Z' }])));
    localStorage.setItem('musicgame.modules', JSON.stringify({ fretboard: false }));
    showMenu();
    expect(screen.queryByRole('button', { name: /Show|Hide topics/ })).toBeNull();
    for (const id of ['foundations', 'fretboard', 'triads', 'sevenths', 'reading']) {
      expect(document.getElementById(`module-content-${id}`)!.hidden).toBe(false);
    }
  });

  it('names Learn and Practice in Portuguese, next to the longest topic title', () => {
    twoPane();
    const { card } = showMenu('pt');
    const module4 = card('Tétrades e aplicação harmônica');
    const topic = within(module4.getByRole('article', { name: 'Tétrades com Fundamental nas Cordas 6, 5 e 4' }));
    expect(topic.getByRole('button', { name: 'Aprender' })).toBeDefined();
    expect(topic.getByRole('button', { name: 'Praticar' })).toBeDefined();
  });
});

describe('review entry on module cards', () => {
  it('is hidden without answer history', () => {
    showMenu();
    expect(screen.queryByRole('button', { name: /Review weak spots/ })).toBeNull();
    expect(screen.queryByText(/\d+ due$/)).toBeNull();
  });

  it('opens a module review with the number of due questions and marks the module', () => {
    recordAttempt('clave-sol', 'b/4', 'wrong', 900);
    recordAttempt('notacao-alfabetica', 'D-true', 'timeout', 900);
    const { onReview, module1, module2 } = showMenu();
    expect(module1.getByText('2 due')).toBeDefined();
    fireEvent.click(module1.getByRole('button', { name: 'Review weak spots · 2' }));
    expect(onReview).toHaveBeenCalledWith('foundations');
    expect(module2.queryByRole('button', { name: /Review weak spots/ })).toBeNull();
    expect(module2.queryByText(/due$/)).toBeNull();
  });

  it('says when the next review comes due while nothing is due', () => {
    recordAttempt('notas-braco', 'board-0:3', 'correct', 900);
    const { module2 } = showMenu();
    expect(module2.queryByRole('button', { name: /Review weak spots/ })).toBeNull();
    expect(module2.getByText('Nothing to review today')).toBeDefined();
    expect(module2.getByText('Next review tomorrow')).toBeDefined();
  });

  it('counts the days to the next review', () => {
    // Right yesterday and, when it came due, right again today: box 3.
    recordAttempt('oitavas', 'octave-5:3', 'correct', 900, Date.now() - 86_400_000);
    recordAttempt('oitavas', 'octave-5:3', 'correct', 900);
    const { module2 } = showMenu('pt');
    expect(module2.getByText('Nada para revisar hoje')).toBeDefined();
    expect(module2.getByText('Próxima revisão em 3 dias')).toBeDefined();
  });
});

describe('header', () => {
  it('opens the exercises, reference, stats and tuner', () => {
    localStorage.setItem('musicgame.settings', JSON.stringify({ language: 'en' }));
    const onNavigate = vi.fn();
    render(<SettingsProvider><Menu onPlay={() => {}} onLearn={() => {}} onReview={() => {}} onNavigate={onNavigate} /></SettingsProvider>);
    fireEvent.click(screen.getByRole('button', { name: 'Exercises and warm-ups' }));
    fireEvent.click(screen.getByRole('button', { name: 'Reference: notes, chords and arpeggios' }));
    fireEvent.click(screen.getByRole('button', { name: 'Stats' }));
    fireEvent.click(screen.getByRole('button', { name: 'Tuner' }));
    expect(onNavigate.mock.calls).toEqual([['practice'], ['reference'], ['stats'], ['tuner']]);
  });
});

describe('review counts while answer history is checked', () => {
  it('holds back review until the history has been sorted', () => {
    localStorage.setItem('musicgame.settings', JSON.stringify({ language: 'en' }));
    recordAttempt('notacao-alfabetica', 'D-true', 'wrong', 900);
    setAskedTest(null);
    const menu = <SettingsProvider><Menu onPlay={() => {}} onLearn={() => {}} onReview={() => {}} onNavigate={() => {}} /></SettingsProvider>;
    const { rerender } = render(menu);
    const module1 = () => within(screen.getByRole('region', { name: 'First notes on the staff and the guitar' }));
    expect(module1().queryByRole('button', { name: /Review weak spots/ })).toBeNull();
    setAskedTest(() => true);
    rerender(<SettingsProvider><Menu onPlay={() => {}} onLearn={() => {}} onReview={() => {}} onNavigate={() => {}} /></SettingsProvider>);
    expect(module1().getByRole('button', { name: 'Review weak spots · 1' })).toBeDefined();
  });
});
