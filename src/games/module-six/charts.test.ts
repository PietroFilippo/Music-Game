import { describe, expect, it } from 'vitest';
import { chartProblems, eventsOf, onsetsOf, type Chart } from '../../music/chart';
import { fretsForVexKey } from '../../music/guitar';
import { KEY_SIGNATURES, splitKey } from '../../music/keys';
import { isRest, writtenKey, type NoteEvent } from '../../music/timing';
import type { Language } from '../../types';
import { createCopy, type Choice, type QuizQuestion } from '../fretboard/model';
import { balancedWrongs, NUMBER_RULES, ruleFinds, type ChoiceRule } from './choices';
import { ORDER_RULES, misreadOrders, numbersOf, repeatQuestions, ROAD_CHARTS, SIGN_ITEMS, tellOrder, type RoadChartId } from './repeats';
import { CHORD_ITEMS, PART_ITEMS, slashQuestions, strumChart, STRUM_ITEMS } from './slashes';
import { WHOLE_CHARTS, wholeChartQuestions, type WholeChartId } from './whole-chart';

const en = createCopy('en', 'letter');
const pt = createCopy('pt', 'letter');
const choicesOf = (q: QuizQuestion): { choices: Choice[]; correct: string } => {
  if (q.answer.kind !== 'choice') throw new Error(`${q.id} has no choices`);
  return q.answer;
};
/** How often a rule finds the right one of some choices, wherever it stands among them. */
const ruleScore = <T,>(rule: ChoiceRule<T>, right: T, all: readonly T[]) => ruleFinds(rule, [right, ...all.filter(choice => choice !== right)]);
/** The most a simple rule may find of a bank's answers. */
const MOST = 0.42;

const TOPICS: [string, (copy: ReturnType<typeof createCopy>) => QuizQuestion[][]][] = [['slashes', slashQuestions], ['repeats', repeatQuestions], ['whole charts', wholeChartQuestions]];

describe.each(TOPICS)('%s: every question', (_, questions) => {
  it('has four different choices, one of them right, in both languages', () => {
    for (const copy of [en, pt]) {
      for (const q of questions(copy).flat()) {
        const { choices, correct } = choicesOf(q);
        expect(choices, q.id).toHaveLength(4);
        expect(new Set(choices.map(c => c.value)).size, q.id).toBe(4);
        expect(new Set(choices.map(c => c.label)).size, q.id).toBe(4);
        expect(choices.filter(c => c.value === correct), q.id).toHaveLength(1);
        expect(choices.find(c => c.value === correct)!.why, q.id).toBeUndefined();
        expect(q.explanation.length, q.id).toBeGreaterThan(10);
        expect(q.explanation, q.id).not.toMatch(/undefined|NaN/);
      }
    }
  });

  it('keeps its answer in every language, with IDs of a type, a subject and a detail', () => {
    const [english, portuguese] = [questions(en).flat(), questions(pt).flat()];
    expect(portuguese.map(q => [q.id, choicesOf(q).correct])).toEqual(english.map(q => [q.id, choicesOf(q).correct]));
    expect(new Set(english.map(q => q.id)).size).toBe(english.length);
    for (const q of english) expect(q.id).toMatch(/^[a-z]+-[^-]+(-[^-]+)?$/);
  });
});

