import { fireEvent, render, screen } from '@testing-library/react';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { TWO_PANE } from '../../hooks/useMediaQuery';
import { SettingsProvider } from '../../SettingsContext';
import { lineLayout } from '../../components/notation';
import type { RhythmLine } from '../../music/timing';
import { cellName } from '../../test/neck';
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

/** Plays one question alone in the stage. */
function play(gameId: 'acidentes-compasso' | 'armaduras', question: FretboardQuestion) {
  localStorage.setItem('musicgame.settings', JSON.stringify({ language: 'en', notation: 'letter', advanceMode: 'manual', difficulty: 'none' }));
  render(<SettingsProvider><FretboardQuiz gameId={gameId} onExit={() => {}} createDeck={() => [question]} /></SettingsProvider>);
}
const written = () => [...document.querySelectorAll('.stage .vis .vex-stave svg text')].map(t => t.textContent);
const signatureSigns = () => [...document.querySelectorAll('.stage .vis .vf-keysignature')].map(g => g.querySelectorAll('path').length);

describe('a line with a key in the two-pane stage', () => {
  const lines = createQuestionPool('acidentes-compasso', 'en', 'letter');

  it('writes the names under a tapped line once it is answered, in the same place', () => {
    const question = lines.find(q => q.id.startsWith('tap-G-'))!;
    play('acidentes-compasso', question);
    expect(signatureSigns()[0]).toBe(1);
    expect(written()).toEqual([]);
    const before = stageDrawing();
    if (question.answer.kind !== 'board' || question.feedbackVisual?.kind !== 'rhythm') throw new Error('expected a line to tap');
    fireEvent.click(screen.getByRole('button', { name: cellName(question.answer.accepts[0]) }));
    expect(written()).toEqual(question.feedbackVisual.names);
    expect(signatureSigns()[0]).toBe(1);
    expect(stageDrawing()).toEqual(before);
  });

  it('draws the missing sign without moving the line, at any width', () => {
    const question = lines.find(q => q.id === 'sign-C-q.q.q.q_h.h-a4.g#4.a4.b4.g#4.a4-5')!;
    play('acidentes-compasso', question);
    const before = stageDrawing();
    answer(question);
    expect(stageDrawing()).toEqual(before);
    for (const { id, answer: a, feedbackVisual } of lines.filter(q => q.id.startsWith('sign-'))) {
      if (a.kind !== 'choice' || a.visual.kind !== 'rhythm' || feedbackVisual?.kind !== 'rhythm') throw new Error('expected a line');
      for (let available = 300; available <= 900; available += 10) {
        const layout = (line: RhythmLine) => lineLayout(line, { available, tab: false, counts: true });
        expect(layout(a.visual.line), `${id} at ${available}`).toEqual(layout(feedbackVisual.line));
      }
    }
  });

  it('draws the signature with a note asked under it', () => {
    const question = createQuestionPool('armaduras', 'en', 'letter').find(q => q.id.startsWith('real-A-'))!;
    play('armaduras', question);
    expect(signatureSigns()).toEqual([3]);
  });
});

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
