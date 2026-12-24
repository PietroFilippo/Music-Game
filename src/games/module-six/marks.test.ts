import { describe, expect, it } from 'vitest';
import { hearingSeconds, patternPlan, placeBars } from '../../practice/pattern';
import { staffStep } from '../../music/staff-place';
import { writtenKeys } from '../../practice/staff-room';
import type { QuizQuestion } from '../fretboard/model';
import { eventsOf } from './marked';
import { bestGuess, choiceOf, expectPlayable, labelOf, patternOf, shown, success } from './marked.fixtures';
import { COVER_LINES, HEAR_MARKS, hearBars, MARK_LINES } from './marks';
import { createQuestionDeck, createQuestionGroups, createQuestionPool, questionSubject } from './questions';

const pool = createQuestionPool('articulacoes', 'en', 'letter');
const byType = (type: string) => pool.filter(q => q.id.startsWith(`${type}-`));

/** The mark an event shows, from how the drawing looks. */
const SEEN: [RegExp, string][] = [
  [/a > sign by the notehead/, 'accent'], [/a dot by the notehead/, 'short'], [/a short dash by the notehead/, 'tenuto'], [/string \d, an x/, 'dead'],
];
function marksSeen(texts: readonly string[]): string[][] {
  // A dashed line holds from the words over it to its end.
  let under = '';
  return texts.map(text => {
    const marks = SEEN.filter(([look]) => look.test(text)).map(([, mark]) => mark);
    const words = text.match(/“(P\.M\.|let ring)” written below(, where a dashed line begins)?/);
    if (words) under = words[1] === 'P.M.' ? 'palm' : 'rings';
    else expect(under !== '', text).toBe(/the dashed line/.test(text));
    if (under) marks.push(under);
    if ((words && !words[2]) || /the dashed line ends/.test(text)) under = '';
    return marks;
  });
}

describe('accents, staccato and muting: every line', () => {
  it('fills its bar, can be played, and keeps one mark for what is held and one for what is muted', () => {
    const lines = [...MARK_LINES, ...COVER_LINES, ...HEAR_MARKS.flatMap(item => item.marks.map(marks => ({ id: item.id, bars: hearBars(item, marks) })))];
    for (const line of lines) {
      const events = eventsOf(line);
      expect(line.bars, line.id).toHaveLength(1);
      expectPlayable(events, line.id);
      for (const e of events) {
        // Palm muting and "let ring" ask for opposite things, and so do a dot and a dash.
        expect([e.palm, e.rings].filter(Boolean).length, line.id).toBeLessThanOrEqual(1);
        expect([e.short, e.tenuto, e.rings].filter(Boolean).length, line.id).toBeLessThanOrEqual(1);
        // Left ringing, no string is played again before the next one takes over from it.
        if (e.rings) expect(e.notes[0].dead, line.id).toBeFalsy();
      }
    }
  });

  it('describes the drawings by how they look, never by what a mark is called', () => {
    for (const language of ['en', 'pt'] as const) {
      for (const q of createQuestionPool('articulacoes', language, 'letter').filter(q => !q.id.startsWith('hear-'))) {
        const text = shown(patternOf(choiceOf(q).visual), language).join('; ');
        expect(text, q.id).not.toMatch(/accent|acento|acentuada|staccato|tenuto|palm|dead|mut(e|ada)|abafad|morta/i);
        expect(q.id, q.id).not.toMatch(/accent|short|palm|dead|tenuto/);
      }
    }
  });
});

