import { describe, expect, it } from 'vitest';
import { buildLine, parseRhythm, type Meter } from '../../music/timing';
import { createCopy } from '../fretboard/model';
import { onePitchLine, rhythmInWords } from '../module-five/counting';
import { changeBeats, onsetQuestions, pitchKeys, rivalLine, sixteenthGrid, tapQuestion, tripletGrid, walkBeats, whatDiffers } from './rhythm';

const line = (rhythm: string, meter: Meter = '4/4') => buildLine(meter, rhythm,
  Array<string>(parseRhythm(rhythm).flat().filter((t, i, all) => !t.rest && !(i > 0 && all[i - 1].tie)).length).fill('g/4'));

describe('short notes in words', () => {
  it('walks a line beat by beat', () => {
    expect(walkBeats(line('16 16 16 16 q 8 16 16 q'), 'en'))
      .toBe('Beat 1: four sixteenth notes; beat 2: quarter note; beat 3: eighth note and two sixteenth notes; beat 4: quarter note.');
    expect(walkBeats(line('16r 16 8 8d 16 h'), 'pt'))
      .toBe('Tempo 1: pausa de semicolcheia, semicolcheia e colcheia; tempo 2: colcheia pontuada e semicolcheia; tempos 3 a 4: mínima.');
    // A quarter from the "&" joins two beats.
    expect(walkBeats(line('8 q 8 h'), 'en')).toBe('Beats 1–2: eighth note, quarter note and eighth note; beats 3–4: half note.');
  });

  it('names triplets, plain or with a rest or a longer note', () => {
    expect(walkBeats(line('8t 8t 8t 8t 8tr 8t qt 8t q'), 'en'))
      .toBe('Beat 1: eighth-note triplet; beat 2: triplet of eighth note, eighth rest and eighth note; beat 3: triplet of quarter note and eighth note; beat 4: quarter note.');
    expect(walkBeats(line('qt qt qt h'), 'pt')).toBe('Tempos 1 a 2: tercina de semínimas; tempos 3 a 4: mínima.');
  });

  it('says where a tie goes, and which measure it is in', () => {
    expect(walkBeats(line('q 8 8~ | q q', '2/4'), 'en'))
      .toBe('Measure 1, beat 1: quarter note; beat 2: eighth note and eighth note tied to the next. Measure 2, beat 1: quarter note; beat 2: quarter note.');
  });

  it('names what is under one beam value by value, for a drawn choice', () => {
    const words = (rhythm: string, language: 'en' | 'pt') => rhythmInWords(onePitchLine(rhythm, 'g/4'), language);
    expect(words('16 16 16 16 q h', 'en')).toBe('Four beamed sixteenth notes, quarter note, half note');
    expect(words('8d 16 q h', 'en')).toBe('Under one beam: dotted eighth note and sixteenth note, quarter note, half note');
    expect(words('16 8 16 q h', 'pt')).toBe('Sob uma barra de ligação: semicolcheia, colcheia e semicolcheia; semínima; mínima');
    expect(words('8t 8t 8t q h', 'en')).toBe('Eighth-note triplet, quarter note, half note');
    expect(words('8t 8tr 8t qt 8t h', 'pt')).toBe('Tercina: colcheia, pausa de colcheia e colcheia; tercina: semínima e colcheia; mínima');
  });
});

