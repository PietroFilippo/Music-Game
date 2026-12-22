import { act, cleanup, configure, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../App';
import type { LoopOptions } from '../audio/loop';
import { setShellHidden } from '../hooks/usePageHidden';
import { allPractice, keepSession, practicedSince, saveTempo } from '../store/practice';
// App loads these on demand. Loaded here first, that takes little.
import './ExercisePage';
import { exerciseOf } from './library';
import './Practice';
import './SessionPage';
import { loadSession } from './session';
import { loadTimed, pauseTimed, TIMED_KEY } from './timed';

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
/** What another tab leaves in storage, or null for nothing. */
const otherTab = (value: string | null) => act(() => {
  if (value === null) localStorage.removeItem(TIMED_KEY);
  else localStorage.setItem(TIMED_KEY, value);
  window.dispatchEvent(new StorageEvent('storage', { key: TIMED_KEY, newValue: value }));
});
const settle = () => act(async () => { await vi.advanceTimersByTimeAsync(20); });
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
  await settle();
}
beforeEach(() => {
  loop = null;
  playEffect.mockClear();
  vi.spyOn(Math, 'random').mockReturnValue(0.3);
  localStorage.setItem('musicgame.settings', JSON.stringify({ language: 'en' }));
});
afterEach(() => {
  vi.useRealTimers();
  // What could not be saved is kept by the page: nothing of it is left for the next test.
  window.dispatchEvent(new StorageEvent('storage', { key: null }));
});

