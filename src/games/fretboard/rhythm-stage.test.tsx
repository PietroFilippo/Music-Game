import { fireEvent, render, screen } from '@testing-library/react';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { TWO_PANE } from '../../hooks/useMediaQuery';
import { SettingsProvider } from '../../SettingsContext';
import { createQuestionPool } from '../module-five/questions';
import { FretboardQuiz } from './FretboardQuiz';
import type { FretboardQuestion } from './model';

vi.mock('../../audio/sound', () => ({ playNotes: () => {}, playTimed: () => {}, playEffect: () => {}, stopPlayback: () => {} }));

// The real VexFlow drawing in the two-pane stage. In a browser the box around a
// stage drawing is shrink-wrapped to it, so measuring that box after a
// one-measure round gives the next round only that drawing's width: here every
// such box reports 469 px, the width the browser measured.
const prototype = SVGElement.prototype as unknown as { getBBox?: () => DOMRect };
const originalBBox = prototype.getBBox;
const clientWidth = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'clientWidth');
beforeAll(() => {
  prototype.getBBox = function getBBox(this: SVGElement) {
    return { x: 0, y: 0, width: (this.textContent?.length ?? 1) * 7, height: 10 } as DOMRect;
  };
  Object.defineProperty(HTMLElement.prototype, 'clientWidth', {
    configurable: true,
    get(this: HTMLElement) { return this.classList.contains('stage-notation') ? 469 : 800; },
  });
  vi.stubGlobal('ResizeObserver', class {
    constructor(private readonly callback: ResizeObserverCallback) {}
    observe(el: Element) {
      this.callback([{ contentRect: { width: (el as HTMLElement).clientWidth } } as ResizeObserverEntry], this as unknown as ResizeObserver);
    }
    disconnect() {}
  });
  window.matchMedia = ((query: string) => ({
    matches: query === TWO_PANE, media: query, addEventListener: () => {}, removeEventListener: () => {},
  })) as unknown as typeof window.matchMedia;
  // A 1280 px window, as in the browser where the jump was seen: the stage pane is about 810 px wide.
  Object.defineProperty(window, 'innerWidth', { configurable: true, value: 1280 });
});
afterAll(() => {
  prototype.getBBox = originalBBox;
  if (clientWidth) Object.defineProperty(HTMLElement.prototype, 'clientWidth', clientWidth);
  vi.unstubAllGlobals();
  Object.defineProperty(window, 'innerWidth', { configurable: true, value: 1024 });
  delete (window as { matchMedia?: unknown }).matchMedia;
});
afterEach(() => localStorage.clear());

const pool = createQuestionPool('pausas', 'en', 'letter');
const oneMeasure = pool.find(q => q.id === 'beat-qr.h.q-2')!;
const twoMeasures = pool.find(q => q.id === 'complete-q.q.h_q.q.hr')!;

/** The drawing in the stage's visual pane: its size and the heights of its staves' top lines. */
function stageDrawing() {
  const svg = document.querySelector('.stage .vis svg')!;
  const tops = [...svg.querySelectorAll('.vf-stave')].map(s => Number(s.querySelector('path')!.getAttribute('d')!.match(/M[\d.]+ ([\d.]+)/)![1]));
  return { viewBox: svg.getAttribute('viewBox'), lines: new Set(tops).size };
}

function answer(question: FretboardQuestion) {
  if (question.answer.kind !== 'choice') throw new Error('expected a choice question');
  const { answer: a } = question;
  fireEvent.click(screen.getByRole('button', { name: a.choices.find(c => c.value === a.correct)!.label }));
}

describe('a line of measures in the two-pane stage', () => {
  it('keeps a two-measure round after a one-measure round on one line, before and after answering', () => {
    expect(oneMeasure).toBeDefined();
    localStorage.setItem('musicgame.settings', JSON.stringify({ language: 'en', notation: 'letter', advanceMode: 'manual', difficulty: 'none' }));
    render(<SettingsProvider><FretboardQuiz gameId="pausas" onExit={() => {}} createDeck={() => [oneMeasure, twoMeasures]} /></SettingsProvider>);
    expect(stageDrawing().lines).toBe(1);
    answer(oneMeasure);
    fireEvent.click(screen.getByRole('button', { name: /^Continue/ }));
    // The two measures share one line, laid out from the pane rather than the previous drawing's box.
    const question = stageDrawing();
    expect(question.lines).toBe(1);
    answer(twoMeasures);
    // The drawing with the counts replaces it in place, at the same size: nothing jumps.
    const feedback = stageDrawing();
    expect(feedback.lines).toBe(1);
    expect(feedback.viewBox).toBe(question.viewBox);
  });
});
