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
