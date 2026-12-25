import { expect } from 'vitest';
import { soundingMidi } from '../../music/guitar';
import { attackTicks, judgeTaps } from '../../music/tapping';
import { lineProblems, METERS, proseCounts, type NoteEvent } from '../../music/timing';
import type { Choice, QuestionVisual, QuizQuestion } from '../fretboard/model';
import { rhythmInWords } from '../module-five/counting';
import { createQuestionDeck, createQuestionGroups, createQuestionPool, questionSubject, type ModuleSixId } from './questions';

// For the tests of the rhythm topics: a reader of rhythm text that knows
// nothing of the timing model, and the simple rules a learner might answer by
// without reading. It counts in twelfths of a beat, where a sixteenth is 3 and
// one of a triplet of eighths is 4.

const TWELFTHS: Record<string, number> = { w: 48, h: 24, q: 12, '8': 6, '16': 3 };
export const BEAT = 12;

export interface Token {
  text: string;
  value: string;
  dot: boolean;
  triplet: boolean;
  rest: boolean;
  tie: boolean;
  /** Tied from the note before: not picked. */
  tiedOn: boolean;
  /** In twelfths of a beat; `onset` counts from the barline. */
  length: number;
  measure: number;
  onset: number;
}

export function tokens(rhythm: string): Token[] {
  let tiedOn = false;
  return rhythm.split('|').flatMap((bar, measure) => {
    let onset = 0;
    return bar.trim().split(/\s+/).map(text => {
      const [, value, dot, triplet, rest, tie] = text.match(/^(w|h|q|8|16)(d?)(t?)(r?)(~?)$/)!;
      const length = TWELFTHS[value] * (dot ? 1.5 : 1) * (triplet ? 2 / 3 : 1);
      const token = { text, value, dot: !!dot, triplet: !!triplet, rest: !!rest, tie: !!tie, tiedOn, length, measure, onset };
      onset += length;
      tiedOn = !!tie;
      return token;
    });
  });
}

export const isPicked = (t: Token) => !t.rest && !t.tiedOn;

/** When the notes are picked, in twelfths from the start of a line of `beats` to the measure; swung eighths move to the last third. */
export function picks(rhythm: string, beats = 4, swing = false): number[] {
  return tokens(rhythm).filter(isPicked).map(t => t.measure * beats * BEAT + t.onset + (swing && !t.triplet && t.onset % BEAT === 6 ? 2 : 0));
}

const SYLLABLES = {
  en: { 0: '', 3: 'e', 6: '&', 9: 'a', 4: 'trip', 8: 'let' } as Record<number, string>,
  pt: { 0: '', 3: 'i', 6: 'e', 9: 'a', 4: 'tri', 8: 'pla' } as Record<number, string>,
};

/** A place in the measure as the choices write it: "2", "2 e", "2 trip". */
export function positionOf(onset: number, language: 'en' | 'pt' = 'en'): string {
  const syllable = SYLLABLES[language][onset % BEAT];
  if (syllable === undefined) return `? ${onset}`;
  return `${Math.floor(onset / BEAT) + 1}${syllable && ` ${syllable}`}`;
}
/** A position's syllable: "" on the beat. */
export const syllableOf = (label: string) => label.split(' ')[1] ?? '';

/** The count line: every beat, a syllable where something starts, silent ones in parentheses. */
export function countOf(rhythm: string, language: 'en' | 'pt' = 'en'): string {
  return rhythm.split('|').map(bar => {
    const ts = tokens(bar);
    const end = ts.reduce((sum, t) => sum + t.length, 0);
    const out: string[] = [];
    for (let at = 0; at < end; at++) {
      const here = ts.find(t => t.onset <= at && at < t.onset + t.length)!;
      if (at % BEAT !== 0 && here.onset !== at) continue;
      const text = at % BEAT === 0 ? String(at / BEAT + 1) : SYLLABLES[language][at % BEAT];
      out.push(here.rest ? `(${text})` : text);
    }
    return out.join(' ');
  }).join(' | ');
}

export const rhythmOf = (q: QuizQuestion) => q.id.split('-')[1].replace(/_/g, ' | ').replace(/\./g, ' ');
export const choiceOf = (q: QuizQuestion) => {
  if (q.answer.kind !== 'choice') throw new Error(`${q.id} is not a choice question`);
  return q.answer;
};
export const tapOf = (q: QuizQuestion) => {
  if (q.answer.kind !== 'tap') throw new Error(`${q.id} is not tapped`);
  return q.answer;
};
export const rhythmVisual = (visual: QuestionVisual | undefined) => {
  if (visual?.kind !== 'rhythm') throw new Error('expected a rhythm visual');
  return visual;
};
export const correctLabel = (q: QuizQuestion) => choiceOf(q).choices.find(c => c.value === choiceOf(q).correct)!.label;
export const tally = (values: (string | number)[]) => values.reduce<Record<string, number>>((all, v) => ({ ...all, [v]: (all[v] ?? 0) + 1 }), {});

