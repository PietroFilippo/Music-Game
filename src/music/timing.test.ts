import { describe, expect, it } from 'vitest';
import {
  attackCount, beamGroups, buildLine, countLine, countMarks, countSyllable, DURATION_TICKS, eventQuarters, eventTicks, fillsMeter, isMainBeat,
  lineProblems, lineSound, measureQuarters, METERS, parseRhythm, placeEvents, playbackSchedule, proseCounts, rhythmId, spokenCounts,
  LISTEN_TEMPO, swungTick, TICKS_PER_QUARTER, timingInSeconds, tripletsOf, type Meter, type RhythmLine,
} from './timing';

const Q = TICKS_PER_QUARTER;
/** Quarter notes as ticks, for readable expectations. */
const t = (quarters: number) => quarters * Q;

// Rhythm-only lines: every note on B4 unless a test needs pitches.
const line = (meter: Meter, rhythm: string, options: { pickup?: boolean; pitches?: string[] } = {}): RhythmLine => {
  const attacks = parseRhythm(rhythm).flat().filter((token, i, all) => !token.rest && !(i > 0 && all[i - 1].tie)).length;
  return buildLine(meter, rhythm, options.pitches ?? Array<string>(attacks).fill('b/4'), undefined, { pickup: options.pickup });
};
const onsets = (l: RhythmLine) => placeEvents(l).map(p => p.onset);

describe('values and measures', () => {
  it('counts time in whole ticks, 48 to a quarter note, a dot adding half', () => {
    expect((['w', 'h', 'q', '8', '16'] as const).map(d => DURATION_TICKS[d])).toEqual([192, 96, 48, 24, 12]);
    expect(eventTicks({ duration: 'h', dot: true })).toBe(144);
    expect(eventTicks({ duration: '8', dot: true })).toBe(36);
    expect(eventTicks({ duration: '16', dot: true })).toBe(18);
    expect(eventQuarters({ duration: 'q', dot: true, rest: true })).toBe(1.5);
    // Sixteenths add up exactly, as later topics will need.
    expect(fillsMeter(line('4/4', Array(16).fill('16').join(' ')).measures[0], '4/4')).toBe(true);
    expect(fillsMeter(line('2/4', '8d 16 8d 16').measures[0], '2/4')).toBe(true);
  });

  it('knows each meter in ticks: its length, what is counted, its beat and its rest groups', () => {
    expect(Object.fromEntries(Object.entries(METERS).map(([id, m]) => [id, [m.signature, m.measure, m.count, m.beat, m.group, m.compound]]))).toEqual({
      '4/4': ['4/4', t(4), t(1), t(1), t(2), false], C: ['C', t(4), t(1), t(1), t(2), false], '3/4': ['3/4', t(3), t(1), t(1), t(3), false],
      '2/4': ['2/4', t(2), t(1), t(1), t(2), false], '6/8': ['6/8', t(3), t(0.5), t(1.5), t(1.5), true], '¢': ['C|', t(4), t(2), t(2), t(2), false],
    });
  });

  it('checks that a measure fills its meter, and that a pickup is shorter', () => {
    const [[full], [short], [sixEight], [threeFour]] = [line('4/4', 'h q q'), line('4/4', 'h q'), line('6/8', 'qd 8 8 8'), line('3/4', 'hd')]
      .map(l => l.measures);
    expect(fillsMeter(full, '4/4')).toBe(true);
    expect(fillsMeter(short, '4/4')).toBe(false);
    expect(fillsMeter(short, '4/4', { pickup: true })).toBe(true);
    expect(fillsMeter(full, '4/4', { pickup: true })).toBe(false);
    expect(fillsMeter(sixEight, '6/8')).toBe(true);
    expect(fillsMeter(threeFour, '3/4')).toBe(true);
    expect(fillsMeter(threeFour, '4/4')).toBe(false);
  });

  it('lets a whole rest fill a whole measure in any meter', () => {
    for (const meter of Object.keys(METERS) as Meter[]) {
      const [rest] = line(meter, 'wr').measures;
      expect(measureQuarters(rest, meter), meter).toBe(METERS[meter].quarters);
      expect(fillsMeter(rest, meter), meter).toBe(true);
      expect(lineProblems(line(meter, 'wr')), meter).toEqual([]);
      expect(placeEvents(line(meter, 'wr'))[0].lengthTicks, meter).toBe(METERS[meter].measure);
    }
    expect(fillsMeter(line('4/4', 'wr').measures[0], '4/4', { pickup: true })).toBe(false);
  });
});

