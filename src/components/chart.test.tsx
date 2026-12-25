import { act, fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { LoopHandle, LoopOptions, LoopPlan } from '../audio/loop';
import { ROAD_CHARTS } from '../games/module-six/repeats';
import { WHOLE_CHARTS } from '../games/module-six/whole-chart';
import { measure as m, strums, type Chart } from '../music/chart';
import { describeChart } from '../music/describe-chart';
import { SettingsProvider } from '../SettingsContext';
import { chartLayout, measureRoom } from './chart-layout';
import { PlayableChart } from './PlayableChart';

// VexFlow needs a real layout engine; the drawing is checked in the browser.
vi.mock('./ChartNotation', () => ({ ChartNotation: ({ label, playing }: { label: string; playing: number | null }) => <div role="img" aria-label={label}>{`playing ${playing}`}</div> }));
let started: { plan: LoopPlan; options: LoopOptions } | null = null;
let tick: number | null = 0;
vi.mock('../audio/loop', () => ({
  startLoop: (plan: LoopPlan, options: LoopOptions): Partial<LoopHandle> => {
    started = { plan, options };
    return { stop: () => options.onEnd?.({ finished: false, laps: 0, seconds: 0, tempo: 100 }), position: () => (tick === null ? null : { tick, lap: 0 }) };
  },
}));

const lines = (chart: Chart, available?: number) => chartLayout(chart, available).lines.map(line => line.measures.length);

describe('laying out a chart', () => {
  it('puts up to four measures on a line, and shares them when they do not fit', () => {
    const eight: Chart = { meter: '4/4', measures: Array.from({ length: 8 }, () => m('G')) };
    expect(lines(eight)).toEqual([4, 4]);
    expect(lines(eight, 700)).toEqual([4, 4]);
    expect(lines(eight, 330)).toEqual([2, 2, 2, 2]);
    // Five in three and two, not in four and one.
    expect(lines({ ...eight, measures: eight.measures.slice(0, 5) })).toEqual([3, 2]);
  });

  it('keeps every measure whole on a small phone, and within what may be scaled down', () => {
    for (const [id, chart] of [...Object.entries(ROAD_CHARTS), ...Object.entries(WHOLE_CHARTS).map(([key, w]) => [key, w.chart] as const)] as [string, Chart][]) {
      const layout = chartLayout(chart, 330);
      expect(layout.lines.flatMap(line => line.measures), id).toEqual(chart.measures.map((_, i) => i));
      expect(layout.width, id).toBeLessThanOrEqual(Math.ceil(330 / 0.85));
      for (const line of layout.lines) {
        const right = line.x[line.x.length - 1] + line.widths[line.widths.length - 1];
        expect(right, id).toBeLessThanOrEqual(layout.width);
        expect(line.staffTop - line.y, id).toBeGreaterThan(20);
      }
    }
  });

  it('gives the rows above and below a staff only the room its signs need', () => {
    const plain = chartLayout({ meter: '4/4', measures: [m('G'), m('C')] }).lines[0];
    const signs = chartLayout({ meter: '4/4', measures: [m('G', 'slashes', { ending: [1], end: 2 }), m('C', 'slashes', { ending: [2] })] }).lines[0];
    expect(signs.height).toBeGreaterThan(plain.height);
    expect(signs.signsY).toBeLessThan(signs.chordsY);
    const jump: Chart = { meter: '4/4', measures: [m('G', 'slashes', { fine: true }), m('C', 'slashes', { jump: { to: 'start', until: 'fine' } })] };
    // "D.C. al Fine" fits beside the measure's number.
    expect(measureRoom(jump, 1)).toBeGreaterThanOrEqual(30 + 7.5 * 'D.C. al Fine'.length);
  });
});

describe('a chart in words', () => {
  it('reads every measure with its signs, chords and slashes', () => {
    expect(describeChart(ROAD_CHARTS.segnoCoda, 'en', { marked: 2 })).toBe('Chart of 6 measures in 4/4. Measure 1: chord symbol Em; four slashes without stems, one per beat. '
      + 'Measure 2: segno; chord symbol G; four slashes without stems, one per beat. Measure 3, in a dashed frame: chord symbol D; four slashes without stems, one per beat; To Coda. '
      + 'Measure 4: chord symbol A; four slashes without stems, one per beat. Measure 5: chord symbol C; four slashes without stems, one per beat; D.S. al Coda at its end. '
      + 'Measure 6: the coda starts; chord symbol Em; four slashes without stems, one per beat.');
  });

  it('names chord symbols as the language does, and says where a change comes', () => {
    const chart: Chart = { meter: '4/4', measures: [m('Cmaj7@1 D/F#@3'), m('', 'same'), m('G', strums('q 8 8~ h'))] };
    expect(describeChart(chart, 'pt', { ringed: { measure: 0, event: 2 } })).toMatch(/cifras C7M, D\/F♯ no tempo 3; quatro barras inclinadas sem haste, uma por tempo, a 3ª circulada\. Compasso 2: sem cifra; repete o compasso anterior\./);
    expect(describeChart(chart, 'en')).toContain('slashes with stems: 1) a filled notehead with a stem;');
    const pushed: Chart = { meter: '4/4', measures: [m('Em@1 C@4.5', strums('q q q 8 8~')), m('', strums('h h'))] };
    expect(describeChart(pushed, 'en')).toContain('chord symbols Em, C on the “&” of 4;');
    expect(describeChart(pushed, 'pt')).toContain('cifras Em, C no “e” do 4;');
  });

  it('reads the notes of the measures asked about, and only counts the others’', () => {
    const said = describeChart(WHOLE_CHARTS.triplets.chart, 'en', { ringed: { measure: 6, event: 1 }, detail: [6] });
    expect(said).toContain('a key signature of one sharp');
    expect(said).toMatch(/Measure 7: chord symbol B7; notes: 1\) .*; 2\) a filled notehead with a stem, in the space just below the staff, with a sharp, ringed;/);
    expect(said).toContain('a melody of 8 notes');
    // The 3 that shortens them is told with the notes under it.
    expect(describeChart(WHOLE_CHARTS.triplets.chart, 'en', { ringed: { measure: 0, event: 2 }, detail: [0] })).toMatch(/3\) [^;]*, 3rd of 3 values marked with a 3, [^;]*, ringed;/);
    // Never a note's name.
    expect(said).not.toMatch(/D♯|D#/);
  });
});

