// Feedback sounds synthesized in the browser as plucked strings
// (Karplus–Strong), so the app ships no audio files. The same pluck can strum
// chords when later modules need them.

export type SoundEffect = 'correct' | 'wrong' | 'complete';

interface Pattern {
  notes: number[]; // MIDI numbers, played in order
  spacing: number; // seconds between notes
  damping: number; // lower values mute the string sooner
  gain: number;
}

const EFFECTS: Record<SoundEffect, Pattern> = {
  // A quick upward strum of E major (E4 G♯4 B4).
  correct: { notes: [64, 68, 71], spacing: 0.03, damping: 0.996, gain: 0.18 },
  // Two muted low notes stepping down (F3 to E3).
  wrong: { notes: [53, 52], spacing: 0.12, damping: 0.97, gain: 0.3 },
  // An E major arpeggio across the strings.
  complete: { notes: [52, 59, 64, 68, 71, 76], spacing: 0.08, damping: 0.997, gain: 0.16 },
};

const SECONDS = 1.2;

let context: AudioContext | null | undefined;
const buffers = new Map<string, AudioBuffer>();

function audioContext(): AudioContext | null {
  if (context === undefined) {
    const Context = window.AudioContext
      ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    try {
      context = Context ? new Context() : null;
    } catch {
      context = null;
    }
  }
  if (context?.state === 'suspended') void context.resume().catch(() => {});
  return context;
}

export function midiToFrequency(midi: number): number {
  return 440 * 2 ** ((midi - 69) / 12);
}

// A noise burst circulating through a short averaging delay line decays like a plucked string.
// The loop delays by whole samples, half a sample in the averaging filter, and
// a fraction of a sample in an allpass filter, so the pitch is exact instead of
// rounded to a whole-sample period: the tuner's reference tones must be in tune.
export function pluckSamples(frequency: number, sampleRate: number, seconds: number, damping: number): Float32Array {
  const out = new Float32Array(Math.round(sampleRate * seconds));
  const loop = sampleRate / frequency - 0.5;
  // Keep the fractional part in [0.5, 1.5) so the allpass coefficient stays small.
  const period = Math.max(2, Math.floor(loop - 0.5));
  const fraction = loop - period;
  const coefficient = (1 - fraction) / (1 + fraction);
  let previous = 0;
  let allpassIn = 0;
  let allpassOut = 0;
  for (let i = 0; i < out.length; i++) {
    let excitation = 0;
    if (i < period) {
      const noise = Math.random() * 2 - 1;
      excitation = (noise + previous) / 2; // a softer attack than raw noise
      previous = noise;
    }
    const delayed = i >= period ? out[i - period] : 0;
    const before = i > period ? out[i - period - 1] : 0;
    const averaged = damping * 0.5 * (delayed + before);
    allpassOut = coefficient * averaged + allpassIn - coefficient * allpassOut;
    allpassIn = averaged;
    out[i] = excitation + allpassOut;
  }
  return out;
}

// A held note's buffer is rounded up to this many seconds, so held notes share buffers.
const HOLD_STEP = 0.25;
// How long a held note takes to stop: quick, so a rest after it is heard as silence.
const RELEASE = 0.03;

// One pluck at `at`. Without `hold` it rings out over SECONDS, as feedback
// sounds and chords always have; with `hold` it sounds for that many seconds
// (its written length) and then stops.
function pluck(ctx: AudioContext, midi: number, at: number, damping: number, gain: number, hold?: number) {
  const seconds = hold === undefined ? SECONDS : Math.max(SECONDS, Math.ceil((hold + RELEASE * 4) / HOLD_STEP) * HOLD_STEP);
  const key = hold === undefined ? `${midi}:${damping}` : `${midi}:${damping}:${seconds}`;
  let buffer = buffers.get(key);
  if (!buffer) {
    buffer = ctx.createBuffer(1, Math.round(ctx.sampleRate * seconds), ctx.sampleRate);
    buffer.getChannelData(0).set(pluckSamples(midiToFrequency(midi), ctx.sampleRate, seconds, damping));
    buffers.set(key, buffer);
  }
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  const amp = ctx.createGain();
  amp.gain.setValueAtTime(gain, at);
  if (hold === undefined) amp.gain.exponentialRampToValueAtTime(0.001, at + SECONDS);
  source.connect(amp).connect(ctx.destination);
  source.start(at);
  if (hold !== undefined) {
    const end = at + Math.max(0.05, hold - RELEASE);
    amp.gain.setValueAtTime(gain, end);
    amp.gain.setTargetAtTime(0, end, RELEASE / 3);
    source.stop(end + RELEASE * 3);
  }
}

// Pluck MIDI notes in order: one note, a strummed chord or an arpeggio.
export function playNotes(notes: number[], { spacing = 0, damping = 0.996, gain = 0.25 } = {}): void {
  const ctx = audioContext();
  if (!ctx) return;
  const start = ctx.currentTime + 0.01;
  notes.forEach((midi, i) => pluck(ctx, midi, start + i * spacing, damping, gain));
}

/** A note placed in time, in seconds from the start. */
export interface TimedSound {
  midi: number;
  start: number;
  length: number;
}

// The click on each count: a short, quiet, high pluck, a little higher and louder on a measure's first count.
const CLICK = { midi: 96, accentMidi: 101, damping: 0.9, gain: 0.06, accentGain: 0.1, length: 0.05 };

/**
 * Plays notes in rhythm: each plucked at its start and held for its length,
 * so a rest after it is silent. `clicks` adds a soft click on each count.
 */
export function playTimed(notes: TimedSound[], clicks: { start: number; accent: boolean }[] = [], { damping = 0.996, gain = 0.25 } = {}): void {
  const ctx = audioContext();
  if (!ctx) return;
  const start = ctx.currentTime + 0.05;
  notes.forEach(n => pluck(ctx, n.midi, start + n.start, damping, gain, n.length));
  clicks.forEach(c => pluck(ctx, c.accent ? CLICK.accentMidi : CLICK.midi, start + c.start, CLICK.damping,
    c.accent ? CLICK.accentGain : CLICK.gain, CLICK.length));
}

export function playEffect(effect: SoundEffect): void {
  playNotes(EFFECTS[effect].notes, EFFECTS[effect]);
}
