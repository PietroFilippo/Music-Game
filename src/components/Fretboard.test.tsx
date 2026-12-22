import type { ComponentProps } from 'react';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { SettingsProvider } from '../SettingsContext';
import { compactRanges, Fretboard } from './Fretboard';

function renderBoard(props: ComponentProps<typeof Fretboard>) {
  return render(<SettingsProvider><Fretboard {...props} /></SettingsProvider>);
}

describe('fretboard', () => {
  beforeEach(() => localStorage.setItem('musicgame.settings', JSON.stringify({ language: 'en' })));

  it('is a labeled image when it is display-only', () => {
    renderBoard({ positions: [{ string: 3, fret: 2 }] });
    expect(screen.getByRole('img', { name: 'Guitar fretboard' })).toBeDefined();
    expect(screen.queryAllByRole('button')).toHaveLength(0);
  });

  it('selects positions by pointer and keyboard', () => {
    const onSelect = vi.fn();
    renderBoard({ onSelect });
    expect(screen.getAllByRole('button')).toHaveLength(6 * 13);

    const clicked = screen.getByRole('button', { name: 'String 5, fret 3' });
    fireEvent.click(clicked);
    expect(onSelect).toHaveBeenLastCalledWith({ string: 4, fret: 3 });
    expect(clicked.getAttribute('tabindex')).toBe('0');

    clicked.focus();
    fireEvent.keyDown(clicked, { key: 'ArrowRight' });
    fireEvent.keyDown(document.activeElement!, { key: 'ArrowUp' });
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'String 4, fret 4' }));
    fireEvent.keyDown(document.activeElement!, { key: 'Home' });
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'String 4, open' }));
    fireEvent.keyDown(document.activeElement!, { key: 'Enter' });
    expect(onSelect).toHaveBeenLastCalledWith({ string: 3, fret: 0 });
  });

  it('splits a selectable neck into frets 0–6 and 7–12 on narrow screens', () => {
    vi.stubGlobal('matchMedia', (query: string) => ({
      matches: query.includes('max-width: 480px'), addEventListener: () => {}, removeEventListener: () => {},
    }));
    const onSelect = vi.fn();
    renderBoard({ onSelect, frets: 12 });
    const halves = screen.getAllByRole('group');
    expect(halves.map(h => h.getAttribute('aria-label'))).toEqual([
      'Guitar fretboard · Frets 0–6', 'Guitar fretboard · Frets 7–12',
    ]);
    expect(within(halves[0]).getAllByRole('button')).toHaveLength(6 * 7);
    expect(within(halves[1]).getAllByRole('button')).toHaveLength(6 * 6);

    const fret6 = screen.getByRole('button', { name: 'String 1, fret 6' });
    fireEvent.click(fret6);
    fret6.focus();
    fireEvent.keyDown(fret6, { key: 'ArrowRight' });
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'String 1, fret 7' }));
    vi.unstubAllGlobals();
  });

  it('draws a short neck to tap at the size of a finger on narrow screens', () => {
    vi.stubGlobal('matchMedia', (query: string) => ({
      matches: query.includes('max-width: 480px'), addEventListener: () => {}, removeEventListener: () => {},
    }));
    renderBoard({ onSelect: () => {}, frets: 5 });
    const board = screen.getByRole('group', { name: 'Guitar fretboard' });
    expect(board.style.maxWidth).toBe('360px');
    const cell = screen.getByRole('button', { name: 'String 4, fret 3' });
    expect(Number(cell.getAttribute('height'))).toBeGreaterThanOrEqual(38);
    expect(Number(cell.getAttribute('width'))).toBeGreaterThanOrEqual(38);
    vi.unstubAllGlobals();
  });

  it('ignores selection while disabled', () => {
    const onSelect = vi.fn();
    renderBoard({ onSelect, disabled: true });
    fireEvent.click(screen.getByRole('button', { name: 'String 1, open' }));
    expect(onSelect).not.toHaveBeenCalled();
    expect(screen.getAllByRole('button').every(b => b.getAttribute('tabindex') === '-1')).toBe(true);
    // Enter and Space are left to the quiz, where they continue.
    expect(fireEvent.keyDown(screen.getByRole('button', { name: 'String 1, open' }), { key: 'Enter' })).toBe(true);
  });

  it('describes in words what is marked on it', () => {
    renderBoard({ markers: [{ string: 4, fret: 3, label: 'R' }, { string: 3, fret: 0, label: '3' }], highlightStrings: [4] });
    const board = screen.getByRole('img', { name: 'Guitar fretboard' });
    expect(document.getElementById(board.getAttribute('aria-describedby')!)!.textContent)
      .toBe('Highlighted string: line 5 from the top. Marked: String 5, fret 3 (R); String 4, open (3)');
  });

  it('says on each position button what is marked there, including the pick of an answered round', () => {
    renderBoard({ onSelect: () => {}, markers: [{ string: 1, fret: 1, label: 'C' }, { string: 0, fret: 1, label: '✗' }] });
    expect(screen.getByRole('button', { name: 'String 2, fret 1: C' })).toBeDefined();
    expect(screen.getByRole('button', { name: 'String 1, fret 1: Your answer' })).toBeDefined();
  });

  describe('where there is little room', () => {
    const drawnAt = (width: number) =>
      vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue({ width, height: 100, top: 0, bottom: 100 } as DOMRect);
    const frets = (board: Element) => [...board.querySelectorAll('text')].map(t => t.textContent).filter(t => /^\d+$/.test(t!));

    it('shows only the frets around the marks, numbered', () => {
      drawnAt(300);
      renderBoard({ markers: [{ string: 5, fret: 8, label: 'R' }, { string: 3, fret: 9, label: 'x' }], stringLabels: 'name' });
      const board = screen.getByRole('img', { name: 'Guitar fretboard' });
      expect(frets(board)).toEqual(['7', '8', '9', '10', '11']);
      expect(board.getAttribute('viewBox')).toMatch(/^0 0 300 /);
    });

    it('splits a neck marked from end to end into two halves', () => {
      drawnAt(300);
      renderBoard({ markers: [{ string: 5, fret: 0, label: 'E' }, { string: 0, fret: 12, label: 'E' }] });
      expect(screen.getAllByRole('img').map(b => b.getAttribute('aria-label')))
        .toEqual(['Guitar fretboard · Frets 0–6', 'Guitar fretboard · Frets 7–12']);
    });

    it('keeps the whole neck where there is room, and on a neck to tap', () => {
      drawnAt(700);
      renderBoard({ markers: [{ string: 5, fret: 8, label: 'R' }], showFretNumbers: true });
      expect(frets(screen.getByRole('img'))).toHaveLength(13);
      drawnAt(300);
      renderBoard({ onSelect: () => {} });
      expect(screen.getAllByRole('button')).toHaveLength(6 * 13);
    });

    it('picks a range that starts at the nut, or one fret below the lowest mark', () => {
      expect(compactRanges([], 12)).toEqual([[0, 6]]);
      expect(compactRanges([1, 3], 12)).toEqual([[0, 5]]);
      expect(compactRanges([0, 7], 12)).toEqual([[0, 7]]);
      expect(compactRanges([8], 12)).toEqual([[7, 11]]);
      expect(compactRanges([7, 10, 12], 12)).toEqual([[6, 12]]);
      expect(compactRanges([12], 12)).toEqual([[8, 12]]);
      expect(compactRanges([3, 10], 12)).toEqual([[2, 10]]);
      expect(compactRanges([1, 9], 12)).toEqual([[0, 6], [7, 12]]);
      expect(compactRanges([15, 17], 17)).toEqual([[13, 17]]);
    });
  });
});