describe('onsets', () => {
  it('places each event in ticks, with quarters, eighths and counts as views', () => {
    const l = line('4/4', 'q qr 8 8r q');
    expect(placeEvents(l).map(p => [p.onsetTicks, p.onset, p.eighths, p.beat, p.lengthTicks])).toEqual([
      [0, 0, 0, 1, 48], [48, 1, 2, 2, 48], [96, 2, 4, 3, 24], [120, 2.5, 5, 3.5, 24], [144, 3, 6, 4, 48],
    ]);
    // 6/8 counts eighths: a dotted quarter, then eighths on counts 4, 5 and 6.
    expect(placeEvents(line('6/8', 'qd 8 8 8')).map(p => p.beat)).toEqual([1, 4, 5, 6]);
    // ¢ counts halves: quarters fall on 1, "&", 2, "&".
    expect(placeEvents(line('¢', 'q q q q')).map(p => p.beat)).toEqual([1, 1.5, 2, 2.5]);
  });

  it('starts over in each measure and keeps counting time along the line', () => {
    const l = line('3/4', 'h q | q h');
    expect(placeEvents(l).map(p => [p.measure, p.index, p.flat, p.onset, p.start])).toEqual([
      [0, 0, 0, 0, 0], [0, 1, 1, 2, 2], [1, 0, 2, 0, 3], [1, 1, 3, 1, 4],
    ]);
  });

  it('ends a pickup on the last beats of the meter', () => {
    const l = line('4/4', 'q | h h', { pickup: true });
    expect(onsets(l)).toEqual([3, 0, 2]);
    expect(placeEvents(l).map(p => p.start)).toEqual([0, 1, 3]);
    expect(onsets(line('3/4', '8 8 | hd', { pickup: true }))).toEqual([2, 2.5, 0]);
    expect(lineProblems(l)).toEqual([]);
    // A pickup leads in with notes: not silence, and not a rest first.
    expect(lineProblems(line('4/4', 'qr | h h', { pickup: true }))).toEqual(['measure 1: a pickup starts with a note']);
    expect(lineProblems(line('4/4', 'qr q | h h', { pickup: true }))).toEqual(['measure 1: a pickup starts with a note']);
  });
});

describe('attacks and ties', () => {
  it('counts a tied note once, also across the barline', () => {
    expect(attackCount(line('4/4', 'q q q q'))).toBe(4);
    expect(attackCount(line('4/4', 'q qr h'))).toBe(2);
    expect(attackCount(line('4/4', 'h q~ q | w'))).toBe(3);
    expect(attackCount(line('4/4', 'h h~ | h h'))).toBe(3);
    expect(attackCount(line('4/4', 'h~ h~ | w'))).toBe(1);
  });

  it('gives a tied note the pitch of the note it is tied from', () => {
    const l = line('4/4', 'h q~ q | h~ h', { pitches: ['e/4', 'g/4', 'a/4'] });
    expect(l.measures.flat().map(e => (e.rest ? 'rest' : `${e.pitch}${e.tie ? '~' : ''}`))).toEqual(['e/4', 'g/4~', 'g/4', 'a/4~', 'a/4']);
    expect(lineProblems(l)).toEqual([]);
  });

  it('ties notes by the pitch they sound, wherever each is played', () => {
    // B4 on the open 2nd string tied to B4 on the 3rd string, fret 4: the same pitch.
    const l = buildLine('4/4', 'h h~ | w', ['a', 'b'], key => ({ position: key === 'a' ? { string: 1, fret: 0 } : { string: 1, fret: 0 } }));
    (l.measures[1][0] as { position: { string: number; fret: number } }).position = { string: 2, fret: 4 };
    expect(lineProblems(l)).toEqual([]);
    (l.measures[1][0] as { position: { string: number; fret: number } }).position = { string: 2, fret: 3 };
    expect(lineProblems(l)).toEqual(['measure 1, note 2: a tie needs a next note of the same pitch']);
    // A tie joins one written note: F♯ tied to G♭ sounds the same but is not a tie.
    expect(lineProblems(buildLine('4/4', 'h h~ | w', ['e/4', 'f#/4']))).toEqual([]);
    const enharmonic = buildLine('4/4', 'h h~ | w', ['e/4', 'f#/4']);
    (enharmonic.measures[1][0] as { pitch: string }).pitch = 'gb/4';
    expect(lineProblems(enharmonic)).toEqual(['measure 1, note 2: a tie needs a next note of the same pitch']);
  });
});

