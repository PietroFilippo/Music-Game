import { describe, expect, it } from 'vitest';
import { soundingMidi } from '../../music/guitar';
import { lineProblems, lineSound, playbackSchedule, spokenCounts, type RhythmLine } from '../../music/timing';
import type { FretboardQuestion, QuestionVisual } from '../fretboard/model';
import { readingLine } from './counting';
import { DOT_COUNT_LINES, DOT_HEAR_ITEMS, PICK_LINES, START_LINES } from './dots-ties';
import { onePitchLine } from './counting';
import { countingSubject } from './eighths';
import { createQuestionDeck, createQuestionGroups, createQuestionPool } from './questions';

// Every answer is recomputed here from the rhythm text alone, without the
// timing model: values in beats of 4/4 (a dot adds half), ties as "~".
const BEATS: Record<string, number> = { w: 4, h: 2, q: 1, '8': 0.5 };
interface Token { beats: number; rest: boolean; dot: boolean; tie: boolean; value: string; measure: number; onset: number; tiedOn: boolean }
function tokens(rhythm: string): Token[] {
  let tiedOn = false;
  return rhythm.split('|').flatMap((bar, measure) => {
    let onset = 0;
    return bar.trim().split(/\s+/).map(text => {
      const [, value, dot, rest, tie] = text.match(/^(w|h|q|8)(d?)(r?)(~?)$/)!;
      const token = { beats: BEATS[value] * (dot ? 1.5 : 1), rest: !!rest, dot: !!dot, tie: !!tie, value, measure, onset, tiedOn };
      onset += token.beats;
      tiedOn = !!tie;
      return token;
    });
  });
}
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
const positionOf = (beats: number) => `${Math.floor(beats) + 1}${Number.isInteger(beats) ? '' : ' &'}`;

const pool = createQuestionPool('ponto-ligadura', 'en', 'letter');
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

function success(questions: FretboardQuestion[], score: (label: string, labels: string[], q: FretboardQuestion) => number) {
  return questions.reduce((sum, q) => {
    const { choices, correct } = choiceOf(q);
    const labels = choices.map(c => c.label);
    const scores = labels.map(l => score(l, labels, q));
    const winners = choices.filter((_, i) => scores[i] === Math.max(...scores));
    return sum + (winners.some(c => c.value === correct) ? 1 / winners.length : 0);
  }, 0) / questions.length;
}

