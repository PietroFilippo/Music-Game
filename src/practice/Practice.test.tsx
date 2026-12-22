import { act, configure, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../App';
import type { LoopOptions, LoopPlan } from '../audio/loop';
import { recordAttempt } from '../store/attempts';
import { allPractice, practiceRecord } from '../store/practice';
// App loads these on demand. Loaded here first, that takes little, but still a moment when every test file runs at once.
import './ExercisePage';
import type { PracticeId } from './ids';
import './Practice';

configure({ asyncUtilTimeout: 5000 });
// The staff is drawn in the browser; playback is timed in loop.test.ts.
vi.mock('./PatternStaff', () => ({ PatternStaff: () => <div>Staff</div> }));
vi.mock('../components/WelcomePicture', () => ({ WelcomePicture: () => null }));
let last: { plan: LoopPlan; options: LoopOptions; stop: ReturnType<typeof vi.fn>; tempo: ReturnType<typeof vi.fn> };
let sound = true;
vi.mock('../audio/loop', () => ({
  startLoop: (plan: LoopPlan, options: LoopOptions) => {
    if (!sound) return null;
    let on = true;
    const end = (finished: boolean, laps: number) => { if (on) { on = false; options.onEnd?.({ finished, laps, seconds: laps * 4, tempo: options.tempo }); } };
    last = { plan, options, stop: vi.fn(() => end(false, 1)), tempo: vi.fn() };
    return { stop: last.stop, setTempo: last.tempo, setNotes: vi.fn(), position: () => (on ? { tick: 0, lap: 0 } : null) };
  },
}));
/** The playback gets to its end, at the tempo it began with unless another is told. */
const finish = (tempo = last.options.tempo) => act(() => { last.options.onEnd!({ finished: true, laps: last.options.laps!, seconds: 20, tempo }); });
const click = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }));
const choose = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
const rows = () => [...document.querySelectorAll('.practice-row-title')].map(e => e.textContent);

async function openList() {
  render(<App />);
  click('Exercises and warm-ups');
  await screen.findByText('Fretting hand', { selector: 'h2' });
}
const openRow = (title: string) => fireEvent.click(screen.getByText(title, { selector: '.practice-row-title' }));
/** As after a reload of its page. */
async function openExercise(id: PracticeId) {
  window.history.replaceState({ route: `practice:${id}` }, '');
  render(<App />);
  await screen.findByRole('main');
}
beforeEach(() => { sound = true; localStorage.setItem('musicgame.settings', JSON.stringify({ language: 'en' })); });

describe('the list of exercises', () => {
  it('narrows by labels and by words, and shows all again', async () => {
    await openList();
    const all = rows();
    click('Filters');
    choose('Technique', 'sweep');
    choose('Level', 'hard');
    expect(rows()).toEqual(['Sweep: the turn', 'Four- to six-string sweep']);
    expect(screen.getByText('2 of 44 exercises')).toBeDefined();
    click('Show all');
    expect(rows()).toEqual(all);
    // The button that had the focus is gone.
    expect(document.activeElement).toBe(screen.getByRole('searchbox'));
    // Words from the labels and the title, in the other language too.
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'metal easy' } });
    expect(rows()).toEqual(['Palm muting', 'Sweep: the motion', 'Moving power chords']);
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'escala posicao' } });
    expect(rows()).toEqual(['The scale in fifth position']);
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'ukulele' } });
    expect(rows()).toEqual([]);
    expect(screen.getByText(/No exercises found/)).toBeDefined();
    expect((screen.getByRole('button', { name: 'Pick one for me' }) as HTMLButtonElement).disabled).toBe(true);
  });

  it('picks one from what is listed, then another', async () => {
    await openList();
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'sweep' } });
    const listed = rows();
    click('Pick one for me');
    const title = () => document.getElementById('practice-pick')!.textContent!;
    const first = title();
    expect(listed).toContain(first);
    click('Another one');
    expect(listed).toContain(title());
    expect(title()).not.toBe(first);
    // With one left to pick from, the way on is to open it.
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'sweep turn' } });
    screen.getByRole('button', { name: 'Pick one for me' }).focus();
    click('Pick one for me');
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Open exercise' }));
    const chosen = title();
    click('Open exercise');
    expect(await screen.findByRole('heading', { name: chosen, level: 1 })).toBeDefined();
  });

  it('goes back from an exercise to its place in the search, then Home', async () => {
    await openList();
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'sweep' } });
    openRow('Three-string sweep');
    await screen.findByRole('heading', { name: 'Three-string sweep', level: 1 });
    act(() => { window.history.back(); });
    const row = await screen.findByRole('button', { name: 'Three-string sweep' });
    expect(document.activeElement).toBe(row);
    expect(rows()).toHaveLength(4);
    // A search left behind does not come back with another exercise.
    click('Metronome');
    click('Exercises');
    openRow('Palm muting');
    await screen.findByRole('heading', { name: 'Palm muting', level: 1 });
    act(() => { window.history.back(); });
    const muting = await screen.findByRole('button', { name: 'Palm muting' });
    expect(document.activeElement).toBe(muting);
    act(() => { window.history.back(); });
    expect(await screen.findByRole('button', { name: 'Exercises and warm-ups' })).toBeDefined();
  });
});

