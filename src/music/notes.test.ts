import { describe, expect, it } from 'vitest';
import { inNotation } from './notes';

describe('lesson prose in the chosen note names', () => {
  it('turns Portuguese solfège into letters, accidentals included', () => {
    const prose = 'Dó♯ e Ré♭ soam igual: Mi–Fá e Si–Dó. A clave de sol marca o Sol; se a nota é Lá, siga até Lá2.';
    expect(inNotation(prose, 'letter', 'pt'))
      .toBe('C♯ e D♭ soam igual: E–F e B–C. A clave de sol marca o G; se a nota é A, siga até A2.');
    expect(inNotation(prose, 'solfege', 'pt')).toBe(prose);
    expect(inNotation(prose, 'both', 'pt')).toBe(prose);
    // Names inside other words stay.
    expect(inNotation('Minha Solução, Sim, Rés', 'letter', 'pt')).toBe('Minha Solução, Sim, Rés');
  });

  it('turns English letters into solfège, but not the article or joined letters', () => {
    const prose = 'A tuner shows EADGBE. From A: B♭, C and G. A 0 is open. A natural minor starts on A.';
    expect(inNotation(prose, 'solfege', 'en'))
      .toBe('A tuner shows EADGBE. From La: Ti♭, Do and Sol. A 0 is open. La natural minor starts on La.');
    expect(inNotation(prose, 'letter', 'en')).toBe(prose);
    expect(inNotation(prose, 'both', 'en')).toBe(prose);
    expect(inNotation('A major 3rd sounds bright. (A–C–E)', 'solfege', 'en')).toBe('A major 3rd sounds bright. (La–Do–Mi)');
  });

  it('writes a name given both ways once, unless both are asked for, and leaves the names of clefs', () => {
    const pt = 'No jogo Clave de Sol, a 2ª linha é o Sol (G) e a 1ª, o Mi (E). O 3º (B) espera.';
    expect(inNotation(pt, 'letter', 'pt')).toBe('No jogo Clave de Sol, a 2ª linha é o G e a 1ª, o E. O 3º (B) espera.');
    expect(inNotation(pt, 'solfege', 'pt')).toBe('No jogo Clave de Sol, a 2ª linha é o Sol e a 1ª, o Mi. O 3º (B) espera.');
    expect(inNotation(pt, 'both', 'pt')).toBe(pt);
    const en = 'The G clef makes line 2 a G (sol). A (la) in the 2nd space. E (high) stays.';
    expect(inNotation(en, 'letter', 'en')).toBe('The G clef makes line 2 a G. A in the 2nd space. E (high) stays.');
    expect(inNotation(en, 'solfege', 'en')).toBe('The G clef makes line 2 a Sol. La in the 2nd space. Mi (high) stays.');
    expect(inNotation(en, 'both', 'en')).toBe(en);
  });
});