describe('counting', () => {
  it('names the syllable at an onset in ticks, by meter and language', () => {
    expect([0, 0.5, 1, 1.5, 3.5].map(q => countSyllable(t(q), '4/4', 'pt'))).toEqual(['1', 'e', '2', 'e', 'e']);
    expect([0, 0.5, 3].map(q => countSyllable(t(q), '4/4', 'en'))).toEqual(['1', '&', '4']);
    expect([0, 0.5, 1, 1.5, 2, 2.5].map(q => countSyllable(t(q), '6/8', 'en'))).toEqual(['1', '2', '3', '4', '5', '6']);
    expect(countSyllable(t(0.25), '6/8', 'pt')).toBe('e');
    expect([0, 1, 2, 3].map(q => countSyllable(t(q), '¢', 'en'))).toEqual(['1', '&', '2', '&']);
    expect([0, 2].map(q => countSyllable(t(q), 'C', 'en'))).toEqual(['1', '3']);
    // Eighths in ¢ have no syllable, nor does anything between a beat's quarters and thirds.
    expect(countSyllable(6, '4/4', 'en')).toBeNull();
    expect(countSyllable(t(0.5), '¢', 'en')).toBeNull();
  });

  it('feels 6/8 in two, on counts 1 and 4, and ¢ in two', () => {
    expect([0, 0.5, 1, 1.5, 2, 2.5].filter(q => isMainBeat(t(q), '6/8'))).toEqual([0, 1.5]);
    expect([0, 1, 2, 3].filter(q => isMainBeat(t(q), '¢'))).toEqual([0, 2]);
    expect([0, 1, 2, 3].filter(q => isMainBeat(t(q), '4/4'))).toEqual([0, 1, 2, 3]);
  });

  it('counts every beat, silent ones in parentheses', () => {
    expect(countLine(line('4/4', 'q qr h'), 'en')).toBe('1 (2) 3 4');
    expect(countLine(line('4/4', 'hr q q'), 'pt')).toBe('(1) (2) 3 4');
    expect(countLine(line('4/4', 'wr'), 'en')).toBe('(1) (2) (3) (4)');
    expect(countLine(line('4/4', 'q qr qr q'), 'en')).toBe('1 (2) (3) 4');
    // An eighth rest on "e" is counted too; offbeats without an event are not.
    expect(countLine(line('4/4', '8 8r q hr'), 'pt')).toBe('1 (e) 2 (3) (4)');
    expect(countLine(line('4/4', '8 8r q hr'), 'en')).toBe('1 (&) 2 (3) (4)');
    expect(countLine(line('2/4', 'q q | h'), 'en')).toBe('1 2 | 1 2');
    expect(countLine(line('4/4', 'w | h hr'), 'en')).toBe('1 2 3 4 | 1 2 (3) (4)');
    expect(countLine(line('6/8', 'qd 8 8r 8'), 'en')).toBe('1 2 3 4 (5) 6');
    expect(countLine(line('¢', 'h hr'), 'en')).toBe('1 (2)');
    expect(countLine(line('4/4', 'q | h h', { pickup: true }), 'en')).toBe('4 | 1 2 3 4');
  });

  it('says count lines aloud with the silent beats named, as screen readers skip parentheses', () => {
    expect(spokenCounts('1 (2) 3 4', 'en')).toBe('1, 2 silent, 3, 4');
    expect(spokenCounts('1 2 (3) 4', 'pt')).toBe('1, 2, 3 em silêncio, 4');
    expect(spokenCounts('1 (&) 2 | (1) 2', 'en')).toBe('1, and silent, 2, bar line, 1 silent, 2');
    // In Portuguese the offbeat is said "e do 1", as the explanations write it.
    expect(spokenCounts('1 (e) 2 | 1', 'pt')).toBe('1, e do 1 em silêncio, 2, barra de compasso, 1');
    expect(spokenCounts('3 e 4', 'pt')).toBe('3, e do 3, 4');
    expect(proseCounts('1 (e) 2 e 3', 'pt')).toBe('1 (“e”) 2 “e” 3');
    expect(proseCounts('1 (&) 2', 'en')).toBe('1 (&) 2');
    expect(spokenCounts('1 2 3 4', 'en')).not.toBe(spokenCounts('1 2 (3) 4', 'en'));
  });

  it('says an offbeat with its beat when the line opens on one', () => {
    const pickup = line('4/4', '8 | w', { pickup: true });
    expect(countLine(pickup, 'pt')).toBe('e | 1 2 3 4');
    // From the line, the pickup is on the "e" of 4; from the written count alone, a bare "e".
    expect(spokenCounts(pickup, 'pt')).toBe('e do 4, barra de compasso, 1, 2, 3, 4');
    expect(spokenCounts(pickup, 'en')).toBe('and, bar line, 1, 2, 3, 4');
    expect(spokenCounts(countLine(pickup, 'pt'), 'pt')).toBe('e, barra de compasso, 1, 2, 3, 4');
    expect(spokenCounts(line('3/4', '8 8r | hd', { pickup: true }), 'pt')).toBe('3, e do 3 em silêncio, barra de compasso, 1, 2, 3');
    // Elsewhere the line and its written count are said alike.
    for (const [meter, rhythm] of [['4/4', 'qr q 8 8r hr'], ['6/8', 'qd 8 8r 8 | 8 8 8 qd'], ['¢', 'q q h | h hr']] as const) {
      for (const language of ['pt', 'en'] as const) {
        const l = line(meter, rhythm);
        expect(spokenCounts(l, language), `${meter} ${rhythm}`).toBe(spokenCounts(countLine(l, language), language));
      }
    }
  });

  it('marks which counts are picked, held or silent', () => {
    const marks = countMarks(line('4/4', 'h q~ q | qr q h'), 'en');
    expect(marks.map(m => [m.text, m.attack, m.silent, m.flat, m.startTicks])).toEqual([
      ['1', true, false, 0, t(0)], ['2', false, false, 0, t(1)], ['3', true, false, 1, t(2)], ['4', false, false, 2, t(3)],
      ['1', false, true, 3, t(4)], ['2', true, false, 4, t(5)], ['3', true, false, 5, t(6)], ['4', false, false, 5, t(7)],
    ]);
  });
});

