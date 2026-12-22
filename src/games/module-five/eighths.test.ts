import { describe, expect, it } from 'vitest';
import { soundingMidi } from '../../music/guitar';
import { buildLine, lineProblems, parseRhythm, spokenCounts, type RhythmLine } from '../../music/timing';
import type { FretboardQuestion, QuestionVisual } from '../fretboard/model';
import { attacksIn, HALF, onePitchLine, readingLine, rhythmInWords } from './counting';
import { EIGHTH_COUNT_LINES, EIGHTH_HEAR_ITEMS, EIGHTH_RING_LINES, countingSubject } from './eighths';
import { createQuestionDeck, createQuestionGroups, createQuestionPool } from './questions';

// Every answer is recomputed here from the rhythm text alone, without the
// timing model: values in beats of 4/4, added up measure by measure.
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
/** The count line of a rhythm: every beat, an offbeat only where something starts, silent ones in parentheses. */
function countOf(rhythm: string, and = '&'): string {
  return rhythm.split('|').map(bar => {
    const ts = tokens(bar);
    const out: string[] = [];
    for (let b = 0; b < 4; b += 0.5) {
      const starting = ts.find(t => t.onset === b);
      const covering = ts.find(t => t.onset <= b && b < t.onset + t.beats)!;
      if (Number.isInteger(b)) out.push(covering.rest ? `(${b + 1})` : String(b + 1));
      else if (starting) out.push(starting.rest ? `(${and})` : and);
    }
    return out.join(' ');
  }).join(' | ');
}
/** A count position as the choices write it in English. */
const positionOf = (beats: number) => `${Math.floor(beats) + 1}${Number.isInteger(beats) ? '' : ' &'}`;

const pool = createQuestionPool('colcheias', 'en', 'letter');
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
const labelOf = (q: FretboardQuestion, value: string) => choiceOf(q).choices.find(c => c.value === value)!.label;

/** How often an answer can be guessed from one feature of the question: for each value of the feature, its most common answer. */
function bestGuess(questions: FretboardQuestion[], feature: (q: FretboardQuestion) => string | number | boolean) {
  const groups = new Map<string, string[]>();
  for (const q of questions) {
    const key = String(feature(q));
    groups.set(key, [...(groups.get(key) ?? []), choiceOf(q).correct]);
  }
  return [...groups.values()].reduce((sum, answers) => sum + Math.max(...Object.values(tally(answers))), 0) / questions.length;
}

/** How many written values must change, come or go to turn one rhythm into another. */
function editDistance(a: readonly string[], b: readonly string[]) {
  const d = a.map(() => b.map(() => 0));
  const at = (i: number, j: number) => (i < 0 ? j + 1 : j < 0 ? i + 1 : d[i][j]);
  a.forEach((x, i) => b.forEach((y, j) => { d[i][j] = Math.min(at(i - 1, j) + 1, at(i, j - 1) + 1, at(i - 1, j - 1) + (x === y ? 0 : 1)); }));
  return at(a.length - 1, b.length - 1);
}

/** How often a rule that scores each choice finds the right one; ties share the credit. */
function success(questions: FretboardQuestion[], score: (label: string, labels: string[], q: FretboardQuestion) => number) {
  return questions.reduce((sum, q) => {
    const { choices, correct } = choiceOf(q);
    const labels = choices.map(c => c.label);
    const scores = labels.map(l => score(l, labels, q));
    const winners = choices.filter((_, i) => scores[i] === Math.max(...scores));
    return sum + (winners.some(c => c.value === correct) ? 1 / winners.length : 0);
  }, 0) / questions.length;
}

