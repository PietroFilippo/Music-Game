import type { Translate } from '../hooks/useI18n';
import { accidentalWords, describeFigure, describeRest, describeSignature, staffPlace } from '../music/staff-place';
import { TICKS_PER_QUARTER } from '../music/timing';
import type { Language } from '../types';
import type { Grip } from './library';
import { beamed, beatOf, covered, isPlayed, placeBars, triplets, type Bar, type PatternEvent } from './pattern';
import { neededSigns, writtenKeys } from './staff-room';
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

const REACHED = { h: 'h', p: 'p', s: 's', S: 'S', r: 'release', '=': 'held', v: 'pulse' } as const;

/** What a chart's drawing shows (see PatternView): said as it looks, since what each sign asks for may be the question. */
export interface Looks {
  letters?: boolean;
  whole?: string;
  /** The ringed events, by their place in the pattern. */
  highlight?: readonly number[];
  ring?: boolean;
}

const sameNotes = (a: PatternEvent | undefined, b: PatternEvent) =>
  !!a && a.notes.length === b.notes.length && a.notes.every((n, i) => n.string === b.notes[i].string && n.fret === b.notes[i].fret && n.dead === b.notes[i].dead);

/** The notes of an event; a strum like the one before it is only "the same". */
function notesText(event: PatternEvent, before: PatternEvent | undefined, t: Translate, looks?: Looks): string {
  if (event.notes.length > 1 && sameNotes(before, event)) return t('practice.say.same');
  if (!looks && event.notes.length > 1 && event.notes.every(n => n.dead)) return t('practice.say.strings', { from: event.notes[0].string + 1, to: event.notes[event.notes.length - 1].string + 1 });
  return event.notes.map(({ string, fret, dead, bend }) => {
    const s = string + 1;
    if (dead) return t(looks ? 'practice.look.x' : 'practice.say.muted', { s });
    if (looks && bend !== undefined) return t('practice.look.bend', { s, f: fret, by: bend - fret === 1 ? '½' : looks.whole ?? 'full' });
    if (bend !== undefined) return t('practice.say.bend', { s, f: fret, to: bend });
    return fret === 0 ? t('practice.say.open', { s }) : t('practice.say.fret', { s, f: fret });
  }).join(' + ');
}

function eventText(event: PatternEvent, before: PatternEvent | undefined, t: Translate): string {
  if (!isPlayed(event)) return t('practice.say.rest');
  const notes = notesText(event, before, t);
  // How it is played, as the marks under the tab say it.
  const how = [
    event.stroke && t(`practice.say.stroke.${event.stroke}`), event.finger && t('practice.say.finger', { n: event.finger }),
    event.palm && t('practice.say.palm'), event.rings && t('practice.say.rings'), event.accent && t('practice.say.accent'),
    event.short && t('practice.say.short'), event.tenuto && t('practice.say.tenuto'), event.vibrato && t('practice.say.vibrato'),
  ].filter(Boolean).join(', ');
  return `${event.reach ? `${t(`practice.say.${REACHED[event.reach]}`)} ` : ''}${notes}${how && ` (${how})`}`;
}

/** Where an event stands under a "P.M." or a "let ring" and its dashed line. */
function under(event: PatternEvent, groups: readonly PatternEvent[][], text: string, t: Translate): string | undefined {
  const group = groups.find(g => g.includes(event));
  if (!group) return undefined;
  if (group.length === 1) return t('practice.look.under', { text });
  const i = group.indexOf(event);
  return i === 0 ? t('practice.look.starts', { text }) : t(i === group.length - 1 ? 'practice.look.ends' : 'practice.look.goesOn');
}

