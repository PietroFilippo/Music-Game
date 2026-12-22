import { audioContext, claimPlayback, CLICK, CLICKS, pluck, pluckBuffer } from './sound';

// Playback that repeats and changes tempo while it sounds: the practice
// section's patterns and its metronome. Listen (sound.ts) schedules a whole
// phrase at once; here a timer schedules a moment ahead of the audio clock, so
// the time is the clock's and a change of tempo is heard at the next note.
// Time is counted in ticks, as in the timing model.

export interface LoopVoice {
  tick: number;
  /** How long it sounds, in ticks. */
  ticks: number;
  midi: number;
  gain: number;
  /** An open sound, one muted with the palm, or only the click of the pick on a muted string. */
  tone: 'open' | 'mute' | 'dead';
  /** Seconds after its tick, for the strings of a strum. */
  delay?: number;
  /** Changes of pitch while it sounds: where they start, in ticks from the note's, and how far from its fret they arrive. */
  bends?: { tick: number; semitones: number }[];
  vibrato?: boolean;
}

export interface LoopClick { tick: number; level: 0 | 1 | 2 }

export interface LoopPlan {
  /** Ticks in a beat of the tempo, and in one lap. */
  beat: number;
  length: number;
  voices: LoopVoice[];
  clicks: LoopClick[];
  /** Clicks before the first lap. */
  countIn: { length: number; clicks: LoopClick[] };
}

export interface LoopOptions {
  /** Beats a minute. */
  tempo: number;
  /** Times through; endless without it. */
  laps?: number;
  /** Whether the notes are heard, or the clicks alone. */
  notes?: boolean;
  countIn?: boolean;
  onEnd?: (end: LoopEnd) => void;
}

/** How a playback ended: after its last lap or stopped before it, and the whole laps it played. */
export interface LoopEnd { finished: boolean; laps: number }

export interface LoopPosition {
  /** Ticks into the lap; negative while counting in. */
  tick: number;
  /** From 0. */
  lap: number;
}

export interface LoopHandle {
  stop: () => void;
  setTempo: (tempo: number) => void;
  setNotes: (on: boolean) => void;
  /** Where the sound is now, or null once it has stopped. */
  position: () => LoopPosition | null;
}

/** How far ahead of the clock notes are scheduled, in seconds. A hidden page's timers run about once a second. */
const AHEAD = 0.15;
const AHEAD_HIDDEN = 1.6;
const EVERY = 40;
/** Practice clicks are heard over a guitar, so they are louder than Listen's. */
const CLICK_GAIN = 3;
/** How each tone is plucked: the string's damping, the longest it sounds in seconds, and its level. */
const TONES: Record<LoopVoice['tone'], { damping: number; hold: number; gain: number }> = {
  open: { damping: 0.996, hold: Infinity, gain: 1 },
  mute: { damping: 0.972, hold: 0.24, gain: 1.4 },
  dead: { damping: 0.75, hold: 0.06, gain: 1.5 },
};
/** The longest a change of pitch takes to arrive, in seconds. */
const GLIDE = 0.14;
/** Buffers of notes that change pitch are read faster, so they are made longer. */
const BENT = 1.3;

const ratio = (semitones: number) => 2 ** (semitones / 12);

