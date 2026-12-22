import { fireEvent, render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { SettingsProvider } from './SettingsContext';
import { Stats } from './Stats';
import { GAME_IDS } from './types';
import { dueItems, getAttempts, recordAttempt, setAskedTest } from './store/attempts';

// Stats on its own: every stored answer is to a question the course asks.
beforeEach(() => setAskedTest(() => true));
import { addFreePlay, allPractice, keepSession, recordRun, saveTempo } from './store/practice';
import { getScore, recordScore } from './store/scores';

function showStats(props: { onBack?: () => void; onStart?: (id: string) => void } = {}) {
  localStorage.setItem('musicgame.settings', JSON.stringify({ language: 'en' }));
  render(<SettingsProvider><Stats onBack={props.onBack ?? (() => {})} onStart={props.onStart} /></SettingsProvider>);
  const button = (name: string) => screen.getByRole('button', { name }) as HTMLButtonElement;
  const confirm = () => fireEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Delete' }));
  const row = (topic: string) => screen.getByRole('rowheader', { name: topic }).closest('[role=row]') as HTMLElement;
  return { button, confirm, row };
}

describe('stats empty state', () => {
  it('shows one line and starts with Module 1 when nothing is saved', () => {
    const onStart = vi.fn();
    const { button } = showStats({ onStart });
    expect(screen.getByText(/No plays yet/)).toBeDefined();
    expect(screen.queryByRole('table')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Reset all progress' })).toBeNull();
    fireEvent.click(button('Start with Module 1'));
    expect(onStart).toHaveBeenCalledWith('som-partitura');
  });

  it('goes back to Home from the empty state without a start action', () => {
    const onBack = vi.fn();
    const { button } = showStats({ onBack });
    fireEvent.click(button('Start with Module 1'));
    expect(onBack).toHaveBeenCalledTimes(1);
  });
});

describe('stats tables', () => {
  it('lists plays and scores with a header row, dashes and low labels', () => {
    recordScore('intervalos', 70, 'none');
    recordScore('intervalos', 30, 'none');
    const { row } = showStats();
    const fretboard = within(screen.getByRole('table', { name: 'Guitar fretboard and intervals' }));
    expect(fretboard.getAllByRole('columnheader').map(h => h.textContent)).toEqual(['Topic', 'Plays', 'Avg', 'Best', 'Last', 'Reset']);
    const intervals = within(row('Intervals'));
    expect(intervals.getAllByRole('cell').slice(0, 4).map(c => c.textContent)).toEqual(['2', '50%low', '70%', '30%low']);
    expect(intervals.getByRole('button', { name: 'Reset Intervals' })).toBeDefined();
    const strings = within(row('Strings and Tuning'));
    expect(strings.getAllByRole('cell').slice(0, 4).map(c => c.textContent)).toEqual(['—', '—', '—', '—']);
    expect(strings.queryByRole('button')).toBeNull();
  });

  it('lists the Module 5 reading topics in their own table', () => {
    recordScore('primeira-posicao', 90, 'none');
    recordAttempt('notas-agudas', 'ottava-c/5', 'wrong', 900);
    const { row } = showStats();
    const reading = within(screen.getByRole('region', { name: 'Reading on the guitar' }));
    expect(reading.getByText('Module 5')).toBeDefined();
    expect(reading.getByText('1 due for review')).toBeDefined();
    expect(reading.getAllByRole('rowheader').map(h => h.textContent))
      .toEqual(['Low Notes — Ledger Lines Below', 'First Position', 'Rests', 'Counting Eighths', 'Dots and Ties', 'Time Signatures',
        'Key Signatures', 'Accidentals in the Measure', 'High Notes, 8va and the Clef with an\u00a08', 'Fifth Position']);
    expect(within(row('First Position')).getAllByRole('cell').slice(0, 4).map(c => c.textContent)).toEqual(['1', '90%', '90%', '90%']);
    expect(within(row('High Notes, 8va and the Clef with an\u00a08')).getByRole('button', { name: /^Reset/ })).toBeDefined();
  });

  it('sums plays, the average, topics played and due reviews in the tiles', () => {
    recordScore('pauta-i', 80, 'none');
    recordScore('pauta-i', 60, 'none');
    recordAttempt('clave-sol', 'b/4', 'wrong', 900);
    showStats();
    const tile = (label: string) => screen.getByText(label).parentElement!.querySelector('b')!.textContent;
    expect(tile('plays')).toBe('2');
    expect(tile('overall average')).toBe('70%');
    expect(tile('topics played')).toBe(`1/${GAME_IDS.length}`);
    expect(tile('due for review')).toBe('1');
  });
});

describe('stats resets and reviews', () => {
  it('resets a topic that has answer history but no score, review boxes included', () => {
    // One question answered, then the quiz was left: an attempt but no score.
    recordAttempt('clave-sol', 'b/4', 'wrong', 900);
    recordAttempt('notacao-alfabetica', 'D-true', 'wrong', 900);
    const { button, confirm } = showStats();
    const foundations = within(screen.getByRole('region', { name: 'First notes on the staff and the guitar' }));
    expect(foundations.getByText('2 due for review')).toBeDefined();
    expect(screen.queryByRole('button', { name: 'Reset The Staff: Lines and Spaces' })).toBeNull();
    fireEvent.click(button('Reset Treble Clef and Landmark Notes'));
    confirm();
    expect(getAttempts('clave-sol')).toEqual({});
    expect(dueItems(['clave-sol', 'notacao-alfabetica']).map(c => c.itemId)).toEqual(['D-true']);
    expect(foundations.getByText('1 due for review')).toBeDefined();
    expect(screen.queryByRole('button', { name: 'Reset Treble Clef and Landmark Notes' })).toBeNull();
    expect(button('Reset all progress')).toBeDefined();
  });

  it('resets all scores, answer history and exercises, and keeps free-play notes', () => {
    recordScore('pauta-i', 80, 'none');
    recordAttempt('pauta-i', 'g/4', 'correct', 900);
    recordAttempt('oitavas', 'octave-5:3', 'wrong', 900);
    saveTempo('swing', 'line', 90);
    addFreePlay({ at: '2026-12-01T10:00:00.000Z', seconds: 60, note: 'a riff' });
    const { button, confirm } = showStats();
    fireEvent.click(button('Reset all progress'));
    confirm();
    expect(getScore('pauta-i')).toBeUndefined();
    expect(allPractice()).toMatchObject({ exercises: {}, freePlay: [{ note: 'a riff' }] });
    expect(getAttempts('pauta-i')).toEqual({});
    expect(getAttempts('oitavas')).toEqual({});
    expect(screen.queryByText(/due for review/)).toBeNull();
    expect(button('Start with Module 1')).toBeDefined();
  });
});

describe('practice on the guitar', () => {
  it('shows the time lately and the tempo of each exercise, before any quiz too', async () => {
    const ago = (days: number, minutes = 0) => new Date(Date.now() - days * 86_400_000 - minutes * 60_000).toISOString();
    recordRun('swing', { at: ago(20), part: 'triplets', tempo: 60, clean: true, seconds: 20 });
    keepSession({ at: ago(1), from: ago(1, 25), seconds: 1200, minutes: 20, exercises: ['swing'], note: '' });
    addFreePlay({ at: ago(10), seconds: 3600, note: '' });
    showStats();
    const practice = within(await screen.findByRole('region', { name: 'On the guitar' }, { timeout: 10_000 }));
    const tile = (label: string) => practice.getByText(label).parentElement!.querySelector('b')!.textContent;
    expect(tile('in the last 7 days')).toBe('20 min');
    expect(tile('in the last 30 days')).toBe('1 h 20');
    expect(tile('exercises practiced')).toBe('1/44');
    expect(practice.getByText(/^\d+ \w+: 60 bpm$/, { selector: 'li' })).toBeDefined();
    expect(screen.getByRole('button', { name: 'Start with Module 1' })).toBeDefined();
  });
});

describe('stats and history of removed topics', () => {
  it('offers Reset when the only history belongs to a topic the course no longer has', () => {
    localStorage.setItem('musicgame.settings', JSON.stringify({ language: 'en' }));
    const record = { seen: 1, correct: 0, streak: 0, last: 'wrong', lastSeen: '2026-12-01T10:00:00.000Z', avgMs: 900, box: 1 };
    localStorage.setItem('musicgame.attempts', JSON.stringify({ 'removed-topic': { 'old-question': record } }));
    const { button, confirm } = showStats();
    fireEvent.click(button('Reset all progress'));
    confirm();
    expect(localStorage.getItem('musicgame.attempts')).toBeNull();
  });
});