describe('repeats and jumps', () => {
  // Read from the charts by hand, sign by sign.
  const ORDERS: Record<RoadChartId, string> = {
    repeat: '1 2 3 1 2 3 4', fromStart: '1 2 1 2 3 4', inner: '1 2 3 2 3 4', tail: '1 2 3 4 3 4', twoRepeats: '1 2 1 2 3 4 3 4', thrice: '1 2 1 2 1 2 3 4',
    endings: '1 2 3 1 2 4', endingsAfter: '1 2 3 2 4 5', longEndings: '1 2 3 1 4 5 6', endingsPercent: '1 2 3 1 2 4 5',
    capoFine: '1 2 3 4 1 2', capoFineLate: '1 2 3 4 5 1 2 3', segnoFine: '1 2 3 4 5 2 3', segnoFineFar: '1 2 3 4 5 6 3 4',
    capoCoda: '1 2 3 4 1 2 5 6', segnoCoda: '1 2 3 4 5 2 3 6', repeatFine: '1 2 1 2 3 4 1 2', endingsFine: '1 2 1 3 4 5 1 3', endingsCoda: '1 2 1 3 4 1 3 5', waltz: '1 2 3 1 2 4 5',
  };

  it('plays each chart in the order its signs ask for', () => {
    for (const [id, order] of Object.entries(ORDERS) as [RoadChartId, string][]) {
      expect(chartProblems(ROAD_CHARTS[id]), id).toEqual([]);
      expect(numbersOf(ROAD_CHARTS[id]).join(' '), id).toBe(order);
    }
    expect(Object.keys(ORDERS)).toEqual(Object.keys(ROAD_CHARTS));
  });

  it('asks for the order, the number of measures and what comes next as that order has them', () => {
    const [orders, totals, nexts] = repeatQuestions(en);
    for (const q of orders) expect(choicesOf(q).choices.find(c => c.value === choicesOf(q).correct)!.label, q.id).toBe(ORDERS[q.id.split('-')[1] as RoadChartId]);
    for (const q of totals) expect(choicesOf(q).correct, q.id).toBe(String(ORDERS[q.id.split('-')[1] as RoadChartId].split(' ').length));
    for (const q of nexts) {
      const [, id, place] = q.id.split('-');
      const [measure, time] = place.split('.').map(Number);
      const order = ORDERS[id as RoadChartId].split(' ').map(Number);
      const at = order.flatMap((n, i) => (n === measure ? [i] : []))[time - 1];
      expect(choicesOf(q).correct, q.id).toBe(at === order.length - 1 ? 'end' : String(order[at + 1]));
      expect(q.prompt, q.id).toContain(`for the ${time}${['st', 'nd', 'rd'][time - 1]} time`);
    }
    // A repeat, an ending, Fine and To Coda are asked about each time they are reached.
    expect(nexts.length).toBeGreaterThan(40);
  });

  it('offers orders that come from reading a sign wrongly, and says which', () => {
    for (const q of repeatQuestions(en)[0]) {
      const { choices, correct } = choicesOf(q);
      const road = ROAD_CHARTS[q.id.split('-')[1] as RoadChartId];
      const wrong = misreadOrders(road);
      for (const choice of choices) {
        if (choice.value === correct) continue;
        expect(wrong.map(o => o.order.join('.')), q.id).toContain(choice.value);
        expect(choice.why, `${q.id} ${choice.label}`).toMatch(/^That order/);
      }
    }
  });

  it('cannot be answered by the longest or shortest order, the one most or least like the others, or the size of the number', () => {
    const [orders, totals, nexts] = repeatQuestions(en);
    for (const [name, rule] of Object.entries(ORDER_RULES)) {
      const score = orders.reduce((sum, q) => {
        const all = choicesOf(q).choices.map(c => c.value.split('.').map(Number));
        return sum + ruleScore(rule, all.find(o => o.join('.') === choicesOf(q).correct)!, all);
      }, 0);
      expect(score / orders.length, name).toBeLessThanOrEqual(MOST);
    }
    for (const [name, rule] of Object.entries(NUMBER_RULES)) {
      const score = totals.reduce((sum, q) => sum + ruleScore(rule, Number(choicesOf(q).correct), choicesOf(q).choices.map(c => Number(c.value))), 0);
      expect(score / totals.length, name).toBeLessThanOrEqual(MOST);
    }
    // Going on to the next measure on the page.
    const on = nexts.filter(q => choicesOf(q).correct === String(Number(q.id.split('-')[2].split('.')[0]) + 1));
    expect(on.length / nexts.length).toBeLessThanOrEqual(MOST);
    const byPlace = [0, 1, 2, 3].map(k => nexts.filter(q => choicesOf(q).choices[k].value === choicesOf(q).correct).length / nexts.length);
    expect(Math.max(...byPlace)).toBeLessThanOrEqual(0.5);
  });

  it('does not give a sign away by the length of its answer', () => {
    const words = (language: Language) => SIGN_ITEMS.filter(({ right, wrong }) => {
      const k = language === 'pt' ? 0 : 1;
      return wrong.every(w => w[k].length < right[k].length);
    }).length / SIGN_ITEMS.length;
    expect(words('pt')).toBeLessThanOrEqual(MOST);
    expect(words('en')).toBeLessThanOrEqual(MOST);
  });

  it('tells signs by their look, not their name, where naming one is the question', () => {
    const signs = repeatQuestions(en)[3];
    for (const q of signs) {
      const { visual } = q.answer as { visual: { label: string } };
      expect(visual.label, q.id).toContain('(ringed)');
      expect(visual.label, q.id).not.toMatch(/segno|repeat opens|repeat closes|repeats the measure|coda starts/i);
    }
    expect((repeatQuestions(en)[0].find(q => q.id === 'order-segnoFine')!.answer as { visual: { label: string } }).visual.label).toContain('segno');
  });

  it('tells the road from sign to sign', () => {
    expect(tellOrder(ROAD_CHARTS.segnoCoda, en)).toBe('Measures 1 to 5; D.S. al Coda sends you back to the segno, at measure 2; measures 2 to 3; after going back, To Coda sends you to the coda, at measure 6; measure 6.');
    expect(tellOrder(ROAD_CHARTS.endings, pt)).toBe('Compassos 1 a 3; o sinal de repetição manda voltar ao compasso 1; compassos 1 a 2; desta vez a chave da 1ª vez é pulada, e você vai para a da 2ª, no compasso 4; compasso 4.');
  });
});

