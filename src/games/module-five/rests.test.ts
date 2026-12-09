import { describe, expect, it } from 'vitest';
import { soundingMidi } from '../../music/guitar';
import { lineProblems, spokenCounts, type RhythmLine } from '../../music/timing';
import type { FretboardQuestion, QuestionVisual } from '../fretboard/model';
import { createQuestionDeck, createQuestionGroups, createQuestionPool } from './questions';
import { BEAT_LINES, COMPLETE_LINES, COUNT_LINES, COUNT_SHAPES, countChoices, countDistance, NAME_LINES, restLine, restSubject } from './rests';

// Every answer is recomputed here from the rhythm text alone, without the
// timing model: a value's beats in 4/4, added up measure by measure.
const BEATS: Record<string, number> = { w: 4, h: 2, q: 1, '8': 0.5 };
interface Token { beats: number; rest: boolean; value: string; measure: number; onset: number }
function tokens(rhythm: string): Token[] {
  return rhythm.split('|').flatMap((bar, measure) => {
    let onset = 0;
    return bar.trim().split(/\s+/).map(text => {
      const value = text.replace('r', '');
      const token = { beats: BEATS[value], rest: text.endsWith('r'), value, measure, onset };
      onset += token.beats;
      return token;
    });
  });
}
const pool = createQuestionPool('pausas', 'en', 'letter');
const byPrefix = (prefix: string) => pool.filter(q => q.id.startsWith(`${prefix}-`));
const rhythmOf = (q: FretboardQuestion) => q.id.split('-')[1].replace(/_/g, ' | ').replace(/\./g, ' ');
const choiceOf = (q: FretboardQuestion) => {
  if (q.answer.kind !== 'choice') throw new Error(`${q.id} is not a choice question`);
  return q.answer;
};
const rhythmVisual = (visual: QuestionVisual | undefined) => {
  if (visual?.kind !== 'rhythm') throw new Error('expected a rhythm visual');
  return visual;
};
const tally = (values: string[]) => values.reduce<Record<string, number>>((all, v) => ({ ...all, [v]: (all[v] ?? 0) + 1 }), {});

/**
 * How often an answer can be guessed from one feature of the question alone:
 * for each value of the feature, guess its most common answer.
 */
function bestGuess(questions: FretboardQuestion[], feature: (q: FretboardQuestion) => string | number | boolean) {
  const groups = new Map<string, string[]>();
  for (const q of questions) {
    const key = String(feature(q));
    groups.set(key, [...(groups.get(key) ?? []), choiceOf(q).correct]);
  }
  const right = [...groups.values()].reduce((sum, answers) => sum + Math.max(...Object.values(tally(answers))), 0);
  return right / questions.length;
}