describe('writing rests so the beats stay visible', () => {
  const ok = ['q qr h', 'hr h', 'h hr', 'q qr qr q', 'q q qr q', 'qr q hr', '8 8r q hr', 'wr', 'h q 8 8r', 'q h q'];
  it.each(ok)('accepts %s in 4/4', rhythm => expect(lineProblems(line('4/4', rhythm))).toEqual([]));

  it('rejects a half rest across the middle of a 4/4 measure', () => {
    expect(lineProblems(line('4/4', 'q hr q'))).toEqual(['measure 1, value 2 (a rest): crosses the group at 2 quarters']);
    expect(lineProblems(line('C', 'q hr q'))).toHaveLength(1);
  });

  it('asks for one rest where two quarter rests fill half a 4/4 measure, or eighth rests a whole beat', () => {
    expect(lineProblems(line('4/4', 'qr qr h'))).toEqual(['measure 1, value 1 (a rest): with the next rest, one rest of 2 quarters']);
    expect(lineProblems(line('4/4', 'h qr qr'))).toHaveLength(1);
    expect(lineProblems(line('4/4', 'q 8r 8r h'))).toEqual(['measure 1, beat 2: a silent beat is one rest of 1 quarter']);
    expect(lineProblems(line('¢', 'qr qr h'))).toEqual(['measure 1, beat 1: a silent beat is one rest of 2 quarters']);
    // Beats 2 and 3 cannot share a half rest, so two quarter rests are right.
    expect(lineProblems(line('4/4', 'q qr qr q'))).toEqual([]);
  });

  it('keeps one quarter rest per beat in 3/4, and accepts a half rest on beats 1–2', () => {
    expect(lineProblems(line('3/4', 'qr qr q'))).toEqual([]);
    expect(lineProblems(line('3/4', 'hr q'))).toEqual([]);
    expect(lineProblems(line('3/4', 'q qr qr'))).toEqual([]);
    // A half rest on beats 2–3 hides beat 2's start.
    expect(lineProblems(line('3/4', 'q hr'))).toEqual(['measure 1, value 2 (a rest): starts off its own value']);
    expect(lineProblems(line('3/4', '8r 8r q q'))).toEqual(['measure 1, beat 1: a silent beat is one rest of 1 quarter']);
  });

  it('writes a silent dotted-quarter beat of 6/8 as one dotted quarter rest', () => {
    expect(lineProblems(line('6/8', 'qd qdr'))).toEqual([]);
    expect(lineProblems(line('6/8', 'qd 8r 8r 8r'))).toEqual(['measure 1, beat 2: a silent beat is one rest of 1.5 quarters']);
    expect(lineProblems(line('6/8', 'qd qr 8r'))).toEqual([
      'measure 1, value 2 (a rest): compound time writes silence inside a beat in eighth rests',
      'measure 1, beat 2: a silent beat is one rest of 1.5 quarters',
    ]);
    expect(lineProblems(line('6/8', 'qr 8r qd'))).toContain('measure 1, beat 1: a silent beat is one rest of 1.5 quarters');
  });

  it('writes part of a 6/8 beat silent in eighth rests, never a quarter rest', () => {
    const quarterRest = (value: number) => [`measure 1, value ${value} (a rest): compound time writes silence inside a beat in eighth rests`];
    // ♪ 𝄽 and 𝄽 ♪ inside a beat are errors.
    expect(lineProblems(line('6/8', '8 qr qd'))).toEqual(quarterRest(2));
    expect(lineProblems(line('6/8', 'qr 8 qd'))).toEqual(quarterRest(1));
    expect(lineProblems(line('6/8', 'qd qr 8'))).toEqual(quarterRest(2));
    expect(lineProblems(line('6/8', '8 8 qr 8 8'))).toEqual(quarterRest(3));
    // 𝄾 𝄾 ♪, ♪ 𝄾 𝄾 and ♪ 𝄾 ♪ are right.
    expect(lineProblems(line('6/8', '8r 8r 8 qd'))).toEqual([]);
    expect(lineProblems(line('6/8', '8 8r 8r qd'))).toEqual([]);
    expect(lineProblems(line('6/8', '8 8r 8 qd'))).toEqual([]);
  });

  it('takes no dotted rests in simple time', () => {
    expect(lineProblems(line('3/4', 'q qdr 8'))).toEqual(['measure 1, value 2 (a rest): simple time takes no dotted rests']);
    expect(lineProblems(line('3/4', 'qdr 8 q'))).toEqual(['measure 1, value 1 (a rest): simple time takes no dotted rests']);
    expect(lineProblems(line('4/4', 'h qdr 8'))).toEqual(['measure 1, value 2 (a rest): simple time takes no dotted rests']);
    expect(lineProblems(line('6/8', '8 8 8 qdr'))).toEqual([]);
  });

  it('writes a measure of silence as one whole rest, and a whole rest only alone', () => {
    expect(lineProblems(line('4/4', 'hr hr'))).toHaveLength(2);
    expect(lineProblems(line('3/4', 'hdr'))).toEqual(['measure 1, value 1 (a rest): a measure of silence is one whole rest']);
    expect(lineProblems(line('4/4', 'w | wr q'))).toEqual([
      'measure 2: 5 quarters in 4/4', 'measure 2, value 1 (a rest): a whole rest fills a whole measure on its own',
    ]);
  });

  it('keeps rests on their own values', () => {
    expect(lineProblems(line('4/4', '8 qr 8 h'))).toEqual(['measure 1, value 2 (a rest): starts off its own value']);
  });

  it('reports measures that do not fill the meter and ties without a matching note', () => {
    expect(lineProblems(line('4/4', 'h q'))).toEqual(['measure 1: 3 quarters in 4/4']);
    expect(lineProblems(line('3/4', 'h q q'))).toEqual(['measure 1: 4 quarters in 3/4']);
    expect(lineProblems(line('4/4', 'h h~'))).toEqual(['measure 1, note 2: a tie needs a next note of the same pitch']);
    const mismatched = line('4/4', 'h h~ | w');
    (mismatched.measures[1][0] as { pitch: string }).pitch = 'c/5';
    expect(lineProblems(mismatched)).toEqual(['measure 1, note 2: a tie needs a next note of the same pitch']);
    expect(() => line('4/4', 'h h~ | wr')).toThrow('ties a note to a rest');
  });
});

