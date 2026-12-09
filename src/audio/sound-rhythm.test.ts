import { beforeEach, describe, expect, it } from 'vitest';

// A stand-in for Web Audio that records what is scheduled. The module keeps
// one context for the page, so it is installed before the module is loaded.
type Call = [string, ...number[]];
class FakeParam {
  value = 1;
  calls: Call[] = [];
  setValueAtTime(value: number, at: number) { this.calls.push(['set', value, at]); }
  exponentialRampToValueAtTime(value: number, at: number) { this.calls.push(['ramp', value, at]); }
  linearRampToValueAtTime(value: number, at: number) { this.calls.push(['linear', value, at]); }
  setTargetAtTime(value: number, at: number, constant: number) { this.calls.push(['target', value, at, constant]); }
  cancelScheduledValues(at: number) { this.calls.push(['cancel', at]); }
}
interface FakeNode { gain: FakeParam; out?: FakeNode | object; connect: (node: FakeNode | object) => FakeNode | object }
interface FakeSource { buffer: { length: number } | null; started?: number; stopped?: number; amp?: FakeNode }
class FakeContext {
  static last: FakeContext;
  now = 1;
  sampleRate = 8000;
  state = 'running';
  destination = {};
  sources: FakeSource[] = [];
  buffersMade = 0;
  /** How many buffers existed each time the start time was read. */
  buffersAtRead: number[] = [];
  constructor() { FakeContext.last = this; }
  get currentTime() { this.buffersAtRead.push(this.buffersMade); return this.now; }
  createBuffer(_channels: number, length: number) {
    this.buffersMade++;
    return { length, getChannelData: () => new Float32Array(length) };
  }
  createBufferSource() {
    const source: FakeSource & Record<string, unknown> = {
      buffer: null,
      connect: (amp: FakeNode) => { source.amp = amp; return amp; },
      start(at: number) { source.started = at; },
      stop(at: number) {
        if (source.started === undefined) throw new Error('stop before start');
        source.stopped = at;
      },
    };
    this.sources.push(source);
    return source;
  }
  createGain(): FakeNode {
    const node: FakeNode = { gain: new FakeParam(), connect: target => { node.out = target; return target; } };
    return node;
  }
}
(window as unknown as { AudioContext: unknown }).AudioContext = FakeContext;
const { playEffect, playNotes, playTimed, stopPlayback, midiToFrequency } = await import('./sound');

const fake = () => FakeContext.last;
// The playback gain node a source plays through: source → its own gain → the playback's gain → speakers.
const master = (s: FakeSource) => s.amp!.out as FakeNode;

describe('rhythmic playback', () => {
  beforeEach(() => {
    stopPlayback();
    playEffect('correct'); // creates the context on first use
    fake().sources = [];
    fake().now = 1;
  });

  it('holds each note for its length and then stops it, so a rest after it is silent', () => {
    playTimed([{ midi: 52, start: 0, length: 0.75 }, { midi: 55, start: 1.5, length: 2.25 }]);
    const [first, second] = fake().sources;
    expect(first.started).toBeCloseTo(1.05);
    expect(second.started).toBeCloseTo(2.55);
    expect(first.stopped!).toBeGreaterThan(1.05 + 0.75 - 0.05);
    expect(first.stopped!).toBeLessThan(1.05 + 0.75 + 0.07);
    expect(first.stopped!).toBeLessThan(second.started!);
    expect(second.stopped!).toBeCloseTo(2.55 + 2.25 + 0.06, 1);
    expect(second.buffer!.length / 8000).toBeGreaterThanOrEqual(2.25);
    expect(second.amp!.gain.calls.map(c => c[0])).toEqual(['set', 'set', 'target']);
    // Every pluck of one playback goes through one gain node.
    expect(master(first)).toBe(master(second));
  });

  it('builds every buffer before it reads the start time', () => {
    const reads = fake().buffersAtRead.length;
    playTimed([{ midi: 61, start: 0, length: 3.1 }, { midi: 62, start: 0.5, length: 3.3 }], [{ start: 0, level: 2 }]);
    const made = fake().buffersMade;
    // The start time is read after the last new buffer was made.
    expect(fake().buffersAtRead.slice(reads)[0]).toBe(made);
  });

  it('stops a playback at once when asked, and a second Listen stops the first', () => {
    const stop = playTimed([{ midi: 52, start: 0, length: 1 }, { midi: 55, start: 2, length: 1 }], [{ start: 0, level: 2 }]);
    const firstSources = [...fake().sources];
    fake().now = 1.5;
    playTimed([{ midi: 60, start: 0, length: 1 }]);
    // The first playback fades out within a few hundredths of a second, its later notes included.
    for (const s of firstSources) expect(s.stopped).toBeCloseTo(1.54);
    expect(master(firstSources[0]).gain.calls).toEqual([['cancel', 1.5], ['set', 1, 1.5], ['linear', 0, 1.53]]);
    const second = fake().sources[firstSources.length];
    expect(second.stopped).toBeCloseTo(1.55 + 1 - 0.03 + 0.09);
    // Its stop function no longer does anything once it is stopped.
    stop();
    expect(master(firstSources[0]).gain.calls).toHaveLength(3);
    // stopPlayback stops whatever is playing.
    fake().now = 2;
    stopPlayback();
    expect(second.stopped).toBeCloseTo(2.04);
  });

  it('lets plain Listen notes replace a rhythm too, but leaves answer sounds alone', () => {
    playTimed([{ midi: 52, start: 0, length: 2 }]);
    const rhythm = fake().sources[0];
    playEffect('wrong');
    expect(rhythm.stopped).toBeCloseTo(1.05 + 2 - 0.03 + 0.09);
    playNotes([40, 45], { spacing: 0.5 });
    expect(rhythm.stopped).toBeCloseTo(1.04);
  });

  it('clicks each count softly and high, louder on main beats and loudest on the first', () => {
    playTimed([], [{ start: 0, level: 2 }, { start: 0.25, level: 0 }, { start: 0.75, level: 1 }]);
    const [first, soft, beat] = fake().sources;
    expect(first.started).toBeCloseTo(1.05);
    expect(beat.started).toBeCloseTo(1.8);
    const level = (s: FakeSource) => s.amp!.gain.calls[0][1];
    expect(level(first)).toBeGreaterThan(level(beat));
    expect(level(beat)).toBeGreaterThan(level(soft));
    expect(level(first)).toBeLessThan(0.25);
    expect(first.stopped! - first.started!).toBeLessThan(0.2);
    expect(midiToFrequency(96)).toBeGreaterThan(2000);
  });

  it('leaves the plain plucks of chords and arpeggios as they were', () => {
    playNotes([40, 45], { spacing: 0.5 });
    const [low, next] = fake().sources;
    expect(low.started).toBeCloseTo(1.01);
    expect(next.started).toBeCloseTo(1.51);
    expect(low.stopped).toBeUndefined();
    expect(low.buffer!.length).toBe(Math.round(8000 * 1.2));
    expect(low.amp!.gain.calls).toEqual([['set', 0.25, low.started], ['ramp', 0.001, low.started! + 1.2]]);
  });
});
