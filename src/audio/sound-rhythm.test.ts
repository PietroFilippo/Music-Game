import { beforeEach, describe, expect, it } from 'vitest';

// A stand-in for Web Audio that records what is scheduled. The module keeps
// one context for the page, so it is installed before the module is loaded.
// The tests check what is heard (when sound starts, stops and fades), not the
// gains and release times chosen to get there.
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
/** The level a pluck starts at. */
const level = (s: FakeSource) => s.amp!.gain.calls[0][1];
/** When a gain is brought to silence (0, or nearly), if it is. */
const silencedAt = (param: FakeParam) => param.calls.find(([kind, value]) => kind !== 'cancel' && kind !== 'set' && value <= 0.01)?.[2];
const near = (actual: number | undefined, expected: number, within = 0.1) => {
  expect(actual).toBeDefined();
  expect(Math.abs(actual! - expected)).toBeLessThan(within);
};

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
    // Each starts a moment after "now", at its place in the rhythm.
    near(first.started, 1, 0.1);
    near(second.started! - first.started!, 1.5, 0.001);
    // Each falls silent at its written end, so the rest between them is silent.
    near(first.stopped, first.started! + 0.75);
    near(silencedAt(first.amp!.gain), first.started! + 0.75);
    expect(first.stopped!).toBeLessThan(second.started!);
    near(second.stopped, second.started! + 2.25);
    // A long note sounds through its whole length.
    expect(second.buffer!.length / 8000).toBeGreaterThanOrEqual(2.25);
    // Every pluck of one playback goes through one gain node.
    expect(master(first)).toBe(master(second));
  });

  it('builds every buffer before it reads the start time', () => {
    const reads = fake().buffersAtRead.length;
    playTimed([{ midi: 61, start: 0, length: 3.1 }, { midi: 62, start: 0.5, length: 3.3 }], [{ start: 0, level: 2 }]);
    expect(fake().buffersAtRead.slice(reads)[0]).toBe(fake().buffersMade);
  });

  it('stops a playback at once when asked, and a second Listen stops the first', () => {
    const stop = playTimed([{ midi: 52, start: 0, length: 1 }, { midi: 55, start: 2, length: 1 }], [{ start: 0, level: 2 }]);
    const firstSources = [...fake().sources];
    fake().now = 1.5;
    playTimed([{ midi: 60, start: 0, length: 1 }]);
    // The first playback falls silent within a few hundredths of a second, its later notes included.
    for (const s of firstSources) near(s.stopped, 1.5, 0.06);
    near(silencedAt(master(firstSources[0]).gain), 1.5, 0.06);
    const second = fake().sources[firstSources.length];
    near(second.stopped, second.started! + 1);
    // Its stop function no longer does anything once it is stopped.
    const calls = master(firstSources[0]).gain.calls.length;
    stop();
    expect(master(firstSources[0]).gain.calls).toHaveLength(calls);
    // stopPlayback stops whatever is playing.
    fake().now = 2;
    stopPlayback();
    near(second.stopped, 2, 0.06);
  });

  it('lets plain Listen notes replace a rhythm too, but leaves answer sounds alone', () => {
    playTimed([{ midi: 52, start: 0, length: 2 }]);
    const rhythm = fake().sources[0];
    playEffect('wrong');
    near(rhythm.stopped, rhythm.started! + 2);
    playNotes([40, 45], { spacing: 0.5 });
    near(rhythm.stopped, 1, 0.06);
  });

  it('lets the tuner’s reference tones ring together, without stopping Listen either', () => {
    playTimed([{ midi: 52, start: 0, length: 2 }]);
    const rhythm = fake().sources[0];
    playNotes([40], { exclusive: false });
    fake().now = 1.4;
    playNotes([45], { exclusive: false });
    const [low, next] = fake().sources.slice(1);
    expect(low.stopped).toBeUndefined();
    expect(next.stopped).toBeUndefined();
    near(rhythm.stopped, rhythm.started! + 2);
    // A Listen afterwards stops the rhythm, not the reference tones.
    playNotes([60]);
    expect(low.stopped).toBeUndefined();
    near(rhythm.stopped, 1.4, 0.06);
  });

  it('clicks each count softly and high, louder on main beats and loudest on the first', () => {
    playTimed([{ midi: 52, start: 0, length: 1 }], [{ start: 0, level: 2 }, { start: 0.25, level: 0 }, { start: 0.75, level: 1 }]);
    const [note, first, soft, beat] = fake().sources;
    near(beat.started! - first.started!, 0.75, 0.001);
    expect(level(first)).toBeGreaterThan(level(beat));
    expect(level(beat)).toBeGreaterThan(level(soft));
    // Quieter than the notes, and short.
    expect(level(first)).toBeLessThan(level(note));
    expect(first.stopped! - first.started!).toBeLessThan(0.2);
    expect(midiToFrequency(96)).toBeGreaterThan(2000);
  });

  it('lets the plain plucks of chords and arpeggios ring out as before', () => {
    playNotes([40, 45], { spacing: 0.5 });
    const [low, next] = fake().sources;
    near(next.started! - low.started!, 0.5, 0.001);
    // Never cut off: each fades away by itself over about a second.
    expect(low.stopped).toBeUndefined();
    const fade = silencedAt(low.amp!.gain)!;
    expect(fade - low.started!).toBeGreaterThan(0.8);
    expect(fade - low.started!).toBeLessThan(2);
  });
});
