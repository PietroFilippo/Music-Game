import { describe, expect, it } from 'vitest';
import { attackTicks, judgeTaps, readTapScore, tapPlan, tapScore } from './tapping';
import { buildLine, parseRhythm, type Meter } from './timing';

const line = (rhythm: string, meter: Meter = '4/4', swing = false) => {
  const attacks = parseRhythm(rhythm).flat().filter((t, i, all) => !t.rest && !(i > 0 && all[i - 1].tie)).length;
  return buildLine(meter, rhythm, Array<string>(attacks).fill('b/4'), undefined, { swing });
};
// Four sixteenths and a quarter at 60: a note every quarter of a second, then one a second in.
const NOTES = [0, 0.25, 0.5, 0.75, 1];

describe('where a rhythm is tapped', () => {
  it('taps each note where it starts: not in rests, and a tied note once', () => {
    expect(attackTicks(line('q qr 8 8~ q'))).toEqual([0, 96, 120]);
    expect(attackTicks(line('8t 8tr 8t 16 16 8 h'))).toEqual([0, 32, 48, 60, 72, 96]);
    expect(attackTicks(line('hd q~ | q h q'))).toEqual([0, 144, 240, 336]);
  });

  it('taps a swung line where it sounds, and its written triplets as written', () => {
    expect(attackTicks(line('8 8 8t 8t 8t 8r 8 q', '4/4', true))).toEqual([0, 32, 48, 64, 80, 128, 144]);
  });

  it('clicks every beat, after a measure to count in, or two of 2/4', () => {
    const four = tapPlan(line('q q h | w'));
    expect(four.voices).toEqual([]);
    expect(four.length).toBe(384);
    expect(four.clicks.map(c => c.level)).toEqual([2, 1, 1, 1, 2, 1, 1, 1]);
    expect(four.countIn.length).toBe(192);
    expect(tapPlan(line('q q', '2/4')).countIn.length).toBe(192);
    expect(tapPlan(line('hd', '3/4')).countIn.length).toBe(144);
  });
});

describe('judging taps', () => {
  it('accepts taps near their notes', () => {
    const result = judgeTaps(NOTES, [0.02, 0.23, 0.53, 0.74, 1.04]);
    expect(result.ok).toBe(true);
    expect(result.tolerance).toBeCloseTo(0.1);
  });

  it('forgives a steady delay, and a small steady hurry', () => {
    const late = judgeTaps(NOTES, NOTES.map(n => n + 0.085));
    expect(late.ok).toBe(true);
    expect(late.lag).toBeCloseTo(0.085, 2);
    expect(judgeTaps(NOTES, NOTES.map(n => n - 0.04)).ok).toBe(true);
  });

  it('does not take a rhythm moved by a whole part of the beat for a delay', () => {
    expect(judgeTaps(NOTES, NOTES.map(n => n + 0.25)).ok).toBe(false);
    // Two eighths and a quarter, tapped on the "&" instead of on the beat.
    expect(judgeTaps([0, 0.5, 1], [0.5, 1, 1.5]).ok).toBe(false);
  });

  it('tells sixteenth, eighth, sixteenth from three even notes', () => {
    // At 60: 0, 0.25, 0.75 against a triplet's 0, 0.33, 0.67, or eighth and two sixteenths.
    expect(judgeTaps([0, 0.25, 0.75, 1], [0, 0.5, 0.75, 1]).ok).toBe(false);
    expect(judgeTaps([0, 0.25, 0.75, 1], [0, 0.25, 0.5, 1]).ok).toBe(false);
    expect(judgeTaps([0, 0.25, 0.75, 1], [0.01, 0.27, 0.74, 1.02]).ok).toBe(true);
  });

  it('finds the note that was missed and the tap that is too many', () => {
    const missed = judgeTaps(NOTES, [0, 0.25, 0.75, 1]);
    expect(missed.ok).toBe(false);
    expect(missed.offsets.map(o => o !== null)).toEqual([true, true, false, true, true]);
    const extra = judgeTaps([0, 1, 2], [0, 0.5, 1, 2]);
    expect(extra).toMatchObject({ ok: false, extra: [0.5] });
    expect(tapScore(missed)).toBe('4/5+0');
    expect(readTapScore(tapScore(extra))).toEqual({ met: 3, notes: 3, extra: 1 });
  });

  it('takes a finger bouncing for one tap, and no taps for none', () => {
    expect(judgeTaps([0, 1], [0, 0.03, 1]).ok).toBe(true);
    expect(judgeTaps(NOTES, [])).toMatchObject({ ok: false, extra: [], lag: 0 });
  });

  it('tells a swung line from the same line played straight', () => {
    const straight = [0, 0.5, 1, 1.5, 2];
    const swung = [0, 0.667, 1, 1.667, 2];
    // Without a rival, the steady delay would hide the difference.
    expect(judgeTaps(swung, straight).ok).toBe(true);
    expect(judgeTaps(swung, straight, straight).ok).toBe(false);
    expect(judgeTaps(straight, swung, swung).ok).toBe(false);
    expect(judgeTaps(swung, [0.03, 0.7, 1.0, 1.65, 2.04], straight).ok).toBe(true);
  });

  it('gives one long note a window of its own', () => {
    expect(judgeTaps([0], [0.1]).ok).toBe(true);
    expect(judgeTaps([0], [0.4]).ok).toBe(false);
  });
});
