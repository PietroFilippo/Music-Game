import { describe, expect, it } from 'vitest';
import { gripShape } from './Grips';
import type { PracticeId } from './ids';
import { EXERCISES } from './library';
import { clickedBeats, metronomePlan, tappedTempo } from './Metronome';
import { hasWords, matches, NO_FILTERS, pickExercise } from './pick';
import { loadPrefs, savePrefs } from './prefs';
import { afterTry, lapsFor } from './progress';
import { clock, elapsed, loadSession, LONGEST, saveSession } from './session';
import { describeBars, describeGrip, describeStaff } from './describe';
import { t } from '../i18n';
import { bar } from './pattern';
import { chordText, prose } from './text';

const DAY = 24 * 60 * 60 * 1000;

describe('choosing an exercise', () => {
  const ids = (filters: Partial<typeof NO_FILTERS>) => EXERCISES.filter(e => matches(e, { ...NO_FILTERS, ...filters })).map(e => e.id);

  it('filters by every label', () => {
    expect(ids({ area: 'sweep' })).toEqual(['sweep-motion', 'sweep-three', 'sweep-turn', 'sweep-long']);
    expect(ids({ area: 'arpeggios', level: 'hard', style: 'metal' })).toEqual(['sweep-turn', 'sweep-long']);
    expect(ids({ time: 'long' })).toContain('sweep-long');
    expect(ids({ time: 'long' })).not.toContain('pressure');
    expect(ids({ time: 'short' })).toContain('pressure');
    expect(ids({ hands: 'fingers' })).toContain('thumb-and-fingers');
    expect(ids({ hands: 'fingers' })).not.toContain('alternate-one-string');
    expect(ids({ hands: 'pick' })).not.toContain('thumb-and-fingers');
    expect(ids({ warmup: true })).toContain('pressure');
    expect(ids({ warmup: true })).not.toContain('sweep-long');
  });

  it('finds words however they are typed', () => {
    expect(hasWords('Acordes com pestana, Tríades', 'triades PESTANA')).toBe(true);
    expect(hasWords('Sweep picking', 'swe')).toBe(true);
    expect(hasWords('Sweep picking', 'sweep tapping')).toBe(false);
    expect(hasWords('anything', '  ')).toBe(true);
  });

  it('leaves out the last three practiced and those just skipped, while there are others', () => {
    const now = Date.parse('2026-12-22T12:00:00Z');
    const five = EXERCISES.slice(0, 5);
    const last = (id: PracticeId) => {
      const at = five.findIndex(e => e.id === id);
      return at < 3 ? new Date(now - (at + 1) * DAY).toISOString() : undefined;
    };
    const picks = (skipped: PracticeId[]) => new Set([0, 0.2, 0.4, 0.6, 0.8, 0.999].map(r => pickExercise(five, last, skipped, now, () => r)!.id));
    expect(picks([])).toEqual(new Set([five[3].id, five[4].id]));
    expect(picks([five[3].id])).toEqual(new Set([five[4].id]));
    // Nothing else is left: the ones practiced lately come back, still not those skipped.
    expect(picks([five[3].id, five[4].id])).toEqual(new Set([five[0].id, five[1].id, five[2].id]));
    expect(pickExercise([five[0]], last, [five[0].id], now)!.id).toBe(five[0].id);
    expect(pickExercise([], last)).toBeNull();
  });

  it('prefers what was practiced longest ago', () => {
    const now = Date.parse('2026-12-22T12:00:00Z');
    const list = EXERCISES.slice(0, 5);
    // The first three are the most recent; the fourth was practiced four days ago, the fifth never.
    const last = (id: PracticeId) => { const i = list.findIndex(e => e.id === id); return i === 4 ? undefined : new Date(now - (i + 1) * DAY).toISOString(); };
    const count = Array.from({ length: 100 }, (_, i) => pickExercise(list, last, [], now, () => i / 100)!.id).filter(id => id === list[4].id).length;
    expect(count).toBeGreaterThan(60);
    expect(count).toBeLessThan(100);
  });
});

