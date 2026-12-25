import { describe, expect, it } from 'vitest';
import { judgeTaps } from '../../music/tapping';
import { createQuestionGroups } from './questions';
import {
  checkHearing, checkOnsets, checkTapping, checkTopic, choiceOf, correctLabel, expectLine, picks, rhythmOf, syllableOf, tally, tapOf, tokens,
} from './rhythm.fixtures';
import { inHalves, TRIPLET_HEAR_ITEMS, TRIPLET_RING_LINES, TRIPLET_TAP_LINES } from './triplets';

// Every answer is recomputed from the rhythm text, without the timing model (rhythm.fixtures.ts).
const [ringed, heard, tapped] = createQuestionGroups('tercinas', 'en', 'letter');

describe('triplets: every line', () => {
  it('has a whole triplet of one beat or two in every line, and no dots or ties', () => {
    for (const { rhythm } of [...TRIPLET_RING_LINES, ...TRIPLET_TAP_LINES]) {
      const ts = tokens(rhythm);
      expect(ts.some(t => t.triplet), rhythm).toBe(true);
      expect(ts.some(t => t.dot || t.tie), rhythm).toBe(false);
      // What is not in a triplet starts on a beat or on a quarter of one.
      for (const t of ts) if (!t.triplet) expect(t.onset % 3, rhythm).toBe(0);
    }
    const lines = [...TRIPLET_RING_LINES, ...TRIPLET_TAP_LINES].map(l => l.rhythm).join(' / ');
    for (const figure of [/8t 8t 8t/, /8tr 8t 8t/, /8t 8tr 8t/, /8t 8t 8tr/, /qt 8t/, /8t qt/, /qt qt qt/, /8 16 16/, /8 8/]) expect(lines).toMatch(figure);
  });

  it('draws and plays each line as written, at 60', () => {
    for (const q of [...ringed, ...tapped]) expectLine(q, 60);
  });
});

describe('triplets: on which count the ringed note starts', () => {
  it('has the beat, its two thirds and its half for an answer equally often, and nothing but reading finds it', () => {
    expect(ringed).toHaveLength(TRIPLET_RING_LINES.length);
    expect(tally(ringed.map(q => syllableOf(correctLabel(q))))).toEqual({ '': 6, trip: 6, '&': 6, let: 6 });
    checkOnsets(ringed, {
      grid: [0, 4, 6, 8],
      misread: {
        'every value as one beat': () => 12,
        'every value as a third': () => 4,
        'every value as an eighth': () => 6,
        'the 3 ignored': t => (t.triplet ? t.length * 1.5 : t.length),
      },
      matters: { triplets: [t => t.triplet, 18], 'rests in a triplet': [t => t.triplet && t.rest, 4], 'quarters in a triplet': [t => t.text === 'qt', 6] },
      // A note under a 3 is never halfway, and one without it never on a third: seeing the 3 is part of the reading.
      telling: 0.6,
    });
  });

  it('offers an even split beside each note inside a triplet', () => {
    for (const q of ringed) {
      const ts = tokens(rhythmOf(q));
      const ring = ts[Number(q.id.split('-')[2]) - 1];
      if (!ring.triplet || ring.onset % 12 === 0) continue;
      const even = choiceOf(q).choices.filter(c => c.why?.includes('halves'));
      expect(even.length, q.id).toBe(1);
      // In one beat it is the "&" of that beat; three quarters over two beats would be split at the second one.
      if (!rhythmOf(q).includes('qt qt qt')) expect(even[0].label, q.id).toBe(`${Math.floor(ring.onset / 12) + 1} &`);
    }
    const quarters = ringed.find(q => q.id === 'on-h.qt.qt.qt-3')!;
    expect(correctLabel(quarters)).toBe('3 let');
    expect(choiceOf(quarters).choices.find(c => c.why?.includes('halves'))!.label).toBe('4');
  });
});

describe('triplets: listen and pick the notation', () => {
  it('offers four writings a sixth of a beat or more apart', () => {
    expect(heard).toHaveLength(TRIPLET_HEAR_ITEMS.length);
    checkHearing(heard, { tempo: 60, plain: 2 });
    // The ear is never asked to tell two to one from three to one.
    for (const q of heard) for (const c of choiceOf(q).choices) expect(c.value, q.id).not.toMatch(/8d|16r/);
    // A drawn choice has no room for the 3 over a stem that goes up from A4.
    for (const item of TRIPLET_HEAR_ITEMS) expect(item.pitch).not.toBe('a/4');
    const offered = TRIPLET_HEAR_ITEMS.filter(i => i.rhythms.some(r => /16/.test(r)) && i.rhythms.some(r => r.includes('8t 8t 8t')));
    expect(offered.length).toBeGreaterThanOrEqual(2);
  });
});

describe('triplets: tap the rhythm', () => {
  it('asks for a third of a second between taps, or a quarter in the one line with sixteenths', () => {
    expect(tapped).toHaveLength(TRIPLET_TAP_LINES.length);
    checkTapping(tapped.filter(q => !q.id.includes('16')), { tempo: 60, closest: 1 / 3 });
    checkTapping(tapped, { tempo: 60, closest: 0.25 });
  });

  it('knows a triplet split in halves', () => {
    expect(inHalves('8t 8t 8t 8 8 qt 8t 8tr 8t 8t')).toBe('8 8 8 8 8 8 8r 8');
    expect(inHalves('h qt qt qt')).toBe('h q 8 8');
    for (const q of tapped) expect(tapOf(q).rival, q.id).toBeDefined();
  });

  it('does not take an eighth and two sixteenths for a triplet, though each tap is near its note', () => {
    const uneven = tapped.filter(q => rhythmOf(q).includes('8t 8t 8t '));
    expect(uneven.length).toBeGreaterThan(6);
    for (const q of uneven) {
      const [notes, taps, others] = [rhythmOf(q), rhythmOf(q).replace(/8t 8t 8t(?= |$)/g, '8 16 16'), inHalves(rhythmOf(q))]
        .map(rhythm => picks(rhythm, rhythm.includes('|') ? 2 : 4).map(at => at / 12));
      expect(judgeTaps(notes, taps, others).ok, q.id).toBe(false);
    }
  });
});

describe('triplets: the topic', () => {
  it('has the same questions in every language, and decks that vary', () => checkTopic('tercinas'));
});
