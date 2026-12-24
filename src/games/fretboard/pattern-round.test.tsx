import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { claimPlayback, playNotes } from '../../audio/sound';
import { TWO_PANE } from '../../hooks/useMediaQuery';
import { SettingsProvider } from '../../SettingsContext';
import { cellName } from '../../test/neck';
import { createQuestionPool } from '../module-six/questions';
import { FretboardQuiz } from './FretboardQuiz';
import type { QuizQuestion } from './model';

// Rounds about how a pattern is played: drawn as a chart, heard before answering, or answered on the neck. The staff is
// drawn in the browser; the loop player stands in, but takes its turn as the real one does.
vi.mock('../../practice/PatternStaff', () => ({ PatternStaff: () => null, PatternChoice: () => <span className="drawn-pattern" /> }));
const stops: ReturnType<typeof vi.fn>[] = [];
vi.mock('../../audio/loop', () => ({
  startLoop: () => {
    const stopped = vi.fn();
    const release = claimPlayback(() => { stopped(); release(); });
    stops.push(stopped);
    return { stop: () => { stopped(); release(); } };
  },
}));

const marks = createQuestionPool('articulacoes', 'en', 'letter');
const slurs = createQuestionPool('ligados-bends', 'en', 'letter');
const find = (pool: QuizQuestion[], id: string) => pool.find(q => q.id === id)!;

function play(...questions: QuizQuestion[]) {
  localStorage.setItem('musicgame.settings', JSON.stringify({ language: 'en', notation: 'letter', advanceMode: 'manual', difficulty: 'none' }));
  return render(<SettingsProvider><FretboardQuiz gameId="articulacoes" onExit={() => {}} createDeck={() => questions} /></SettingsProvider>);
}
const answer = (q: QuizQuestion) => {
  if (q.answer.kind !== 'choice') throw new Error('expected choices');
  const { choices, correct } = q.answer;
  fireEvent.click(screen.getByRole('button', { name: choices.find(c => c.value === correct)!.label }));
};
const click = (name: string | RegExp) => fireEvent.click(screen.getAllByRole('button', { name })[0]);
const wide = (on: boolean) => {
  window.matchMedia = ((query: string) => ({ matches: on && query === TWO_PANE, media: query, addEventListener: () => {}, removeEventListener: () => {} })) as unknown as typeof window.matchMedia;
};

describe('a round with a pattern', () => {
  beforeEach(() => { stops.length = 0; wide(false); });
  afterEach(() => { delete (window as { matchMedia?: unknown }).matchMedia; });

  it('is heard before it is answered, and stops for a new Listen, a new round or leaving', () => {
    const [first, second] = [find(marks, 'hear-tresillo'), find(marks, 'hear-kinds')];
    const { unmount } = play(first, second);
    // Four drawings, named by their marks.
    expect(document.querySelectorAll('.answer-figure .drawn-pattern')).toHaveLength(4);
    click('Listen');
    click('Listen');
    expect(stops.map(s => s.mock.calls.length)).toEqual([1, 0]);
    // Answering does not cut it short.
    answer(first);
    expect(stops[1]).not.toHaveBeenCalled();
    click(/^Continue/);
    expect(stops[1]).toHaveBeenCalledOnce();
    click('Listen');
    // Any other sound of the app that is listened to takes its place.
    playNotes([60]);
    expect(stops[2]).toHaveBeenCalledOnce();
    click('Listen');
    unmount();
    expect(stops[3]).toHaveBeenCalled();
  });

  it('is drawn once while it is asked, and again in the feedback when stacked', () => {
    const q = find(slurs, 'picks-answer');
    play(q);
    expect(document.querySelectorAll('.pattern')).toHaveLength(1);
    expect(document.querySelectorAll('.pattern-reach')).toHaveLength(0);
    answer(q);
    // With its letters now, beside the explanation.
    expect(document.querySelectorAll('.pattern')).toHaveLength(1);
    expect(document.querySelectorAll('.feedback .pattern-reach')).toHaveLength(2);
    expect(screen.getByRole('button', { name: 'Listen' })).toBeDefined();
  });

  it('replaces itself in the stage, at the same size', () => {
    wide(true);
    const q = find(slurs, 'picks-answer');
    play(q);
    const box = () => document.querySelector('.stage .vis .pattern-tab')!.getAttribute('viewBox');
    const before = box();
    answer(q);
    expect(box()).toBe(before);
    expect(document.querySelectorAll('.stage .vis .pattern-reach')).toHaveLength(2);
    expect(document.querySelectorAll('.pattern')).toHaveLength(1);
  });

  it('asks for the note of a bend on the neck, and takes it on any string', () => {
    const q = find(slurs, 'bend-blue-2');
    play(q);
    expect(screen.getByRole('img', { name: 'Tab' })).toBeDefined();
    // String 3, fret 7 bent a whole step is the E of string 2, fret 5.
    fireEvent.click(screen.getByRole('button', { name: cellName({ string: 1, fret: 5 }) }));
    expect(screen.getByText(/The arrow goes up to “full”/)).toBeDefined();
    expect(document.querySelector('.verdict-ok')).not.toBeNull();
  });

  it('tells a wrong pick what its own sign looks like', () => {
    const q = find(marks, 'mark-funk-2');
    play(q);
    click('Leave it out: a silence goes there');
    expect(screen.getByText(/In a chord diagram, an x over a string says not to play it/)).toBeDefined();
  });
});
