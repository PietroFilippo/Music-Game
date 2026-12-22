import { describe, expect, it } from 'vitest';
import { soundingMidi, vexKeyToMidi, writtenVexKey } from '../music/guitar';
import { KEY_SIGNATURES, keyScale } from '../music/keys';
import { spelledPitchClass } from '../music/notes';
import { EXERCISES } from './library';
import { BAR_TICKS, beamed, placeBars, type Bar } from './pattern';
import { layoutPattern, placeOf, staffBeat } from './layout';
import { neededSigns, writtenKeys } from './staff-room';

const parts = EXERCISES.filter(e => e.reads).flatMap(e => e.parts.map(part => ({ id: e.id, part, name: `${e.id} / ${part.id}` })));
const melodies = parts.filter(p => p.id !== 'read-rhythm');
const SEEDS = Array.from({ length: 250 }, (_, i) => i * 7919);
const played = (bars: Bar[]) => placeBars(bars).filter(e => e.notes.length > 0 && e.reach !== '=');
const nameOf = (key: string) => key[0].toUpperCase() + key.split('/')[0].slice(1);

describe('the lines to read', () => {
  it.each(parts)('$name: four measures that end on a long note, the same from the same seed', ({ part }) => {
    const texts = SEEDS.map(seed => {
      const bars = part.deal!(seed);
      expect(bars).toHaveLength(4);
      const events = placeBars(bars);
      expect(events.at(-1)).toMatchObject({ duration: 'h', start: 4 * BAR_TICKS - 96 });
      expect(events.at(-1)!.notes).toHaveLength(1);
      // Every held note goes on from one that sounds the same.
      events.forEach((e, i) => { if (e.reach === '=') expect(events[i - 1].notes).toEqual(e.notes); });
      return JSON.stringify(bars);
    });
    expect(JSON.stringify(part.deal!(SEEDS[3]))).toBe(texts[3]);
    expect(new Set(texts).size).toBeGreaterThan(SEEDS.length * 0.9);
  });

  it.each(melodies)('$name: a melody in its key, that ends at home and can be sung', ({ id, part }) => {
    for (const seed of SEEDS) {
      const bars = part.deal!(seed);
      const events = played(bars);
      const keys = events.map(e => writtenKeys(e, bars)[0]);
      const midi = keys.map(vexKeyToMidi);
      const what = `${seed}: ${keys.join(' ')}`;
      // What the staff says is what the tab plays.
      expect(midi, what).toEqual(events.map(e => soundingMidi(e.notes[0]) + 12));
      const key = bars[0].key!;
      const { major, minor } = KEY_SIGNATURES[key];
      const home = [major, minor].find(n => `${n.letter}${n.accidental}` === nameOf(keys.at(-1)!));
      expect(home, what).toBeDefined();
      const scale = keyScale(key).map(n => `${n.letter}${n.accidental}`);
      const outside = keys.filter(k => !scale.includes(nameOf(k)));
      if (part.id === 'raised') {
        // Only the seventh, a half step under home, and it goes there.
        expect(home, what).toBe(minor);
        expect(outside.length, what).toBeGreaterThan(0);
        keys.forEach((k, i) => { if (outside.includes(k)) expect(midi[i + 1] - midi[i], what).toBe(1); });
        for (const k of outside) expect(vexKeyToMidi(k) % 12, what).toBe((spelledPitchClass(minor) + 11) % 12);
      } else expect(outside, what).toEqual([]);
      midi.slice(1).forEach((m, i) => {
        const leap = Math.abs(m - midi[i]);
        expect(leap, what).toBeLessThanOrEqual(9);
        expect(leap, what).not.toBe(6);
        // After a fourth or more, the line turns back.
        if (leap >= 5 && i + 2 < midi.length) expect(Math.sign(midi[i + 2] - m), what).toBe(-Math.sign(m - midi[i]));
      });
      // The signature is there for something.
      const signed = KEY_SIGNATURES[key].letters;
      if (signed.length) expect(keys.filter(k => signed.includes(k[0].toUpperCase() as typeof signed[number])).length, what).toBeGreaterThanOrEqual(2);
      // The same note again is on the same string.
      keys.forEach((k, i) => { if (k === keys[i - 1]) expect(events[i].notes, what).toEqual(events[i - 1].notes); });
      const [low, high] = id === 'read-fifth' ? [4, 9] : [0, 4];
      for (const e of events) {
        const [{ fret }] = e.notes;
        expect(fret >= low && fret <= high, what).toBe(true);
        expect(e.finger, what).toBe(fret === 0 ? undefined : id === 'read-fifth' ? String(Math.min(4, Math.max(1, fret - 4))) : String(fret));
      }
    }
  });

  it('stays on the strings its name says', () => {
    const strings = (id: string) => new Set(SEEDS.flatMap(seed => played(parts.find(p => p.name === id)!.part.deal!(seed)).map(e => e.notes[0].string + 1)));
    expect([...strings('read-first / high')].sort()).toEqual([1, 2, 3]);
    expect([...strings('read-first / low')].sort()).toEqual([4, 5, 6]);
    expect(strings('read-first / eighths').size).toBe(6);
  });

  it('takes more of the notes the quizzes were missed on', () => {
    const { part } = parts.find(p => p.name === 'read-keys / one')!;
    const having = (weak: string[]) => SEEDS.filter(seed => played(part.deal!(seed, weak)).some(e => writtenVexKey(e.notes[0]) === 'f#/5')).length;
    expect(having(['f#/5'])).toBeGreaterThan(having([]) * 1.5);
  });

  it('writes no sign that the key signature already gives, and one where the seventh is raised', () => {
    const signsOf = (name: string, seed: number) => {
      const bars = parts.find(p => p.name === name)!.part.deal!(seed);
      return neededSigns(placeBars(bars), bars).flat().filter(Boolean);
    };
    for (const seed of SEEDS) {
      expect(signsOf('read-keys / more', seed)).toEqual([]);
      expect(signsOf('read-keys / raised', seed).length).toBeGreaterThan(0);
    }
  });

  it('leaves room on a phone for every note and the sign before it, and keeps a measure in one piece where it can', () => {
    for (const { part, name } of parts) {
      for (const seed of SEEDS) {
        const bars = part.deal!(seed);
        const events = placeBars(bars);
        const signs = neededSigns(events, bars);
        const flagged = beamed(events).filter(group => group.length === 1).flat();
        for (const available of [230, 290, 330]) {
          const { lines, beatWidth } = layoutPattern(events, 4, {
            available, reads: true, beat: staffBeat(events, signs), keySigns: KEY_SIGNATURES[bars[0].key ?? 'C'].letters.length,
            signs: signs.some((needed, i) => events[i].onset === 0 && needed.some(Boolean)),
          });
          for (const line of lines) {
            const inside = events.map((e, i) => ({ x: placeOf(line, e.start, beatWidth), sign: signs[i].some(Boolean), flag: flagged.includes(e) })).filter(e => e.x !== null);
            // A head is about 12 wide, a sharp 10, and a flag 9 past its head.
            inside.slice(1).forEach(({ x, sign }, i) => expect(x! - inside[i].x!, `${name} ${seed}`).toBeGreaterThanOrEqual(12 + (sign ? 10 : 0) + (inside[i].flag ? 9 : 0)));
          }
          // What phones of 390 and 360 pixels leave.
          if (available === 330) expect(lines, `${name} ${seed}`).toHaveLength(4);
          if (available === 290 && !['raised', 'more'].includes(part.id)) expect(lines, `${name} ${seed}`).toHaveLength(4);
        }
      }
    }
  });

  it('is about what its name says: three halves of a measure at least', () => {
    const count = (id: string, is: (e: ReturnType<typeof played>[number]) => boolean) => Math.min(...SEEDS.map(seed =>
      new Set(placeBars(parts.find(p => p.name === `read-rhythm / ${id}`)!.part.deal!(seed)).filter(is).map(e => Math.floor(e.start / 96))).size));
    expect(count('quarters', e => !e.notes.length)).toBeGreaterThanOrEqual(3);
    expect(count('sixteenths', e => e.duration === '16')).toBeGreaterThanOrEqual(3);
    expect(count('triplets', e => !!e.triplet)).toBeGreaterThanOrEqual(3);
    expect(count('offbeats', e => e.duration === '8' && !e.notes.length)).toBeGreaterThanOrEqual(3);
    expect(count('dots', e => e.reach === '=')).toBeGreaterThanOrEqual(1);
    for (const { part } of parts.filter(p => ['dots', 'rests'].includes(p.part.id))) {
      for (const seed of SEEDS) {
        const events = placeBars(part.deal!(seed));
        expect(events.some(e => e.dot) && events.some(e => e.reach === '=') && (part.id === 'dots' || events.some(e => !e.notes.length)), `${part.id} ${seed}`).toBe(true);
      }
    }
  });
});
