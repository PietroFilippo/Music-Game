import { describe, expect, it } from 'vitest';
import { t } from '../i18n';
import { describeBars } from './describe';
import { layoutPattern, placeOf, fitScale, tabRows } from './layout';
import { BAR_TICKS, bar, beamed, covered, degreeOf, notesPerBeat, parseChord, patternPlan, placeBars, slurred, triplets } from './pattern';
import { neededSigns, staffHeight, writtenKeys } from './staff-room';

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

  it('reads the marks of a chart, together and in their order', () => {
    const { events } = bar('8*8', '3/7> 3/7. 3/7- 3/7>. 3/7>- 3/7>_ 4/7& S4/9');
    expect(events.map(({ accent, short, tenuto, palm, rings, reach }) => [accent && '>', short && '.', tenuto && '-', palm && '_', rings && '&', reach].filter(Boolean).join('')))
      .toEqual(['>', '.', '-', '>.', '>-', '>_', '&', 'S']);
    // Short and held at once make no sense.
    expect(() => bar('w', '3/7.-')).toThrow('Unknown notes');
  });

  it('puts one slur over what a stroke sounds, and one line under neighbors with the same words', () => {
    const { events } = bar('8*8', '3/5 h3/7 p3/5 4/7 s4/9 S4/7 4/5_ 4/5_');
    const at = (groups: typeof events[]) => groups.map(group => group.map(e => events.indexOf(e)));
    expect(at(slurred(events, ['h', 'p', 's']))).toEqual([[0, 1, 2], [3, 4]]);
    expect(at(covered(events, 'palm'))).toEqual([[6, 7]]);
    // The next string starts a slur of its own, and a release goes on under the one before it.
    const bent = bar('q*4', '3/7b9 r3/7 p3/5 4/7').events;
    expect(slurred(bent, ['h', 'p', 's', 'r']).map(group => group.length)).toEqual([3]);
    expect(slurred(bent, ['h', 'p', 's']).map(group => group.map(e => bent.indexOf(e)))).toEqual([[1, 2]]);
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

  it('plays an accent about 7 dB louder, a tenuto for all its value, and a staccato for half', () => {
    const { voices } = patternPlan([bar('q*4', '3/7 3/7> 3/7- 3/7.')]);
    expect(20 * Math.log10(voices[1].gain / voices[0].gain)).toBeCloseTo(6.8, 1);
    expect(voices.map(v => v.ticks)).toEqual([48, 48, 48, 24]);
    // Even in the loudest tone, one accented note stays clear of clipping.
    const [loud] = patternPlan([bar('w', '3/7>_')]).voices;
    expect(loud.gain * 1.4).toBeLessThan(0.8);
  });

  it('lets notes ring as far as the marked ones go, and no further', () => {
    const { voices } = patternPlan([bar('8*8', '4/7& 3/5& 2/5& 4/7& 3/5 2/5 4/5 3/5')]);
    // The first until its string is played again; the others until the first note without the mark.
    expect(voices.map(v => v.ticks)).toEqual([72, 72, 48, 24, 24, 24, 24, 24]);
  });

  it('goes on sounding through a slur in a chart, with a new pluck only where the pick plays', () => {
    const bars = [bar('8*8', '3/5 h3/7 p3/5 4/7 s4/9 4/9 S4/7 4/5')];
    const { voices } = patternPlan(bars, { legato: true });
    expect(voices.map(v => v.tick / 24)).toEqual([0, 3, 5, 6, 7]);
    expect(voices.map(v => v.ticks / 24)).toEqual([3, 2, 1, 1, 1]);
    expect(voices[0].bends!.map(b => [b.tick, b.semitones])).toEqual([[24, 2], [48, 0]]);
    // A hammer-on is there at once; a slide leaves before the note it goes to, to be there in time.
    expect(voices[0].bends![0].glide).toBeLessThan(0.02);
    expect(voices[1].bends).toEqual([{ tick: 16, semitones: 2, glide: expect.any(Number) }]);
    // The string slides up to a note that is picked again as well, which is as loud as any other.
    expect(voices[2].bends).toEqual([{ tick: 16, semitones: -2, glide: expect.any(Number) }]);
    expect(voices[3].gain).toBe(voices[0].gain);
    // The exercises keep a softer pluck for each.
    const plain = patternPlan(bars).voices;
    expect(plain).toHaveLength(8);
    expect(plain[1]).toMatchObject({ gain: voices[0].gain * 0.75, tone: 'open' });
    expect(plain[1].bends).toBeUndefined();
  });

  it('gives a string that does more than one note a sound that lasts, in a chart only', () => {
    const tones = (notes: string, legato: boolean) => patternPlan([bar('h h', notes)], { legato }).voices.map(v => v.tone);
    expect(tones('3/7b9 r3/7', true)).toEqual(['long']);
    expect(tones('3/7 3/7~', true)).toEqual(['open', 'long']);
    expect(tones('3/7b9 r3/7', false)).toEqual(['open']);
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

  it('leaves room for a chart’s slurs and for two signs on one note', () => {
    const plain = [bar('q*4', '2/5 2/8 2/5 2/8')];
    const slurs = [bar('q*4', '2/5 h2/8 p2/5 2/8')];
    const room = (bars: typeof plain, chart?: boolean) => staffHeight(placeBars(bars), bars, chart);
    expect(room(slurs, true).top).toBeGreaterThan(room(plain, true).top);
    // The exercises keep the room they had.
    expect(room(slurs)).toEqual(room(plain));
    const rows = (notes: string) => tabRows(bar('q*4', notes).events, plain).height;
    expect(rows('2/5> 2/8. 2/5 2/8')).toBe(rows('2/5 2/8 2/5 2/8'));
    expect(rows('2/5>. 2/8 2/5 2/8')).toBeGreaterThan(rows('2/5 2/8 2/5 2/8'));
  });
});

describe('a pattern in words', () => {
  const say = (notes: string, looks?: Parameters<typeof describeBars>[3], rhythm = '8*8') =>
    describeBars([bar(rhythm, notes)], (key, vars) => t(key, 'en', vars), 'en', looks)[0];

  it('names what is played in an exercise', () => {
    expect(say('3/7> 3/7-', undefined, 'h h')).toBe('Measure 1. 1: string 3 fret 7 (accented); 3: string 3 fret 7 (held to its end).');
    expect(say('3/5 S3/7', undefined, 'h h')).toContain('slide, picked again, string 3 fret 7');
  });

  it('says how a chart looks, without a name for any sign', () => {
    const text = say('3/5 h3/7 p3/5 4/7 S4/9 4/x 5/5_ 5/5_', { letters: false, highlight: [1, 2] });
    expect(text).toBe('Measure 1. 1: string 3 fret 5, string 3 fret 7, a curve joins it to the note before, ringed; '
      + '2: string 3 fret 5, a curve joins it to the note before, ringed, string 4 fret 7; '
      + '3: string 4 fret 9, a slanted line with no curve comes from the note before, string 4, an x; '
      + '4: string 5 fret 5, “P.M.” written below, where a dashed line begins, string 5 fret 5, the dashed line ends.');
    expect(say('3/5 h3/7', {}, 'h h')).toContain('a curve marked h joins it');
    expect(say('3/7b9 r3/7', { whole: '1' }, 'h h')).toBe('Measure 1. 1: string 3 fret 7, with an arrow up to “1”; 3: string 3 fret 7, in parentheses, with an arrow coming down to it.');
    expect(say('3/7b8', {}, 'w')).toContain('with an arrow up to “½”');
    expect(say('3/7', { ring: true }, 'w')).toBe('Measure 1. Below it all, “let ring”. 1: string 3 fret 7.');
  });
});