/** An event of a chart as it looks: its numbers, the line that joins it to the one before, and the signs around it. */
function lookText(event: PatternEvent, before: PatternEvent | undefined, looks: Looks, ringed: boolean, spans: { palm: PatternEvent[][]; rings: PatternEvent[][] }, t: Translate): string {
  const ring = ringed && t('practice.look.ringed');
  if (!isPlayed(event)) return [t('practice.say.rest'), ring].filter(Boolean).join(', ');
  const { reach } = event;
  const joined = reach === 'h' || reach === 'p' ? t(looks.letters === false ? 'practice.look.curve' : 'practice.look.curveMarked', { letter: reach })
    : reach === 's' || reach === 'S' || reach === 'r' || reach === '=' ? t(`practice.look.${{ s: 'curveAndLine', S: 'line', r: 'arrowDown', '=': 'tied' }[reach]}`) : '';
  return [
    notesText(event, before, t, looks), joined,
    event.stroke && t(`practice.say.stroke.${event.stroke}`), event.finger && t('practice.say.finger', { n: event.finger }),
    event.short && t('practice.look.dot'), event.tenuto && t('practice.look.dash'), event.accent && t('practice.look.wedge'), event.vibrato && t('practice.look.wave'),
    under(event, spans.palm, 'P.M.', t), under(event, spans.rings, 'let ring', t), ring,
  ].filter(Boolean).join(', ');
}

/** Each measure of a pattern in words: its counts, strings and frets. A chart is said as it `looks`. */
export function describeBars(bars: readonly Bar[], t: Translate, language: Language, looks?: Looks): string[] {
  const events = placeBars(bars);
  const spans = { palm: covered(events, 'palm'), rings: covered(events, 'rings') };
  return bars.map((_, i) => {
    const inside = events.filter(e => e.bar === i).map((e, k, all) => {
      const chord = e.chord ? `${chordText(e.chord, language)}: ` : '';
      // Notes that follow each other in a beat need no count of their own when they divide it evenly.
      const sameBeat = k > 0 && beatOf(all[k - 1]) === beatOf(e) && all[k - 1].length === e.length && !e.chord;
      return `${sameBeat ? ', ' : `${k > 0 ? '; ' : ''}${countOf(e, t, language)}: `}${chord}${looks ? lookText(e, all[k - 1], looks, !!looks.highlight?.includes(events.indexOf(e)), spans, t) : eventText(e, all[k - 1], t)}`;
    });
    if (looks?.ring && i === 0) inside.unshift(`${t('practice.look.ring')} `);
    return `${t('practice.loop.measure', { n: i + 1 })}. ${inside.join('')}.`;
  });
}

/**
 * Each measure of a line to read, as its staff shows it: the figures and where
 * they sit. Neither the notes nor their counts are named, since finding them is
 * the exercise.
 */
export function describeStaff(bars: readonly Bar[], t: Translate, language: Language): string[] {
  const events = placeBars(bars);
  const signs = neededSigns(events, bars);
  const joined = beamed(events).filter(group => group.length > 1).flat();
  const inThree = triplets(events).flatMap(group => group.events);
  // On one pitch the place is said once.
  const first = events.findIndex(isPlayed);
  const places = new Set(events.filter(isPlayed).flatMap(e => writtenKeys(e, bars)));
  const say = (event: PatternEvent, i: number) => {
    const extra = [event.dot && t('practice.say.dot'), event.triplet && inThree.includes(event) && t('practice.say.triplet'), event.reach === '=' && t('practice.say.tied')];
    if (!isPlayed(event)) return [describeRest(event.duration, language), ...extra].filter(Boolean).join(', ');
    const [key] = writtenKeys(event, bars);
    const place = places.size > 1 || i === first ? staffPlace(key, language) : '';
    const sign = signs[i][0] && accidentalWords(key.replace(/^(.)[#b]?/, `$1${signs[i][0]}`), language);
    return [describeFigure(event.duration, language, joined.includes(event)), ...extra, event.notes[0].dead && t('practice.say.crossed'), place, sign].filter(Boolean).join(', ');
  };
  return bars.map((_, bar) => {
    const inside = events.flatMap((e, i) => (e.bar === bar ? [say(e, i)] : []));
    const head = bar === 0 ? `4/4, ${describeSignature(bars[0].key ?? 'C', language)}. ` : '';
    return `${head}${t('practice.loop.measure', { n: bar + 1 })}. ${inside.join('; ')}.`;
  });
}

/** A grip in words: what each string does, from the 6th, and the fingers. */
export function describeGrip({ chart, fingers }: Grip, t: Translate): string {
  const frets = chart.includes('.') ? chart.split('.') : [...chart];
  return t('practice.say.grip', { chart: frets.join(' '), fingers: [...fingers].map(f => (f === 'x' ? '-' : f)).join(' ') });
}
