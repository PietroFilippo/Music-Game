import { StrictMode } from 'react';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { SettingsProvider } from '../../SettingsContext';
import { getAttempts } from '../../store/attempts';
import { getScore } from '../../store/scores';
import { cellName } from '../../test/neck';
import type { FretboardQuestion } from '../fretboard/model';
import { describeStaffNote } from '../../music/staff-place';
import { spokenCounts } from '../../music/timing';
import { act } from '@testing-library/react';
import { TWO_PANE } from '../../hooks/useMediaQuery';
import { ModuleFiveGame } from './ModuleFiveGame';
import { createQuestionDeck, MODULE_FIVE_IDS, type ModuleFiveId } from './questions';

// Notation rendering is exercised in the browser; these tests cover gameplay and what each drawing is asked for.
vi.mock('../../components/Staff', () => ({
  Staff: ({ noteVexKey, ottava, clef, signature, label }: { noteVexKey?: string; ottava?: boolean; clef?: string; signature?: string; label?: string }) =>
    <div role="img" aria-label={label ?? 'Staff'}>{`Staff ${noteVexKey}${ottava ? ' 8va' : ''}${clef === 'treble8' ? ' clef 8' : ''}${signature ? ` key ${signature}` : ''}`}</div>,
}));
vi.mock('../../components/GuitarTab', () => ({ GuitarTab: () => <div>Guitar tab</div> }));
vi.mock('../../components/MeasureNotation', () => ({
  MeasureNotation: ({ label, tab = true, highlightIndex, counts, placeholder, line, names }: {
    label: string; tab?: boolean; highlightIndex?: number; counts?: boolean; placeholder?: number; line?: { key?: string }; names?: readonly string[];
  }) => <div role="img" aria-label={label}>
    {`Measure ${tab ? 'with tab' : 'staff only'}, ringed ${highlightIndex}${counts ? ', with counts' : ''}${placeholder === undefined ? '' : `, box ${placeholder}`}${line?.key ? `, key ${line.key}` : ''}${names ? `, named ${names.join(' ')}` : ''}`}
  </div>,
  RhythmChoice: ({ line }: { line: { measures: { duration: string; rest?: boolean }[][] } }) =>
    <div className="choice-drawing">{`Drawn ${line.measures.flat().map(e => `${e.duration}${e.rest ? 'r' : ''}`).join(' ')}`}</div>,
}));
const playNotes = vi.fn();
const playTimed = vi.fn();
const stopPlayback = vi.fn();
vi.mock('../../audio/sound', () => ({
  playNotes: (...args: unknown[]) => playNotes(...args), playTimed: (...args: unknown[]) => playTimed(...args), playEffect: () => {},
  stopPlayback: () => stopPlayback(),
}));

function answerCorrectly(question: FretboardQuestion) {
  const { answer } = question;
  if (answer.kind === 'choice') {
    const right = answer.choices.find(c => c.value === answer.correct)!;
    fireEvent.click(screen.getByRole('button', { name: right.label }));
  } else {
    fireEvent.click(screen.getByRole('button', { name: cellName(answer.accepts[0]) }));
  }
}

const continueQuiz = () => fireEvent.click(screen.getByRole('button', { name: 'Continue' }));

