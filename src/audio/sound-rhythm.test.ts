import { describe, expect, it } from 'vitest';

// A stand-in for Web Audio that records what is scheduled. The module keeps
// one context for the page, so it is installed before the module is loaded.
type Call = [string, ...number[]];
class FakeParam {
  calls: Call[] = [];
  setValueAtTime(value: number, at: number) { this.calls.push(['set', value, at]); }
  exponentialRampToValueAtTime(value: number, at: number) { this.calls.push(['ramp', value, at]); }
  setTargetAtTime(value: number, at: number, constant: number) { this.calls.push(['target', value, at, constant]); }
}
interface FakeSource { buffer: { length: number } | null; started?: number; stopped?: number; gain?: FakeParam }
class FakeContext {
  static last: FakeContext;
  currentTime = 1;
  sampleRate = 8000;
  state = 'running';
  destination = {};
  sources: FakeSource[] = [];
  constructor() { FakeContext.last = this; }
  createBuffer(_channels: number, length: number) {
    return { length, getChannelData: () => new Float32Array(length) };
  }
  createBufferSource() {
    const source: FakeSource & Record<string, unknown> = {
      buffer: null,
      connect: (gain: { gain: FakeParam }) => { source.gain = gain.gain; return gain; },
      start(at: number) { source.started = at; },
      stop(at: number) {
        if (source.started === undefined) throw new Error('stop before start');
        source.stopped = at;
      },
    };
    this.sources.push(source);
    return source;
  }
  createGain() {
    return { gain: new FakeParam(), connect: (node: unknown) => node };
  }
}
(window as unknown as { AudioContext: unknown }).AudioContext = FakeContext;
const { playNotes, playTimed, midiToFrequency } = await import('./sound');

describe('rhythmic playback', () => {
  it('holds each note for its length and then stops it, so a rest after it is silent', () => {
    playTimed([{ midi: 52, start: 0, length: 0.75 }, { midi: 55, start: 1.5, length: 2.25 }]);
    const [first, second] = FakeContext.last.sources;
    // Scheduled a moment after "now" (1 s), in order.
    expect(first.started).toBeCloseTo(1.05);
    expect(second.started).toBeCloseTo(2.55);
    // Each stops within a few hundredths of a second of its written end: the first before the rest ends.
    expect(first.stopped!).toBeGreaterThan(1.05 + 0.75 - 0.05);
    expect(first.stopped!).toBeLessThan(1.05 + 0.75 + 0.07);
    expect(first.stopped!).toBeLessThan(second.started!);
    expect(second.stopped!).toBeCloseTo(2.55 + 2.25 + 0.06, 1);
    // A long note gets a buffer long enough to ring through its length.
    expect(second.buffer!.length / 8000).toBeGreaterThanOrEqual(2.25);
    // It keeps its level until its end, then fades fast instead of over a fixed 1.2 s.
    expect(second.gain!.calls.map(c => c[0])).toEqual(['set', 'set', 'target']);
  });

  it('clicks each count softly and high, a little louder on the first', () => {
    FakeContext.last.sources = [];
    playTimed([], [{ start: 0, accent: true }, { start: 0.75, accent: false }]);
    const [accent, plain] = FakeContext.last.sources;
    expect(accent.started).toBeCloseTo(1.05);
    expect(plain.started).toBeCloseTo(1.8);
    const level = (s: FakeSource) => s.gain!.calls[0][1];
    expect(level(accent)).toBeGreaterThan(level(plain));
    expect(level(accent)).toBeLessThan(0.25);
    expect(accent.stopped! - accent.started!).toBeLessThan(0.2);
    // Far above the guitar's range (its top fret sounds near 1,300 Hz).
    expect(midiToFrequency(96)).toBeGreaterThan(2000);
  });

  it('leaves the plain plucks of chords and arpeggios as they were', () => {
    FakeContext.last.sources = [];
    playNotes([40, 45], { spacing: 0.5 });
    const [low, next] = FakeContext.last.sources;
    expect(low.started).toBeCloseTo(1.01);
    expect(next.started).toBeCloseTo(1.51);
    expect(low.stopped).toBeUndefined();
    expect(low.buffer!.length).toBe(Math.round(8000 * 1.2));
    expect(low.gain!.calls).toEqual([['set', 0.25, low.started], ['ramp', 0.001, low.started! + 1.2]]);
  });
});
