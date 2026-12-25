import { describe, expect, it } from 'vitest';
import { createQuestionGroups } from './questions';
import {
  checkHearing, checkOnsets, checkTapping, checkTopic, choiceOf, correctLabel, expectLine, picks, rhythmOf, syllableOf, tally, tapOf, tokens,
} from './rhythm.fixtures';
import { evened, SYNCOPATED_HEAR_ITEMS, SYNCOPATED_RING_LINES, SYNCOPATED_TAP_LINES } from './syncopation';

// Every answer is recomputed from the rhythm text, without the timing model (rhythm.fixtures.ts).
const [ringed, heard, tapped] = createQuestionGroups('colcheia-pontuada', 'en', 'letter');
const RHYTHMS = [...SYNCOPATED_RING_LINES, ...SYNCOPATED_TAP_LINES].map(l => l.rhythm).concat(SYNCOPATED_HEAR_ITEMS.map(i => i.rhythms[0]));
const beatOf = (at: number) => Math.floor(at / 12);

describe('dotted eighths and syncopation: every line', () => {
  it('has a dotted eighth or a note that holds over the "&" in every line, and no triplets', () => {
    for (const rhythm of RHYTHMS) {
      const ts = tokens(rhythm);
      expect(ts.some(t => t.triplet), rhythm).toBe(false);
      // Something starts on the "e" or the "a" without a note on the "&" beside it.
      const starts = ts.filter(t => !t.rest).map(t => t.measure * 100 + t.onset);
      const uneven = ts.some(t => !t.rest && t.onset % 6 === 3
        && !starts.includes(t.measure * 100 + beatOf(t.onset) * 12 + 6));
      expect(uneven, rhythm).toBe(true);
      // Only eighths are dotted, and each shares its beat with the sixteenth that fills it.
      for (const t of ts) {
        if (!t.dot) continue;
        expect(t.text, rhythm).toBe('8d');
        const partner = ts.find(o => o.measure === t.measure && beatOf(o.onset) === beatOf(t.onset) && o !== t)!;
        expect(partner.value, rhythm).toBe('16');
      }
    }
    const all = RHYTHMS.join(' / ');
    for (const figure of [/8d 16/, /16 8d/, /16 8 16/, /16r 8 16/, /8 16r 16/, /16 16 16r 16/, /8d 16~/, /16 8 16~/]) expect(all).toMatch(figure);
  });

  it('ties only from the last sixteenth of a beat into the next beat, as charts write a note that comes in early', () => {
    const tied = RHYTHMS.concat(SYNCOPATED_HEAR_ITEMS.flatMap(i => i.rhythms)).filter(r => r.includes('~'));
    expect(tied.length).toBeGreaterThan(8);
    for (const rhythm of tied) {
      const ts = tokens(rhythm);
      ts.forEach((t, i) => {
        if (!t.tie) return;
        expect(t.text, rhythm).toBe('16~');
        expect(t.onset % 12, rhythm).toBe(9);
        expect(ts[i + 1].onset % 12, rhythm).toBe(0);
      });
    }
    expect(tied.some(r => /~ \|/.test(r))).toBe(true);
  });

  it('draws and plays each line as written, at 60', () => {
    for (const q of [...ringed, ...tapped]) expectLine(q, 60);
  });
});

describe('dotted eighths and syncopation: on which count the ringed note starts', () => {
  it('has the four places of the beat for an answer equally often, and nothing but reading finds it', () => {
    expect(ringed).toHaveLength(SYNCOPATED_RING_LINES.length);
    expect(tally(ringed.map(q => syllableOf(correctLabel(q))))).toEqual({ '': 6, e: 6, '&': 6, a: 6 });
    checkOnsets(ringed, {
      grid: [0, 3, 6, 9],
      misread: {
        'every value as one beat': () => 12,
        'every value as a sixteenth': () => 3,
        'dots ignored': t => (t.dot ? (t.length * 2) / 3 : t.length),
        'a dot as a whole eighth': t => (t.dot ? 12 : t.length),
        'sixteenths as eighths': t => (t.value === '16' ? 6 : t.length),
      },
      matters: { dots: [t => t.dot, 14], 'tied notes': [t => t.tiedOn, 6], rests: [t => t.rest, 3] },
    });
  });

  it('tells who picks a misreading what it was', () => {
    const why = (id: string, value: string) => choiceOf(ringed.find(q => q.id === id)!).choices.find(c => c.value === value)?.why;
    expect(why('on-8d.16.q.h-2', '1e')).toContain('the other way round');
    expect(why('on-8d.16.q.h-2', '1&')).toContain('the dot was left out');
    expect(why('on-8d.16~.8.8.h-4', '2')).toContain('the tied note was left out');
  });
});

describe('dotted eighths and syncopation: listen and pick the notation', () => {
  it('offers four writings a quarter of a beat or more apart, and never two that start their notes together', () => {
    expect(heard).toHaveLength(SYNCOPATED_HEAR_ITEMS.length);
    checkHearing(heard, { tempo: 60, plain: 3 });
    for (const q of heard) {
      expect(new Set(choiceOf(q).choices.map(c => picks(c.value.replace(/\./g, ' ')).join())).size, q.id).toBe(4);
      // The other way to write the same attacks: with a rest, or without the one it has.
      const twin = q.id.includes('.16r') ? 'without the rest' : 'with a rest';
      expect(q.explanation.includes(`can also be written ${twin}`), q.id).toBe(/8d|16\.8\.16|16r/.test(q.id));
    }
  });
});

describe('dotted eighths and syncopation: tap the rhythm', () => {
  it('asks for a quarter of a second between taps at the least', () => {
    expect(tapped).toHaveLength(SYNCOPATED_TAP_LINES.length);
    checkTapping(tapped, { tempo: 60, closest: 0.25 });
    for (const q of tapped) expect(picks(rhythmOf(q), 2).length, q.id).toBeLessThanOrEqual(8);
  });

  it('knows a beat that was evened out', () => {
    expect(evened('8d 16~ 8 8 16 8d q')).toBe('8 8~ 8 8 8 8 q');
    expect(evened('16 8 16 q | 16 16 16r 16 q')).toBe('8 16 16 q | 16 16 8 q');
    // A sixteenth rest, an eighth and a sixteenth have no evener twin worth naming.
    expect(tapped.filter(q => !tapOf(q).rival).map(q => q.id)).toEqual(['tap-16r.8.16.q.h']);
  });
});

describe('dotted eighths and syncopation: the topic', () => {
  it('has the same questions in every language, and decks that vary', () => checkTopic('colcheia-pontuada'));
});
