import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { LoopPlan } from '../audio/loop';
import { expectPlayable } from '../games/module-six/marked.fixtures';
import { placeBars } from '../practice/pattern';
import { SettingsProvider } from '../SettingsContext';
import { MarkLesson, MARKS_RIFF, SLURS_LICK, type MarkLessonId } from './module-six-marks';

// The staff over the tab needs a real layout engine; what is drawn on the tab is real.
vi.mock('../practice/PatternStaff', () => ({ PatternStaff: () => null }));
const plans: LoopPlan[] = [];
vi.mock('../audio/loop', () => ({ startLoop: (plan: LoopPlan) => { plans.push(plan); return { stop: () => {} }; } }));

function open(id: MarkLessonId, language: 'pt' | 'en') {
  localStorage.setItem('musicgame.settings', JSON.stringify({ language, notation: 'letter' }));
  render(<SettingsProvider><MarkLesson id={id} onExit={() => {}} onPractice={() => {}} /></SettingsProvider>);
  const go = (step: number) => fireEvent.click(screen.getByRole('button', { name: `${language === 'pt' ? 'Ir para o passo' : 'Go to step'} ${step}` }));
  const copy = () => document.querySelector('main .lesson-text')!.textContent!;
  const drawn = () => document.querySelector('main .lesson-visual')!;
  const listens = () => [...drawn().querySelectorAll<HTMLButtonElement>('.hear-button')];
  /** Plays every Listen of the step, and gives what each one sounds. */
  const heard = () => listens().map(button => { fireEvent.click(button); return plans.at(-1)!.voices; });
  return { go, copy, drawn, listens, heard };
}

describe.each(['pt', 'en'] as const)('the lessons on how a note is played, in %s', language => {
  it.each(['articulacoes', 'ligados-bends'] as const)('%s: six steps, each with a sign to see and hear', id => {
    const { go, copy, drawn, listens } = open(id, language);
    const headings = new Set<string>();
    for (let step = 1; step <= 6; step++) {
      go(step);
      headings.add(document.querySelector('main h2')!.textContent!);
      expect(copy().length).toBeGreaterThan(200);
      expect(copy()).not.toMatch(/—|undefined/);
      expect(drawn().querySelectorAll('.pattern').length, `step ${step}`).toBeGreaterThan(0);
      // A Listen for every drawing.
      expect(listens()).toHaveLength(drawn().querySelectorAll('.pattern').length);
      expect(new Set(listens().map(b => b.textContent)).size).toBe(listens().length);
    }
    expect(headings.size).toBe(6);
    expect(screen.getByRole('button', { name: language === 'pt' ? 'Praticar' : 'Practice' })).toBeDefined();
  });

  it('writes a staccato beside the shorter note and rest it sounds like', () => {
    const { go, heard } = open('articulacoes', language);
    go(2);
    const [dots, rests] = heard();
    expect(dots.map(v => [v.tick, v.ticks, v.midi])).toEqual([[0, 24, 57], [48, 24, 60], [96, 24, 62], [144, 24, 60]]);
    expect(rests.map(v => [v.tick, v.ticks, v.midi])).toEqual(dots.map(v => [v.tick, v.ticks, v.midi]));
  });

  it('lets the same notes stop at the next one, then ring over it', () => {
    const { go, heard } = open('articulacoes', language);
    go(5);
    const [held, ringing] = heard();
    expect(held.map(v => v.midi)).toEqual(ringing.map(v => v.midi));
    expect(held.every((v, i) => !held[i + 1] || v.tick + v.ticks === held[i + 1].tick)).toBe(true);
    expect(ringing.slice(0, 3).every((v, i) => v.tick + v.ticks > ringing[i + 1].tick)).toBe(true);
  });

  it('shows one stroke for a slur and for a tie, and two for a slide with no curve', () => {
    const { go, heard, drawn } = open('ligados-bends', language);
    expect(heard().map(voices => voices.length)).toEqual([1, 1]);
    // The letters come in the second step, where they are explained.
    expect(drawn().querySelectorAll('.pattern-reach')).toHaveLength(0);
    go(2);
    expect([...drawn().querySelectorAll('.pattern-reach')].map(e => e.textContent)).toEqual(['h', 'p']);
    go(3);
    expect(heard().map(voices => voices.length)).toEqual([2, 3]);
  });

  it('reaches by a bend the note played before it, a half step and a whole step up', () => {
    const { go, heard, drawn, copy } = open('ligados-bends', language);
    go(4);
    const reached = heard().map(([target, bent]) => bent.midi + bent.bends![0].semitones - target.midi);
    expect(reached).toEqual([0, 0]);
    expect([...drawn().querySelectorAll('.pattern-bend text')].map(e => e.textContent)).toEqual(['½', 'full']);
    // The other ways to write it, in some editions and in this app.
    expect(copy()).toContain('“1”');
    expect(copy()).toContain('7b9');
  });
});

describe('the lines to play at the end', () => {
  it('can be played as they are written, and have the strokes their text counts', () => {
    expectPlayable(placeBars(MARKS_RIFF), 'riff');
    const lick = placeBars(SLURS_LICK);
    expectPlayable(lick, 'lick');
    // "Five: on 1, 2 and 3 of the first measure, and on 1 and 2 of the second."
    const picked = lick.filter(e => e.notes.length && !e.reach);
    expect(picked.map(e => [e.bar + 1, e.onset / 48 + 1])).toEqual([[1, 1], [1, 2], [1, 3], [2, 1], [2, 2]]);
  });
});
