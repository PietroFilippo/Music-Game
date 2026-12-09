import { fireEvent, render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { playNotes } from '../audio/sound';
import { SettingsProvider } from '../SettingsContext';
import { Reference } from './Reference';

vi.mock('../audio/sound', () => ({ playNotes: vi.fn(), playEffect: vi.fn(), stopPlayback: vi.fn() }));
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
    fireEvent.click(screen.getByRole('button', { name: 'String 6, fret 5: A' }));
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
    expect(screen.getByText('G (R) → B♭ (♭3) → D (5) → G (R) → B♭ (♭3) → D (5) → G (R) → B♭ (♭3)')).toBeDefined();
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

  it('names every neck position after the note it shows', () => {
    renderReference();
    expect(screen.getByRole('button', { name: 'String 1, open: E' })).toBeDefined();
    expect(screen.getByRole('button', { name: 'String 5, fret 1: A♯' })).toBeDefined();
    fireEvent.click(screen.getByRole('button', { name: 'Naturals only' }));
    expect(screen.getByRole('button', { name: 'String 5, fret 1' })).toBeDefined();
    // A highlighted sharp stays, and the screen says why.
    fireEvent.click(within(screen.getByRole('group', { name: 'Highlight a note' })).getByRole('button', { name: 'A♯' }));
    expect(screen.getByRole('button', { name: 'String 5, fret 1: A♯' })).toBeDefined();
    expect(screen.getByText('The highlighted note stays on the neck, even though it is not natural.')).toBeDefined();
  });

  it('spells chord tones by their degree and lists the notes a redrawn shape plays', () => {
    renderReference();
    view('Seventh chords');
    fireEvent.click(screen.getByRole('button', { name: 'C°7, root on string 6, fret 8' }));
    expect(screen.getByText('C (R) · E♭ (♭3) · G♭ (♭5) · B♭♭ (♭♭7)')).toBeDefined();
    const row3 = within(screen.getByRole('region', { name: '1-3-5-7 voicing (root on string 5)' }));
    fireEvent.click(row3.getByRole('button', { name: 'Cm7, root on string 5, fret 3' }));
    // The formula has a fifth; this hand-drawn shape does not play one.
    expect(screen.getByText('C (R) · E♭ (♭3) · G (5) · B♭ (♭7)')).toBeDefined();
    expect(screen.getByText('C (R) → E♭ (♭3) → B♭ (♭7) → C (R)')).toBeDefined();
    // The neck draws the handout's barre, and its name lists every dot.
    expect(document.querySelectorAll('svg.fretboard rect[rx="5"]')).toHaveLength(1);
    expect(screen.getByRole('img', { name: 'Cm7: string 5, fret 3, C (R); string 4, fret 1, E♭ (♭3); string 3, fret 3, B♭ (♭7); string 2, fret 1, C (R); barre at fret 1, strings 4 to 2' })).toBeDefined();
    fireEvent.click(within(screen.getByRole('group', { name: 'Label with' })).getByRole('button', { name: 'Notes' }));
    fireEvent.click(screen.getByRole('button', { name: 'C°7, root on string 6, fret 8' }));
    expect([...document.querySelectorAll('.ref-card[aria-pressed="true"] svg text')].map(n => n.textContent)).toContain('B♭♭');
  });

  it('brings the detail into view for a card chosen with the keyboard, and leads back to it', () => {
    renderReference();
    view('Seventh chords');
    // The detail sits far above the last row.
    const rect = vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({ top: -2000 } as DOMRect);
    const card = screen.getByRole('button', { name: 'C°7, root on string 5, fret 3' });
    card.focus();
    fireEvent.click(card, { detail: 0 });
    expect(document.activeElement).toBe(screen.getByRole('heading', { level: 2, name: 'C°7' }));
    fireEvent.click(screen.getByRole('button', { name: 'Back to the shape on the sheet' }));
    expect(document.activeElement).toBe(card);
    // The same card again: the detail comes back.
    fireEvent.click(card, { detail: 0 });
    expect(document.activeElement).toBe(screen.getByRole('heading', { level: 2, name: 'C°7' }));
    fireEvent.click(screen.getByRole('button', { name: 'Back to the shape on the sheet' }));
    // A pointer click updates the detail without moving focus.
    const other = screen.getByRole('button', { name: 'C7, root on string 6, fret 8' });
    other.focus();
    fireEvent.click(other, { detail: 1 });
    expect(document.activeElement).toBe(other);
    rect.mockRestore();
  });
});