/** How often the answer can be guessed from one feature of the question: for each value of the feature, its commonest answer. */
export function bestGuess(questions: QuizQuestion[], answer: (q: QuizQuestion) => string, feature: (q: QuizQuestion) => string | number | boolean): number {
  const groups = new Map<string, string[]>();
  for (const q of questions) {
    const key = String(feature(q));
    groups.set(key, [...(groups.get(key) ?? []), answer(q)]);
  }
  return [...groups.values()].reduce((sum, answers) => sum + Math.max(...Object.values(tally(answers))), 0) / questions.length;
}

/** How often a rule that scores each choice finds the right one; ties share the credit. */
export function success(questions: QuizQuestion[], score: (choice: Choice, all: Choice[], q: QuizQuestion) => number): number {
  return questions.reduce((sum, q) => {
    const { choices, correct } = choiceOf(q);
    const scores = choices.map(c => score(c, choices, q));
    const winners = choices.filter((_, i) => scores[i] >= Math.max(...scores) - 1e-9);
    return sum + (winners.some(c => c.value === correct) ? 1 / winners.length : 0);
  }, 0) / questions.length;
}

/** How many written values must change, come or go to turn one rhythm into another. */
export function editDistance(a: readonly string[], b: readonly string[]) {
  const d = a.map(() => b.map(() => 0));
  const at = (i: number, j: number) => (i < 0 ? j + 1 : j < 0 ? i + 1 : d[i][j]);
  a.forEach((x, i) => b.forEach((y, j) => { d[i][j] = Math.min(at(i - 1, j) + 1, at(i, j - 1) + 1, at(i - 1, j - 1) + (x === y ? 0 : 1)); }));
  return at(a.length - 1, b.length - 1);
}

/** How many notes start in one rhythm and not in the other. */
export function soundsApart(a: string, b: string) {
  const [x, y] = [picks(a), picks(b)];
  return x.filter(o => !y.includes(o)).length + y.filter(o => !x.includes(o)).length;
}

/** The furthest a note of either rhythm is from every note of the other, in twelfths of a beat: how plain the difference is to the ear. */
export function farthestNote(a: readonly number[], b: readonly number[]) {
  const from = (x: readonly number[], y: readonly number[]) => Math.max(...x.map(o => Math.min(...y.map(p => Math.abs(o - p)))));
  return Math.max(from(a, b), from(b, a));
}

/** The rules by which a drawn choice might be picked without listening: each scores a rhythm among the four offered. */
export function drawingRules(): [string, (rhythm: string, all: string[]) => number][] {
  const count = (has: (t: Token) => boolean) => (rhythm: string) => tokens(rhythm).filter(has).length;
  const features: [string, (rhythm: string) => number][] = [
    ['notes', count(t => !t.rest)],
    ['sixteenths', count(t => t.value === '16')],
    ['values', count(() => true)],
    ['rests', count(t => t.rest)],
    ['dots', count(t => t.dot)],
    ['ties', count(t => t.tie)],
    ['triplets', count(t => t.triplet)],
    ['short values', count(t => t.length < BEAT)],
  ];
  const middle = (rhythm: string, all: string[]) => {
    const notes = all.map(features[0][1]).sort((a, b) => a - b);
    return -Math.abs(features[0][1](rhythm) - (notes[1] + notes[2]) / 2);
  };
  const looks = (r: string, all: string[]) => all.reduce((sum, o) => sum + editDistance(r.split(' '), o.split(' ')), 0);
  const sounds = (r: string, all: string[]) => all.reduce((sum, o) => sum + soundsApart(r, o), 0);
  return [
    ...features.flatMap(([name, feature]): [string, (rhythm: string) => number][] => [[`most ${name}`, feature], [`fewest ${name}`, r => -feature(r)]]),
    ['the middle number of notes', middle],
    ['looks most like the others', (r, all) => -looks(r, all)],
    ['looks least like the others', looks],
    ['sounds most like the others', (r, all) => -sounds(r, all)],
    ['sounds least like the others', sounds],
  ];
}

// What every rhythm topic must hold, whatever its rhythms ---------------------------