describe('an exercise', () => {
  it('plays along, asks how it went and moves the tempo', async () => {
    await openExercise('sweep-three');
    click('Play along');
    expect(last.options).toMatchObject({ tempo: 60, notes: false, countIn: true, laps: 5 });
    expect(screen.getByText('Get ready: 1')).toBeDefined();
    finish();
    // Kept even if the question is never answered.
    expect(practiceRecord('sweep-three')!.runs).toMatchObject([{ part: 'wait', tempo: 60, clean: null }]);
    click('Yes, clean');
    expect(screen.getByText('Clean at 60 bpm. Now a little faster: 64.')).toBeDefined();
    expect(practiceRecord('sweep-three')).toMatchObject({ parts: { wait: { tempo: 64, best: 60 } }, runs: [{ clean: true }] });
    for (const told of ['That is fine. Once more, at the same tempo.', 'Slower now: 58 bpm. What counts is getting it clean.']) {
      click('Play along');
      finish();
      click('Not yet');
      expect(screen.getByText(told)).toBeDefined();
    }
    expect(last.options.tempo).toBe(64);
    expect(screen.getByText('Goal 80 · Best 60')).toBeDefined();
  });

  it('offers the next part at the goal', async () => {
    await openExercise('sweep-three');
    fireEvent.change(screen.getByRole('slider', { name: 'Tempo' }), { target: { value: '80' } });
    click('Play along');
    finish();
    // The answer's button gives way to the next one, and that to the next part's title.
    screen.getByRole('button', { name: 'Yes, clean' }).focus();
    click('Yes, clean');
    expect(document.activeElement).toBe(screen.getByRole('button', { name: /^Next part/ }));
    expect(screen.getByRole('button', { name: /at the goal/ }).textContent).toContain('One stroke, then wait');
    click(/^Next part/);
    expect(document.activeElement).toBe(screen.getByRole('heading', { name: 'Up and back', level: 2 }));
  });

  it('counts a try at the tempo the player tells, and not at all before one time through', async () => {
    await openExercise('sweep-three');
    click('Play along');
    fireEvent.change(screen.getByRole('slider', { name: 'Tempo' }), { target: { value: '50' } });
    fireEvent.change(screen.getByRole('slider', { name: 'Tempo' }), { target: { value: '90' } });
    expect(last.tempo).toHaveBeenLastCalledWith(90);
    finish(50);
    expect(practiceRecord('sweep-three')!.runs[0].tempo).toBe(50);
    click('Skip');
    click('Play along');
    act(() => { last.options.onEnd!({ finished: false, laps: 0, seconds: 0, tempo: 60 }); });
    expect(practiceRecord('sweep-three')!.runs).toHaveLength(1);
  });

  it('repeats one measure without calling it a best, and goes back to the whole', async () => {
    await openExercise('finger-pairs');
    click('Measure 2');
    click('Play along');
    expect(last.plan.length).toBe(192);
    finish();
    click('Yes, clean');
    expect(screen.getByText(/^That measure is ready/)).toBeDefined();
    // Marked, so the part's history leaves it out.
    expect(allPractice().exercises).toMatchObject({ 'finger-pairs': { runs: [{ measure: 2 }] } });
    expect(screen.getByRole('button', { name: 'All' }).getAttribute('aria-pressed')).toBe('true');
    expect(practiceRecord('finger-pairs')!.parts.pairs.best).toBeUndefined();
  });

  it('keeps a try stopped after one time through, at its own tempo, and asks nothing', async () => {
    await openExercise('sweep-three');
    click('Play along');
    fireEvent.change(screen.getByRole('slider', { name: 'Tempo' }), { target: { value: '80' } });
    click('Listen');
    expect(practiceRecord('sweep-three')!.runs).toMatchObject([{ tempo: 60, clean: null }]);
    expect(screen.queryByText('Was it clean?')).toBeNull();
  });

  it('says when a result could not be saved, also where there is room for what was there before', async () => {
    await openExercise('sweep-three');
    click('Play along');
    const { setItem } = Storage.prototype;
    const room = localStorage.getItem('musicgame.practice')!.length;
    const full = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, key, value) {
      if (value.length > room) throw new Error('full');
      setItem.call(this, key, value);
    });
    finish();
    click('Yes, clean');
    expect(screen.getByText(/^Could not save/)).toBeDefined();
    // Stopped after a time through, with no question to answer.
    click('Play along');
    expect(screen.queryByText(/^Could not save/)).toBeNull();
    click('Stop');
    expect(screen.getByText(/^Could not save/)).toBeDefined();
    // Or ended by listening.
    click('Play along');
    click('Listen');
    expect(screen.getByText(/^Could not save/)).toBeDefined();
    full.mockRestore();
  });

  it('only listens without keeping a try, and stops when the part changes', async () => {
    await openExercise('sweep-three');
    click('Listen');
    expect(last.options).toMatchObject({ notes: true, countIn: false });
    const { stop } = last;
    fireEvent.click(within(screen.getByRole('group', { name: 'Parts' })).getByRole('button', { name: /The roll/ }));
    expect(stop).toHaveBeenCalled();
    expect(practiceRecord('sweep-three')).toBeUndefined();
  });

  it('reads a new line from the staff alone, and shows its tab once it was played', async () => {
    await openExercise('read-first');
    const line = () => document.querySelector('.practice-pattern .visually-hidden')!.textContent;
    const first = line();
    expect(document.querySelector('.pattern-tab')).toBeNull();
    expect(first).toContain('no key signature');
    // Neither a fret nor a note is told to who hears the page.
    expect(first).not.toMatch(/fret|string \d|\b[A-G]\b/);
    expect(screen.queryByRole('button', { name: 'Hear the notes too' })).toBeNull();
    click('Play along');
    expect(last.options).toMatchObject({ tempo: 50, notes: false, laps: 1 });
    finish();
    expect(screen.getByText('Right the first time?')).toBeDefined();
    expect(document.querySelector('.pattern-tab')).not.toBeNull();
    // It can be heard before the answer, which waits.
    click('Listen');
    expect(last.options).toMatchObject({ notes: true });
    act(() => { last.options.onEnd!({ finished: true, laps: 1, seconds: 8, tempo: 50 }); });
    screen.getByRole('button', { name: 'Yes, right' }).focus();
    click('Yes, right');
    expect(practiceRecord('read-first')).toMatchObject({ parts: { high: { tempo: 53, best: 50 } }, runs: [{ clean: true }] });
    expect(document.activeElement).toBe(screen.getAllByRole('button', { name: 'New line' }).at(-1));
    fireEvent.click(document.activeElement!);
    expect(line()).not.toBe(first);
    expect(document.querySelector('.pattern-tab')).toBeNull();
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Play along' }));
  });

  it('counts only the first time a line is read, until there is a new one', async () => {
    await openExercise('read-first');
    const play = (answer: string) => { click('Play along'); finish(); click(answer); };
    play('Not yet');
    expect(screen.getByText(/^That is fine. Play this line once more/)).toBeDefined();
    play('Yes, clean');
    expect(screen.getByText('Now you have this line. Read a new one, at 50 bpm.')).toBeDefined();
    expect(practiceRecord('read-first')!.parts.high.best).toBeUndefined();
    expect(practiceRecord('read-first')!.runs.map(r => !!r.seen)).toEqual([false, true]);
    // Looked up or heard first is not at first sight either.
    fireEvent.click(screen.getAllByRole('button', { name: 'New line' })[0]);
    click('Tab');
    play('Yes, clean');
    fireEvent.click(screen.getAllByRole('button', { name: 'New line' })[0]);
    click('Listen');
    play('Yes, clean');
    expect(practiceRecord('read-first')!.parts.high.best).toBeUndefined();
    fireEvent.click(screen.getAllByRole('button', { name: 'New line' })[0]);
    play('Yes, right');
    expect(practiceRecord('read-first')!.parts.high.best).toBe(50);
  });

  it('knows a line as new until it is really read, and as seen as soon as its tab is opened', async () => {
    await openExercise('read-first');
    const best = () => practiceRecord('read-first')?.parts.high?.best;
    // Stopped while counting in: nothing was read yet.
    click('Play along');
    act(() => { last.options.onEnd!({ finished: false, laps: 0, seconds: 0, tempo: 50 }); });
    expect(screen.getByText(/^Look the line over/)).toBeDefined();
    // The tab opened in the middle of the try.
    click('Play along');
    click('Tab');
    finish();
    expect(screen.getByText('Was it clean?')).toBeDefined();
    click('Yes, clean');
    expect(best()).toBeUndefined();
    fireEvent.click(screen.getAllByRole('button', { name: 'New line' })[0]);
    // Stopped halfway: part of it was read.
    click('Play along');
    act(() => { last.options.onEnd!({ finished: false, laps: 0, seconds: 6, tempo: 50 }); });
    expect(screen.getByText(/^You have seen this line/)).toBeDefined();
    fireEvent.click(screen.getAllByRole('button', { name: 'New line' })[0]);
    click('Play along');
    act(() => { last.options.onEnd!({ finished: false, laps: 0, seconds: 0, tempo: 50 }); });
    click('Play along');
    finish();
    click('Yes, right');
    expect(best()).toBe(50);
  });

  it('slows down after two new lines missed in a row, not after a line that is being learned', async () => {
    await openExercise('read-first');
    const miss = () => { click('Play along'); finish(); click('Not yet'); };
    miss();
    miss();
    miss();
    expect(practiceRecord('read-first')!.parts.high.tempo).toBe(50);
    fireEvent.click(screen.getAllByRole('button', { name: 'New line' })[0]);
    miss();
    expect(practiceRecord('read-first')!.parts.high.tempo).toBe(45);
    // Only what a new line asks for: the end of it, not one measure.
    expect(screen.getByText('A new line, slower: 45 bpm. What counts is reaching the end.')).toBeDefined();
  });

  it('keeps the tempo of new lines while one that was seen is practiced at another', async () => {
    await openExercise('read-first');
    const tempo = () => (screen.getByRole('slider', { name: 'Tempo' }) as HTMLInputElement).value;
    click('Play along');
    finish();
    click('Yes, right');
    expect(tempo()).toBe('53');
    fireEvent.change(screen.getByRole('slider', { name: 'Tempo' }), { target: { value: '40' } });
    click('Play along');
    finish();
    click('Yes, clean');
    expect(screen.getByText('Now you have this line. Read a new one, at 53 bpm.')).toBeDefined();
    expect(practiceRecord('read-first')!.parts.high).toEqual({ tempo: 53, best: 50 });
    // The slider stays where it is for this line, and goes back for the next.
    expect(tempo()).toBe('40');
    fireEvent.click(screen.getAllByRole('button', { name: 'New line' })[0]);
    expect(tempo()).toBe('53');
    // Set for a line that is still new, it is meant for reading.
    fireEvent.change(screen.getByRole('slider', { name: 'Tempo' }), { target: { value: '60' } });
    fireEvent.click(screen.getAllByRole('button', { name: 'New line' })[0]);
    expect(tempo()).toBe('60');
  });

  it('stops the line being compared when the question is answered or skipped, which nothing else takes away', async () => {
    await openExercise('read-first');
    for (const answer of ['Yes, right', 'Skip']) {
      click('Play along');
      finish();
      expect(screen.queryByRole('button', { name: 'All' })).toBeNull();
      click('Listen');
      const { stop } = last;
      click(answer);
      expect(stop).toHaveBeenCalled();
      expect(screen.queryByRole('button', { name: 'Stop' })).toBeNull();
      expect(screen.getByRole('button', { name: 'All' })).toBeDefined();
      fireEvent.click(screen.getAllByRole('button', { name: 'New line' })[0]);
    }
    expect(practiceRecord('read-first')!.runs).toHaveLength(2);
  });

  it('goes back to the whole line when its tab is put away with the measures to repeat', async () => {
    await openExercise('read-first');
    click('Tab');
    click('Measure 2');
    click('Tab');
    click('Play along');
    expect(last.plan.length).toBe(4 * 192);
    click('Stop');
    // The question about a measure outlives its buttons, and the tempo told is the one the slider is at.
    click('Tab');
    click('Measure 2');
    click('Play along');
    fireEvent.change(screen.getByRole('slider', { name: 'Tempo' }), { target: { value: '61' } });
    finish(50);
    click('Tab');
    click('Yes, clean');
    expect(screen.getByText('That measure is ready. Now back to the whole pattern, at 61 bpm.')).toBeDefined();
  });

  it('says that a line has notes missed in the quizzes, and names them only with the tab', async () => {
    recordAttempt('primeira-posicao', 'find-c/5', 'wrong', 900);
    vi.spyOn(Math, 'random').mockReturnValue(0.4);
    await openExercise('read-first');
    expect(screen.getByText('This line has notes you missed in the quizzes.')).toBeDefined();
    click('Tab');
    expect(screen.getByText('Notes in this line that you missed in the quizzes: C')).toBeDefined();
    vi.restoreAllMocks();
  });

  it('plays a shape in any key, and keeps the key from one part to the next', async () => {
    await openExercise('scale-any-key');
    choose('Key', '3');
    expect(screen.getByText('Notes: E♭ F G A♭ B♭ C D')).toBeDefined();
    click('Another key');
    expect((screen.getByLabelText('Key') as HTMLSelectElement).value).not.toBe('3');
    choose('Key', '1');
    fireEvent.click(screen.getByRole('button', { name: /Minor, string 5/ }));
    expect(screen.getByText('Notes: C♯ D♯ E F♯ G♯ A B')).toBeDefined();
    expect(screen.getByRole('option', { name: 'C♯ minor', selected: true })).toBeDefined();
    // A key asked for in the middle of a question takes the question away: it was about the other one.
    click('Play along');
    finish();
    choose('Key', '9');
    expect(screen.queryByText('Was it clean?')).toBeNull();
    expect(screen.getByText('Notes: A B C D E F G')).toBeDefined();
  });

  it('draws again a key that takes the next part too far up the neck, and keeps one that was chosen', async () => {
    const random = vi.spyOn(Math, 'random').mockReturnValue(0);
    await openExercise('arpeggio-any-key');
    const key = () => (screen.getByLabelText('Key') as HTMLSelectElement).value;
    // The first of the keys that stay low: from the E shape's to the first of the D shape's.
    for (let i = 0; i < 12 && key() !== '3'; i++) { random.mockReturnValue(i / 12); click('Another key'); }
    expect(key()).toBe('3');
    fireEvent.click(screen.getByRole('button', { name: /D shape/ }));
    expect(key()).not.toBe('3');
    choose('Key', '3');
    fireEvent.click(screen.getByRole('button', { name: /E shape/ }));
    fireEvent.click(screen.getByRole('button', { name: /D shape/ }));
    expect(key()).toBe('3');
    random.mockRestore();
  });

  it('counts changes in a minute', async () => {
    await openExercise('two-chords');
    click('Start the minute');
    finish();
    fireEvent.change(screen.getByLabelText('How many changes did you make?'), { target: { value: '42' } });
    click('Save');
    expect(screen.getByText('Changes in a minute: 42, your best so far.')).toBeDefined();
    expect(screen.getByText('Goal: 60 changes · Best: 42')).toBeDefined();
    expect(practiceRecord('two-chords')).toMatchObject({ parts: { 'c-am': { best: 42 } }, runs: [{ count: 42 }] });
  });

  it('says so where there is no sound', async () => {
    sound = false;
    await openExercise('sweep-three');
    click('Listen');
    expect(screen.getByText(/^This browser has no sound here/)).toBeDefined();
  });
});

