import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { SettingsProvider } from '../SettingsContext';
import { ModuleFiveLesson } from './module-five';

// VexFlow needs a real layout engine: the drawings stand in as named images, with the names written under the notes.
vi.mock('../components/MeasureNotation', () => ({
  MeasureNotation: ({ label, names }: { label: string; names?: string[] }) => <div role="img" aria-label={label}>{names?.join(' ')}</div>,
}));
vi.mock('../components/StaffDiagram', () => ({
  StaffDiagram: ({ label, signature, notes = [] }: { label?: string; signature?: string; notes?: { vexKey: string; label?: string }[] }) => (
    <div role="img" aria-label={label ?? `${signature}: ${notes.map(n => `${n.vexKey} ${n.label}`).join(', ')}`} />
  ),
}));

function open(id: 'armaduras' | 'acidentes-compasso', language: 'pt' | 'en', notation = 'letter') {
  localStorage.setItem('musicgame.settings', JSON.stringify({ language, notation }));
  render(<SettingsProvider><ModuleFiveLesson id={id} onExit={() => {}} onPractice={() => {}} /></SettingsProvider>);
  return {
    next: (times = 1) => {
      for (let i = 0; i < times; i++) fireEvent.click(screen.getByRole('button', { name: language === 'pt' ? 'Próxima' : 'Next' }));
    },
    title: () => document.querySelector('main h2')!.textContent,
    copy: () => document.querySelector('main .lesson-text')!.textContent!,
    drawings: () => screen.getAllByRole('img').map(e => e.getAttribute('aria-label')!),
    // The lines only: the neck is an image too, an SVG with its own labels.
    names: () => screen.getAllByRole('img').filter(e => e.tagName === 'DIV').map(e => e.textContent).filter(Boolean),
    listens: () => screen.getAllByRole('button').filter(b => b.className === 'hear-button').map(b => b.textContent!.replace('▶', '').trim()),
  };
}

describe('the Key Signatures lesson', () => {
  it('shows one tune with a sign on each note and with a signature', () => {
    const { drawings, names, copy } = open('armaduras', 'en');
    expect(names()).toEqual(['D F♯ A F♯ C♯ D', 'D F♯ A F♯ C♯ D']);
    expect(drawings()[0]).toMatch(/no key signature.*2\) in the 1st space, with a sharp/);
    expect(drawings()[1]).toMatch(/a key signature of two sharps.*2\) in the 1st space;/);
    expect(copy()).toContain('every F is F♯ and every C is C♯');
  });

  it('applies the sign in three octaves, bare on the staff', () => {
    const { next, drawings, copy } = open('armaduras', 'pt', 'solfege');
    next();
    expect(drawings()[0]).toBe('G: f/3 Fá♯3, f/4 Fá♯4, f/5 Fá♯5');
    expect(copy()).toContain('Fá♯3, 6ª corda, casa 2; Fá♯4, 4ª corda, casa 4; Fá♯5, 1ª corda, casa 2');
  });

  it('gives the order of the signs and the major key each signature names', () => {
    const { next, title, copy, drawings, listens } = open('armaduras', 'en');
    next(2);
    expect(title()).toBe('Sharps: F, C, G, D');
    expect(copy()).toContain('F♯ → G major; C♯ → D major; G♯ → A major; D♯ → E major');
    expect(drawings()).toHaveLength(4);
    expect(drawings()[2]).toBe('Treble staff, a key signature of three sharps: on the 5th line, in the 3rd space, in the space just above the staff.');
    next();
    expect(title()).toBe('Flats: B, E');
    expect(copy()).toContain('A single flat, B♭, is F major');
    expect(copy()).toContain('the second-to-last is B♭, so the key is B♭ major');
    expect(listens()).toEqual(['F major', 'B♭ major']);
  });

  it('tells a major key from its relative minor by where the tune rests', () => {
    const { next, copy, names, listens } = open('armaduras', 'pt', 'solfege');
    next(4);
    expect(copy()).toContain('Dó maior – Lá menor; Sol maior – Mi menor; Ré maior – Si menor; Lá maior – Fá♯ menor; Mi maior – Dó♯ menor; Fá maior – Ré menor; Si♭ maior – Sol menor');
    expect(names()).toEqual(['Ré Sol Si Lá Mi Fá♯ Sol', 'Mi Sol Si Lá Fá♯ Ré♯ Mi']);
    expect(listens()).toEqual(['Sol maior', 'Mi menor']);
  });

  it('ends on the guitar with a line to read, without its names', () => {
    const { next, names, copy } = open('armaduras', 'en');
    next(5);
    expect(names()).toEqual([]);
    expect(copy()).toContain('from G3 (string 6, fret 3) to G5 (string 1, fret 3)');
    expect(copy()).toContain('string 2, fret 3 – string 2, fret 2 – open string 2 – string 3, fret 2 – open string 3 – string 4, fret 4 – open string 4');
    expect(screen.getByRole('button', { name: 'Practice' })).toBeDefined();
  });
});

describe('the Accidentals in the Measure lesson', () => {
  // The names under each line are read back from the rules, so the text's note numbers must agree with them.
  it('walks through the barline, the octave, the natural, the tie and the reminder', () => {
    const { next, names, copy, drawings } = open('acidentes-compasso', 'en');
    expect(names()).toEqual(['F♯ G F♯ E F E C']);
    expect(copy()).toContain('Note 3 is in the same space and needs no sign: it is F♯ too');
    expect(copy()).toContain('note 5 is F natural again');
    next();
    expect(names()).toEqual(['F♯ A D F E']);
    expect(copy()).toContain('F♯4 at string 4, fret 4, and F5 at string 1, fret 1');
    next();
    expect(names()).toEqual(['F♯ G F E', 'A B C B B♭ A']);
    expect(copy()).toContain('note 5 is B♭. To have B♭ again before the barline, a ♭ would have to be written.');
    next();
    expect(names()).toEqual(['E F♯ F♯ E F']);
    expect(drawings()[0]).toMatch(/2\) in the 1st space, with a sharp, tied to the next note\. Measure 2: 3\) in the 1st space; .* 5\) in the 1st space\./);
    next();
    expect(names()).toEqual(['B C♯ D C B G']);
    expect(drawings()[0]).toMatch(/4\) in the 3rd space, with a natural sign in parentheses/);
    expect(copy()).toContain('note 4 would be C natural anyway');
  });

  it('ends on the guitar with a line that mixes signature, natural and barline', () => {
    const { next, names, copy } = open('acidentes-compasso', 'pt', 'solfege');
    next(5);
    expect(names()).toEqual([]);
    expect(copy()).toContain('Confira os nomes: Sol, Fá, Ré, Fá, Fá♯, Sol');
    expect(copy()).toContain('3ª corda solta – 4ª corda, casa 3 – 4ª corda solta – 4ª corda, casa 3 – 4ª corda, casa 4 – 3ª corda solta');
  });
});