describe('rests: every line', () => {
  it('fills 4/4, writes its rests so the beats show, and stays in first position on the staff alone', () => {
    for (const q of pool) {
      const visual = rhythmVisual(choiceOf(q).visual);
      const line: RhythmLine = visual.line;
      expect(line.meter, q.id).toBe('4/4');
      expect(lineProblems(line), q.id).toEqual([]);
      expect(visual.tab, q.id).toBe(false);
      for (const measure of line.measures) {
        expect(measure.reduce((sum, e) => sum + BEATS[e.duration], 0) === 4 || (measure.length === 1 && measure[0].rest), q.id).toBe(true);
        for (const e of measure) {
          if (e.rest) continue;
          expect(e.position!.fret, q.id).toBeLessThanOrEqual(4);
          expect(e.dot ?? false, q.id).toBe(false);
          expect(e.tie ?? false, q.id).toBe(false);
        }
      }
      const ts = tokens(rhythmOf(q));
      expect(line.measures.flat().map(e => `${e.duration}${e.rest ? 'r' : ''}`), q.id).toEqual(ts.map(t => `${t.value}${t.rest ? 'r' : ''}`));
    }
  });

  it('pairs each eighth rest with an eighth note in one beat, so the next note starts on a beat', () => {
    const shapes = new Set<string>();
    for (const q of pool) {
      const ts = tokens(rhythmOf(q));
      ts.forEach((t, i) => {
        if (t.value === '8' && t.rest) {
          // After an eighth note on the beat, or before one on its "and".
          const partner = Number.isInteger(t.onset) ? ts[i + 1] : ts[i - 1];
          expect(partner, q.id).toMatchObject({ value: '8', rest: false, measure: t.measure });
          expect(Number.isInteger(Math.min(t.onset, partner.onset)), q.id).toBe(true);
          shapes.add(Number.isInteger(t.onset) ? 'rest first' : 'note first');
        }
      });
      for (const t of ts.filter(t => !t.rest && t.value !== '8')) expect(Number.isInteger(t.onset), q.id).toBe(true);
    }
    expect(shapes).toEqual(new Set(['rest first', 'note first']));
  });

  it('shows the line with room for the counts, then again with the counts, and plays it in rhythm after a count-in', () => {
    for (const q of pool) {
      const question = rhythmVisual(choiceOf(q).visual);
      const feedback = rhythmVisual(q.feedbackVisual);
      expect(question.countRoom, q.id).toBe(true);
      expect(question.counts, q.id).toBeFalsy();
      expect(feedback.counts, q.id).toBe(true);
      expect(feedback.line, q.id).toEqual(question.line);
      expect(feedback.placeholder, q.id).toBeUndefined();
      expect(q.reveal, q.id).toBeUndefined();
      expect(q.notation, q.id).toBeUndefined();
      const rhythm = q.sound!.rhythm!;
      // One pitch per note, at its sounding pitch, after one measure of clicks to count in.
      const notes = question.line.measures.flat().map((e, i, all) => ({ e, start: all.slice(0, i).reduce((s, x) => s + BEATS[x.duration], 0) }))
        .filter(({ e }) => !e.rest);
      expect(rhythm.countIn, q.id).toBe(4 * 48);
      expect(rhythm.notes.map(n => n.midi), q.id).toEqual(notes.map(({ e }) => soundingMidi(e.rest ? { string: 0, fret: 0 } : e.position!)));
      expect(rhythm.notes.map(n => [n.start / 48, n.length / 48]), q.id).toEqual(notes.map(({ e, start }) => [4 + start, BEATS[e.duration]]));
      expect(rhythm.tempo, q.id).toBe(80);
      expect(rhythm.clicks, q.id).toHaveLength((question.line.measures.length + 1) * 4);
    }
  });

  it('describes each drawing for screen readers by how it looks, without naming values or notes', () => {
    for (const language of ['en', 'pt'] as const) {
      for (const q of createQuestionPool('pausas', language, 'letter')) {
        const { label } = rhythmVisual(choiceOf(q).visual);
        expect(label, q.id).not.toMatch(/quarter|half|whole|eighth|semibreve|mínima|semínima|colcheia|pausa de/i);
        expect(label, q.id).not.toMatch(/(?<!\p{L})([A-G][#♯b♭]?\d|Dó|Ré|Mi|Fá|Sol|Lá|Si)(?!\p{L})/u);
        expect(label, q.id).toMatch(language === 'pt' ? /^Pauta sem tablatura, em 4\/4/ : /^Staff alone, in 4\/4/);
        // The feedback names its silent counts aloud: screen readers skip parentheses.
        const spoken = rhythmVisual(q.feedbackVisual).label;
        expect(spoken).not.toMatch(/\(\d\)/);
        if (/\(\d\)/.test(q.explanation)) expect(spoken).toMatch(language === 'pt' ? /em silêncio/ : /silent/);
      }
    }
  });
});

describe('rests: on which beat the ringed note starts', () => {
  const questions = byPrefix('beat');

  it('asks each line once, with the beat counted from the start of the ringed note’s measure', () => {
    expect(questions.map(q => q.id.split('-').slice(1).join('-'))).toEqual(BEAT_LINES.map(l => `${l.rhythm.replace(/ \| /g, '_').replace(/ /g, '.')}-${l.ring}`));
    for (const q of questions) {
      const ring = Number(q.id.split('-').pop()) - 1;
      const ts = tokens(rhythmOf(q));
      const answer = choiceOf(q);
      expect(ts[ring].rest, q.id).toBe(false);
      expect(Number.isInteger(ts[ring].onset), q.id).toBe(true);
      expect(answer.correct, q.id).toBe(String(ts[ring].onset + 1));
      expect(answer.choices.map(c => c.value)).toEqual(['1', '2', '3', '4']);
      expect(rhythmVisual(answer.visual).highlight).toBe(ring);
      expect(rhythmVisual(q.feedbackVisual).highlight).toBe(ring);
      // A rest comes before the ringed note, so counting through rests is the point.
      expect(ts.slice(0, ring).some(t => t.rest), q.id).toBe(true);
      expect(q.explanation).toContain(`starts on beat ${ts[ring].onset + 1}`);
    }
  });

  it('balances the answers', () => {
    expect(tally(questions.map(q => choiceOf(q).correct))).toEqual({ 1: 6, 2: 6, 3: 6, 4: 6 });
  });

  it('cannot be answered from the number of measures, the ring’s place or the line’s length', () => {
    const ts = (q: FretboardQuestion) => tokens(rhythmOf(q));
    const ring = (q: FretboardQuestion) => Number(q.id.split('-').pop()) - 1;
    const rules: [string, (q: FretboardQuestion) => string | number | boolean][] = [
      ['measures', q => ts(q)[ts(q).length - 1].measure + 1],
      ['first note of its measure', q => ts(q).findIndex(t => !t.rest && t.measure === ts(q)[ring(q)].measure) === ring(q)],
      ['first value after the barline', q => ring(q) > 0 && ts(q)[ring(q) - 1].measure !== ts(q)[ring(q)].measure],
      ['last value', q => ring(q) === ts(q).length - 1],
      ['values in the line', q => ts(q).length],
      ['rests before it', q => ts(q).slice(0, ring(q)).filter(t => t.rest).length],
    ];
    for (const [name, rule] of rules) expect(bestGuess(questions, rule), name).toBeLessThanOrEqual(0.5);
    // A second measure that opens with rests: its first note can fall on any beat.
    const opensWithRests = questions.filter(q => ts(q)[ring(q)].measure === 1 && ts(q).find(t => t.measure === 1)!.rest
      && ts(q).findIndex(t => !t.rest && t.measure === 1) === ring(q));
    expect(new Set(opensWithRests.map(q => choiceOf(q).correct))).toEqual(new Set(['2', '3', '4']));
    expect(questions.some(q => q.id === 'beat-h.h_hr.q.q-5' && choiceOf(q).correct === '4')).toBe(true);
  });

  it('cannot be answered by misreading what comes before the ring', () => {
    // The values before the ring in its measure, and the beat a misreading of them gives.
    const before = (q: FretboardQuestion) => {
      const ts = tokens(rhythmOf(q));
      const ring = ts[Number(q.id.split('-').pop()) - 1];
      return ts.filter(t => t.measure === ring.measure && t.onset < ring.onset);
    };
    const misreadings: [string, (t: Token) => number][] = [
      ['every note and rest as one beat', () => 1],
      ['every rest as one beat', t => (t.rest ? 1 : t.beats)],
      ['rests skipped, one beat per note', t => (t.rest ? 0 : 1)],
    ];
    for (const [name, beats] of misreadings) {
      const right = questions.filter(q => String(1 + before(q).reduce((sum, t) => sum + beats(t), 0)) === choiceOf(q).correct);
      expect(right.length / questions.length, name).toBeLessThanOrEqual(0.4);
    }
    // Beat 4 always needs a half value or an eighth pair read.
    expect(questions.filter(q => before(q).length + 1 === 4).every(q => choiceOf(q).correct !== '4')).toBe(true);
  });
});

describe('rests: choose the count', () => {
  const questions = byPrefix('count');
  const oneBeatEach = (rhythm: string) => rhythm.split('|').map(bar => {
    const ts = tokens(bar);
    return [1, 2, 3, 4].map(beat => (ts[Math.min(beat, ts.length) - 1].rest ? `(${beat})` : String(beat))).join(' ');
  }).join(' | ');
  const countOf = (rhythm: string) => rhythm.split('|').map(bar => {
    const ts = tokens(bar);
    return [1, 2, 3, 4].map(beat => {
      const here = ts.find(t => t.onset <= beat - 1 && beat - 1 < t.onset + t.beats)!;
      return here.rest ? `(${beat})` : String(beat);
    }).join(' ');
  }).join(' | ');

  it('offers the right count once, against three different miscounts, each spoken with its silent beats', () => {
    expect(questions).toHaveLength(COUNT_LINES.length);
    for (const q of questions) {
      const answer = choiceOf(q);
      const right = countOf(rhythmOf(q));
      expect(answer.correct, q.id).toBe(right);
      expect(answer.choices, q.id).toHaveLength(4);
      expect(answer.choices.filter(c => c.value === right), q.id).toHaveLength(1);
      expect(new Set(answer.choices.map(c => c.label)).size).toBe(4);
      expect(new Set(answer.choices.map(c => c.spoken)).size).toBe(4);
      const measures = rhythmOf(q).split('|').length;
      for (const c of answer.choices) {
        expect(c.label).toBe(c.value);
        expect(c.value, q.id).toMatch(new RegExp(`^${Array(measures).fill('\\(?1\\)? \\(?2\\)? \\(?3\\)? \\(?4\\)?').join(' \\| ')}$`));
        // "1 (2) 3 4" is said "1, 2 silent, 3, 4".
        const silent = [...c.value.matchAll(/\((\d)\)/g)].length;
        expect((c.spoken!.match(/silent/g) ?? []).length, c.spoken).toBe(silent);
        expect(c.spoken).not.toMatch(/[()]/);
      }
      expect(q.explanation).toContain(`Counted: ${right}.`);
      expect(q.explanationSpoken).toContain(`Counted: ${spokenCounts(right, 'en')}.`);
      expect(tokens(rhythmOf(q)).every(t => t.beats >= 1)).toBe(true);
    }
    const pt = createQuestionPool('pausas', 'pt', 'letter').find(q => q.id === 'count-q.qr.h')!;
    expect(choiceOf(pt).choices.find(c => c.value === '1 (2) 3 4')!.spoken).toBe('1, 2 em silêncio, 3, 4');
  });

  it('lets no simple rule find the right count', () => {
    // How often a rule that scores each choice finds the right one; ties share the credit.
    const success = (score: (value: string, values: string[], q: FretboardQuestion) => number) => questions.reduce((sum, q) => {
      const { choices, correct } = choiceOf(q);
      const values = choices.map(c => c.value);
      const scores = values.map(v => score(v, values, q));
      const winners = values.filter((_, i) => scores[i] === Math.max(...scores));
      return sum + (winners.includes(correct) ? 1 / winners.length : 0);
    }, 0) / questions.length;
    const silentBeats = (v: string) => (v.match(/\(/g) ?? []).length;
    const spread = (v: string, values: string[]) => values.reduce((sum, w) => sum + countDistance(v, w), 0);
    const rules: [string, (v: string, values: string[], q: FretboardQuestion) => number][] = [
      // The line nearest to counting each value as one beat, the last one to the end of its measure.
      ['each value one beat', (v, _, q) => -countDistance(v, oneBeatEach(rhythmOf(q)))],
      ['most silent beats', v => silentBeats(v)],
      ['fewest silent beats', v => -silentBeats(v)],
      ['farthest from the others', spread],
      ['closest to the others', (v, values) => -spread(v, values)],
    ];
    for (const [name, rule] of rules) {
      expect(success(rule), name).toBeLessThanOrEqual(0.4);
      // Nor does avoiding it: each rule is sometimes right.
      expect(success(rule), name).toBeGreaterThan(0);
    }
    // Wrong lines combine two miscounts as well as one.
    expect(questions.some(q => choiceOf(q).choices.some(c => countDistance(c.value, choiceOf(q).correct) >= 2))).toBe(true);
    // Counting each value as one beat is always offered where it is wrong.
    for (const q of questions) {
      const misread = oneBeatEach(rhythmOf(q));
      if (misread !== choiceOf(q).correct) expect(choiceOf(q).choices.map(c => c.value), q.id).toContain(misread);
    }
  });

  it('builds wrong lines from real miscounts of the line, alone or two together', () => {
    const line = restLine('q qr h', ['e/4', 'g/4']);
    // The rest read as a note; a beat late; a beat early; counted as two beats; each note read as a rest.
    const misreads = ['1 2 3 4', '1 2 (3) 4', '(1) 2 3 4', '1 (2) (3) 4', '(1) (2) 3 4', '1 (2) (3) (4)'];
    const correct = '1 (2) 3 4';
    const flips = (v: string) => v.split(' ').map((t, i) => t !== correct.split(' ')[i]);
    const combined = (v: string) => misreads.some(a => misreads.some(b => {
      const [x, y, z] = [flips(a), flips(b), flips(v)];
      return x.every((f, i) => !(f && y[i])) && z.every((f, i) => f === (x[i] || y[i]));
    }));
    for (const shape of COUNT_SHAPES) {
      const choices = countChoices(line, 'en', { shape });
      expect(choices.correct).toBe(correct);
      for (const c of choices.choices.filter(c => c.value !== correct)) {
        expect(misreads.includes(c.value) || combined(c.value), `${shape}: ${c.value}`).toBe(true);
      }
    }
    // A square: a line with fewer silent beats, one with more, and both miscounts together.
    const square = countChoices(line, 'en', { shape: 'square' }).choices.map(c => c.value);
    expect(square.sort()).toEqual(['1 (2) (3) 4', '1 (2) 3 4', '1 2 (3) 4', '1 2 3 4']);
  });

  it('counts the same in both languages, with the convention in the prompt', () => {
    const pt = createQuestionPool('pausas', 'pt', 'solfege').filter(q => q.id.startsWith('count-'));
    pt.forEach((q, i) => expect(choiceOf(q).correct).toBe(choiceOf(questions[i]).correct));
    expect(pt[0].prompt).toBe('Qual contagem corresponde à partitura? Os tempos em silêncio ficam entre parênteses.');
  });

  it('only counts lines of whole beats in a quarter-note meter, for now', () => {
    expect(() => countChoices(restLine('q 8 8 h', ['e/4', 'f/4', 'g/4', 'a/4']), 'en')).toThrow('whole beats');
    expect(() => countChoices({ meter: '6/8', measures: [[{ duration: 'q', dot: true, pitch: 'b/4' }, { duration: 'q', dot: true, rest: true }]] }, 'en'))
      .toThrow('whole beats');
  });
});

describe('rests: which rest completes the measure', () => {
  const questions = byPrefix('complete');
  const boxOf = (q: FretboardQuestion) => rhythmVisual(choiceOf(q).visual).placeholder!;

  it('fills exactly the beats left in the boxed measure with one rest, or a whole rest for an empty measure', () => {
    expect(questions).toHaveLength(COMPLETE_LINES.length);
    for (const q of questions) {
      const ts = tokens(rhythmOf(q));
      const box = ts[boxOf(q)];
      expect(box.rest, q.id).toBe(true);
      const others = ts.filter((t, i) => t.measure === box.measure && i !== boxOf(q));
      const left = 4 - others.reduce((sum, t) => sum + t.beats, 0);
      const answer = choiceOf(q);
      expect(answer.correct, q.id).toBe(others.length === 0 ? 'w' : Object.keys(BEATS).find(v => v !== 'w' && BEATS[v] === left));
      expect(answer.choices.map(c => c.value)).toEqual(['w', 'h', 'q', '8']);
      expect(answer.choices.map(c => c.label)).toEqual(['Whole rest', 'Half rest', 'Quarter rest', 'Eighth rest']);
      expect(rhythmVisual(answer.visual).highlight).toBeUndefined();
      // The box is never next to another rest, which would have to be written as one with it.
      expect(ts[boxOf(q) - 1]?.measure === box.measure && ts[boxOf(q) - 1].rest, q.id).toBe(false);
    }
  });

  it('balances the four rests, and neither the number of measures nor the line’s length gives the answer', () => {
    expect(tally(questions.map(q => choiceOf(q).correct))).toEqual({ w: 6, h: 6, q: 6, 8: 6 });
    const ts = (q: FretboardQuestion) => tokens(rhythmOf(q));
    expect(bestGuess(questions, q => ts(q)[ts(q).length - 1].measure + 1)).toBeLessThanOrEqual(0.5);
    expect(bestGuess(questions, q => ts(q)[boxOf(q)].measure)).toBeLessThanOrEqual(0.5);
    expect(bestGuess(questions, q => ts(q).length)).toBeLessThanOrEqual(0.5);
    // Two-measure lines box every kind of rest, in a partly filled measure too.
    const twoMeasures = questions.filter(q => rhythmOf(q).includes('|'));
    expect(new Set(twoMeasures.map(q => choiceOf(q).correct))).toEqual(new Set(['w', 'h', 'q', '8']));
    expect(questions.find(q => q.id === 'complete-q.q.h_q.q.hr')!.answer).toMatchObject({ correct: 'h' });
    expect(questions.find(q => q.id === 'complete-w_q.q.q.8.8r')!.answer).toMatchObject({ correct: '8' });
    // A lone eighth note beside the box (not beamed to another) leaves a half or a quarter beat as often as half a beat.
    const loneEighthBeside = questions.filter(q => {
      const ts = tokens(rhythmOf(q));
      return [boxOf(q) - 1, boxOf(q) + 1].some(i => ts[i]?.value === '8' && !ts[i].rest && ts[i].measure === ts[boxOf(q)].measure
        && ![ts[i - 1], ts[i + 1]].some(n => n?.value === '8' && !n.rest && n.measure === ts[i].measure));
    });
    expect(new Set(loneEighthBeside.map(q => choiceOf(q).correct))).toEqual(new Set(['8', 'h', 'q']));
  });

  it('adds up the beats before the box in the explanation', () => {
    expect(pool.find(q => q.id === 'complete-q.q.q.8.8r')!.explanation)
      .toBe('In measure 1, besides the “?”: 3 quarter notes (3 beats) + eighth note (half a beat) = 3½ beats. A 4/4 measure holds 4 beats, so half a beat is left: the eighth rest. Counted: 1 2 3 4 (&).');
    expect(createQuestionPool('pausas', 'pt', 'letter').find(q => q.id === 'complete-h.hr')!.explanation)
      .toBe('No compasso 1, além do “?”: mínima (2 tempos). O compasso 4/4 tem 4 tempos, então faltam 2 tempos: a pausa de mínima. Contagem: 1 2 (3) (4).');
    expect(pool.find(q => q.id === 'complete-wr_h.h')!.explanation).toMatch(/^Measure 1 has no notes\. A whole measure of silence is written with a single whole rest/);
  });
});

describe('rests: which rest is ringed', () => {
  const questions = byPrefix('rest');

  it('rings a rest and names it by its value', () => {
    expect(questions).toHaveLength(NAME_LINES.length);
    for (const q of questions) {
      const ring = Number(q.id.split('-').pop()) - 1;
      const ts = tokens(rhythmOf(q));
      expect(ts[ring].rest, q.id).toBe(true);
      expect(choiceOf(q).correct, q.id).toBe(ts[ring].value);
      expect(rhythmVisual(choiceOf(q).visual).highlight).toBe(ring);
      if (ts[ring].value === 'w') expect(ts.filter(t => t.measure === ts[ring].measure)).toHaveLength(1);
    }
    expect(tally(questions.map(q => choiceOf(q).correct))).toEqual({ w: 4, h: 4, q: 4, 8: 4 });
  });

  it('teaches the whole rest hanging and the half rest sitting', () => {
    const whole = questions.find(q => choiceOf(q).correct === 'w')!;
    const half = questions.find(q => choiceOf(q).correct === 'h')!;
    expect(whole.explanation).toMatch(/^It hangs from the 4th line: the whole rest/);
    expect(half.explanation).toMatch(/^It sits on the 3rd line: the half rest, worth 2 beats/);
  });
});

describe('rests: decks', () => {
  it('shows each line at most once per deck and spreads the four question types', () => {
    const groups = createQuestionGroups('pausas', 'en', 'letter');
    for (let i = 0; i < 200; i++) {
      const deck = createQuestionDeck('pausas', 'en', 'letter');
      expect(deck).toHaveLength(10);
      const lines = deck.map(q => restSubject(q.id));
      expect(new Set(lines).size, lines.join(' ')).toBe(10);
      const counts = groups.map(group => deck.filter(q => group.some(g => g.id === q.id)).length);
      expect(Math.max(...counts) - Math.min(...counts)).toBeLessThanOrEqual(1);
    }
  });

  it('gives more time to read a measure, most to compare count lines', () => {
    expect(Object.fromEntries(['beat', 'count', 'complete', 'rest'].map(p => [p, [...new Set(byPrefix(p).map(q => q.timeScale ?? 1))]])))
      .toEqual({ beat: [1.5], count: [2, 2.5], complete: [1.5], rest: [1] });
    // Two measures of count lines take longest.
    expect(byPrefix('count').every(q => q.timeScale === (rhythmOf(q).includes('|') ? 2.5 : 2))).toBe(true);
  });
});