describe('what to do after a try', () => {
  const tried = (options: Partial<Parameters<typeof afterTry>[0]>) => afterTry({ tempo: 60, goal: 80, whole: true, clean: true, misses: 0, ...options });
  it('goes a little faster after a clean one, up to the goal', () => {
    expect(tried({})).toEqual({ verdict: 'faster', tempo: 64 });
    expect(tried({ tempo: 30 })).toEqual({ verdict: 'faster', tempo: 32 });
    expect(tried({ tempo: 78 })).toEqual({ verdict: 'faster', tempo: 80 });
    expect(tried({ tempo: 80 })).toEqual({ verdict: 'goal', tempo: 80 });
  });
  it('repeats after a miss and slows down after the second in a row', () => {
    expect(tried({ clean: false })).toEqual({ verdict: 'again', tempo: 60 });
    expect(tried({ clean: false, misses: 1 })).toEqual({ verdict: 'slower', tempo: 54 });
    expect(tried({ clean: false, misses: 1, tempo: 31 })).toEqual({ verdict: 'slower', tempo: 30 });
  });
  it('goes back to the whole pattern after one clean measure', () => {
    expect(tried({ whole: false, tempo: 90 })).toEqual({ verdict: 'whole', tempo: 90 });
  });
  it('goes on to a new line, at the same tempo, after one that had been seen', () => {
    expect(tried({ seen: true })).toEqual({ verdict: 'learned', tempo: 60 });
    expect(tried({ seen: true, tempo: 80 })).toEqual({ verdict: 'learned', tempo: 80 });
    // However many times: the tempo is that of the lines read at first sight.
    for (const misses of [0, 1, 4]) expect(tried({ seen: true, clean: false, misses })).toEqual({ verdict: 'again', tempo: 60 });
  });
  it('plays about twenty seconds, and three times at least', () => {
    expect(lapsFor(1, 60)).toBe(5);
    expect(lapsFor(1, 120)).toBe(10);
    expect(lapsFor(4, 60)).toBe(3);
  });
});

describe('the clocks', () => {
  it('clicks each beat with its divisions, and only some beats when asked', () => {
    const plan = metronomePlan({ beats: 3, subdivision: 2, on: 'every', accent: true });
    expect(plan.length).toBe(144);
    expect(plan.clicks.map(c => [c.tick, c.level])).toEqual([[0, 2], [24, 0], [48, 1], [72, 0], [96, 1], [120, 0]]);
    expect(clickedBeats({ beats: 4, on: 'two-four' })).toEqual([1, 3]);
    // Only a bar of four has a 2 and a 4 to click on.
    expect(clickedBeats({ beats: 5, on: 'two-four' })).toEqual([0, 1, 2, 3, 4]);
  });
  it('reads a tempo from taps', () => {
    expect(tappedTempo([0])).toBeNull();
    expect(tappedTempo([0, 500, 1000, 1500])).toBe(120);
    expect(tappedTempo([0, 10])).toBe(240);
  });
  it('keeps a session’s time while the screen is closed, for three hours at most', () => {
    saveSession({ before: 60_000, since: 1_000_000, note: 'A idea' });
    expect(loadSession()).toEqual({ before: 60_000, since: 1_000_000, note: 'A idea' });
    expect(elapsed(loadSession(), 1_030_000)).toBe(90_000);
    expect(elapsed(loadSession(), 1_000_000 + DAY)).toBe(LONGEST);
    expect([clock(90_000), clock(3_905_000)]).toEqual(['1:30', '1:05:05']);
    localStorage.setItem('musicgame.practiceSession', '{"before":"x","since":-4,"note":7}');
    expect(loadSession()).toEqual({ before: 0, since: null, note: '' });
  });
});

