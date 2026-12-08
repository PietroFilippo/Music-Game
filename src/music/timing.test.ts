import { describe, expect, it } from 'vitest';
import {
  attackCount, buildLine, countLine, countMarks, countSyllable, eventQuarters, fillsMeter, isMainBeat, lineProblems,
  lineSound, measureQuarters, METERS, parseRhythm, placeEvents, playbackSchedule, rhythmId, timingInSeconds,
  type Meter, type RhythmLine,
} from './timing';

// Rhythm-only lines: every note on B4 unless a test needs pitches.
const line = (meter: Meter, rhythm: string, options: { pickup?: boolean; pitches?: string[] } = {}): RhythmLine => {
  const attacks = parseRhythm(rhythm).flat().filter((t, i, all) => !t.rest && !(i > 0 && all[i - 1].tie && !all[i - 1].rest)).length;
  return buildLine(meter, rhythm, options.pitches ?? Array(attacks).fill('b/4'), undefined, { pickup: options.pickup });
};
const onsets = (l: RhythmLine) => placeEvents(l).map(p => p.onset);

describe('values and measures', () => {
  it('measures values in quarter notes, a dot adding half', () => {
    expect(['w', 'h', 'q', '8', '16'].map(d => eventQuarters({ duration: d as 'w' }))).toEqual([4, 2, 1, 0.5, 0.25]);
    expect(eventQuarters({ duration: 'h', dot: true })).toBe(3);
    expect(eventQuarters({ duration: 'q', dot: true, rest: true })).toBe(1.5);
    expect(eventQuarters({ duration: '8', dot: true })).toBe(0.75);
  });

  it('knows each meter: its length, what is counted, its beat and its rest groups', () => {
    expect(Object.fromEntries(Object.entries(METERS).map(([id, m]) => [id, [m.signature, m.quarters, m.count, m.beat, m.group]]))).toEqual({
      '4/4': ['4/4', 4, 1, 1, 2], C: ['C', 4, 1, 1, 2], '3/4': ['3/4', 3, 1, 1, 3],
      '2/4': ['2/4', 2, 1, 1, 2], '6/8': ['6/8', 3, 0.5, 1.5, 1.5], '¢': ['C|', 4, 2, 2, 2],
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
      expect(placeEvents(line(meter, 'wr'))[0].length, meter).toBe(METERS[meter].quarters);
    }
    // Not as a pickup, and not beside other values.
    expect(fillsMeter(line('4/4', 'wr').measures[0], '4/4', { pickup: true })).toBe(false);
  });
});

describe('onsets', () => {
  it('places each event in quarters, eighths and counts of the meter', () => {
    const l = line('4/4', 'q qr 8 8r q');
    expect(placeEvents(l).map(p => [p.onset, p.eighths, p.beat, p.length])).toEqual([
      [0, 0, 1, 1], [1, 2, 2, 1], [2, 4, 3, 0.5], [2.5, 5, 3.5, 0.5], [3, 6, 4, 1],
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
});

describe('counting', () => {
  it('names the syllable at an onset, by meter and language', () => {
    expect([0, 0.5, 1, 1.5, 3.5].map(o => countSyllable(o, '4/4', 'pt'))).toEqual(['1', 'e', '2', 'e', 'e']);
    expect([0, 0.5, 3].map(o => countSyllable(o, '4/4', 'en'))).toEqual(['1', '&', '4']);
    expect([0, 0.5, 1, 1.5, 2, 2.5].map(o => countSyllable(o, '6/8', 'en'))).toEqual(['1', '2', '3', '4', '5', '6']);
    expect(countSyllable(0.25, '6/8', 'pt')).toBe('e');
    expect([0, 1, 2, 3].map(o => countSyllable(o, '¢', 'en'))).toEqual(['1', '&', '2', '&']);
    expect([0, 2].map(o => countSyllable(o, 'C', 'en'))).toEqual(['1', '3']);
    // Sixteenths have no syllable yet.
    expect(countSyllable(0.25, '4/4', 'en')).toBeNull();
    expect(countSyllable(0.5, '¢', 'en')).toBeNull();
  });

  it('feels 6/8 in two, on counts 1 and 4', () => {
    expect([0, 0.5, 1, 1.5, 2, 2.5].filter(o => isMainBeat(o, '6/8'))).toEqual([0, 1.5]);
    expect([0, 1, 2, 3].filter(o => isMainBeat(o, '¢'))).toEqual([0, 2]);
    expect([0, 1, 2, 3].filter(o => isMainBeat(o, '4/4'))).toEqual([0, 1, 2, 3]);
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

  it('marks which counts are picked, held or silent', () => {
    const marks = countMarks(line('4/4', 'h q~ q | qr q h'), 'en');
    expect(marks.map(m => [m.text, m.attack, m.silent, m.flat, m.start])).toEqual([
      ['1', true, false, 0, 0], ['2', false, false, 0, 1], ['3', true, false, 1, 2], ['4', false, false, 2, 3],
      ['1', false, true, 3, 4], ['2', true, false, 4, 5], ['3', true, false, 5, 6], ['4', false, false, 5, 7],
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

  it('asks for one rest where two equal rests make one', () => {
    expect(lineProblems(line('4/4', 'qr qr h'))).toEqual(['measure 1, value 1 (a rest): with the next rest, one rest of 2 quarters']);
    expect(lineProblems(line('4/4', 'h qr qr'))).toHaveLength(1);
    expect(lineProblems(line('4/4', 'q 8r 8r h'))).toEqual(['measure 1, value 2 (a rest): with the next rest, one rest of 1 quarter']);
    expect(lineProblems(line('3/4', 'qr qr q'))).toHaveLength(1);
    expect(lineProblems(line('6/8', '8r 8r 8 qd'))).toHaveLength(1);
    // Beats 2 and 3 cannot share a half rest, so two quarter rests are right.
    expect(lineProblems(line('4/4', 'q qr qr q'))).toEqual([]);
  });

  it('writes a measure of silence as one whole rest, and a whole rest only alone', () => {
    expect(lineProblems(line('4/4', 'hr hr'))).toHaveLength(2);
    expect(lineProblems(line('3/4', 'hdr'))).toEqual(['measure 1, value 1 (a rest): a measure of silence is one whole rest']);
    expect(lineProblems(line('4/4', 'w | wr q'))).toEqual([
      'measure 2: 5 quarters in 4/4', 'measure 2, value 1 (a rest): a whole rest fills a whole measure on its own',
    ]);
  });

  it('keeps rests on their own values and in 6/8 inside each dotted quarter', () => {
    expect(lineProblems(line('4/4', '8 qr 8 h'))).toEqual(['measure 1, value 2 (a rest): starts off its own value']);
    expect(lineProblems(line('6/8', '8 qr qd'))).toEqual(['measure 1, value 2 (a rest): starts off its own value']);
    expect(lineProblems(line('6/8', 'qd qdr'))).toEqual([]);
    expect(lineProblems(line('6/8', '8 8 qr 8 8'))).toEqual(['measure 1, value 3 (a rest): crosses the group at 1.5 quarters']);
    // In 3/4 a half rest belongs on beats 1–2; beats 2–3 take two quarter rests.
    expect(lineProblems(line('3/4', 'q hr'))).toEqual(['measure 1, value 2 (a rest): starts off its own value']);
    expect(lineProblems(line('3/4', 'q qr qr'))).toEqual([]);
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
    const { notes, rhythm } = lineSound(l, { tempo: 60 });
    // Written E4, G4 and B4 sound an octave lower: E3, G3 and B3.
    expect(notes).toEqual([52, 55, 59]);
    expect(rhythm).toEqual({ tempo: 60, length: 8, notes: [{ start: 0, length: 1 }, { start: 2, length: 3 }, { start: 7, length: 1 }] });
  });

  it('takes the sounding pitch from a neck position', () => {
    const l = buildLine('4/4', 'h h', ['x', 'y'], pitch => ({ position: { string: pitch === 'x' ? 5 : 0, fret: 0 } }));
    expect(lineSound(l).notes).toEqual([40, 64]);
  });

  it('turns quarters into seconds at the tempo', () => {
    const l = line('4/4', 'h~ q qr | 8 8 qr h', { pitches: ['e/4', 'f/4', 'g/4', 'a/4'] });
    expect(playbackSchedule(l, 120)).toEqual({
      notes: [
        { midi: 52, start: 0, length: 1.5 }, { midi: 53, start: 2, length: 0.25 }, { midi: 55, start: 2.25, length: 0.25 },
        { midi: 57, start: 3, length: 1 },
      ],
      clicks: [], duration: 4,
    });
    const slow = playbackSchedule(line('4/4', 'q q q q'), 60);
    expect(slow.notes.map(n => [n.start, n.length])).toEqual([[0, 1], [1, 1], [2, 1], [3, 1]]);
  });

  it('clicks every count, accenting each measure’s first, through rests too', () => {
    const { notes, rhythm } = lineSound(line('4/4', 'hr q q | wr'), { tempo: 80, clicks: true });
    expect(rhythm.clicks).toEqual([0, 1, 2, 3, 4, 5, 6, 7].map(start => ({ start, accent: start % 4 === 0 })));
    expect(timingInSeconds(notes, rhythm).clicks[1]).toEqual({ start: 0.75, accent: false });
    // 6/8 clicks its six eighths; a pickup has no accent.
    expect(lineSound(line('6/8', 'qd qd'), { clicks: true }).rhythm.clicks!.map(c => c.start)).toEqual([0, 0.5, 1, 1.5, 2, 2.5]);
    expect(lineSound(line('4/4', 'q | w', { pickup: true }), { clicks: true }).rhythm.clicks!.map(c => [c.start, c.accent]))
      .toEqual([[0, false], [1, true], [2, false], [3, false], [4, false]]);
  });
});

describe('writing rhythms as text', () => {
  it('reads values, dots, rests and ties, measure by measure', () => {
    expect(parseRhythm('qd~ 8r | wr')).toEqual([
      [{ duration: 'q', dot: true, rest: false, tie: true }, { duration: '8', dot: false, rest: true, tie: false }],
      [{ duration: 'w', dot: false, rest: true, tie: false }],
    ]);
    expect(() => parseRhythm('q x')).toThrow('Unknown rhythm token "x"');
    expect(rhythmId(' q  qr h |  hd~ q ')).toBe('q.qr.h_hd~.q');
  });

  it('needs exactly one pitch per attack', () => {
    expect(() => buildLine('4/4', 'q q h', ['e/4'])).toThrow('more notes than pitches');
    expect(() => buildLine('4/4', 'w', ['e/4', 'f/4'])).toThrow('1 attacks for 2 pitches');
  });
});