describe('choosing a session', () => {
  it('shows what it holds, swaps one exercise, and remembers the choices', async () => {
    await openSetup();
    expect([...document.querySelectorAll('.practice-plan-time')].map(e => e.textContent)).toEqual(['3 min', '6 min', '4 min', '7 min']);
    const before = plan();
    click(`Swap ${before[2]}`);
    expect(plan()[2]).not.toBe(before[2]);
    expect(plan().slice(0, 2)).toEqual(before.slice(0, 2));
    fireEvent.change(screen.getByLabelText('Work on'), { target: { value: 'chords' } });
    click('30 min');
    const { session } = JSON.parse(localStorage.getItem('musicgame.practicePrefs')!);
    expect(session).toEqual({ length: 30, section: 'chords', level: 'easy', hands: null, reading: true });
    expect(plan().at(-1)).toBe('Music');
  });

  it('has a block of reading in the longer ones, which can be left out', async () => {
    await openSetup();
    const kinds = () => [...document.querySelectorAll('.practice-plan .label')].map(e => e.textContent);
    expect(kinds()).toContain('Reading');
    click('Sight-reading');
    expect(kinds()).toEqual(['Warm-up', 'Focus', 'Another skill']);
    click('Sight-reading');
    // Ten minutes have no room for it; as the skill of the session it needs no block of its own.
    click('10 min');
    expect(screen.queryByRole('button', { name: 'Sight-reading' })).toBeNull();
    click('20 min');
    fireEvent.change(screen.getByLabelText('Work on'), { target: { value: 'reading' } });
    expect(screen.queryByRole('button', { name: 'Sight-reading' })).toBeNull();
    expect(kinds()).toEqual(['Warm-up', 'Focus', 'Another skill']);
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
    expect(bar().textContent).toContain('Last block');
    wait(181);
    expect(screen.getByRole('heading', { name: 'Session done' })).toBeDefined();
    expect(screen.getByText(/^Time practiced: 10:0\d$/)).toBeDefined();
    expect(loadTimed()).toBeNull();
    fireEvent.change(screen.getByLabelText('A note for next time'), { target: { value: 'go on at 70 ' } });
    wait(1);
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
    // There is time to read what is said of it.
    wait(1);
    expect(screen.getByText(/^Clean at 60 bpm/)).toBeDefined();
    wait(2);
    expect(within(bar()).getByText('Focus')).toBeDefined();
  });

  it('does not wait forever for a question nobody answers', async () => {
    await start();
    wait(115);
    click('Play along');
    act(() => { loop!.options.onEnd!({ finished: true, laps: 3, seconds: 20, tempo: 60 }); });
    wait(60);
    expect(within(bar()).getByText('Warm-up')).toBeDefined();
    // A pause does not start the wait over.
    click('Pause');
    expect(within(bar()).queryByText('Finish this try')).toBeNull();
    click('Resume');
    wait(36);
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
    // Not on one of the moments it is saved by itself.
    wait(47);
    click('Back');
    await settle();
    expect(loadTimed()!.spent[0]).toBeGreaterThan(46_500);
    expect(screen.getByText(/You stopped at “Warm-up”/)).toBeDefined();
    click('Resume');
    await settle();
    expect(clock()).toBe('1:13');
    // Opened by its button, it goes on at once.
    wait(6);
    expect(clock()).toBe('1:07');
    click('Back');
    await settle();
    // Ended much later, it is dated when it was practiced.
    vi.setSystemTime('2026-12-25T10:00:00Z');
    click('End session');
    expect(loadTimed()).toBeNull();
    expect(allPractice().sessions).toMatchObject([{ from: '2026-12-22T10:00:00.000Z', seconds: 53 }]);
    expect(allPractice().sessions[0].at.slice(0, 10)).toBe('2026-12-22');
    expect(screen.getByRole('button', { name: 'Start session' })).toBeDefined();
  });

  it('counts each minute once: its own tries, those made while it waits, and free play', async () => {
    localStorage.setItem('musicgame.practiceSession', JSON.stringify({ before: 0, since: Date.parse('2026-12-22T09:59:00Z'), note: '' }));
    await start();
    // Free play stops where the session begins.
    expect(loadSession()).toMatchObject({ before: 60_000, since: null });
    click('Play along');
    act(() => { loop!.options.onEnd!({ finished: true, laps: 3, seconds: 20, tempo: 60 }); });
    click('Skip');
    wait(60);
    click('Back');
    await settle();
    const log = allPractice();
    const [id] = Object.keys(log.exercises) as (keyof typeof log.exercises)[];
    expect(log.exercises[id]!.runs).toMatchObject([{ within: '2026-12-22T10:00:00.000Z' }]);
    // An exercise of its own, while the session waits.
    click('Exercises');
    fireEvent.click(document.querySelector('.practice-row')!);
    await settle();
    click('Play along');
    act(() => { loop!.options.onEnd!({ finished: true, laps: 3, seconds: 20, tempo: 60 }); });
    click('Back');
    await settle();
    click('Session');
    click('End session');
    const seconds = practicedSince(new Date('2026-12-22T00:00:00Z'));
    expect(seconds).toBeGreaterThanOrEqual(80);
    expect(seconds).toBeLessThan(85);
  });

  it('gives a seldom ticking page the time of the next block, not more of this one', async () => {
    await start();
    wait(100);
    // One tick a minute, as in a hidden tab.
    vi.setSystemTime(Date.now() + 50_000);
    act(() => { vi.advanceTimersByTime(250); });
    expect(within(bar()).getByText('Focus')).toBeDefined();
    expect(loadTimed()!.spent[0]).toBe(120_000);
    expect(loadTimed()!.spent[1]).toBeGreaterThan(29_000);
  });

  it('stops when the window goes to the tray', async () => {
    await start();
    wait(10);
    act(() => setShellHidden(true));
    const left = clock();
    wait(300);
    act(() => setShellHidden(false));
    expect(clock()).toBe(left);
    expect(screen.getByRole('button', { name: 'Resume' })).toBeDefined();
  });

  it('stops when another tab goes on with it, takes it back when asked, and leaves when it is ended there', async () => {
    await start();
    wait(40);
    const mine = loadTimed()!;
    expect(mine.owner).not.toBe('');
    otherTab(JSON.stringify({ ...mine, spent: [60_000, 0, 0], owner: 'other' }));
    // The clock shows where the other one is, though the block is the same.
    expect(clock()).toBe('1:00');
    wait(30);
    expect(clock()).toBe('1:00');
    expect(loadTimed()!.owner).toBe('other');
    otherTab(JSON.stringify({ ...mine, index: 1, spent: [120_000, 30_000, 0], owner: 'other' }));
    expect(within(bar()).getByText('Focus')).toBeDefined();
    expect(clock()).toBe('4:30');
    // Going on writes at once, under another name, for the other tab to stop.
    click('Resume');
    expect(loadTimed()).toMatchObject({ index: 1, spent: [120_000, 30_000, 0] });
    expect(['other', mine.owner]).not.toContain(loadTimed()!.owner);
    wait(10);
    expect(clock()).toBe('4:20');
    otherTab(null);
    await settle();
    expect(screen.getByRole('button', { name: 'Start session' })).toBeDefined();
    // Nothing is written back.
    expect(localStorage.getItem(TIMED_KEY)).toBeNull();
    expect(allPractice().sessions).toEqual([]);
  });

  it('writes nothing over a tab that has just taken it, even before hearing of it', async () => {
    await start();
    wait(41);
    // No event yet: it is found out at the next save.
    localStorage.setItem(TIMED_KEY, JSON.stringify({ ...loadTimed()!, spent: [70_000, 0, 0], owner: 'other' }));
    wait(6);
    expect(loadTimed()).toMatchObject({ owner: 'other', spent: [70_000, 0, 0] });
    expect(screen.getByRole('button', { name: 'Resume' })).toBeDefined();
  });

  it.each([[1, 116, [70_000, 0, 0], '0:50'], [3, 176, [0, 0, 120_000], '1:00']])(
    'neither moves on nor ends with a tab that takes it as block %i is over', async (at, until, spent, left) => {
      await start();
      for (let i = 1; i < at; i++) click('Next block');
      // The block ends between two of the moments the session is saved by itself: the end is what finds out.
      wait(2);
      click('Pause');
      click('Resume');
      wait(until);
      const taken = { ...loadTimed()!, spent, owner: 'other' };
      localStorage.setItem(TIMED_KEY, JSON.stringify(taken));
      playEffect.mockClear();
      wait(6);
      expect(loadTimed()).toEqual(taken);
      expect(clock()).toBe(left);
      expect(screen.getByRole('button', { name: 'Resume' })).toBeDefined();
      expect(playEffect).not.toHaveBeenCalled();
      expect(allPractice().sessions).toEqual([]);
    });

  it('leaves alone what another tab made of it while it could not be kept here', async () => {
    await start();
    wait(65);
    const { setItem } = Storage.prototype;
    const full = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, key, value) {
      if (key === 'musicgame.practice') throw new Error('full');
      setItem.call(this, key, value);
    });
    click('Pause');
    click('End session');
    expect(screen.getByText(/^Could not save/)).toBeDefined();
    full.mockRestore();
    // The other tab went on with it for a minute, ended it and wrote a note.
    const further = { from: '2026-12-22T10:00:00.000Z', at: '2026-12-22T10:05:00.000Z', seconds: 125, minutes: 10, exercises: [], note: 'from there' };
    act(() => { keepSession(further); });
    otherTab(null);
    const field = screen.getByLabelText('A note for next time') as HTMLTextAreaElement;
    fireEvent.change(field, { target: { value: 'from here' } });
    click('Done');
    // It says so before it is left, and has nothing more to write.
    expect(screen.getByText(/^This session went on in another tab/)).toBeDefined();
    expect(field.readOnly).toBe(true);
    fireEvent.change(field, { target: { value: 'from here, later' } });
    wait(1);
    expect(allPractice().sessions).toEqual([further]);
    click('Done');
    await settle();
    expect(screen.getByRole('button', { name: 'Start session' })).toBeDefined();
    expect(allPractice().sessions).toEqual([further]);
  });

  it('lets a free play go on when it is ended, and goes on from the tempo reached in another tab', async () => {
    await start();
    const { blocks, owner } = loadTimed()!;
    const { parts: [part] } = exerciseOf(blocks[0].id!);
    wait(35);
    otherTab(JSON.stringify({ ...loadTimed()!, owner: `not ${owner}` }));
    act(() => { saveTempo(blocks[0].id!, part.id, part.tempo.start + 7); });
    click('Resume');
    expect(screen.getByRole('slider', { name: 'Tempo' }).getAttribute('value')).toBe(String(part.tempo.start + 7));
    otherTab(JSON.stringify({ ...loadTimed()!, owner: '' }));
    localStorage.setItem('musicgame.practiceSession', JSON.stringify({ before: 0, since: Date.now(), note: '' }));
    click('End session');
    expect(screen.getByRole('heading', { name: 'Session done' })).toBeDefined();
    expect(loadSession().since).not.toBeNull();
  });

  it('goes on from the tempo reached in another tab after a reload too', async () => {
    const part = exerciseOf('pressure').parts[0];
    const waiting = {
      length: 10, index: 0, spent: [9000, 0], from: '2026-12-22T10:00:00.000Z', last: '2026-12-22T10:00:09.000Z', owner: 'before the reload',
      blocks: [{ kind: 'warmup', minutes: 2, id: 'pressure' }, { kind: 'music', minutes: 3 }],
    };
    localStorage.setItem(TIMED_KEY, JSON.stringify(waiting));
    window.history.replaceState({ route: 'session' }, '');
    render(<App />);
    await screen.findByRole('timer');
    const tempo = () => screen.getByRole('slider', { name: 'Tempo', hidden: true }).getAttribute('value');
    const before = Number(tempo());
    act(() => { saveTempo('pressure', part.id, before + 7); });
    otherTab(JSON.stringify({ ...waiting, spent: [30_000, 0], last: '2026-12-22T10:00:30.000Z', owner: 'other' }));
    click('Resume');
    expect(tempo()).toBe(String(before + 7));
  });

  it('lists an exercise that was tried, however short its block, and keeps the note however the screen is left', async () => {
    await start();
    const { blocks } = loadTimed()!;
    click('Play along');
    act(() => { loop!.options.onEnd!({ finished: true, laps: 3, seconds: 20, tempo: 60 }); });
    wait(5);
    click('Next block');
    wait(40);
    click('Pause');
    click('End session');
    const title = exerciseOf(blocks[0].id!).title.en;
    expect(screen.getByText(title).parentElement!.textContent).toContain('1 try');
    fireEvent.change(screen.getByLabelText('A note for next time'), { target: { value: 'slower' } });
    // As when the tray's menu opens the tuner.
    cleanup();
    expect(allPractice().sessions).toMatchObject([{ exercises: [blocks[0].id, blocks[1].id], note: 'slower' }]);
  });

  it('outlives a computer clock that is set back', async () => {
    await start();
    wait(40);
    vi.setSystemTime(Date.now() - 3_600_000);
    wait(10);
    click('Pause');
    click('End session');
    expect(screen.getByRole('heading', { name: 'Session done' })).toBeDefined();
    expect(allPractice().sessions[0].seconds).toBeGreaterThanOrEqual(49);
  });

  it('stops for a free play that begins in another tab, and begins none over one under way', async () => {
    await start();
    wait(10);
    const running = loadTimed()!;
    // What the other tab does when its clock starts.
    act(() => {
      pauseTimed();
      window.dispatchEvent(new StorageEvent('storage', { key: TIMED_KEY }));
    });
    expect(screen.getByRole('button', { name: 'Resume' })).toBeDefined();
    click('Back');
    await settle();
    click('End session');
    localStorage.setItem(TIMED_KEY, JSON.stringify(running));
    click('Start session');
    expect(screen.getByText('Session paused')).toBeDefined();
    expect(loadTimed()!.from).toBe(running.from);
  });

  it('leaves another session alone when its closing screen is still open', async () => {
    await start();
    wait(65);
    click('Pause');
    click('End session');
    const other = JSON.stringify({ length: 10, index: 0, spent: [5000, 0], from: '2026-12-22T11:00:00.000Z', last: '2026-12-22T11:00:05.000Z', owner: 'other',
      blocks: [{ kind: 'warmup', minutes: 2, id: 'pressure' }, { kind: 'music', minutes: 3 }] });
    otherTab(other);
    fireEvent.change(screen.getByLabelText('A note for next time'), { target: { value: 'slower' } });
    click('Done');
    await settle();
    expect(localStorage.getItem(TIMED_KEY)).toBe(other);
    expect(allPractice().sessions).toMatchObject([{ note: 'slower' }]);
  });

  it('says that a note could not be kept before it lets it go', async () => {
    await start();
    wait(65);
    click('Pause');
    click('End session');
    const { setItem } = Storage.prototype;
    const full = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, key, value) {
      if (key === 'musicgame.practice') throw new Error('full');
      setItem.call(this, key, value);
    });
    const field = () => screen.getByLabelText('A note for next time') as HTMLTextAreaElement;
    fireEvent.change(field(), { target: { value: 'slower' } });
    click('Done');
    expect(field().value).toBe('slower');
    expect(screen.getByText(/^Could not save/)).toBeDefined();
    full.mockRestore();
    click('Done');
    await settle();
    expect(allPractice().sessions).toMatchObject([{ note: 'slower' }]);
  });

  it('waits for an answer for its full time, whenever the page ticks', async () => {
    await start();
    wait(60);
    click('Play along');
    act(() => { loop!.options.onEnd!({ finished: true, laps: 3, seconds: 20, tempo: 60 }); });
    // One long tick up to the end of the block: none of it was spent waiting.
    vi.setSystemTime(Date.now() + 59_750);
    act(() => { vi.advanceTimersByTime(250); });
    expect(clock()).toBe('0:00');
    wait(80);
    expect(within(bar()).getByText('Warm-up')).toBeDefined();
    wait(15);
    expect(within(bar()).getByText('Focus')).toBeDefined();
  });

  it('does not hand a try to a free play that has stopped by itself', async () => {
    vi.useFakeTimers();
    vi.setSystemTime('2026-12-22T10:00:00Z');
    localStorage.setItem('musicgame.practiceSession', JSON.stringify({ before: 0, since: Date.parse('2026-12-21T10:00:00Z'), note: '' }));
    window.history.replaceState({ route: 'practice:swing' }, '');
    render(<App />);
    await settle();
    click('Play along');
    act(() => { loop!.options.onEnd!({ finished: true, laps: 3, seconds: 45, tempo: 60 }); });
    expect(practicedSince(new Date('2026-12-22T00:00:00Z'))).toBe(45);
  });

  it('keeps the tries of a session too short to keep, counted by themselves', async () => {
    await start();
    click('Play along');
    act(() => { loop!.options.onEnd!({ finished: true, laps: 3, seconds: 20, tempo: 60 }); });
    wait(5);
    click('Pause');
    click('End session');
    await settle();
    expect(allPractice().sessions).toEqual([]);
    expect(practicedSince(new Date('2026-12-22T00:00:00Z'))).toBe(20);
  });

  it('is not lost when there is no room to keep it: it can be ended again', async () => {
    await start();
    wait(65);
    const { setItem } = Storage.prototype;
    const full = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, key, value) {
      if (key === 'musicgame.practice') throw new Error('full');
      setItem.call(this, key, value);
    });
    click('Pause');
    click('End session');
    expect(screen.getByText(/^Could not save/)).toBeDefined();
    click('Done');
    await settle();
    click('End session');
    expect(screen.getByText(/^Could not save/)).toBeDefined();
    // Where nothing can ever be saved, there is a way to begin another.
    expect(screen.getByRole('button', { name: 'Discard without saving' })).toBeDefined();
    full.mockRestore();
    click('End session');
    expect(allPractice().sessions).toMatchObject([{ seconds: 65 }]);
    expect(screen.queryByText(/^Could not save/)).toBeNull();
  });

  it('gives the focus to the block that begins, when what had it is gone', async () => {
    await start();
    const { blocks } = loadTimed()!;
    wait(100);
    screen.getByRole('button', { name: 'Play along' }).focus();
    wait(21);
    expect(document.activeElement).toBe(screen.getByRole('heading', { level: 2, name: exerciseOf(blocks[1].id!).title.en }));
  });

  it('waits for the player after a reload, and leaves nothing behind when it was hardly begun', async () => {
    localStorage.setItem('musicgame.practicePrefs', JSON.stringify({ view: 'session' }));
    localStorage.setItem('musicgame.practiceTimed', JSON.stringify({
      length: 10, index: 0, spent: [9000, 0], from: '2026-12-22T10:00:00.000Z', last: '2026-12-22T10:00:09.000Z',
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
