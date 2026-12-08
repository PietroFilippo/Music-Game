import { describe, expect, it, vi } from 'vitest';
import { OPEN_STRING_MIDI, parsePositionKey, soundingMidi, vexKeyToMidi, writtenVexKey, type FretPosition } from '../../music/guitar';
import { LETTERS, type LetterNote } from '../../music/notes';
import type { FretboardQuestion } from '../fretboard/model';
import { FIRST_POSITION_NOTES, PHRASES } from './first-position';
import { CLEF8_NOTES, HIGH_FIND, HIGH_NATURALS, OTTAVA_FRETS, OTTAVA_NOTES } from './high-notes';
import { LOW_FIND, LOW_NATURALS, OCTAVE_NOTES } from './low-notes';
import { staffStep } from '../../music/staff-place';
import { createQuestionDeck, createQuestionGroups, createQuestionPool, MODULE_FIVE_IDS, questionSubject } from './questions';

// Independent of the banks: where a written pitch is played, from the open strings alone.
const WRITTEN_OFFSET = 12;
const placesOf = (vexKey: string, maxFret = 12): FretPosition[] => OPEN_STRING_MIDI
  .map((open, string) => ({ string, fret: vexKeyToMidi(vexKey) - WRITTEN_OFFSET - open }))
  .filter(p => p.fret >= 0 && p.fret <= maxFret);
const sortPlaces = (ps: FretPosition[]) => [...ps].sort((a, b) => a.string - b.string || a.fret - b.fret);
const writtenPitch = (p: FretPosition) => soundingMidi(p) + WRITTEN_OFFSET;
const letterOf = (vexKey: string) => vexKey[0].toUpperCase() as LetterNote;
const octaveOf = (vexKey: string) => Number(vexKey.split('/')[1]);
const diatonic = (vexKey: string) => octaveOf(vexKey) * 7 + LETTERS.indexOf(letterOf(vexKey));
const keyOf = (id: string) => id.slice(id.indexOf('-') + 1);

const byId = (pool: FretboardQuestion[], prefix: string) => pool.filter(q => q.id.startsWith(prefix));
const choiceOf = (q: FretboardQuestion) => {
  if (q.answer.kind !== 'choice') throw new Error(`${q.id} is not a choice question`);
  return q.answer;
};
const boardOf = (q: FretboardQuestion) => {
  if (q.answer.kind !== 'board') throw new Error(`${q.id} is not a board question`);
  return q.answer;
};

// A position choice read from its label alone, as the learner reads it: "String 2, fret 13" or "Open string 6".
function placeFromLabel(label: string): FretPosition {
  const fretted = label.match(/^String (\d), fret (\d+)$/);
  if (fretted) return { string: Number(fretted[1]) - 1, fret: Number(fretted[2]) };
  const open = label.match(/^Open string (\d)$/);
  if (open) return { string: Number(open[1]) - 1, fret: 0 };
  throw new Error(`unexpected label ${label}`);
}

/**
 * Checks a "where do you play it" question from its labels: each label names
 * its own value's position, exactly one plays `pitch`, and it is the answer.
 * Returns the answer's string and the rank of its pitch among the choices (0 = lowest).
 */
function checkPlaces(q: FretboardQuestion, pitch: number) {
  const answer = choiceOf(q);
  expect(answer.choices).toHaveLength(4);
  const read = answer.choices.map(c => ({ value: c.value, place: placeFromLabel(c.label) }));
  for (const { value, place } of read) expect(place).toEqual(parsePositionKey(value));
  const pitches = read.map(({ place }) => writtenPitch(place));
  expect(new Set(pitches).size).toBe(4);
  const right = read.filter(({ place }) => writtenPitch(place) === pitch);
  expect(right.map(c => c.value)).toEqual([answer.correct]);
  // Always one plausible choice above the answer.
  expect(Math.max(...pitches)).toBeGreaterThan(pitch);
  return { string: right[0].place.string, rank: [...pitches].sort((a, b) => a - b).indexOf(pitch) };
}