describe('a rhythm to tap', () => {
  it('is answered on the pad, and drawn again with its counts', () => {
    const q = tapQuestion(createCopy('en', 'letter'), { rhythm: '8 16 16 q', meter: '2/4', pitches: ['g/4', 'a/4', 'b/4', 'c/5'] });
    expect(q.id).toBe('tap-8.16.16.q');
    expect(q.answer).toMatchObject({ kind: 'tap', tempo: 60, line: { meter: '2/4' }, visual: { kind: 'rhythm', tab: false } });
    expect(q.explanation).toBe('Beat 1: eighth note and two sixteenth notes; beat 2: quarter note. Counted: 1\u2011&\u2011a 2.');
    expect(q.feedbackVisual).toMatchObject({ kind: 'rhythm', counts: true });
  });

  it('takes a prompt of its own and the rhythm it is easily taken for', () => {
    const item = { rhythm: '8 8 h q', pitches: 'g4 a4 b4 c5', swing: true };
    const rival = { line: rivalLine({}, item.rhythm), say: 'You tapped it straight.' };
    const q = tapQuestion(createCopy('en', 'letter'), item, { tempo: 66, prompt: 'Tap it as marked.', after: 'Swing.', rival });
    expect(q.prompt).toBe('Tap it as marked.');
    expect(q.answer).toMatchObject({ kind: 'tap', tempo: 66, line: { swing: true }, rival });
    expect(rival.line.swing).toBeUndefined();
    expect(q.explanation).toMatch(/ Swing\.$/);
    expect(q.sound!.rhythm!.tempo).toBe(66);
  });
});

describe('figures and places', () => {
  it('reads short names of notes, sharps and flats too', () => {
    expect(pitchKeys('g4 bb3 f#4')).toEqual(['g/4', 'bb/3', 'f#/4']);
  });

  it('changes figures beat by beat, never across a beat, and keeps what a long value joins together', () => {
    const seen: string[] = [];
    changeBeats('16 16 16 16 8 q 8 | 8d 16~ qt qt qt 16r 8d', figure => { seen.push(figure); return figure; });
    expect(seen).toEqual(['16 16 16 16', '8 q 8', '8d 16~', 'qt qt qt', '16r 8d']);
    expect(changeBeats('q 8 16 16 | 16 16 8 q', figure => (figure === '8 16 16' ? '8 8' : figure))).toBe('q 8 8 | 16 16 8 q');
  });

  it('tells where one measure departs from another', () => {
    expect(whatDiffers(line('8 16 16 q h'), line('16 16 8 q h'), 'en'))
      .toBe('Your pick: eighth note and two sixteenth notes on beat 1. What sounded: two sixteenth notes and eighth note on beat 1.');
    expect(whatDiffers(line('q h q'), line('q q h'), 'pt'))
      .toBe('A sua escolha: mínima nos tempos 2 a 3; semínima no tempo 4. O que soou: semínima no tempo 2; mínima nos tempos 3 a 4.');
  });

  it('counts every sixteenth, or the thirds and the half of every beat', () => {
    expect(sixteenthGrid('2/4')).toEqual([0, 12, 24, 36, 48, 60, 72, 84]);
    expect(tripletGrid('2/4')).toEqual([0, 16, 24, 32, 48, 64, 72, 80]);
  });
});

describe('on which count a ringed note starts', () => {
  const item = { rhythm: 'q 8 16 16 h', pitches: 'g4 a4 b4 c5 b4', ring: 4 };
  const eighthShort = { at: () => 48 + 24, why: { pt: 'Meio.', en: 'Half.' } };

  it('offers the misreading beside the answer, with what was misread', () => {
    const [q] = onsetQuestions(createCopy('en', 'letter'), [item], [eighthShort], { grid: sixteenthGrid });
    if (q.answer.kind !== 'choice') throw new Error('expected choices');
    expect(q.answer.correct).toBe('2a');
    expect(q.answer.choices).toHaveLength(4);
    expect(q.answer.choices.find(c => c.value === '2&')!.why).toBe('Half.');
    expect(q.answer.choices.find(c => c.value === '2a')!.why).toBeUndefined();
  });

  it('refuses a ring on a rest or on a note tied on', () => {
    const build = (rhythm: string, ring: number) => () =>
      onsetQuestions(createCopy('en', 'letter'), [{ rhythm, pitches: 'g4 a4 b4', ring }], [], { grid: sixteenthGrid });
    expect(build('q qr q q', 2)).toThrow('not a picked note');
    expect(build('8d 16~ q h', 3)).toThrow('not a picked note');
  });
});
