import { OPEN_STRING_MIDI, writtenVexKey } from '../music/guitar';
import { signatureSign } from '../music/keys';
import type { LetterNote } from '../music/notes';
import { staffStep } from '../music/staff-place';
import { beamed, slurred, type Bar, type PatternEvent, type PatternNote } from './pattern';

// How the staff over a tab writes its notes and how tall it is: kept apart from
// the drawing, so the page can leave its room before VexFlow has loaded.

/** The written note of a place on the neck, as VexFlow names it: a bent note is written where it sounds. */
export function writtenKey(note: PatternNote, { flats, respell }: Pick<Bar, 'flats' | 'respell'> = {}): string {
  const fret = note.dead ? 0 : note.bend ?? note.fret;
  const key = writtenVexKey({ string: note.string, fret }, flats ? 'b' : '#');
  const [name, octave] = key.split('/');
  const [from, to] = respell?.split('=') ?? [];
  if (name !== from) return key;
  // The octave's number changes at C: the B under it is also called C flat, and the C above a B, B sharp.
  return `${to}/${Number(octave) + (to === 'cb' ? 1 : to === 'b#' ? -1 : 0)}`;
}

/** The name of a written note, without its octave: "bb/4" is "Bb". */
export const nameOf = (key: string): string => `${key[0].toUpperCase()}${key.split('/')[0].slice(1)}`;

const sounding = (note: PatternNote) => OPEN_STRING_MIDI[note.string] + (note.bend ?? note.fret);

/** The notes of an event from the lowest up, each written once. Muted strings around one that sounds are left to the tab. */
export function writtenKeys(event: PatternEvent, bars: readonly Bar[]): string[] {
  const heard = event.notes.filter(note => !note.dead);
  const notes = heard.length ? heard : event.notes;
  return [...new Set([...notes].sort((a, b) => sounding(a) - sounding(b)).map(note => writtenKey(note, bars[event.bar])))];
}

/**
 * The sign each written note needs, by event and then by note: a sharp or flat
 * holds until the bar line, and a natural sign takes it back. What the key
 * signature gives needs none. A line of the page that begins inside
 * a bar, at tick `lineStart`, writes them again.
 */
export function neededSigns(events: readonly PatternEvent[], bars: readonly Bar[], lineStart = 0): ('' | '#' | 'b' | 'n')[][] {
  let bar = -1;
  let begun = false;
  let inForce = new Map<string, string>();
  return events.map(event => {
    // The line's first note may come after its start, when the one before it is still sounding there.
    const first = !begun && event.start >= lineStart;
    if (event.bar !== bar || first) {
      begun ||= first;
      bar = event.bar;
      inForce = new Map();
    }
    // Muted strings are written without signs, and change none; a tie brings its sign along over the bar line, for its own note alone.
    if (event.notes.every(note => note.dead) || (event.reach === '=' && event.onset === 0)) return writtenKeys(event, bars).map(() => '');
    return writtenKeys(event, bars).map(key => {
      const [name, octave] = key.split('/');
      const place = `${name[0]}/${octave}`;
      const sign = name.slice(1);
      const before = inForce.get(place) ?? signatureSign(bars[event.bar].key ?? 'C', name[0].toUpperCase() as LetterNote);
      inForce.set(place, sign);
      return sign === before ? '' : (sign || 'n') as '#' | 'b' | 'n';
    });
  });
}

export interface StaffRoom {
  height: number;
  /** The y of the top line. */
  top: number;
}

const HALF_LINE = 5;
/** How far a sharp or flat reaches above and below the middle of its note. */
const SIGN = 16;
const STAFF = 40;
const STEM = 36;
/** A slanted beam makes some stems of its group longer. */
const SLOPE = 4;
/** How far a chart's slur arches beyond the heads it covers. */
const SLUR = 15;
/** The staff's middle line, in steps from its lowest. */
const MIDDLE = 4;
const PAD = 7;

/** The room the staff needs for the highest and lowest notes of a pattern, the same on every line. `chart`: with a chart's slurs (see PatternView). */
export function staffHeight(events: readonly PatternEvent[], bars: readonly Bar[], chart = false): StaffRoom {
  // The treble clef reaches a little above and below the staff.
  let above = 14;
  let below = 18;
  const y = (step: number) => (8 - step) * HALF_LINE;
  const signs = neededSigns(events, bars);
  const signed = new Set(events.filter((_, i) => signs[i].some(Boolean)));
  const arched = new Set(chart ? slurred(events, ['h', 'p', 's', 'r']).flat() : []);
  const stepsOf = (event: PatternEvent) => writtenKeys(event, bars).map(staffStep);
  const leave = (event: PatternEvent, up: boolean, stem: number) => {
    const steps = stepsOf(event);
    // On the other side of the heads, a staccato dot or a tenuto's dash may follow, and an accent beyond them.
    const marks = (event.short || event.tenuto ? 2 : 0) + (event.accent ? 3 : 0);
    const heads = Math.max((1 + marks) * HALF_LINE + (arched.has(event) ? SLUR : 0), signed.has(event) ? SIGN : 0);
    above = Math.max(above, (up ? Math.max(stem, heads) : heads) - y(Math.max(...steps)));
    below = Math.max(below, y(Math.min(...steps)) + (up ? heads : Math.max(stem, heads)) - STAFF);
  };
  // Stems go as VexFlow sends them: a note alone away from the middle line, a beamed group all to the side its notes leave free.
  const joined = beamed(events).filter(group => group.length > 1);
  for (const group of joined) {
    const up = group.flatMap(stepsOf).reduce((sum, step) => sum + step - MIDDLE, 0) < 0;
    for (const event of group) leave(event, up, STEM + SLOPE);
  }
  for (const event of events) {
    if (!event.notes.length || joined.some(group => group.includes(event))) continue;
    const steps = stepsOf(event);
    leave(event, Math.min(...steps) + Math.max(...steps) < 2 * MIDDLE, event.duration === 'w' ? 0 : STEM);
  }
  // The "3" of a triplet and its bracket go over the stems.
  if (events.some(e => e.triplet)) above += 18;
  return { height: Math.ceil(above + STAFF + below + 2 * PAD), top: Math.ceil(above + PAD) };
}
