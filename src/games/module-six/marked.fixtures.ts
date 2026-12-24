import { expect } from 'vitest';
import { t } from '../../i18n';
import type { Translate } from '../../hooks/useI18n';
import { describeBars } from '../../practice/describe';
import { noteBefore, type PatternEvent } from '../../practice/pattern';
import type { Language } from '../../types';
import type { FretboardQuestion, PatternDrawing, QuestionVisual, QuizQuestion } from '../fretboard/model';
import { eventsOf } from './marked';

// For the tests of the two topics about how a note is played: the answers are
// worked out again from what the drawing shows, as it is read aloud, and not
// from the pattern's data.

const translate = (language: Language): Translate => (key, vars) => t(key, language, vars);
export const COUNT = /^(\d)( &| e|, (?:part|parte) \d (?:of|de) \d)?: /;

/** What a drawing shows, event by event, as a screen reader says it: "string 3 fret 7, a dot by the notehead". */
export function shown({ bars, letters, whole = 'full', highlight, ring }: PatternDrawing, language: Language = 'en'): string[] {
  return describeBars(bars, translate(language), language, { letters, whole, highlight, ring }).flatMap((text, i) => {
    const events = eventsOf({ bars }).filter(e => e.bar === i).length;
    const inside = text.replace(/^(Measure|Compasso) \d\. /, '').replace(/\.$/, '');
    // Events are parted by semicolons, or by commas inside an even beat: each begins with a string or a rest.
    const parts = inside.split(/; |, (?=(?:string|corda) \d)|, (?=(?:rest|pausa)\b)/).map(part => part.replace(COUNT, ''));
    expect(parts, text).toHaveLength(events);
    return parts;
  });
}

export const patternOf = (visual: QuestionVisual | undefined): PatternDrawing => {
  if (visual?.kind !== 'pattern') throw new Error('expected a pattern');
  return visual.pattern;
};
export const choiceOf = (q: QuizQuestion | FretboardQuestion) => {
  if (q.answer.kind !== 'choice') throw new Error(`${q.id} is not a choice question`);
  return q.answer;
};
export const labelOf = (q: QuizQuestion, value = choiceOf(q).correct) => choiceOf(q).choices.find(c => c.value === value)!.label;

/** How often a rule about the choices finds the right one; ties share. */
export function success(questions: readonly QuizQuestion[], score: (choice: { value: string; label: string }, i: number, q: QuizQuestion) => number): number {
  return questions.reduce((sum, q) => {
    const { choices, correct } = choiceOf(q);
    const scores = choices.map((c, i) => score(c, i, q));
    const winners = choices.filter((_, i) => scores[i] === Math.max(...scores));
    return sum + (winners.some(c => c.value === correct) ? 1 / winners.length : 0);
  }, 0) / questions.length;
}

/** The share of the questions that the best single answer to each value of a feature gets right. */
export function bestGuess(questions: readonly QuizQuestion[], feature: (q: QuizQuestion) => string | number): number {
  const groups = new Map<string, Map<string, number>>();
  for (const q of questions) {
    const group = groups.get(String(feature(q))) ?? new Map<string, number>();
    group.set(choiceOf(q).correct, (group.get(choiceOf(q).correct) ?? 0) + 1);
    groups.set(String(feature(q)), group);
  }
  return [...groups.values()].reduce((sum, group) => sum + Math.max(...group.values()), 0) / questions.length;
}

/**
 * A line can be played as written: frets within a hand's reach between its slides, slurs on one string in the right
 * direction, and bends with room for the fingers that help.
 */
export function expectPlayable(events: readonly PatternEvent[], id: string) {
  // A slide moves the hand: each stretch of the line between two of them is one position.
  let position: number[] = [];
  const check = () => {
    const fretted = position.filter(fret => fret > 0);
    if (fretted.length) expect(Math.max(...fretted) - Math.min(...fretted), `${id}: ${fretted.join(' ')}`).toBeLessThanOrEqual(4);
  };
  for (const event of events) {
    const { reach, notes } = event;
    for (const note of notes) {
      expect(note.fret, id).toBeLessThanOrEqual(12);
      if (note.bend === undefined) continue;
      expect([1, 2], id).toContain(note.bend - note.fret);
      expect(note.string, `${id}: a bend on string ${note.string + 1}`).toBeLessThanOrEqual(2);
      expect(note.fret, id).toBeGreaterThanOrEqual(5);
      // Its arrow needs the room of a beat.
      expect(event.length, id).toBeGreaterThanOrEqual(48);
    }
    if (reach) {
      expect(notes, id).toHaveLength(1);
      const from = noteBefore(events, event)!;
      const [note, before] = [notes[0], from.notes.find(n => n.string === notes[0].string)!];
      // Nothing between them, and the note before is still sounding.
      expect(from.start + from.length, `${id}: ${reach} at ${event.start}`).toBe(event.start);
      expect(from.short || from.notes.some(n => n.dead), id).toBeFalsy();
      if (reach === 'h') expect(note.fret, id).toBeGreaterThan(before.fret);
      if (reach === 'p') expect(note.fret, id).toBeLessThan(before.fret);
      if (reach === 'h' || reach === 'p') expect(before.bend, id).toBeUndefined();
      if (reach === 's' || reach === 'S') {
        expect(note.fret, id).not.toBe(before.fret);
        expect(Math.min(note.fret, before.fret), id).toBeGreaterThan(0);
        expect(Math.abs(note.fret - before.fret), id).toBeLessThanOrEqual(4);
      }
      if (reach === 'r') expect(before.bend !== undefined && note.fret === before.fret, id).toBe(true);
      if (reach === '=') expect(note.fret, id).toBe(before.fret);
      // The playback carries the sound on through a slur: a bend or a vibrato there would be lost.
      expect(note.bend !== undefined || event.vibrato, id).toBeFalsy();
    }
    if (reach === 's' || reach === 'S') { check(); position = []; }
    position.push(...notes.filter(n => !n.dead).map(n => n.fret));
  }
  check();
}