describe('what the ringed note’s mark asks for', () => {
  const questions = byType('mark');
  const GESTURES: Record<string, RegExp> = {
    accent: /harder/, short: /before its time/, tenuto: /to the end of its time/, palm: /side of the hand/, dead: /only touching/, rings: /sounding over/,
  };

  it('is the one mark that the drawing shows on it', () => {
    expect(questions).toHaveLength(21);
    for (const q of questions) {
      const drawing = patternOf(choiceOf(q).visual);
      const texts = shown(drawing);
      const ringed = texts.flatMap((text, i) => (/, ringed$/.test(text) ? [i] : []));
      expect(ringed, q.id).toEqual([Number(q.id.split('-')[2]) - 1]);
      const seen = marksSeen(texts)[ringed[0]];
      expect(seen, q.id).toEqual([choiceOf(q).correct]);
      expect(labelOf(q), q.id).toMatch(GESTURES[seen[0]]);
      // The line has other marks too, so finding any mark in it is not enough.
      expect(new Set(marksSeen(texts).flat()).size, q.id).toBeGreaterThanOrEqual(q.id === 'mark-chord-1' ? 2 : 3);
    }
    // Every mark is asked for, three to four times.
    const times = questions.reduce<Record<string, number>>((all, q) => ({ ...all, [choiceOf(q).correct]: (all[choiceOf(q).correct] ?? 0) + 1 }), {});
    expect(times).toEqual({ accent: 4, short: 4, tenuto: 4, palm: 3, dead: 3, rings: 3 });
  });

  it('offers no second right answer, and tells every wrong one what its own sign looks like', () => {
    for (const q of questions) {
      const { choices, correct } = choiceOf(q);
      const values = choices.map(c => c.value);
      expect(new Set(values).size, q.id).toBe(4);
      // A palm-muted or a dead note is short as well; a ringing one is held.
      if (correct === 'palm' || correct === 'dead') expect(values, q.id).not.toContain('short');
      if (correct === 'rings') expect(values, q.id).not.toContain('longer');
      for (const c of choices) expect(!!c.why, `${q.id} ${c.value}`).toBe(c.value !== correct);
    }
  });

  it('cannot be found from the choices, the place of the ring or the look of the line', () => {
    expect(success(questions, c => c.label.length), 'the longest').toBeLessThanOrEqual(0.4);
    expect(success(questions, c => -c.label.length), 'the shortest').toBeLessThanOrEqual(0.4);
    expect(bestGuess(questions, q => q.id.split('-')[2]), 'the place of the ring').toBeLessThanOrEqual(0.5);
    // Whichever answer is offered, it is the right one at most about half the time; and an answer that is never right
    // gives no other away.
    const values = new Set(questions.flatMap(q => choiceOf(q).choices.map(c => c.value)));
    for (const value of values) {
      const offered = questions.filter(q => choiceOf(q).choices.some(c => c.value === value));
      const correct = new Set(offered.map(q => choiceOf(q).correct));
      expect(offered.filter(q => choiceOf(q).correct === value).length / offered.length, value).toBeLessThanOrEqual(0.5);
      if (['quieter', 'longer', 'silence'].includes(value)) {
        expect(correct.size, value).toBeGreaterThanOrEqual(3);
        expect(Math.max(...[...correct].map(c => offered.filter(q => choiceOf(q).correct === c).length)) / offered.length, value).toBeLessThanOrEqual(0.6);
      }
    }
  });
});

describe('which notes are played one way', () => {
  const questions = byType('cover');
  const ASKED: [RegExp, string][] = [[/with the palm/, 'palm'], [/go on sounding/, 'rings'], [/louder/, 'accent'], [/cut short/, 'short']];
  const askedOf = (q: QuizQuestion) => ASKED.find(([words]) => words.test(q.prompt))![1];
  const notesIn = (value: string) => value.split('.').map(Number);

  it('is told by the signs in the drawing, and by how far a dashed line reaches', () => {
    expect(questions).toHaveLength(18);
    for (const q of questions) {
      const seen = marksSeen(shown(patternOf(choiceOf(q).visual)));
      const right = seen.flatMap((marks, i) => (marks.includes(askedOf(q)) ? [i + 1] : []));
      expect(choiceOf(q).correct, q.id).toBe(right.join('.'));
      // Other signs stand on other notes.
      expect(new Set(seen.flat()).size, q.id).toBeGreaterThanOrEqual(2);
      expect(new Set(choiceOf(q).choices.map(c => c.label)).size, q.id).toBe(4);
      // The feedback rings the same notes.
      expect(patternOf(q.feedbackVisual).highlight!.map(i => i + 1), q.id).toEqual(right);
    }
  });

  it('names the notes by the counts written over the tab', () => {
    const label = (id: string) => labelOf(questions.find(q => q.id === id)!);
    expect(label('cover-pedal')).toBe('From 1 to 3');
    expect(label('cover-verse')).toBe('From 2 to the “&” of 3');
    expect(label('cover-single')).toBe('Only on 1');
    expect(label('cover-clave')).toBe('1, the “&” of 2 and 4');
    const pt = createQuestionPool('articulacoes', 'pt', 'letter');
    expect(labelOf(pt.find(q => q.id === 'cover-verse')!)).toBe('Do 2 ao “e” do 3');
    expect(labelOf(pt.find(q => q.id === 'cover-clave')!)).toBe('1, “e” do 2 e 4');
    expect(pt.find(q => q.id === 'cover-clave')!.explanation).toMatch(/^1, “e” do 2 e 4\. /);
  });

  it('cannot be found from the choices alone', () => {
    const apart = (a: string, b: string) => {
      const [x, y] = [notesIn(a), notesIn(b)];
      return x.filter(n => !y.includes(n)).length + y.filter(n => !x.includes(n)).length;
    };
    const spread = (value: string, q: QuizQuestion) => choiceOf(q).choices.reduce((sum, c) => sum + apart(value, c.value), 0);
    const rules: [string, (value: string, q: QuizQuestion) => number][] = [
      ['most notes', v => notesIn(v).length], ['fewest notes', v => -notesIn(v).length],
      ['most like the others', (v, q) => -spread(v, q)], ['least like the others', spread],
      ['ends last', v => notesIn(v).at(-1)!], ['ends first', v => -notesIn(v).at(-1)!],
      ['starts first', v => -notesIn(v)[0]], ['starts last', v => notesIn(v)[0]],
    ];
    for (const [name, rule] of rules) expect(success(questions, (c, _, q) => rule(c.value, q)), name).toBeLessThanOrEqual(0.4);
    // Reading the words "P.M." as if they were for the note above them alone, or for the rest of the measure.
    const spans = questions.filter(q => ['palm', 'rings'].includes(askedOf(q)));
    const last = (q: QuizQuestion) => patternOf(choiceOf(q).visual).bars[0].events.length;
    expect(spans.filter(q => notesIn(choiceOf(q).correct).length === 1).length / spans.length).toBeLessThanOrEqual(0.4);
    expect(spans.filter(q => notesIn(choiceOf(q).correct).at(-1) === last(q)).length / spans.length).toBeLessThanOrEqual(0.4);
  });
});

