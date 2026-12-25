import { describe, expect, it } from 'vitest';
import { parseChord } from '../practice/pattern';
import {
  bassOf, chartProblems, chartSound, chordAt, chordsOf, eventsOf, jumpText, measure as m, parseChords, parseSymbol, pitchClassOf, playOrder, spelledTones, strums, VOICINGS,
  type Chart, type ChartMeasure,
} from './chart';
import { soundingMidi } from './guitar';

const chart = (...measures: ChartMeasure[]): Chart => ({ meter: '4/4', measures });
const order = (c: Chart) => playOrder(c).map(p => p.index + 1).join(' ');
const same = 'slashes' as const;

describe('the order measures are played in', () => {
  it('goes back at a repeat sign, to the opening one or to the start', () => {
    expect(order(chart(m('G'), m('C'), m('D')))).toBe('1 2 3');
    expect(order(chart(m('G'), m('C', same, { end: 2 }), m('D')))).toBe('1 2 1 2 3');
    expect(order(chart(m('G'), m('C', same, { start: true }), m('D', same, { end: 2 }), m('G')))).toBe('1 2 3 2 3 4');
    expect(order(chart(m('G', same, { start: true, end: 3 }), m('D')))).toBe('1 1 1 2');
  });

  it('starts each repeat after the one before it, and takes a closing sign alone back to there', () => {
    expect(order(chart(m('G', same, { start: true }), m('C', same, { end: 2 }), m('D', same, { start: true }), m('G', same, { end: 2 })))).toBe('1 2 1 2 3 4 3 4');
    expect(order(chart(m('G'), m('C', same, { end: 2 }), m('D'), m('G', same, { end: 2 })))).toBe('1 2 1 2 3 4 3 4');
  });

  it('plays each ending on its own time through', () => {
    const endings = chart(m('G', same, { start: true }), m('C'), m('D', same, { ending: [1], end: 2 }), m('G', same, { ending: [2] }), m('C'));
    expect(order(endings)).toBe('1 2 3 1 2 4 5');
    expect(playOrder(endings).map(p => p.pass)).toEqual([1, 1, 1, 2, 2, 2, 1]);
    // Endings longer than a measure, and one played twice before the last.
    expect(order(chart(m('G'), m('C', same, { ending: [1] }), m('D', same, { ending: [1], end: 2 }), m('G', same, { ending: [2] }), m('C', same, { ending: [2] }))))
      .toBe('1 2 3 1 4 5');
    expect(order(chart(m('G', same, { start: true }), m('C', same, { ending: [1, 2], end: 3 }), m('D', same, { ending: [3] })))).toBe('1 2 1 2 1 3');
  });

  it('goes back to the start or the segno, and stops at Fine only then', () => {
    expect(order(chart(m('G'), m('C', same, { fine: true }), m('D'), m('G', same, { jump: { to: 'start', until: 'fine' } })))).toBe('1 2 3 4 1 2');
    expect(order(chart(m('G'), m('C', same, { segno: true }), m('D', same, { fine: true }), m('G', same, { jump: { to: 'segno', until: 'fine' } })))).toBe('1 2 3 4 2 3');
  });

  it('jumps to the coda at "To Coda", only after the D.C. or D.S.', () => {
    const coda = (to: 'start' | 'segno') => chart(m('G'), m('C', same, to === 'segno' ? { segno: true } : {}), m('D', same, { toCoda: true }), m('G'),
      m('C', same, { jump: { to, until: 'coda' } }), m('D', same, { coda: true }), m('G'));
    expect(order(coda('start'))).toBe('1 2 3 4 5 1 2 3 6 7');
    expect(order(coda('segno'))).toBe('1 2 3 4 5 2 3 6 7');
  });

  it('takes no repeat again after a jump, and plays the last ending', () => {
    const both = chart(m('G', same, { start: true }), m('C', same, { ending: [1], end: 2 }), m('D', same, { ending: [2], fine: true }), m('G', same, { jump: { to: 'start', until: 'fine' } }));
    expect(order(both)).toBe('1 2 1 3 4 1 3');
    const plain = chart(m('G', same, { start: true }), m('C', same, { end: 2, fine: true }), m('D', same, { jump: { to: 'start', until: 'fine' } }));
    expect(order(plain)).toBe('1 2 1 2 3 1 2');
  });
});

