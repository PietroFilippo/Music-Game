import type { Translate } from '../hooks/useI18n';
import { TICKS_PER_QUARTER } from '../music/timing';
import type { Language } from '../types';
import type { Grip } from './library';
import { beatOf, isPlayed, placeBars, type Bar, type PatternEvent } from './pattern';
import { chordText } from './text';

// What a tab shows, in words, for screen readers.

/** When an event starts: "2", "2 &", or "2, part 2 of 3" in a beat that is divided otherwise. */
function countOf(event: PatternEvent, t: Translate, language: Language): string {
  const into = event.onset % TICKS_PER_QUARTER;
  const beat = String(Math.floor(event.onset / TICKS_PER_QUARTER) + 1);
  if (into === 0) return beat;
  if (into === TICKS_PER_QUARTER / 2) return `${beat} ${language === 'pt' ? 'e' : '&'}`;
  const of = event.triplet ? (event.duration === '16' ? 6 : 3) : 4;
  return t('practice.say.part', { beat, n: (into * of) / TICKS_PER_QUARTER + 1, of });
}

const REACHED = { h: 'h', p: 'p', s: 's', r: 'release', '=': 'held', v: 'pulse' } as const;

function eventText(event: PatternEvent, t: Translate): string {
  if (!isPlayed(event)) return t('practice.say.rest');
  const notes = event.notes.map(({ string, fret, dead, bend }) => {
    const s = string + 1;
    if (dead) return t('practice.say.muted', { s });
    if (bend !== undefined) return t('practice.say.bend', { s, f: fret, to: bend });
    return fret === 0 ? t('practice.say.open', { s }) : t('practice.say.fret', { s, f: fret });
  }).join(' + ');
  return event.reach ? `${t(`practice.say.${REACHED[event.reach]}`)} ${notes}` : notes;
}

/** Each measure of a pattern in words: its counts, strings and frets. */
export function describeBars(bars: readonly Bar[], t: Translate, language: Language): string[] {
  const events = placeBars(bars);
  return bars.map((_, i) => {
    const inside = events.filter(e => e.bar === i).map((e, k, all) => {
      const chord = e.chord ? `${chordText(e.chord, language)}: ` : '';
      // Notes that follow each other in a beat need no count of their own when they divide it evenly.
      const sameBeat = k > 0 && beatOf(all[k - 1]) === beatOf(e) && all[k - 1].length === e.length && !e.chord;
      return `${sameBeat ? ', ' : `${k > 0 ? '; ' : ''}${countOf(e, t, language)}: `}${chord}${eventText(e, t)}`;
    });
    return `${t('practice.loop.measure', { n: i + 1 })}. ${inside.join('')}.`;
  });
}

/** A grip in words: what each string does, from the 6th, and the fingers. */
export function describeGrip({ chart, fingers }: Grip, t: Translate): string {
  const frets = chart.includes('.') ? chart.split('.') : [...chart];
  return t('practice.say.grip', { chart: frets.join(' '), fingers: [...fingers].map(f => (f === 'x' ? '-' : f)).join(' ') });
}