describe('listen and pick the marks', () => {
  const questions = byType('hear');
  /** How each note comes out: its level, whether the string rings its whole value, stops early or only clicks, and what still sounds under it. */
  const sound = (item: typeof HEAR_MARKS[number], marks: string) => {
    const bars = hearBars(item, marks);
    const { voices } = patternPlan(bars, { legato: true });
    return placeBars(bars).map((event, i) => {
      const voice = voices.find(v => v.tick === event.start)!;
      return {
        gain: voice.gain,
        kind: voice.tone === 'dead' ? 'click' : voice.tone === 'mute' || voice.ticks < event.length ? 'stops' : 'whole',
        over: voices.filter(v => v.tick < event.start && v.tick + v.ticks > event.start).length,
        last: i === bars[0].events.length - 1,
      };
    });
  };

  it('plays the drawing that is right, after a measure of clicks', () => {
    expect(questions).toHaveLength(14);
    questions.forEach((q, i) => {
      const item = HEAR_MARKS[i];
      const { visual, choices, correct } = choiceOf(q);
      if (visual.kind !== 'listen-pattern') throw new Error('expected a pattern to hear');
      expect(choices.find(c => c.value === correct)!.pattern, q.id).toEqual(visual.pattern.bars);
      expect(correct, q.id).toBe(item.marks[0].replace(/ /g, ''));
      expect(q.sound!.pattern!.bars, q.id).toEqual(visual.pattern.bars);
      expect(visual.label, q.id).not.toMatch(/accent|staccato|mute|dead|ring/i);
      // The same notes in all four, but for the dead ones, which have no pitch.
      for (const c of choices) {
        placeBars(c.pattern!).forEach((e, k) => { if (!e.notes[0].dead) expect(`${e.notes[0].string + 1}/${e.notes[0].fret}`, q.id).toBe(item.notes.split(' ')[k]); });
        // The small staff has room for one ledger line above it, and none below, where "P.M." goes.
        for (const step of placeBars(c.pattern!).flatMap(e => writtenKeys(e, c.pattern!).map(staffStep))) expect(step >= 0 && step <= 10, q.id).toBe(true);
      }
      expect(new Set(choices.map(c => c.label)).size, q.id).toBe(4);
      // Time to hear it twice at every difficulty.
      expect(q.extraSeconds, q.id).toBe(Math.round(2 * hearingSeconds(visual.pattern)));
    });
  });

  it('offers no two drawings that sound nearly alike', () => {
    for (const item of HEAR_MARKS) {
      const sounds = item.marks.map(marks => sound(item, marks));
      sounds.forEach((a, i) => sounds.slice(i + 1).forEach((b, j) => {
        // An accent is more than twice as loud; a note that stops early is told from a whole one, but not staccato from
        // palm muting; and on the last note, with nothing after it, its length says little.
        const told = a.some((x, k) => Math.max(x.gain / b[k].gain, b[k].gain / x.gain) > 2 || x.over !== b[k].over
          || (x.kind !== b[k].kind && !(x.last && ![x.kind, b[k].kind].includes('click'))));
        expect(told, `${item.id}: ${item.marks[i]} / ${item.marks[i + 1 + j]}`).toBe(true);
      }));
      // A tenuto sounds like a plain note here, so none is drawn.
      for (const marks of item.marks) expect(marks, item.id).toMatch(/^[0>._x& ]+$/);
    }
  });

  it('cannot be found from the drawings alone', () => {
    const marks = (value: string) => [...value].filter(m => m !== '0');
    const apart = (a: string, b: string) => [...a].filter((m, i) => m !== b[i]).length;
    const spread = (value: string, q: QuizQuestion) => choiceOf(q).choices.reduce((sum, c) => sum + apart(value, c.value), 0);
    const rules: [string, (value: string, q: QuizQuestion) => number][] = [
      ['most marks', v => marks(v).length], ['fewest marks', v => -marks(v).length],
      ['most kinds', v => new Set(marks(v)).size], ['fewest kinds', v => -new Set(marks(v)).size],
      ['most like the others', (v, q) => -spread(v, q)], ['least like the others', spread],
      ['marks the first note', v => (v[0] !== '0' ? 1 : 0)], ['leaves the first note', v => (v[0] === '0' ? 1 : 0)],
      ...[...'>._x&'].map((m): [string, (v: string) => number] => [`has ${m}`, v => (v.includes(m) ? 1 : 0)]),
      ['has no accent', v => (v.includes('>') ? 0 : 1)],
    ];
    for (const [name, rule] of rules) expect(success(questions, (c, _, q) => rule(c.value, q)), name).toBeLessThanOrEqual(0.4);
  });

  it('names each drawing by its marks and their counts', () => {
    const label = (language: 'en' | 'pt', id: string) => labelOf(createQuestionPool('articulacoes', language, 'letter').find(q => q.id === id)!);
    expect(label('en', 'hear-tresillo')).toBe('Accent on 1, the “&” of 2 and 4');
    expect(label('pt', 'hear-tresillo')).toBe('Acento no 1, no “e” do 2 e no 4');
    expect(label('pt', 'hear-broken')).toBe('Acento no 3; staccato do 1 ao “e” do 2');
    expect(label('en', 'hear-clean')).toBe('No marks');
  });
});

