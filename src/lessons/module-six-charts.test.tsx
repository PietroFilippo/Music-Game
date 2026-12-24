import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { numbersOf } from '../games/module-six/repeats';
import { WHOLE_CHARTS } from '../games/module-six/whole-chart';
import type { Language } from '../types';
import { SettingsProvider } from '../SettingsContext';
import { ModuleSixLesson } from './module-six';
import type { ChartLessonId } from './module-six-charts';

// VexFlow needs a real layout engine: the drawings stand in as named images.
vi.mock('../components/MeasureNotation', () => ({ MeasureNotation: ({ label }: { label: string }) => <div role="img" aria-label={label} /> }));
vi.mock('../components/ChartNotation', () => ({ ChartNotation: ({ label }: { label: string }) => <div role="img" aria-label={label} /> }));

function open(id: ChartLessonId, language: Language) {
  localStorage.setItem('musicgame.settings', JSON.stringify({ language, notation: 'letter' }));
  render(<SettingsProvider><ModuleSixLesson id={id} onExit={() => {}} onPractice={() => {}} /></SettingsProvider>);
  const next = (times = 1) => { for (let i = 0; i < times; i++) fireEvent.click(screen.getByRole('button', { name: language === 'pt' ? 'Próxima' : 'Next' })); };
  return { next, copy: () => document.querySelector('main .lesson-text')!.textContent!, order: () => [...document.querySelectorAll('.chart-order li')].map(li => li.textContent).join(' ') };
}

describe('the chart lessons', () => {
  it('says how long a chord symbol lasts, and shows G/B with its bass on the neck', () => {
    const { next, copy } = open('cifras-ritmo', 'en');
    expect(copy()).toContain('Here G lasts two measures');
    next(3);
    expect(copy()).toContain('here it walks down C, B, A, G, F');
    expect(screen.getAllByText('B').length).toBeGreaterThan(0);
    next(2);
    expect(screen.getByRole('button', { name: 'Practice' })).toBeDefined();
    expect(document.querySelectorAll('.practice-grips li')).toHaveLength(5);
  });

  it('writes under each road chart the order its text tells', () => {
    const { next, copy, order } = open('repeticoes', 'pt');
    expect(copy()).toContain('Aqui se toca 1, 2, 3, depois 2, 3 de novo e o 4.');
    expect(order()).toBe('1 2 3 2 3 4');
    next();
    expect(order()).toBe('1 2 3 1 2 4');
    next(4);
    expect(copy()).toContain('1, 2, 3, volta, 1, 2, pula para o 4, 5, 6, do começo, 1, 2, 4 e fim');
    expect(order()).toBe('1 2 3 1 2 4 5 6 1 2 4');
  });

  it('follows one chart from the first look to playing it, with what it says about it true', () => {
    const { chart } = WHOLE_CHARTS.walk;
    const { next, copy, order } = open('partitura-inteira', 'en');
    expect(copy()).toContain('they run from F♯4 to E5');
    next();
    expect(copy()).toContain('eleven measures out of the eight on the page');
    expect(numbersOf(chart)).toHaveLength(11);
    expect(chart.measures).toHaveLength(8);
    next();
    expect(document.querySelector('main .lesson-text [aria-hidden="true"]')!.textContent).toBe('1 2 & 3 4 | 1 2 3 4 &');
    next(3);
    expect(order()).toBe('1 2 3 4 1 2 3 5 6 7 8');
  });
});
