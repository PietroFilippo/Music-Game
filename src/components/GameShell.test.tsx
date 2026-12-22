import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import App from '../App';
import { DeckQuiz } from '../games/DeckQuiz';
import { fretboardRound } from '../games/fretboard/FretboardQuiz';
import { ModuleOneGame } from '../games/module-one/ModuleOneGame';
import { createQuestionDeck, createQuestionPool as createModuleOnePool } from '../games/module-one/questions';
import { createQuestionPool as createSeventhPool } from '../games/module-four/questions';
import { createQuestionPool } from '../games/module-two/questions';
import { t } from '../i18n';
import type { FretboardQuestion } from '../games/fretboard/model';
import type { FretPosition } from '../music/guitar';
import type { QuizItem } from '../review/registry';
import { SettingsProvider } from '../SettingsContext';
import { writeStored } from '../store/storage';
import { cellName } from '../test/neck';
import { QuizNavContext } from './QuizNav';

// Notation rendering is exercised in the browser; these tests cover the quiz shell.
vi.mock('./Staff', () => ({ Staff: () => <div>Staff diagram</div> }));
vi.mock('./GuitarTab', () => ({ GuitarTab: () => <div>Guitar tab</div> }));
vi.mock('./StaffDiagram', () => ({ StaffDiagram: () => <div>Staff diagram</div> }));
vi.mock('./MeasureNotation', () => ({ MeasureNotation: () => <div>Measure notation</div> }));
vi.mock('../audio/sound', () => ({ playNotes: () => {}, playEffect: () => {}, stopPlayback: () => {} }));

const proto = Element.prototype as Partial<Element>;
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  delete proto.scrollIntoView;
});

function useSettings(settings: Record<string, unknown>) {
  localStorage.setItem('musicgame.settings', JSON.stringify({ language: 'en', notation: 'letter', ...settings }));
}

// jsdom has no matchMedia; this one matches the given queries.
function matchMedia(...matching: string[]) {
  vi.stubGlobal('matchMedia', (media: string) => ({
    media, matches: matching.includes(media), addEventListener: () => {}, removeEventListener: () => {},
  }));
}

// Two "find the note on a string" rounds, answered by tapping the neck.
function neckRounds() {
  return createQuestionPool('notas-braco', 'en', 'letter').filter(q => q.answer.kind === 'board').slice(0, 2)
    .map((question): QuizItem => ({ gameId: 'notas-braco', question }));
}

function renderNeckRounds(items: QuizItem[]) {
  render(<SettingsProvider><DeckQuiz title="Neck" scoreAs={null} onExit={() => {}} render={fretboardRound}
    createDeck={() => items} /></SettingsProvider>);
}

const accepted = (item: QuizItem) => {
  if (item.question.answer.kind !== 'board') throw new Error('expected a neck question');
  return item.question.answer.accepts[0];
};

const choicesOf = (question: FretboardQuestion) => {
  if (question.answer.kind !== 'choice') throw new Error('expected choices');
  return question.answer;
};
const rightLabel = (question: FretboardQuestion) => {
  const { choices, correct } = choicesOf(question);
  return choices.find(c => c.value === correct)!.label;
};

