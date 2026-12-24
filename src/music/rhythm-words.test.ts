import { describe, expect, it } from 'vitest';
import { beatsText, valueName } from './rhythm';
import { describeEvent, describeLine, describeRest } from './staff-place';
import { buildLine } from './timing';

describe('rhythm values in words', () => {
  it('names notes and rests, singular and plural, dotted too', () => {
    expect(valueName({ duration: 'q' }, 'en')).toBe('quarter note');
    expect(valueName({ duration: 'h', rest: true }, 'en')).toBe('half rest');
    expect(valueName({ duration: 'q', dot: true }, 'en')).toBe('dotted quarter note');
    expect(valueName({ duration: 'q' }, 'en', 3)).toBe('quarter notes');
    expect(valueName({ duration: 'q' }, 'pt')).toBe('semínima');
    expect(valueName({ duration: 'w', rest: true }, 'pt')).toBe('pausa de semibreve');
    expect(valueName({ duration: '8', rest: true }, 'pt', 2)).toBe('pausas de colcheia');
    expect(valueName({ duration: 'h', dot: true }, 'pt', 2)).toBe('mínimas pontuadas');
  });

  it('names the values of a triplet', () => {
    expect(valueName({ duration: '8', triplet: true }, 'en')).toBe('triplet eighth note');
    expect(valueName({ duration: 'q', triplet: true, rest: true }, 'pt')).toBe('pausa de semínima de tercina');
  });

  it('writes quarters and thirds of a beat', () => {
    expect([0.25, 0.75, 1 / 3, 2 / 3, 1.25, 1 + 2 / 3].map(b => beatsText(b, 'en')))
      .toEqual(['a quarter of a beat', 'three quarters of a beat', 'a third of a beat', 'two thirds of a beat', '1¼ beats', '1⅔ beats']);
    expect([0.25, 1 / 3, 1.25, 2 + 1 / 3].map(b => beatsText(b, 'pt'))).toEqual(['um quarto de tempo', 'um terço de tempo', '1 tempo e um quarto', '2 tempos e um terço']);
  });

  it('writes lengths in beats', () => {
    expect([0.5, 1, 2, 3.5].map(b => beatsText(b, 'en'))).toEqual(['half a beat', '1 beat', '2 beats', '3½ beats']);
    expect([0.5, 1, 2, 3.5].map(b => beatsText(b, 'pt'))).toEqual(['meio tempo', '1 tempo', '2 tempos', '3 tempos e meio']);
  });
});

describe('rests and lines for screen readers', () => {
  it('tells the whole rest from the half rest by where it hangs or sits', () => {
    expect(describeRest('w', 'en')).toBe('a rest shaped like a small block, hanging from the 4th line');
    expect(describeRest('h', 'en')).toBe('a rest shaped like a small block, sitting on the 3rd line');
    expect(describeRest('w', 'pt')).toBe('uma pausa em forma de bloco, pendurada na 4ª linha');
    expect(describeRest('h', 'pt')).toBe('uma pausa em forma de bloco, sentada sobre a 3ª linha');
    expect(describeEvent({ duration: 'q', dot: true, tie: true, pitch: 'b/4' }, 'en'))
      .toBe('a filled notehead with a stem, with a dot after it, tied to the next note');
  });

  it('lists a line in order, numbered across measures, marking the ringed value and the box', () => {
    const line = buildLine('4/4', 'q qr h | 8 8 qr hr', Array(4).fill('b/4'));
    expect(describeLine(line, 'en', { highlight: 1, placeholder: 6 })).toBe('Staff alone, in 4/4, 2 measures. '
      + 'Measure 1: 1) a filled notehead with a stem; 2) an upright zigzag rest, ringed; 3) a hollow notehead with a stem. '
      + 'Measure 2: 4) a filled notehead with a stem joined to a neighboring note by a beam; '
      + '5) a filled notehead with a stem joined to a neighboring note by a beam; 6) an upright zigzag rest; 7) a dashed box with a question mark.');
    expect(describeLine(buildLine('4/4', 'q qr h', ['b/4', 'b/4']), 'pt'))
      .toBe('Pauta sem tablatura, em 4/4, um compasso: 1) cabeça cheia, com haste; 2) uma pausa em zigue-zague, de pé; 3) cabeça vazada, com haste.');
    expect(describeLine(buildLine('6/8', '8 | qd qd', ['b/4', 'b/4', 'b/4'], undefined, { pickup: true }), 'en'))
      .toMatch(/^Staff alone, in 6\/8, 2 measures, the first one partial\. Measure 1: 1\) a filled notehead with a stem and a flag\./);
    // An eighth beside the box keeps its flag: the value behind the box is not drawn, so nothing beams to it.
    expect(describeLine(buildLine('4/4', 'h q 8 8', Array(4).fill('b/4')), 'en', { placeholder: 3 }))
      .toBe('Staff alone, in 4/4, one measure: 1) a hollow notehead with a stem; 2) a filled notehead with a stem; '
        + '3) a filled notehead with a stem and a flag; 4) a dashed box with a question mark.');
  });

  it('says which value of a triplet each is, and that a line is swung', () => {
    const line = buildLine('2/4', '8t 8t 8t q', Array(4).fill('b/4'), undefined, { swing: true });
    expect(describeLine(line, 'en')).toMatch(/^Staff alone, in 2\/4, one measure, marked swing at the start: 1\) .*, 1st of 3 values marked with a 3; 2\) .*, 2nd of 3/);
    expect(describeLine(line, 'pt')).toContain('3ª de 3 figuras marcadas com um 3; 4) cabeça cheia, com haste.');
  });
});