describe('dots and ties: every line', () => {
  const linesOf = (q: FretboardQuestion): RhythmLine[] => (q.id.startsWith('hear-')
    ? choiceOf(q).choices.map(c => c.notation!) : [rhythmVisual(choiceOf(q).visual).line]);

  it('fills 4/4 in first position with dotted halves and quarters, ties on the beat, and no dotted rests', () => {
    for (const q of pool) {
      for (const line of linesOf(q)) {
        expect(line.meter, q.id).toBe('4/4');
        expect(lineProblems(line), q.id).toEqual([]);
        for (const e of line.measures.flat()) {
          if (e.dot) expect(['h', 'q'], q.id).toContain(e.duration);
          expect(e.duration, q.id).not.toBe('16');
          if (e.rest) expect(e.dot ?? false, q.id).toBe(false);
          else expect(e.position!.fret, q.id).toBeLessThanOrEqual(4);
        }
      }
    }
    // A tie always lands on a beat, so no count line has to write a held "&".
    const rhythms = [...PICK_LINES, ...START_LINES, ...DOT_COUNT_LINES].map(l => l.rhythm).concat(DOT_HEAR_ITEMS.flatMap(i => i.rhythms));
    for (const rhythm of rhythms) for (const t of tokens(rhythm).filter(t => t.tiedOn)) expect(Number.isInteger(t.onset), rhythm).toBe(true);
    // Only ties a chart would write: over the barline; across the middle of the measure from after beat 1; from an
    // offbeat into the beat; for a length no single value has (2½, 3½ beats); or a quarter tied to an eighth on a beat,
    // the dotted quarter's long form. Never two halves for a whole note, or two quarters for a half.
    const lengths = new Set([4, 3, 2, 1.5, 1, 0.5]);
    for (const rhythm of rhythms) {
      const ts = tokens(rhythm);
      ts.forEach((t, i) => {
        if (!t.tie) return;
        const next = ts[i + 1];
        const overBarline = next.measure !== t.measure;
        const acrossMiddle = next.onset === 2 && t.onset > 0;
        const syncopation = !Number.isInteger(t.onset) && Number.isInteger(next.onset);
        const noSingleValue = !lengths.has(t.beats + next.beats);
        const dottedQuarterLongForm = t.value === 'q' && !t.dot && next.value === '8' && Number.isInteger(t.onset);
        expect(overBarline || acrossMiddle || syncopation || noSingleValue || dottedQuarterLongForm, `${rhythm}: tie ${i + 1}`).toBe(true);
      });
    }
    // Ties inside the measure and over the barline both appear.
    expect(PICK_LINES.some(l => tokens(l.rhythm).some(t => t.tiedOn && t.onset === 0 && t.measure > 0))).toBe(true);
    expect(PICK_LINES.some(l => tokens(l.rhythm).some(t => t.tiedOn && t.onset > 0))).toBe(true);
  });

  it('plays each sound once, tied notes held through, after a measure of clicks', () => {
    for (const q of pool.filter(q => !q.id.startsWith('hear-'))) {
      const question = rhythmVisual(choiceOf(q).visual);
      expect(question.countRoom, q.id).toBe(true);
      expect(rhythmVisual(q.feedbackVisual).counts, q.id).toBe(true);
      const ts = tokens(rhythmOf(q));
      // One note per attack, lasting through every note tied on.
      const sounds = ts.flatMap((t, i) => {
        if (t.rest || t.tiedOn) return [];
        let length = t.beats;
        for (let k = i; ts[k].tie; k++) length += ts[k + 1].beats;
        return [[4 + t.measure * 4 + t.onset, length]];
      });
      const rhythm = q.sound!.rhythm!;
      expect(rhythm.notes.map(n => [n.start / 48, n.length / 48]), q.id).toEqual(sounds);
      expect(rhythm.tempo).toBe(80);
      const notes = question.line.measures.flat().filter((e, i, all) => !e.rest && !(i > 0 && !all[i - 1].rest && (all[i - 1] as { tie?: boolean }).tie));
      expect(rhythm.notes.map(n => n.midi), q.id).toEqual(notes.map(e => soundingMidi((e as { position: { string: number; fret: number } }).position)));
    }
  });

  it('schedules the lesson’s exercise in seconds: a dotted quarter held, a tie held over the barline', () => {
    const line = readingLine('qd 8 h~ | 8 8 qd 8 q', ['c/4', 'd/4', 'e/4', 'd/4', 'c/4', 'd/4', 'e/4']);
    const { notes, clicks, duration } = playbackSchedule(line, 80, { clicks: true });
    const beat = 0.75;
    // After 4 clicks: C 1½ beats, D ½, E held 2½ beats over the barline, then D on the "&" of 1, C 1½, D ½, E 1.
    expect(notes.map(n => [n.start / beat - 4, n.length / beat])).toEqual([[0, 1.5], [1.5, 0.5], [2, 2.5], [4.5, 0.5], [5, 1.5], [6.5, 0.5], [7, 1]]);
    expect(clicks.map(c => c.start / beat)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
    expect(duration / beat).toBe(12);
  });

  it('describes each drawing by how it looks, ties and dots included, never by name', () => {
    for (const language of ['en', 'pt'] as const) {
      for (const q of createQuestionPool('ponto-ligadura', language, 'letter').filter(q => !q.id.startsWith('hear-'))) {
        const { label } = rhythmVisual(choiceOf(q).visual);
        expect(label, q.id).not.toMatch(/quarter|half|whole|eighth|semibreve|mínima|semínima|colcheia|pausa de/i);
        expect(label, q.id).not.toMatch(/(?<!\p{L})([A-G][#♯b♭]?\d|Dó|Ré|Mi|Fá|Sol|Lá|Si)(?!\p{L})/u);
        if (rhythmOf(q).includes('~')) expect(label, q.id).toMatch(language === 'pt' ? /ligada à nota seguinte/ : /tied to the next note/);
        if (/d/.test(rhythmOf(q))) expect(label, q.id).toMatch(language === 'pt' ? /com um ponto ao lado/ : /with a dot after it/);
        expect(q.explanationSpoken, q.id).not.toMatch(/\((\d|&|“e”)\)/);
      }
    }
  });
});

describe('dots and ties: how many times you pick', () => {
  const questions = byPrefix('picks');
  const noteheads = (q: FretboardQuestion) => tokens(rhythmOf(q)).filter(t => !t.rest).length;
  const ties = (q: FretboardQuestion) => tokens(rhythmOf(q)).filter(t => t.tie).length;

  it('counts each sound once: noteheads less ties', () => {
    expect(questions).toHaveLength(PICK_LINES.length);
    for (const q of questions) {
      const answer = choiceOf(q);
      expect(answer.correct, q.id).toBe(String(noteheads(q) - ties(q)));
      const values = answer.choices.map(c => Number(c.value));
      expect(values.map(v => v - values[0])).toEqual([0, 1, 2, 3]);
      expect(values[0]).toBeGreaterThanOrEqual(1);
      // Counting noteheads is offered where it is wrong.
      if (ties(q) > 0) expect(values, q.id).toContain(noteheads(q));
      expect(q.explanation, q.id).toContain(ties(q) ? `${noteheads(q)} written notes − ${ties(q)} ${ties(q) === 1 ? 'tie' : 'ties'} = ${answer.correct} picks.`
        : `each of the ${noteheads(q)} notes is picked`);
    }
    expect(new Set(questions.map(ties))).toEqual(new Set([0, 1, 2, 3]));
    // A tied note is walked as one sound, with how long it lasts.
    expect(questions.find(q => q.id === 'picks-8.8~.8.8.h')!.explanation)
      .toContain('Eighth note on 1; eighth note tied to an eighth note, on the “&” of 1 (1 beat); eighth note on the “&” of 2; half note on 3 (2 beats).');
    expect(createQuestionPool('ponto-ligadura', 'pt', 'letter').find(q => q.id === 'picks-hd.q~_w')!.explanation)
      .toContain('Compasso 1: mínima pontuada no 1 (3 tempos); semínima ligada a uma semibreve, no 4 (5 tempos, atravessando a barra de compasso). 3 notas escritas − 1 ligadura = 2 palhetadas.');
  });

  it('says a tie over the bar line counts once where a phone breaks the line there, and only on such lines', () => {
    const overBarline = (q: FretboardQuestion) => tokens(rhythmOf(q)).some((t, i, all) => t.tie && all[i + 1].measure !== t.measure);
    expect(questions.some(overBarline)).toBe(true);
    for (const q of questions) expect(q.explanation.includes('continues on the next: it counts once'), q.id).toBe(overBarline(q));
    expect(createQuestionPool('ponto-ligadura', 'pt', 'letter').find(q => q.id === 'picks-hd.q~_w')!.explanation)
      .toContain('Se a linha quebra na barra de compasso, a ligadura sai do fim de uma linha e continua na seguinte: conta uma vez só.');
  });

  it('cannot be answered by counting noteheads, taking one away, or from where the answer sits', () => {
    const rules: [string, (q: FretboardQuestion) => number][] = [
      ['every notehead', noteheads],
      ['noteheads less one', q => noteheads(q) - 1],
      ['noteheads less two', q => noteheads(q) - 2],
      ['every value, rests too', q => tokens(rhythmOf(q)).length],
      ['curves seen as notes', q => noteheads(q) + ties(q)],
    ];
    for (const [name, rule] of rules) {
      expect(questions.filter(q => String(rule(q)) === choiceOf(q).correct).length / questions.length, name).toBeLessThanOrEqual(0.4);
    }
    // Counting changes of note: most lines repeat a note without a tie, so only the curves tell.
    const changes = (q: FretboardQuestion) => rhythmVisual(choiceOf(q).visual).line.measures.flat()
      .filter(e => !e.rest).map(e => soundingMidi((e as { position: { string: number; fret: number } }).position))
      .filter((midi, i, all) => i === 0 || midi !== all[i - 1]).length;
    expect(questions.filter(q => String(changes(q)) === choiceOf(q).correct).length / questions.length, 'changes of note').toBeLessThanOrEqual(0.4);
    for (const slot of [0, 1, 2, 3]) {
      expect(success(questions, (label, labels) => (labels.indexOf(label) === slot ? 1 : 0)), `choice ${slot + 1}`).toBeLessThanOrEqual(0.4);
    }
    expect(bestGuess(questions, q => rhythmOf(q).split('|').length)).toBeLessThanOrEqual(0.4);
    expect(bestGuess(questions, ties)).toBeLessThanOrEqual(0.4);
  });
});

describe('dots and ties: on which count the ringed note starts', () => {
  const questions = byPrefix('on');

  it('rings a picked note after dots or ties, the answer counted from its measure', () => {
    expect(questions).toHaveLength(START_LINES.length);
    for (const q of questions) {
      const ring = Number(q.id.split('-').pop()) - 1;
      const ts = tokens(rhythmOf(q));
      expect(ts[ring].rest || ts[ring].tiedOn, q.id).toBe(false);
      expect(labelOf(q, choiceOf(q).correct), q.id).toBe(positionOf(ts[ring].onset));
      const earlier = ts.filter((t, i) => i < ring && t.measure === ts[ring].measure);
      // A dot or a tie before it, or a note tied over the barline into its measure.
      expect(earlier.some(t => t.dot || t.tie || t.tiedOn), q.id).toBe(true);
      expect(rhythmVisual(choiceOf(q).visual).highlight).toBe(ring);
    }
    expect(tally(questions.map(q => labelOf(q, choiceOf(q).correct)))).toEqual({ '1 &': 2, 2: 2, '2 &': 3, 3: 3, '3 &': 3, 4: 3, '4 &': 3 });
  });

  it('cannot be answered by misreading the dots and ties before the ring, nor from the choices’ order', () => {
    const before = (q: FretboardQuestion) => {
      const ts = tokens(rhythmOf(q));
      const ring = ts[Number(q.id.split('-').pop()) - 1];
      return ts.filter(t => t.measure === ring.measure && t.onset < ring.onset);
    };
    const misreadings: [string, (t: Token) => number][] = [
      ['every value as one beat', () => 1],
      ['every value as an eighth', () => 0.5],
      ['dots ignored', t => (t.dot ? t.beats / 1.5 : t.beats)],
      ['a dot as a whole beat', t => (t.dot ? t.beats / 1.5 + 1 : t.beats)],
      ['tied notes skipped', t => (t.tiedOn ? 0 : t.beats)],
    ];
    for (const [name, beats] of misreadings) {
      const right = questions.filter(q => positionOf(before(q).reduce((sum, t) => sum + beats(t), 0)) === labelOf(q, choiceOf(q).correct));
      expect(right.length / questions.length, name).toBeLessThanOrEqual(0.4);
    }
    for (const slot of [0, 1, 2, 3]) {
      expect(success(questions, (label, labels) => (labels.indexOf(label) === slot ? 1 : 0)), `choice ${slot + 1}`).toBeLessThanOrEqual(0.4);
    }
    // Counting back from the next barline instead avoids the dots and ties before the ring: it works without reading a dot
    // or a tie only where nothing from the ring to the barline is dotted or tied on.
    const after = (q: FretboardQuestion) => {
      const ts = tokens(rhythmOf(q));
      const ring = Number(q.id.split('-').pop()) - 1;
      return ts.filter((t, i) => i >= ring && t.measure === ts[ring].measure);
    };
    const plainAfter = questions.filter(q => !after(q).some(t => t.dot || t.tiedOn));
    expect(plainAfter.length / questions.length, 'counted back over plain values').toBeLessThanOrEqual(0.4);
    // A learner who reads a dot as nothing, or skips a tied note, finds that answer among the buttons when it is in the measure.
    for (const q of questions) {
      for (const [name, beats] of misreadings.filter(([name]) => name === 'dots ignored' || name === 'tied notes skipped')) {
        const at = before(q).reduce((sum, t) => sum + beats(t), 0);
        if (at < 4) expect(choiceOf(q).choices.map(c => c.label), `${q.id}: ${name}`).toContain(positionOf(at));
      }
    }
    const ts = (q: FretboardQuestion) => tokens(rhythmOf(q));
    const ring = (q: FretboardQuestion) => Number(q.id.split('-').pop()) - 1;
    expect(bestGuess(questions, q => ts(q)[ts(q).length - 1].measure)).toBeLessThanOrEqual(0.4);
    // A note on "4 &" can only be an eighth, so the ringed value says a little more here; still under half.
    expect(bestGuess(questions, q => ts(q)[ring(q)].value)).toBeLessThanOrEqual(0.5);
  });
});

describe('dots and ties: choose the count', () => {
  const questions = byPrefix('count');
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
    return slots;
  }).flat();
  const distance = (a: string, b: string) => {
    const [x, y] = [slotsOf(a), slotsOf(b)];
    return x.reduce((n, s, i) => n + (s === y[i] ? 0 : 1), 0);
  };
  const oneBeatEach = (rhythm: string) => rhythm.split('|').map(bar => {
    const ts = tokens(bar);
    return [1, 2, 3, 4].map(beat => (ts[Math.min(beat, ts.length) - 1].rest ? `(${beat})` : String(beat))).join(' ');
  }).join(' | ');

  it('offers the right count once against three miscounts, every beat written even where a note is held', () => {
    expect(questions).toHaveLength(DOT_COUNT_LINES.length);
    for (const q of questions) {
      const answer = choiceOf(q);
      const right = countOf(rhythmOf(q));
      expect(labelOf(q, answer.correct), q.id).toBe(right);
      expect(new Set(answer.choices.map(c => c.label)).size).toBe(4);
      expect(new Set(answer.choices.map(c => c.spoken)).size).toBe(4);
      for (const c of answer.choices) {
        expect(c.spoken).toBe(spokenCounts(c.label, 'en'));
        for (const bar of c.label.split(' | ')) expect(bar.replace(/[()&]/g, '').split(' ').filter(Boolean)).toEqual(['1', '2', '3', '4']);
      }
      expect(q.explanation).toContain(`Counted: ${right}.`);
    }
    const pt = createQuestionPool('ponto-ligadura', 'pt', 'letter').filter(q => q.id.startsWith('count-'));
    pt.forEach((q, i) => expect(choiceOf(q).correct).toBe(choiceOf(questions[i]).correct));
    const dottedPair = pt.find(q => q.id === 'count-qd.8.h')!;
    expect(labelOf(dottedPair, choiceOf(dottedPair).correct)).toBe('1 2 e 3 4');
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
    for (const [name, rule] of rules) expect(success(questions, rule), name).toBeLessThanOrEqual(0.4);
    for (const q of questions) {
      const misread = oneBeatEach(rhythmOf(q));
      if (misread !== countOf(rhythmOf(q))) expect(choiceOf(q).choices.map(c => c.label), q.id).toContain(misread);
    }
  });

  it('builds wrong lines from misread dots', () => {
    const q = questions.find(q => q.id === 'count-qd.8.qd.8')!;
    // A dot read as nothing, or as a whole beat; the eighth read first; eighths as quarters; one beat per value.
    const singles = ['1 2 & 3 & 4', '1 2 & 3 4 &', '1 2 3 4 &', '1 2 3 & 4', '1 & 2 3 4 &', '1 2 & 3 & 4 &', '1 2 3 4', '1 2 & 3 4'];
    for (const c of choiceOf(q).choices.filter(c => c.value !== choiceOf(q).correct)) {
      const known = singles.includes(c.label) || singles.some(a => singles.some(b => a !== b && distance(a, c.label) + distance(b, c.label) === distance(a, b)));
      expect(known, c.label).toBe(true);
    }
  });
});

describe('dots and ties: listen and pick the notation', () => {
  const questions = byPrefix('hear');
  const onsets = (rhythm: string) => tokens(rhythm).filter(t => !t.rest && !t.tiedOn).map(t => t.onset).join(',');
  const kind = (rhythm: string) => (rhythm.includes('~') ? 'tied' : /d/.test(rhythm) ? 'dotted' : 'plain');

  it('never offers two writings that sound alike, so a dotted value and its tie are not both there', () => {
    expect(questions).toHaveLength(DOT_HEAR_ITEMS.length);
    questions.forEach((q, i) => {
      const item = DOT_HEAR_ITEMS[i];
      expect(new Set(item.rhythms.map(onsets)).size, q.id).toBe(4);
      const answer = choiceOf(q);
      if (answer.visual.kind !== 'listen') throw new Error('expected a listening question');
      expect(answer.visual.rhythm).toEqual(lineSound(onePitchLine(item.rhythms[0], item.pitch), { tempo: 80, clicks: true }));
      expect(answer.correct).toBe(item.rhythms[0].replace(/ /g, '.'));
      expect(new Set(answer.choices.map(c => c.label)).size).toBe(4);
      // Only where the right rhythm is dotted or tied does a twin written the other way exist to leave out.
      expect(q.explanation.includes('only one of the two is offered here'), q.id).toBe(/[d~]/.test(item.rhythms[0]));
    });
    // The right one is dotted, tied or plain.
    expect(tally(DOT_HEAR_ITEMS.map(i => kind(i.rhythms[0])))).toEqual({ dotted: 4, tied: 4, plain: 5 });
  });

  it('lets no feature of the drawings pick the right one', () => {
    const rhythm = (label: string, q: FretboardQuestion) => choiceOf(q).choices.find(c => c.label === label)!.value.replace(/\./g, ' ');
    const count = (pattern: (t: Token) => boolean) => (label: string, q: FretboardQuestion) => tokens(rhythm(label, q)).filter(pattern).length;
    const notes = count(t => !t.rest);
    const dots = count(t => t.dot);
    const ties = count(t => t.tie);
    const eighths = count(t => t.value === '8');
    const rules: [string, (l: string, labels: string[], q: FretboardQuestion) => number][] = [
      ['most notes', (l, _, q) => notes(l, q)],
      ['fewest notes', (l, _, q) => -notes(l, q)],
      ['a dot', (l, _, q) => dots(l, q)],
      ['no dot', (l, _, q) => -dots(l, q)],
      ['a tie', (l, _, q) => ties(l, q)],
      ['no tie', (l, _, q) => -ties(l, q)],
      ['most eighths', (l, _, q) => eighths(l, q)],
      ['fewest eighths', (l, _, q) => -eighths(l, q)],
      ['a dot or a tie', (l, _, q) => dots(l, q) + ties(l, q)],
    ];
    for (const [name, rule] of rules) expect(success(questions, rule), name).toBeLessThanOrEqual(0.4);
    // One wrong drawing is a step from another wrong one, not from the right one, so neither the drawing most like the
    // other three (by its written values, or by when its notes start) nor the one least like them is the answer.
    const rhythmIn = (label: string, q: FretboardQuestion) => choiceOf(q).choices.find(c => c.label === label)!.value.replace(/\./g, ' ');
    const starts = (rhythm: string) => new Set(tokens(rhythm).filter(t => !t.rest && !t.tiedOn).map(t => t.onset));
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
});

describe('dots and ties: decks', () => {
  it('shows each line at most once per deck and spreads the four question types', () => {
    const groups = createQuestionGroups('ponto-ligadura', 'en', 'letter');
    for (let i = 0; i < 200; i++) {
      const deck = createQuestionDeck('ponto-ligadura', 'en', 'letter');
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
      expect(createQuestionPool('ponto-ligadura', language, notation).map(q => q.id)).toEqual(ids);
    }
  });
});
