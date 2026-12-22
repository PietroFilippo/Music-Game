import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { LoopOptions, LoopPosition } from '../audio/loop';
import { usePlayer } from './usePlayer';

let position: LoopPosition | null = null;
let end: LoopOptions['onEnd'];
vi.mock('../audio/loop', () => ({
  startLoop: (_: unknown, options: LoopOptions) => {
    end = options.onEnd;
    return { stop: () => options.onEnd?.({ finished: false, laps: 0, seconds: 0, tempo: 60 }), setTempo: () => {}, setNotes: () => {}, position: () => position };
  },
}));
const PLAN = { beat: 48, length: 192, voices: [], clicks: [], countIn: { length: 192, clicks: [] } };

beforeEach(() => { vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval', 'requestAnimationFrame', 'cancelAnimationFrame'] }); });
afterEach(() => { vi.useRealTimers(); });

it('follows the sound beat by beat, and a playback started just as the one before it ends', () => {
  const follow = vi.fn();
  const { result } = renderHook(() => usePlayer(follow));
  const at = (now: LoopPosition | null) => { position = now; act(() => { vi.advanceTimersByTime(60); }); };
  act(() => { result.current.start(PLAN, { tempo: 60 }); });
  at({ tick: -100, lap: 0 });
  expect(result.current.playing).toEqual({ countIn: 2, lap: 1, beat: 0 });
  expect(follow).toHaveBeenLastCalledWith(null);
  at({ tick: 100, lap: 2 });
  expect(result.current.playing).toEqual({ countIn: 0, lap: 3, beat: 2 });
  expect(follow).toHaveBeenLastCalledWith(100);
  // Past its last beat, not yet ended.
  at(null);
  expect(follow).toHaveBeenLastCalledWith(null);
  act(() => { result.current.start(PLAN, { tempo: 60 }); });
  at({ tick: 10, lap: 0 });
  expect(follow).toHaveBeenLastCalledWith(10);
  act(() => { end!({ finished: true, laps: 1, seconds: 4, tempo: 60 }); });
  expect(result.current.playing).toBeNull();
});
