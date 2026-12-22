import { describe, expect, it } from 'vitest';
import { OPEN_STRING_MIDI, vexKeyToMidi, type FretPosition } from '../../music/guitar';
import { drawnSigns } from '../../music/keys';
import { isRest, lineProblems, writtenKey, type NoteEvent, type RhythmLine } from '../../music/timing';
import type { FretboardQuestion, QuestionVisual } from '../fretboard/model';
import { keyedLetters, sortPlaces } from './keys.fixtures';
import { accidentalSubject, NO_SIGN } from './measure-accidentals';
import { createQuestionDeck, createQuestionPool } from './questions';

// What each note is, read here from the signs as drawn with rules written
// again from scratch, so the bank's pitches and its drawings check each other.
const pool = createQuestionPool('acidentes-compasso', 'en', 'letter');
const byKind = (kind: string, from = pool) => from.filter(q => q.id.startsWith(`${kind}-`));
const choiceOf = (q: FretboardQuestion) => {
  if (q.answer.kind !== 'choice') throw new Error(`${q.id} is not a choice question`);
  return q.answer;
};
const rhythmVisual = (visual: QuestionVisual | undefined) => {
  if (visual?.kind !== 'rhythm') throw new Error('expected a rhythm visual');
  return visual;
};
const share = <T,>(items: readonly T[], fits: (item: T) => boolean) => items.filter(fits).length / items.length;
const firstPosition = (vexKey: string): FretPosition[] => OPEN_STRING_MIDI
  .map((open, string) => ({ string, fret: vexKeyToMidi(vexKey) - 12 - open })).filter(p => p.fret >= 0 && p.fret <= 4);

interface Drawn { place: string; sign: string; courtesy: boolean; tiedOn: boolean; measure: number }
/** A line as a reader sees it: where each note sits, the sign before it and the ties. */
function look(line: RhythmLine): Drawn[] {
  const signs = drawnSigns(line);
  const events = line.measures.flatMap((m, measure) => m.map(event => ({ event, measure })));
  return events.map(({ event, measure }, i) => {
    if (isRest(event)) throw new Error('no rests in this topic');
    const before = events[i - 1]?.event;
    const [name, octave] = writtenKey(event as NoteEvent).split('/');
    return { place: `${name[0]}/${octave}`, sign: signs[i].sign, courtesy: signs[i].courtesy, tiedOn: !!before && !isRest(before) && !!(before as NoteEvent).tie, measure };
  });
}
type Rules = { barline: boolean; octaves: boolean; ties: boolean; own: boolean; signature: boolean };
const RIGHT: Rules = { barline: true, octaves: false, ties: true, own: true, signature: true };
/** Reads the notes of a line; each rule can be turned off to read as a learner who misses it would. */
function read(key: string, notes: Drawn[], rules: Rules = RIGHT): string[] {
  const out: string[] = [];
  let held: Record<string, string> = {};
  notes.forEach((n, i) => {
    if (rules.barline && i > 0 && notes[i - 1].measure !== n.measure) held = {};
    const at = rules.octaves ? n.place[0] : n.place;
    let sign: string;
    if (n.tiedOn && rules.ties) sign = out[i - 1].slice(1, -2);
    else if (n.sign && rules.own) sign = held[at] = n.sign === 'n' ? '' : n.sign;
    else sign = held[at] ?? (rules.signature ? keyedLetters(key)[n.place[0].toUpperCase()] ?? '' : '');
    out.push(n.place.replace('/', `${sign}/`));
  });
  return out;
}
const partsOf = (q: FretboardQuestion) => {
  const [, key, , phrase, ring] = q.id.split('-');
  return { key, pitches: phrase.split('.').map(p => p.replace(/(\d)$/, '/$1')), ring: Number(ring) - 1 };
};
const nameOf = (vexKey: string) => vexKey[0].toUpperCase() + vexKey.slice(1, -2);
const shown = (name: string) => name.replace('#', '♯').replace(/b$/, '♭');

