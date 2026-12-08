import { describe, expect, it } from 'vitest';
import { soundingMidi, vexKeyToMidi, writtenVexKey } from '../../music/guitar';
import { lineProblems, type RhythmLine } from '../../music/timing';
import type { FretboardQuestion, QuestionVisual } from '../fretboard/model';
import { createQuestionDeck, createQuestionGroups, createQuestionPool } from './questions';
import { BEAT_LINES, COMPLETE_LINES, COUNT_LINES, NAME_LINES, restSubject } from './rests';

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
const lineOf = (visual: QuestionVisual | undefined): RhythmLine & { visual: Extract<QuestionVisual, { kind: 'rhythm' }> } => {
  if (visual?.kind !== 'rhythm') throw new Error('expected a rhythm visual');
  return { ...visual.line, visual };
};
const tally = (values: string[]) => values.reduce<Record<string, number>>((all, v) => ({ ...all, [v]: (all[v] ?? 0) + 1 }), {});

describe('rests: every line', () => {
  it('fills 4/4, writes its rests so the beats show, and stays in first position on the staff alone', () => {
    for (const q of pool) {
      const line = lineOf(choiceOf(q).visual);
      expect(line.meter, q.id).toBe('4/4');
      expect(lineProblems(line), q.id).toEqual([]);
      expect(line.visual.tab, q.id).toBe(false);
      for (const measure of line.measures) {
        expect(measure.reduce((sum, e) => sum + BEATS[e.duration], 0) === 4 || (measure.length === 1 && measure[0].rest), q.id).toBe(true);
        for (const e of measure) {
          if (e.rest) continue;
          expect(e.position!.fret, q.id).toBeLessThanOrEqual(4);
          expect(e.dot ?? false, q.id).toBe(false);
          expect(e.tie ?? false, q.id).toBe(false);
        }
      }
      // The line drawn is the line named in the ID.
      const ts = tokens(rhythmOf(q));
      expect(line.measures.flat().map(e => `${e.duration}${e.rest ? 'r' : ''}`), q.id).toEqual(ts.map(t => `${t.value}${t.rest ? 'r' : ''}`));
    }
  });

  it('uses an eighth rest only after an eighth note on the beat, so the next note starts on a beat', () => {
    for (const q of pool) {
      const ts = tokens(rhythmOf(q));
      ts.forEach((t, i) => {
        if (t.value !== '8') return;
        if (t.rest) {
          expect(ts[i - 1], q.id).toMatchObject({ value: '8', rest: false });
          expect(Number.isInteger(ts[i - 1].onset), q.id).toBe(true);
        }
      });
      for (const t of ts.filter(t => !t.rest && t.value !== '8')) expect(Number.isInteger(t.onset), q.id).toBe(true);
    }
  });

  it('shows the line with room for the counts, then again with the counts, and plays it in rhythm with clicks', () => {
    for (const q of pool) {
      const question = lineOf(choiceOf(q).visual).visual;
      const feedback = lineOf(q.feedbackVisual).visual;
      expect(question.countRoom, q.id).toBe(true);
      expect(question.counts, q.id).toBeFalsy();
      expect(feedback.counts, q.id).toBe(true);
      expect(feedback.line, q.id).toEqual(question.line);
      expect(feedback.placeholder, q.id).toBeUndefined();
      expect(q.reveal, q.id).toBeUndefined();
      expect(q.notation, q.id).toBeUndefined();
      // One pitch per note, at its sounding pitch, starting where the values before it end.
      const notes = question.line.measures.flat().map((e, i, all) => ({ e, start: all.slice(0, i).reduce((s, x) => s + BEATS[x.duration], 0) }))
        .filter(({ e }) => !e.rest);
      expect(q.sound!.notes, q.id).toEqual(notes.map(({ e }) => (e.rest ? 0 : soundingMidi(e.position!))));
      expect(q.sound!.rhythm!.notes, q.id).toEqual(notes.map(({ e, start }) => ({ start, length: BEATS[e.duration] })));
      expect(q.sound!.rhythm!.tempo, q.id).toBe(80);
      expect(q.sound!.rhythm!.clicks, q.id).toHaveLength(question.line.measures.length * 4);
      for (const e of question.line.measures.flat()) if (!e.rest) expect(vexKeyToMidi(writtenVexKey(e.position!)) - 12).toBe(soundingMidi(e.position!));
    }
  });

  it('describes each drawing for screen readers by how it looks, without naming values or notes', () => {
    for (const language of ['en', 'pt'] as const) {
      for (const q of createQuestionPool('pausas', language, 'letter')) {
        const { label } = lineOf(choiceOf(q).visual).visual;
        expect(label, q.id).not.toMatch(/quarter|half|whole|eighth|semibreve|mínima|semínima|colcheia|pausa de/i);
        expect(label, q.id).not.toMatch(/(?<!\p{L})([A-G][#♯b♭]?\d|Dó|Ré|Mi|Fá|Sol|Lá|Si)(?!\p{L})/u);
        expect(label, q.id).toMatch(language === 'pt' ? /^Pauta sem tablatura, em 4\/4/ : /^Staff alone, in 4\/4/);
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
      expect(lineOf(answer.visual).visual.highlight).toBe(ring);
      expect(lineOf(q.feedbackVisual).visual.highlight).toBe(ring);
      // A rest comes before the ringed note, so counting through rests is the point.
      expect(ts.slice(0, ring).some(t => t.rest), q.id).toBe(true);
      expect(q.explanation).toContain(`starts on beat ${ts[ring].onset + 1}`);
    }
  });

  it('balances the answers, beat 1 always the first note of a second measure', () => {
    expect(tally(questions.map(q => choiceOf(q).correct))).toEqual({ 1: 5, 2: 5, 3: 5, 4: 5 });
    for (const q of questions.filter(q => choiceOf(q).correct === '1')) expect(q.id).toContain('_');
  });
});

describe('rests: choose the count', () => {
  const questions = byPrefix('count');
  const countOf = (rhythm: string) => rhythm.split('|').map(bar => {
    const ts = tokens(bar);
    return [1, 2, 3, 4].map(beat => {
      const here = ts.find(t => t.onset <= beat - 1 && beat - 1 < t.onset + t.beats)!;
      return here.rest ? `(${beat})` : String(beat);
    }).join(' ');
  }).join(' | ');

  it('offers the right count once, against three different miscounts', () => {
    expect(questions).toHaveLength(COUNT_LINES.length);
    for (const q of questions) {
      const answer = choiceOf(q);
      const right = countOf(rhythmOf(q));
      expect(answer.correct, q.id).toBe(right);
      expect(answer.choices, q.id).toHaveLength(4);
      expect(answer.choices.filter(c => c.value === right), q.id).toHaveLength(1);
      expect(new Set(answer.choices.map(c => c.label)).size).toBe(4);
      const measures = rhythmOf(q).split('|').length;
      for (const c of answer.choices) {
        expect(c.label).toBe(c.value);
        // Every choice counts the same beats, each sounding or in parentheses.
        expect(c.value, q.id).toMatch(new RegExp(`^${Array(measures).fill('\\(?1\\)? \\(?2\\)? \\(?3\\)? \\(?4\\)?').join(' \\| ')}$`));
      }
      expect(q.explanation).toContain(`Counted: ${right}.`);
      // Whole beats only.
      expect(tokens(rhythmOf(q)).every(t => t.beats >= 1)).toBe(true);
    }
  });

  it('counts the same in both languages, with the convention in the prompt', () => {
    const pt = createQuestionPool('pausas', 'pt', 'solfege').filter(q => q.id.startsWith('count-'));
    pt.forEach((q, i) => expect(choiceOf(q).correct).toBe(choiceOf(questions[i]).correct));
    expect(pt[0].prompt).toBe('Qual contagem corresponde à partitura? Os tempos em silêncio ficam entre parênteses.');
  });
});

describe('rests: which rest completes the measure', () => {
  const questions = byPrefix('complete');

  it('fills exactly the beats left with one rest, or a whole rest for an empty measure', () => {
    expect(questions).toHaveLength(COMPLETE_LINES.length);
    for (const q of questions) {
      const ts = tokens(rhythmOf(q));
      const box = ts[ts.length - 1];
      expect(box.rest, q.id).toBe(true);
      const before = ts.filter(t => t.measure === box.measure).slice(0, -1);
      const left = 4 - before.reduce((sum, t) => sum + t.beats, 0);
      const answer = choiceOf(q);
      expect(answer.correct, q.id).toBe(before.length === 0 ? 'w' : Object.keys(BEATS).find(v => v !== 'w' && BEATS[v] === left));
      // Exactly one rest has that length.
      expect(answer.choices.map(c => c.value)).toEqual(['w', 'h', 'q', '8']);
      expect(answer.choices.map(c => c.label)).toEqual(['Whole rest', 'Half rest', 'Quarter rest', 'Eighth rest']);
      expect(lineOf(answer.visual).visual.placeholder).toBe(ts.length - 1);
      expect(lineOf(answer.visual).visual.highlight).toBeUndefined();
      // The box is never next to another rest, which would have to be written as one with it.
      expect(before[before.length - 1]?.rest ?? false, q.id).toBe(false);
    }
  });

  it('balances the four rests', () => {
    expect(tally(questions.map(q => choiceOf(q).correct))).toEqual({ w: 5, h: 5, q: 5, 8: 5 });
  });

  it('adds up the beats before the box in the explanation', () => {
    expect(pool.find(q => q.id === 'complete-q.q.q.8.8r')!.explanation)
      .toBe('Before the “?”: 3 quarter notes (3 beats) + eighth note (half a beat) = 3½ beats. A 4/4 measure holds 4 beats, so half a beat is left: the eighth rest. Counted: 1 2 3 4 (&).');
    expect(createQuestionPool('pausas', 'pt', 'letter').find(q => q.id === 'complete-h.hr')!.explanation)
      .toBe('Antes do “?”: mínima (2 tempos). O compasso 4/4 tem 4 tempos, então faltam 2 tempos: a pausa de mínima. Contagem: 1 2 (3) (4).');
    expect(pool.find(q => q.id === 'complete-w_wr')!.explanation).toMatch(/^Measure 2 has no notes\. A whole measure of silence is written with a single whole rest/);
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
      expect(lineOf(choiceOf(q).visual).visual.highlight).toBe(ring);
      // A whole rest is always alone in its measure.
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
      .toEqual({ beat: [1.5], count: [2], complete: [1.5], rest: [1] });
  });
});
