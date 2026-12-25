import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { buildLine } from '../music/timing';
import { SettingsProvider } from '../SettingsContext';
import { TapAnswer } from './TapAnswer';

// Without sound (jsdom has none) a try runs on its quiet clock: at 60, a measure of 4/4 to count in, then the line,
// a tenth of a second after Start.
const LEAD = 4100;
// Notes at 0, 0.5, 1 and 2 seconds.
const LINE = buildLine('4/4', '8 8 q h', ['g/4', 'a/4', 'b/4', 'c/5']);

const onHold = vi.fn();
const onAnswer = vi.fn();
const pad = (props: Partial<Parameters<typeof TapAnswer>[0]> = {}) => (
  <SettingsProvider>
    <TapAnswer line={LINE} tempo={60} disabled={false} paused={false} onHold={onHold} onAnswer={onAnswer} {...props} />
  </SettingsProvider>
);
const wait = (ms: number) => act(() => { vi.advanceTimersByTime(ms); });
const press = (key = ' ') => fireEvent.keyDown(window, { key });

/** Starts a try and taps at these moments of the line, in seconds, then waits for its end. */
function tapAt(times: number[]) {
  fireEvent.click(screen.getByRole('button'));
  let now = 0;
  for (const time of times) {
    const at = LEAD + time * 1000;
    wait(at - now);
    now = at;
    press();
  }
  wait(LEAD + 4100 - now);
}

beforeEach(() => {
  localStorage.setItem('musicgame.settings', JSON.stringify({ language: 'en' }));
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'performance', 'Date'] });
});
afterEach(() => { vi.useRealTimers(); vi.clearAllMocks(); });

describe('answering a rhythm by tapping it', () => {
  it('counts in, takes the taps and answers right at the end of a good try', () => {
    render(pad());
    tapAt([0.02, 0.49, 1.04, 2]);
    expect(onAnswer.mock.calls).toEqual([['4/4+0', true]]);
    expect(onHold.mock.calls).toEqual([[true]]);
    expect(screen.getByText('4 of 4 notes in time')).toBeDefined();
  });

  it('gives a second try after a wrong one, and only then answers wrong', () => {
    render(pad());
    tapAt([0, 1, 1.5, 2]);
    expect(onAnswer).not.toHaveBeenCalled();
    expect(screen.getByText('3 of 4 notes in time · 1 tap too many')).toBeDefined();
    expect(screen.getByText('You have one more try.')).toBeDefined();
    wait(800);
    tapAt([0, 0.5, 1]);
    expect(onAnswer.mock.calls).toEqual([['3/4+0', false]]);
  });

  it('keeps the round from timing out between two tries, but not after one that did not count', () => {
    render(pad());
    tapAt([]);
    expect(onHold).toHaveBeenLastCalledWith(false);
    wait(800);
    tapAt([0]);
    expect(onHold).toHaveBeenLastCalledWith(true);
  });

  it('leaves the keys to another control that has the focus, and stops at Escape', () => {
    const back = vi.fn();
    render(<><button type="button" onKeyDown={back}>Back</button>{pad()}</>);
    fireEvent.click(screen.getByRole('button', { name: /Start/ }));
    wait(LEAD);
    fireEvent.keyDown(screen.getByRole('button', { name: 'Back' }), { key: 'Enter' });
    expect(back).toHaveBeenCalledTimes(1);
    press();
    press('Escape');
    wait(6000);
    expect(onAnswer).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: /Start/ })).toBeDefined();
  });

  it('is right when the second try is', () => {
    render(pad());
    tapAt([0]);
    wait(800);
    tapAt([0, 0.5, 1, 2]);
    expect(onAnswer.mock.calls).toEqual([['4/4+0', true]]);
  });

  it('does not count a try without taps, and leaves the count-in’s taps out', () => {
    render(pad());
    tapAt([]);
    expect(screen.getByText(/No taps this time/)).toBeDefined();
    wait(800);
    tapAt([-2, -1, 0, 0.5, 1, 2]);
    expect(onAnswer.mock.calls).toEqual([['4/4+0', true]]);
  });

  it('says so when the taps are those of the rhythm it is taken for', () => {
    const line = { ...LINE, swing: true };
    render(pad({ line, rival: { line: LINE, say: 'You tapped it straight.' } }));
    tapAt([0, 0.5, 1, 2]);
    expect(onAnswer).not.toHaveBeenCalled();
    expect(screen.getByText('You tapped it straight.')).toBeDefined();
    wait(800);
    tapAt([0, 0.667, 1, 2]);
    expect(onAnswer.mock.calls).toEqual([['4/4+0', true]]);
  });

  it('stops a try that is covered or hidden, without counting it', () => {
    const { rerender } = render(pad());
    fireEvent.click(screen.getByRole('button'));
    wait(LEAD);
    press();
    rerender(pad({ paused: true }));
    wait(6000);
    expect(onAnswer).not.toHaveBeenCalled();
    expect(onHold).toHaveBeenLastCalledWith(false);
    expect(screen.getByRole('button').textContent).toContain('Start');
  });

  it('starts with the space bar, taps on the pad, and keeps a late tap away from Continue', () => {
    const next = vi.fn();
    window.addEventListener('keydown', next);
    render(pad());
    press();
    wait(LEAD);
    fireEvent.pointerDown(screen.getByRole('button'));
    wait(500);
    fireEvent.pointerDown(screen.getByRole('button'));
    wait(500);
    press('Enter');
    wait(1000);
    press();
    wait(2100);
    expect(onAnswer.mock.calls).toEqual([['4/4+0', true]]);
    press();
    expect(next).not.toHaveBeenCalled();
    wait(800);
    press('Enter');
    expect(next).toHaveBeenCalledTimes(1);
    window.removeEventListener('keydown', next);
  });

  it('shows the last try once the round is over, and takes no more', () => {
    const { rerender } = render(pad());
    tapAt([0, 0.5, 1, 2]);
    rerender(pad({ disabled: true }));
    expect(screen.queryByRole('button')).toBeNull();
    expect(screen.getByText('4 of 4 notes in time')).toBeDefined();
    wait(800);
    press();
    wait(10_000);
    expect(onAnswer).toHaveBeenCalledTimes(1);
  });
});
