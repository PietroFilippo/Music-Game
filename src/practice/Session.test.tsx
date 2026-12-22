import { act, configure, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../App';
import type { LoopOptions } from '../audio/loop';
import { allPractice, keepSession } from '../store/practice';
// App loads these on demand. Loaded here first, that takes little.
import './ExercisePage';
import { exerciseOf } from './library';
import './Practice';
import './SessionPage';
import { loadTimed } from './timed';

configure({ asyncUtilTimeout: 5000 });
vi.mock('./PatternStaff', () => ({ PatternStaff: () => <div>Staff</div> }));
vi.mock('../components/WelcomePicture', () => ({ WelcomePicture: () => null }));
const playEffect = vi.fn();
vi.mock('../audio/sound', async original => ({ ...await original<object>(), playEffect: (...args: unknown[]) => playEffect(...args) }));
let loop: { options: LoopOptions; stop: () => void } | null = null;
vi.mock('../audio/loop', () => ({
  startLoop: (_: unknown, options: LoopOptions) => {
    let on = true;
    const end = (finished: boolean, laps: number) => { if (on) { on = false; options.onEnd?.({ finished, laps, seconds: 20, tempo: options.tempo }); } };
    loop = { options, stop: () => end(false, 1) };
    return { stop: loop.stop, setTempo: vi.fn(), setNotes: vi.fn(), position: () => (on ? { tick: 0, lap: 0 } : null) };
  },
}));

const click = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }));
const bar = () => screen.getByRole('region', { name: 'Session progress' });
const clock = () => within(bar()).getByRole('timer').textContent;
/** Time goes by, tick by tick. */
const wait = (seconds: number) => act(() => { vi.advanceTimersByTime(seconds * 1000); });
const plan = () => [...document.querySelectorAll('.practice-plan li')].map(li => li.querySelector('b')!.textContent);

async function openSetup() {
  render(<App />);
  click('Exercises and warm-ups');
  await screen.findByRole('group', { name: 'Sections' });
  click('Session');
}
async function start(minutes = 10) {
  await openSetup();
  click(`${minutes} min`);
  vi.useFakeTimers();
  vi.setSystemTime('2026-12-22T10:00:00Z');
  click('Start session');
  // The screen is loaded already; its lazy wrapper settles in a moment.
  await act(async () => { await vi.advanceTimersByTimeAsync(20); });
}
beforeEach(() => {
  loop = null;
  playEffect.mockClear();
  vi.spyOn(Math, 'random').mockReturnValue(0.3);
  localStorage.setItem('musicgame.settings', JSON.stringify({ language: 'en' }));
});
afterEach(() => vi.useRealTimers());

describe('choosing a session', () => {
  it('shows what it holds, swaps one exercise, and remembers the choices', async () => {
    await openSetup();
    expect([...document.querySelectorAll('.practice-plan-time')].map(e => e.textContent)).toEqual(['3 min', '6 min', '4 min', '7 min']);
    const before = plan();
    click(`Swap ${before[1]}`);
    expect(plan()[1]).not.toBe(before[1]);
    expect(plan()[0]).toBe(before[0]);
    fireEvent.change(screen.getByLabelText('Work on'), { target: { value: 'chords' } });
    click('30 min');
    const { session } = JSON.parse(localStorage.getItem('musicgame.practicePrefs')!);
    expect(session).toEqual({ length: 30, section: 'chords', level: 'easy', hands: null });
    expect(plan().at(-1)).toBe('Music');
  });

  it('shows the note left last time', async () => {
    keepSession({ at: '2026-12-21T10:20:00.000Z', from: '2026-12-21T10:00:00.000Z', seconds: 1200, minutes: 20, exercises: ['swing'], note: 'start slower' });
    await openSetup();
    expect(document.querySelector('.practice-last-note')!.textContent).toContain('start slower');
    expect(within(screen.getByRole('region', { name: 'Past sessions' })).getByText(exerciseOf('swing').title.en)).toBeDefined();
  });
});

