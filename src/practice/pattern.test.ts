import { describe, expect, it } from 'vitest';
import { layoutPattern, placeOf, fitScale } from './layout';
import { BAR_TICKS, bar, beamed, degreeOf, notesPerBeat, parseChord, patternPlan, placeBars, triplets } from './pattern';
import { neededSigns, writtenKeys } from './staff-room';

describe('a pattern’s notation', () => {
  it('reads rhythm, notes and the rows that go with them', () => {
    const { events } = bar('8 8t*3 qr 16*4 8', '3/7 h3/9 [x32010] 3/7b9 r3/7 1/5~ 1/5. 6/x_ 2/5+3/6', { fingers: '1 -', strokes: 'D U', chords: 'Am -*3 C' });
    expect(events.map(e => e.length)).toEqual([24, 16, 16, 16, 48, 12, 12, 12, 12, 24]);
    expect(events[1]).toMatchObject({ triplet: true, reach: 'h', stroke: 'U', notes: [{ string: 2, fret: 9 }] });
    expect(events[1].finger).toBeUndefined();
    // A chord is written from the 6th string and kept from the thickest one.
    expect(events[2].notes).toEqual([{ string: 4, fret: 3 }, { string: 3, fret: 2 }, { string: 2, fret: 0 }, { string: 1, fret: 1 }, { string: 0, fret: 0 }]);
    expect(events[3].notes).toEqual([{ string: 2, fret: 7, bend: 9 }]);
    expect(events[4]).toMatchObject({ notes: [], chord: 'C' });
    expect(events[6]).toMatchObject({ vibrato: true });
    expect(events[7]).toMatchObject({ short: true });
    expect(events[8]).toMatchObject({ palm: true, notes: [{ string: 5, dead: true }] });
  });

  it('refuses a bar that does not add up', () => {
    expect(() => bar('q q q', '1/5*3')).toThrow('lasts 3 beats');
    expect(() => bar('q*4', '1/5*3')).toThrow('more values than notes');
    expect(() => bar('q*3 qr', '1/5*4')).toThrow('more notes than values');
    expect(() => bar('w', '7/5')).toThrow('Unknown note');
    expect(() => parseChord('x3201')).toThrow('six strings');
  });

  it('counts the notes of each click, without the held ones', () => {
    const { events } = bar('8t*3 q 16*4 q', '3/5*3 =3/5 3/5*4 3/5');
    expect(notesPerBeat(events, 0)).toEqual([3, 0, 4, 1]);
  });

  it('groups short notes by the beat, and triplets under their number', () => {
    const { events } = bar('8 8 qt 8t 16t*6 8r 8', '3/5*11');
    expect(beamed(events).map(group => group.length)).toEqual([2, 1, 6, 1]);
    expect(triplets(events).map(({ count, joined }) => [count, joined])).toEqual([[3, false], [6, true]]);
  });

  it('names each note in its chord', () => {
    const [g] = bar('w', '1/3').events[0].notes;
    expect([degreeOf(g, 'C'), degreeOf(g, 'A'), degreeOf(g, 'E'), degreeOf(g, 'G')]).toEqual(['5', '♭7', '♭3', '1']);
  });
});

describe('what a pattern sounds like', () => {
  it('sounds a held, bent, released or pulsing note as one', () => {
    const { voices } = patternPlan([bar('q*4', '3/7b9 r3/7 =3/7 v3/7')]);
    expect(voices).toHaveLength(1);
    expect(voices[0]).toMatchObject({ tick: 0, ticks: 192, midi: 62, tone: 'open' });
    expect(voices[0].bends!.map(b => [b.tick, b.semitones])).toEqual([[0, 2], [48, 0], [144, 0.4], [168, 0]]);
  });

  it('rings until the string is played again, or stops at the written length', () => {
    const bars = [bar('q*4', '6/0 5/2 6/0 5/2')];
    expect(patternPlan(bars, { ring: true }).voices.map(v => v.ticks)).toEqual([96, 96, 96, 48]);
    expect(patternPlan(bars).voices.map(v => v.ticks)).toEqual([48, 48, 48, 48]);
  });

  it('strums down from the thickest string and up from the thinnest', () => {
    const { voices } = patternPlan([bar('h h', '[022000]*2', { strokes: 'D U' })]);
    const order = (tick: number) => voices.filter(v => v.tick === tick).sort((a, b) => a.delay! - b.delay!).map(v => v.midi);
    expect(order(0)).toEqual([40, 47, 52, 55, 59, 64]);
    expect(order(96)).toEqual([64, 59, 55, 52, 47, 40]);
  });

  it('clicks where the part asks, and counts in on every beat', () => {
    const bars = [bar('w', '6/0'), bar('w', '6/0')];
    const at = (clicks?: 'every' | 'two-four' | 'one') => patternPlan(bars, { clicks }).clicks.map(c => c.tick / 48);
    expect(at()).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
    expect(at('two-four')).toEqual([1, 3, 5, 7]);
    expect(at('one')).toEqual([0, 4]);
    expect(patternPlan(bars, { clicks: 'one' }).countIn.clicks).toHaveLength(4);
  });
});