describe('playback', () => {
  it('plays one pitch per attack, merges ties and keeps rests silent', () => {
    const l = line('4/4', 'q qr h~ | q hr q', { pitches: ['e/4', 'g/4', 'b/4'] });
    // Written E4, G4 and B4 sound an octave lower: E3, G3 and B3.
    expect(lineSound(l, { tempo: 60 })).toEqual({
      tempo: 60, beat: Q, length: t(8), countIn: 0, clicks: [],
      notes: [{ midi: 52, start: 0, length: t(1) }, { midi: 55, start: t(2), length: t(3) }, { midi: 59, start: t(7), length: t(1) }],
    });
  });

  it('takes the sounding pitch from a neck position', () => {
    const l = buildLine('4/4', 'h h', ['x', 'y'], pitch => ({ position: { string: pitch === 'x' ? 5 : 0, fret: 0 } }));
    expect(lineSound(l).notes.map(n => n.midi)).toEqual([40, 64]);
  });

  it('turns ticks into seconds at the tempo of the main beat', () => {
    const l = line('4/4', 'h~ q qr | 8 8 qr h', { pitches: ['e/4', 'f/4', 'g/4', 'a/4'] });
    expect(playbackSchedule(l, 120)).toEqual({
      notes: [
        { midi: 52, start: 0, length: 1.5 }, { midi: 53, start: 2, length: 0.25 }, { midi: 55, start: 2.25, length: 0.25 },
        { midi: 57, start: 3, length: 1 },
      ],
      clicks: [], duration: 4,
    });
    // In 6/8 the tempo counts dotted quarters: at 60 a dotted quarter lasts a second, an eighth a third of one.
    const sixEight = playbackSchedule(line('6/8', '8 8 8 qd'), 60);
    expect(sixEight.notes.map(n => [n.start, n.length])).toEqual([[0, 1 / 3], [1 / 3, 1 / 3], [2 / 3, 1 / 3], [1, 1]]);
    // In ¢ it counts halves: at 60 a half note lasts a second.
    expect(playbackSchedule(line('¢', 'h h'), 60).notes.map(n => n.length)).toEqual([1, 1]);
  });

  it('counts in one measure of clicks, then clicks every count, louder on main beats', () => {
    const { notes, clicks, countIn, length } = lineSound(line('4/4', 'hr q q | wr'), { tempo: 80, clicks: true });
    expect(countIn).toBe(t(4));
    expect(notes.map(n => n.start)).toEqual([t(6), t(7)]);
    expect(length).toBe(t(12));
    expect(clicks.map(c => [c.start / Q, c.level])).toEqual([
      [0, 2], [1, 1], [2, 1], [3, 1], [4, 2], [5, 1], [6, 1], [7, 1], [8, 2], [9, 1], [10, 1], [11, 1],
    ]);
    expect(timingInSeconds(lineSound(line('4/4', 'w'), { tempo: 80, clicks: true })).clicks[1]).toEqual({ start: 0.75, level: 1 });
    // 6/8 clicks its six eighths, accenting counts 1 and 4.
    const sixEight = lineSound(line('6/8', 'qd qd'), { clicks: true, countIn: false });
    expect(sixEight.clicks.map(c => [c.start, c.level])).toEqual([[0, 2], [24, 0], [48, 0], [72, 1], [96, 0], [120, 0]]);
    // A pickup comes in on its own beat after a full measure of count-in.
    const pickup = lineSound(line('4/4', 'q | w', { pickup: true }), { clicks: true });
    expect(pickup.countIn).toBe(t(7));
    expect(pickup.notes[0].start).toBe(t(7));
    expect(pickup.clicks.slice(0, 8).map(c => c.level)).toEqual([2, 1, 1, 1, 2, 1, 1, 1]);
    // No clicks, no count-in, unless asked.
    expect(lineSound(line('4/4', 'w'), { clicks: true, countIn: false }).countIn).toBe(0);
  });
});