describe('a session under way', () => {
  it('moves on by itself, says so with a sound, and ends with what was practiced and a note', async () => {
    await start();
    const { blocks } = loadTimed()!;
    expect(within(bar()).getByText('Warm-up')).toBeDefined();
    expect(screen.getByRole('heading', { level: 2, name: exerciseOf(blocks[0].id!).title.en })).toBeDefined();
    expect(clock()).toBe('2:00');
    wait(119);
    expect(clock()).toBe('0:01');
    wait(2);
    expect(playEffect).toHaveBeenCalledWith('next');
    expect(within(bar()).getByText('Focus')).toBeDefined();
    expect(screen.getByRole('heading', { level: 2, name: exerciseOf(blocks[1].id!).title.en })).toBeDefined();
    // Said for who is not looking.
    expect(screen.getByText(`Focus: ${exerciseOf(blocks[1].id!).title.en}`).getAttribute('role')).toBe('status');
    wait(301);
    expect(within(bar()).getByText('Last block')).toBeDefined();
    wait(181);
    expect(screen.getByRole('heading', { name: 'Session done' })).toBeDefined();
    expect(screen.getByText(/^Time practiced: 10:0\d$/)).toBeDefined();
    expect(loadTimed()).toBeNull();
    fireEvent.change(screen.getByLabelText('A note for next time'), { target: { value: 'go on at 70 ' } });
    expect(allPractice().sessions).toMatchObject([{ minutes: 10, exercises: [blocks[0].id, blocks[1].id], note: 'go on at 70', from: '2026-12-22T10:00:00.000Z' }]);
    click('Done');
    expect(screen.getByRole('button', { name: 'Session' }).getAttribute('aria-pressed')).toBe('true');
  });

  it('waits for the end of a try and its answer before it moves on', async () => {
    await start();
    wait(110);
    click('Play along');
    wait(15);
    expect(clock()).toBe('0:00');
    expect(within(bar()).getByText('Finish this try')).toBeDefined();
    act(() => { loop!.options.onEnd!({ finished: true, laps: 3, seconds: 20, tempo: 60 }); });
    wait(5);
    expect(within(bar()).getByText('Warm-up')).toBeDefined();
    click('Yes, clean');
    wait(1);
    expect(within(bar()).getByText('Focus')).toBeDefined();
  });

  it('does not wait forever for a question nobody answers', async () => {
    await start();
    wait(115);
    click('Play along');
    act(() => { loop!.options.onEnd!({ finished: true, laps: 3, seconds: 20, tempo: 60 }); });
    wait(60);
    expect(within(bar()).getByText('Warm-up')).toBeDefined();
    wait(40);
    expect(within(bar()).getByText('Focus')).toBeDefined();
  });

  it('stops the clock and the sound when paused, and by itself after the computer slept', async () => {
    await start();
    wait(10);
    click('Play along');
    click('Pause');
    expect(document.querySelector('main')!.hasAttribute('inert')).toBe(true);
    // The try that was cut is kept, with no answer.
    expect(Object.values(allPractice().exercises)[0]!.runs).toMatchObject([{ clean: null }]);
    const left = clock();
    wait(60);
    expect(clock()).toBe(left);
    click('Resume');
    expect(document.querySelector('main')!.hasAttribute('inert')).toBe(false);
    vi.setSystemTime(Date.now() + 3_600_000);
    wait(1);
    expect(clock()).toBe(left);
    expect(screen.getByRole('button', { name: 'Resume' })).toBeDefined();
  });

  it('is kept when it is left, and goes on from there or ends', async () => {
    await start();
    wait(45);
    click('Back');
    await act(async () => { await vi.advanceTimersByTimeAsync(20); });
    expect(loadTimed()!.spent[0]).toBeGreaterThan(44_000);
    expect(screen.getByText(/You stopped at “Warm-up”/)).toBeDefined();
    click('Resume');
    await act(async () => { await vi.advanceTimersByTimeAsync(20); });
    expect(clock()).toBe('1:15');
    // Opened by its button, it goes on at once.
    wait(5);
    expect(clock()).toBe('1:10');
    click('Back');
    await act(async () => { await vi.advanceTimersByTimeAsync(20); });
    click('End session');
    expect(loadTimed()).toBeNull();
    expect(allPractice().sessions).toHaveLength(1);
    expect(screen.getByRole('button', { name: 'Start session' })).toBeDefined();
  });

  it('waits for the player after a reload, and leaves nothing behind when it was hardly begun', async () => {
    localStorage.setItem('musicgame.practicePrefs', JSON.stringify({ view: 'session' }));
    localStorage.setItem('musicgame.practiceTimed', JSON.stringify({
      length: 10, index: 0, spent: [9000, 0], from: '2026-12-22T10:00:00.000Z',
      blocks: [{ kind: 'warmup', minutes: 2, id: 'pressure' }, { kind: 'music', minutes: 3 }],
    }));
    window.history.replaceState({ route: 'session' }, '');
    render(<App />);
    expect((await screen.findByRole('timer')).textContent).toBe('1:51');
    expect(screen.getByRole('button', { name: 'Resume' })).toBeDefined();
    click('End session');
    expect(allPractice().sessions).toEqual([]);
    expect(await screen.findByRole('button', { name: 'Start session' })).toBeDefined();
  });

  it('returns to the practice section when there is none', async () => {
    window.history.replaceState({ route: 'session' }, '');
    render(<App />);
    expect(await screen.findByRole('group', { name: 'Sections' })).toBeDefined();
  });
});