describe('texts and pictures', () => {
  it('writes notes and chords in the learner’s names', () => {
    const text = { pt: 'De {C} a {F#}, em Am', en: 'From {C} to {F#}, in Am' };
    expect(prose(text, 'pt', 'both')).toBe('De Dó a Fá♯, em Am');
    expect(prose(text, 'pt', 'letter')).toBe('De C a F♯, em Am');
    expect(prose(text, 'en', 'both')).toBe('From C to F♯, in Am');
    expect(['Amaj7', 'Bm7b5', 'D9', 'G13', 'Adim', 'Bbaug', 'F#m'].map(c => chordText(c, 'pt'))).toEqual(['A7M', 'Bm7(♭5)', 'D7(9)', 'G7(13)', 'Am(♭5)', 'B♭(♯5)', 'F♯m']);
    expect(['Amaj7', 'Bm7b5', 'D9', 'G13', 'Adim', 'Bbaug'].map(c => chordText(c, 'en'))).toEqual(['Amaj7', 'Bm7♭5', 'D9', 'G13', 'A°', 'B♭+']);
  });
  it('says a tab in words', () => {
    const say = (key: string, vars?: Record<string, string | number>) => t(key, 'en', vars);
    const bars = [bar('8t*3 8 8 q qr', '3/14 2/13 1/0 3/7b9 r3/7 [xx0232]', { chords: 'Am -*4 D' }), bar('q. 8 h', '6/3 h6/5 [mmxxxx]')];
    expect(describeBars(bars, say, 'en')).toEqual([
      'Measure 1. 1: Am: string 3 fret 14, string 2 fret 13, string 1 open; 2: string 3 fret 7, bent to sound like 9, release the bend, string 3 fret 7; 3: D: string 4 open + string 3 fret 2 + string 2 fret 3 + string 1 fret 2; 4: rest.',
      'Measure 2. 1: string 6 fret 3; 2 &: hammer-on string 6 fret 5; 3: strings 6 to 5 muted.',
    ]);
    expect(describeBars([bar('16 8. q h', '1/5 1/7 1/8 1/5')], say, 'en')[0]).toContain('1, part 2 of 4: string 1 fret 7');
    // How it is played, and strums that repeat said once.
    expect(describeBars([bar('8 8 q hr', '6/3_ h6/5~ [xmmmmm]', { fingers: '1 3 -', strokes: 'D - U' })], say, 'en')[0])
      .toBe('Measure 1. 1: string 6 fret 3 (down, finger 1, palm muted), hammer-on string 6 fret 5 (finger 3, with vibrato); 2: strings 5 to 1 muted (up); 3: rest.');
    expect(describeBars([bar('q*4', '[320003]*4')], say, 'en')[0]).toMatch(/fret 3; 2: the same; 3: the same; 4: the same\.$/);
    expect(describeGrip({ name: 'C', chart: 'x32010', fingers: 'x32-1-' }, say)).toBe('From string 6 to 1: x 3 2 0 1 0. Fingers: - 3 2 - 1 -.');
  });
  it('says a line to read by its figures and where they sit, once when it is all on one note', () => {
    const say = (key: string, vars?: Record<string, string | number>) => t(key, 'en', vars);
    const [first, second] = describeStaff([bar('qr 8 8 h', '3/5*3'), bar('q. 8 h', '=3/5 3/5 3/5')], say, 'en');
    expect(first).toMatch(/^4\/4, no key signature\. Measure 1\. an upright zigzag rest; .*joined.*in the 3rd space; /);
    expect(`${first}${second}`.match(/3rd space/g)).toHaveLength(1);
    expect(second).toContain('with a dot after it, tied to the one before');
    const key = { ...bar('q q h', '2/3 1/2 3/0'), key: 'G' as const };
    expect(describeStaff([key], say, 'en')[0]).toMatch(/^4\/4, a key signature of one sharp\. .*on the 4th line; .*on the 5th line; .*on the 2nd line\.$/);
  });
  it('draws a grip with its fingers, its bar and the strings left out', () => {
    const am = gripShape({ name: 'Am', chart: '577555', fingers: '134111' });
    expect(am.barre).toEqual({ fret: 5, strings: [5, 0] });
    expect(am.frets).toEqual({ from: 5, to: 7 });
    const c = gripShape({ name: 'C', chart: 'x32010', fingers: 'x32-1-' });
    expect(c.barre).toBeUndefined();
    expect(c.frets).toEqual({ from: 0, to: 3 });
    expect(c.muted).toEqual([5]);
    expect(c.dots.filter(d => d.root).map(d => [d.position.string, d.label])).toEqual([[4, '3'], [1, '1']]);
  });
  it('reopens as it was left, whatever is saved', () => {
    savePrefs({ view: 'metronome', filters: { ...NO_FILTERS, area: 'sweep', warmup: true } });
    expect(loadPrefs()).toMatchObject({ view: 'metronome', filters: { area: 'sweep', warmup: true }, staff: true });
    localStorage.setItem('musicgame.practicePrefs', '{"view":"x","filters":{"area":"?","level":3},"metronome":{"tempo":9000,"beats":9}}');
    expect(loadPrefs()).toMatchObject({ view: 'exercises', filters: NO_FILTERS, metronome: { tempo: 240, beats: 4 } });
  });
});
