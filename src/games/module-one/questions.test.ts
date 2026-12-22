import { describe, expect, it, vi } from 'vitest';
import { OPEN_STRING_MIDI, soundingMidi, vexKeyToMidi } from '../../music/guitar';
import { LETTERS } from '../../music/notes';
import type { FretboardQuestion, QuestionVisual } from '../fretboard/model';
import { BEAT_ITEMS, COMPLETE_ITEMS, FULL_ITEMS, HEAR_ITEMS } from './beat';
import { HEARD_MELODIES, MELODIES } from './melodies';
import { createQuestionDeck, createQuestionGroups, createQuestionPool, MODULE_ONE_IDS, type ModuleOneId } from './questions';

const pool = (id: ModuleOneId) => createQuestionPool(id, 'en', 'letter');
const byPrefix = (id: ModuleOneId, prefix: string) => pool(id).filter(q => q.id.startsWith(prefix));
const choice = (q: FretboardQuestion) => {
  if (q.answer.kind !== 'choice') throw new Error(`${q.id}: expected choices`);
  return q.answer;
};
const notesOf = (visual: QuestionVisual) => {
  if (visual.kind !== 'notes') throw new Error('expected notes on a staff');
  return visual.notes.map(n => n.vexKey);
};
/** Places on the staff from the bottom line (0) up, worked out from the letter and octave alone. */
const step = (key: string) => 'cdefgab'.indexOf(key[0]) + 7 * Number(key.slice(-1)) - 30;
const BEATS: Record<string, number> = { w: 4, h: 2, q: 1 };
const beats = (rhythm: string) => rhythm.split('|').map(m => m.trim().split(' ').map(v => BEATS[v]));
const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);