describe('module 5 question banks', () => {
  it.each(MODULE_FIVE_IDS)('%s has valid answers and the same IDs in every language and notation', id => {
    vi.spyOn(Math, 'random').mockReturnValue(0.37);
    const ids = createQuestionPool(id, 'en', 'letter').map(q => q.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const lang of ['pt', 'en'] as const) {
      for (const notation of ['letter', 'solfege', 'both'] as const) {
        const pool = createQuestionPool(id, lang, notation);
        expect(pool.map(q => q.id)).toEqual(ids);
        for (const question of pool) {
          expect(question.prompt.length).toBeGreaterThan(10);
          expect(question.explanation.length).toBeGreaterThan(40);
          expect(question.explanation[0]).toBe(question.explanation[0].toUpperCase());
          expect(question.explanation).not.toMatch(/undefined|NaN|\s{2}/);
          if (question.answer.kind === 'choice') {
            const { choices, correct } = question.answer;
            expect(choices.length).toBeGreaterThanOrEqual(4);
            expect(new Set(choices.map(c => c.value)).size).toBe(choices.length);
            expect(new Set(choices.map(c => c.label)).size).toBe(choices.length);
            expect(choices.filter(c => c.value === correct)).toHaveLength(1);
            if (lang === 'en' && /^(octave|ottava|clef8)-/.test(question.id)) {
              // Position labels name the value's own position.
              for (const c of choices) expect(placeFromLabel(c.label)).toEqual(parsePositionKey(c.value));
            }
          } else {
            expect(question.answer.accepts.length).toBeGreaterThan(0);
          }
        }
        const deck = createQuestionDeck(id, lang, notation);
        expect(deck).toHaveLength(10);
        expect(new Set(deck.map(q => q.id)).size).toBe(10);
      }
    }
  });

  it.each(MODULE_FIVE_IDS)('%s spreads each deck across question types', id => {
    const groups = createQuestionGroups(id, 'en', 'letter');
    for (let i = 0; i < 20; i++) {
      const deck = createQuestionDeck(id, 'en', 'letter');
      const counts = groups.map(group => deck.filter(q => group.some(g => g.id === q.id)).length);
      expect(Math.max(...counts) - Math.min(...counts)).toBeLessThanOrEqual(1);
    }
  });

  it('asks about each note or phrase at most once per First Position deck', () => {
    const id = 'primeira-posicao';
    const groups = createQuestionGroups(id, 'en', 'letter');
    for (let i = 0; i < 300; i++) {
      const deck = createQuestionDeck(id, 'en', 'letter');
      expect(deck).toHaveLength(10);
      const subjects = deck.map(q => questionSubject(q.id));
      expect(new Set(subjects).size, subjects.join(' ')).toBe(10);
      const counts = groups.map(group => deck.filter(q => group.some(g => g.id === q.id)).length);
      expect(Math.max(...counts) - Math.min(...counts)).toBeLessThanOrEqual(1);
    }
  });

  it('names the subject of each question: a note, the note an 8va plays, or a phrase', () => {
    expect(questionSubject('find-bb/3')).toBe('note:bb/3');
    expect(questionSubject('finger-bb/3')).toBe('note:bb/3');
    expect(questionSubject('ottava-c#/5')).toBe('note:c#/6');
    expect(questionSubject('name-c#/6')).toBe('note:c#/6');
    expect(questionSubject('phrase-e3.g#3.b3.e4-2')).toBe('phrase:e3.g#3.b3.e4');
    expect(questionSubject('phrase-e3.g#3.b3.e4-4')).toBe('phrase:e3.g#3.b3.e4');
  });

  it('keeps the question counts per topic and type', () => {
    const counts = Object.fromEntries(MODULE_FIVE_IDS.map(id => [id, createQuestionGroups(id, 'en', 'letter').map(g => g.length)]));
    expect(counts).toEqual({
      'notas-graves': [7, 11, 16],
      'primeira-posicao': [29, 28, 72],
      'notas-agudas': [6, 8, 5, 8],
    });
  });
});