describe('beams', () => {
  it('beams eighth notes by the main beat: pairs in simple time, threes in 6/8, broken by rests and longer values', () => {
    expect(beamGroups(line('4/4', 'q 8 8 8r 8 8 8'))).toEqual([[1, 2], [5, 6]]);
    expect(beamGroups(line('3/4', '8 8 8 8 8 8'))).toEqual([[0, 1], [2, 3], [4, 5]]);
    expect(beamGroups(line('6/8', '8 8 8 8 8 8'))).toEqual([[0, 1, 2], [3, 4, 5]]);
    expect(beamGroups(line('6/8', 'q 8 8 8r 8 | 8 8 8 qd'))).toEqual([[5, 6, 7]]);
    // A beam never crosses a bar line, and a pickup is grouped by where it falls: here on 5 and 6 of 6/8.
    expect(beamGroups(line('6/8', '8 8 | 8 8 8 qd', { pickup: true }))).toEqual([[0, 1], [2, 3, 4]]);
    // In 4/4 a pickup of three eighths starts on the "&" of 3: one alone, then a pair on 4.
    expect(beamGroups(line('4/4', '8 8 8 | w', { pickup: true }))).toEqual([[1, 2]]);
  });
});

describe('Listen tempo by meter', () => {
  it('plays simple meters at 80 quarters, 6/8 at 60 dotted quarters and ¢ at 60 halves', () => {
    // An eighth lasts a third of a second in 6/8 (3/8 in 4/4), and a quarter half a second in ¢ (3/4 in C).
    const first = (meter: Meter, rhythm: string) => playbackSchedule(line(meter, rhythm), LISTEN_TEMPO[meter]).notes[0].length;
    expect(first('6/8', '8 8 8 qd')).toBeCloseTo(1 / 3);
    expect(first('4/4', '8 8 h q')).toBeCloseTo(0.375);
    expect(first('¢', 'q q h')).toBeCloseTo(0.5);
    expect(first('C', 'q q h')).toBeCloseTo(0.75);
  });
});