describe('accents, staccato and muting: decks', () => {
  it('shows each line once and spreads the three question types', () => {
    const groups = createQuestionGroups('articulacoes', 'en', 'letter');
    expect(groups.map(g => g.length)).toEqual([21, 18, 14]);
    for (let i = 0; i < 200; i++) {
      const deck = createQuestionDeck('articulacoes', 'en', 'letter');
      expect(deck).toHaveLength(10);
      expect(new Set(deck.map(q => questionSubject(q.id))).size).toBe(10);
      const counts = groups.map(group => deck.filter(q => group.some(g => g.id === q.id)).length);
      expect(Math.max(...counts) - Math.min(...counts)).toBeLessThanOrEqual(1);
    }
  });

  it('keeps its questions the same in every language and notation, each fully worded', () => {
    const shape = (q: QuizQuestion) => [q.id, choiceOf(q).correct, choiceOf(q).choices.map(c => c.value).sort()];
    const all = pool.map(shape);
    expect(new Set(pool.map(q => q.id)).size).toBe(pool.length);
    for (const [language, notation] of [['pt', 'letter'], ['pt', 'solfege'], ['en', 'both']] as const) {
      const other = createQuestionPool('articulacoes', language, notation);
      expect(other.map(shape)).toEqual(all);
      for (const q of other) {
        expect(q.explanation.length, q.id).toBeGreaterThan(40);
        expect(`${q.prompt} ${q.explanation} ${choiceOf(q).choices.map(c => `${c.label} ${c.why ?? ''}`).join(' ')}`, q.id).not.toMatch(/undefined|NaN|\s{3}|—/);
      }
    }
  });
});
