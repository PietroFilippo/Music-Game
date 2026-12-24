import { describe, expect, it } from 'vitest';
import { positionKey } from '../../music/guitar';
import type { QuizQuestion } from '../fretboard/model';
import { eventsOf } from './marked';
import { bestGuess, choiceOf, expectPlayable, labelOf, patternOf, shown, success } from './marked.fixtures';
import { createQuestionDeck, createQuestionGroups, createQuestionPool, questionSubject } from './questions';
import { BEND_LINES, PICKED_LINES, WAY_LINES } from './slurs';

const pool = createQuestionPool('ligados-bends', 'en', 'letter');
const byType = (type: string) => pool.filter(q => q.id.startsWith(`${type}-`));
const boardOf = (q: QuizQuestion) => {
  if (q.answer.kind !== 'board') throw new Error(`${q.id} is not a board question`);
  return q.answer;
};
const drawingOf = (q: QuizQuestion) => patternOf(q.answer.kind === 'board' ? q.answer.visual : choiceOf(q).visual);

// What joins a note to the one before it, from how the drawing looks.
const CURVE = /(?<!, )a curve (and a slanted line )?joins? it|a curve joins it|a curve and a slanted line join it/;
const LINE = /a slanted line/;
const PARENTHESES = /in parentheses/;
const fretIn = (text: string) => (/string \d open/.test(text) ? 0 : Number(text.match(/fret (\d+)/)![1]));

describe('slurs, slides and bends: every line', () => {
  it('fills its bars and can be played as written', () => {
    for (const line of [...PICKED_LINES, ...WAY_LINES, ...BEND_LINES]) expectPlayable(eventsOf(line), line.id);
    const ids = [...PICKED_LINES, ...WAY_LINES, ...BEND_LINES].map(line => line.id);
    expect(ids.filter(id => id.includes('-'))).toEqual([]);
  });

  it('describes the drawings by how they look, with no letter to give a hammer-on or a pull-off away', () => {
    for (const language of ['en', 'pt'] as const) {
      for (const q of createQuestionPool('ligados-bends', language, 'letter')) {
        const drawing = drawingOf(q);
        if (q.answer.kind === 'choice') expect(drawing.letters, q.id).toBe(false);
        const text = shown(drawing, language).join('; ');
        expect(text, q.id).not.toMatch(/hammer|pull|slide|bend|vibrat|release|solte|slur|ligad|\btie\b|letra|marked/i);
        // Tapping where a bend goes, the staff would show the note itself.
        if (q.id.startsWith('bend-')) expect(drawing.staff, q.id).toBe(false);
      }
    }
  });
});

describe('how many times the picking hand plays', () => {
  const questions = byType('picks');
  const numbers = (q: QuizQuestion) => shown(drawingOf(q)).filter(text => text !== 'rest');
  const joined = (text: string) => CURVE.test(text) || PARENTHESES.test(text);

  it('counts the numbers with no curve over them from the one before, and no parentheses', () => {
    expect(questions).toHaveLength(20);
    for (const q of questions) {
      const picked = numbers(q).filter(text => !joined(text)).length;
      expect(choiceOf(q).correct, q.id).toBe(String(picked));
      const offered = choiceOf(q).choices.map(c => Number(c.value));
      expect(offered.map(n => n - offered[0]), q.id).toEqual([0, 1, 2, 3]);
      expect(offered[0], q.id).toBeGreaterThanOrEqual(1);
      // Counting every number is always among the choices, unless it is too far from the answer to stand beside it.
      if (numbers(q).length - picked <= 3) expect(offered, q.id).toContain(numbers(q).length);
      expect(q.explanation, q.id).toContain(picked === numbers(q).length ? `All ${picked} numbers are picked.` : `${numbers(q).length} numbers − ${numbers(q).length - picked} not picked`);
      // The feedback draws the letters.
      expect(patternOf(q.feedbackVisual).letters, q.id).toBeUndefined();
    }
  });

  it('cannot be answered without reading the curves', () => {
    const count = (q: QuizQuestion, look: RegExp) => numbers(q).filter(text => look.test(text)).length;
    // Curves as they are drawn: one over all the notes of a slur, one for each tie; a release's too.
    const curves = (q: QuizQuestion) => {
      const texts = shown(drawingOf(q));
      const under = (text: string | undefined) => !!text && (/a curve/.test(text) && !PARENTHESES.test(text) || /an arrow coming down/.test(text));
      return texts.filter((text, i) => under(text) && !under(texts[i - 1])).length + texts.filter(text => /in parentheses, a curve/.test(text)).length;
    };
    const rules: [string, (q: QuizQuestion) => number, number][] = [
      ['every number', q => numbers(q).length, 0.4],
      ['all but one', q => numbers(q).length - 1, 0.4],
      ['all but two', q => numbers(q).length - 2, 0.4],
      ['every slide counted as not picked', q => numbers(q).length - numbers(q).filter(text => joined(text) || LINE.test(text)).length, 0.7],
      ['parentheses alone', q => numbers(q).length - count(q, PARENTHESES), 0.4],
      ['curves over different notes alone', q => numbers(q).filter(text => PARENTHESES.test(text) || !CURVE.test(text)).length, 0.5],
      // Close to reading it, and right wherever each curve covers two notes.
      ['one less for each curve', q => numbers(q).length - curves(q), 0.65],
    ];
    for (const [name, rule, most] of rules) {
      expect(questions.filter(q => String(rule(q)) === choiceOf(q).correct).length / questions.length, name).toBeLessThanOrEqual(most);
    }
    for (const slot of [0, 1, 2, 3]) expect(success(questions, (_, i) => (i === slot ? 1 : 0)), `choice ${slot + 1}`).toBeLessThanOrEqual(0.4);
    expect(bestGuess(questions, q => numbers(q).length)).toBeLessThanOrEqual(0.7);
  });
});

