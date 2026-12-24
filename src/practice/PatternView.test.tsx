import { render } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { SettingsProvider } from '../SettingsContext';
import { bar } from './pattern';
import { PatternView, type ChartOptions } from './PatternView';

// The staff is drawn in the browser; what is written on the tab is checked here.
vi.mock('./PatternStaff', () => ({ PatternStaff: () => null }));

function draw(rhythm: string, notes: string, options: ChartOptions & { chart?: boolean } = { chart: true }) {
  const { container } = render(<SettingsProvider><PatternView bars={[bar(rhythm, notes)]} label="tab" {...options} /></SettingsProvider>);
  const texts = (selector: string) => [...container.querySelectorAll(selector)].map(e => e.textContent);
  return { container, texts, count: (selector: string) => container.querySelectorAll(selector).length };
}

describe('a pattern drawn as a printed chart', () => {
  it('writes a bend as an arrow with how far it goes, and its release in parentheses', () => {
    const bend = draw('q h q', '2/5 3/7b9 r3/7');
    expect(bend.texts('.pattern-fret')).toEqual(['5', '7', '(7)']);
    expect(bend.texts('.pattern-bend text')).toEqual(['full']);
    // One tip up, one down.
    expect(bend.count('.pattern-tip')).toBe(2);
    expect(draw('q h q', '2/5 3/7b9 r3/7', { chart: true, whole: '1' }).texts('.pattern-bend text')).toEqual(['1']);
    expect(draw('h h', '3/7b8 3/5').texts('.pattern-bend text')).toEqual(['½']);
    // The exercises keep their short form.
    expect(draw('q h q', '2/5 3/7b9 r3/7', {}).texts('.pattern-fret')).toEqual(['5', '7b9', 'r7']);
  });

  it('draws one slur over all that a stroke sounds, with its letters or without', () => {
    const slur = '8 16 16 8 8 q q';
    const notes = '3/5 h3/7 p3/5 4/7 s4/9 4/9 S4/7';
    const withLetters = draw(slur, notes);
    // Two curves and two slanted lines, one of them with no curve.
    expect(withLetters.count('path.pattern-slur')).toBe(2);
    expect(withLetters.count('line.pattern-slur')).toBe(2);
    expect(withLetters.texts('.pattern-reach')).toEqual(['h', 'p']);
    expect(draw(slur, notes, { chart: true, letters: false }).texts('.pattern-reach')).toEqual([]);
  });

  it('writes the signs under the strings, and rings the note asked about with its sign', () => {
    const { container, count, texts } = draw('q*4', '3/7. 3/7- 3/7> 3/7>.', { chart: true, highlight: [2] });
    expect(count('circle.pattern-dot')).toBe(2);
    expect(count('rect.pattern-dot')).toBe(1);
    expect(count('path.pattern-slur')).toBe(2);
    expect(count('.pattern-ring')).toBe(1);
    expect(container.querySelector('.pattern-ring')!.getAttribute('cx')).toBe(container.querySelectorAll('.pattern-fret')[2].getAttribute('x'));
    expect(texts('.pattern-fret.lit')).toEqual(['7']);
    expect(count('path.pattern-slur.lit')).toBe(1);
    // Read aloud as it looks.
    expect(container.querySelector('.visually-hidden')!.textContent).toContain('a > sign by the notehead, ringed');
  });

  it('draws a dashed line to the last of several notes, however close, and none for one alone', () => {
    const lines = (rhythm: string, notes: string) => draw(rhythm, notes).count('.pattern-mark path[stroke-dasharray]');
    expect(lines('8*8', '6/0_ 6/0_ 6/3 6/3 6/3 6/3 6/3 6/3')).toBe(1);
    expect(lines('q*4', '6/0_ 6/3 6/3 6/3')).toBe(0);
    expect(draw('8*4 h', '4/0& 3/2& 2/3& 1/2& 2/3').texts('.pattern-mark')).toEqual(['let ring']);
  });
});
