import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import { startLoop, type LoopEnd, type LoopHandle, type LoopOptions, type LoopPlan } from '../audio/loop';
import { useWakeLock } from '../hooks/useWakeLock';

export interface Playing {
  /** The beat of the count-in being heard, from 1; 0 once the pattern has begun. */
  countIn: number;
  /** The time through the pattern, from 1. */
  lap: number;
  /** The beat of the pattern being heard, from 0. */
  beat: number;
}

/**
 * Plays a plan and follows where its sound is: `playing` changes once a beat,
 * and `follow` is called at every frame with the tick, or null when it stops.
 * Leaving the screen stops it.
 */
export function usePlayer(follow?: (tick: number | null) => void) {
  const [playing, setPlaying] = useState<Playing | null>(null);
  const handle = useRef<LoopHandle | null>(null);
  const following = useLatest(follow);
  useWakeLock(playing !== null);

  useEffect(() => {
    if (!playing || !following.current) return;
    let frame = requestAnimationFrame(function step() {
      // Without a position between the last beat and the end, or between two playbacks: it goes on until it is told to stop.
      const at = handle.current?.position();
      following.current?.(at && at.tick >= 0 ? at.tick : null);
      frame = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(frame);
  }, [playing !== null]);
  // A hidden page draws no frames, so the beat is read apart from them.
  useEffect(() => {
    if (!playing) return;
    const read = window.setInterval(() => {
      const at = handle.current?.position();
      if (!at) return;
      const beat = Math.floor(at.tick / beatTicks.current);
      const now: Playing = at.tick < 0 ? { countIn: countInBeats.current + beat + 1, lap: 1, beat: 0 } : { countIn: 0, lap: at.lap + 1, beat };
      setPlaying(was => (was && (was.countIn !== now.countIn || was.lap !== now.lap || was.beat !== now.beat) ? now : was));
    }, 30);
    return () => window.clearInterval(read);
  }, [playing !== null]);
  const beatTicks = useRef(1);
  const countInBeats = useRef(0);

  useEffect(() => () => handle.current?.stop(), []);

  /** False where there is no sound to play it with. */
  const start = useCallback((plan: LoopPlan, options: LoopOptions): boolean => {
    handle.current?.stop();
    beatTicks.current = plan.beat;
    countInBeats.current = plan.countIn.length / plan.beat;
    const onEnd = (end: LoopEnd) => {
      handle.current = null;
      setPlaying(null);
      following.current?.(null);
      options.onEnd?.(end);
    };
    handle.current = startLoop(plan, { ...options, onEnd });
    if (!handle.current) return false;
    setPlaying({ countIn: options.countIn === false ? 0 : 1, lap: 1, beat: 0 });
    return true;
  }, []);
  const stop = useCallback(() => handle.current?.stop(), []);
  const setTempo = useCallback((tempo: number) => handle.current?.setTempo(tempo), []);
  const setNotes = useCallback((on: boolean) => handle.current?.setNotes(on), []);
  return { playing, start, stop, setTempo, setNotes };
}

function useLatest<T>(value: T): RefObject<T> {
  const ref = useRef(value);
  ref.current = value;
  return ref;
}
