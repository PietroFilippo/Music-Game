import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { LoopOptions, LoopPlan } from '../audio/loop';
import { SettingsProvider } from '../SettingsContext';
import { HearPattern } from './HearPattern';
import { bar, hearingSeconds } from './pattern';

const stop = vi.fn();
const startLoop = vi.fn((_plan: LoopPlan, _options: LoopOptions) => ({ stop }));
vi.mock('../audio/loop', () => ({ startLoop: (plan: LoopPlan, options: LoopOptions) => startLoop(plan, options) }));

const sound = { bars: [bar('8 8 q h', '3/5 h3/7 3/7> 2/5')], tempo: 72 };
const show = (props = {}) => render(<SettingsProvider><HearPattern sound={sound} {...props} /></SettingsProvider>);

describe('Listen for a pattern', () => {
  beforeEach(() => { stop.mockClear(); startLoop.mockClear(); });

  it('plays it once after a measure of clicks, with the clicks under the notes', () => {
    show({ label: 'Listen to the slur' });
    fireEvent.click(screen.getByRole('button', { name: 'Listen to the slur' }));
    const [plan, options] = startLoop.mock.calls[0];
    // The count-in is the loop player's own default.
    expect(options).toEqual({ tempo: 72, laps: 1, clickGain: 1 });
    expect(plan.countIn.clicks).toHaveLength(4);
    // A hammer-on is not plucked again.
    expect(plan.voices.map(v => v.tick)).toEqual([0, 48, 96]);
    expect(hearingSeconds(sound)).toBeCloseTo((8 * 60) / 72);
  });

  it('stops when it goes away, unless the round lets it finish', () => {
    const { unmount } = show();
    // Nothing to stop before it is played.
    fireEvent.click(screen.getByRole('button', { name: 'Listen' }));
    expect(stop).not.toHaveBeenCalled();
    unmount();
    expect(stop).toHaveBeenCalledOnce();
    const kept = show({ keepPlaying: true });
    fireEvent.click(screen.getByRole('button', { name: 'Listen' }));
    kept.unmount();
    expect(stop).toHaveBeenCalledOnce();
  });
});