/** The most often a simple rule may find the right answer, over a type of question. */
const LUCK = 0.4;
const beatsIn = (q: QuizQuestion) => METERS[rhythmVisual(q.answer.visual!).line.meter].measure / 48;
const ringOf = (q: QuizQuestion) => Number(q.id.split('-')[2].match(/^\d+/)![0]) - 1;

/** A drawing's name for screen readers says how it looks: no value, count or note is named. */
export function expectLooksOnly(label: string, id: string) {
  expect(label, id).not.toMatch(/quarter|half|whole|eighth|sixteenth|triplet|semibreve|mínima|semínima|colcheia|tercina|pausa de/i);
  expect(label, id).not.toMatch(/(?<!\p{L})([A-G][#♯b♭]?\d|Dó|Ré|Mi|Fá|Sol|Lá|Si)(?!\p{L})/u);
}

/** The line drawn alone, then again with its counts, and heard with its clicks: each note where the text starts it. */
export function expectLine(q: QuizQuestion, tempo: number) {
  const { line, tab, countRoom, label } = rhythmVisual(q.answer.visual);
  const swing = !!line.swing;
  const beats = beatsIn(q);
  expect(lineProblems(line), q.id).toEqual([]);
  expect(tab, q.id).toBe(false);
  expect(countRoom, q.id).toBe(true);
  expectLooksOnly(label, q.id);
  const feedback = rhythmVisual(q.feedbackVisual);
  expect(feedback).toMatchObject({ counts: true, tab: false });
  expect(feedback.line).toEqual(line);
  expect(q.explanation, q.id).toMatch(/^(Beats? 1|Measure 1|Tempos? 1|Compasso 1)/);
  expect(q.explanationSpoken, q.id).not.toMatch(/\((\d|&|“?[a-z]+”?)\)/);
  const sound = q.sound!.rhythm!;
  expect(sound.tempo, q.id).toBe(tempo);
  expect(sound.countIn, q.id).toBe(beats * 48);
  expect(sound.notes.map(n => (n.start - sound.countIn) / 4), q.id).toEqual(picks(rhythmOf(q), beats, swing));
  const drawn = line.measures.flat().filter((e, i, all) => !e.rest && !(all[i - 1] as { tie?: boolean } | undefined)?.tie);
  expect(sound.notes.map(n => n.midi), q.id).toEqual(drawn.map(e => soundingMidi((e as NoteEvent).position!)));
  for (const e of line.measures.flat()) if (!e.rest) expect(e.position!.fret, q.id).toBeLessThanOrEqual(4);
}

/**
 * The ringed notes' questions: `grid`, the places of a beat offered, in twelfths; `misread`, how a careless reader adds
 * up the values before the ring; `matters`, values that stand before the ring in at least so many lines; `telling`, how
 * much the ringed value may say about its syllable, where the values themselves are tied to some of them.
 */
export function checkOnsets(questions: QuizQuestion[], { grid, misread, matters, telling = LUCK + 0.1 }: {
  telling?: number; grid: number[]; misread: Record<string, (t: Token) => number>; matters: Record<string, [(t: Token) => boolean, number]>;
}) {
  const rates: Record<string, number> = {};
  const answer = (q: QuizQuestion) => tokens(rhythmOf(q))[ringOf(q)].onset;
  const syllable = (q: QuizQuestion) => syllableOf(correctLabel(q));
  for (const q of questions) {
    const ts = tokens(rhythmOf(q));
    const ring = ringOf(q);
    expect(isPicked(ts[ring]), q.id).toBe(true);
    expect(rhythmVisual(q.answer.visual).highlight, q.id).toBe(ring);
    expect(rhythmVisual(q.feedbackVisual).highlight, q.id).toBe(ring);
    expect(correctLabel(q), q.id).toBe(positionOf(answer(q)));
    const { choices } = choiceOf(q);
    // Four neighbors: every place of the beat is among them once, so no syllable stands out.
    const places = Array.from({ length: beatsIn(q) }, (_, beat) => grid.map(at => positionOf(beat * BEAT + at))).flat();
    const from = places.indexOf(choices[0].label);
    expect(choices.map(c => c.label), q.id).toEqual(places.slice(from, from + 4));
    // Something before the ring needs counting in its measure, and a wrong choice says what was misread, when it is known.
    expect(ts.filter((t, i) => i < ring && t.measure === ts[ring].measure).length, q.id).toBeGreaterThan(0);
    expect(choices.find(c => c.value === choiceOf(q).correct)!.why, q.id).toBeUndefined();
    expect(choices.some(c => c.why), `${q.id}: a real misreading is offered`).toBe(true);
    const where = `The ringed note starts on ${syllable(q) ? `the “${syllable(q)}” of ` : ''}${Math.floor(answer(q) / BEAT) + 1}${ts[ts.length - 1].measure ? ` of measure ${ts[ring].measure + 1}` : ''}.`;
    expect(q.explanation, q.id).toContain(`Counted: ${proseCounts(countOf(rhythmOf(q)), 'en')}. ${where}`);
  }
  for (const slot of [0, 1, 2, 3]) rates[`choice ${slot + 1}`] = success(questions, (c, all) => (all.indexOf(c) === slot ? 1 : 0));
  for (const [name, length] of Object.entries(misread)) {
    rates[name] = questions.filter(q => {
      const ts = tokens(rhythmOf(q));
      const ring = ringOf(q);
      return ts.reduce((sum, t, i) => sum + (i < ring && t.measure === ts[ring].measure ? length(t) : 0), 0) === answer(q);
    }).length / questions.length;
  }
  for (const [name, [has, least]] of Object.entries(matters)) {
    const lines = questions.filter(q => tokens(rhythmOf(q)).some((t, i, all) => i < ringOf(q) && t.measure === all[ringOf(q)].measure && has(t)));
    expect(lines.length, `${name} before the ring`).toBeGreaterThanOrEqual(least);
  }
  const features: Record<string, (ts: Token[], ring: number) => string | number | boolean> = {
    'the ring’s place in the line': (_, ring) => ring,
    'values in the line': ts => ts.length,
    'measures': ts => ts[ts.length - 1].measure,
    'the last value': (ts, ring) => ring === ts.length - 1,
    'the ringed value': (ts, ring) => ts[ring].text,
  };
  for (const [name, feature] of Object.entries(features)) rates[`syllable from ${name}`] = bestGuess(questions, syllable, q => feature(tokens(rhythmOf(q)), ringOf(q)));
  rates['syllable from the first choice'] = bestGuess(questions, syllable, q => syllableOf(choiceOf(q).choices[0].label));
  const over = Object.entries(rates).filter(([name, rate]) => rate > (name === 'syllable from the ringed value' ? telling : name.startsWith('syllable') ? LUCK + 0.1 : LUCK));
  expect(over, 'rules that find the answer too often').toEqual([]);
  return rates;
}

/** The listening questions: four writings that sound different, plainly enough, and no look that gives the right one away. */
export function checkHearing(questions: QuizQuestion[], { tempo, plain }: { tempo: number; plain: number }) {
  const rhythm = (c: Choice) => c.value.replace(/\./g, ' ');
  for (const q of questions) {
    const { visual, choices, correct } = choiceOf(q);
    if (visual.kind !== 'listen') throw new Error('expected a listening question');
    expect(correct, q.id).toBe(q.id.replace('hear-', ''));
    expect(visual.label, q.id).not.toMatch(/quarter|eighth|sixteenth|triplet|rest/i);
    expect(visual.rhythm.tempo, q.id).toBe(tempo);
    expect(visual.rhythm.notes.map(n => (n.start - 192) / 4), q.id).toEqual(picks(rhythmOf(q)));
    expect(new Set(visual.rhythm.notes.map(n => n.midi)).size, q.id).toBe(1);
    expect(q.sound!.rhythm, q.id).toEqual(visual.rhythm);
    expect(choices, q.id).toHaveLength(4);
    expect(new Set(choices.map(c => c.label)).size, q.id).toBe(4);
    choices.forEach((a, i) => choices.slice(i + 1).forEach(b =>
      expect(farthestNote(picks(rhythm(a)), picks(rhythm(b))), `${q.id}: ${rhythm(a)} / ${rhythm(b)}`).toBeGreaterThanOrEqual(plain)));
    for (const c of choices) {
      expect(lineProblems(c.notation!), `${q.id}: ${c.value}`).toEqual([]);
      expect(c.label, q.id).toBe(rhythmInWords(c.notation!, 'en'));
      expect(!!c.why, q.id).toBe(c.value !== correct);
      // Drawn on one note from E4 to C5, so the four share a size.
      for (const e of c.notation!.measures.flat()) if (!e.rest) expect(['1:3', '0:0', '2:0', '2:2', '1:0', '1:1', '3:2'], q.id).toContain(`${e.position!.string}:${e.position!.fret}`);
    }
    expect(rhythmVisual(q.feedbackVisual), q.id).toMatchObject({ counts: true, line: choices.find(c => c.value === correct)!.notation });
    expect(q.explanation, q.id).toContain(`Counted: ${proseCounts(countOf(rhythmOf(q)), 'en')}.`);
    // Time to hear it twice at every difficulty.
    expect(q.extraSeconds, q.id).toBe(Math.round(2 * 8 * (60 / tempo)));
  }
  const rates = Object.fromEntries(drawingRules().map(([name, rule]) => [name, success(questions, (c, all) => rule(rhythm(c), all.map(rhythm)))]));
  rates['longest name'] = success(questions, c => c.label.length);
  rates['shortest name'] = success(questions, c => -c.label.length);
  expect(Object.entries(rates).filter(([, rate]) => rate > LUCK), 'rules that find the answer too often').toEqual([]);
  return rates;
}

/** The tapped questions: at most 14 taps, never closer than `closest` seconds, judged against the text's own moments; a rival sounds different. */
export function checkTapping(questions: QuizQuestion[], { tempo, closest }: { tempo: number; closest: number }) {
  for (const q of questions) {
    const { line, tempo: played, rival, visual } = tapOf(q);
    expect(played, q.id).toBe(tempo);
    expect(line, q.id).toEqual(rhythmVisual(visual).line);
    const seconds = (picked: number[]) => picked.map(at => (at / BEAT) * (60 / tempo));
    const wanted = picks(rhythmOf(q), beatsIn(q), !!line.swing);
    expect(attackTicks(line).map(tick => tick / 4), q.id).toEqual(wanted);
    expect(wanted.length, q.id).toBeGreaterThan(1);
    expect(wanted.length, q.id).toBeLessThanOrEqual(14);
    expect(Math.min(...seconds(wanted).slice(1).map((at, i) => at - seconds(wanted)[i])), q.id).toBeGreaterThanOrEqual(closest - 1e-9);
    const others = rival && attackTicks(rival.line).map(tick => tick / 4);
    // The line as written passes, a little early or late too; its rival does not, and is known for what it is.
    const judge = (taps: number[]) => judgeTaps(seconds(wanted), seconds(taps), others && seconds(others));
    expect(judge(wanted).ok, q.id).toBe(true);
    expect(judgeTaps(seconds(wanted), seconds(wanted).map((at, i) => at + (i % 2 ? 0.03 : -0.03)), others && seconds(others)).ok, q.id).toBe(true);
    if (!rival || !others) continue;
    expect(rival.line.meter, q.id).toBe(line.meter);
    expect(lineProblems(rival.line), q.id).toEqual([]);
    expect(judge(others).ok, `${q.id}: the rival`).toBe(false);
    expect(judgeTaps(seconds(others), seconds(others), seconds(wanted)).ok, q.id).toBe(true);
    expect(rival.say.length, q.id).toBeGreaterThan(20);
  }
}

/** The same questions in every language and notation, and decks that show a rhythm once and share the types out. */
export function checkTopic(id: ModuleSixId) {
  const ids = createQuestionPool(id, 'en', 'letter').map(q => q.id);
  expect(new Set(ids).size).toBe(ids.length);
  for (const one of ids) expect(one).toMatch(/^(on|hear|tap)-[^-]+(-[^-]+)?$/);
  for (const [language, notation] of [['pt', 'letter'], ['pt', 'solfege'], ['en', 'both']] as const) {
    const pool = createQuestionPool(id, language, notation);
    expect(pool.map(q => q.id)).toEqual(ids);
    for (const q of pool) {
      const { visual } = q.answer;
      if (visual?.kind === 'rhythm') expectLooksOnly(visual.label, q.id);
      expect(q.explanationSpoken, q.id).not.toMatch(/\((\d|&|“?[a-z]+”?)\)/);
      if (language === 'pt') {
        const written = countOf(rhythmOf(q), 'pt');
        expect(q.explanation, q.id).toContain(`Contagem: ${proseCounts(written, 'pt')}.`);
      }
    }
  }
  const groups = createQuestionGroups(id, 'en', 'letter');
  for (const group of groups) {
    expect(group.length).toBeGreaterThanOrEqual(14);
    expect(group.length).toBeLessThanOrEqual(24);
  }
  for (let i = 0; i < 200; i++) {
    const deck = createQuestionDeck(id, 'en', 'letter');
    expect(deck).toHaveLength(10);
    expect(new Set(deck.map(q => questionSubject(q.id))).size).toBe(10);
    const counts = groups.map(group => deck.filter(q => group.some(g => g.id === q.id)).length);
    expect(Math.max(...counts) - Math.min(...counts)).toBeLessThanOrEqual(1);
  }
}