describe('a pattern on the page', () => {
  const sixteenths = [1, 2, 3, 4].map(() => bar('16*16', '3/5*16'));
  const quarters = [1, 2, 3, 4].map(() => bar('q*4', '3/5*4'));
  const shape = (bars: typeof quarters, available: number) => layoutPattern(placeBars(bars), bars.length, { available }).lines.map(line => line.map(c => (c.to - c.from) / 48));

  it('keeps bars whole where they fit, shares them between lines, and splits them on a phone', () => {
    expect(shape(quarters, 1100)).toEqual([[4, 4, 4, 4]]);
    // Three would fit the first line: two and two read better.
    expect(shape(quarters, 730)).toEqual([[4, 4], [4, 4]]);
    expect(shape(sixteenths.slice(0, 1), 330)).toEqual([[2], [2]]);
    // At every width in between, a bar's parts are alone on their lines.
    for (let width = 200; width < 420; width += 2) expect(shape(sixteenths.slice(0, 1), width).every(line => line.length === 1)).toBe(true);
    expect(shape(sixteenths.slice(0, 1), 200)).toEqual([[1], [1], [1], [1]]);
  });

  it('gives every beat the same width, and finds a tick on its line only', () => {
    const { lines, beatWidth, width } = layoutPattern(placeBars(quarters), 4, { available: 730 });
    const [first, second] = lines;
    expect(placeOf(first, 48, beatWidth)! - placeOf(first, 0, beatWidth)!).toBeCloseTo(beatWidth);
    expect(placeOf(first, 2 * BAR_TICKS, beatWidth)).toBeNull();
    expect(placeOf(second, 2 * BAR_TICKS, beatWidth)).toBeGreaterThan(0);
    expect(first[first.length - 1].end).toBeLessThanOrEqual(width);
  });

  it('draws larger only while that takes no more lines', () => {
    const events = placeBars(quarters);
    const lines = (scale: number) => layoutPattern(events, 4, { available: 1500 / scale }).lines.length;
    const scale = fitScale(events, 4, { pixels: 1500, least: 1, most: 2 });
    expect(lines(1)).toBe(1);
    expect(lines(scale)).toBe(1);
    expect(lines(scale + 0.1)).toBeGreaterThan(1);
    expect(fitScale(events, 4, { pixels: 300, least: 1, most: 2 })).toBe(1);
  });

  it('writes each sharp once a bar, again on a new line, and takes it back with a natural', () => {
    const bars = [bar('q*4', '3/6 3/6 3/5 3/6'), bar('q*4', '3/6 3/7*3')];
    const events = placeBars(bars);
    expect(neededSigns(events, bars).flat()).toEqual(['#', '', 'n', '#', '#', '', '', '']);
    expect(neededSigns(events, bars, 48).flat().slice(0, 2)).toEqual(['#', '#']);
    // The line begins while a note from the one before is still sounding.
    const across = [bar('q. q. q', '3/6*3')];
    expect(neededSigns(placeBars(across), across, 96).flat()).toEqual(['#', '', '#']);
    const muted = [bar('q*4', '3/1 3/x 3/0 3/1')];
    expect(neededSigns(placeBars(muted), muted).flat()).toEqual(['#', '', 'n', '#']);
  });

  it('writes the sound of a bend, and leaves muted strings around a note to the tab', () => {
    const bars = [bar('h h', '3/7b9 [mmm7mm]')];
    expect(bars[0].events.map(e => writtenKeys(e, bars))).toEqual([['e/5'], ['d/5']]);
  });
});