describe('counting eighths: every line', () => {
  it('fills 4/4, writes its rests so the beats show, and stays in first position on the staff alone', () => {
    for (const q of pool) {
      const lines: RhythmLine[] = q.id.startsWith('hear-')
        ? choiceOf(q).choices.map(c => c.notation!)
        : [rhythmVisual(choiceOf(q).visual).line];
      for (const line of lines) {
        expect(line.meter, q.id).toBe('4/4');
        expect(lineProblems(line), q.id).toEqual([]);
        for (const e of line.measures.flat()) {
          expect(e.dot ?? false, q.id).toBe(false);
          if (e.rest) continue;
          expect(e.tie ?? false, q.id).toBe(false);
          expect(e.position!.fret, q.id).toBeLessThanOrEqual(4);
        }
      }
      if (!q.id.startsWith('hear-')) expect(rhythmVisual(choiceOf(q).visual).tab, q.id).toBe(false);
    }
  });

  it('keeps eighths in twos within a beat, so they are beamed in pairs and never across the middle', () => {
    const rhythms = [...EIGHTH_RING_LINES, ...EIGHTH_COUNT_LINES].map(l => l.rhythm).concat(EIGHTH_HEAR_ITEMS.flatMap(i => i.rhythms));
    for (const rhythm of rhythms) {
      const ts = tokens(rhythm);
      ts.forEach((t, i) => {
        if (t.value !== '8') return;
        // An eighth on a beat is followed, and one on the "&" preceded, by another eighth in that beat.
        const partner = Number.isInteger(t.onset) ? ts[i + 1] : ts[i - 1];
        expect(partner?.value, rhythm).toBe('8');
        expect(partner.measure, rhythm).toBe(t.measure);
        expect(Math.floor(partner.onset), rhythm).toBe(Math.floor(t.onset));
      });
      // Every other value starts on a beat.
      for (const t of ts.filter(t => t.value !== '8')) expect(Number.isInteger(t.onset), rhythm).toBe(true);
    }
  });

  it('shows the line with room for the counts, then again with them, and plays it after a measure of clicks', () => {
    for (const q of pool.filter(q => !q.id.startsWith('hear-'))) {
      const question = rhythmVisual(choiceOf(q).visual);
      const feedback = rhythmVisual(q.feedbackVisual);
      expect(question.countRoom, q.id).toBe(true);
      expect(feedback.counts, q.id).toBe(true);
      expect(feedback.line, q.id).toEqual(question.line);
      const rhythm = q.sound!.rhythm!;
      const ts = tokens(rhythmOf(q));
      const notes = ts.filter(t => !t.rest);
      expect(rhythm.tempo, q.id).toBe(80);
      expect(rhythm.countIn, q.id).toBe(4 * 48);
      expect(rhythm.notes.map(n => [n.start / 48, n.length / 48]), q.id)
        .toEqual(notes.map(t => [4 + t.measure * 4 + t.onset, t.beats]));
      expect(rhythm.notes.map(n => n.midi), q.id).toEqual(question.line.measures.flat().filter(e => !e.rest).map(e => soundingMidi(e.position!)));
    }
  });

  it('describes each drawing for screen readers by how it looks, without naming values or notes', () => {
    for (const language of ['en', 'pt'] as const) {
      for (const q of createQuestionPool('colcheias', language, 'letter').filter(q => !q.id.startsWith('hear-'))) {
        const { label } = rhythmVisual(choiceOf(q).visual);
        expect(label, q.id).not.toMatch(/quarter|half|whole|eighth|semibreve|mínima|semínima|colcheia|pausa de/i);
        expect(label, q.id).not.toMatch(/(?<!\p{L})([A-G][#♯b♭]?\d|Dó|Ré|Mi|Fá|Sol|Lá|Si)(?!\p{L})/u);
        const spoken = rhythmVisual(q.feedbackVisual).label;
        expect(spoken, q.id).not.toMatch(/\((\d|&|“?e”?)\)/);
        expect(q.explanationSpoken, q.id).not.toMatch(/\((\d|&|“e”)\)/);
      }
    }
  });
});

describe('counting eighths: on which count the ringed note starts', () => {
  const questions = byPrefix('on');

  it('asks each line once, the answer counted from the ringed note’s measure', () => {
    expect(questions).toHaveLength(EIGHTH_RING_LINES.length);
    for (const q of questions) {
      const ring = Number(q.id.split('-').pop()) - 1;
      const ts = tokens(rhythmOf(q));
      expect(ts[ring].rest, q.id).toBe(false);
      const answer = choiceOf(q);
      expect(labelOf(q, answer.correct), q.id).toBe(positionOf(ts[ring].onset));
      // Four neighboring positions, an eighth apart.
      const onsets = answer.choices.map(c => c.label).map(l => Number(l.split(' ')[0]) - 1 + (l.includes('&') ? 0.5 : 0));
      expect(onsets.map(o => o - onsets[0]), q.id).toEqual([0, 0.5, 1, 1.5]);
      expect(Math.min(...onsets)).toBeGreaterThanOrEqual(0);
      expect(Math.max(...onsets)).toBeLessThanOrEqual(3.5);
      expect(rhythmVisual(answer.visual).highlight).toBe(ring);
      expect(rhythmVisual(q.feedbackVisual).highlight).toBe(ring);
      // Something before the ring needs counting in its measure.
      expect(ts.filter((t, i) => i < ring && t.measure === ts[ring].measure).length, q.id).toBeGreaterThan(0);
    }
  });

  it('balances the answers over the seven counts after 1 and the slots of the choices', () => {
    expect(tally(questions.map(q => labelOf(q, choiceOf(q).correct))))
      .toEqual({ '1 &': 3, 2: 3, '2 &': 3, 3: 3, '3 &': 3, 4: 3, '4 &': 3 });
    const slots = tally(questions.map(q => String(choiceOf(q).choices.findIndex(c => c.value === choiceOf(q).correct))));
    // The misreadings shown come first; within that, the answer's place is spread.
    for (const slot of ['0', '1', '2', '3']) expect(slots[slot] / questions.length, `slot ${slot}`).toBeLessThanOrEqual(0.35);
  });

  it('says an offbeat as "e do 2" in Portuguese and "and of 2" in English, written "2 e" and "2 &"', () => {
    const pt = createQuestionPool('colcheias', 'pt', 'letter').find(q => q.id === 'on-q.8.8.h-3')!;
    const choice = choiceOf(pt).choices.find(c => c.value === '2&')!;
    expect(choice).toMatchObject({ label: '2 e', spoken: 'e do 2' });
    // A count on the beat is said as written.
    expect(choiceOf(pt).choices.filter(c => !c.value.endsWith('&')).every(c => c.spoken === undefined && c.label === c.value)).toBe(true);
    expect(choiceOf(pool.find(q => q.id === 'on-q.8.8.h-3')!).choices.find(c => c.value === '2&')).toMatchObject({ label: '2 &', spoken: 'and of 2' });
    expect(pt.explanation).toContain('A nota circulada começa no “e” do 2.');
  });

  it('cannot be answered by misreading what comes before the ring, nor from the line’s shape', () => {
    const before = (q: FretboardQuestion) => {
      const ts = tokens(rhythmOf(q));
      const ring = ts[Number(q.id.split('-').pop()) - 1];
      return ts.filter(t => t.measure === ring.measure && t.onset < ring.onset);
    };
    const misreadings: [string, (t: Token) => number][] = [
      ['every note and rest as one beat', () => 1],
      ['eighth rests skipped', t => (t.rest && t.value === '8' ? 0 : t.beats)],
      ['rests skipped', t => (t.rest ? 0 : t.beats)],
      ['eighths as quarters', t => (t.value === '8' ? 1 : t.beats)],
    ];
    for (const [name, beats] of misreadings) {
      const right = questions.filter(q => positionOf(before(q).reduce((sum, t) => sum + beats(t), 0)) === labelOf(q, choiceOf(q).correct));
      expect(right.length / questions.length, name).toBeLessThanOrEqual(0.4);
    }
    const ts = (q: FretboardQuestion) => tokens(rhythmOf(q));
    const ring = (q: FretboardQuestion) => Number(q.id.split('-').pop()) - 1;
    const features: [string, (q: FretboardQuestion) => string | number | boolean][] = [
      ['measures', q => ts(q)[ts(q).length - 1].measure],
      ['values in the line', q => ts(q).length],
      ['ring’s place in the line', ring],
      ['last value', q => ring(q) === ts(q).length - 1],
      ['the ringed value', q => ts(q)[ring(q)].value],
    ];
    for (const [name, feature] of features) expect(bestGuess(questions, feature), name).toBeLessThanOrEqual(0.4);
    // Counting back from the next barline avoids the eighths before the ring: it needs no eighth or rest read only where
    // the ring and what follows it in its measure are quarters, halves and wholes.
    const plainAfter = questions.filter(q => !ts(q).some((t, i) => i >= ring(q) && t.measure === ts(q)[ring(q)].measure && (t.value === '8' || t.rest)));
    expect(plainAfter.length / questions.length, 'counted back over plain values').toBeLessThanOrEqual(0.4);
    // How many values come before the ring in its measure is near the answer by nature: "1 &" is always the second
    // value, "2" the third (the second only after a quarter, which counting a beat per value answers). It still
    // leaves half the answers to reading.
    const place = (q: FretboardQuestion) => ts(q).filter((t, i) => i < ring(q) && t.measure === ts(q)[ring(q)].measure).length;
    expect(bestGuess(questions, place)).toBeLessThanOrEqual(0.5);
    // Picking a choice by its place alone wins at most 30 % of the time.
    for (const slot of [0, 1, 2, 3]) expect(success(questions, (label, labels) => (labels.indexOf(label) === slot ? 1 : 0)), `choice ${slot + 1}`).toBeLessThanOrEqual(0.35);
  });
});

describe('counting eighths: choose the count', () => {
  const questions = byPrefix('count');
  /** Count lines as slots: eight eighths a measure. */
  const slotsOf = (line: string) => line.split(' | ').map(bar => {
    const slots = Array<string>(8).fill('');
    let beat = 0;
    for (const token of bar.split(' ')) {
      const silent = token.startsWith('(');
      const text = token.replace(/[()]/g, '');
      if (/^\d$/.test(text)) {
        beat = Number(text) - 1;
        slots[beat * 2] = silent ? 'S' : 'N';
      } else slots[beat * 2 + 1] = silent ? 's' : 'e';
    }
    return slots.join(',');
  }).join('|');
  const distance = (a: string, b: string) => {
    const [x, y] = [slotsOf(a).split(/[,|]/), slotsOf(b).split(/[,|]/)];
    return x.reduce((n, s, i) => n + (s === y[i] ? 0 : 1), 0);
  };
  const oneBeatEach = (rhythm: string) => rhythm.split('|').map(bar => {
    const ts = tokens(bar);
    return [1, 2, 3, 4].map(beat => (ts[Math.min(beat, ts.length) - 1].rest ? `(${beat})` : String(beat))).join(' ');
  }).join(' | ');

  it('offers the right count once, against three different miscounts, each said with its silent counts', () => {
    expect(questions).toHaveLength(EIGHTH_COUNT_LINES.length);
    for (const q of questions) {
      const answer = choiceOf(q);
      const right = countOf(rhythmOf(q));
      expect(labelOf(q, answer.correct), q.id).toBe(right);
      expect(answer.choices).toHaveLength(4);
      expect(new Set(answer.choices.map(c => c.value)).size).toBe(4);
      expect(new Set(answer.choices.map(c => c.label)).size).toBe(4);
      expect(new Set(answer.choices.map(c => c.spoken)).size).toBe(4);
      for (const c of answer.choices) {
        expect(c.spoken).toBe(spokenCounts(c.label, 'en'));
        expect(c.label.split(' | ')).toHaveLength(rhythmOf(q).split('|').length);
        // Every beat is written, once, in order.
        for (const bar of c.label.split(' | ')) expect(bar.replace(/[()&]/g, '').split(' ').filter(Boolean)).toEqual(['1', '2', '3', '4']);
      }
      expect(q.explanation).toContain(`Counted: ${right}.`);
      expect(q.explanationSpoken).toContain(`Counted: ${spokenCounts(right, 'en')}.`);
    }
  });

  it('counts the same lines in Portuguese, with "e" for "&"', () => {
    const pt = createQuestionPool('colcheias', 'pt', 'solfege').filter(q => q.id.startsWith('count-'));
    pt.forEach((q, i) => {
      expect(choiceOf(q).correct).toBe(choiceOf(questions[i]).correct);
      expect(labelOf(q, choiceOf(q).correct)).toBe(countOf(rhythmOf(q), 'e'));
      expect(new Set(choiceOf(q).choices.map(c => c.value))).toEqual(new Set(choiceOf(questions[i]).choices.map(c => c.value)));
    });
    expect(choiceOf(pt.find(q => q.id === 'count-q.8.8r.h')!).choices.find(c => c.label === '1 2 (e) 3 4')!.spoken)
      .toBe('1, 2, e do 2 em silêncio, 3, 4');
  });

  it('lets no simple rule find the right count', () => {
    const silent = (l: string) => (l.match(/\(/g) ?? []).length;
    const offbeats = (l: string) => (l.match(/&/g) ?? []).length;
    const spread = (l: string, labels: string[]) => labels.reduce((sum, o) => sum + distance(l, o), 0);
    const rules: [string, (l: string, labels: string[], q: FretboardQuestion) => number][] = [
      ['each value one beat', (l, _, q) => -distance(l, oneBeatEach(rhythmOf(q)))],
      ['most silent counts', l => silent(l)],
      ['fewest silent counts', l => -silent(l)],
      ['most offbeats', l => offbeats(l)],
      ['fewest offbeats', l => -offbeats(l)],
      ['farthest from the others', spread],
      ['closest to the others', (l, labels) => -spread(l, labels)],
    ];
    for (const [name, rule] of rules) {
      expect(success(questions, rule), name).toBeLessThanOrEqual(0.4);
      // Nor does avoiding it: each rule is sometimes right. Every line here has eighths, so the line of one beat per
      // value, always offered, is never right, and it is the shortest; ruling it out leaves three lines.
      if (!['each value one beat', 'fewest offbeats'].includes(name)) expect(success(questions, rule), name).toBeGreaterThan(0);
    }
    // Counting each value as one beat is always offered where it is wrong.
    for (const q of questions) {
      const misread = oneBeatEach(rhythmOf(q));
      if (misread !== countOf(rhythmOf(q))) expect(choiceOf(q).choices.map(c => c.label), q.id).toContain(misread);
    }
    // Wrong lines miss by one count or several.
    const misses = questions.flatMap(q => choiceOf(q).choices.filter(c => c.value !== choiceOf(q).correct)
      .map(c => distance(c.label, labelOf(q, choiceOf(q).correct))));
    expect(Math.min(...misses)).toBe(1);
    expect(Math.max(...misses)).toBeGreaterThanOrEqual(3);
  });

  it('never puts a silent count where the drawing has nothing a learner could take for silence', () => {
    // Silence comes from a rest, a flagged eighth (read as a rest) or a held note: beamed eighths and quarters never look silent.
    for (const q of questions) {
      const ts = tokens(rhythmOf(q));
      const flagged = ts.some((t, i) => t.value === '8' && !t.rest && ![ts[i - 1], ts[i + 1]]
        .some(n => n && n.value === '8' && !n.rest && n.measure === t.measure && Math.floor(n.onset) === Math.floor(t.onset)));
      if (ts.some(t => t.rest) || flagged) continue;
      for (const c of choiceOf(q).choices) expect(c.label, q.id).not.toContain('(');
    }
  });

  it('builds wrong lines from real misreadings of the line', () => {
    const q = questions.find(q => q.id === 'count-q.8.8r.h')!;
    // The rest read as a note; the flagged eighth read as a rest; the rest on the beat; the eighths as quarters; a rest a
    // quarter long; the pair a beat early or after the half note; one beat per value; and two of these on different values.
    const singles = ['1 2 & 3 4', '1 (2) (&) 3 4', '1 (2) & 3 4', '1 2 3 (4)', '1 2 (&) (3) & 4', '1 (&) 2 3 4', '1 2 3 4 (&)', '1 2 (3) 4'];
    for (const c of choiceOf(q).choices.filter(c => c.value !== choiceOf(q).correct)) {
      const known = singles.includes(c.label) || singles.some(a => singles.some(b => a !== b && distance(a, c.label) + distance(b, c.label) === distance(a, b)));
      expect(known, c.label).toBe(true);
    }
  });
});

describe('counting eighths: listen and pick the notation', () => {
  const questions = byPrefix('hear');
  const onsets = (rhythm: string) => tokens(rhythm).filter(t => !t.rest).map(t => t.onset).join(',');

  it('plays the right rhythm on one note before answering, and draws four that sound different', () => {
    expect(questions).toHaveLength(EIGHTH_HEAR_ITEMS.length);
    questions.forEach((q, i) => {
      const item = EIGHTH_HEAR_ITEMS[i];
      const answer = choiceOf(q);
      expect(answer.visual.kind).toBe('listen');
      if (answer.visual.kind !== 'listen') return;
      const right = onePitchLine(item.rhythms[0], item.pitch);
      // Listen plays the right rhythm after four clicks: each note where the rhythm text starts it, for its length.
      const heard = answer.visual.rhythm;
      const ts = tokens(item.rhythms[0]);
      expect(heard.notes.map(n => [n.start / 48, n.length / 48])).toEqual(ts.filter(t => !t.rest).map(t => [4 + t.onset, t.beats]));
      expect(new Set(heard.notes.map(n => n.midi)).size).toBe(1);
      expect(heard.clicks.filter(c => c.start < 4 * 48)).toHaveLength(4);
      expect(q.sound!.rhythm).toEqual(heard);
      expect(answer.visual.label).not.toMatch(/quarter|eighth|half|rest/i);
      expect(answer.choices).toHaveLength(4);
      expect(answer.correct).toBe(item.rhythms[0].replace(/ \| /g, '_').replace(/ /g, '.'));
      expect(answer.choices.find(c => c.value === answer.correct)!.notation).toEqual(right);
      // No two choices start their notes at the same moments: each sounds different.
      expect(new Set(item.rhythms.map(onsets)).size, q.id).toBe(4);
      expect(new Set(answer.choices.map(c => c.label)).size).toBe(4);
      for (const c of answer.choices) {
        const line = c.notation!;
        expect(line.measures).toHaveLength(1);
        expect(new Set(line.measures.flat().filter(e => !e.rest).map(e => `${e.position!.string}:${e.position!.fret}`)).size).toBe(1);
        expect(c.label).toBe(rhythmInWords(line, 'en'));
        expect(c.spoken).toBeUndefined();
      }
      expect(rhythmVisual(q.feedbackVisual).counts).toBe(true);
      expect(rhythmVisual(q.feedbackVisual).line).toEqual(right);
    });
  });

  it('names each drawing by its rhythm in words', () => {
    expect(rhythmInWords(onePitchLine('q 8 8 h', 'g/4'), 'en')).toBe('Quarter note, two beamed eighth notes, half note');
    expect(rhythmInWords(onePitchLine('q 8 8 h', 'g/4'), 'pt')).toBe('Semínima, duas colcheias unidas por barra de ligação, mínima');
    expect(rhythmInWords(onePitchLine('8r 8 q h', 'g/4'), 'en')).toBe('Eighth rest, eighth note, quarter note, half note');
  });

  it('names ties and dots on the value they belong to, every written value once', () => {
    const words = (rhythm: string, language: 'en' | 'pt') => rhythmInWords(onePitchLine(rhythm, 'g/4'), language);
    expect(words('qd 8 h', 'en')).toBe('Dotted quarter note, eighth note, half note');
    expect(words('qd 8 h', 'pt')).toBe('Semínima pontuada, colcheia, mínima');
    expect(words('h~ 8 8 q', 'en')).toBe('Half note tied to the next note, two beamed eighth notes, quarter note');
    expect(words('h~ 8 8 q', 'pt')).toBe('Mínima ligada à nota seguinte, duas colcheias unidas por barra de ligação, semínima');
    // A tie from the second eighth of a pair to the first of the next pair.
    expect(words('8 8~ 8 8 h', 'en')).toBe('Two beamed eighth notes, the second tied to the next note; two beamed eighth notes; half note');
    expect(words('8 8~ 8 8 h', 'pt')).toBe('Duas colcheias unidas por barra de ligação, a segunda ligada à nota seguinte; duas colcheias unidas por barra de ligação; mínima');
    // A tie inside a pair, and one over the bar line.
    expect(words('8~ 8 q h', 'en')).toBe('Two beamed eighth notes, the first tied to the second; quarter note; half note');
    expect(words('8~ 8 q h', 'pt')).toBe('Duas colcheias unidas por barra de ligação, a primeira ligada à segunda; semínima; mínima');
    expect(words('hd q~ | q h q', 'en')).toBe('Dotted half note; quarter note tied to the next note, over the bar line; bar line; quarter note; half note; quarter note');
    expect(words('hd q~ | q h q', 'pt')).toBe('Mínima pontuada; semínima ligada à nota seguinte, depois da barra de compasso; barra de compasso; semínima; mínima; semínima');
    expect(words('q h~ q', 'en')).toBe('Quarter note, half note tied to the next note, quarter note');
  });

  it('names three eighths under one beam in 6/8, and a barring drawn over the same values', () => {
    const six = (rhythm: string) => buildLine('6/8', rhythm, Array<string>(parseRhythm(rhythm).flat().filter(t => !t.rest).length).fill('g/4'));
    expect(rhythmInWords(six('8 8 8 qd'), 'en')).toBe('Three beamed eighth notes, dotted quarter note');
    expect(rhythmInWords(six('8 8 8 qd'), 'pt')).toBe('Três colcheias unidas por barra de ligação, semínima pontuada');
    expect(rhythmInWords(six('q 8 8 8 8 | qd qdr'), 'en'))
      .toBe('Quarter note, eighth note, three beamed eighth notes, bar line, dotted quarter note, dotted quarter rest');
    expect(rhythmInWords(six('8 8r 8 8 8 8'), 'en')).toBe('Eighth note, eighth rest, eighth note, three beamed eighth notes');
    expect(rhythmInWords(buildLine('6/8', '8 8~ 8 qd', ['g/4', 'a/4', 'b/4']), 'en'))
      .toBe('Three beamed eighth notes, the second tied to the third; dotted quarter note');
    expect(rhythmInWords(buildLine('6/8', '8 8 8~ | qd qd', ['g/4', 'a/4', 'b/4', 'c/5']), 'pt'))
      .toBe('Três colcheias unidas por barra de ligação, a terceira ligada à nota seguinte, depois da barra de compasso; barra de compasso; semínima pontuada; semínima pontuada');
    // The same values with the bar lines at other places: the beams stay those of the line's own measures.
    const threeFour = buildLine('3/4', 'q 8 8 q | h q', Array<string>(6).fill('g/4'));
    expect(rhythmInWords(threeFour, 'en', { bars: [48 * 2] })).toBe('Quarter note, two beamed eighth notes, bar line, quarter note, half note, quarter note');
    expect(rhythmInWords(threeFour, 'pt', { bars: [48 * 3, 48 * 5] }))
      .toBe('Semínima, duas colcheias unidas por barra de ligação, semínima, barra de compasso, mínima, barra de compasso, semínima');
  });

  it('lets no feature of the drawings pick the right one', () => {
    const notes = (label: string, q: FretboardQuestion) => tokens(choiceOf(q).choices.find(c => c.label === label)!.value.replace(/\./g, ' ')).filter(t => !t.rest).length;
    const rests = (label: string, q: FretboardQuestion) => tokens(choiceOf(q).choices.find(c => c.label === label)!.value.replace(/\./g, ' ')).filter(t => t.rest).length;
    const eighths = (label: string, q: FretboardQuestion) => tokens(choiceOf(q).choices.find(c => c.label === label)!.value.replace(/\./g, ' ')).filter(t => t.value === '8').length;
    const rules: [string, (l: string, labels: string[], q: FretboardQuestion) => number][] = [
      ['most notes', (l, _, q) => notes(l, q)],
      ['fewest notes', (l, _, q) => -notes(l, q)],
      ['most rests', (l, _, q) => rests(l, q)],
      ['fewest rests', (l, _, q) => -rests(l, q)],
      ['most eighths', (l, _, q) => eighths(l, q)],
      ['fewest eighths', (l, _, q) => -eighths(l, q)],
      ['middle number of notes', (l, labels, q) => {
        const all = labels.map(x => notes(x, q)).sort((a, b) => a - b);
        return -Math.abs(notes(l, q) - (all[1] + all[2]) / 2);
      }],
    ];
    for (const [name, rule] of rules) expect(success(questions, rule), name).toBeLessThanOrEqual(0.4);
    // One wrong drawing is a step from another wrong one, not from the right one, so neither the drawing most like the
    // other three (by its written values, or by when its notes start) nor the one least like them is the answer.
    const rhythmIn = (label: string, q: FretboardQuestion) => choiceOf(q).choices.find(c => c.label === label)!.value.replace(/\./g, ' ');
    const starts = (rhythm: string) => new Set(tokens(rhythm).filter(t => !t.rest).map(t => t.onset));
    const looksApart = (a: string, b: string) => editDistance(a.split(' '), b.split(' '));
    const soundsApart = (a: string, b: string) => {
      const [x, y] = [starts(a), starts(b)];
      return [...x].filter(o => !y.has(o)).length + [...y].filter(o => !x.has(o)).length;
    };
    const apartFromOthers = (apart: (a: string, b: string) => number) => (l: string, labels: string[], q: FretboardQuestion) =>
      labels.reduce((sum, other) => sum + apart(rhythmIn(l, q), rhythmIn(other, q)), 0);
    for (const [name, apart] of [['looks', looksApart], ['sounds', soundsApart]] as const) {
      const distance = apartFromOthers(apart);
      expect(success(questions, (l, labels, q) => -distance(l, labels, q)), `${name} most like the others`).toBeLessThanOrEqual(0.4);
      expect(success(questions, distance), `${name} least like the others`).toBeLessThanOrEqual(0.4);
    }
  });

  it('keeps every drawn note between E4 and C5, so the four drawings share one size', () => {
    for (const item of EIGHTH_HEAR_ITEMS) expect(['e/4', 'f/4', 'g/4', 'a/4', 'b/4', 'c/5']).toContain(item.pitch);
    expect(attacksIn('q 8 8 h')).toBe(4);
    expect(readingLine('q 8 8 h', ['g/4', 'g/4', 'g/4', 'g/4']).measures[0]).toEqual(onePitchLine('q 8 8 h', 'g/4').measures[0]);
  });
});

describe('counting eighths: decks', () => {
  it('shows each line at most once per deck and spreads the three question types', () => {
    const groups = createQuestionGroups('colcheias', 'en', 'letter');
    for (let i = 0; i < 200; i++) {
      const deck = createQuestionDeck('colcheias', 'en', 'letter');
      expect(deck).toHaveLength(10);
      const lines = deck.map(q => countingSubject(q.id));
      expect(new Set(lines).size, lines.join(' ')).toBe(10);
      const counts = groups.map(group => deck.filter(q => group.some(g => g.id === q.id)).length);
      expect(Math.max(...counts) - Math.min(...counts)).toBeLessThanOrEqual(1);
    }
  });

  it('gives a line more time to read, count lines more to compare, and a listening round time to hear it twice', () => {
    // Base times are 15, 8 and 4 s; one hearing is a measure of clicks and the measure, 8 beats at 80 a minute.
    const hearing = 8 * 0.75;
    const seconds = (q: FretboardQuestion, base: number) => Math.round(base * (q.timeScale ?? 1) + (q.extraSeconds ?? 0));
    for (const base of [15, 8, 4]) {
      for (const q of pool) {
        expect(seconds(q, base), q.id).toBeGreaterThan(base);
        if (q.id.startsWith('hear-')) expect(seconds(q, base), q.id).toBeGreaterThanOrEqual(2 * hearing + base);
        else expect(q.extraSeconds ?? 0, q.id).toBe(0);
      }
      // Two measures of count lines take longer than one.
      const counts = byPrefix('count');
      const one = Math.max(...counts.filter(q => !rhythmOf(q).includes('|')).map(q => seconds(q, base)));
      expect(Math.min(...counts.filter(q => rhythmOf(q).includes('|')).map(q => seconds(q, base)))).toBeGreaterThan(one);
    }
  });

  it('keeps IDs the same in every language and notation', () => {
    const ids = pool.map(q => q.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const [language, notation] of [['pt', 'letter'], ['pt', 'solfege'], ['en', 'both']] as const) {
      expect(createQuestionPool('colcheias', language, notation).map(q => q.id)).toEqual(ids);
    }
    expect(HALF).toBe(24);
  });
});
