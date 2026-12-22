import { describe, expect, it } from 'vitest';
import { PRACTICE_IDS } from '../ids';
import { parseChord, noteSound, pitchOf, placeBars, type PatternEvent } from '../pattern';
import { EXERCISES, SECTIONS, SECTION_IDS, sectionOf, type Exercise } from './index';

const parts = EXERCISES.flatMap(e => e.parts.map(part => ({ exercise: e, part, name: `${e.id} / ${part.id}` })));
const texts = (e: Exercise) => [
  e.title, e.purpose, e.done, e.music, ...e.how, ...e.faults.flatMap(f => [f.fault, f.fix]),
  ...e.parts.flatMap(p => [p.name, ...(p.note ? [p.note] : [])]),
];
/** The last note played on a string before an event; the pattern goes round, so its end comes before its start. */
const before = (events: PatternEvent[], i: number, string: number) => {
  for (let k = 1; k <= events.length; k++) {
    const note = events[(i - k + events.length) % events.length].notes.find(n => n.string === string);
    if (note) return { note, wrapped: k > i };
  }
  return null;
};

describe('the exercise library', () => {
  it('has every exercise once, in the order of its ids, with its techniques in the order of its section', () => {
    expect(EXERCISES.map(e => e.id)).toEqual([...PRACTICE_IDS]);
    for (const section of SECTION_IDS) {
      const used = [...new Set(EXERCISES.filter(e => sectionOf(e.technique) === section).map(e => e.technique))];
      expect(used).toEqual([...SECTIONS[section]]);
    }
  });

  it('says everything in both languages, with the same notes named in each', () => {
    const named = (text: string) => (text.match(/\{[A-G][#b]?\}/g) ?? []).sort().join('');
    for (const e of EXERCISES) {
      for (const { pt, en } of texts(e)) {
        expect(pt.trim() && en.trim(), e.id).toBeTruthy();
        expect(named(pt), `${e.id}: ${pt}`).toBe(named(en));
      }
      expect(new Set(e.parts.map(p => p.id)).size, e.id).toBe(e.parts.length);
    }
  });

  it('puts first only exercises that exist and do not lead back to it', () => {
    const needs = (id: string, seen: string[] = []): void => {
      expect(seen, id).not.toContain(id);
      EXERCISES.find(e => e.id === id)!.before?.forEach(b => needs(b, [...seen, id]));
    };
    PRACTICE_IDS.forEach(id => needs(id));
  });

  it.each(parts)('$name can be played as written', ({ part }) => {
    const events = placeBars(part.bars);
    expect(part.tempo.start).toBeLessThan(part.tempo.goal);
    events.forEach((event, i) => {
      for (const note of event.notes) {
        expect(note.fret).toBeLessThanOrEqual(15);
        // A bend goes up, by a whole step at most.
        if (note.bend !== undefined) expect([1, 2]).toContain(note.bend - note.fret);
      }
      const { reach } = event;
      if (!reach) return;
      expect(event.notes).toHaveLength(1);
      const [note] = event.notes;
      const from = before(events, i, note.string);
      expect(from && !from.wrapped, `${reach} at ${event.start}`).toBe(true);
      if (reach === 'h') expect(note.fret).toBeGreaterThan(from!.note.fret);
      if (reach === 'p') expect(note.fret).toBeLessThan(from!.note.fret);
      if (reach === 's') expect(note.fret).not.toBe(from!.note.fret);
      if (reach === 'r') expect(from!.note.bend !== undefined && note.fret === from!.note.fret).toBe(true);
      if (reach === '=' || reach === 'v') expect(note.fret).toBe(from!.note.fret);
      // Only the fretting hand makes these, except a slide between two picked notes.
      if (reach !== 's') expect(event.stroke).toBeUndefined();
    });
  });

  it.each(parts.filter(p => p.part.notes))('$name plays the notes it names', ({ part }) => {
    const played = new Set(placeBars(part.bars).flatMap(e => e.notes.filter(n => !n.dead).map(n => noteSound(n) % 12)));
    expect([...played].sort()).toEqual([...new Set(part.notes!.split(' ').map(pitchOf))].sort());
  });

  it.each(parts.filter(p => p.part.grips))('$name shows the chords it plays, with a finger for every fretted string', ({ part }) => {
    for (const { chart, fingers } of part.grips!) {
      const cells = chart.includes('.') ? chart.split('.') : [...chart];
      expect(fingers).toHaveLength(6);
      cells.forEach((cell, i) => expect(fingers[i], chart).toMatch(cell === 'x' ? /x/ : cell === '0' ? /-/ : /[1-4]/));
      // A higher finger is never behind a lower one.
      const placed = parseChord(chart).filter(n => n.fret > 0).map(n => ({ fret: n.fret, finger: Number(fingers[5 - n.string]) }));
      for (const a of placed) for (const b of placed) if (a.finger < b.finger) expect(a.fret, chart).toBeLessThanOrEqual(b.fret);
    }
  });

  it('sweeps in one direction across strings and turns on a single one', () => {
    for (const { part, name } of parts.filter(p => p.exercise.technique === 'sweep' && p.part.id !== 'loop')) {
      const picked = placeBars(part.bars).filter(e => e.notes.length && e.reach !== '=');
      picked.slice(1).forEach((event, i) => {
        const [from, to] = [picked[i].notes[0].string, event.notes[0].string];
        if (from === to || !event.stroke) return;
        // Downstrokes go to thinner strings, upstrokes to thicker ones.
        expect(event.stroke, `${name} at ${event.start}`).toBe(to < from ? 'D' : 'U');
      });
    }
  });
});