describe('writing rhythms as text', () => {
  it('reads values, dots, rests and ties, measure by measure', () => {
    expect(parseRhythm('qd~ 8r | wr')).toEqual([
      [{ duration: 'q', dot: true, triplet: false, rest: false, tie: true }, { duration: '8', dot: false, triplet: false, rest: true, tie: false }],
      [{ duration: 'w', dot: false, triplet: false, rest: true, tie: false }],
    ]);
    expect(() => parseRhythm('q x')).toThrow('Unknown rhythm token "x"');
    expect(rhythmId(' q  qr h |  hd~ q ')).toBe('q.qr.h_hd~.q');
  });

  it('rejects a tied rest and empty measures', () => {
    expect(() => parseRhythm('qr~ q')).toThrow('ties a rest');
    expect(() => parseRhythm('q |')).toThrow('empty measure 2');
    expect(() => parseRhythm('')).toThrow('empty measure 1');
    expect(() => parseRhythm(' | q')).toThrow('empty measure 1');
  });

  it('needs exactly one pitch per attack', () => {
    expect(() => buildLine('4/4', 'q q h', ['e/4'])).toThrow('more notes than pitches');
    expect(() => buildLine('4/4', 'w', ['e/4', 'f/4'])).toThrow('1 attacks for 2 pitches');
  });
});