describe('accidentals in the measure: every line', () => {
  it('fills 4/4 in first position, draws the signs its pitches need, and rings the note asked about', () => {
    expect(pool).toHaveLength(68);
    for (const q of pool) {
      const { key, pitches, ring } = partsOf(q);
      const visual = rhythmVisual(q.answer.visual);
      const after = rhythmVisual(q.feedbackVisual);
      expect(visual.highlight, q.id).toBe(ring);
      expect(after.highlight, q.id).toBe(ring);
      expect(lineProblems(after.line), q.id).toEqual([]);
      expect(after.line.key).toBe(key);
      // Read from the drawing, the line gives back the pitches in its ID, attack by attack.
      const notes = look(after.line);
      const heard = read(key, notes);
      expect(heard.filter((_, i) => !notes[i].tiedOn), q.id).toEqual(pitches);
      expect(after.names, q.id).toEqual(heard.map(p => shown(nameOf(p))));
      for (const p of heard) expect(firstPosition(p).length, q.id).toBeGreaterThan(0);
      // Only the sign questions leave something out of the question's drawing: the ringed note's own sign.
      const asked = look(visual.line);
      expect(asked, q.id).toEqual(q.id.startsWith('sign-') ? notes.map((n, i) => (i === ring ? { ...n, sign: '' } : n)) : notes);
      expect(q.sound?.rhythm?.clicks).toEqual([]);
      expect(visual.names).toBeUndefined();
      expect(visual.countRoom).toBe(true);
    }
  });
});

describe('accidentals in the measure: which note it is', () => {
  const asked = [...byKind('pitch'), ...byKind('tap')].map(q => {
    const { key, ring } = partsOf(q);
    const notes = look(rhythmVisual(q.answer.visual).line);
    return { q, key, ring, notes, answer: read(key, notes)[ring] };
  });

  it('names and places the ringed note as the drawing gives it', () => {
    for (const { q, answer } of asked) {
      expect(q.explanation, q.id).toContain(shown(nameOf(answer)));
      if (q.answer.kind === 'board') {
        expect(sortPlaces(q.answer.accepts), q.id).toEqual(sortPlaces(firstPosition(answer)));
        continue;
      }
      const { choices, correct } = choiceOf(q);
      expect(correct, q.id).toBe(nameOf(answer));
      const letters = [...new Set(choices.map(c => c.value[0]))];
      expect(letters, q.id).toHaveLength(2);
      expect(choices, q.id).toHaveLength(4);
      expect(new Set(choices.map(c => vexKeyToMidi(`${c.value.toLowerCase()}/4`) % 12)).size, q.id).toBe(4);
      for (const c of choices) {
        expect(['E#', 'B#', 'Fb', 'Cb'], q.id).not.toContain(c.value);
        expect(!!c.why, `${q.id} ${c.value}`).toBe(c.value !== correct);
      }
    }
  });

  it('fails a reader who forgets signs, or keeps them too long, over four times in ten', () => {
    const wrongReaders: Record<string, Partial<Rules>> = {
      'reads only the signature': { own: false, ties: false },
      'ignores the signature': { signature: false },
      'keeps signs past the barline': { barline: false },
      'applies signs in every octave': { octaves: true },
      'does both': { barline: false, octaves: true },
    };
    const scores = Object.fromEntries(Object.entries(wrongReaders).map(([name, rules]) => [name,
      share(asked, a => read(a.key, a.notes, { ...RIGHT, ...rules })[a.ring] === a.answer)]));
    // A single missed rule leaves the questions about the other rules right; missing them all does not pass.
    expect(scores['reads only the signature']).toBeLessThanOrEqual(0.58);
    expect(scores['does both']).toBeLessThanOrEqual(0.57);
    for (const [name, score] of Object.entries(scores)) expect(score, name).toBeLessThanOrEqual(0.85);
    // Reading each note by the sign beside it and the signature alone: earlier signs forgotten.
    const forgets = share(asked, ({ key, notes, ring, answer }) => {
      const n = notes[ring];
      const sign = n.sign ? (n.sign === 'n' ? '' : n.sign) : keyedLetters(key)[n.place[0].toUpperCase()] ?? '';
      return n.place.replace('/', `${sign}/`) === answer;
    });
    expect(forgets).toBeLessThanOrEqual(0.6);
  });

  it('has lines where the signs do not tell which letter is asked', () => {
    const open = byKind('pitch').map(q => asked.find(a => a.q === q)!).filter(({ q, notes, ring }) => {
      const signed = new Set(notes.slice(0, ring + 1).filter(n => n.sign).map(n => n.place[0].toUpperCase()));
      const offered = new Set(choiceOf(q).choices.map(c => c.value[0]));
      return [...signed].filter(l => offered.has(l)).length === 2 || !signed.has(choiceOf(q).correct[0]);
    });
    expect(open.length).toBeGreaterThanOrEqual(6);
  });

  it('says of a tied sign that the tie took it over the barline, for the tied note only', () => {
    for (const { q, notes, ring } of asked.filter(({ notes, ring }) => notes.some((n, i) => i < ring && n.tiedOn))) {
      const tied = notes.findIndex(n => n.tiedOn);
      if (notes[tied].place !== notes[ring].place) continue;
      expect(q.explanation, q.id).toMatch(new RegExp(`^The tie carries the [♯♭♮] on note ${tied} to note ${tied + 1} only`));
      if (q.answer.kind === 'choice') {
        expect(q.answer.choices.map(c => c.why).join(' '), q.id).toContain(`if the tie carried the ${{ '#': '♯', b: '♭', n: '♮' }[notes[tied - 1].sign]} on note ${tied} past note ${tied + 1}`);
      }
    }
  });

  it('explains reminders, ties, octaves and barlines as the drawing shows them', () => {
    for (const { q, notes, ring } of asked) {
      const n = notes[ring];
      expect(/only a reminder/.test(q.explanation), q.id).toBe(n.courtesy);
      expect(/The tie carries .* over the barline/.test(q.explanation), q.id).toBe(n.tiedOn);
      if (n.sign && !n.courtesy) expect(q.explanation, q.id).toMatch(new RegExp(`Note ${ring + 1} has a sign of its own`));
      for (const [, sign, at] of q.explanation.matchAll(/([♯♭♮]) on note (\d+)/g)) {
        expect(notes[Number(at) - 1].sign, `${q.id}: note ${at}`).toBe({ '♯': '#', '♭': 'b', '♮': 'n' }[sign]);
      }
      // "applies again" only after a barline ended another sign.
      if (/applies again/.test(q.explanation)) expect(notes.some((m, i) => i < ring && m.sign && m.measure < n.measure), q.id).toBe(true);
    }
  });
});

