import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { DiagramNote } from '../components/StaffDiagram';
import type { FretPosition } from '../music/guitar';
import type { NoteEvent, RhythmLine } from '../music/timing';
import { SettingsProvider } from '../SettingsContext';
import { ModuleFiveLesson } from './module-five';

// VexFlow needs a real layout engine: the drawings stand in as named images and keep what they were given.
const drawn = vi.hoisted(() => ({ staves: [] as DiagramNote[][], lines: [] as RhythmLine[] }));
vi.mock('../components/StaffDiagram', () => ({
  StaffDiagram: ({ notes }: { notes: DiagramNote[] }) => { drawn.staves.push(notes); return <div>Staff diagram</div>; },
}));
vi.mock('../components/MeasureNotation', () => ({
  MeasureNotation: ({ line, label }: { line: RhythmLine; label: string }) => { drawn.lines.push(line); return <div role="img" aria-label={label}>Measure</div>; },
}));

// Written pitch of each open string, 1st to 6th, typed here so that the lesson is checked against the tuning.
const OPEN = [76, 71, 67, 62, 57, 52];
const pitchAt = (p: FretPosition) => OPEN[p.string] + p.fret;
const E4_G4_A4_B4_C5 = [64, 67, 69, 71, 72];

function open(language: 'pt' | 'en', notation: 'letter' | 'solfege' = 'letter') {
  localStorage.setItem('musicgame.settings', JSON.stringify({ language, notation }));
  render(<SettingsProvider><ModuleFiveLesson id="quinta-posicao" onExit={() => {}} onPractice={() => {}} /></SettingsProvider>);
  const next = (times = 1) => {
    for (let i = 0; i < times; i++) {
      drawn.staves = [];
      drawn.lines = [];
      fireEvent.click(screen.getByRole('button', { name: language === 'pt' ? 'Próxima' : 'Next' }));
    }
  };
  const copy = () => document.querySelector('main .lesson-text')!.textContent!;
  const listens = () => screen.getAllByRole('button', { name: /^(Listen|Ouvir)/ }).map(b => b.textContent!.replace('▶', '').trim());
  return { next, copy, listens };
}

describe('the Fifth Position lesson', () => {
  it('puts one finger on each fret from 5 to 8', () => {
    const { copy } = open('en');
    expect(screen.getByRole('heading', { name: 'The hand at fret 5' })).toBeDefined();
    expect(copy()).toContain('the index finger is at fret 5, the middle finger at 6, the ring finger at 7 and the little finger at 8');
  });

  it('maps the natural notes string by string, in the notation chosen in Settings', () => {
    const { next, copy } = open('en');
    next();
    // The neck shows the map; its name says it.
    expect(screen.getByRole('img', { name: 'Natural notes on frets 5–8. string 6: A, B and C (frets 5, 7, 8); string 5: D, E and F (frets 5, 7, 8); '
      + 'string 4: G and A (frets 5, 7); string 3: C and D (frets 5, 7); string 2: E, F and G (frets 5, 6, 8); string 1: A, B and C (frets 5, 7, 8)' })).toBeDefined();
    expect(copy()).toContain('from A3 (string 6, fret 5) to C6 (string 1, fret 8)');
    // The index finger's note on every string, as drawn on the staff: the open strings, five frets up.
    const index = drawn.staves[drawn.staves.length - 1].map(note => note.label);
    expect(index).toEqual(['A3', 'D4', 'G4', 'C5', 'E5', 'A5']);
  });

  it('says it in Portuguese, with solfège', () => {
    const { next, copy } = open('pt', 'solfege');
    next();
    expect(screen.getByRole('img', { name: /^Notas naturais nas casas 5 a 8\. 6ª corda: Lá, Si e Dó \(casas 5, 7, 8\); 5ª corda/ })).toBeDefined();
    next();
    expect(screen.getByRole('heading', { name: 'As aberturas: Si4 primeiro' })).toBeDefined();
    expect(copy()).toContain('o indicador até a casa 4 (3ª corda, casa 4) ou o mínimo até a casa 9 (4ª corda, casa 9)');
    expect(copy()).toContain('Dó♯4, Fá♯4 e Sol♯5 também pedem');
  });

  it('draws one phrase twice: the same staff line, two tabs, one Listen button', () => {
    const { next, listens } = open('en');
    next(3);
    expect(screen.getByRole('heading', { name: 'One phrase in two positions' })).toBeDefined();
    const [first, fifth] = drawn.lines.slice(-2).map(line => line.measures.flat() as NoteEvent[]);
    for (const line of [first, fifth]) {
      expect(line.map(e => e.pitch)).toEqual(['e/4', 'g/4', 'a/4', 'b/4', 'c/5']);
      expect(line.map(e => pitchAt(e.position!))).toEqual(E4_G4_A4_B4_C5);
    }
    expect(Math.max(...first.map(e => e.position!.fret))).toBeLessThanOrEqual(4);
    expect(fifth.map(e => e.position!.fret)).toEqual([7, 5, 7, 9, 5]);
    // Each note is on a thicker string in fifth position, as the text says.
    first.forEach((e, i) => expect(fifth[i].position!.string).toBeGreaterThan(e.position!.string));
    expect([...document.querySelectorAll('figcaption')].map(f => f.textContent)).toEqual(['First position', 'Fifth position']);
    expect(screen.getAllByRole('img', { name: /^Staff with tab below.* Tab: string/ })).toHaveLength(2);
    expect(listens()).toEqual(['Listen']);
  });

  it('chooses a position by the lowest and highest note', () => {
    const { next, copy, listens } = open('en');
    next(4);
    expect(copy()).toContain('Anything below A3 calls for first position; anything above G♯5, for fifth.');
    expect(drawn.staves.slice(-2).map(notes => notes.map(note => note.label))).toEqual([['E3', 'G♯5'], ['A3', 'C6']]);
    expect(listens()).toEqual(['Listen: first', 'Listen: fifth']);
  });

  it('ends on the guitar with a scale that needs a stretch and a line to read that needs none', () => {
    const { next, copy, listens } = open('en');
    next(5);
    expect(screen.getByRole('heading', { name: 'On your guitar' })).toBeDefined();
    expect(copy()).toContain('string 6, fret 8 – string 5, frets 5, 7 and 8 – string 4, frets 5, 7 and 9 – string 3, fret 5.');
    // The line is on the staff alone, unnamed, and starts where the text says.
    const line = drawn.lines[drawn.lines.length - 1];
    const events = line.measures.flat() as NoteEvent[];
    expect(line.key).toBe('F');
    expect(events.every(e => e.position!.fret >= 5 && e.position!.fret <= 8)).toBe(true);
    expect(events[0].position).toEqual({ string: 4, fret: 8 });
    expect(copy()).toContain('It starts on F4 (string 5, fret 8) and, with B♭4 from the key signature, needs no stretch at all.');
    expect(screen.queryByRole('img', { name: /with tab below/ })).toBeNull();
    expect(listens()).toEqual(['Listen: C major', 'Listen: the line']);
    expect(screen.getByRole('button', { name: 'Practice' })).toBeDefined();
  });
});
