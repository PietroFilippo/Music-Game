import { describe, expect, it } from 'vitest';
import { soundingMidi } from '../../music/guitar';
import { lineProblems, LISTEN_TEMPO, spokenCounts, timingInSeconds, type Meter, type RhythmLine } from '../../music/timing';
import type { FretboardQuestion, QuestionVisual } from '../fretboard/model';
import {
  BARS_ITEMS, barringOf, meterCues, meterLine, meterSound, meterSubject, METER_ITEMS, SIGNATURE_CHOICES, SIX_ITEMS, wrongBarrings,
} from './meters';
import { createQuestionDeck, createQuestionGroups, createQuestionPool } from './questions';

// Every answer is recomputed here from the rhythm text alone, without the
// timing model: values in quarter notes, added up measure by measure.
const QUARTERS: Record<string, number> = { w: 4, h: 2, q: 1, '8': 0.5 };
interface Token { value: string; quarters: number; rest: boolean; dot: boolean; measure: number; onset: number; start: number }
function tokens(rhythm: string, pickup = false, measureQuarters = 4): Token[] {
  let start = 0;
  return rhythm.split('|').flatMap((bar, measure) => {
    const values = bar.trim().split(/\s+/);
    const length = values.reduce((sum, v) => sum + QUARTERS[v.replace(/[dr~]/g, '')] * (v.includes('d') ? 1.5 : 1), 0);
    let onset = pickup && measure === 0 ? measureQuarters - length : 0;
    return values.map(text => {
      const value = text.replace(/[r~]/g, '');
      const quarters = QUARTERS[value.replace('d', '')] * (value.includes('d') ? 1.5 : 1);
      const token = { value, quarters, rest: text.includes('r'), dot: value.includes('d'), measure, onset, start };
      onset += quarters;
      start += quarters;
      return token;
    });
  });
}
const MEASURE_QUARTERS: Record<Meter, number> = { '2/4': 2, '3/4': 3, '4/4': 4, C: 4, '¢': 4, '6/8': 3 };

const pool = createQuestionPool('formulas-compasso', 'en', 'letter');
const byPrefix = (prefix: string) => pool.filter(q => q.id.startsWith(`${prefix}-`));
const choiceOf = (q: FretboardQuestion) => {
  if (q.answer.kind !== 'choice') throw new Error(`${q.id} is not a choice question`);
  return q.answer;
};
const rhythmVisual = (visual: QuestionVisual | undefined) => {
  if (visual?.kind !== 'rhythm') throw new Error('expected a rhythm visual');
  return visual;
};
const tally = (values: string[]) => values.reduce<Record<string, number>>((all, v) => ({ ...all, [v]: (all[v] ?? 0) + 1 }), {});

/** How often an answer can be guessed from one feature of the question: for each value of the feature, its most common answer. */
function bestGuess(questions: FretboardQuestion[], feature: (q: FretboardQuestion) => string | number | boolean) {
  const groups = new Map<string, string[]>();
  for (const q of questions) {
    const key = String(feature(q));
    groups.set(key, [...(groups.get(key) ?? []), choiceOf(q).correct]);
  }
  return [...groups.values()].reduce((sum, answers) => sum + Math.max(...Object.values(tally(answers))), 0) / questions.length;
}

/**
 * The same, guessing each question only from the others that share its feature value (none: a guess among the
 * question's choices). A fine feature (how many values a line has) puts most questions in groups of one or two, where
 * the plain count above takes each question's own answer as learned; a learner meeting a new question has only the others.
 */
function leaveOneOut(questions: FretboardQuestion[], feature: (q: FretboardQuestion) => string | number | boolean) {
  return questions.reduce((sum, q) => {
    const others = questions.filter(o => o !== q && String(feature(o)) === String(feature(q)));
    if (!others.length) return sum + 1 / choiceOf(q).choices.length;
    const counts = tally(others.map(o => choiceOf(o).correct));
    const top = Math.max(...Object.values(counts));
    const winners = Object.keys(counts).filter(k => counts[k] === top);
    return sum + (winners.includes(choiceOf(q).correct) ? 1 / winners.length : 0);
  }, 0) / questions.length;
}

/** How often a rule that scores each choice finds the right one; ties share the credit. */
function success(questions: FretboardQuestion[], score: (value: string, values: string[], q: FretboardQuestion) => number) {
  return questions.reduce((sum, q) => {
    const { choices, correct } = choiceOf(q);
    const values = choices.map(c => c.value);
    const scores = values.map(v => score(v, values, q));
    const winners = choices.filter((_, i) => scores[i] === Math.max(...scores));
    return sum + (winners.some(c => c.value === correct) ? 1 / winners.length : 0);
  }, 0) / questions.length;
}

