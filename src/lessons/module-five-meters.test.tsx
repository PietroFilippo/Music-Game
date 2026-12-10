import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { SettingsProvider } from '../SettingsContext';
import { ModuleFiveLesson } from './module-five';

// VexFlow needs a real layout engine: the drawings stand in as named images.
vi.mock('../components/MeasureNotation', () => ({
  MeasureNotation: ({ label }: { label: string }) => <div role="img" aria-label={label}>Measure</div>,
}));

function open(language: 'pt' | 'en') {
  localStorage.setItem('musicgame.settings', JSON.stringify({ language, notation: 'letter' }));
  render(<SettingsProvider><ModuleFiveLesson id="formulas-compasso" onExit={() => {}} onPractice={() => {}} /></SettingsProvider>);
  const next = (times = 1) => {
    for (let i = 0; i < times; i++) fireEvent.click(screen.getByRole('button', { name: language === 'pt' ? 'Próxima' : 'Next' }));
  };
  const copy = () => document.querySelector('main .lesson-text')!;
  const written = () => [...copy().querySelectorAll('[aria-hidden="true"]')].map(e => e.textContent);
  const spoken = () => [...copy().querySelectorAll('.visually-hidden')].map(e => e.textContent);
  const listens = () => screen.getAllByRole('button', { name: /^(Listen|Ouvir)/ }).map(b => b.textContent!.replace('▶', '').trim());
  return { next, copy, written, spoken, listens };
}

describe('the Time Signatures lesson', () => {
  it('reads the two numbers and feels 2/4, 3/4 and 4/4 in two, three and four, with Listen for each', () => {
    const { copy, written, listens } = open('en');
    expect(screen.getByRole('heading', { name: 'The two numbers' })).toBeDefined();
    expect(copy().textContent).toContain('the bottom one names the value being counted: 4 is the quarter note, 8 the eighth and 2 the half');
    expect(written()).toEqual(['1 2', '1 2 3', '1 2 3 4']);
    expect(listens()).toEqual(['Listen: 2/4', 'Listen: 3/4', 'Listen: 4/4']);
    // The drawings are named for screen readers by how they look, their counts said.
    expect(screen.getByRole('img', { name: /^Staff alone, in 3\/4, one measure.*Counts written below: 1, 2, 3\.$/ })).toBeDefined();
  });

  it('counts the same measure in C and in ¢, cut time in 2 with quarters on the "e"', () => {
    const { next, written, spoken, copy, listens } = open('pt');
    next();
    expect(screen.getByRole('heading', { name: 'C e C cortado' })).toBeDefined();
    // ¢ is said "C cortado" (a screen reader would read "cent"), in the text, the caption and the Listen button.
    expect(written()).toEqual(['¢', '1 “e” 2', '1 2 3 4', '¢']);
    expect(spoken()).toEqual(['C cortado', '1, e do 1, 2', '1, 2, 3, 4', 'C cortado']);
    expect(copy().textContent).toContain('alla breve');
    expect(listens()).toEqual(['Ouvir C', 'Ouvir ¢']);
    const cut = screen.getByRole('button', { name: /Ouvir ¢/ });
    expect(document.getElementById(cut.getAttribute('aria-describedby')!)!.textContent).toBe('C cortado, o 2/2');
  });

  it('groups 6/8 in two beats of three and tells it from 3/4 by beams and rests', () => {
    const { next, written, copy } = open('en');
    next(2);
    expect(written()).toEqual(['1 2 3 4 5 6 | 1 2 3 4 5 6']);
    expect(copy().textContent).toContain('The 6 counts eighths, not beats');
    expect(copy().textContent).toContain('1 is the strongest; 4, the second accent');
    expect(copy().textContent).toContain('compound meter');
    next();
    expect(screen.getByRole('heading', { name: '3/4 or 6/8?' })).toBeDefined();
    expect(written()).toEqual(['1 & 2 & 3 & | 1 (2) 3', '1 2 3 4 5 6 | 1 2 3 (4) 5 6']);
    // The rest inside a 6/8 beat is this app's convention, not a law.
    expect(copy().textContent).toContain('this app writes silence in eighth rests; some editions use a quarter rest for the first two eighths');
    expect(copy().textContent).toContain('the eighths go at the same speed in both lines');
    expect(screen.getByRole('img', { name: /6\/8.*the first of three notes joined by a beam/ })).toBeDefined();
    expect(screen.getByRole('img', { name: /3\/4.*the first of two notes joined by a beam/ })).toBeDefined();
  });

  it('counts a pickup from where it falls and says how to find it in the quiz', () => {
    const { next, written, copy } = open('pt');
    next(4);
    expect(screen.getByRole('heading', { name: 'Anacruse' })).toBeDefined();
    expect(written()).toEqual(['3 | 1 2 3 | 1 2 3 | 1 2 3']);
    expect(copy().textContent).toContain('conte de trás para frente');
  });

  it('ends with the same six eighths accented in 3/4 and in 6/8 on the guitar, then Practice', () => {
    const { next, written, copy } = open('en');
    next(5);
    expect(screen.getByRole('heading', { name: 'On your guitar' })).toBeDefined();
    expect(written()).toEqual(['1 & 2 & 3 &', '1 2 3 4 5 6']);
    expect(copy().textContent).toContain('accent only 1 and 4');
    expect(copy().textContent).toContain('4 falls on an upstroke');
    expect(copy().textContent).toContain('Listen marks the beats with clicks');
    expect(screen.getByRole('button', { name: 'Practice' })).toBeDefined();
  });
});