describe('accidentals in the measure: which sign it needs', () => {
  const items = byKind('sign').map(q => {
    const { key, ring } = partsOf(q);
    const full = look(rhythmVisual(q.feedbackVisual).line);
    const bare = look(rhythmVisual(q.answer.visual).line);
    return { q, key, ring, full, bare, real: read(key, full)[ring], correct: choiceOf(q).correct };
  });

  it('needs a sign exactly where the bare note would read as another pitch', () => {
    expect(items).toHaveLength(22);
    for (const { q, key, ring, bare, real, correct } of items) {
      const without = read(key, bare)[ring];
      expect(correct === NO_SIGN, q.id).toBe(without === real);
      if (correct !== NO_SIGN) {
        expect(correct, q.id).toBe(real.slice(1, -2) || 'n');
        const written = bare.map((n, i) => (i === ring ? { ...n, sign: correct } : n));
        expect(read(key, written)[ring], q.id).toBe(real);
        expect(q.explanation, q.id).toContain(`note ${ring + 1} would be ${shown(nameOf(without))}; to sound ${shown(nameOf(real))}`);
      } else {
        expect(q.explanation, q.id).toMatch(/needs no sign/);
      }
      expect(q.prompt, q.id).toBe(`The ringed note should sound ${shown(nameOf(real))}${real.length === 3 ? ' natural' : ''}. Which sign must be written before it?`);
      expect(choiceOf(q).choices.map(c => c.value)).toEqual(['#', 'b', 'n', NO_SIGN]);
      // A later note there would read by the sign that is missing.
      for (let i = ring + 1; i < bare.length; i++) expect(bare[i].measure === bare[ring].measure && bare[i].place === bare[ring].place, q.id).toBe(false);
    }
  });

  it('is not answered by one sign, or by copying the sign of the name asked for', () => {
    for (const value of ['#', 'b', 'n', NO_SIGN]) expect(share(items, i => i.correct === value), value).toBeLessThanOrEqual(0.41);
    const copy = (real: string) => real.slice(1, -2);
    expect(share(items, i => i.correct === (copy(i.real) || NO_SIGN))).toBeLessThanOrEqual(0.5);
    expect(share(items, i => i.correct === (copy(i.real) || 'n'))).toBeLessThanOrEqual(0.6);
    // Going by the signature alone, as if nothing were written earlier in the measure.
    expect(share(items, ({ key, real, correct }) => {
      const given = keyedLetters(key)[real[0].toUpperCase()] ?? '';
      return correct === (copy(real) === given ? NO_SIGN : copy(real) || 'n');
    })).toBeLessThanOrEqual(0.5);
  });
});

