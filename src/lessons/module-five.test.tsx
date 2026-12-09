import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { SettingsProvider } from '../SettingsContext';
import { ModuleFiveLesson } from './module-five';

// VexFlow needs a real layout engine: the drawings stand in as named images.
vi.mock('../components/StaffDiagram', () => ({
  StaffDiagram: ({ label }: { label?: string }) => (label ? <div role="img" aria-label={label} /> : <div>Staff diagram</div>),
}));
vi.mock('../components/MeasureNotation', () => ({ MeasureNotation: () => <div>Measure</div> }));

function openRests(language: 'pt' | 'en') {
  localStorage.setItem('musicgame.settings', JSON.stringify({ language, notation: 'both' }));
  render(<SettingsProvider><ModuleFiveLesson id="pausas" onExit={() => {}} onPractice={() => {}} /></SettingsProvider>);
  const next = () => fireEvent.click(screen.getByRole('button', { name: language === 'pt' ? 'Próxima' : 'Next' }));
  const copy = () => document.querySelector('main .lesson-text')!;
  return { next, copy };
}

describe('the Rests lesson', () => {
  it('names the four rests under their staves in page text, as one labelled group', () => {
    const { next } = openRests('pt');
    next();
    const chart = screen.getByRole('group', { name: 'As quatro pausas' });
    const figures = chart.querySelectorAll('figure');
    expect([...figures].map(f => f.querySelector('figcaption')!.textContent)).toEqual([
      'Pausa de semibreve4 tempos', 'Pausa de mínima2 tempos', 'Pausa de semínima1 tempo', 'Pausa de colcheiameio tempo',
    ]);
    // Each staff is described by how its rest looks; the caption names it.
    expect(within(figures[0] as HTMLElement).getByRole('img').getAttribute('aria-label')).toBe('Uma pausa em forma de bloco, pendurada na 4ª linha');
    expect(within(figures[1] as HTMLElement).getByRole('img').getAttribute('aria-label')).toBe('Uma pausa em forma de bloco, sentada sobre a 3ª linha');
  });

  it('writes count lines as under the staff and says them with their silent beats', () => {
    const { next, copy } = openRests('pt');
    next();
    next();
    next();
    const written = [...copy().querySelectorAll('[aria-hidden="true"]')].map(e => e.textContent);
    const spoken = [...copy().querySelectorAll('.visually-hidden')].map(e => e.textContent);
    // The Portuguese offbeat is quoted, so it does not read as the word "e".
    expect(written).toEqual(['(1) 2 3 4 | 1 2 (“e”) (3) (4)', '2 (“e”)']);
    expect(spoken).toEqual([
      '1 em silêncio, 2, 3, 4, barra de compasso, 1, 2, e do 2 em silêncio, 3 em silêncio, 4 em silêncio',
      '2, e do 2 em silêncio',
    ]);
    expect(copy().textContent).toContain('inclusive os das pausas');
    expect(copy().textContent).toContain('os tempos em silêncio aparecem entre parênteses');
    expect(copy().textContent).toContain('um pouco mais forte e mais agudo');
  });

  it('stops the string left behind when the line moves to another string', () => {
    const { next, copy } = openRests('en');
    for (let i = 0; i < 5; i++) next();
    expect(copy().textContent).toContain('when you move to another string, stop the one you leave');
    expect(copy().querySelector('.visually-hidden')!.textContent)
      .toBe('1, 2 silent, 3, 4, bar line, 1, and silent, 2, 3 silent, 4 silent');
  });
});