/** Starts a plan; null where there is no audio. It replaces whatever Listen is playing. */
export function startLoop(plan: LoopPlan, { tempo, laps, notes = true, countIn = true, onEnd }: LoopOptions): LoopHandle | null {
  const ctx = audioContext();
  if (!ctx) return null;
  const secondsPerTick = (bpm: number) => 60 / (bpm * plan.beat);
  const lead = countIn ? plan.countIn.length : 0;
  const endTick = laps === undefined ? Infinity : laps * plan.length;

  type Item = { tick: number; click?: LoopClick; voice?: LoopVoice };
  const lap: Item[] = [
    ...plan.clicks.map(click => ({ tick: click.tick, click })),
    ...plan.voices.map(voice => ({ tick: voice.tick, voice })),
  ].sort((a, b) => a.tick - b.tick);
  function* sequence(): Generator<Item, undefined> {
    if (countIn) for (const click of plan.countIn.clicks) yield { tick: click.tick - lead, click };
    for (let n = 0; laps === undefined || n < laps; n++) for (const item of lap) yield { ...item, tick: n * plan.length + item.tick };
  }
  const items = sequence();
  let next = items.next().value;

  const holdOf = (voice: LoopVoice, rate: number) => {
    const hold = Math.min(voice.ticks * rate, TONES[voice.tone].hold);
    return { hold, buffer: pluckBuffer(ctx, voice.midi, TONES[voice.tone].damping, voice.bends || voice.vibrato ? hold * BENT : hold) };
  };
  // Synthesizing the first plucks takes a while on slow phones: done before the start is read.
  if (notes) plan.voices.forEach(voice => holdOf(voice, secondsPerTick(tempo)));
  for (const { midi } of Object.values(CLICKS)) pluckBuffer(ctx, midi, CLICK.damping, CLICK.length);

  const out = ctx.createGain();
  out.connect(ctx.destination);
  // Where the tempo last changed: the time of a tick follows from it. The one before still holds for what has not sounded yet.
  let anchor = { time: ctx.currentTime + 0.1, tick: -lead, rate: secondsPerTick(tempo) };
  let before = anchor;
  let scheduled = anchor.time;
  const timeOf = (tick: number) => anchor.time + (tick - anchor.tick) * anchor.rate;
  let playing: { source: AudioBufferSourceNode; ends: number }[] = [];

  const sound = (item: Item, at: number) => {
    if (item.click) {
      const { midi, gain } = CLICKS[item.click.level];
      const source = pluck(ctx, out, pluckBuffer(ctx, midi, CLICK.damping, CLICK.length), at, gain * CLICK_GAIN, CLICK.length);
      playing.push({ source, ends: at + 1 });
    }
    if (item.voice && notes) {
      const { voice } = item;
      const { hold, buffer } = holdOf(voice, anchor.rate);
      const start = at + (voice.delay ?? 0);
      const source = pluck(ctx, out, buffer, start, voice.gain * TONES[voice.tone].gain, hold);
      let from = 0;
      for (const bend of voice.bends ?? []) {
        const begins = start + bend.tick * anchor.rate;
        source.playbackRate.setValueAtTime(ratio(from), begins);
        source.playbackRate.linearRampToValueAtTime(ratio(bend.semitones), begins + Math.min(GLIDE, voice.ticks * anchor.rate / 3));
        from = bend.semitones;
      }
      if (voice.vibrato) {
        // A slow vibrato that starts once the note has been heard still.
        for (let t = 0.3; t + 0.2 < hold; t += 0.2) {
          source.playbackRate.setValueAtTime(ratio(from), start + t);
          source.playbackRate.linearRampToValueAtTime(ratio(from + 0.35), start + t + 0.1);
          source.playbackRate.linearRampToValueAtTime(ratio(from), start + t + 0.2);
        }
      }
      playing.push({ source, ends: start + hold + 1 });
    }
  };

  let stopped = false;
  // The moment being heard: the clock runs ahead of the speakers, by a lot over Bluetooth.
  const heard = () => {
    const now = ctx.currentTime - (ctx.outputLatency || 0);
    const { time, tick, rate } = now >= anchor.time ? anchor : before;
    return Math.min(endTick, tick + (now - time) / rate);
  };
  const finish = (finished: boolean) => {
    if (stopped) return;
    stopped = true;
    const played = finished ? laps! : Math.max(0, Math.floor(heard() / plan.length));
    window.clearInterval(timer);
    release();
    const now = ctx.currentTime;
    out.gain.cancelScheduledValues(now);
    out.gain.setValueAtTime(out.gain.value, now);
    out.gain.linearRampToValueAtTime(0, now + (finished ? 0.25 : 0.03));
    for (const { source, ends } of playing) {
      if (ends < now) continue;
      try { source.stop(now + 0.3); } catch { /* already stopped */ }
    }
    onEnd?.({ finished, laps: played });
  };
  const pump = () => {
    const now = ctx.currentTime;
    const horizon = now + (document.hidden ? AHEAD_HIDDEN : AHEAD);
    while (next && timeOf(next.tick) < horizon) {
      const at = timeOf(next.tick);
      // After a stall (a computer waking up), what is late is left out instead of sounding all at once.
      if (at > now - 0.05) sound(next, Math.max(at, now));
      next = items.next().value;
    }
    scheduled = Math.max(scheduled, horizon);
    playing = playing.filter(p => p.ends > now);
    if (now >= timeOf(endTick)) finish(true);
  };
  const release = claimPlayback(() => finish(false));
  const timer = window.setInterval(pump, EVERY);
  pump();

  return {
    stop: () => finish(false),
    setTempo: bpm => {
      const rate = secondsPerTick(bpm);
      if (stopped || rate === anchor.rate) return;
      // What is already scheduled keeps its time: the new tempo starts right after it.
      const from = Math.max(scheduled, anchor.time);
      before = anchor;
      anchor = { time: from, tick: anchor.tick + (from - anchor.time) / anchor.rate, rate };
    },
    setNotes: on => { notes = on; },
    position: () => {
      if (stopped) return null;
      const at = heard();
      if (at < 0) return { tick: Math.max(-lead, at), lap: 0 };
      const n = Math.min(Math.floor(at / plan.length), laps === undefined ? Infinity : laps - 1);
      return { tick: at - n * plan.length, lap: n };
    },
  };
}