describe('time signatures: every line', () => {
  const lines = (q: FretboardQuestion): RhythmLine[] => [rhythmVisual(choiceOf(q).visual).line];

  it('fills its meter, writes its rests so the beats show, and stays in first position on the staff alone', () => {
    for (const q of pool) {
      for (const line of lines(q)) {
        expect(lineProblems(line), q.id).toEqual([]);
        for (const e of line.measures.flat()) {
          if (e.rest) continue;
          expect(e.tie ?? false, q.id).toBe(false);
          expect(e.position!.fret, q.id).toBeLessThanOrEqual(4);
        }
        expect(rhythmVisual(choiceOf(q).visual).tab, q.id).toBe(false);
      }
    }
  });

  it('writes values as charts do: none hides a beat, and 6/8 keeps to its beats of three eighths', () => {
    const items = [...BARS_ITEMS, ...METER_ITEMS, ...SIX_ITEMS.map(item => ({ ...item, meter: '6/8' as Meter }))];
    for (const item of items) {
      for (const t of tokens(item.rhythm, item.pickup, MEASURE_QUARTERS[item.meter])) {
        const end = t.onset + t.quarters;
        if (item.meter === '6/8') {
          // Inside one dotted-quarter beat, or whole beats from a beat.
          const beat = Math.floor(t.onset / 1.5);
          const inside = end <= (beat + 1) * 1.5 + 1e-9;
          const whole = t.onset % 1.5 === 0 && t.quarters % 1.5 === 0;
          expect(inside || whole, `${item.rhythm}: ${t.value} at ${t.onset}`).toBe(true);
        } else {
          // A value starting off the beat ends by the next beat; one on the beat may be any length.
          if (t.onset % 1 !== 0) expect(end, `${item.rhythm}: ${t.value} at ${t.onset}`).toBeLessThanOrEqual(Math.ceil(t.onset));
        }
      }
    }
  });

  it('keeps ¢ to halves and quarters, and every barring line between E4 and C5', () => {
    for (const item of BARS_ITEMS) {
      if (item.meter === '¢') for (const t of tokens(item.rhythm)) expect(['h', 'q', 'w'], item.rhythm).toContain(t.value);
      for (const pitch of item.pitches) expect(['e/4', 'f/4', 'g/4', 'a/4', 'b/4', 'c/5']).toContain(pitch);
    }
  });

  it('plays each line at its meter’s tempo, after a measure of clicks, louder on its main beats', () => {
    for (const q of pool) {
      const line = rhythmVisual(choiceOf(q).visual).line;
      const rhythm = q.sound!.rhythm!;
      expect(rhythm.tempo, q.id).toBe(LISTEN_TEMPO[line.meter]);
      const measure = MEASURE_QUARTERS[line.meter] * 48;
      const ts = tokens(rhythmOf(q), line.pickup, MEASURE_QUARTERS[line.meter]);
      const lead = measure + (line.pickup ? ts[0].onset * 48 : 0);
      expect(rhythm.countIn, q.id).toBe(lead);
      expect(rhythm.notes.map(n => [n.start, n.length]), q.id).toEqual(ts.filter(t => !t.rest).map(t => [lead + t.start * 48, t.quarters * 48]));
      expect(rhythm.notes.map(n => n.midi), q.id).toEqual(line.measures.flat().filter(e => !e.rest).map(e => soundingMidi(e.position!)));
    }
    // 6/8 clicks its six eighths, loudest on 1 and louder on 4; ¢ clicks its two half-note beats.
    const six = pool.find(q => q.id === 'six-q.8.qd-2')!.sound!.rhythm!;
    expect(six.tempo).toBe(60);
    expect(six.clicks.filter(c => c.start < six.countIn).map(c => c.level)).toEqual([2, 0, 0, 1, 0, 0]);
    // Set beside 6/8 (the lesson), 3/4 at 90 quarter notes plays its eighths as fast as 6/8 at its own 60.
    const eighth = (meter: Meter, tempo?: number) => timingInSeconds(meterSound(meterLine(meter, '8 8 8 8 8 8', Array<string>(6).fill('g/4')), tempo).rhythm!).notes[0].length;
    expect(eighth('3/4', 90)).toBeCloseTo(eighth('6/8'));
    expect(eighth('3/4')).toBeGreaterThan(eighth('6/8'));
    const cut = pool.find(q => q.id === 'bars-cut-h.q.q_hr.h_h.h')!.sound!.rhythm!;
    expect(cut.tempo).toBe(60);
    expect(cut.clicks.filter(c => c.start < cut.countIn).map(c => [c.start, c.level])).toEqual([[0, 2], [96, 1]]);
  });

  it('describes each drawing for screen readers by how it looks, without naming values, notes or what is asked', () => {
    for (const language of ['en', 'pt'] as const) {
      for (const q of createQuestionPool('formulas-compasso', language, 'letter')) {
        const { label } = rhythmVisual(choiceOf(q).visual);
        expect(label, q.id).not.toMatch(/quarter|half|whole|eighth|semibreve|mínima|semínima|colcheia|pausa de/i);
        expect(label, q.id).not.toMatch(/(?<!\p{L})([A-G][#♯b♭]?\d|Dó|Ré|Mi|Fá|Sol|Lá|Si)(?!\p{L})/u);
        if (q.id.startsWith('bars-')) expect(label, q.id).not.toMatch(/Measure \d|Compasso \d|measures|compassos/);
        if (q.id.startsWith('meter-')) expect(label, q.id).not.toMatch(/[2346]\/[248]|common time|cut time|C cortado|em C,/);
        expect(rhythmVisual(q.feedbackVisual).label, q.id).not.toMatch(/\((\d|&|“?e”?)\)/);
        expect(q.explanationSpoken, q.id).not.toMatch(/\((\d|&|“e”)\)/);
      }
    }
  });

  it('keeps IDs the same in every language and notation, and shows each line once a deck', () => {
    const ids = pool.map(q => q.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const [language, notation] of [['pt', 'letter'], ['pt', 'solfege'], ['en', 'both']] as const) {
      expect(createQuestionPool('formulas-compasso', language, notation).map(q => q.id)).toEqual(ids);
    }
    expect(new Set(ids.map(meterSubject)).size).toBe(ids.length);
    const groups = createQuestionGroups('formulas-compasso', 'en', 'letter');
    for (let i = 0; i < 200; i++) {
      const deck = createQuestionDeck('formulas-compasso', 'en', 'letter');
      expect(deck).toHaveLength(10);
      expect(new Set(deck.map(q => meterSubject(q.id))).size).toBe(10);
      const counts = groups.map(group => deck.filter(q => group.some(g => g.id === q.id)).length);
      expect(Math.max(...counts) - Math.min(...counts)).toBeLessThanOrEqual(1);
    }
  });

  it('gives a line more time to read, and barrings the most', () => {
    for (const base of [15, 8, 4]) {
      for (const q of pool) {
        expect(Math.round(base * (q.timeScale ?? 1)), q.id).toBeGreaterThan(base);
        expect(q.extraSeconds ?? 0, q.id).toBe(0);
      }
    }
    expect(byPrefix('bars').every(q => q.timeScale === 2.5)).toBe(true);
  });
});

/** The rhythm of a question, from its ID: "q.8.8_h" is "q 8 8 | h". */
const rhythmOf = (q: FretboardQuestion) => {
  const parts = q.id.split('-');
  return (parts[0] === 'bars' ? parts[2] : parts[1]).replace(/_/g, ' | ').replace(/\./g, ' ');
};

/**
 * A barring's name, built from the rhythm text: each value's name in order, eighths beamed by the quarter note (no
 * barring line here has eighths elsewhere), and "bar line" where the barring puts one.
 */
function wordsOf(rhythm: string, bars: number[]): string {
  const names: Record<string, string> = { w: 'whole', h: 'half', q: 'quarter', '8': 'eighth', hd: 'dotted half', qd: 'dotted quarter' };
  const ts = tokens(rhythm);
  const parts: string[] = [];
  for (let i = 0; i < ts.length; i++) {
    const t = ts[i];
    if (i > 0 && bars.includes(t.start)) parts.push('bar line');
    const pair = t.value === '8' && !t.rest && ts[i + 1]?.value === '8' && !ts[i + 1].rest && Math.floor(ts[i + 1].start) === Math.floor(t.start)
      && t.start % 1 === 0 && !bars.includes(ts[i + 1].start);
    if (pair) { parts.push('two beamed eighth notes'); i++; continue; }
    parts.push(`${names[t.value]} ${t.rest ? 'rest' : 'note'}`);
  }
  const text = parts.join(', ');
  return text[0].toUpperCase() + text.slice(1);
}

describe('time signatures: where the bar lines go', () => {
  const questions = byPrefix('bars');
  const itemOf = (q: FretboardQuestion) => BARS_ITEMS.find(item => rhythmOf(q) === item.rhythm)!;
  /** Bar lines of a choice value, in quarter notes from the start. */
  const barsOf = (value: string) => value.split('.').map(Number).map(t => t / 48);
  const rightBars = (q: FretboardQuestion) => {
    const ts = tokens(rhythmOf(q), itemOf(q).pickup, MEASURE_QUARTERS[itemOf(q).meter]);
    return ts.filter((t, i) => i > 0 && t.measure !== ts[i - 1].measure).map(t => t.start);
  };
  const measuresOf = (q: FretboardQuestion, value: string) => {
    const ts = tokens(rhythmOf(q));
    const at = barsOf(value);
    const out: Token[][] = [[]];
    ts.forEach((t, i) => { if (i > 0 && at.includes(t.start)) out.push([]); out[out.length - 1].push(t); });
    return out;
  };

  it('asks each line once: its own bar lines, against three wrong barrings of the same values', () => {
    expect(questions).toHaveLength(BARS_ITEMS.length);
    for (const q of questions) {
      const { choices, correct, visual } = choiceOf(q);
      expect(barsOf(correct), q.id).toEqual(rightBars(q));
      expect(choices).toHaveLength(4);
      expect(new Set(choices.map(c => c.value)).size).toBe(4);
      expect(new Set(choices.map(c => c.label)).size).toBe(4);
      const line = rhythmVisual(visual).line;
      expect(rhythmVisual(visual).barLines).toBe(false);
      expect(rhythmVisual(visual).signature ?? true).toBe(true);
      const slots = [...new Set(choices.flatMap(c => c.bars!.at))].sort((a, b) => a - b);
      for (const c of choices) {
        expect(c.notation).toEqual(line);
        expect(c.bars!.at.join('.')).toBe(c.value);
        expect(c.bars!.slots).toEqual(slots);
        expect(c.label, q.id).toBe(wordsOf(rhythmOf(q), barsOf(c.value)));
      }
      // The feedback draws the line with its own bar lines and counts, as wide as the open line in the stage.
      expect(rhythmVisual(q.feedbackVisual)).toMatchObject({ line, counts: true, openWidth: true });
      expect(q.explanation).toContain(itemOf(q).pickup ? 'counting back from the end leaves' : 'each measure adds up to');
      // A wrong barring says which misreading gives it.
      for (const c of choices) expect(!!c.why, q.id).toBe(c.value !== correct);
    }
  });

  it('puts wrong bar lines between values, on a quarter note of the line’s own measures, never inside a beam', () => {
    for (const q of questions) {
      const item = itemOf(q);
      const ts = tokens(item.rhythm, item.pickup, MEASURE_QUARTERS[item.meter]);
      for (const c of choiceOf(q).choices) {
        for (const bar of barsOf(c.value)) {
          const i = ts.findIndex(t => t.start === bar);
          expect(i, `${q.id} ${c.value}`).toBeGreaterThan(0);
          expect(ts[i].onset % 1, `${q.id} ${c.value}`).toBe(0);
          // An eighth on a beat starts its pair; one off it ends it. A bar line before an eighth off the beat would split a beam.
          expect(ts[i].value === '8' && ts[i].onset % 1 !== 0, `${q.id} ${c.value}`).toBe(false);
        }
      }
    }
  });

  it('builds every wrong barring from one or two real misreadings, the pickup ignored and ¢ read as 2/4 always among them', () => {
    // Misreadings recomputed from the text: each value's length as a learner reads it, the measure they count, and where
    // they start counting (`from`: the first note, or back from the end; undefined: as the line asks, back from the end
    // when it has a pickup and from the first note otherwise).
    type Reading = { length: (t: Token) => number; measure: number; from?: 'start' | 'end' };
    const readings = (q: FretboardQuestion): Record<string, Reading> => {
      const item = itemOf(q);
      const measure = MEASURE_QUARTERS[item.meter];
      const beat = item.meter === '¢' ? 2 : 1;
      const plain = (t: Token) => t.quarters;
      const out: Record<string, Reading> = {
        'every value one beat': { length: () => beat, measure },
        'dot read as nothing': { length: t => (t.dot ? t.quarters / 1.5 : t.quarters), measure },
        'eighth read as a beat': { length: t => (t.value === '8' ? 1 : t.quarters), measure },
        'rests skipped': { length: t => (t.rest ? 0 : t.quarters), measure },
        'dot read as a beat': { length: t => (t.value === 'qd' ? 2 : t.quarters), measure },
      };
      if (item.pickup) out['pickup ignored'] = { length: plain, measure, from: 'start' };
      else out['counted back from the end'] = { length: plain, measure, from: 'end' };
      if (item.meter === '2/4' || item.meter === '3/4') out['bottom number as the beats'] = { length: plain, measure: 4 };
      if (item.meter === '¢' || item.meter === 'C') out['read as 2/4'] = { length: plain, measure: 2 };
      if (item.meter === '¢') out['read as 2/4, each value one beat'] = { length: () => 1, measure: 2 };
      return out;
    };
    const barring = (q: FretboardQuestion, ...parts: Reading[]) => {
      const ts = tokens(rhythmOf(q));
      const length = (t: Token) => parts.reduce((l, p) => (p.length(t) !== t.quarters ? p.length(t) : l), t.quarters);
      const measure = parts.reduce((m, p) => (p.measure !== MEASURE_QUARTERS[itemOf(q).meter] ? p.measure : m), MEASURE_QUARTERS[itemOf(q).meter]);
      const from = parts.find(p => p.from)?.from ?? (itemOf(q).pickup ? 'end' : 'start');
      const starts: number[] = [];
      let total = 0;
      for (const t of ts) { starts.push(total); total += length(t); }
      const read: number[] = [];
      if (from === 'start') for (let b = measure; b < total; b += measure) read.push(b);
      else for (let b = total - measure; b > 0; b -= measure) read.unshift(b);
      const bars = read.map(b => starts.indexOf(b));
      return bars.some(i => i <= 0) ? null : bars.map(i => ts[i].start).join(',');
    };
    for (const q of questions) {
      const named = readings(q);
      const found = new Map<string, string>();
      for (const [a, ra] of Object.entries(named)) {
        const one = barring(q, ra);
        if (one) found.set(one, found.get(one) ?? a);
        for (const [b, rb] of Object.entries(named)) {
          if (a >= b) continue;
          const two = barring(q, ra, rb);
          if (two && !found.has(two)) found.set(two, `${a} + ${b}`);
        }
      }
      const wrong = choiceOf(q).choices.filter(c => c.value !== choiceOf(q).correct);
      for (const c of wrong) expect(found.has(barsOf(c.value).join(',')), `${q.id}: ${c.value}`).toBe(true);
      const offered = wrong.map(c => barsOf(c.value).join(','));
      if (itemOf(q).pickup) expect(offered, q.id).toContain(barring(q, named['pickup ignored']));
      // Counted back from the end with the values read right is the right barring itself.
      if (!itemOf(q).pickup) expect(barring(q, named['counted back from the end']), q.id).toBe(rightBars(q).join(','));
      if (itemOf(q).meter === '¢') expect(offered, q.id).toContain(barring(q, named['read as 2/4']));
    }
    // The engine finds the same misreadings, each once.
    const line = rhythmVisual(choiceOf(questions[0]).visual).line;
    expect(barringOf(line)).toEqual(rightBars(questions[0]).map(b => b * 48));
    expect(new Set(wrongBarrings(line).map(w => w.bars.join('.'))).size).toBe(wrongBarrings(line).length);
  });

  it('lets no simple rule find the right barring', () => {
    const counts = (q: FretboardQuestion, v: string) => measuresOf(q, v).map(m => m.length);
    const lengths = (q: FretboardQuestion, v: string) => measuresOf(q, v).map(m => m.reduce((sum, t) => sum + t.quarters, 0));
    const distance = (a: string, b: string) => {
      const [x, y] = [barsOf(a), barsOf(b)];
      return x.filter(n => !y.includes(n)).length + y.filter(n => !x.includes(n)).length;
    };
    const top = (q: FretboardQuestion) => ({ '2/4': 2, '3/4': 3, '4/4': 4, C: 4, '¢': 2, '6/8': 6 })[itemOf(q).meter];
    // A bar line after every so many values, the top number, counted from the first.
    const everySoMany = (q: FretboardQuestion) => {
      const ts = tokens(rhythmOf(q));
      return ts.filter((_, i) => i > 0 && i % top(q) === 0).map(t => t.start).join(',');
    };
    const rules: [string, (v: string, values: string[], q: FretboardQuestion) => number][] = [
      ['a bar line every so many values', (v, _, q) => -distance(barsOf(v).map(b => b * 48).join('.'), everySoMany(q).split(',').map(b => Number(b) * 48).join('.'))],
      ['measures of as many values', (v, _, q) => -(Math.max(...counts(q, v)) - Math.min(...counts(q, v)))],
      ['most measures', v => barsOf(v).length],
      ['fewest measures', v => -barsOf(v).length],
      ['closest to the others', (v, values) => -values.reduce((sum, o) => sum + distance(v, o), 0)],
      ['farthest from the others', (v, values) => values.reduce((sum, o) => sum + distance(v, o), 0)],
      ['the first bar line earliest', v => -barsOf(v)[0]],
      ['the first bar line latest', v => barsOf(v)[0]],
      ['every measure as long', (v, _, q) => (new Set(lengths(q, v)).size === 1 ? 1 : 0)],
      ['measures of one length, an end one shorter', (v, _, q) => {
        const all = lengths(q, v);
        const inner = all.length > 2 ? all.slice(1, -1) : all;
        return inner.every(l => l === Math.max(...inner)) && all.every(l => l <= Math.max(...inner)) ? 1 : 0;
      }],
      // The prompt says the line ends with a full measure: checking only the last one.
      ['the last measure full', (v, _, q) => (lengths(q, v).at(-1) === MEASURE_QUARTERS[itemOf(q).meter] ? 1 : 0)],
    ];
    for (const [name, rule] of rules) expect(success(questions, rule), name).toBeLessThanOrEqual(0.4);
    for (const slot of [0, 1, 2, 3]) expect(success(questions, (v, values) => (values.indexOf(v) === slot ? 1 : 0)), `choice ${slot + 1}`).toBeLessThanOrEqual(0.3);
    // Counting from the first note with the right values is how a line without a pickup is barred; it misses every pickup.
    const fromFirst = questions.filter(q => !itemOf(q).pickup).length / questions.length;
    expect(fromFirst).toBeLessThanOrEqual(0.45);
    expect(tally(BARS_ITEMS.map(item => item.meter))).toEqual({ '2/4': 3, '3/4': 4, '4/4': 3, C: 3, '¢': 3 });
  });

  it('chains its wrong barrings: in most lines a wrong one is nearer another wrong one than the right one', () => {
    const distance = (a: string, b: string) => {
      const [x, y] = [barsOf(a), barsOf(b)];
      return x.filter(n => !y.includes(n)).length + y.filter(n => !x.includes(n)).length;
    };
    const chained = questions.filter(q => {
      const { choices, correct } = choiceOf(q);
      const wrong = choices.map(c => c.value).filter(v => v !== correct);
      return wrong.some(a => wrong.some(b => a !== b && distance(a, b) < distance(a, correct)));
    });
    expect(chained.length / questions.length).toBeGreaterThanOrEqual(0.6);
  });

  it('names each barring by its values in words, with its bar lines', () => {
    const q = questions.find(q => q.id === 'bars-34-q_q.8.8.q_h.qr')!;
    expect(choiceOf(q).choices.find(c => c.value === choiceOf(q).correct)!.label)
      .toBe('Quarter note, bar line, quarter note, two beamed eighth notes, quarter note, bar line, half note, quarter rest');
    const pt = createQuestionPool('formulas-compasso', 'pt', 'letter').find(p => p.id === q.id)!;
    expect(choiceOf(pt).choices.find(c => c.value === choiceOf(pt).correct)!.label)
      .toBe('Semínima, barra de compasso, semínima, duas colcheias unidas por barra de ligação, semínima, barra de compasso, mínima, pausa de semínima');
    expect(pt.prompt).toBe('Onde ficam as barras de compasso? A linha termina num compasso completo.');
    expect(pt.explanation).toContain('sobra no começo 1 tempo, uma anacruse, contada a partir do 3.');
    // The question names the beams' grouping, the only thing the drawing shows of the beat.
    expect(rhythmVisual(choiceOf(pt).visual).label).toContain('a primeira de duas notas unidas por uma barra de ligação');
    // A wrong pick is told what it misread.
    const pickupIgnored = choiceOf(q).choices.find(c => c.why?.includes('counts from the first note'))!;
    expect(pickupIgnored.why).toBe('The barring you picked counts from the first note, but the line starts with a pickup.');
    const back = questions.flatMap(x => choiceOf(x).choices).find(c => c.why?.startsWith('The barring you picked counts back from the end and'));
    expect(back, 'a misreading counted back from the end').toBeDefined();
  });
});

describe('time signatures: which signature goes in the box', () => {
  const questions = byPrefix('meter');
  const itemOf = (q: FretboardQuestion) => METER_ITEMS.find(item => rhythmOf(q) === item.rhythm)!;

  it('offers 2/4, 3/4, 4/4 and 6/8, said aloud, and the answer is the meter whose measures the line fills', () => {
    expect(questions).toHaveLength(METER_ITEMS.length);
    for (const q of questions) {
      const item = itemOf(q);
      const { choices, correct, visual } = choiceOf(q);
      expect(choices.map(c => c.value)).toEqual([...SIGNATURE_CHOICES]);
      expect(choices.map(c => c.spoken)).toEqual(['two-four', 'three-four', 'four-four', 'six-eight']);
      expect(correct).toBe(item.meter);
      expect(rhythmVisual(visual).signature).toBe(false);
      // The full measures, added up from the text, are 2, 3 or 4 quarter notes long; a pickup is shorter.
      const ts = tokens(item.rhythm);
      const lengths = item.rhythm.split('|').map((_, m) => ts.filter(t => t.measure === m).reduce((sum, t) => sum + t.quarters, 0));
      const full = item.pickup ? lengths.slice(1) : lengths;
      expect(new Set(full).size, q.id).toBe(1);
      expect({ 2: ['2/4'], 3: ['3/4', '6/8'], 4: ['4/4'] }[full[0]], q.id).toContain(correct);
      if (item.pickup) expect(lengths[0], q.id).toBeLessThan(full[0]);
      expect(rhythmVisual(q.feedbackVisual)).toMatchObject({ counts: true, line: rhythmVisual(visual).line });
      expect(rhythmVisual(q.feedbackVisual).signature).toBeUndefined();
    }
    expect(tally(questions.map(q => choiceOf(q).correct))).toEqual({ '6/8': 7, '3/4': 8, '2/4': 3, '4/4': 3 });
  });

  it('tells 3/4 from 6/8 by the beaming and where values and rests fall, every line by at least one sign', () => {
    // Beams recomputed from the text: eighth notes next to each other inside one beat (a quarter, or three eighths in 6/8).
    const beams = (item: { rhythm: string; meter: Meter; pickup?: boolean }) => {
      const ts = tokens(item.rhythm, item.pickup, 3);
      const beat = item.meter === '6/8' ? 1.5 : 1;
      const groups: Token[][] = [];
      ts.forEach((t, i) => {
        const before = ts[i - 1];
        const joins = before && t.value === '8' && !t.rest && before.value === '8' && !before.rest && before.measure === t.measure
          && Math.floor(before.onset / beat) === Math.floor(t.onset / beat);
        if (joins) groups[groups.length - 1].push(t);
        else groups.push([t]);
      });
      return groups.filter(g => g.length > 1).map(g => g.length);
    };
    for (const item of METER_ITEMS.filter(item => item.meter === '3/4' || item.meter === '6/8')) {
      const line = rhythmVisual(choiceOf(questions.find(q => itemOf(q) === item)!).visual).line;
      const cues = meterCues(line);
      const [own, other] = item.meter === '6/8' ? [cues.compound, cues.simple] : [cues.simple, cues.compound];
      expect(own.length, item.rhythm).toBeGreaterThan(0);
      expect(other, item.rhythm).toEqual([]);
      if (item.meter === '3/4') expect(beams(item).every(n => n === 2), item.rhythm).toBe(true);
      else expect(beams(item).every(n => n === 3 || n === 2), item.rhythm).toBe(true);
    }
    const q = questions.find(q => q.id === 'meter-8.8.8.8.8.8_hd')!;
    expect(q.explanation).toBe('Each full measure adds up to 3 quarter notes (6 eighths), as in 3/4 or 6/8. Here three eighths share one beam: '
      + 'two beats of three eighths, 6/8. Counted: 1 2 3 4 5 6 | 1 2 3 4 5 6.');
    expect(rhythmVisual(choiceOf(q).visual).label).toContain('the first of three notes joined by a beam');
    expect(rhythmVisual(choiceOf(q).visual).label).toContain('a box and a question mark where the time signature goes');
    // A quarter on 4 is explained from the 3/4 side: it would hide beat 3. A dotted quarter on beat 2 of 3/4 hides count 4.
    expect(questions.find(q => q.id === 'meter-q.8.q.8_qd.qd')!.explanation)
      .toContain('a quarter starts on 4, which in 3/4 would be the “&” of 2: it would hide beat 3;');
    expect(questions.find(q => q.id === 'meter-q.qd.8_hd')!.explanation)
      .toContain('a dotted quarter starts on beat 2, which in 6/8 would be count 3: it would hide 4, the second beat');
  });

  it('cannot be answered by counting values, by dots, eighths or the number of measures, nor by a pickup', () => {
    const ts = (q: FretboardQuestion) => tokens(rhythmOf(q));
    const features: [string, (q: FretboardQuestion) => string | number | boolean][] = [
      ['measures', q => rhythmOf(q).split('|').length],
      ['a dotted value', q => ts(q).some(t => t.dot)],
      ['an eighth', q => ts(q).some(t => t.value === '8')],
      ['a rest', q => ts(q).some(t => t.rest)],
      ['a pickup', q => !!itemOf(q).pickup],
    ];
    for (const [name, feature] of features) expect(bestGuess(questions, feature), name).toBeLessThanOrEqual(0.4);
    // How many values a line or its first full measure has puts most lines in groups of one or two: guessed from the others.
    expect(leaveOneOut(questions, q => ts(q).length), 'values in the line').toBeLessThanOrEqual(0.4);
    expect(leaveOneOut(questions, q => ts(q).filter(t => t.measure === (itemOf(q).pickup ? 1 : 0)).length), 'values in the first full measure')
      .toBeLessThanOrEqual(0.4);
    // Between 3/4 and 6/8, the surface of 6/8 (a dotted quarter or dotted quarter rest; an eighth standing alone) does not
    // decide: taken for 6/8 it is right at most 40 % of the time, taken for 3/4 at most 60 %.
    const three = questions.filter(q => ['3/4', '6/8'].includes(choiceOf(q).correct));
    const dottedQuarter = (q: FretboardQuestion) => ts(q).some(t => t.value === 'qd');
    const loneEighth = (q: FretboardQuestion) => !rhythmVisual(choiceOf(q).visual).line.measures.flat().every((e, i) => {
      if (e.rest || e.duration !== '8') return true;
      const line = rhythmVisual(choiceOf(q).visual).line;
      const placed = tokens(rhythmOf(q), line.pickup, 3);
      const beat = choiceOf(q).correct === '6/8' ? 1.5 : 1;
      const same = (k: number) => placed[k] && placed[k].value === '8' && !placed[k].rest && placed[k].measure === placed[i].measure
        && Math.floor(placed[k].onset / beat) === Math.floor(placed[i].onset / beat);
      return same(i - 1) || same(i + 1);
    });
    for (const [name, has] of [['a dotted quarter', dottedQuarter], ['a lone eighth', loneEighth],
      ['either', (q: FretboardQuestion) => dottedQuarter(q) || loneEighth(q)]] as const) {
      const as68 = three.filter(q => (has(q) ? '6/8' : '3/4') === choiceOf(q).correct).length / three.length;
      expect(as68, `${name} taken for 6/8`).toBeLessThanOrEqual(0.4);
      expect(1 - as68, `${name} taken for 3/4`).toBeLessThanOrEqual(0.6);
    }
    // Reading the number of values in a measure as the top number (6 values, 6/8), or the first measure as a full one.
    const asMeter: Record<number, string> = { 2: '2/4', 3: '3/4', 4: '4/4', 6: '6/8' };
    const byValues = questions.filter(q => asMeter[ts(q).filter(t => t.measure === (itemOf(q).pickup ? 1 : 0)).length] === choiceOf(q).correct);
    expect(byValues.length / questions.length, 'values in a measure as the top number').toBeLessThanOrEqual(0.4);
    // The choices keep their order (2/4, 3/4, 4/4, 6/8): picking one always wins as often as its meter is the answer.
    for (const slot of [0, 1, 2, 3]) expect(success(questions, (v, values) => (values.indexOf(v) === slot ? 1 : 0)), `choice ${slot + 1}`).toBeLessThanOrEqual(0.4);
  });
});

describe('time signatures: counts in 6/8', () => {
  const questions = byPrefix('six');
  const itemOf = (q: FretboardQuestion) => SIX_ITEMS.find(item => q.id === `six-${item.rhythm.replace(/ \| /g, '_').replace(/ /g, '.')}-${item.ring}`)!;
  /** The ringed value and what comes before it in its measure, with onsets in eighths. */
  const ringed = (q: FretboardQuestion) => {
    const item = itemOf(q);
    const ts = tokens(item.rhythm, item.pickup, 3).map(t => ({ ...t, eighths: t.onset * 2, length: t.quarters * 2 }));
    const target = ts[item.ring - 1];
    return { target, before: ts.filter((t, i) => i < item.ring - 1 && t.measure === target.measure) };
  };

  it('asks for the count of the ringed note among all six counts of 6/8', () => {
    expect(questions).toHaveLength(SIX_ITEMS.length);
    for (const q of questions) {
      const { target, before } = ringed(q);
      const { choices, correct, visual } = choiceOf(q);
      expect(target.rest, q.id).toBe(false);
      expect(before.length, q.id).toBeGreaterThan(0);
      expect(correct, q.id).toBe(String(target.eighths + 1));
      expect(choices.map(c => c.label)).toEqual(['1', '2', '3', '4', '5', '6']);
      expect(choices.every(c => c.label === c.value)).toBe(true);
      expect(rhythmVisual(visual).highlight).toBe(itemOf(q).ring - 1);
      expect(rhythmVisual(q.feedbackVisual)).toMatchObject({ counts: true, highlight: itemOf(q).ring - 1 });
      expect(q.explanation, q.id).toContain(`The ringed note starts on ${correct}`);
    }
    expect(tally(questions.map(q => choiceOf(q).correct))).toEqual({ 2: 2, 3: 2, 4: 4, 5: 4, 6: 3 });
    // A pickup is counted from where it falls: the second eighth of a pickup of three is on 5, named as the pickup's.
    const pickup = questions.find(q => q.id === 'six-8.8.8_qd.qd_qd.qd-2')!;
    expect(choiceOf(pickup).correct).toBe('5');
    expect(pickup.explanation).toContain('The ringed note starts on 5 of the pickup.');
    expect(pickup.explanation).toContain('Measure 1 (pickup): eighth note on 4; eighth note on 5; eighth note on 6. Measure 2:');
    // A pickup leads into a sounding downbeat.
    for (const item of SIX_ITEMS.filter(i => i.pickup)) expect(tokens(item.rhythm).find(t => t.measure === 1)!.rest, item.rhythm).toBe(false);
    expect(createQuestionPool('formulas-compasso', 'pt', 'letter').find(p => p.id === pickup.id)!.explanation)
      .toContain('A nota circulada começa no 5 da anacruse.');
  });

  it('cannot be answered by misreading what comes before the ring, nor from the line’s shape or the choices’ order', () => {
    const misreadings: [string, (before: ReturnType<typeof ringed>['before'], target: ReturnType<typeof ringed>['target']) => number][] = [
      ['every value one count', (b, t) => (b[0]?.eighths ?? t.eighths) + b.length + 1],
      ['a dot read as nothing', (b, t) => (b[0]?.eighths ?? t.eighths) + b.reduce((sum, x) => sum + (x.dot ? x.length / 1.5 : x.length), 0) + 1],
      ['rests skipped', (b, t) => (b[0]?.eighths ?? t.eighths) + b.reduce((sum, x) => sum + (x.rest ? 0 : x.length), 0) + 1],
      ['counted in two, the beat number', (_, t) => Math.floor(t.eighths / 3) + 1],
      ['counted like 3/4', (_, t) => Math.floor(t.eighths / 2) + 1],
    ];
    for (const [name, count] of misreadings) {
      const right = questions.filter(q => {
        const { before, target } = ringed(q);
        return String(count(before, target)) === choiceOf(q).correct;
      });
      expect(right.length / questions.length, name).toBeLessThanOrEqual(0.4);
    }
    const ts = (q: FretboardQuestion) => tokens(itemOf(q).rhythm);
    const features: [string, (q: FretboardQuestion) => string | number | boolean][] = [
      ['measures', q => itemOf(q).rhythm.split('|').length],
      ['values in the line', q => ts(q).length],
      ['ring’s place in the line', q => itemOf(q).ring],
      ['last value', q => itemOf(q).ring === ts(q).length],
      ['the ringed value', q => ringed(q).target.value],
    ];
    for (const [name, feature] of features) expect(bestGuess(questions, feature), name).toBeLessThanOrEqual(0.4);
    // How many values come before the ring is near the answer by nature: after one dotted quarter the next note is on 4,
    // and a dot before the ring keeps "a dot read as nothing" from working. It still leaves half the answers to reading.
    expect(bestGuess(questions, q => ringed(q).before.length), 'values before the ring in its measure').toBeLessThanOrEqual(0.5);
    // The six counts in order: any one count, or the place of a button, is right at most 4 times in 15.
    for (const slot of [0, 1, 2, 3, 4, 5]) expect(success(questions, (v, values) => (values.indexOf(v) === slot ? 1 : 0)), `choice ${slot + 1}`).toBeLessThanOrEqual(0.3);
  });

  it('counts the line 1 to 6 in the feedback, and says it for screen readers', () => {
    const q = questions.find(q => q.id === 'six-qd.8r.q-3')!;
    expect(q.explanation).toContain('Counted: 1 2 3 (4) 5 6.');
    expect(q.explanationSpoken).toContain('Counted: 1, 2, 3, 4 silent, 5, 6.');
    expect(q.explanation).toContain('Dotted quarter note on 1 (3 eighths); eighth rest on 4; quarter note on 5 (2 eighths).');
    const pt = createQuestionPool('formulas-compasso', 'pt', 'letter').find(p => p.id === q.id)!;
    expect(pt.explanation).toContain('Semínima pontuada no 1 (3 colcheias); pausa de colcheia no 4; semínima no 5 (2 colcheias).');
    expect(rhythmVisual(pt.feedbackVisual).label).toContain(spokenCounts(rhythmVisual(pt.feedbackVisual).line, 'pt'));
  });
});
