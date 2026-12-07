import { fireEvent, render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { playNotes } from '../audio/sound';
import { SettingsProvider } from '../SettingsContext';
import { Reference } from './Reference';

vi.mock('../audio/sound', () => ({ playNotes: vi.fn(), playEffect: vi.fn() }));
// VexFlow cannot measure text in jsdom.
vi.mock('../components/Staff', () => ({ Staff: () => <div>Staff diagram</div> }));
vi.mock('../components/GuitarTab', () => ({ GuitarTab: () => <div>Guitar tab</div> }));

const renderReference = () => render(<SettingsProvider><Reference onBack={() => {}} /></SettingsProvider>);
const view = (name: string) => fireEvent.click(within(screen.getByRole('group', { name: 'What to show' })).getByRole('button', { name }));
const titles = (region: HTMLElement) => [...region.querySelectorAll('.ref-card-title')].map(t => t.textContent);
/** Labeled markers drawn on the neck. */
const neckMarkers = () => [...document.querySelectorAll('svg.fretboard g[pointer-events="none"] text')].map(t => t.textContent);

describe('reference', () => {
  beforeEach(() => {
    localStorage.setItem('musicgame.settings', JSON.stringify({ language: 'en', notation: 'letter' }));
    vi.mocked(playNotes).mockClear();
  });

  it('opens on every note of the neck, frets 0–12', () => {
    renderReference();
    expect(screen.getByRole('heading', { level: 1, name: 'Reference' })).toBeDefined();
    expect(neckMarkers()).toHaveLength(78);
    fireEvent.click(screen.getByRole('button', { name: 'Naturals only' }));
    expect(neckMarkers()).toHaveLength(48);
    fireEvent.click(screen.getByRole('button', { name: 'Flats' }));
    fireEvent.click(screen.getByRole('button', { name: 'All notes' }));
    expect(neckMarkers()).toContain('B♭');
    expect(neckMarkers()).not.toContain('A♯');
  });

  it('highlights every place a note is played and shows a tapped position', () => {
    renderReference();
    const finder = within(screen.getByRole('group', { name: 'Highlight a note' }));
    fireEvent.click(finder.getByRole('button', { name: 'G' }));
    expect(screen.getByText('Appears 7 times between the open strings and fret 12.')).toBeDefined();
    fireEvent.click(screen.getByRole('button', { name: 'String 6, fret 5' }));
    expect(screen.getByText('A', { selector: '.explorer-readout strong' })).toBeDefined();
    expect(screen.getByText(/String 6 · fret 5/)).toBeDefined();
    fireEvent.click(screen.getByRole('button', { name: /Listen/ }));
    expect(vi.mocked(playNotes).mock.calls[0][0]).toEqual([45]);
  });

  it('draws the triad handout in any key', () => {
    renderReference();
    view('Triads');
    expect(titles(screen.getByRole('region', { name: 'Major triad · C' }))).toEqual(['A shape', 'G shape', 'E shape', 'D shape', 'C shape']);
    expect(screen.getByRole('heading', { level: 2, name: 'C A shape' })).toBeDefined();
    fireEvent.click(screen.getByRole('button', { name: 'G' }));
    expect(screen.getByRole('region', { name: 'Minor triad · Gm' })).toBeDefined();
    fireEvent.click(screen.getByRole('button', { name: 'Gm, E shape · root on string 6, fret 3' }));
    expect(screen.getByRole('heading', { level: 2, name: 'Gm E shape' })).toBeDefined();
    expect(screen.getByText('R → ♭3 → 5 → R → ♭3 → 5 → R → ♭3')).toBeDefined();
    // Up and back down the arpeggio: eight notes, then seven.
    fireEvent.click(screen.getByRole('button', { name: /Listen to the arpeggio/ }));
    expect(vi.mocked(playNotes).mock.calls[0][0]).toEqual([43, 46, 50, 55, 58, 62, 67, 70, 67, 62, 58, 55, 50, 46, 43]);
  });

  it('draws the seventh-chord handout row by row and remembers the view', () => {
    renderReference();
    view('Seventh chords');
    expect(titles(screen.getByRole('region', { name: '1-7-3-5 voicing (root on string 6)' })))
      .toEqual(['Cmaj7', 'Cm7', 'Cm7♭5', 'C7', 'Cmaj7♯5', 'Cm(maj7)', 'C°7']);
    expect(screen.getAllByRole('button', { pressed: false }).filter(b => b.classList.contains('ref-card'))).toHaveLength(27);
    expect(screen.getByText('In this row, m7 and 7 follow the shapes drawn by hand on the handout: R–♭3–♭7–R and R–3–♭7–R, without the fifth.')).toBeDefined();
    fireEvent.click(screen.getByRole('button', { name: 'E♭' }));
    const lastRow = within(screen.getByRole('region', { name: '1-5-7-3 voicing (root on string 5)' }));
    fireEvent.click(lastRow.getByRole('button', { name: 'E♭7, root on string 5, fret 6' }));
    expect(screen.getByRole('heading', { level: 2, name: 'E♭7' })).toBeDefined();
    expect(screen.getByText('E♭ (R) · G (3) · B♭ (5) · D♭ (♭7)')).toBeDefined();
    fireEvent.click(screen.getByRole('button', { name: 'Listen to the chord' }));
    expect(vi.mocked(playNotes).mock.calls[0]).toEqual([[51, 58, 61, 67], { spacing: 0.03 }]);

    // Dots draw the shapes unlabeled, like the printed page.
    fireEvent.click(screen.getByRole('button', { name: 'Dots' }));
    expect(document.querySelectorAll('.ref-card svg g text')).toHaveLength(0);
    expect(JSON.parse(localStorage.getItem('musicgame.reference')!)).toMatchObject({ view: 'sevenths', root: 'Eb', labels: 'dots' });
  });

  it('reopens where it was left and ignores unknown saved values', () => {
    localStorage.setItem('musicgame.reference', JSON.stringify({ view: 'triads', root: 'H', labels: 'notes' }));
    renderReference();
    const views = within(screen.getByRole('group', { name: 'What to show' }));
    expect(views.getByRole('button', { name: 'Triads' }).getAttribute('aria-pressed')).toBe('true');
    expect(views.getByRole('button', { name: 'Notes' }).getAttribute('aria-pressed')).toBe('false');
    expect(within(screen.getByRole('group', { name: 'Root' })).getByRole('button', { name: 'C' }).getAttribute('aria-pressed')).toBe('true');
    const labels = within(screen.getByRole('group', { name: 'Label with' }));
    expect(labels.getByRole('button', { name: 'Notes' }).getAttribute('aria-pressed')).toBe('true');
  });
});
