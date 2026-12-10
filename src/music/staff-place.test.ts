import { describe, expect, it } from 'vitest';
import { LANGUAGES } from '../types';
import { spell } from './notes';
import { describeFigure, describeLine, describeRingedNote, describeStaffNote, placeWithAccidental, staffPlace, staffStep } from './staff-place';
import { buildLine } from './timing';

// Every written note from E3 to E6, natural or spelled with a sharp and with a flat.
const KEYS = [...new Set(Array.from({ length: 88 - 52 + 1 }, (_, i) => 52 + i).flatMap(midi =>
  (['#', 'b'] as const).map(prefer => {
    const note = spell(midi % 12, prefer);
    return `${note.letter.toLowerCase()}${note.accidental}/${Math.floor(midi / 12) - 1}`;
  })))];

// Note names a label must not give away: letters with an octave, and solfège syllables.
const NAMES = /(?<!\p{L})([A-G][#♯b♭]?\d?|Dó|Ré|Mi|Fá|Sol|Lá|Si|Do|Re|Fa|La|Ti)(?!\p{L})/u;

describe('staff places', () => {
  it('counts lines and spaces from the bottom line', () => {
    expect(['e/3', 'c/4', 'd/4', 'e/4', 'f/5', 'g/5', 'e/6'].map(staffStep)).toEqual([-7, -2, -1, 0, 8, 9, 14]);
  });

  it('names each place in English and Portuguese', () => {
    const en = (key: string) => staffPlace(key, 'en');
    const pt = (key: string) => staffPlace(key, 'pt');
    expect(en('e/3')).toBe('in the space below the 3rd ledger line below the staff');
    expect(en('f/3')).toBe('on the 3rd ledger line below the staff');
    expect(en('b/3')).toBe('in the space between the 1st and 2nd ledger lines below the staff');
    expect(en('d/4')).toBe('in the space just below the staff');
    expect(en('e/4')).toBe('on the 1st line');
    expect(en('c/5')).toBe('in the 3rd space');
    expect(staffPlace('c/5', 'en', { fromBottom: true })).toBe('in the 3rd space from the bottom');
    expect(en('g/5')).toBe('in the space just above the staff');
    expect(en('b/5')).toBe('in the space between the 1st and 2nd ledger lines above the staff');
    expect(en('e/6')).toBe('on the 3rd ledger line above the staff');
    expect(pt('a/3')).toBe('na 2ª linha suplementar inferior');
    expect(pt('g/3')).toBe('no espaço entre a 2ª e a 3ª linhas suplementares inferiores');
    expect(staffPlace('g/4', 'pt', { fromBottom: true })).toBe('na 2ª linha, contando de baixo');
    expect(pt('d/6')).toBe('no espaço entre a 2ª e a 3ª linhas suplementares superiores');
    expect(placeWithAccidental('bb/3', 'pt')).toBe('no espaço entre a 1ª e a 2ª linhas suplementares inferiores, com bemol');
    expect(placeWithAccidental('c#/6', 'en')).toBe('on the 2nd ledger line above the staff, with a sharp');
  });
});

describe('staff descriptions for screen readers', () => {
  it.each(LANGUAGES)('describe every note from E3 to E6 without naming it [%s]', language => {
    expect(KEYS.length).toBeGreaterThan(50);
    const seen = new Map<string, string>();
    for (const key of KEYS) {
      for (const signs of [{}, { ottava: true }, { clef: 'treble8' as const }]) {
        const label = describeStaffNote(key, language, signs);
        expect(label, key).not.toMatch(NAMES);
        expect(label).toMatch(/\.$/);
        // One description per place, accidental and sign: two notes read alike only if they are written alike.
        const written = `${staffStep(key)}${key.split('/')[0].slice(1)}${JSON.stringify(signs)}`;
        const other = seen.get(label);
        expect(other === undefined || other === written, `${label} for ${key}`).toBe(true);
        seen.set(label, written);
      }
      expect(describeRingedNote(key, 1, language)).not.toMatch(NAMES);
    }
  });

  it('names the place, the accidental and the octave signs', () => {
    expect(describeStaffNote('e/3', 'en')).toBe('Treble staff: one note in the space below the 3rd ledger line below the staff.');
    expect(describeStaffNote('g/4', 'en')).toBe('Treble staff: one note on the 2nd line from the bottom.');
    expect(describeStaffNote('c#/5', 'en', { ottava: true }))
      .toBe('Treble staff: one note in the 3rd space from the bottom, with a sharp, under an 8va bracket.');
    expect(describeStaffNote('c/5', 'en', { ottava: true })).not.toBe(describeStaffNote('c#/5', 'en', { ottava: true }));
    expect(describeStaffNote('e/4', 'en', { clef: 'treble8' })).toBe('Staff with a treble clef that has an 8 below it: one note on the 1st line from the bottom.');
    expect(describeStaffNote('bb/3', 'pt')).toBe('Pauta na clave de sol: uma nota no espaço entre a 1ª e a 2ª linhas suplementares inferiores, com bemol.');
    expect(describeStaffNote('e/4', 'pt', { clef: 'treble8' })).toBe('Pauta na clave de sol oitavada, com um 8 embaixo: uma nota na 1ª linha, contando de baixo.');
    expect(describeStaffNote('d/5', 'pt', { ottava: true })).toBe('Pauta na clave de sol: uma nota na 4ª linha, contando de baixo, sob um colchete de 8va.');
    expect(describeRingedNote('f#/4', 1, 'en')).toBe('note 2 is ringed, in the 1st space from the bottom, with a sharp');
  });

  it('describes a line without its meter or its bar lines when they are the question, and says where each beam groups', () => {
    const sixEight = buildLine('6/8', '8 8 8 qd | q 8 8 8 8', Array<string>(9).fill('g/4'));
    const beamed = 'a filled notehead with a stem joined to a neighboring note by a beam';
    expect(describeLine(sixEight, 'en')).toBe(`Staff alone, in 6/8, 2 measures. Measure 1: 1) ${beamed}; 2) ${beamed}; 3) ${beamed}; `
      + '4) a filled notehead with a stem, with a dot after it. Measure 2: 5) a filled notehead with a stem; '
      + `6) a filled notehead with a stem and a flag; 7) ${beamed}; 8) ${beamed}; 9) ${beamed}.`);
    const hidden = describeLine(sixEight, 'en', { meter: false, groups: true });
    expect(hidden).toMatch(/^Staff alone, with a box and a question mark where the time signature goes, 2 measures\. Measure 1: 1\) a filled notehead with a stem, the first of three notes joined by a beam; 2\) [^;]*the second of three/);
    expect(hidden).toContain('6) a filled notehead with a stem and a flag; 7) a filled notehead with a stem, the first of three notes joined by a beam;');
    expect(hidden).not.toMatch(/6\/8/);
    expect(describeLine(sixEight, 'pt', { meter: false, groups: true }))
      .toContain('Pauta sem tablatura, com um quadro e um ponto de interrogação no lugar da fórmula de compasso, 2 compassos. Compasso 1: 1) cabeça cheia, com haste, a primeira de três notas unidas por uma barra de ligação;');
    const threeFour = buildLine('3/4', 'q 8 8 q | h q', Array<string>(6).fill('g/4'));
    expect(describeLine(threeFour, 'en', { meter: false, groups: true }))
      .toContain('2) a filled notehead with a stem, the first of two notes joined by a beam; 3) a filled notehead with a stem, the second of two notes');
    const open = describeLine(threeFour, 'en', { bars: false });
    expect(open).toBe(`Staff alone, in 3/4, with no bar lines before the final one: 1) a filled notehead with a stem; 2) ${beamed}; 3) ${beamed}; `
      + '4) a filled notehead with a stem; 5) a hollow notehead with a stem; 6) a filled notehead with a stem.');
    expect(describeLine(threeFour, 'pt', { bars: false })).toMatch(/^Pauta sem tablatura, em 3\/4, sem barras de compasso antes da barra final: 1\) /);
    expect(open).not.toMatch(/[Mm]easure/);
  });

  it('tells double accidentals apart from naturals, as the staff draws them', () => {
    expect(describeStaffNote('d##/4', 'en')).toBe('Treble staff: one note in the space just below the staff, with a double sharp.');
    expect(describeStaffNote('ebb/4', 'pt')).toBe('Pauta na clave de sol: uma nota na 1ª linha, contando de baixo, com dobrado bemol.');
    expect(describeStaffNote('d##/4', 'en')).not.toBe(describeStaffNote('d/4', 'en'));
  });

  it('describes how a rhythm figure is drawn without saying how long it lasts', () => {
    const LENGTHS = /beat|tempo|whole|half|quarter|eighth|semibreve|mínima|semínima|colcheia/i;
    for (const language of ['pt', 'en'] as const) {
      const figures = (['w', 'h', 'q', '8'] as const).map(d => describeFigure(d, language));
      figures.push(describeFigure('8', language, true));
      for (const figure of figures) expect(figure).not.toMatch(LENGTHS);
      expect(new Set(figures).size).toBe(5);
    }
    expect(describeFigure('q', 'en')).toBe('a filled notehead with a stem');
    // With a figure, the ringed note is described figure first, then its place.
    expect(describeRingedNote('f#/4', 1, 'en', describeFigure('8', 'en', true)))
      .toBe('note 2 is ringed: a filled notehead with a stem joined to a neighboring note by a beam, in the 1st space from the bottom, with a sharp');
    expect(describeRingedNote('g/4', 0, 'pt', describeFigure('h', 'pt')))
      .toBe('a nota 1 está circulada: cabeça vazada, com haste, na 2ª linha, contando de baixo');
  });
});