// Naming a note: the answer's letter, and wrong letters a line or a space away (classic misreadings).
function checkNaming(pool: FretboardQuestion[], keys: string[]) {
  const named = byId(pool, 'name-');
  expect(named.map(q => keyOf(q.id))).toEqual(keys);
  for (const q of named) {
    const key = keyOf(q.id);
    const answer = choiceOf(q);
    expect(answer.visual).toEqual({ kind: 'staff', vexKey: key });
    expect(answer.correct).toBe(letterOf(key));
    expect(answer.choices).toHaveLength(4);
    for (const choice of answer.choices.filter(c => c.value !== answer.correct)) {
      const steps = (LETTERS.indexOf(choice.value as LetterNote) - LETTERS.indexOf(letterOf(key)) + 7) % 7;
      // One or two lines and spaces up or down.
      expect([1, 2, 5, 6]).toContain(steps);
    }
    expect(writtenVexKey(q.notation!)).toBe(key);
  }
}

// Finding a note anywhere on frets 0–12: every place with the written pitch, and nothing else.
function checkFinding(pool: FretboardQuestion[], keys: string[]) {
  const found = byId(pool, 'find-');
  expect(found.map(q => keyOf(q.id))).toEqual(keys);
  for (const q of found) {
    const key = keyOf(q.id);
    const answer = boardOf(q);
    expect(answer.visual).toEqual({ kind: 'staff', vexKey: key });
    expect(sortPlaces(answer.accepts)).toEqual(sortPlaces(placesOf(key)));
    for (const p of answer.accepts) expect(writtenPitch(p)).toBe(vexKeyToMidi(key));
    expect(writtenPitch(q.notation!)).toBe(vexKeyToMidi(key));
    expect(!!q.notation!.flat).toBe(/^[a-g]b\//.test(key));
  }
}

describe('low notes (notas-graves)', () => {
  const pool = createQuestionPool('notas-graves', 'en', 'letter');

  it('names E3–D4 with misreadings of one ledger line or space as the wrong choices', () => {
    checkNaming(pool, LOW_NATURALS);
    expect(LOW_NATURALS.map(vexKeyToMidi)).toEqual([52, 53, 55, 57, 59, 60, 62]);
    // A3, on the 2nd ledger line, against C (the 1st line) and F (the 3rd).
    expect(choiceOf(pool.find(q => q.id === 'name-a/3')!).choices.map(c => c.value).sort()).toEqual(['A', 'B', 'C', 'F']);
  });

  it('finds every place of the low notes on frets 0–12 and names the first-position one', () => {
    checkFinding(pool, LOW_FIND);
    expect(boardOf(pool.find(q => q.id === 'find-e/3')!).accepts).toEqual([{ string: 5, fret: 0 }]);
    const bFlat = pool.find(q => q.id === 'find-bb/3')!;
    expect(bFlat.notation).toEqual({ string: 4, fret: 1, flat: true });
    expect(bFlat.explanation).toMatch(/^B♭3 sits in the space between the 1st and 2nd ledger lines below the staff, with a flat\./);
    expect(bFlat.explanation).toContain('In first position (frets 0–4): string 5, fret 1.');
    // A note with one place says it once.
    expect(pool.find(q => q.id === 'find-e/3')!.explanation).toContain('On frets 0–12 its only place is open string 6, in first position (frets 0–4).');
  });

  it('places each octave of a letter in first position, against its other octaves', () => {
    const octaves = byId(pool, 'octave-');
    expect(octaves.map(q => keyOf(q.id))).toEqual(OCTAVE_NOTES);
    for (const q of octaves) {
      const key = keyOf(q.id);
      const answer = choiceOf(q);
      expect(answer.choices).toHaveLength(4);
      const places = answer.choices.map(c => parsePositionKey(c.value));
      for (const p of places) expect(p.fret).toBeLessThanOrEqual(4);
      const right = places.filter(p => writtenPitch(p) === vexKeyToMidi(key));
      expect(right).toHaveLength(1);
      expect(answer.correct).toBe(`${right[0].string}:${right[0].fret}`);
      // The same letter in another octave is among the wrong choices.
      const otherOctave = places.filter(p => writtenPitch(p) !== vexKeyToMidi(key) && writtenVexKey(p)[0] === key[0]);
      expect(otherOctave.length).toBeGreaterThan(0);
    }
    // B4 has two first-position places; only the open 2nd string is offered.
    const b4 = choiceOf(pool.find(q => q.id === 'octave-b/4')!);
    expect(b4.correct).toBe('1:0');
    expect(b4.choices.map(c => c.value)).not.toContain('2:4');
    expect(pool.find(q => q.id === 'octave-b/4')!.explanation).toContain('The same note is also at string 3, fret 4, still in first position.');
    // G5 sits above the staff, which the high-notes topic teaches.
    expect(OCTAVE_NOTES).not.toContain('g/5');
    expect(OCTAVE_NOTES.every(key => staffStep(key) <= 8)).toBe(true);
    expect(choiceOf(pool.find(q => q.id === 'octave-e/3')!).choices.map(c => c.value).sort()).toEqual(['0:0', '3:2', '5:0', '5:3']);
  });
});

describe('first position (primeira-posicao)', () => {
  const pool = createQuestionPool('primeira-posicao', 'en', 'letter');

  it('covers every note from E3 to G♯5, spelled as common keys spell them', () => {
    expect(FIRST_POSITION_NOTES).toHaveLength(29);
    expect(FIRST_POSITION_NOTES.map(vexKeyToMidi)).toEqual(Array.from({ length: 29 }, (_, i) => 52 + i));
    expect(FIRST_POSITION_NOTES.slice(0, 13)).toEqual([
      'e/3', 'f/3', 'f#/3', 'g/3', 'g#/3', 'a/3', 'bb/3', 'b/3', 'c/4', 'c#/4', 'd/4', 'eb/4', 'e/4',
    ]);
  });

  it('accepts exactly the frets 0–4 places of the written pitch', () => {
    const found = byId(pool, 'find-');
    expect(found.map(q => keyOf(q.id))).toEqual(FIRST_POSITION_NOTES);
    for (const q of found) {
      const key = keyOf(q.id);
      const answer = boardOf(q);
      expect(sortPlaces(answer.accepts)).toEqual(sortPlaces(placesOf(key, 4)));
      expect(answer.board.zone).toEqual([0, 4]);
      // The same pitch higher on the neck is not first position.
      for (const p of placesOf(key).filter(p => p.fret > 4)) {
        expect(answer.accepts).not.toContainEqual(p);
        expect(q.explanation).toContain(`string ${p.string + 1}, fret ${p.fret}`);
      }
    }
    expect(sortPlaces(boardOf(pool.find(q => q.id === 'find-b/4')!).accepts)).toEqual([{ string: 1, fret: 0 }, { string: 2, fret: 4 }]);
    expect(boardOf(pool.find(q => q.id === 'find-bb/3')!).accepts).toEqual([{ string: 4, fret: 1 }]);
  });

  it('asks which finger plays each note, one finger per fret, leaving out B4', () => {
    const fingers = byId(pool, 'finger-');
    expect(fingers.map(q => keyOf(q.id))).toEqual(FIRST_POSITION_NOTES.filter(k => k !== 'b/4'));
    for (const q of fingers) {
      const [p] = placesOf(keyOf(q.id), 4);
      const answer = choiceOf(q);
      expect(answer.choices.map(c => c.value)).toEqual(['0', '1', '2', '3', '4']);
      expect(answer.correct).toBe(String(p.fret));
    }
  });

  it('builds phrases of four quarter notes in first position and asks for the ringed note', () => {
    expect(PHRASES.length).toBeGreaterThanOrEqual(12);
    expect(PHRASES.length).toBeLessThanOrEqual(20);
    const phrases = byId(pool, 'phrase-');
    expect(phrases).toHaveLength(PHRASES.length * 4);
    const strings = new Set<number>();
    for (const q of phrases) {
      const answer = boardOf(q);
      const visual = answer.visual;
      if (visual?.kind !== 'measure') throw new Error('expected a measure');
      expect(visual.tab).toBe(false);
      expect(visual.notes).toHaveLength(4);
      const keys = PHRASES.find(phrase => q.id.startsWith(`phrase-${phrase.map(k => k.replace('/', '')).join('.')}-`))!;
      expect(keys).toBeDefined();
      visual.notes.forEach((note, i) => {
        expect(note.duration).toBe('q');
        expect(note.position.fret).toBeLessThanOrEqual(4);
        // The staff is drawn from the position, so it must spell the phrase's note.
        expect(writtenVexKey(note.position)).toBe(keys[i]);
        strings.add(note.position.string);
      });
      const target = keys[visual.highlight!];
      expect(Number(q.id.split('-').pop())).toBe(visual.highlight! + 1);
      expect(sortPlaces(answer.accepts)).toEqual(sortPlaces(placesOf(target, 4)));
      expect(q.sound).toEqual({ notes: visual.notes.map(n => soundingMidi(n.position)), spacing: 0.6 });
      // Steps and small leaps.
      for (let i = 1; i < 4; i++) expect(Math.abs(diatonic(keys[i]) - diatonic(keys[i - 1]))).toBeLessThanOrEqual(3);
    }
    expect([...strings].sort()).toEqual([0, 1, 2, 3, 4, 5]);
    const ringedB = boardOf(pool.find(q => q.id === 'phrase-g4.a4.b4.c5-3')!);
    expect(sortPlaces(ringedB.accepts)).toEqual([{ string: 1, fret: 0 }, { string: 2, fret: 4 }]);
  });
});

describe('high notes (notas-agudas)', () => {
  const pool = createQuestionPool('notas-agudas', 'en', 'letter');

  it('names G5–E6 with misreadings of one ledger line or space as the wrong choices', () => {
    checkNaming(pool, HIGH_NATURALS);
    expect(HIGH_NATURALS.map(vexKeyToMidi)).toEqual([79, 81, 83, 84, 86, 88]);
    expect(pool.find(q => q.id === 'name-c/6')!.explanation).toContain('on the 2nd ledger line above the staff');
  });

  it('finds the high notes anywhere on frets 0–12', () => {
    checkFinding(pool, HIGH_FIND);
    expect(boardOf(pool.find(q => q.id === 'find-e/6')!).accepts).toEqual([{ string: 0, fret: 12 }]);
    expect(sortPlaces(boardOf(pool.find(q => q.id === 'find-a/5')!).accepts)).toEqual([{ string: 0, fret: 5 }, { string: 1, fret: 10 }]);
  });

  it('drills 8va on notes at the top of the staff, played an octave higher', () => {
    const ottava = byId(pool, 'ottava-');
    expect(ottava.map(q => keyOf(q.id))).toEqual(OTTAVA_NOTES);
    const answers = ottava.map(q => {
      const key = keyOf(q.id);
      const answer = choiceOf(q);
      expect(answer.visual).toEqual({ kind: 'staff', vexKey: key, ottava: true });
      // Written from the 3rd to the 4th space; played on the 2nd or 3rd ledger line above, which 8va spares.
      expect(staffStep(key)).toBeGreaterThanOrEqual(5);
      expect(staffStep(key)).toBeLessThanOrEqual(7);
      const choicePitches = answer.choices.map(c => writtenPitch(parsePositionKey(c.value)));
      // Playing it as written, or reading it a line off below, is among the wrong choices.
      expect(choicePitches.some(p => p <= vexKeyToMidi(key) + 12 - 3)).toBe(true);
      for (const c of answer.choices) {
        const p = parsePositionKey(c.value);
        expect(p.fret <= 12 || (p.string <= 1 && p.fret <= OTTAVA_FRETS), c.label).toBe(true);
      }
      expect(q.explanation).toContain('loco');
      // The neck drawn after answering shows every place of the played note, up to fret 17.
      const played = vexKeyToMidi(key) + 12;
      // Frets past 12 only on strings 1 and 2.
      const playedPlaces = OPEN_STRING_MIDI.map((open, string) => ({ string, fret: played - WRITTEN_OFFSET - open }))
        .filter(p => p.fret >= 0 && (p.fret <= 12 || (p.string <= 1 && p.fret <= OTTAVA_FRETS)));
      expect(q.reveal.frets).toBe(OTTAVA_FRETS);
      expect(sortPlaces(q.reveal.markers!.map(({ string, fret }) => ({ string, fret })))).toEqual(sortPlaces(playedPlaces));
      return checkPlaces(q, played);
    });
    // The answer is not always on the same string, nor always at the same rank among the four pitches.
    expect(new Set(answers.map(a => a.string)).size).toBeGreaterThan(1);
    expect(new Set(answers.map(a => a.rank)).size).toBeGreaterThan(1);
    expect(choiceOf(pool.find(q => q.id === 'ottava-c/5')!).correct).toBe('0:8');
    expect(choiceOf(pool.find(q => q.id === 'ottava-c#/5')!).correct).toBe('1:14');

    // Shortcuts a learner could take from the labels alone, without reading the
    // 8va: none may work for more than one of the five questions.
    const shortcuts = ottava.map(q => {
      const answer = choiceOf(q);
      const places = answer.choices.map(c => ({ value: c.value, ...placeFromLabel(c.label) }));
      const frets = places.map(p => p.fret);
      const only = (fret: number) => places.filter(p => p.fret === fret).length === 1;
      const perString = new Map<number, typeof places>();
      for (const p of places) perString.set(p.string, [...(perString.get(p.string) ?? []), p]);
      const most = Math.max(...[...perString.values()].map(ps => ps.length));
      const common = [...perString.values()].filter(ps => ps.length === most);
      const onCommon = common.length === 1 ? [...common[0]].sort((a, b) => a.fret - b.fret) : [];
      const picks = {
        highestFret: places.find(p => p.fret === Math.max(...frets) && only(p.fret)),
        lowestFret: places.find(p => p.fret === Math.min(...frets) && only(p.fret)),
        lowerOnCommonString: onCommon[0],
        higherOnCommonString: onCommon[onCommon.length - 1],
      };
      const fretRank = [...new Set(frets)].sort((a, b) => a - b).indexOf(parsePositionKey(answer.correct).fret);
      return { fretRank, right: Object.entries(picks).filter(([, p]) => p?.value === answer.correct).map(([name]) => name) };
    });
    for (const name of ['highestFret', 'lowestFret', 'lowerOnCommonString', 'higherOnCommonString']) {
      expect(shortcuts.filter(s => s.right.includes(name)).length, name).toBeLessThanOrEqual(1);
    }
    expect(new Set(shortcuts.map(s => s.fretRank)).size).toBeGreaterThan(1);
  });

  it('plays a note on the treble clef with an 8 exactly as written', () => {
    const clef8 = byId(pool, 'clef8-');
    expect(clef8.map(q => keyOf(q.id))).toEqual(CLEF8_NOTES);
    const answers = clef8.map(q => {
      const key = keyOf(q.id);
      const answer = choiceOf(q);
      expect(answer.visual).toEqual({ kind: 'staff', vexKey: key, clef: 'treble8' });
      const pitches = answer.choices.map(c => writtenPitch(parsePositionKey(c.value)));
      // An octave higher is always offered; an octave lower or a misreading fill the rest.
      expect(pitches).toContain(vexKeyToMidi(key) + 12);
      for (const c of answer.choices) expect(parsePositionKey(c.value).fret).toBeLessThanOrEqual(12);
      return checkPlaces(q, vexKeyToMidi(key));
    });
    expect(new Set(answers.map(a => a.string)).size).toBeGreaterThan(1);
    expect(new Set(answers.map(a => a.rank)).size).toBeGreaterThan(1);
    expect(choiceOf(pool.find(q => q.id === 'clef8-e/4')!).correct).toBe('3:2');
  });

  it('places G5 in first position and C6–E6 on string 1 only, within frets 0–12', () => {
    expect(pool.find(q => q.id === 'find-g/5')!.explanation).toContain('It is still in first position: string 1, fret 3 (finger 3).');
    expect(pool.find(q => q.id === 'find-a/5')!.explanation).toContain('within frets 0–12 this one is on strings 1 and 2.');
    for (const key of ['c/6', 'c#/6', 'd/6', 'e/6']) {
      expect(pool.find(q => q.id === `find-${key}`)!.explanation).toContain('within frets 0–12 this one is on string 1 only.');
    }
    expect(pool.find(q => q.id === 'find-c#/6')!.explanation).toMatch(/^C♯6 sits on the 2nd ledger line above the staff, with a sharp\./);
  });
});

describe('module 5 wording', () => {
  it('names the staff place of every note in both languages', () => {
    const pt = createQuestionPool('notas-graves', 'pt', 'solfege');
    expect(pt.find(q => q.id === 'name-a/3')!.explanation).toMatch(/^Lá3 fica na 2ª linha suplementar inferior\. Abaixo da pauta, desça a partir do Mi da 1ª linha: as linhas suplementares são Dó, Lá e Fá, e os espaços, Ré, Si, Sol e Mi\./);
    const en = createQuestionPool('notas-graves', 'en', 'letter');
    expect(en.find(q => q.id === 'name-e/3')!.explanation).toMatch(/^E3 sits in the space below the 3rd ledger line below the staff\./);
    expect(en.find(q => q.id === 'name-b/3')!.explanation).toMatch(/^B3 sits in the space between the 1st and 2nd ledger lines below the staff\./);
    expect(en.find(q => q.id === 'name-d/4')!.explanation).toMatch(/^D4 sits in the space just below the staff\./);
    const both = createQuestionPool('primeira-posicao', 'pt', 'both');
    expect(both.find(q => q.id === 'find-bb/3')!.explanation).toMatch(/^B♭3 \/ Si♭3, no espaço entre a 1ª e a 2ª linhas suplementares inferiores, com bemol: 5ª corda, casa 1 \(dedo 1\)\./);
    expect(both.find(q => q.id === 'find-b/4')!.explanation).toContain('2ª corda solta ou 3ª corda, casa 4 (dedo 4)');
    expect(both.find(q => q.id === 'find-d/4')!.explanation).toContain('A mesma nota também está na 5ª corda, casa 5 ou na 6ª corda, casa 10, mas fora da primeira posição');
    expect(createQuestionPool('notas-graves', 'pt', 'letter').find(q => q.id === 'find-c/4')!.prompt)
      .toBe('Toque em qualquer lugar do braço que dê a nota escrita (casas 0 a 12).');
    expect(createQuestionPool('notas-agudas', 'pt', 'letter').find(q => q.id === 'clef8-e/4')!.prompt)
      .toBe('Esta nota está na clave de sol oitavada (com um 8 embaixo). Onde você a toca?');
  });

  it('tells screen readers which note of a phrase is ringed and where it sits, without naming it', () => {
    const en = createQuestionPool('primeira-posicao', 'en', 'letter').find(q => q.id === 'phrase-e3.g#3.b3.e4-2')!;
    expect(en.answer).toMatchObject({ visual: { label: '4/4 measure on the staff alone, without tab, with four quarter notes: note 2 is ringed, in the space between the 2nd and 3rd ledger lines below the staff, with a sharp.' } });
    const pt = createQuestionPool('primeira-posicao', 'pt', 'solfege').find(q => q.id === 'phrase-c4.e4.g4.c5-3')!;
    expect(pt.answer).toMatchObject({ visual: { label: 'Compasso em 4/4 só na pauta, sem tablatura, com quatro semínimas: a nota 3 está circulada, na 2ª linha, contando de baixo.' } });
  });
});
