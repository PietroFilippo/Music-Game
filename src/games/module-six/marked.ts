import { bar, placeBars, type Bar, type PatternEvent } from '../../practice/pattern';
import type { Language } from '../../types';
import type { PatternDrawing, QuestionSound, QuestionVisual } from '../fretboard/model';
import { atCount } from '../module-five/counting';

// Shared by Module 6's two topics about how a note is played (accents and
// muting; slurs, slides and bends): short lines written as the practice
// section writes its patterns, drawn as a printed chart and heard with their
// marks. Every answer comes from the pattern's own data.

/** A line to read, under a name of its own: the subject of its questions' IDs, so it has no dash. */
export interface MarkedLine {
  id: string;
  bars: readonly Bar[];
}

/** A line from its rows of rhythm and notes, a pair for each bar. */
export const markedLine = (id: string, ...rows: [rhythm: string, notes: string][]): MarkedLine =>
  ({ id, bars: rows.map(([rhythm, notes]) => bar(rhythm, notes)) });

/** Beats a minute these lines are heard at: slow enough for a short eighth note to leave a gap. */
export const MARKED_TEMPO = 72;
export const markedSound = (bars: readonly Bar[], tempo = MARKED_TEMPO): QuestionSound => ({ pattern: { bars, tempo } });
export const chart = (bars: readonly Bar[], options: Omit<PatternDrawing, 'bars'> = {}): QuestionVisual => ({ kind: 'pattern', pattern: { bars, ...options } });

/** Where an event falls, in prose: "no “e” do 2", with its measure where there are several. */
export function whereIn(event: PatternEvent, bars: readonly Bar[], language: Language): string {
  const count = atCount(event.onset, language);
  if (bars.length === 1) return count;
  return language === 'pt' ? `${count} do compasso ${event.bar + 1}` : `${count} of measure ${event.bar + 1}`;
}

export const eventsOf = ({ bars }: Pick<MarkedLine, 'bars'>): PatternEvent[] => placeBars(bars);

/** "a, b e c" / "a, b and c". */
export const listed = (items: readonly string[], language: Language): string => (items.length < 2 ? items.join('')
  : `${items.slice(0, -1).join(', ')} ${language === 'pt' ? 'e' : 'and'} ${items[items.length - 1]}`);

/** A way to choose without reading the music: it scores each choice, and the highest wins. */
export type ChoiceRule<T> = (choice: T, all: readonly T[]) => number;

/** How often a rule finds the right choice, the first of `all`: 1, 0, or a share where several tie. */
export function ruleFinds<T>(rule: ChoiceRule<T>, all: readonly T[]): number {
  const scores = all.map(choice => rule(choice, all));
  const best = Math.max(...scores);
  return scores[0] === best ? 1 / scores.filter(score => score === best).length : 0;
}

/**
 * Three wrong choices for each question of a bank, from the misreadings that
 * fit it, the commonest first. They are taken so that over the bank each rule
 * finds the right one about as often as chance: one that has found it too
 * often so far is steered away from. The same every time, in every language.
 */
export function balancedWrongs<T>(bank: readonly { right: T; wrongs: readonly T[] }[], rules: readonly ChoiceRule<T>[]): T[][] {
  const totals = rules.map(() => 0);
  return bank.map(({ right, wrongs }, n) => {
    const triples = wrongs.flatMap((a, i) => wrongs.slice(i + 1).flatMap((b, j) =>
      wrongs.slice(i + j + 2).map((c, k) => ({ picked: [a, b, c], late: 3 * i + 2 * j + k }))));
    if (!triples.length) throw new Error(`Question ${n + 1} has too few misreadings`);
    const cost = ({ picked, late }: typeof triples[number]) =>
      rules.reduce((sum, rule, r) => sum + (totals[r] + ruleFinds(rule, [right, ...picked]) - (n + 1) / 4) ** 2, 0) + late * 0.01;
    const best = triples.reduce((a, b) => (cost(b) < cost(a) - 1e-9 ? b : a));
    rules.forEach((rule, r) => { totals[r] += ruleFinds(rule, [right, ...best.picked]); });
    return best.picked;
  });
}
