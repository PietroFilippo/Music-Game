import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { LoopPlan } from './loop';

// Stand-ins for Web Audio with a clock the tests move, recording when each sound starts.
class FakeParam {
  value = 1;
  setValueAtTime() {}
  exponentialRampToValueAtTime() {}
  linearRampToValueAtTime() {}
  setTargetAtTime() {}
  cancelScheduledValues() {}
}
let now = 0;
let latency = 0;
let started: { at: number; stopped: number | null }[] = [];
class FakeContext {
  sampleRate = 8000;
  state = 'running';
  destination = {};
  get currentTime() { return now; }
  get outputLatency() { return latency; }
  createBuffer(_: number, length: number) { return { length, getChannelData: () => new Float32Array(length) }; }
  createGain() { return { gain: new FakeParam(), connect: (to: unknown) => to }; }
  createBufferSource() {
    const entry = { at: 0, stopped: null as number | null };
    return {
      buffer: null, playbackRate: new FakeParam(), connect: (to: unknown) => to,
      start: (at: number) => { entry.at = at; started.push(entry); },
      stop: (at: number) => { entry.stopped = at; },
    };
  }
}
(window as unknown as { AudioContext: unknown }).AudioContext = FakeContext;
const { startLoop } = await import('./loop');
const { playNotes, stopPlayback } = await import('./sound');

/** Two beats: a click on each and a note on the second. */
const PLAN: LoopPlan = {
  beat: 48, length: 96,
  clicks: [{ tick: 0, level: 2 }, { tick: 48, level: 1 }],
  voices: [{ tick: 48, ticks: 48, midi: 60, gain: 0.2, tone: 'open' }],
  countIn: { length: 96, clicks: [{ tick: 0, level: 2 }, { tick: 48, level: 1 }] },
};
/** Lets time pass, the audio clock and the timers together. */
const pass = (seconds: number) => {
  for (let i = 0; i < Math.round(seconds * 100); i++) {
    now += 0.01;
    vi.advanceTimersByTime(10);
  }
};
const times = () => started.map(s => Number((s.at - 0.1).toFixed(2)));