function startGame(id: ModuleFiveId, random = 0.37, settings: object = {}) {
  vi.spyOn(Math, 'random').mockReturnValue(random);
  localStorage.setItem('musicgame.settings', JSON.stringify({ language: 'en', notation: 'letter', advanceMode: 'manual', ...settings }));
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
    const [played, clicks] = playTimed.mock.calls[0] as [{ midi: number; start: number; length: number }[], unknown[]];
    expect(clicks).toEqual([]);
    played.forEach((n, i) => {
      expect(n.midi).toBe(question.sound!.rhythm!.notes[i].midi);
      expect(n.start).toBeCloseTo(i * 0.6);
      expect(n.length).toBeCloseTo(0.6);
    });
    expect(question.sound!.rhythm!.notes).toHaveLength(4);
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

  it('asks a rest question on the measure alone, with more time, then shows its counts instead of a neck', () => {
    const deck = startGame('pausas', 0.37, { difficulty: 'easy' });
    const question = playUntil(deck, q => q.id.startsWith('count-'));
    if (question.answer.kind !== 'choice' || question.answer.visual.kind !== 'rhythm') throw new Error('expected a rhythm question');
    // Reading four count lines gets twice the easy 15 s.
    expect(screen.getByRole('timer').getAttribute('aria-label')).toBe('30 seconds left');
    expect(screen.getByRole('img', { name: question.answer.visual.label }).textContent).toBe('Measure staff only, ringed undefined');
    expect(document.querySelectorAll('svg.fretboard')).toHaveLength(0);
    // Each count line keeps its written form as its name (voice control says what it sees);
    // screen readers also hear it with its silent beats named.
    for (const c of question.answer.choices) {
      expect(screen.getByRole('button', { name: c.label, description: c.spoken })).toBeDefined();
      expect(c.spoken).toMatch(/silent|^1, 2, 3, 4/);
    }
    answerCorrectly(question);
    // The explanation's count line is spoken too: written for the eye, said for the ear.
    const explanation = document.querySelector('.feedback-explanation')!;
    expect(explanation.querySelector('[aria-hidden="true"]')!.textContent).toBe(question.explanation);
    expect(explanation.querySelector('.visually-hidden')!.textContent).toBe(question.explanationSpoken);
    expect(question.explanationSpoken).not.toMatch(/\(\d\)/);
    // No neck after answering either, and the measure is drawn once: in the feedback, with its counts.
    expect(document.querySelectorAll('svg.fretboard')).toHaveLength(0);
    expect(screen.queryByText('Tab and staff')).toBeNull();
    expect(screen.queryByRole('img', { name: question.answer.visual.label })).toBeNull();
    expect(screen.getAllByText(/^Measure /)).toHaveLength(1);
    const feedback = question.feedbackVisual!;
    if (feedback.kind !== 'rhythm') throw new Error('expected a rhythm feedback');
    expect(screen.getByRole('img', { name: feedback.label }).textContent).toBe('Measure staff only, ringed undefined, with counts');
    expect(feedback.label).toContain(`Counts written below: ${spokenCounts(question.answer.correct, 'en')}.`);
    // Listen counts in a measure of clicks, then plays the rhythm at 80 quarter notes a minute, clicking every beat.
    playTimed.mockClear();
    fireEvent.click(screen.getByRole('button', { name: 'Listen' }));
    const [notes, clicks] = playTimed.mock.calls[0] as [{ midi: number; start: number; length: number }[], { start: number; level: number }[]];
    expect(notes.map(n => n.midi)).toEqual(question.sound!.rhythm!.notes.map(n => n.midi));
    expect(notes.map(n => n.start)).toEqual(question.sound!.rhythm!.notes.map(n => (n.start / 48) * 0.75));
    expect(Math.min(...notes.map(n => n.start))).toBeGreaterThanOrEqual(4 * 0.75);
    expect(clicks.map(c => c.start)).toEqual(Array.from({ length: clicks.length }, (_, i) => i * 0.75));
    expect(clicks.slice(0, 5).map(c => c.level)).toEqual([2, 1, 1, 1, 2]);
    // Moving on stops whatever is still playing.
    stopPlayback.mockClear();
    continueQuiz();
    expect(stopPlayback).toHaveBeenCalled();
  });

  it('says a missed count line aloud with its silent beats', () => {
    const deck = startGame('pausas');
    const question = playUntil(deck, q => q.id.startsWith('count-'));
    if (question.answer.kind !== 'choice') throw new Error('expected a choice question');
    const { answer } = question;
    const right = answer.choices.find(c => c.value === answer.correct)!;
    const wrong = answer.choices.find(c => c.value !== answer.correct)!;
    fireEvent.click(screen.getByRole('button', { name: wrong.label }));
    const line = document.querySelector('.feedback-answer')!;
    expect(line.querySelector('[aria-hidden="true"]')!.textContent).toBe(`Answer: ${right.label}`);
    expect(line.querySelector('.visually-hidden')!.textContent).toBe(`Answer: ${right.spoken}`);
  });

  it('boxes the missing rest, then draws the rest ringed in the feedback', () => {
    const deck = startGame('pausas');
    const question = playUntil(deck, q => q.id.startsWith('complete-'));
    const { answer } = question;
    if (answer.kind !== 'choice' || answer.visual.kind !== 'rhythm') throw new Error('expected a rhythm question');
    const box = answer.visual.placeholder!;
    expect(screen.getByRole('img', { name: answer.visual.label }).textContent).toBe(`Measure staff only, ringed undefined, box ${box}`);
    expect(answer.visual.label).toContain('a dashed box with a question mark');
    const wrong = answer.choices.find(c => c.value !== answer.correct)!;
    fireEvent.click(screen.getByRole('button', { name: wrong.label }));
    expect(screen.getByRole('status').textContent).toContain('Let’s review');
    expect(screen.getByRole('status').textContent).toContain(answer.choices.find(c => c.value === answer.correct)!.label);
    expect(screen.getByRole('img', { name: question.feedbackVisual!.kind === 'rhythm' ? question.feedbackVisual!.label : '' }).textContent)
      .toBe(`Measure staff only, ringed ${box}, with counts`);
  });

  it('waits for Continue after a miss even when rounds advance by themselves', () => {
    vi.useFakeTimers();
    try {
      const deck = startGame('pausas', 0.37, { advanceMode: 'auto', autoAdvanceDelayMs: 900 });
      // A right answer still moves on by itself.
      const first = deck[0];
      answerCorrectly(first);
      act(() => vi.advanceTimersByTime(1000));
      expect(screen.getByText('Round 2 of 10')).toBeDefined();
      // A miss keeps its counts, explanation and Listen until Continue.
      const second = deck[1];
      if (second.answer.kind !== 'choice') throw new Error('expected a choice question');
      const wrong = second.answer.choices.find(c => c.value !== (second.answer as { correct: string }).correct)!;
      fireEvent.click(screen.getByRole('button', { name: wrong.label }));
      act(() => vi.advanceTimersByTime(5000));
      expect(screen.getByText('Round 2 of 10')).toBeDefined();
      expect(screen.getByRole('button', { name: 'Listen' })).toBeDefined();
      const next = screen.getByRole('button', { name: /^Continue/ });
      expect(next.className).not.toContain('auto-fill');
      expect(document.activeElement).toBe(next);
      fireEvent.click(next);
      expect(screen.getByText('Round 3 of 10')).toBeDefined();
    } finally {
      vi.useRealTimers();
    }
  });

  it('in two panes, swaps the counted measure in place of the question without a neck or a jump', () => {
    window.matchMedia = ((query: string) => ({
      matches: query === TWO_PANE, media: query, addEventListener: () => {}, removeEventListener: () => {},
    })) as unknown as typeof window.matchMedia;
    try {
      const deck = startGame('pausas');
      const question = deck[0];
      if (question.answer.kind !== 'choice' || question.answer.visual.kind !== 'rhythm') throw new Error('expected a rhythm question');
      const pane = () => document.querySelector('.stage .vis')!;
      const scale = () => (pane().querySelector('.stage-notation') as HTMLElement | null)?.style.getPropertyValue('--notation-scale');
      expect(pane().querySelector('.board-slot')).toBeNull();
      expect(pane().textContent).toContain('Measure staff only');
      const before = scale();
      answerCorrectly(question);
      // The feedback copy, with its counts, replaces the question in the visual pane; no neck, no second copy.
      expect(pane().textContent).toContain('with counts');
      expect(screen.getAllByText(/^Measure /)).toHaveLength(1);
      expect(document.querySelectorAll('svg.fretboard')).toHaveLength(0);
      expect(pane().querySelector('.board-slot')).toBeNull();
      expect(scale()).toBe(before);
    } finally {
      delete (window as { matchMedia?: unknown }).matchMedia;
    }
  });

  it('lets a listening question be heard before answering, and draws its four choices named in words', () => {
    const deck = startGame('colcheias', 0.37, { difficulty: 'easy' });
    const before = playUntil(deck, q => !q.id.startsWith('hear-'));
    // Other questions offer Listen only once answered.
    expect(screen.queryByRole('button', { name: /Listen/ })).toBeNull();
    expect(before.answer.kind).toBe('choice');
    const question = playUntil(deck.slice(deck.indexOf(before)), q => q.id.startsWith('hear-'));
    if (question.answer.kind !== 'choice' || question.answer.visual.kind !== 'listen') throw new Error('expected a listening question');
    const { answer } = question;
    // Four drawings to compare: 1.5 times the easy 15 s; and time to hear it twice, 6 s each with the count-in.
    expect(screen.getByRole('timer').getAttribute('aria-label')).toBe('35 seconds left');
    playTimed.mockClear();
    fireEvent.click(screen.getByRole('button', { name: 'Listen' }));
    const [notes, clicks] = playTimed.mock.calls[0] as [{ start: number }[], { start: number }[]];
    // A measure of clicks to count in, at 80 quarter notes a minute, then the rhythm.
    expect(Math.min(...notes.map(n => n.start))).toBeGreaterThanOrEqual(4 * 0.75);
    expect(clicks.slice(0, 4).map(c => c.start)).toEqual([0, 0.75, 1.5, 2.25]);
    // Each choice is a drawing, hidden from screen readers, and the button is named by the rhythm in words.
    const buttons = answer.choices.map(c => screen.getByRole('button', { name: c.label }));
    for (const [i, button] of buttons.entries()) {
      expect(button.querySelector('.answer-drawing')!.getAttribute('aria-hidden')).toBe('true');
      expect(button.textContent).toContain('Drawn');
      expect(button.textContent).not.toContain(answer.choices[i].label);
      expect(button.getAttribute('aria-keyshortcuts')).toBe(String(i + 1));
    }
    // The number keys still answer.
    fireEvent.keyDown(window, { key: String(answer.choices.findIndex(c => c.value === answer.correct) + 1) });
    expect(screen.getByRole('status').textContent).toContain('Correct!');
    // Stacked, the Listen panel stays where it was, so the drawings do not move; the feedback draws the rhythm with its
    // counts and has its own Listen, of the same name, above the explanation.
    const listens = screen.getAllByRole('button', { name: 'Listen' });
    expect(listens).toHaveLength(2);
    expect(listens[0].closest('.listen-panel')).not.toBeNull();
    const feedbackBody = document.querySelector('.feedback-body')!;
    expect(feedbackBody.querySelector('.feedback-listen')!.compareDocumentPosition(feedbackBody.querySelector('.feedback-explanation')!))
      .toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    // The green drawing shows the answer: no "Answer:" line repeats it.
    expect(document.querySelector('.feedback-answer')).toBeNull();
    const feedback = question.feedbackVisual!;
    if (feedback.kind !== 'rhythm') throw new Error('expected a rhythm feedback');
    expect(screen.getByRole('img', { name: feedback.label }).textContent).toBe('Measure staff only, ringed undefined, with counts');
    expect(buttons.every(b => b.isConnected && b.querySelector('.answer-drawing'))).toBe(true);
    expect(buttons.find((_, i) => answer.choices[i].value === answer.correct)!.className).toContain('answer-ok');
  });

  it('in two panes, puts Listen in the visual pane before answering and the counted rhythm there after', () => {
    window.matchMedia = ((query: string) => ({
      matches: query === TWO_PANE, media: query, addEventListener: () => {}, removeEventListener: () => {},
    })) as unknown as typeof window.matchMedia;
    try {
      const deck = startGame('colcheias');
      const question = playUntil(deck, q => q.id.startsWith('hear-'));
      const pane = () => document.querySelector('.stage .vis')!;
      expect(within(pane() as HTMLElement).getByRole('button', { name: 'Listen' })).toBeDefined();
      // The drawn choices sit in the column, one per row, with their number keys.
      expect(document.querySelector('.stage .col .answers.answers-col.answers-drawn')!.querySelectorAll('.answer-figure')).toHaveLength(4);
      answerCorrectly(question);
      // The counted rhythm takes the panel's place, with Listen under it; the feedback has Listen too.
      expect(pane().textContent).toContain('with counts');
      expect(pane().querySelector('.listen-panel')).toBeNull();
      expect(within(pane().querySelector('.listen-again') as HTMLElement).getByRole('button', { name: 'Listen' })).toBeDefined();
      expect(within(document.querySelector('.feedback-body') as HTMLElement).getByRole('button', { name: 'Listen' })).toBeDefined();
    } finally {
      delete (window as { matchMedia?: unknown }).matchMedia;
    }
  });

  it('in two panes, scrolls the feedback clear of the pinned Continue bar, never past the verdict', () => {
    window.matchMedia = ((query: string) => ({
      matches: query === TWO_PANE, media: query, addEventListener: () => {}, removeEventListener: () => {},
    })) as unknown as typeof window.matchMedia;
    // A 1280 × 800 window: the feedback section starts at 420 px, its body ends at 900, the bar is pinned at 720.
    const boxes: Record<string, { top: number; bottom: number }> = {
      'feedback-body': { top: 470, bottom: 900 }, 'continue-bar': { top: 720, bottom: 800 }, feedback: { top: 420, bottom: 900 },
    };
    const original = Element.prototype.getBoundingClientRect;
    Element.prototype.getBoundingClientRect = function rect(this: Element) {
      const box = Object.entries(boxes).find(([name]) => this.classList.contains(name))?.[1] ?? { top: 0, bottom: 0 };
      return { ...box, left: 0, right: 0, width: 0, height: box.bottom - box.top, x: 0, y: box.top, toJSON: () => box } as DOMRect;
    };
    const scrollBy = vi.fn();
    window.scrollBy = scrollBy as unknown as typeof window.scrollBy;
    try {
      // Rests too: every rhythm round's feedback is reachable, Listen first.
      for (const id of ['pausas', 'ponto-ligadura'] as const) {
        scrollBy.mockClear();
        const deck = startGame(id);
        answerCorrectly(deck[0]);
        // What the bar hides (900 − 720) and 12 px of air.
        expect(scrollBy).toHaveBeenCalledWith({ top: 192, behavior: 'smooth' });
        const body = document.querySelector('.feedback-body')!;
        expect(body.querySelector('.feedback-listen')!.compareDocumentPosition(body.querySelector('.feedback-explanation')!))
          .toBe(Node.DOCUMENT_POSITION_FOLLOWING);
        cleanup();
      }
      // A feedback taller than the window: it scrolls only until the verdict meets the top bar (420 − 56 − 12).
      boxes['feedback-body'].bottom = 1400;
      scrollBy.mockClear();
      const deck = startGame('colcheias');
      answerCorrectly(deck[0]);
      expect(scrollBy).toHaveBeenCalledWith({ top: 352, behavior: 'smooth' });
    } finally {
      Element.prototype.getBoundingClientRect = original;
      delete (window as { matchMedia?: unknown }).matchMedia;
    }
  });

  it('draws the key signature with every note asked under one, and again with its answer', () => {
    const deck = startGame('armaduras');
    let kinds = 0;
    for (const question of deck) {
      const { answer } = question;
      const visual = answer.kind === 'choice' || answer.visual ? answer.visual! : undefined;
      const key = visual?.kind === 'staff' || visual?.kind === 'signature' ? visual.signature : visual?.kind === 'rhythm' ? visual.line.key : undefined;
      expect(key, question.id).toBe(question.id.split('-')[1]);
      const drawings = () => screen.getAllByRole('img').map(el => el.textContent ?? '').filter(d => /^(Staff|Measure) /.test(d));
      expect(drawings(), question.id).toHaveLength(1);
      expect(drawings()[0]).toMatch(new RegExp(`key ${key}$`));
      answerCorrectly(question);
      // The tab and staff of a tapped note have the signature too, or its F would read as a natural.
      for (const drawing of drawings()) expect(drawing, question.id).toMatch(new RegExp(`key ${key}(, named .*)?$`));
      if (question.id.startsWith('tap-')) { kinds++; expect(drawings().length, question.id).toBeGreaterThan(1); }
      continueQuiz();
    }
    expect(kinds).toBeGreaterThan(0);
  });

  it.each(['acidentes-compasso', 'quinta-posicao'] as const)('names every note under the line once a %s question is answered', id => {
    const deck = startGame(id);
    let named = 0;
    for (const question of deck) {
      const asked = question.answer.visual;
      const feedback = question.feedbackVisual;
      if (asked?.kind === 'rhythm') expect(screen.getByRole('img', { name: asked.label }).textContent).not.toContain('named');
      answerCorrectly(question);
      if (feedback?.kind === 'rhythm' && feedback.names) {
        named++;
        expect(screen.getByRole('img', { name: feedback.label }).textContent, question.id).toMatch(new RegExp(`named ${feedback.names.join(' ')}$`));
      }
      continueQuiz();
    }
    expect(named).toBeGreaterThan(0);
  });

  it('keeps the extra reading time when missed rounds are reviewed again', () => {
    const deck = startGame('pausas', 0.37, { difficulty: 'easy' });
    for (const question of deck) {
      if (question.answer.kind !== 'choice') throw new Error('expected a choice question');
      const { answer } = question;
      const wrong = answer.choices.find(c => c.value !== answer.correct)!;
      fireEvent.click(screen.getByRole('button', { name: wrong.label }));
      continueQuiz();
    }
    fireEvent.click(screen.getByRole('button', { name: /^Review these/ }));
    // Questions with the same prompt share their time scale; the first one replayed is on screen.
    const reviewed = deck.find(q => screen.queryByText(q.prompt))!;
    expect(reviewed.timeScale ?? 1).toBeGreaterThan(1);
    expect(screen.getByRole('timer').getAttribute('aria-label')).toBe(`${Math.round(15 * reviewed.timeScale!)} seconds left`);
  });
});
