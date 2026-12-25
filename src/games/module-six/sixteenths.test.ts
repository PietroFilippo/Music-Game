import { describe, expect, it } from 'vitest';
import { createQuestionGroups } from './questions';
import {
  bestGuess, checkHearing, checkOnsets, checkTapping, checkTopic, choiceOf, correctLabel, expectLine, rhythmOf, syllableOf, tally, tapOf, tokens,
} from './rhythm.fixtures';
import { mirrored, SIXTEENTH_HEAR_ITEMS, SIXTEENTH_RING_LINES, SIXTEENTH_TAP_LINES } from './sixteenths';

// Every answer is recomputed from the rhythm text, without the timing model (rhythm.fixtures.ts).
const [ringed, heard, tapped] = createQuestionGroups('semicolcheias', 'en', 'letter');

describe('counting sixteenths: every line', () => {
  it('keeps to the figures of the topic, short enough to read', () => {
    const rhythms = [...SIXTEENTH_RING_LINES, ...SIXTEENTH_TAP_LINES].map(l => l.rhythm).concat(SIXTEENTH_HEAR_ITEMS.flatMap(i => i.rhythms));
    for (const rhythm of rhythms) {
      const ts = tokens(rhythm);
      // No dots, ties or triplets yet, and no note that holds over the "&": sixteenth-eighth-sixteenth is topic 2's.
      expect(ts.some(t => t.dot || t.tie || t.triplet), rhythm).toBe(false);
      for (const t of ts) if (t.value === '8') expect(t.onset % 6, rhythm).toBe(0);
      for (const t of ts) if (['q', 'h', 'w'].includes(t.value)) expect(t.onset % 12, rhythm).toBe(0);
      expect(Math.max(...tally2(ts.map(t => t.measure))), rhythm).toBeLessThanOrEqual(12);
    }
    // Only a wrong choice to hear may have no sixteenth.
    const asked = [...SIXTEENTH_RING_LINES, ...SIXTEENTH_TAP_LINES].map(l => l.rhythm).concat(SIXTEENTH_HEAR_ITEMS.map(i => i.rhythms[0]));
    for (const rhythm of asked) expect(tokens(rhythm).some(t => t.value === '16'), rhythm).toBe(true);
    // Every figure is met in every type of question: four sixteenths, both ways round, and after a rest.
    for (const group of [SIXTEENTH_RING_LINES.map(l => l.rhythm), SIXTEENTH_TAP_LINES.map(l => l.rhythm), SIXTEENTH_HEAR_ITEMS.map(i => i.rhythms[0])]) {
      for (const figure of [/16 16 16 16/, /8 16 16/, /16 16 8/, /16r/, /8r 16 16/]) expect(group.some(r => figure.test(r)), String(figure)).toBe(true);
    }
  });

  it('draws and plays each line as written, at 60', () => {
    for (const q of [...ringed, ...tapped]) expectLine(q, 60);
  });
});

const tally2 = (values: number[]) => Object.values(tally(values));

describe('counting sixteenths: on which count the ringed note starts', () => {
  it('has the four places of the beat for an answer equally often, and nothing but reading finds it', () => {
    expect(ringed).toHaveLength(SIXTEENTH_RING_LINES.length);
    expect(tally(ringed.map(q => syllableOf(correctLabel(q))))).toEqual({ '': 6, e: 6, '&': 6, a: 6 });
    checkOnsets(ringed, {
      grid: [0, 3, 6, 9],
      misread: {
        'every value as one beat': () => 12,
        'every value as a sixteenth': () => 3,
        'sixteenths as eighths': t => (t.value === '16' ? 6 : t.length),
        'eighths as sixteenths': t => (t.value === '8' ? 3 : t.length),
      },
      // Rests stand before the ring often enough that leaving them out is found out.
      matters: { rests: [t => t.rest, 6], 'sixteenth rests': [t => t.text === '16r', 4], sixteenths: [t => t.value === '16', 16] },
    });
  });

  it('is asked in every beat of the measure', () => {
    const beats = tally(ringed.map(q => correctLabel(q)[0]));
    expect(Object.keys(beats)).toEqual(['1', '2', '3', '4']);
    // How many values of its beat come before the ring is near the answer by nature; it still leaves some to reading.
    const place = (q: (typeof ringed)[number]) => {
      const ts = tokens(rhythmOf(q));
      const ring = ts[Number(q.id.split('-')[2]) - 1];
      return ts.filter(t => t.measure === ring.measure && Math.floor(t.onset / 12) === Math.floor(ring.onset / 12) && t.onset < ring.onset).length;
    };
    expect(bestGuess(ringed, q => syllableOf(correctLabel(q)), place)).toBeLessThanOrEqual(0.75);
  });

  it('tells who picks a misreading what it was', () => {
    const q = ringed.find(q => q.id === 'on-q.8.16.16.h-3')!;
    const why = (value: string) => choiceOf(q).choices.find(c => c.value === value)!.why;
    expect(correctLabel(q)).toBe('2 &');
    expect(why('2e')).toContain('the other way round');
    const rest = ringed.find(q => q.id === 'on-16r.16.16.16.q.h-3')!;
    expect(choiceOf(rest).choices.find(c => c.value === '1e')!.why).toContain('the rest was left out');
  });
});

describe('counting sixteenths: listen and pick the notation', () => {
  it('offers four writings a quarter of a beat or more apart', () => {
    expect(heard).toHaveLength(SIXTEENTH_HEAR_ITEMS.length);
    checkHearing(heard, { tempo: 60, plain: 3 });
  });
});

describe('counting sixteenths: tap the rhythm', () => {
  it('asks for a quarter of a second between taps at the least, and few beats of short notes in a row', () => {
    expect(tapped).toHaveLength(SIXTEENTH_TAP_LINES.length);
    checkTapping(tapped, { tempo: 60, closest: 0.25 });
    for (const q of tapped) {
      const beats = q.id.includes('_') ? 2 : 4;
      const busy = tokens(rhythmOf(q)).filter(t => t.value === '16').map(t => t.measure * beats + Math.floor(t.onset / 12));
      expect(new Set(busy).size, q.id).toBeLessThanOrEqual(3);
    }
  });

  it('knows an eighth and two sixteenths tapped the other way round', () => {
    expect(mirrored('16 16 16 16 8 16 16 16 16 8 q')).toBe('16 16 16 16 16 16 8 8 16 16 q');
    expect(mirrored('8 16 16 q | 16 16 8 q')).toBe('16 16 8 q | 8 16 16 q');
    for (const q of tapped) expect(!!tapOf(q).rival, q.id).toBe(mirrored(rhythmOf(q)) !== rhythmOf(q));
  });
});

describe('counting sixteenths: the topic', () => {
  it('has the same questions in every language, and decks that vary', () => checkTopic('semicolcheias'));
});
