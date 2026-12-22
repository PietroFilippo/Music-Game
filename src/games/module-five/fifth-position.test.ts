import { describe, expect, it, vi } from 'vitest';
import type { FretPosition } from '../../music/guitar';
import { drawnSigns } from '../../music/keys';
import { lineProblems, type NoteEvent, type RhythmLine } from '../../music/timing';
import type { FretboardQuestion } from '../fretboard/model';
import { FIFTH_PHRASES, FIFTH_POSITION_NOTES, fifthRoute, fifthSubject, holdOf, STRETCH_NOTES } from './fifth-position';
import { createQuestionDeck, createQuestionGroups, createQuestionPool } from './questions';

// Every answer is worked out again here from the open strings and the staff as
// it is drawn, without the topic's model or the app's fretboard helpers.

/** The open strings as written, 1st to 6th: E5, B4, G4, D4, A3, E3. */
const OPEN = [76, 71, 67, 62, 57, 52];
const SEMITONES: Record<string, number> = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 };
const SIGN: Record<string, number> = { '': 0, n: 0, '#': 1, b: -1 };
const pitchOf = (vexKey: string) => {
  const [, letter, sign, octave] = vexKey.match(/^([a-g])(#|b|n|)\/(\d)$/)!;
  return 12 * (Number(octave) + 1) + SEMITONES[letter] + SIGN[sign];
};
const placesOf = (pitch: number, from: number, to: number): FretPosition[] => OPEN
  .map((open, string) => ({ string, fret: pitch - open })).filter(p => p.fret >= from && p.fret <= to);
/** Fifth position by its rule: frets 5–8, or frets 4 and 9 when those do not have the note. */
const fifthPlaces = (pitch: number) => {
  const hand = placesOf(pitch, 5, 8);
  return hand.length ? hand : placesOf(pitch, 4, 9);
};
const inOrder = (ps: readonly FretPosition[]) => ps.map(({ string, fret }) => `${string}:${fret}`).sort();

/** What each signature changes, by hand: F♯ in G, F♯ and C♯ in D, B♭ in F. */
const SIGNED: Record<string, Record<string, string>> = { C: {}, G: { f: '#' }, D: { f: '#', c: '#' }, F: { b: 'b' } };
/** The pitches of a line read off its staff: each note's line or space, its own sign, an earlier one in the measure, or the signature. */
function readStaff(line: RhythmLine): number[] {
  const signs = drawnSigns(line);
  let at = 0;
  return line.measures.flatMap(measure => {
    const inForce: Record<string, string> = {};
    return measure.map(event => {
      const [name, octave] = (event as NoteEvent).pitch!.split('/');
      const place = `${name[0]}/${octave}`;
      const { sign } = signs[at++];
      if (sign) inForce[place] = sign;
      return pitchOf(`${name[0]}${inForce[place] ?? SIGNED[line.key!][name[0]] ?? ''}/${octave}`);
    });
  });
}

const ID = 'quinta-posicao';
const pool = createQuestionPool(ID, 'en', 'letter');
const byPrefix = (prefix: string, from = pool) => from.filter(q => q.id.startsWith(`${prefix}-`));
const [finds, fingers, holds, phrases] = ['find', 'finger', 'hold', 'phrase'].map(p => byPrefix(p));
const choiceOf = (q: FretboardQuestion) => {
  if (q.answer.kind !== 'choice') throw new Error(`${q.id} is not a choice question`);
  return q.answer;
};
const boardOf = (q: FretboardQuestion) => {
  if (q.answer.kind !== 'board') throw new Error(`${q.id} is not a board question`);
  return q.answer;
};
const staffKey = (q: FretboardQuestion) => {
  const { visual } = q.answer;
  if (visual?.kind !== 'staff') throw new Error(`${q.id} has no single staff note`);
  return visual.vexKey;
};
const lineOf = (q: FretboardQuestion) => {
  const { visual } = q.answer;
  if (visual?.kind !== 'rhythm') throw new Error(`${q.id} has no line`);
  return visual;
};
const tally = (values: string[]) => values.reduce<Record<string, number>>((all, v) => ({ ...all, [v]: (all[v] ?? 0) + 1 }), {});
/** How often the answer can be guessed from one feature of the question alone: for each value of it, its commonest answer. */
function bestGuess(questions: FretboardQuestion[], feature: (q: FretboardQuestion) => string | number | boolean) {
  const groups = new Map<string, string[]>();
  for (const q of questions) groups.set(String(feature(q)), [...(groups.get(String(feature(q))) ?? []), choiceOf(q).correct]);
  return [...groups.values()].reduce((sum, answers) => sum + Math.max(...Object.values(tally(answers))), 0) / questions.length;
}

const A3 = pitchOf('a/3');
const C6 = pitchOf('c/6');
const G_SHARP_5 = pitchOf('g#/5');

describe('fifth position: the map', () => {
  it('has every note from A3 to C6 on frets 5–8 except four, each a stretch away on two strings', () => {
    expect(FIFTH_POSITION_NOTES.map(pitchOf)).toEqual(Array.from({ length: C6 - A3 + 1 }, (_, i) => A3 + i));
    // The 24 places of the hand hold 24 different notes, from A3 to C6.
    const hand = OPEN.flatMap(open => [5, 6, 7, 8].map(fret => open + fret));
    expect(new Set(hand).size).toBe(24);
    expect([Math.min(...hand), Math.max(...hand)]).toEqual([A3, C6]);
    const missing = FIFTH_POSITION_NOTES.filter(key => !hand.includes(pitchOf(key)));
    expect(missing).toEqual(['c#/4', 'f#/4', 'b/4', 'g#/5']);
    expect(STRETCH_NOTES).toEqual(missing);
    expect(missing.map(key => inOrder(placesOf(pitchOf(key), 4, 9)))).toEqual([['4:4', '5:9'], ['3:4', '4:9'], ['2:4', '3:9'], ['0:4', '1:9']]);
  });

  it('gives a stretch to the finger the notes beside it leave free', () => {
    const route = (...pitches: string[]) => fifthRoute(pitches).map(p => `${p.string + 1}/${p.fret}`);
    // The index finger is needed at fret 5 next to these, so the little finger stretches.
    expect(route('a/4', 'b/4', 'c/5')).toEqual(['4/7', '4/9', '3/5']);
    expect(route('g/4', 'f#/4', 'e/4')).toEqual(['4/5', '5/9', '5/7']);
    expect(route('a/5', 'g#/5', 'a/5')).toEqual(['1/5', '2/9', '1/5']);
    // The little finger is needed at fret 8, so the index finger stretches; with both free it does too.
    expect(route('g/5', 'b/4')).toEqual(['2/8', '3/4']);
    expect(route('a/4', 'b/4', 'a/4')).toEqual(['4/7', '3/4', '4/7']);
  });
});

describe('fifth position: every question', () => {
  it('has the same IDs in both languages and all notations, whatever the shuffle', () => {
    const ids = pool.map(q => q.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect([finds, fingers, holds, phrases].map(g => g.length)).toEqual([28, 32, 24, 68]);
    for (const random of [0, 0.37, 0.99]) {
      vi.spyOn(Math, 'random').mockReturnValue(random);
      for (const language of ['pt', 'en'] as const) {
        for (const notation of ['letter', 'solfege', 'both'] as const) {
          const other = createQuestionPool(ID, language, notation);
          expect(other.map(q => q.id)).toEqual(ids);
          // The answers do not depend on them either.
          other.forEach((q, i) => {
            const [a, b] = [q.answer, pool[i].answer];
            if (a.kind === 'choice') expect(a.correct).toBe((b as typeof a).correct);
            else expect(a.accepts).toEqual((b as typeof a).accepts);
          });
        }
      }
    }
    vi.restoreAllMocks();
  });

  it('writes complete sentences, with a neck, a sound and, for one note, its tab and staff', () => {
    for (const language of ['pt', 'en'] as const) {
      for (const notation of ['letter', 'solfege', 'both'] as const) {
        for (const q of createQuestionPool(ID, language, notation)) {
          for (const text of [q.prompt, q.explanation]) {
            expect(text, q.id).not.toMatch(/undefined|NaN|\s{2}|\s[.,:;]|\.\./);
            expect(text[0], q.id).toBe(text[0].toUpperCase());
            expect(text, q.id).toMatch(/[.?]$/);
          }
          expect(q.reveal!.markers!.length, q.id).toBeGreaterThan(0);
          const marked = inOrder(q.reveal!.markers!);
          expect(new Set(marked).size, q.id).toBe(marked.length);
          // One note's tab and staff, at a place marked on the neck; a question about a whole phrase has none.
          expect(!q.notation, q.id).toBe(q.id.startsWith('hold-'));
          if (q.notation) expect(marked, q.id).toContain(`${q.notation.string}:${q.notation.fret}`);
          // Portuguese prose keeps no English, and the other way round.
          if (language === 'pt') expect(`${q.prompt} ${q.explanation}`, q.id).not.toMatch(/\b(string|fret|finger|the)\b/i);
          else expect(`${q.prompt} ${q.explanation}`, q.id).not.toMatch(/\b(corda|casa|dedo)\b/i);
        }
      }
    }
  });

  it('tells screen readers where the notes sit, never their names', () => {
    for (const language of ['pt', 'en'] as const) {
      for (const q of [...byPrefix('hold', createQuestionPool(ID, language, 'solfege')), ...byPrefix('phrase', createQuestionPool(ID, language, 'letter'))]) {
        const { label, highlight } = lineOf(q);
        expect(label, q.id).not.toMatch(/(?<!\p{L})([A-G][#♯b♭]?\d|Dó|Ré|Mi|Fá|Sol|Lá|Si|Do|Re|Fa|La|Ti)(?!\p{L})/u);
        expect(/ringed|circulada/.test(label), q.id).toBe(highlight !== undefined);
      }
    }
  });

  it('asks about each note or phrase once a deck, with the four types even', () => {
    expect(['find-b/4', 'finger-3-b/4', 'finger-4-b/4'].map(fifthSubject)).toEqual(['note:b/4', 'note:b/4', 'note:b/4']);
    expect(['hold-d5.f#5.a5.d5', 'phrase-d5.f#5.a5.d5-2', 'phrase-d5.f#5.a5.d5-4'].map(fifthSubject)).toEqual(Array(3).fill('phrase:d5.f#5.a5.d5'));
    const groups = createQuestionGroups(ID, 'en', 'letter');
    for (let i = 0; i < 200; i++) {
      const deck = createQuestionDeck(ID, 'en', 'letter');
      expect(deck).toHaveLength(10);
      expect(new Set(deck.map(q => fifthSubject(q.id))).size).toBe(10);
      const counts = groups.map(group => deck.filter(q => group.some(g => g.id === q.id)).length);
      expect(Math.max(...counts) - Math.min(...counts)).toBeLessThanOrEqual(1);
    }
  });
});

describe('fifth position: find and finger', () => {
  it('accepts a note on frets 5–8, or both of its stretches when it is not there', () => {
    expect(finds.map(staffKey)).toEqual(FIFTH_POSITION_NOTES);
    for (const q of finds) {
      const pitch = pitchOf(staffKey(q));
      const { accepts, board } = boardOf(q);
      expect(q.id).toBe(`find-${staffKey(q)}`);
      expect(inOrder(accepts), q.id).toEqual(inOrder(fifthPlaces(pitch)));
      expect(accepts.length, q.id).toBe(STRETCH_NOTES.includes(staffKey(q)) ? 2 : 1);
      expect(board.zone).toEqual([5, 8]);
      // The answer is lit; the same pitch in first position is quieter, and named in the text.
      const lit = q.reveal!.markers!.filter(m => m.tone === 'accent');
      expect(inOrder(lit), q.id).toEqual(inOrder(accepts));
      const first = placesOf(pitch, 0, 4);
      expect(inOrder(q.reveal!.markers!), q.id).toEqual([...new Set([...inOrder(accepts), ...inOrder(first)])].sort());
      for (const p of [...accepts, ...first]) {
        expect(q.explanation, q.id).toContain(p.fret ? `string ${p.string + 1}, fret ${p.fret}` : `open string ${p.string + 1}`);
      }
      if (!first.length) expect(q.explanation, q.id).toContain('First position stops at G♯5');
    }
    // One wording states the rule for single notes and for phrases.
    expect(new Set(finds.map(q => q.prompt))).toEqual(new Set(['Tap this note in fifth position: frets 5–8, stretching to fret 4 or 9 only if it is not there.']));
    for (const q of phrases) expect(q.prompt).toMatch(/^Tap the ringed note, note \d of the phrase, in fifth position: frets 5–8, stretching to fret 4 or 9 only if it is not there\.$/);
  });

  // The finger of a fret in fifth position, by hand.
  const FINGER: Record<number, string> = { 4: 'back', 5: '1', 6: '2', 7: '3', 8: '4', 9: 'forward' };
  const stringOf = (q: FretboardQuestion) => Number(q.id.split('-')[1]);

  it('names the finger of the note on the string asked for', () => {
    // Every place of the hand once, and the four stretch notes on both their strings.
    const asked = fingers.map(q => `${stringOf(q) - 1}:${pitchOf(staffKey(q)) - OPEN[stringOf(q) - 1]}`).sort();
    const expected = FIFTH_POSITION_NOTES.flatMap(key => inOrder(fifthPlaces(pitchOf(key)))).sort();
    expect(asked).toEqual(expected);
    for (const q of fingers) {
      const fret = pitchOf(staffKey(q)) - OPEN[stringOf(q) - 1];
      const { choices, correct } = choiceOf(q);
      expect(correct, q.id).toBe(FINGER[fret]);
      expect(choices.map(c => c.value), q.id).toEqual(['1', '2', '3', '4', 'back', 'forward']);
      expect(q.prompt, q.id).toContain(`on string ${stringOf(q)}?`);
      expect(q.explanation, q.id).toContain(`is at fret ${fret} on string ${stringOf(q)}`);
      // The buttons name no fret, which would give away half the work.
      for (const c of choices) expect(c.label).not.toMatch(/\bfret \d/);
    }
  });

  it('is not answered by one finger, the string, a sharp or flat, or the place on the staff', () => {
    expect(tally(fingers.map(q => choiceOf(q).correct))).toEqual({ 1: 6, 2: 6, 3: 6, 4: 6, back: 4, forward: 4 });
    expect(bestGuess(fingers, stringOf)).toBeLessThanOrEqual(0.25);
    expect(bestGuess(fingers, q => /#|b\//.test(staffKey(q).slice(1)))).toBeLessThanOrEqual(0.4);
    // Whether the note is on a line or in a space, and below, inside or above the staff.
    const step = (q: FretboardQuestion) => Number(staffKey(q).split('/')[1]) * 7 + 'cdefgab'.indexOf(staffKey(q)[0]) - 30;
    expect(bestGuess(fingers, q => Math.abs(step(q)) % 2)).toBeLessThanOrEqual(0.4);
    expect(bestGuess(fingers, q => (step(q) < 0 ? 'below' : step(q) > 8 ? 'above' : 'inside'))).toBeLessThanOrEqual(0.4);
  });
});

describe('fifth position: phrases', () => {
  // Read once from the staff: [lowest, highest] decides which position holds a line.
  const range = (q: FretboardQuestion) => {
    const pitches = readStaff(lineOf(q).line);
    return [Math.min(...pitches), Math.max(...pitches)];
  };
  const reaches = (pitch: number, from: number, to: number) => placesOf(pitch, from, to).length > 0;

  it('writes 4/4 phrases of four to seven notes that end on the key’s main chord', () => {
    // The tonic chord of each signature's major or relative minor key; one phrase is an E major chord written out.
    const HOME: Record<string, string[]> = { C: ['c', 'e', 'g', 'a'], G: ['g', 'b', 'd', 'e'], D: ['d', 'f#', 'a', 'b'], F: ['f', 'a', 'c', 'd'] };
    for (const { key, pitches } of FIFTH_PHRASES) {
      expect(pitches.length).toBeGreaterThanOrEqual(4);
      expect(pitches.length).toBeLessThanOrEqual(7);
      expect(HOME[key], pitches.join(' ')).toContain(pitches[pitches.length - 1].split('/')[0]);
      // A note below fifth position that an open string plays could be played without leaving it.
      expect(pitches.filter(p => pitchOf(p) < OPEN[4] && OPEN.includes(pitchOf(p))), pitches.join(' ')).toEqual([]);
      // Steps and chord leaps, no wider than an octave. A phrase that fits a position moves mostly by a fourth or
      // less; one that fits neither crosses more than two octaves in a few notes, so it leaps more.
      const leaps = pitches.slice(1).map((p, i) => Math.abs(pitchOf(p) - pitchOf(pitches[i])));
      expect(Math.max(...leaps), pitches.join(' ')).toBeLessThanOrEqual(12);
      expect(Math.min(...leaps), pitches.join(' ')).toBeGreaterThan(0);
      if (holdOf(pitches) !== 'neither') expect(leaps.filter(l => l <= 5).length, pitches.join(' ')).toBeGreaterThan(leaps.length / 2);
    }
    for (const q of [...holds, ...phrases]) {
      const { line, tab } = lineOf(q);
      expect(lineProblems(line), q.id).toEqual([]);
      expect(tab, q.id).toBe(false);
      expect(line.meter).toBe('4/4');
      expect(line.measures.length).toBeLessThanOrEqual(2);
    }
    // Some with a signature, some without.
    expect(tally(FIFTH_PHRASES.map(p => p.key))).toEqual({ C: 8, G: 7, F: 4, D: 5 });
  });

  it('asks which position holds the whole phrase, worked out from the drawn staff', () => {
    for (const q of holds) {
      const pitches = readStaff(lineOf(q).line);
      const first = pitches.every(p => reaches(p, 0, 4));
      const fifth = pitches.every(p => reaches(p, 4, 9));
      const answer = first ? (fifth ? 'both' : 'first') : fifth ? 'fifth' : 'neither';
      const { choices, correct } = choiceOf(q);
      expect(correct, q.id).toBe(answer);
      expect(choices.map(c => c.value), q.id).toEqual(['first', 'fifth', 'both', 'neither']);
      // G♯3 and C♯6 are a stretch from fifth position, outside the range taught: no phrase leans on them.
      expect(pitches, q.id).not.toContain(pitchOf('g#/3'));
      expect(pitches, q.id).not.toContain(pitchOf('c#/6'));
      // What is played is what is written.
      expect(q.sound!.rhythm!.notes.map(n => n.midi + 12), q.id).toEqual(pitches);
      expect(q.timeScale, q.id).toBe(lineOf(q).line.measures.length > 1 ? 2 : 1.5);
    }
  });

  it('names the lowest and highest note, and the notes that do not fit', () => {
    const NAMES = ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'B♭', 'B'];
    const name = (pitch: number) => `${NAMES[pitch % 12]}${Math.floor(pitch / 12) - 1}`;
    for (const q of holds) {
      const pitches = [...new Set(readStaff(lineOf(q).line))].sort((a, b) => a - b);
      expect(q.explanation, q.id).toMatch(new RegExp(`^The lowest note is ${name(pitches[0])} \\(.*, and the highest is ${name(pitches[pitches.length - 1])} \\(`));
      const listed = (ps: number[]) => ps.map(name).join(' and ');
      const above = pitches.filter(p => p > G_SHARP_5);
      const below = pitches.filter(p => p < A3);
      expect(q.explanation.includes(`; ${listed(above)} ${above.length > 1 ? 'are' : 'is'} above them.`), q.id).toBe(above.length > 0);
      expect(q.explanation.includes(`; ${listed(below)} ${below.length > 1 ? 'are' : 'is'} below them.`), q.id).toBe(below.length > 0);
      expect(q.explanation.includes('First position, from E3 to G♯5, holds'), q.id).toBe(!above.length);
      expect(q.explanation.includes('Fifth position, from A3 to C6, holds'), q.id).toBe(!below.length);
    }
  });

  it('shows the phrase on the neck where it can be played', () => {
    for (const q of holds) {
      const pitches = new Set(readStaff(lineOf(q).line));
      const markers = q.reveal!.markers!;
      expect(new Set(markers.map(m => OPEN[m.string] + m.fret)), q.id).toEqual(pitches);
      const { correct } = choiceOf(q);
      expect(q.reveal!.zone, q.id).toEqual({ first: [0, 4], fifth: [5, 8], both: [5, 8], neither: undefined }[correct]);
      const frets = markers.map(m => m.fret);
      if (correct === 'first') expect(Math.max(...frets), q.id).toBeLessThanOrEqual(4);
      if (correct === 'fifth') expect(Math.min(...frets), q.id).toBeGreaterThanOrEqual(4);
      // Neither: the notes that rule a position out are the lit ones.
      if (correct === 'neither') {
        expect(new Set(markers.filter(m => m.tone === 'accent').map(m => OPEN[m.string] + m.fret)), q.id)
          .toEqual(new Set([...pitches].filter(p => p < A3 || p > G_SHARP_5)));
      }
      // The drawing comes back with the notes' names under it.
      expect(q.feedbackVisual, q.id).toMatchObject({ kind: 'rhythm', names: expect.any(Array) });
    }
  });

  it('spreads the four answers evenly over lengths, keys and places of the deciding note', () => {
    expect(tally(holds.map(q => choiceOf(q).correct))).toEqual({ first: 6, fifth: 6, both: 6, neither: 6 });
    expect(FIFTH_PHRASES.map(p => holdOf(p.pitches))).toEqual(holds.map(q => choiceOf(q).correct));
    // The first note outside the other position comes at several places, from the first note to the last ones.
    const deciding = (answer: string, outside: (p: number) => boolean) => new Set(holds.filter(q => choiceOf(q).correct === answer)
      .map(q => readStaff(lineOf(q).line).findIndex(outside)));
    for (const places of [deciding('first', p => p < A3), deciding('fifth', p => p > G_SHARP_5)]) {
      expect(places.has(0)).toBe(true);
      expect(places.size).toBeGreaterThanOrEqual(4);
    }
  });

  it('is not answered by one choice, the length, the key, the first or last note, or ledger lines on one side', () => {
    const pitchesOf = (q: FretboardQuestion) => readStaff(lineOf(q).line);
    const region = (p: number) => (p < A3 ? 'low' : p > G_SHARP_5 ? 'high' : 'middle');
    const rules: Record<string, (q: FretboardQuestion) => string | number | boolean> = {
      'one choice': () => '',
      'number of notes': q => pitchesOf(q).length,
      'number of measures': q => lineOf(q).line.measures.length,
      signature: q => lineOf(q).line.key!,
      'first note': q => region(pitchesOf(q)[0]),
      'last note': q => region(pitchesOf(q)[pitchesOf(q).length - 1]),
      'rising or falling': q => pitchesOf(q)[0] < pitchesOf(q)[pitchesOf(q).length - 1],
    };
    for (const [rule, feature] of Object.entries(rules)) expect(bestGuess(holds, feature), rule).toBeLessThanOrEqual(0.4);

    // "A ledger line above: fifth" and "ledger lines below: first": right for at most half of the phrases that have one.
    const C4 = pitchOf('c/4');
    const share = (has: (q: FretboardQuestion) => boolean, answer: string) => {
      const with_ = holds.filter(has);
      return with_.filter(q => choiceOf(q).correct === answer).length / with_.length;
    };
    expect(share(q => range(q)[1] > G_SHARP_5, 'fifth')).toBeLessThanOrEqual(0.5);
    expect(share(q => range(q)[0] <= C4, 'first')).toBeLessThanOrEqual(0.4);
    // The same rules over every phrase: right for a quarter of them.
    expect(holds.filter(q => range(q)[1] > G_SHARP_5 && choiceOf(q).correct === 'fifth').length / holds.length).toBeLessThanOrEqual(0.4);
    expect(holds.filter(q => range(q)[0] <= C4 && choiceOf(q).correct === 'first').length / holds.length).toBeLessThanOrEqual(0.4);
    // Seeing ledger lines on both sides, one or none, without reading which note is on them, is half the skill: it
    // tells every phrase with a note above first position. It still misplaces the phrases that go down to A3, B3 or C4.
    const byLedgers = (q: FretboardQuestion) => (range(q)[1] > G_SHARP_5 ? (range(q)[0] <= C4 ? 'neither' : 'fifth') : range(q)[0] <= C4 ? 'first' : 'both');
    expect(holds.filter(q => byLedgers(q) === choiceOf(q).correct).length / holds.length).toBeLessThanOrEqual(2 / 3);
    // Phrases of two octaves or more are not all "neither".
    expect(share(q => range(q)[1] - range(q)[0] >= 24, 'neither')).toBeLessThan(0.7);
  });

  it('asks for the ringed note of the phrases fifth position holds, and says where the phrase lies in both', () => {
    const fitting = holds.filter(q => ['fifth', 'both'].includes(choiceOf(q).correct));
    expect(phrases.map(q => q.id)).toEqual(fitting.flatMap(h => readStaff(lineOf(h).line).map((_, i) => `phrase-${h.id.slice('hold-'.length)}-${i + 1}`)));
    for (const q of phrases) {
      const { line, highlight } = lineOf(q);
      const pitches = readStaff(line);
      const { accepts, board } = boardOf(q);
      expect(highlight, q.id).toBe(Number(q.id.split('-').pop()) - 1);
      expect(q.prompt, q.id).toContain(`note ${highlight! + 1} of the phrase`);
      expect(inOrder(accepts), q.id).toEqual(inOrder(fifthPlaces(pitches[highlight!])));
      expect(board.zone).toEqual([5, 8]);
      // The line's own places play it in fifth position, and are on the neck afterward with the ringed note lit.
      const places = line.measures.flat().map(e => (e as NoteEvent).position!);
      expect(places.map(p => OPEN[p.string] + p.fret), q.id).toEqual(pitches);
      places.forEach((p, i) => expect(inOrder(fifthPlaces(pitches[i])), q.id).toContain(`${p.string}:${p.fret}`));
      const markers = q.reveal!.markers!;
      expect(inOrder(markers.filter(m => m.tone === 'accent')), q.id).toEqual(inOrder(accepts));
      expect(inOrder(markers), q.id).toEqual([...new Set([...inOrder(places), ...inOrder(accepts)])].sort());
      expect(q.explanation, q.id).toContain('The whole phrase in fifth position: string');
      expect(q.explanation.includes('In first position the same phrase is:'), q.id).toBe(pitches.every(p => p <= G_SHARP_5));
      expect(q.explanation.includes('It does not fit in first position:'), q.id).toBe(pitches.some(p => p > G_SHARP_5));
      expect(q.sound!.rhythm!.notes.map(n => n.midi + 12), q.id).toEqual(pitches);
    }
  });

  it('says where a sharp or flat comes from: written on the note, or given by the signature', () => {
    const explain = (id: string, from = pool) => from.find(q => q.id === id)!.explanation;
    expect(explain('phrase-a3.d4.a4.d5.c#5.a4.d5-5')).toMatch(/^C♯5, in the 3rd space, sharp by the key signature: string 3, fret 6 \(finger 2\)\./);
    expect(explain('phrase-c4.e4.g4.bb4.a4.f4-4')).toMatch(/^B♭4, on the 3rd line, flat by the key signature: string 4, fret 8 \(finger 4\)\./);
    expect(explain('phrase-b3.e4.g#4.b4.e5.g#5.e5-6')).toMatch(/^G♯5, in the space just above the staff, with a sharp, is not on frets 5–8/);
    const pt = createQuestionPool(ID, 'pt', 'solfege');
    expect(explain('phrase-c4.e4.g4.bb4.a4.f4-4', pt)).toMatch(/^Si♭4, na 3ª linha, com o bemol da armadura de clave: 4ª corda, casa 8 \(dedo 4\)\. A frase inteira na quinta posição: 6ª corda, casa 8 – 5ª corda, casa 7 – 4ª corda, casas 5, 8 e 7 – 5ª corda, casa 8\. Na primeira posição, a mesma frase fica assim: 5ª corda, casa 3 –/);
    expect(explain('hold-b3.a3.g3.f#3.g3', pt)).toContain('Fá♯3 e Sol3 ficam abaixo delas. Só na primeira posição a mão pode ficar parada.');
  });
});