describe('the loop player', () => {
  beforeEach(() => { vi.useFakeTimers(); now = 0; latency = 0; started = []; });
  afterEach(() => { stopPlayback(); vi.useRealTimers(); });

  it('counts in, goes round and ends by itself', () => {
    const onEnd = vi.fn();
    const loop = startLoop(PLAN, { tempo: 60, laps: 2, onEnd })!;
    expect(loop.position()!.tick).toBe(-96);
    pass(3.1);
    expect(loop.position()).toMatchObject({ lap: 0 });
    expect(loop.position()!.tick).toBeCloseTo(48, 0);
    pass(2);
    expect(loop.position()).toMatchObject({ lap: 1 });
    expect(onEnd).not.toHaveBeenCalled();
    pass(1.1);
    expect(onEnd).toHaveBeenCalledExactlyOnceWith({ finished: true, laps: 2, seconds: expect.closeTo(4, 1), tempo: 60 });
    expect(loop.position()).toBeNull();
    // Two clicks to count in, then a click, and a click with a note, twice.
    expect(times()).toEqual([0, 1, 2, 3, 3, 4, 5, 5]);
  });

  it('plays the clicks alone until the notes are asked for', () => {
    const loop = startLoop(PLAN, { tempo: 60, countIn: false, notes: false })!;
    pass(1.9);
    expect(times()).toEqual([0, 1]);
    loop.setNotes(true);
    pass(1.9);
    expect(times()).toEqual([0, 1, 2, 3, 3]);
  });

  it('takes a new tempo from what has not sounded yet, without a jump', () => {
    const loop = startLoop(PLAN, { tempo: 60, countIn: false, notes: false })!;
    pass(1.5);
    const before = loop.position()!.tick;
    loop.setTempo(120);
    expect(loop.position()!.tick).toBeCloseTo(before, 5);
    pass(1.5);
    const at = times();
    expect(at.slice(0, 2)).toEqual([0, 1]);
    // The next click comes sooner than a second later, and from then on they are half a second apart.
    expect(at[2]).toBeGreaterThan(1.5);
    expect(at[2]).toBeLessThan(2);
    expect(at[3] - at[2]).toBeCloseTo(0.5, 2);
  });

  it('stops at once, saying how many times it went round', () => {
    const onEnd = vi.fn();
    const loop = startLoop(PLAN, { tempo: 60, laps: 9, countIn: false, onEnd })!;
    pass(4.5);
    loop.stop();
    loop.stop();
    expect(onEnd).toHaveBeenCalledExactlyOnceWith({ finished: false, laps: 2, seconds: expect.closeTo(4.4, 1), tempo: 60 });
    const count = started.length;
    pass(3);
    expect(started).toHaveLength(count);
  });

  it('never moves back while the tempo is dragged, heard late over Bluetooth', () => {
    latency = 0.25;
    const loop = startLoop(PLAN, { tempo: 60, countIn: false, notes: false })!;
    pass(1);
    let before = loop.position()!.tick;
    for (const tempo of [70, 90, 120, 160, 200, 150, 90]) {
      loop.setTempo(tempo);
      expect(loop.position()!.tick).toBeCloseTo(before, 5);
      pass(0.05);
      const after = loop.position()!.tick;
      expect(after).toBeGreaterThan(before);
      expect(after - before).toBeLessThan(0.05 * 48 * (200 / 60) + 0.1);
      before = after;
    }
  });

  it('ends when its last beat has been heard, not when it was sent', () => {
    latency = 0.3;
    const onEnd = vi.fn();
    startLoop(PLAN, { tempo: 60, laps: 1, countIn: false, onEnd });
    pass(2.3);
    expect(onEnd).not.toHaveBeenCalled();
    pass(0.2);
    expect(onEnd).toHaveBeenCalledOnce();
  });

  it('tells the slowest tempo it was played at, and for how long, without the count-in', () => {
    const onEnd = vi.fn();
    const loop = startLoop(PLAN, { tempo: 60, laps: 3, onEnd })!;
    pass(1);
    loop.setTempo(120);
    pass(1.5);
    loop.setTempo(90);
    pass(0.4);
    loop.setTempo(100);
    while (loop.position()!.lap < 2 || loop.position()!.tick < 90) pass(0.01);
    // Too late to be heard: the end is already on its way.
    loop.setTempo(30);
    pass(1);
    const [{ seconds, ...end }] = onEnd.mock.calls[0];
    expect(end).toEqual({ finished: true, laps: 3, tempo: 90 });
    expect(seconds).toBeGreaterThan(3);
    expect(seconds).toBeLessThan(4);
  });

  it('schedules further ahead as soon as the page is hidden', () => {
    startLoop(PLAN, { tempo: 60, countIn: false, notes: false });
    pass(0.2);
    expect(times()).toEqual([0]);
    const hidden = vi.spyOn(document, 'hidden', 'get').mockReturnValue(true);
    document.dispatchEvent(new Event('visibilitychange'));
    expect(times()).toEqual([0, 1]);
    hidden.mockRestore();
  });

  it('stops after a computer slept, and does not count what nobody heard', () => {
    const onEnd = vi.fn();
    startLoop(PLAN, { tempo: 60, laps: 3, countIn: false, onEnd });
    pass(2.5);
    now += 60;
    vi.advanceTimersByTime(50);
    expect(onEnd).toHaveBeenCalledExactlyOnceWith({ finished: false, laps: 1, seconds: expect.closeTo(3, 1), tempo: 60 });
  });

  it('gives way to another playback', () => {
    const onEnd = vi.fn();
    startLoop(PLAN, { tempo: 60, countIn: false, onEnd });
    pass(0.5);
    playNotes([60]);
    expect(onEnd).toHaveBeenCalledOnce();
  });
});