describe('metronome and free play', () => {
  it('keeps how the metronome was set', async () => {
    await openList();
    click('Metronome');
    fireEvent.click(within(screen.getByRole('group', { name: 'Beats in a measure' })).getByRole('button', { name: '3' }));
    click('Start');
    expect(last.plan.length).toBe(3 * 48);
    expect(last.options).toMatchObject({ tempo: 80 });
    click('Faster');
    expect(last.tempo).toHaveBeenCalledWith(81);
    click('Exercises');
    expect(last.stop).toHaveBeenCalled();
    click('Metronome');
    expect(screen.getByRole('slider', { name: 'Tempo' })).toHaveProperty('value', '81');
    // Only a bar of four can be clicked on some of its beats.
    expect(screen.queryByRole('group', { name: 'Click on' })).toBeNull();
  });

  it('follows the session in another tab', async () => {
    await openList();
    click('Free play');
    fireEvent.change(screen.getByLabelText('Notes'), { target: { value: 'here' } });
    localStorage.setItem('musicgame.practiceSession', JSON.stringify({ before: 0, since: null, note: 'there' }));
    fireEvent(window, new StorageEvent('storage', { key: 'musicgame.practiceSession' }));
    expect(screen.getByLabelText('Notes')).toHaveProperty('value', 'there');
  });

  it('goes on saying that a session could not be kept, until it is', async () => {
    localStorage.setItem('musicgame.practiceSession', JSON.stringify({ before: 60_000, since: null, note: 'a long note' }));
    await openList();
    click('Free play');
    const { setItem } = Storage.prototype;
    const full = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, key, value) {
      if (key === 'musicgame.practice') throw new Error('full');
      setItem.call(this, key, value);
    });
    click('Finish and save');
    click('Metronome');
    click('Free play');
    expect(screen.getByText(/^Could not save/)).toBeDefined();
    full.mockRestore();
    click('Finish and save');
    expect(screen.queryByText(/^Could not save/)).toBeNull();
    expect(allPractice().freePlay).toMatchObject([{ seconds: 60, note: 'a long note' }]);
  });

  it('times a session while other screens are open, and keeps its notes', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    try {
      vi.setSystemTime('2026-12-22T10:00:00Z');
      await openList();
      click('Free play');
      click('Start');
      fireEvent.change(screen.getByLabelText('Notes'), { target: { value: 'slow blues in A ' } });
      click('Exercises');
      vi.setSystemTime('2026-12-22T10:12:30Z');
      click('Free play');
      await waitFor(() => expect(screen.getByRole('timer').textContent).toBe('12:30'));
      click('Finish and save');
      expect(allPractice().freePlay).toEqual([{ at: '2026-12-22T10:12:30.000Z', seconds: 750, note: 'slow blues in A' }]);
      expect(screen.getByRole('timer').textContent).toBe('0:00');
      expect(screen.getByText('slow blues in A')).toBeDefined();
      click(/^Delete the session/);
      click('Delete');
      expect(allPractice().freePlay).toEqual([]);
    } finally {
      vi.useRealTimers();
    }
  });
});
