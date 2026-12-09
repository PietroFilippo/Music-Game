import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { lineSound, buildLine } from '../music/timing';
import { SettingsProvider } from '../SettingsContext';
import { HearButton } from './HearButton';

const stops = { notes: vi.fn(), timed: vi.fn() };
const playNotes = vi.fn(() => stops.notes);
const playTimed = vi.fn(() => stops.timed);
vi.mock('../audio/sound', () => ({
  playNotes: (...args: unknown[]) => playNotes(...(args as [])), playTimed: (...args: unknown[]) => playTimed(...(args as [])),
}));

describe('Listen', () => {
  it('plays a rhythm in seconds, and stops it when the button goes away', () => {
    const rhythm = lineSound(buildLine('4/4', 'h qr q', ['e/4', 'g/4']), { tempo: 60, clicks: true });
    const { unmount } = render(<SettingsProvider><HearButton rhythm={rhythm} /></SettingsProvider>);
    fireEvent.click(screen.getByRole('button', { name: /Listen/ }));
    const [notes, clicks] = playTimed.mock.calls[0] as unknown as [{ start: number }[], { start: number }[]];
    // A measure of count-in at a beat a second, then the half note on 1 and the quarter on 4.
    expect(notes.map(n => n.start)).toEqual([4, 7]);
    expect(clicks).toHaveLength(8);
    expect(stops.timed).not.toHaveBeenCalled();
    unmount();
    expect(stops.timed).toHaveBeenCalledTimes(1);
  });

  it('lets a playback finish when asked to, though the button goes away', () => {
    stops.timed.mockClear();
    const rhythm = lineSound(buildLine('4/4', 'w', ['e/4']), { tempo: 60, clicks: true });
    const { unmount } = render(<SettingsProvider><HearButton rhythm={rhythm} keepPlaying /></SettingsProvider>);
    fireEvent.click(screen.getByRole('button', { name: /Listen/ }));
    unmount();
    expect(stops.timed).not.toHaveBeenCalled();
  });

  it('plays plain notes evenly spaced, and stops them on unmount too', () => {
    const { unmount } = render(<SettingsProvider><HearButton notes={[40, 45]} spacing={0.3} /></SettingsProvider>);
    fireEvent.click(screen.getByRole('button', { name: /Listen/ }));
    expect(playNotes).toHaveBeenCalledWith([40, 45], { spacing: 0.3 });
    unmount();
    expect(stops.notes).toHaveBeenCalledTimes(1);
  });
});