describe('sixteenths and triplets', () => {
  it('counts a beat in four and in three', () => {
    expect([0, 12, 24, 36].map(tick => countSyllable(48 + tick, '4/4', 'en'))).toEqual(['2', 'e', '&', 'a']);
    expect([0, 12, 24, 36].map(tick => countSyllable(48 + tick, '3/4', 'pt'))).toEqual(['2', 'i', 'e', 'a']);
    expect([0, 16, 32].map(tick => countSyllable(tick, '4/4', 'en'))).toEqual(['1', 'trip', 'let']);
    expect([0, 16, 32].map(tick => countSyllable(tick, '2/4', 'pt'))).toEqual(['1', 'tri', 'pla']);
    expect(countLine(line('4/4', '16 16 16 16 8 16 16 8d 16 q'), 'en')).toBe('1 e & a 2 & a 3 a 4');
    expect(countLine(line('4/4', '16 16r 8 8t 8tr 8t h'), 'pt')).toBe('1 (i) e 2 (tri) pla 3 4');
  });

  it('writes and says a split beat as one, which no line of text breaks', () => {
    const joined = (text: string) => text.replace(/-/g, '\u2011');
    const l = line('4/4', '16 16r 8 8t 8tr 8t h');
    expect(proseCounts(countLine(l, 'pt'), 'pt')).toBe(joined('1-(i)-e 2-(tri)-pla 3 4'));
    expect(proseCounts(countLine(line('2/4', '8d 16 q | 8 16 16 q'), 'en'), 'en')).toBe(joined('1-a 2 | 1-&-a 2'));
    expect(spokenCounts(l, 'pt')).toBe('1, i do 1 em silêncio, e do 1, 2, tri do 2 em silêncio, pla do 2, 3, 4');
    expect(spokenCounts(l, 'en')).toBe('1, e silent, and, 2, trip silent, let, 3, 4');
    expect(spokenCounts(joined('1-i-e 2'), 'pt')).toBe('1, i do 1, e do 1, 2');
    // An eighth's count is written as it always was.
    expect(proseCounts('1 e 2 (e)', 'pt')).toBe('1 “e” 2 (“e”)');
    expect(proseCounts('1 & 2', 'en')).toBe('1 & 2');
  });

  it('gives each value of a triplet two thirds of its length', () => {
    const l = line('4/4', '8t 8t 8t qt 8t qt qt qt');
    expect(placeEvents(l).map(p => [p.onsetTicks, p.lengthTicks])).toEqual([[0, 16], [16, 16], [32, 16], [48, 32], [80, 16], [96, 32], [128, 32], [160, 32]]);
    expect(lineProblems(l)).toEqual([]);
    expect(tripletsOf(l)).toEqual({
      triplets: [{ flats: [0, 1, 2], ticks: 48, joined: true }, { flats: [3, 4], ticks: 48, joined: false }, { flats: [5, 6, 7], ticks: 96, joined: false }],
      broken: [],
    });
    expect(tripletsOf(line('4/4', '8t 8tr 8t hd')).triplets).toEqual([{ flats: [0, 1, 2], ticks: 48, joined: false }]);
  });

  it('finds triplets that are not whole, off the beat or in 6/8', () => {
    expect(lineProblems(line('4/4', '8t 8t q h'))[0]).toMatch(/measure 1: /);
    expect(tripletsOf(line('4/4', '8t 8t q h')).broken).toHaveLength(2);
    // Three quarters of a triplet fill two beats: they start on 1 or 3.
    expect(tripletsOf(line('4/4', 'q qt qt qt q')).broken).toHaveLength(3);
    expect(tripletsOf(line('4/4', '8 8t 8t 8t 8 h')).broken).toHaveLength(3);
    expect(lineProblems(line('6/8', '8t 8t 8t 8t 8t 8t 8 8'))).toContain('measure 1, value 1: outside a whole triplet');
  });

  it('beams what is shorter than a quarter within its beat', () => {
    expect(beamGroups(line('4/4', '16 16 16 16 8 16 16 8d 16 q'))).toEqual([[0, 1, 2, 3], [4, 5, 6], [7, 8]]);
    expect(beamGroups(line('4/4', '16 8 16 16r 16 8 8t 8t 8t qt 8t'))).toEqual([[0, 1, 2], [4, 5], [6, 7, 8]]);
  });

  it('checks sixteenth rests and rests in triplets', () => {
    expect(lineProblems(line('4/4', '16r 16 16r 16 8t 8tr 8t h'))).toEqual([]);
    // Quarter rests of a triplet, on any beat.
    for (const rhythm of ['q qtr 8t q 8t qtr', '8t qtr q h', 'h 8t qtr q', 'qt qtr qt h']) expect(lineProblems(line('4/4', rhythm)), rhythm).toEqual([]);
    // An eighth rest from the second sixteenth of a beat hides its middle.
    expect(lineProblems(line('4/4', '16 8r 16 q h'))).toEqual(['measure 1, value 2 (a rest): starts off its own value']);
  });
});

describe('swing', () => {
  it('gives the first eighth of a beat two thirds of it and the second one', () => {
    expect([0, 24, 48, 72, 96].map(swungTick)).toEqual([0, 32, 48, 80, 96]);
    expect(swungTick(36)).toBe(40);
    const swung = { ...line('4/4', '8 8 q 8r 8 q'), swing: true };
    expect(lineSound(swung).notes.map(n => [n.start, n.length])).toEqual([[0, 32], [32, 16], [48, 48], [128, 16], [144, 48]]);
    expect(lineSound(swung, { clicks: true }).clicks.map(c => c.start)).toEqual([0, 48, 96, 144, 192, 240, 288, 336]);
  });

  it('leaves triplets written out as they are, and ties across the beat whole', () => {
    const swung = { ...line('4/4', '8t 8t 8t 8 8~ 8 8 q'), swing: true };
    expect(lineSound(swung).notes.map(n => [n.start, n.length])).toEqual([[0, 16], [16, 16], [32, 16], [48, 32], [80, 48], [128, 16], [144, 48]]);
  });
});