describe('chords and measures', () => {
  it('spreads chords over a measure, or puts them where they are told', () => {
    expect(parseChords('G D', '4/4')).toEqual([{ symbol: 'G', beat: 1 }, { symbol: 'D', beat: 3 }]);
    expect(parseChords('G@1 D@4', '4/4')).toEqual([{ symbol: 'G', beat: 1 }, { symbol: 'D', beat: 4 }]);
    expect(parseChords('Am Dm G', '3/4').map(c => c.beat)).toEqual([1, 2, 3]);
    expect(parseChords('', '4/4')).toEqual([]);
  });

  it('keeps a chord until the next symbol, over bar lines too', () => {
    const c = chart(m('G@1 D@4'), m(''), m('C'), m('', 'same'));
    expect([0, 96, 143, 144].map(tick => chordAt(c, 0, tick))).toEqual(['G', 'G', 'G', 'D']);
    expect(chordAt(c, 1, 0)).toBe('D');
    expect(chordAt(c, 3, 48)).toBe('C');
    // A % repeats its measure's changes with it.
    const twice = chart(m('G D'), m('', 'same'));
    expect(chordsOf(twice, 1).map(x => x.symbol)).toEqual(['G', 'D']);
    expect(chordAt(twice, 1, 0)).toBe('G');
  });

  it('counts a slash as a beat, and a % as the measure before it', () => {
    const c = chart(m('G', strums('q 8 8 h')), m('', 'same'), m('C'));
    expect(eventsOf(c, 1)).toEqual(eventsOf(c, 0));
    expect(eventsOf(c, 2)).toHaveLength(4);
  });

  it('finds what cannot be read', () => {
    expect(chartProblems(chart(m('G'), m('C', same, { end: 2 })))).toEqual([]);
    expect(chartProblems(chart(m('G', strums('q q q'))))).toEqual(['measure 1: 144 ticks in 4/4']);
    expect(chartProblems(chart(m('G'), m('C', same, { jump: { to: 'segno', until: 'end' } })))).toContain('a segno and a D.S. go together');
    expect(chartProblems(chart(m('G'), m('', same, { segno: true }), m('C', same, { jump: { to: 'segno', until: 'end' } })))).toEqual(['measure 2: no chord where a passage starts']);
    expect(chartProblems(chart(m('G'), m('C', same, { jump: { to: 'start', until: 'end' } }), m('D')))).toContain('measure 2: nothing after D.C. is ever played');
  });

  it('puts a new chord over the strum that is pushed ahead of the bar line, not over what is tied to it', () => {
    expect(chartProblems(chart(m('Em', strums('q q q 8 8~')), m('C', strums('h h'))))).toEqual(['measure 2: C over a strum held from before']);
    expect(chartProblems(chart(m('Em', strums('q q q q~')), m('Em@1 C@2', strums('h h'))))).toHaveLength(2);
    expect(chartProblems(chart(m('Em', strums('q q q q~')), m('', 'same'), m('C', strums('h h'))))).toEqual(['measure 3: C over a strum held from before']);
    const pushed = chart(m('Em@1 C@4.5', strums('q q q 8 8~')), m('', strums('h h')));
    expect(chartProblems(pushed)).toEqual([]);
    expect(chordAt(pushed, 1, 0)).toBe('C');
    // It sounds from the "&" of 4 through the first half of the next measure.
    const c = chartSound(pushed).plan.voices.filter(v => v.tick === 168);
    expect(c).toHaveLength(5);
    expect(c.every(v => v.ticks === 24 + 96)).toBe(true);
  });

  it('writes jumps as charts print them', () => {
    expect([{ to: 'start', until: 'fine' }, { to: 'segno', until: 'coda' }, { to: 'segno', until: 'end' }].map(j => jumpText(j as never))).toEqual(['D.C. al Fine', 'D.S. al Coda', 'D.S.']);
  });
});

describe('chord symbols', () => {
  it.each(Object.keys(VOICINGS))('%s is played with its own notes, on its own bass', symbol => {
    const { tones, bass } = parseSymbol(symbol);
    const played = new Set(parseChord(VOICINGS[symbol]).map(p => soundingMidi(p) % 12));
    const allowed = new Set([...tones, pitchClassOf(bass)]);
    expect([...played].filter(pc => !allowed.has(pc))).toEqual([]);
    // The fifth may be left out, never the root, the third or the seventh.
    expect(tones.filter((_, i) => tones.length < 3 || i !== 2).filter(pc => !played.has(pc))).toEqual([]);
    expect(bassOf(symbol) % 12).toBe(pitchClassOf(bass));
  });

  it('spells the tones of a chord', () => {
    const names = (symbol: string) => spelledTones(symbol).map(n => n.letter + n.accidental).join(' ');
    expect([names('C'), names('D/F#'), names('F#m'), names('Bbmaj7'), names('E7'), names('Gm')]).toEqual(['C E G', 'D F# A', 'F# A C#', 'Bb D F A', 'E G# B D', 'G Bb D']);
  });
});

describe('how a chart sounds', () => {
  it('strums every slash of each measure in the order it is played', () => {
    const { plan, order: played } = chartSound(chart(m('G'), m('C', same, { end: 2 })));
    expect(played.map(p => p.index)).toEqual([0, 1, 0, 1]);
    expect(plan.length).toBe(4 * 192);
    expect(plan.clicks).toHaveLength(16);
    expect([...new Set(plan.voices.map(v => v.tick))]).toHaveLength(16);
  });

  it('holds a tied strum, and plays nothing at N.C. or in a rest', () => {
    const { plan } = chartSound(chart(m('G', strums('q 8 8~ q qr')), m('N.C.')));
    const starts = [...new Set(plan.voices.map(v => v.tick))];
    expect(starts).toEqual([0, 48, 72]);
    expect(plan.voices.filter(v => v.tick === 72).every(v => v.ticks === 72)).toBe(true);
  });

  it('plays a melody over its chords, swung where the chart says so', () => {
    const notes = { notes: [{ duration: '8', pitch: 'g/4' }, { duration: '8', pitch: 'a/4' }, { duration: 'q', pitch: 'b/4' }, { duration: 'h', pitch: 'g/4' }] } as const;
    const { plan } = chartSound({ meter: '4/4', swing: true, measures: [m('G', { notes: [...notes.notes] })] });
    expect(plan.voices.filter(v => v.gain > 0.2).map(v => v.tick)).toEqual([0, 32, 48, 96]);
    expect(plan.voices.filter(v => v.gain < 0.1)).toHaveLength(6);
  });
});
