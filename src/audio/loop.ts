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
  /** An open sound, one that rings on for longer, one muted with the palm, or only the click of the pick on a muted string. */
  tone: 'open' | 'long' | 'mute' | 'dead';
  /** Seconds after its tick, for the strings of a strum. */
  delay?: number;
  /**
   * Changes of pitch while it sounds: where they start, in ticks from the note's, how far from its fret they arrive,
   * and the seconds they take when that is not the time of a bend: a hammer-on is there at once.
   */
  bends?: { tick: number; semitones: number; glide?: number }[];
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
  /** How loud the clicks are: 1 as Listen has them, under the notes; louder by default, to be heard over a guitar. */
  clickGain?: number;
  onEnd?: (end: LoopEnd) => void;
}

/** How a playback ended. */
export interface LoopEnd {
  /** After its last lap, not stopped before it. */
  finished: boolean;
  /** The whole laps it played. */
  laps: number;
  /** How long it played, after the count-in, and the slowest tempo it had in that time. */
  seconds: number;
  tempo: number;
}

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
  long: { damping: 0.9994, hold: Infinity, gain: 1 },
  mute: { damping: 0.972, hold: 0.24, gain: 1.4 },
  dead: { damping: 0.75, hold: 0.06, gain: 1.5 },
};
/** Notes this late, in seconds, mean that nothing was heard for a while: a sleeping computer, a frozen page. */
const STALLED = 1;
/** The longest a change of pitch takes to arrive, in seconds. */
const GLIDE = 0.14;
/** Buffers of notes that change pitch are read faster, so they are made longer. */
const BENT = 1.3;

const ratio = (semitones: number) => 2 ** (semitones / 12);

/** Starts a plan; null where there is no audio. It replaces whatever Listen is playing. */
export function startLoop(plan: LoopPlan, { tempo, laps, notes = true, countIn = true, clickGain = CLICK_GAIN, onEnd }: LoopOptions): LoopHandle | null {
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
  // The tempo from each change on: the time of a tick follows from it. The earlier ones hold for what is still to be heard.
  const tempos = [{ time: ctx.currentTime + 0.1, tick: -lead, tempo, rate: secondsPerTick(tempo) }];
  const newest = () => tempos[tempos.length - 1];
  /** The last change that has come, or the first. */
  const inForce = (come: (change: typeof tempos[number]) => boolean) => {
    let i = tempos.length - 1;
    while (i > 0 && !come(tempos[i])) i--;
    return tempos[i];
  };
  let scheduled = newest().time;
  const timeOf = (tick: number) => {
    const { time, tick: from, rate } = inForce(change => change.tick <= tick);
    return time + (tick - from) * rate;
  };
  let playing: { source: AudioBufferSourceNode; ends: number }[] = [];

  const sound = (item: Item, at: number) => {
    if (item.click) {
      const { midi, gain } = CLICKS[item.click.level];
      const source = pluck(ctx, out, pluckBuffer(ctx, midi, CLICK.damping, CLICK.length), at, gain * clickGain, CLICK.length);
      playing.push({ source, ends: at + 1 });
    }
    if (item.voice && notes) {
      const { voice } = item;
      const { rate } = newest();
      const { hold, buffer } = holdOf(voice, rate);
      const start = at + (voice.delay ?? 0);
      const source = pluck(ctx, out, buffer, start, voice.gain * TONES[voice.tone].gain, hold);
      let from = 0;
      (voice.bends ?? []).forEach((bend, i, bends) => {
        const at = start + bend.tick * rate;
        // One change arrives before the next one starts.
        const room = ((bends[i + 1]?.tick ?? voice.ticks) - bend.tick) * rate;
        source.playbackRate.setValueAtTime(ratio(from), at);
        source.playbackRate.linearRampToValueAtTime(ratio(bend.semitones), at + Math.min(bend.glide ?? GLIDE, room * 0.8, voice.ticks * rate / 3));
        from = bend.semitones;
      });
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
    const { time, tick, rate } = inForce(change => change.time <= now);
    return Math.min(endTick, tick + (now - time) / rate);
  };
  const stalled = () => !!next && ctx.currentTime - timeOf(next.tick) > STALLED;
  const finish = (finished: boolean) => {
    if (stopped) return;
    stopped = true;
    // After a stall, the first thing that was not played is where it ended.
    const last = Math.max(0, stalled() ? next!.tick : heard());
    const during = tempos.filter((change, i) => change.tick < last && (tempos[i + 1]?.tick ?? Infinity) > 0);
    const end = {
      finished,
      laps: finished ? laps! : Math.floor(last / plan.length),
      seconds: timeOf(last) - timeOf(0),
      tempo: during.length ? Math.min(...during.map(change => change.tempo)) : newest().tempo,
    };
    window.clearInterval(timer);
    document.removeEventListener('visibilitychange', pump);
    release();
    const now = ctx.currentTime;
    out.gain.cancelScheduledValues(now);
    out.gain.setValueAtTime(out.gain.value, now);
    out.gain.linearRampToValueAtTime(0, now + (finished ? 0.25 : 0.03));
    for (const { source, ends } of playing) {
      if (ends < now) continue;
      try { source.stop(now + 0.3); } catch { /* already stopped */ }
    }
    onEnd?.(end);
  };
  let waking = false;
  const pump = () => {
    const now = ctx.currentTime;
    // A phone call or another app can suspend the sound; it goes on when the page is back.
    if (ctx.state !== 'running' && !document.hidden && !waking) {
      waking = true;
      void ctx.resume().catch(() => {}).finally(() => { window.setTimeout(() => { waking = false; }, 1000); });
    }
    // Going on in the middle would leave a hole in the time, and count as played what nobody heard.
    if (stalled()) return finish(false);
    const horizon = now + (document.hidden ? AHEAD_HIDDEN : AHEAD);
    while (next && timeOf(next.tick) < horizon) {
      const at = timeOf(next.tick);
      // After a short stall, what is late is left out instead of sounding all at once.
      if (at > now - 0.05) sound(next, Math.max(at, now));
      next = items.next().value;
    }
    scheduled = Math.max(scheduled, horizon);
    playing = playing.filter(p => p.ends > now);
    if (heard() >= endTick) finish(true);
  };
  const release = claimPlayback(() => finish(false));
  const timer = window.setInterval(pump, EVERY);
  // A page that is being hidden schedules further ahead at once, before its timers slow down.
  document.addEventListener('visibilitychange', pump);
  pump();

  return {
    stop: () => finish(false),
    setTempo: bpm => {
      const rate = secondsPerTick(bpm);
      const last = newest();
      if (stopped || rate === last.rate) return;
      // What is already scheduled keeps its time: the new tempo starts right after it.
      const from = Math.max(scheduled, last.time, ctx.currentTime);
      const tick = last.tick + (from - last.time) / last.rate;
      if (tick >= endTick) return;
      if (from === last.time) Object.assign(last, { tempo: bpm, rate });
      else tempos.push({ time: from, tick, tempo: bpm, rate });
    },
    setNotes: on => { notes = on; },
    position: () => {
      if (stopped) return null;
      const at = heard();
      if (at >= endTick) return null;
      if (at < 0) return { tick: Math.max(-lead, at), lap: 0 };
      const n = Math.min(Math.floor(at / plan.length), laps === undefined ? Infinity : laps - 1);
      return { tick: at - n * plan.length, lap: n };
    },
  };
}