describe('how the ringed note is sounded', () => {
  const questions = byType('way');
  /** The way to play it, from the looks of the ringed notes alone. */
  const seenWay = (first: string, second: string, ringed: number) => {
    if (ringed === 1) return /an arrow up/.test(second) ? 'bend' : /a wavy line/.test(second) ? 'vibrato' : 'pick';
    if (/an arrow coming down/.test(second)) return 'r';
    if (LINE.test(second)) return CURVE.test(second) && !/no curve/.test(second) ? 's' : 'S';
    if (!CURVE.test(second)) return 'pick';
    const [a, b] = [fretIn(first), fretIn(second)];
    return a === b ? '=' : b > a ? 'h' : 'p';
  };

  it('follows from the sign between or on the ringed notes, and from the way the numbers go', () => {
    expect(questions).toHaveLength(23);
    for (const q of questions) {
      const texts = shown(drawingOf(q));
      const ringed = texts.flatMap((text, i) => (/, ringed$/.test(text) ? [i] : []));
      expect(String(ringed.at(-1)! + 1), q.id).toBe(q.id.split('-')[2]);
      if (ringed.length > 1) expect(ringed[1] - ringed[0], q.id).toBe(1);
      expect(choiceOf(q).correct, q.id).toBe(seenWay(texts[ringed[0]], texts[ringed.at(-1)!], ringed.length));
      expect(q.prompt, q.id).toBe(ringed.length > 1 ? 'How do you sound the second ringed note?' : 'What do you do with the ringed note?');
      // The fret named in a choice is the ringed note's.
      const frets = [...labelOf(q).matchAll(/fret (\d+)/g)].map(m => Number(m[1]));
      if (frets.length) expect(frets, q.id).toEqual([fretIn(texts[ringed.at(-1)!])]);
    }
    const times = questions.reduce<Record<string, number>>((all, q) => ({ ...all, [choiceOf(q).correct]: (all[choiceOf(q).correct] ?? 0) + 1 }), {});
    expect(times).toEqual({ h: 3, p: 4, vibrato: 2, '=': 3, s: 3, S: 3, bend: 3, r: 2 });
  });

  it('offers the other direction for every hammer-on and pull-off, and no second right answer', () => {
    for (const q of questions) {
      const { choices, correct } = choiceOf(q);
      const values = choices.map(c => c.value);
      expect(new Set(values).size, q.id).toBe(4);
      if (correct === 'h') expect(values, q.id).toContain('p');
      if (correct === 'p') expect(values, q.id).toContain('h');
      // A slide that is picked again is picked like any other note too.
      if (correct === 'S') expect(values, q.id).not.toContain('pick');
      if (correct === 's') expect(values, q.id).toContain('S');
      if (correct === 'S') expect(values, q.id).toContain('s');
      for (const c of choices) expect(!!c.why, `${q.id} ${c.value}`).toBe(c.value !== correct);
    }
  });

  it('cannot be found from the choices alone', () => {
    expect(success(questions, c => c.label.length), 'the longest').toBeLessThanOrEqual(0.4);
    expect(success(questions, c => -c.label.length), 'the shortest').toBeLessThanOrEqual(0.4);
    for (const value of new Set(questions.flatMap(q => choiceOf(q).choices.map(c => c.value)))) {
      const offered = questions.filter(q => choiceOf(q).choices.some(c => c.value === value));
      // The bend and the vibrato are told from each other only, by their signs.
      expect(offered.filter(q => choiceOf(q).correct === value).length / offered.length, value).toBeLessThanOrEqual(value === 'bend' ? 0.6 : 0.5);
    }
  });

  it('explains each with its name, once it is answered', () => {
    const explained = (id: string) => questions.find(q => q.id === id)!.explanation;
    expect(explained('way-lick-2')).toMatch(/from 5 to 7: it is a hammer-on/);
    expect(explained('way-lick-5')).toMatch(/from 8 to 5: it is a pull-off/);
    expect(explained('way-open-2')).toMatch(/the open string sounds/);
    expect(explained('way-jump-2')).toMatch(/Not every tab makes this distinction/);
  });
});