describe('quiz keys', () => {
  it('skips the automatic wait with Enter or Space, once', () => {
    vi.useFakeTimers();
    vi.spyOn(Math, 'random').mockReturnValue(0.37);
    useSettings({ advanceMode: 'auto', autoAdvanceDelayMs: 2000 });
    const deck = createQuestionDeck('notacao-alfabetica', 'en', 'letter');
    const pressRightKey = (round: number) =>
      fireEvent.keyDown(window, { key: String(choicesOf(deck[round]).choices.findIndex(c => c.value === choicesOf(deck[round]).correct) + 1) });
    render(<SettingsProvider><ModuleOneGame id="notacao-alfabetica" onExit={() => {}} /></SettingsProvider>);
    pressRightKey(0);
    expect(screen.getByRole('status')).toBeDefined();
    fireEvent.keyDown(document.body, { key: 'Enter' });
    expect(screen.getByText('Round 2 of 10')).toBeDefined();
    expect(screen.queryByRole('status')).toBeNull();
    pressRightKey(1);
    fireEvent.keyDown(document.body, { key: ' ' });
    expect(screen.getByText('Round 3 of 10')).toBeDefined();
    // A held key does not skip: the next round waits.
    pressRightKey(2);
    fireEvent.keyDown(document.body, { key: 'Enter', repeat: true });
    expect(screen.getByText('Round 3 of 10')).toBeDefined();
    // The skipped waits are cancelled, not run later.
    act(() => vi.advanceTimersByTime(2000));
    expect(screen.getByText('Round 4 of 10')).toBeDefined();
    act(() => vi.advanceTimersByTime(5000));
    expect(screen.getByText('Round 4 of 10')).toBeDefined();
  });

  it('continues with Enter after a keyboard tap on the neck, but leaves Enter on Listen to Listen', () => {
    vi.useFakeTimers();
    useSettings({ advanceMode: 'auto', autoAdvanceDelayMs: 2000 });
    const items = neckRounds();
    renderNeckRounds(items);
    const cell = screen.getByRole('button', { name: cellName(accepted(items[0])) });
    cell.focus();
    fireEvent.keyDown(cell, { key: 'Enter' });
    // The press that answers does not also skip the feedback, nor does holding it down.
    expect(screen.getByRole('status').textContent).toContain('Correct!');
    fireEvent.keyDown(cell, { key: 'Enter', repeat: true });
    expect(screen.getByText('Round 1 of 2')).toBeDefined();
    const listen = screen.getByRole('button', { name: 'Listen' });
    listen.focus();
    fireEvent.keyDown(listen, { key: 'Enter' });
    expect(screen.getByText('Round 1 of 2')).toBeDefined();
    // The answered neck is disabled, so Enter on its cell goes to the quiz.
    cell.focus();
    fireEvent.keyDown(cell, { key: 'Enter' });
    expect(screen.getByText('Round 2 of 2')).toBeDefined();
  });

  it('shows the key hints only in the two-pane stage', () => {
    useSettings({ advanceMode: 'manual' });
    render(<SettingsProvider><ModuleOneGame id="notacao-alfabetica" onExit={() => {}} /></SettingsProvider>);
    expect(document.querySelector('.kbd')).toBeNull();
    expect(screen.queryByText(/to answer\.$/)).toBeNull();
  });
});