describe('chord symbols and slashes', () => {
  const [sounding, strummed, basses] = slashQuestions(en);
  /** Every symbol of a chart with where it stands, in beats from the first measure. */
  const written = (c: Chart) => c.measures.flatMap((x, i) => x.chords.map(chord => ({ symbol: chord.symbol, at: i * 4 + chord.beat - 1 })));

  it('gives the last symbol written at or before the ringed slash', () => {
    CHORD_ITEMS.forEach((item, i) => {
      const at = item.ring.measure * 4 + item.ring.event;
      const before = written(item.chart).filter(s => s.at <= at);
      expect(choicesOf(sounding[i]).correct, item.id).toBe(before[before.length - 1].symbol);
      expect(new Set(written(item.chart).map(s => s.symbol)).size, item.id).toBe(4);
      expect(chartProblems(item.chart), item.id).toEqual([]);
    });
  });

  it('cannot be answered by the first, last, next or nearest symbol, or the first over the ringed measure', () => {
    const rules: Record<string, (symbols: { symbol: string; at: number }[], at: number, measure: number) => string | undefined> = {
      first: symbols => symbols[0].symbol,
      last: symbols => symbols[symbols.length - 1].symbol,
      next: (symbols, at) => symbols.find(s => s.at > at)?.symbol,
      nearest: (symbols, at) => [...symbols].sort((a, b) => Math.abs(a.at - at) - Math.abs(b.at - at) || b.at - a.at)[0].symbol,
      'first over its measure': (symbols, _, measure) => symbols.find(s => Math.floor(s.at / 4) === measure)?.symbol,
    };
    for (const [name, rule] of Object.entries(rules)) {
      const right = CHORD_ITEMS.filter((item, i) => rule(written(item.chart), item.ring.measure * 4 + item.ring.event, item.ring.measure) === choicesOf(sounding[i]).correct);
      expect(right.length / CHORD_ITEMS.length, name).toBeLessThanOrEqual(0.5);
    }
  });

  it('counts a strum for each slash that is neither tied to nor a rest', () => {
    const counts = STRUM_ITEMS.map(({ measures }) => {
      const tokens = measures.flatMap(([, rhythm]) => rhythm.split(/\s+/));
      return tokens.filter((token, i) => !token.includes('r') && !(i > 0 && tokens[i - 1].endsWith('~'))).length;
    });
    expect(strummed.map(q => Number(choicesOf(q).correct))).toEqual(counts);
    for (const item of STRUM_ITEMS) expect(chartProblems(strumChart(item)), item.id).toEqual([]);
    // Neither counting the slashes nor the beats finds it often.
    const heads = STRUM_ITEMS.filter(({ measures }, i) => measures.flatMap(([, r]) => r.split(/\s+/)).filter(token => !token.includes('r')).length === counts[i]);
    expect(heads.length / counts.length).toBeLessThanOrEqual(MOST);
    expect(STRUM_ITEMS.filter(({ measures }, i) => measures.length * 4 === counts[i]).length / counts.length).toBeLessThanOrEqual(MOST);
    for (const [name, rule] of Object.entries(NUMBER_RULES)) {
      const score = strummed.reduce((sum, q) => sum + ruleScore(rule, Number(choicesOf(q).correct), choicesOf(q).choices.map(c => Number(c.value))), 0);
      expect(score / strummed.length, name).toBeLessThanOrEqual(MOST);
    }
  });

  it('puts the note after the slash in the bass, and the root where there is no slash', () => {
    for (const q of basses) {
      const symbol = q.id.slice('bass-'.length);
      const expected = symbol.includes('/') ? symbol.split('/')[1] : symbol.match(/^[A-G][#b]?/)![0];
      expect(choicesOf(q).correct, q.id).toBe(expected);
      const low = q.reveal!.markers!.filter(marker => marker.tone === 'root');
      expect(low, q.id).toHaveLength(1);
      expect(low[0].label, q.id).toBe(expected.replace('#', '♯').replace('b', '♭'));
    }
  });

  it('does not give a part away by the length of its answer', () => {
    for (const k of [0, 1]) {
      const longest = PART_ITEMS.filter(({ right, wrong }) => wrong.every(w => w.say[k].length < right[k].length));
      expect(longest.length / PART_ITEMS.length).toBeLessThanOrEqual(0.5);
    }
  });
});

describe('whole charts', () => {
  const [where, chord, count, next] = wholeChartQuestions(en);
  const ringed = (q: QuizQuestion) => {
    const [id, measure, event] = q.id.split('-')[1].split('.');
    const { chart } = WHOLE_CHARTS[id as WholeChartId] as { chart: Chart };
    return { id, chart, measure: Number(measure) - 1, event: Number(event) - 1 };
  };

  it('can be read and played, in first position and in their keys', () => {
    for (const [id, { chart }] of Object.entries(WHOLE_CHARTS) as [string, { chart: Chart }][]) {
      expect(chartProblems(chart), id).toEqual([]);
      const notes = chart.measures.flatMap(({ content }) => (typeof content === 'object' && 'notes' in content ? content.notes : [])).filter(e => !isRest(e)) as NoteEvent[];
      for (const note of notes) expect(fretsForVexKey(writtenKey(note), 4).length, `${id} ${note.pitch}`).toBeGreaterThan(0);
      // Only a note outside the key needs a sign of its own: the leading notes of the two minor charts.
      const { sign, letters } = KEY_SIGNATURES[chart.key!];
      const outside = notes.filter(note => { const at = splitKey(writtenKey(note)); return at.sign !== (letters.includes(at.letter) ? sign : ''); });
      expect(outside.map(n => n.pitch), id).toEqual(id === 'riff' ? ['g#/4'] : id === 'triplets' ? ['d#/4'] : []);
      expect(chart.measures.length, id).toBeGreaterThanOrEqual(8);
    }
  });

  it('plays them in the order written here by hand', () => {
    expect(Object.fromEntries(Object.entries(WHOLE_CHARTS).map(([id, { chart }]) => [id, numbersOf(chart).join(' ')]))).toEqual({
      walk: '1 2 3 4 1 2 3 5 6 7 8', riff: '1 2 3 4 5 6 7 8 1 2 3 4', swing: '1 2 3 4 5 6 7 2 3 4 8 9', waltz: '1 2 3 4 1 2 3 5 6 7 8', triplets: '1 2 3 4 1 2 3 4 5 6 7 8',
      rock: '1 2 3 4 5 6 1 2 3 7 8', song: '1 2 3 4 5 6 7 8 5 6 7 8 9', flats: '1 2 3 4 1 2 3 4 1 2 3 4 5 6 7 8',
    });
    expect(next.length).toBeGreaterThan(15);
  });

  it('finds each ringed note at its only place in first position, against the same line without its sign', () => {
    for (const q of where) {
      const { chart, measure, event } = ringed(q);
      const real = writtenKey(eventsOf(chart, measure)[event] as NoteEvent);
      const places = fretsForVexKey(real, 4);
      expect(places, q.id).toHaveLength(1);
      expect(choicesOf(q).correct, q.id).toBe(`${places[0].string}.${places[0].fret}`);
      const { sign, place } = splitKey(real);
      if (sign) expect(choicesOf(q).choices.map(c => c.value), q.id).toContain(fretsForVexKey(place, 4).map(p => `${p.string}.${p.fret}`)[0]);
    }
    // No place is right often.
    const places = where.map(q => choicesOf(q).correct);
    expect(Math.max(...places.map(place => places.filter(other => other === place).length)) / places.length).toBeLessThanOrEqual(0.13);
    // About half of the ringed notes are changed by a sign; the others are left alone by it.
    const changed = where.filter(q => { const { chart, measure, event } = ringed(q); return splitKey(writtenKey(eventsOf(chart, measure)[event] as NoteEvent)).sign; });
    expect(changed.length / where.length).toBeGreaterThan(0.4);
    expect(changed.length / where.length).toBeLessThan(0.6);
  });

  it('gives the chord of the last symbol at or before the ringed note', () => {
    for (const q of chord) {
      const { chart, measure, event } = ringed(q);
      const beats = chart.meter === '3/4' ? 3 : 4;
      const at = measure * beats + onsetsOf(eventsOf(chart, measure))[event] / 48;
      const symbols = chart.measures.flatMap((x, i) => x.chords.map(s => ({ symbol: s.symbol, at: i * beats + s.beat - 1 }))).filter(s => s.at <= at);
      expect(choicesOf(q).correct, q.id).toBe(symbols[symbols.length - 1].symbol);
    }
  });

  it('counts each ringed note from the values before it, with the answer in no favorite place', () => {
    const LENGTHS: Record<string, number> = { w: 4, h: 2, q: 1, '8': 0.5, '16': 0.25 };
    const syllables: [number, string][] = [[0, ''], [0.25, 'e'], [0.5, '&'], [0.75, 'a'], [1 / 3, 'trip'], [2 / 3, 'let']];
    for (const q of count) {
      const { chart, measure, event } = ringed(q);
      const at = eventsOf(chart, measure).slice(0, event).reduce((sum, e) => sum + LENGTHS[e.duration] * (e.dot ? 1.5 : 1) * (e.triplet ? 2 / 3 : 1), 0);
      const [, syllable] = syllables.find(([part]) => Math.abs(at - Math.floor(at + 1e-6) - part) < 1e-6)!;
      expect(choicesOf(q).correct, q.id).toBe(`${Math.floor(at + 1e-6) + 1}${syllable}`);
    }
    const byPlace = [0, 1, 2, 3].map(k => count.filter(q => choicesOf(q).choices[k].value === choicesOf(q).correct).length / count.length);
    expect(Math.max(...byPlace)).toBeLessThanOrEqual(MOST);
    const answers = count.map(q => choicesOf(q).correct);
    expect(Math.max(...[...new Set(answers)].map(a => answers.filter(b => b === a).length)) / answers.length).toBeLessThanOrEqual(0.3);
  });
});

describe('picking wrong choices', () => {
  it('steers every rule away from the right one', () => {
    const questions = Array.from({ length: 12 }, () => ({ right: 5, wrongs: [6, 7, 8, 4, 3, 2] }));
    const picked = balancedWrongs(questions, Object.values(NUMBER_RULES));
    const scores = Object.values(NUMBER_RULES).map(rule => picked.reduce((sum, wrongs) => sum + ruleFinds(rule, [5, ...wrongs]), 0) / 12);
    expect(Math.max(...scores)).toBeLessThanOrEqual(0.34);
    expect(() => balancedWrongs([{ right: 1, wrongs: [2, 3] }], [])).toThrow();
  });
});