describe('which fret a ringed note must sound like', () => {
  const questions = byType('bend');
  const OPEN = [64, 59, 55, 50, 45, 40];
  /** The fret it sounds like, from the number, the arrow and what is written at its tip. */
  const reached = (text: string) => {
    const arrow = text.match(/an arrow up to “(.+?)”/);
    const steps = arrow ? { '½': 1, full: 2, 1: 2 }[arrow[1]] : 0;
    expect(steps, text).toBeDefined();
    return { string: Number(text.match(/string (\d)/)![1]) - 1, fret: fretIn(text) + steps! };
  };
  const ringedText = (q: QuizQuestion) => shown(drawingOf(q)).find(text => /, ringed$/.test(text))!;

  it('is one fret above for “½”, two for “full” or “1”, and its own fret once let go or with no arrow', () => {
    expect(questions).toHaveLength(17);
    for (const q of questions) {
      const target = reached(ringedText(q));
      const midi = OPEN[target.string] + target.fret;
      const everywhere = OPEN.flatMap((open, string) => (midi - open >= 0 && midi - open <= 12 ? [`${string}:${midi - open}`] : []));
      expect(boardOf(q).accepts.map(positionKey).sort(), q.id).toEqual(everywhere.sort());
      expect(everywhere, q.id).toContain(positionKey(target));
      // The neck in the feedback marks that fret, and the one that is pressed for a bend.
      const marked = q.reveal!.markers!;
      expect(positionKey(marked.find(m => m.tone === 'accent')!), q.id).toBe(positionKey(target));
      expect(marked.some(m => m.tone === 'quiet'), q.id).toBe(/an arrow up/.test(ringedText(q)));
      expect(q.explanation, q.id).toContain(`String ${target.string + 1}, fret ${target.fret}`);
      // It fits the twelve frets of the quiz's neck.
      expect(target.fret, q.id).toBeLessThanOrEqual(12);
    }
  });

  it('cannot be answered by always going up the same distance', () => {
    const steps = questions.map(q => reached(ringedText(q)).fret - fretIn(ringedText(q)));
    for (const n of [0, 1, 2]) expect(steps.filter(s => s === n).length / steps.length, `${n} frets`).toBeLessThanOrEqual(0.4);
    // "1" taken for one fret is wrong wherever it is written, and it is on about as many bends as "full".
    const whole = questions.map(ringedText).flatMap(text => text.match(/an arrow up to “(full|1)”/)?.[1] ?? []);
    expect(whole.filter(w => w === '1').length).toBeGreaterThanOrEqual(3);
    expect(whole.filter(w => w === 'full').length).toBeGreaterThanOrEqual(2);
  });

  it('says that tabs write a whole step in two ways, where this one writes “1”', () => {
    for (const q of questions) {
      expect(q.explanation.includes('other tabs write “full”'), q.id).toBe(/an arrow up to “1”/.test(ringedText(q)));
    }
  });
});

describe('slurs, slides and bends: decks', () => {
  it('shows each line once and spreads the three question types', () => {
    const groups = createQuestionGroups('ligados-bends', 'en', 'letter');
    expect(groups.map(g => g.length)).toEqual([20, 23, 17]);
    for (let i = 0; i < 200; i++) {
      const deck = createQuestionDeck('ligados-bends', 'en', 'letter');
      expect(deck).toHaveLength(10);
      expect(new Set(deck.map(q => questionSubject(q.id))).size).toBe(10);
      const counts = groups.map(group => deck.filter(q => group.some(g => g.id === q.id)).length);
      expect(Math.max(...counts) - Math.min(...counts)).toBeLessThanOrEqual(1);
    }
  });

  it('keeps its questions the same in every language and notation, each fully worded', () => {
    const shape = (q: QuizQuestion) => [q.id, q.answer.kind === 'choice' ? [q.answer.correct, q.answer.choices.map(c => c.value).sort()] : boardOf(q).accepts.map(positionKey)];
    const all = pool.map(shape);
    expect(new Set(pool.map(q => q.id)).size).toBe(pool.length);
    for (const [language, notation] of [['pt', 'letter'], ['pt', 'solfege'], ['en', 'both']] as const) {
      const other = createQuestionPool('ligados-bends', language, notation);
      expect(other.map(shape)).toEqual(all);
      for (const q of other) {
        expect(q.explanation.length, q.id).toBeGreaterThan(25);
        const choices = q.answer.kind === 'choice' ? q.answer.choices.map(c => `${c.label} ${c.why ?? ''}`).join(' ') : '';
        expect(`${q.prompt} ${q.explanation} ${choices}`, q.id).not.toMatch(/undefined|NaN|\s{3}|—/);
      }
    }
  });
});