describe('feedback below 1000 px', () => {
  it('follows the question in the page, scrolls the verdict into view and focuses Continue', () => {
    useSettings({ advanceMode: 'manual' });
    const scrollIntoView = vi.fn();
    proto.scrollIntoView = scrollIntoView;
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({ top: 900, bottom: 1600 } as DOMRect);
    render(<SettingsProvider><ModuleOneGame id="notacao-alfabetica" onExit={() => {}} /></SettingsProvider>);
    fireEvent.click(within(screen.getByRole('main')).getAllByRole('button')[0]);
    const feedback = screen.getByRole('region', { name: 'Answer feedback' });
    const main = screen.getByRole('main');
    expect(main.contains(feedback)).toBe(false);
    expect(main.compareDocumentPosition(feedback) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(feedback.closest('[role="dialog"], [aria-modal]')).toBeNull();
    expect(scrollIntoView).toHaveBeenCalledWith({ block: 'start', behavior: 'smooth' });
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Continue' }));
  });

  it('scrolls without animation under reduced motion, and not at all when the feedback is in view', () => {
    useSettings({ advanceMode: 'manual' });
    matchMedia('(prefers-reduced-motion: reduce)');
    const scrollIntoView = vi.fn();
    proto.scrollIntoView = scrollIntoView;
    const box = vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({ top: 900, bottom: 1600 } as DOMRect);
    render(<SettingsProvider><ModuleOneGame id="notacao-alfabetica" onExit={() => {}} /></SettingsProvider>);
    fireEvent.click(within(screen.getByRole('main')).getAllByRole('button')[0]);
    expect(scrollIntoView).toHaveBeenCalledWith({ block: 'start', behavior: 'auto' });
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
    scrollIntoView.mockClear();
    box.mockReturnValue({ top: 300, bottom: 600 } as DOMRect);
    fireEvent.click(within(screen.getByRole('main')).getAllByRole('button')[0]);
    expect(screen.getByRole('status')).toBeDefined();
    expect(scrollIntoView).not.toHaveBeenCalled();
  });
});

describe('the two-pane stage from 1000 px', () => {
  it('puts the answers in one column with number keys and the feedback in the same column', () => {
    useSettings({ advanceMode: 'manual' });
    matchMedia('(min-width: 1000px)');
    vi.spyOn(Math, 'random').mockReturnValue(0.37);
    const question = createQuestionDeck('notacao-alfabetica', 'en', 'letter')[0];
    render(<SettingsProvider><ModuleOneGame id="notacao-alfabetica" onExit={() => {}} /></SettingsProvider>);
    const stage = screen.getByRole('main');
    expect(stage.className).toBe('stage');
    expect([...stage.querySelectorAll('.answers-col .kbd')].map(k => k.textContent))
      .toEqual(choicesOf(question).choices.map((_, i) => String(i + 1)));
    expect(within(stage).getByText(`Press 1–${choicesOf(question).choices.length} to answer.`)).toBeDefined();
    fireEvent.click(within(stage).getByRole('button', { name: rightLabel(question) }));
    expect(within(stage).getByRole('status').textContent).toContain('Correct!');
    // The answers stay above the verdict, the right one marked.
    expect(within(stage).getByRole('button', { name: rightLabel(question) }).className).toContain('answer-ok');
    const next = within(stage).getByRole('button', { name: 'Continue' });
    expect(document.activeElement).toBe(next);
    fireEvent.click(next);
    expect(screen.getByText('Round 2 of 10')).toBeDefined();
  });

  it('draws the solution on the question’s own neck instead of a second one', () => {
    useSettings({ advanceMode: 'manual' });
    matchMedia('(min-width: 1000px)');
    const items = neckRounds();
    renderNeckRounds(items);
    expect(screen.getByText('Tap the position on the neck. Arrow keys move, Enter selects.')).toBeDefined();
    const target = accepted(items[0]);
    fireEvent.click(screen.getByRole('button', { name: cellName({ ...target, fret: target.fret === 0 ? 1 : target.fret - 1 }) }));
    expect(screen.getByRole('status').textContent).toContain('Let’s review');
    expect(document.querySelectorAll('svg.fretboard')).toHaveLength(1);
    const neck = screen.getByRole('group', { name: 'Guitar fretboard: choose a position' });
    expect(neck.getAttribute('aria-disabled')).toBe('true');
    expect(within(neck).getByText('✗')).toBeDefined();
    for (const marker of items[0].question.reveal!.markers ?? []) expect(within(neck).getAllByText(marker.label!).length).toBeGreaterThan(0);
  });
});

describe('keyboard and screen readers', () => {
  it('moves the focus to the question, to Continue, to the next question and to the results', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.37);
    useSettings({ advanceMode: 'manual' });
    const deck = createQuestionDeck('notacao-alfabetica', 'en', 'letter');
    render(<SettingsProvider><ModuleOneGame id="notacao-alfabetica" onExit={() => {}} /></SettingsProvider>);
    deck.forEach((question, i) => {
      expect(document.activeElement?.className).toBe('question-prompt');
      expect(document.activeElement?.textContent).toBe(question.prompt);
      fireEvent.click(screen.getByRole('button', { name: rightLabel(question) }));
      const next = screen.getByRole('button', { name: 'Continue' });
      expect(document.activeElement).toBe(next);
      // The round just answered counts at once.
      expect(screen.getByRole('img', { name: `Correct: ${i + 1}` })).toBeDefined();
      // Holding down the Enter that answered does not press Continue; a new press does.
      expect(fireEvent.keyDown(next, { key: 'Enter', repeat: true })).toBe(false);
      expect(fireEvent.keyDown(next, { key: 'Enter' })).toBe(true);
      fireEvent.click(next);
    });
    expect(document.activeElement).toBe(screen.getByRole('heading', { name: 'Game complete!' }));
  });

  it('keeps the arrow keys on a neck that is answered on again, and announces the new question', () => {
    vi.useFakeTimers();
    matchMedia('(min-width: 1000px)');
    useSettings({ advanceMode: 'auto', autoAdvanceDelayMs: 1000 });
    const items = neckRounds();
    renderNeckRounds(items);
    // Tab goes from the question to the neck, though it is drawn on the left.
    const prompt = document.querySelector('.question-prompt')!;
    expect(prompt.compareDocumentPosition(document.querySelector('svg.fretboard')!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    const target = accepted(items[0]);
    const cell = screen.getByRole('button', { name: cellName(target) });
    cell.focus();
    fireEvent.keyDown(cell, { key: 'Enter' });
    act(() => vi.advanceTimersByTime(1000));
    expect(screen.getByText('Round 2 of 2')).toBeDefined();
    expect(document.activeElement).toBe(screen.getByRole('button', { name: cellName(target) }));
    expect(document.querySelector('[aria-live="polite"]')!.textContent).toBe(items[1].question.prompt);
    fireEvent.keyDown(document.activeElement!, { key: target.fret === 12 ? 'ArrowLeft' : 'ArrowRight' });
    expect(document.activeElement)
      .toBe(screen.getByRole('button', { name: cellName({ ...target, fret: target.fret === 12 ? 11 : target.fret + 1 }) }));
  });

  it('leaves the focus on a control of the top bar when a round starts', () => {
    vi.useFakeTimers();
    vi.spyOn(Math, 'random').mockReturnValue(0.37);
    useSettings({ advanceMode: 'auto', autoAdvanceDelayMs: 1000 });
    const [question] = createQuestionDeck('notacao-alfabetica', 'en', 'letter');
    render(<SettingsProvider><ModuleOneGame id="notacao-alfabetica" onExit={() => {}} /></SettingsProvider>);
    fireEvent.click(screen.getByRole('button', { name: rightLabel(question) }));
    const settings = screen.getByRole('button', { name: 'Settings' });
    settings.focus();
    act(() => vi.advanceTimersByTime(1000));
    expect(screen.getByText('Round 2 of 10')).toBeDefined();
    expect(document.activeElement).toBe(settings);
  });
});

describe('results', () => {
  function playNoteNames(wrongRound?: number) {
    vi.spyOn(Math, 'random').mockReturnValue(0.37);
    useSettings({ advanceMode: 'manual' });
    const deck = createQuestionDeck('notacao-alfabetica', 'en', 'letter');
    return {
      play: () => deck.forEach((question, i) => {
        const { choices, correct } = choicesOf(question);
        const pick = choices.find(c => (c.value === correct) !== (i === wrongRound))!;
        fireEvent.click(screen.getByRole('button', { name: pick.label }));
        fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
      }),
    };
  }

  it('offers the lesson and, after a perfect score, the topic up next', () => {
    const { play } = playNoteNames();
    const learn = vi.fn();
    const open = vi.fn();
    const upNext = vi.fn(() => ({ id: 'clave-sol' as const, lesson: false, open }));
    render(<QuizNavContext.Provider value={{ learn, upNext }}>
      <SettingsProvider><ModuleOneGame id="notacao-alfabetica" onExit={() => {}} /></SettingsProvider>
    </QuizNavContext.Provider>);
    play();
    expect(screen.getByRole('heading', { name: 'Game complete!' })).toBeDefined();
    expect(screen.getByRole('heading', { name: 'Every answer right!' })).toBeDefined();
    fireEvent.click(screen.getByRole('button', { name: 'Lesson' }));
    expect(learn).toHaveBeenCalledOnce();
    fireEvent.click(screen.getByRole('button', { name: 'Up next: Treble Clef and Landmark Notes' }));
    expect(open).toHaveBeenCalledOnce();
  });

  it('suggests no other topic after a miss, and no lesson where none is given', () => {
    const { play } = playNoteNames(4);
    const upNext = vi.fn(() => null);
    render(<QuizNavContext.Provider value={{ upNext }}>
      <SettingsProvider><ModuleOneGame id="notacao-alfabetica" onExit={() => {}} /></SettingsProvider>
    </QuizNavContext.Provider>);
    play();
    expect(screen.getByText('To review (1)')).toBeDefined();
    expect(screen.getByRole('listitem').textContent).toContain('Your answer');
    expect(screen.queryByRole('button', { name: /Up next/ })).toBeNull();
    expect(upNext).not.toHaveBeenCalled();
    expect(screen.queryByRole('button', { name: 'Lesson' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Review this one' })).toBeDefined();
  });

  it('says which figure a missed question was about, and any place that was right on a string', () => {
    const figure = createModuleOnePool('nome-figuras', 'en', 'letter').find(q => q.id === 'half')!;
    expect(fretboardRound({ question: figure }).describe(undefined, (key, vars) => t(key, 'en', vars), 'en').asked).toBe('A hollow notehead with a stem');

    const whole = createModuleOnePool('cordas-afinacao', 'en', 'letter').find(q => q.answer.kind === 'board' && q.answer.accepts.length === 13)!;
    renderNeckRounds([{ gameId: 'cordas-afinacao', question: whole }]);
    const string = (whole.answer as { accepts: FretPosition[] }).accepts[0].string;
    fireEvent.click(screen.getByRole('button', { name: cellName({ string: (string + 1) % 6, fret: 0 }) }));
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
    expect(screen.getByRole('listitem').textContent).toContain(`Any position on string ${string + 1}`);
  });

  it('says which marked positions a missed question was about, on a neck to read or to tap', () => {
    const asked = (item: QuizItem) => fretboardRound(item).describe(undefined, (key, vars) => t(key, 'en', vars), 'en').asked;
    const arpeggio = createSeventhPool('arpejos-tetrades', 'en', 'letter').find(q => q.id.startsWith('degree-'))!;
    expect(asked({ gameId: 'arpejos-tetrades', question: arpeggio })!.split(' · ')).toHaveLength(5);
    const tap = createSeventhPool('arpejos-tetrades', 'en', 'letter')
      .find(q => q.answer.kind === 'board' && !q.answer.visual && q.answer.board.markers?.length === 1)!;
    expect(asked({ gameId: 'arpejos-tetrades', question: tap })).toMatch(/^String \d, (open|fret \d+) \(R\)$/);
    const [find] = neckRounds();
    expect(asked(find)).toBeUndefined();
  });

  it('opens a replay of the missed questions at the top of the page', () => {
    const { play } = playNoteNames(4);
    render(<SettingsProvider><ModuleOneGame id="notacao-alfabetica" onExit={() => {}} /></SettingsProvider>);
    play();
    const scrollTo = vi.mocked(window.scrollTo);
    scrollTo.mockClear();
    fireEvent.click(screen.getByRole('button', { name: 'Review this one' }));
    expect(scrollTo).toHaveBeenCalledWith(0, 0);
    expect(document.activeElement?.className).toBe('question-prompt');
  });

  it('says when the score or the answers could not be saved', () => {
    const { play } = playNoteNames();
    const full = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new DOMException('full', 'QuotaExceededError'); });
    render(<SettingsProvider><ModuleOneGame id="notacao-alfabetica" onExit={() => {}} /></SettingsProvider>);
    play();
    expect(screen.getByRole('alert').textContent).toContain('Not everything could be saved');
    full.mockRestore();
    writeStored('musicgame.scores', {});
    writeStored('musicgame.attempts', {});
  });

  it('opens the topic’s lesson, or the next topic, from the app', async () => {
    const { play } = playNoteNames();
    render(<App />);
    fireEvent.click(within(screen.getByRole('article', { name: 'Note Names' })).getByRole('button', { name: 'Practice' }));
    expect(await screen.findByText('Round 1 of 10', {}, { timeout: 5000 })).toBeDefined();
    play();
    // Nothing else is played yet, so the next topic starts with its lesson.
    expect(screen.getByRole('button', { name: 'Up next: From Sound to Paper' })).toBeDefined();
    fireEvent.click(screen.getByRole('button', { name: 'Lesson' }));
    expect(await screen.findByRole('navigation', { name: 'Steps' }, { timeout: 5000 })).toBeDefined();
    expect(screen.getByText(/^Step 1 of/)).toBeDefined();
    expect(screen.getByRole('heading', { level: 1, name: 'Note Names' })).toBeDefined();
  });
});