describe('module 1 question banks', () => {
  it.each(MODULE_ONE_IDS)('%s has valid answers and ten rounds in both languages and all notation modes', id => {
    vi.spyOn(Math, 'random').mockReturnValue(0.37);
    for (const lang of ['pt', 'en'] as const) {
      for (const notation of ['letter', 'solfege', 'both'] as const) {
        const questions = createQuestionPool(id, lang, notation);
        expect(new Set(questions.map(q => q.id)).size).toBe(questions.length);
        for (const question of questions) {
          expect(question.prompt.length).toBeGreaterThan(10);
          expect(question.explanation.length).toBeGreaterThan(10);
          expect(question.explanation + question.prompt).not.toMatch(/undefined|NaN|\[object/);
          if (question.answer.kind === 'choice') {
            const { choices, correct } = question.answer;
            // Only whole, half and quarter notes complete a measure in this module.
            expect(choices, question.id).toHaveLength(question.id.startsWith('complete-') ? 3 : 4);
            expect(new Set(choices.map(c => c.value)).size, question.id).toBe(choices.length);
            expect(new Set(choices.map(c => c.label)).size, question.id).toBe(choices.length);
            expect(choices.filter(c => c.value === correct), question.id).toHaveLength(1);
          } else {
            expect(question.answer.accepts.length).toBeGreaterThan(0);
          }
        }
        const deck = createQuestionDeck(id, lang, notation);
        expect(new Set(deck.map(q => q.id)).size).toBe(10);
      }
    }
  });

  it.each(MODULE_ONE_IDS)('%s spreads each deck across question types', id => {
    const groups = createQuestionGroups(id, 'en', 'letter');
    for (let i = 0; i < 20; i++) {
      const deck = createQuestionDeck(id, 'en', 'letter');
      const counts = groups.map(group => deck.filter(q => group.some(g => g.id === q.id)).length);
      expect(Math.max(...counts) - Math.min(...counts)).toBeLessThanOrEqual(1);
    }
  });

  it('keeps asking the questions earlier versions stored answers to', () => {
    const ids = (id: ModuleOneId) => pool(id).map(q => q.id);
    const staff = ['e/4', 'f/4', 'g/4', 'a/4', 'b/4', 'c/5', 'd/5', 'e/5', 'f/5'];
    expect(ids('pauta-i')).toEqual(expect.arrayContaining(staff));
    expect(ids('nome-notas')).toEqual(expect.arrayContaining(staff));
    expect(ids('clave-sol')).toEqual(expect.arrayContaining(['g/4', 'a/4', 'b/4']));
    expect(ids('notacao-alfabetica')).toEqual(expect.arrayContaining(LETTERS.flatMap(l => [`${l}-true`, `${l}-false`])));
    expect(ids('nome-figuras')).toEqual(expect.arrayContaining(['whole', 'half', 'quarter', 'eighth', 'sixteenth']));
    // The line or space was the answer in the first version, and still is.
    expect(choice(pool('pauta-i').find(q => q.id === 'b/4')!).correct).toBe('line-3');
  });
});

describe('what a question shows before it is answered', () => {
  it('lights nothing but the note it asks about, and never names it', () => {
    for (const id of MODULE_ONE_IDS) {
      for (const q of pool(id)) {
        const { visual } = q.answer;
        if (visual?.kind === 'notes') {
          expect(visual.notes.some(n => n.highlight), q.id).toBe(false);
          // The only names under a staff are the landmark a question starts from and numbers.
          for (const n of visual.notes.filter(x => x.label && !/^[1-4?]$/.test(x.label))) expect(q.prompt, q.id).toContain(`is ${n.label}.`);
        }
        const boards = [visual?.kind === 'board' ? visual.board : undefined, q.answer.kind === 'board' ? q.answer.board : undefined];
        for (const m of boards.flatMap(b => b?.markers ?? [])) expect(['?', '1', '2', '3', '4'], q.id).toContain(m.label);
        if (id === 'som-partitura') expect(boards.flatMap(b => b?.markers ?? []).every(m => m.tone === 'plain'), q.id).toBe(true);
      }
    }
  });

  it('labels each choice with what its value stands for', () => {
    const label = (id: ModuleOneId, question: string, value: string) => choice(pool(id).find(q => q.id === question)!).choices.find(c => c.value === value)!.label;
    const shape = byPrefix('som-partitura', 'shape-')[0].id;
    expect(['up', 'down', 'arch', 'valley'].map(v => label('som-partitura', shape, v))).toEqual(['Goes up', 'Goes down', 'Goes up, then down', 'Goes down, then up']);
    expect(['1', '-1', '2', '-2'].map(v => label('pauta-i', 'move-e/4-f/4', v))).toEqual(['Up by a step', 'Down by a step', 'Up by a skip', 'Down by a skip']);
    for (const q of byPrefix('nome-figuras', 'pick-')) for (const c of choice(q).choices) expect(c.figure, q.id).toBe(c.value);
    for (const q of [...byPrefix('som-partitura', 'highest-'), ...byPrefix('pauta-i', 'which-')]) for (const c of choice(q).choices) expect(c.label).toBe(`Note ${c.value}`);
  });
});

describe('choices that do not give the answer away', () => {
  it('puts a note name anywhere among its neighbors', () => {
    // How many places the answer is above the lowest choice, over many builds of the bank.
    const ranks = (id: ModuleOneId, prefix: RegExp) => {
      const seen = new Set<number>();
      for (let i = 0; i < 12; i++) {
        for (const q of pool(id).filter(x => prefix.test(x.id))) {
          const a = choice(q);
          const at = a.choices.map(c => LETTERS.indexOf(c.value as typeof LETTERS[number]));
          const lowest = at.find(n => [1, 2, 3].every(k => at.includes((n + k) % 7)))!;
          seen.add((LETTERS.indexOf(a.correct as typeof LETTERS[number]) - lowest + 7) % 7);
        }
      }
      return [...seen].sort();
    };
    expect(ranks('clave-sol', /^([a-g]\/|from-)/)).toEqual([0, 1, 2, 3]);
    expect(ranks('nome-notas', /^[a-g]\//)).toEqual([0, 1, 2, 3]);
    expect(ranks('primeiras-melodias', /^name-/)).toEqual([0, 1, 2, 3]);
    expect(ranks('primeiras-melodias', /^sounds-/)).toEqual([0, 1, 2, 3]);
  });

  it('moves the right line or space, the right number and the right place around', () => {
    const buttons = new Set<number>();
    for (let i = 0; i < 12; i++) for (const q of pool('pauta-i').slice(0, 9)) buttons.add(choice(q).choices.findIndex(c => c.value === choice(q).correct));
    expect(buttons.size).toBe(4);
    for (const kind of [/^(highest|lowest)-/, /^(higher|lower)-/]) {
      const numbers = pool('som-partitura').filter(q => kind.test(q.id)).map(q => choice(q).correct);
      for (const n of ['1', '2', '3', '4']) expect(numbers.filter(x => x === n).length, `${kind} ${n}`).toBeGreaterThan(0);
    }
  });

  it('has a right answer for every number of values that fit in another', () => {
    const counts = byPrefix('nome-figuras', 'fit-').map(q => choice(q).correct);
    expect(new Set(counts)).toEqual(new Set(['2', '4', '8', '16']));
  });
});

describe('from sound to paper', () => {
  const contour = (heights: number[]) => {
    const signs = heights.slice(1).map((h, i) => Math.sign(h - heights[i])).filter((s, i, all) => s !== all[i - 1]);
    return { '1': 'up', '-1': 'down', '1,-1': 'arch', '-1,1': 'valley' }[signs.join(',')];
  };

  it('names the shape each melody draws', () => {
    for (const q of byPrefix('som-partitura', 'shape-')) {
      const a = choice(q);
      expect(contour(notesOf(a.visual).map(step)), q.id).toBe(a.correct);
    }
  });

  it('offers one drawing of each shape for a melody heard, and plays the right one', () => {
    for (const q of byPrefix('som-partitura', 'hear-')) {
      const a = choice(q);
      const drawn = a.choices.map(c => c.notation!.measures[0].map(n => (n.rest ? 0 : vexKeyToMidi(n.pitch!))));
      expect(drawn.map(contour).sort()).toEqual(['arch', 'down', 'up', 'valley']);
      const played = a.visual.kind === 'listen' && a.visual.rhythm.notes.map(n => n.midi + 12);
      expect(played).toEqual(drawn[a.choices.findIndex(c => c.value === a.correct)]);
    }
  });

  it('finds the highest and lowest of four notes and of four places', () => {
    for (const q of pool('som-partitura').filter(x => /^(highest|lowest|higher|lower)-/.test(x.id))) {
      const a = choice(q);
      const heights = a.visual.kind === 'board' ? a.visual.board.markers!.map(soundingMidi) : notesOf(a.visual).map(vexKeyToMidi);
      const most = q.id.startsWith('high') ? Math.max(...heights) : Math.min(...heights);
      expect(heights.indexOf(most), q.id).toBe(Number(a.correct) - 1);
      expect(heights.filter(h => h === most)).toHaveLength(1);
    }
  });
});

describe('note names in order', () => {
  it('goes up and down the cycle', () => {
    const order = 'CDEFGABCDEFGAB';
    for (const letter of LETTERS) {
      const at = order.indexOf(letter);
      const correct = (id: string) => choice(pool('notacao-alfabetica').find(q => q.id === id)!).correct;
      expect(correct(`above-${letter}`)).toBe(order[at + 1]);
      expect(correct(`below-${letter}`)).toBe(order[at + 6]);
      expect(correct(`skip-up-${letter}`)).toBe(order[at + 2]);
      expect(correct(`skip-down-${letter}`)).toBe(order[at + 5]);
    }
    const missing = pool('notacao-alfabetica').find(q => q.id === 'missing-down-B')!;
    expect(choice(missing).visual).toMatchObject({ text: 'D → C → ? → A' });
    // None of the choices is a note the row shows.
    expect(choice(missing).choices.map(c => c.value).sort()).toEqual(['B', 'E', 'F', 'G']);
  });
});

describe('strings and tuning', () => {
  it('names strings and open notes from standard tuning', () => {
    const questions = pool('cordas-afinacao');
    expect(questions.find(q => q.id === 'open-5')!.answer).toMatchObject({ correct: 'E' });
    expect(questions.find(q => q.id === 'open-2')!.answer).toMatchObject({ correct: 'G' });
    const tunedToB = questions.find(q => q.id === 'tuned-1')!;
    expect(tunedToB.prompt).toBe('Which open string is tuned to B?');
    expect(tunedToB.answer).toMatchObject({ correct: '1' });
    expect(questions.find(q => q.id === 'tab-5:3')!.answer).toMatchObject({ kind: 'board', visual: { kind: 'tab' }, accepts: [{ string: 5, fret: 3 }] });
    // The staff has not been taught yet: nothing here is written as notation.
    expect(questions.every(q => !q.notation && !!q.reveal)).toBe(true);
    expect(createQuestionPool('cordas-afinacao', 'pt', 'solfege').find(q => q.id === 'tuned-1')!.prompt)
      .toBe('Qual corda solta é afinada em Si?');
  });
});

describe('the staff and the treble clef', () => {
  it('measures steps and skips, and finds a note by its line or space', () => {
    for (const q of byPrefix('pauta-i', 'move-')) {
      const [from, to] = notesOf(choice(q).visual);
      expect(String(step(to) - step(from)), q.id).toBe(choice(q).correct);
    }
    for (const q of byPrefix('pauta-i', 'which-')) {
      const a = choice(q);
      const notes = notesOf(a.visual);
      expect(`which-${notes[Number(a.correct) - 1]}`).toBe(q.id);
      const [, kind, n] = q.prompt.match(/(line|space) (\d)/)!;
      const place = step(notes[Number(a.correct) - 1]);
      expect(place).toBe(kind === 'line' ? 2 * (Number(n) - 1) : 2 * Number(n) - 1);
    }
  });

  it('names the landmarks, the notes around them and the open strings they are', () => {
    for (const q of pool('clave-sol')) {
      const a = choice(q);
      if (a.visual.kind === 'staff' && !q.id.startsWith('open-')) expect(a.correct).toBe(q.id[0].toUpperCase());
      if (q.id.startsWith('find-')) {
        const keys = notesOf(a.visual);
        expect(keys[Number(a.correct) - 1]).toBe(q.id.slice(5));
        // The letter asked for is on the staff once.
        expect(keys.filter(k => k[0] === q.id[5])).toHaveLength(1);
      }
      if (q.id.startsWith('from-')) expect(a.correct).toBe(notesOf(a.visual)[1][0].toUpperCase());
    }
    const open = (key: string) => Number(choice(pool('clave-sol').find(q => q.id === `open-${key}`)!).correct);
    for (const key of ['g/4', 'b/4', 'e/5']) expect(OPEN_STRING_MIDI[open(key)] + 12).toBe(vexKeyToMidi(key));
    for (const string of [0, 1, 2]) {
      const a = choice(pool('clave-sol').find(q => q.id === `which-open-${string}`)!);
      expect(vexKeyToMidi(notesOf(a.visual)[Number(a.correct) - 1])).toBe(OPEN_STRING_MIDI[string] + 12);
    }
  });

  it('accepts every drawn place that sounds the written note', () => {
    for (const id of ['nome-notas', 'primeiras-melodias'] as const) {
      for (const q of byPrefix(id, 'tap-')) {
        if (q.answer.kind !== 'board') throw new Error('expected the neck');
        const { visual, accepts } = q.answer;
        const key = visual?.kind === 'staff' ? visual.vexKey
          : MELODIES.find(m => q.id.includes(m.pitches.map(p => p.replace('/', '')).join('.')))!.pitches[Number(q.id.split('-').pop()) - 1];
        const everywhere = Array.from({ length: 36 }, (_, i) => ({ string: Math.floor(i / 6), fret: i % 6 }))
          .filter(p => soundingMidi(p) + 12 === vexKeyToMidi(key));
        expect(accepts.map(p => `${p.string}:${p.fret}`).sort(), q.id).toEqual(everywhere.map(p => `${p.string}:${p.fret}`).sort());
      }
    }
    for (const q of byPrefix('nome-notas', 'written-')) {
      const [string, fret] = q.id.slice(8).split(':').map(Number);
      const a = choice(q);
      const midi = notesOf(a.visual).map(vexKeyToMidi);
      expect(midi.indexOf(soundingMidi({ string, fret }) + 12), q.id).toBe(Number(a.correct) - 1);
    }
  });
});

describe('note values and measures', () => {
  it('counts how many of one value last as long as another', () => {
    const value: Record<string, number> = { whole: 4, half: 2, quarter: 1, eighth: 0.5, sixteenth: 0.25 };
    for (const q of byPrefix('nome-figuras', 'fit-')) {
      const [, short, long] = q.id.split('-');
      expect(Number(choice(q).correct)).toBe(value[long] / value[short]);
    }
    for (const q of byPrefix('nome-figuras', 'beats-')) expect(Number(choice(q).correct)).toBe(value[q.id.slice(6)]);
  });

  it('starts the ringed note after the values before it in its measure, each beat as often', () => {
    const answers = BEAT_ITEMS.map(({ rhythm, mark }, i) => {
      const measures = beats(rhythm);
      let index = mark - 1;
      let m = 0;
      while (index >= measures[m].length) index -= measures[m++].length;
      const beat = sum(measures[m].slice(0, index)) + 1;
      expect(choice(byPrefix('pulso-compasso', 'beat-')[i]).correct, rhythm).toBe(String(beat));
      return beat;
    });
    for (const beat of [1, 2, 3, 4]) expect(answers.filter(a => a === beat)).toHaveLength(3);
  });

  it('has measures of four beats, and only one full measure among the four to choose from', () => {
    for (const { rhythm, pitches } of [...BEAT_ITEMS, ...COMPLETE_ITEMS, ...MELODIES, ...HEARD_MELODIES.flat()]) {
      expect(beats(rhythm).map(sum).every(total => total === 4), rhythm).toBe(true);
      expect(pitches).toHaveLength(beats(rhythm).flat().length);
    }
    for (const rhythms of FULL_ITEMS) {
      expect(rhythms.map(r => sum(beats(r)[0]) === 4)).toEqual([true, false, false, false]);
    }
    COMPLETE_ITEMS.forEach(({ rhythm, mark }, i) => {
      const values = rhythm.replace('| ', '').split(' ');
      expect(choice(byPrefix('pulso-compasso', 'complete-')[i]).correct).toBe(values[mark - 1]);
    });
  });

  it('offers rhythms and melodies that sound different from each other', () => {
    const onsets = (rhythm: string) => beats(rhythm).flat().reduce<number[]>((all, b) => [...all, (all[all.length - 1] ?? 0) + b], [0]).slice(0, -1).join();
    for (const { rhythms } of HEAR_ITEMS) expect(new Set(rhythms.map(onsets)).size).toBe(4);
    for (const melodies of HEARD_MELODIES) {
      expect(new Set(melodies.map(m => `${onsets(m.rhythm)} ${m.pitches}`)).size).toBe(4);
    }
  });

  it('keeps the first melodies on strings 1 to 3 and asks what sounds on a beat, not on a count of notes', () => {
    for (const { pitches } of [...MELODIES, ...HEARD_MELODIES.flat()]) {
      for (const key of pitches) {
        expect(vexKeyToMidi(key)).toBeGreaterThanOrEqual(vexKeyToMidi('g/4'));
        expect(vexKeyToMidi(key)).toBeLessThanOrEqual(vexKeyToMidi('g/5'));
      }
    }
    byPrefix('primeiras-melodias', 'sounds-').forEach((q, i) => {
      const { rhythm, pitches, at: [measure, beat] } = MELODIES[i];
      const measures = beats(rhythm);
      let index = measures.slice(0, measure - 1).flat().length;
      for (let left = beat - 1; left >= measures.flat()[index]; index++) left -= measures.flat()[index];
      expect(choice(q).correct, q.id).toBe(pitches[index][0].toUpperCase());
    });
  });
});
