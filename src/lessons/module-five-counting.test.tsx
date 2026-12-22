import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { readingLine } from '../games/module-five/counting';
import { SettingsProvider } from '../SettingsContext';
import { ModuleFiveLesson } from './module-five';
import { pickStrokes } from './module-five-counting';

// VexFlow needs a real layout engine: the drawings stand in as named images.
vi.mock('../components/MeasureNotation', () => ({
  MeasureNotation: ({ label, tab, slurs }: { label: string; tab?: boolean; slurs?: unknown[] }) =>
    <div role="img" aria-label={label}>{`Measure${tab ? ' with tab' : ''}${slurs?.length ? ' with a slur' : ''}`}</div>,
}));

function open(id: 'colcheias' | 'ponto-ligadura', language: 'pt' | 'en') {
  localStorage.setItem('musicgame.settings', JSON.stringify({ language, notation: 'letter' }));
  render(<SettingsProvider><ModuleFiveLesson id={id} onExit={() => {}} onPractice={() => {}} /></SettingsProvider>);
  const next = () => fireEvent.click(screen.getByRole('button', { name: language === 'pt' ? 'Próxima' : 'Next' }));
  const copy = () => document.querySelector('main .lesson-text')!;
  const written = () => [...copy().querySelectorAll('[aria-hidden="true"]')].map(e => e.textContent);
  const spoken = () => [...copy().querySelectorAll('.visually-hidden')].map(e => e.textContent);
  return { next, copy, written, spoken };
}

describe('the Counting Eighths lesson', () => {
  it('counts "1 e 2 e…" with the Portuguese offbeat quoted, and says it "e do 1"', () => {
    const { written, spoken } = open('colcheias', 'pt');
    expect(written()).toEqual(['1 “e” 2 “e” 3 “e” 4 “e”']);
    expect(spoken()).toEqual(['1, e do 1, 2, e do 2, 3, e do 3, 4, e do 4']);
  });

  it('writes the "e" only where something starts, and a silent beat before a note on the "e"', () => {
    const { next, written, spoken } = open('colcheias', 'en');
    next();
    expect(written()).toEqual(['1 2 & 3 4 &']);
    next();
    expect(written()).toEqual(['(1) & 2 (3) & 4']);
    expect(spoken()).toEqual(['1 silent, and, 2, 3 silent, and, 4']);
  });

  it('shows alternate picking under the measure: down on the counts, up on the "&", the strokes that play marked', () => {
    const { next, copy } = open('colcheias', 'en');
    for (let i = 0; i < 3; i++) next();
    const strip = screen.getByRole('list', { name: 'Alternate picking' });
    const items = [...strip.querySelectorAll('li')];
    expect(items.map(li => li.querySelector('.stroke-arrow')!.textContent).join('')).toBe('↓↑↓↑↓↑↓↑');
    expect(items.map(li => li.className)).toEqual(['stroke-on', 'stroke-off', 'stroke-on', 'stroke-on', 'stroke-off', 'stroke-on', 'stroke-on', 'stroke-off']);
    expect(items[1].querySelector('.visually-hidden')!.textContent).toBe('and of 1: up, passing over');
    expect(copy().textContent).toContain('down on 1, down on 2, up on the “&” of 2, up on the “&” of 3, down on 4');
  });

  it('ends with a line to play in first position, picked down and up', () => {
    const { next, copy } = open('colcheias', 'pt');
    for (let i = 0; i < 5; i++) next();
    expect(copy().textContent).toContain('palhetada alternada');
    expect(screen.getByRole('button', { name: 'Praticar' })).toBeDefined();
    expect(screen.getByRole('button', { name: /Ouvir/ })).toBeDefined();
  });

  it('says beams group eighths by the beat, and charts may beam four across half a measure', () => {
    const { next, copy } = open('colcheias', 'pt');
    next();
    expect(screen.getByRole('heading', { name: 'A barra de ligação mostra o tempo' })).toBeDefined();
    expect(copy().textContent).toContain('quatro colcheias numa só barra de ligação');
    expect(copy().textContent).not.toMatch(/Cada barra é um tempo/);
  });

  it('picks once for a tie and down on every count', () => {
    const strokes = pickStrokes(readingLine('h~ 8 8 q', ['g/4', 'a/4', 'g/4']));
    expect(strokes.map(s => `${s.down ? 'd' : 'u'}${s.plays ? '!' : ''}`).join(' ')).toBe('d! u d u d u! d! u');
  });
});

describe('the Dots and Ties lesson', () => {
  it('counts a dotted quarter and eighth "1 2 e", every beat written', () => {
    const { next, written, spoken } = open('ponto-ligadura', 'pt');
    expect(written()).toEqual(['1 2 3 4 | 1 2 “e” 3 4']);
    next();
    // The pair's count, a method book's held count (parentheses there are not silence), and a dotted quarter on 2.
    expect(written()).toEqual(['1 2 “e” 3 4 “e”', '1 (2) “e”', '1 2 3 “e” 4']);
    expect(spoken()).toEqual(['1, 2, e do 2, 3, 4, e do 4', '1, 2 entre parênteses, e do 2', '1, 2, 3, e do 3, 4']);
  });

  it('tells the held counts of method books from silence, and keeps counting through a dotted quarter on 2', () => {
    const { next, copy } = open('ponto-ligadura', 'en');
    next();
    expect(copy().textContent).toContain('here parentheses mark silence only');
    expect(copy().textContent).toContain('count the 3 anyway');
    next();
    expect(copy().textContent).toContain('A quarter tied to an eighth lasts as long as a dotted quarter');
    expect(copy().textContent).toContain('it is still one tie');
    next();
    expect(copy().textContent).toContain('on 2 the hand still comes down');
    expect(copy().textContent).toContain('which is how printed music mostly writes it');
  });

  it('draws the tie with its tab, and the tie and the slur side by side', () => {
    const { next } = open('ponto-ligadura', 'en');
    next();
    next();
    const tied = screen.getByRole('img', { name: /^Staff with tab below/ });
    expect(tied.textContent).toBe('Measure with tab');
    expect(tied.getAttribute('aria-label')).toContain('tied to the next note');
    expect(tied.getAttribute('aria-label')).toContain('In the tab, the tied note is in parentheses.');
    next();
    next();
    expect(screen.getByText('Tie: the same note')).toBeDefined();
    expect(screen.getByText('Slur: different notes')).toBeDefined();
    expect(screen.getByRole('img', { name: /A curve joins notes 1 and 2/ }).textContent).toBe('Measure with a slur');
    expect(screen.getByRole('button', { name: /Listen to the tie/ })).toBeDefined();
  });

  it('ends with a line whose tie crosses the bar line', () => {
    const { next, copy, written } = open('ponto-ligadura', 'en');
    for (let i = 0; i < 5; i++) next();
    expect(written()).toEqual(['1 2 & 3 4 | 1 & 2 3 & 4']);
    expect(copy().textContent).toContain('hold E4 over the bar line to 1');
    expect(screen.getByRole('button', { name: 'Practice' })).toBeDefined();
  });
});