describe('playing a chart', () => {
  beforeEach(() => {
    localStorage.setItem('musicgame.settings', JSON.stringify({ language: 'en' }));
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval', 'setTimeout', 'clearTimeout'] });
    started = null;
  });

  it('lights the measure being played, in the order the signs ask for, and stops', () => {
    render(<SettingsProvider><PlayableChart chart={ROAD_CHARTS.inner} label="chart" tempo={120} showOrder /></SettingsProvider>);
    const at = (to: number | null) => act(() => { tick = to; vi.advanceTimersByTime(60); });
    expect([...document.querySelectorAll('.chart-order li')].map(li => li.textContent)).toEqual(['1', '2', '3', '2', '3', '4']);
    fireEvent.click(screen.getByRole('button', { name: 'Listen' }));
    expect(started!.options).toMatchObject({ tempo: 120, laps: 1, clickGain: 1 });
    at(-48);
    expect(screen.getByRole('img').textContent).toBe('playing null');
    at(10);
    expect(screen.getByRole('img').textContent).toBe('playing 0');
    // The fourth measure to sound is the second on the page again.
    at(3 * 192 + 60);
    expect(screen.getByRole('img').textContent).toBe('playing 1');
    expect(document.querySelectorAll('.chart-order li')[3].className).toBe('on');
    fireEvent.click(screen.getByRole('button', { name: 'Stop' }));
    expect(screen.getByRole('img').textContent).toBe('playing null');
    vi.useRealTimers();
  });
});