describe('accidentals in the measure: decks and wording', () => {
  it('shows each line once a deck', () => {
    expect(accidentalSubject('tap-C-h.q.q~_q.q.h-e4.g4.f#4.g4.e4-4')).toBe('C-h.q.q~_q.q.h-e4.g4.f#4.g4.e4');
    for (let i = 0; i < 200; i++) {
      const subjects = createQuestionDeck('acidentes-compasso', 'en', 'letter').map(q => accidentalSubject(q.id));
      expect(new Set(subjects).size, subjects.join(' ')).toBe(10);
    }
  });

  it('tells screen readers where notes and signs are, naming no note', () => {
    for (const language of ['en', 'pt'] as const) {
      for (const q of createQuestionPool('acidentes-compasso', language, 'letter')) {
        const { label } = rhythmVisual(q.answer.visual);
        expect(label, q.id).toMatch(language === 'en' ? /^Staff alone, in 4\/4, .*ringed/ : /^Pauta sem tablatura, em 4\/4, .*circulada/);
        expect(label, q.id).not.toMatch(/\b[A-G][♯♭]?\d?\b/);
      }
    }
  });

  it('explains each case in both languages', () => {
    const find = (from: FretboardQuestion[], id: string) => from.find(q => q.id === id)!.explanation;
    expect(find(pool, 'pitch-C-q.q.q.q-f#4.g4.f#4.e4-3')).toBe('The ♯ on note 1 holds until the barline on this line or space: note 3 is F♯ too.');
    expect(find(pool, 'pitch-G-q.q.q.q-f4.g4.d5.f#5-4')).toBe('The ♮ on note 1 is on the F in another octave: it counts on its own line or space only. The key signature applies, with F♯: note 4 is F♯.');
    expect(find(pool, 'pitch-Bb-h.h~_q.q.h-a4.b4.c5.bb4-5')).toBe('The tie carries the ♮ on note 2 to note 3 only; for any other note, it ended at the barline. The key signature applies again, with B♭ and E♭: note 5 is B♭.');
    expect(find(pool, 'pitch-C-q.q.q.q_w-e4.g#4.a4.b4.c5-3')).toBe('The ♯ on note 2 counts on its own line or space only, not on the next one. No sign reaches note 3: it is A natural.');
    expect(find(pool, 'sign-C-h.h~_q.q.h-g4.f#4.g4.f#4-5')).toBe('The tie carries the ♯ on note 2 to note 3 only; for any other note, it ended at the barline. '
      + 'Without a sign, note 5 would be F; to sound F♯, it needs a sharp (♯).');
    const pt = createQuestionPool('acidentes-compasso', 'pt', 'solfege');
    expect(find(pt, 'pitch-C-h.q.q~_q.q.h-e4.g4.f#4.g4.e4-4')).toBe('A ligadura leva o ♯ da nota 3 por cima da barra de compasso: a nota 4 continua Fá♯, sem outro sinal.');
    expect(find(pt, 'sign-C-q.q.q.q-f#4.g4.a4.f4-4')).toBe('O ♯ da nota 1 ainda vale para esta linha ou este espaço. Sem sinal, a nota 4 seria Fá♯; para soar Fá natural, precisa de um bequadro (♮).');
    expect(find(pt, 'sign-D-q.q.q.q-c5.b4.c5.a4-3')).toContain('Não precisa de outro sinal.');
  });
});
