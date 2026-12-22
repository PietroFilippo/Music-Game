import type { TimedClick, TimedNote } from '../music/timing';

// Feedback sounds synthesized in the browser as plucked strings
// (Karplus–Strong), so the app ships no audio files. The same pluck can strum
// chords when later modules need them.

export type SoundEffect = 'correct' | 'wrong' | 'complete' | 'next';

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
  // Two high notes, a fourth up, for a player who is looking at the guitar: a session moves on.
  next: { notes: [76, 81], spacing: 0.16, damping: 0.997, gain: 0.22 },
};

const SECONDS = 1.2;
// Plucks kept ready. A held one takes up to about 1 MB, and rhythm questions use
// many pitches and lengths, so the least recently used go first.
const MAX_BUFFERS = 48;

let context: AudioContext | null | undefined;
const buffers = new Map<string, AudioBuffer>();

/** The page's one audio context, awake; null where there is no Web Audio. */
export function audioContext(): AudioContext | null {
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

// The samples of one pluck, cached: without `hold` it rings for SECONDS, as
// feedback sounds and chords always have; a held note's buffer lasts at least
// its length, rounded up so held notes share buffers.
export function pluckBuffer(ctx: AudioContext, midi: number, damping: number, hold?: number): AudioBuffer {
  const seconds = hold === undefined ? SECONDS : Math.max(SECONDS, Math.ceil((hold + RELEASE * 4) / HOLD_STEP) * HOLD_STEP);
  const key = hold === undefined ? `${midi}:${damping}` : `${midi}:${damping}:${seconds}`;
  let buffer = buffers.get(key);
  if (!buffer) {
    buffer = ctx.createBuffer(1, Math.round(ctx.sampleRate * seconds), ctx.sampleRate);
    buffer.getChannelData(0).set(pluckSamples(midiToFrequency(midi), ctx.sampleRate, seconds, damping));
  }
  // Set again so the map's order is the order of use.
  buffers.delete(key);
  buffers.set(key, buffer);
  if (buffers.size > MAX_BUFFERS) buffers.delete(buffers.keys().next().value!);
  return buffer;
}

// One pluck of `buffer` at `at` into `out`. Without `hold` it fades out over
// SECONDS; with `hold` it sounds for that many seconds (its written length)
// and then stops, so a rest after it is silent.
export function pluck(ctx: AudioContext, out: AudioNode, buffer: AudioBuffer, at: number, gain: number, hold?: number): AudioBufferSourceNode {
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  const amp = ctx.createGain();
  amp.gain.setValueAtTime(gain, at);
  if (hold === undefined) amp.gain.exponentialRampToValueAtTime(0.001, at + SECONDS);
  source.connect(amp).connect(out);
  source.start(at);
  if (hold !== undefined) {
    const end = at + Math.max(0.05, hold - RELEASE);
    amp.gain.setValueAtTime(gain, end);
    amp.gain.setTargetAtTime(0, end, RELEASE / 3);
    source.stop(end + RELEASE * 3);
  }
  return source;
}

interface Pluck { midi: number; at: number; gain: number; damping: number; hold?: number }

/** Stops a playback: silent within a few hundredths of a second. Calling it again does nothing. */
export type StopPlayback = () => void;

// The Listen playback sounding now. A new one stops it first, so two never
// overlap; HearButton and the quiz stop it when they go away.
let current: { stop: StopPlayback } | null = null;

/** Stops whatever Listen is playing. */
export function stopPlayback(): void {
  current?.stop();
}

/** Makes a playback made elsewhere (audio/loop.ts) the one that sounds now. Returns a function to call once it has stopped. */
export function claimPlayback(stop: StopPlayback): () => void {
  stopPlayback();
  const playback = { stop };
  current = playback;
  return () => { if (current === playback) current = null; };
}

// Schedules plucks through one gain node, so the whole playback can be stopped.
// Every buffer is built before the start time is read: synthesizing them
// takes a while on slow phones, and the schedule must not start late.
function play(plucks: Pluck[], lead: number, listen: boolean): StopPlayback {
  if (listen) stopPlayback();
  const ctx = audioContext();
  if (!ctx) return () => {};
  const buffers = plucks.map(p => pluckBuffer(ctx, p.midi, p.damping, p.hold));
  const out = ctx.createGain();
  out.connect(ctx.destination);
  const start = ctx.currentTime + lead;
  const sources = plucks.map((p, i) => pluck(ctx, out, buffers[i], start + p.at, p.gain, p.hold));
  let stopped = false;
  const playback = {
    stop: () => {
      if (stopped) return;
      stopped = true;
      if (current === playback) current = null;
      const now = ctx.currentTime;
      out.gain.cancelScheduledValues(now);
      out.gain.setValueAtTime(out.gain.value, now);
      out.gain.linearRampToValueAtTime(0, now + 0.03);
      for (const source of sources) {
        try { source.stop(now + 0.04); } catch { /* already stopped */ }
      }
    },
  };
  if (listen) current = playback;
  return playback.stop;
}

/**
 * Plucks MIDI notes in order: one note, a strummed chord or an arpeggio.
 * Returns a stop function. As a Listen playback (`exclusive`, the default) it
 * stops the one before; the tuner's reference tones pass false, so tapping
 * one string after another lets both ring.
 */
export function playNotes(notes: number[], { spacing = 0, damping = 0.996, gain = 0.25, exclusive = true } = {}): StopPlayback {
  return play(notes.map((midi, i) => ({ midi, at: i * spacing, gain, damping })), 0.01, exclusive);
}

// The click on each count: a short, quiet, high pluck, louder on main beats and higher on a measure's first count.
export const CLICKS: Record<0 | 1 | 2, { midi: number; gain: number }> = {
  0: { midi: 96, gain: 0.035 },
  1: { midi: 96, gain: 0.065 },
  2: { midi: 101, gain: 0.1 },
};
export const CLICK = { damping: 0.9, length: 0.05 };

/**
 * Plays notes in rhythm for Listen: each plucked at its start and held for its
 * length (seconds), so rests are silent, with a soft click on each count.
 * Returns a stop function; a new playback stops this one.
 */
export function playTimed(notes: TimedNote[], clicks: TimedClick[] = [], { damping = 0.996, gain = 0.25 } = {}): StopPlayback {
  return play([
    ...notes.map(n => ({ midi: n.midi, at: n.start, gain, damping, hold: n.length })),
    ...clicks.map(c => ({ midi: CLICKS[c.level].midi, at: c.start, gain: CLICKS[c.level].gain, damping: CLICK.damping, hold: CLICK.length })),
  ], 0.05, true);
}

// Sound effects for answers play over whatever Listen is playing, and are not stopped with it.
export function playEffect(effect: SoundEffect): void {
  const { notes, spacing, damping, gain } = EFFECTS[effect];
  play(notes.map((midi, i) => ({ midi, at: i * spacing, gain, damping })), 0.01, false);
}
