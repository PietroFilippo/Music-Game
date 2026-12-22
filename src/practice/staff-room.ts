import { OPEN_STRING_MIDI, writtenVexKey } from '../music/guitar';
import { staffStep } from '../music/staff-place';
import type { Bar, PatternEvent, PatternNote } from './pattern';

// How the staff over a tab writes its notes and how tall it is: kept apart from
// the drawing, so the page can leave its room before VexFlow has loaded.

/** The written note of a place on the neck, as VexFlow names it: a bent note is written where it sounds. */
export function writtenKey(note: PatternNote, { flats, respell }: Pick<Bar, 'flats' | 'respell'> = {}): string {
  const fret = note.dead ? 0 : note.bend ?? note.fret;
  const key = writtenVexKey({ string: note.string, fret }, flats ? 'b' : '#');
  const [name, octave] = key.split('/');
  const [from, to] = respell?.split('=') ?? [];
  return name === from ? `${to}/${octave}` : key;
}

const sounding = (note: PatternNote) => OPEN_STRING_MIDI[note.string] + (note.bend ?? note.fret);

/** The notes of an event from the lowest up, each written once. */
export const writtenKeys = (event: PatternEvent, bars: readonly Bar[]): string[] =>
  [...new Set([...event.notes].sort((a, b) => sounding(a) - sounding(b)).map(note => writtenKey(note, bars[event.bar])))];

/**
 * The sign each written note needs, by event and then by note: a sharp or flat
 * holds until the bar line, and a natural sign takes it back. A line of the
 * page that begins inside a bar, at tick `lineStart`, writes them again.
 */
export function neededSigns(events: readonly PatternEvent[], bars: readonly Bar[], lineStart = 0): ('' | '#' | 'b' | 'n')[][] {
  let bar = -1;
  let inForce = new Map<string, string>();
  return events.map(event => {
    if (event.bar !== bar || event.start === lineStart) {
      bar = event.bar;
      inForce = new Map();
    }
    return writtenKeys(event, bars).map(key => {
      const [name, octave] = key.split('/');
      const place = `${name[0]}/${octave}`;
      const sign = name.slice(1);
      const before = inForce.get(place) ?? '';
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
const STAFF = 40;
const STEM = 36;
const PAD = 7;

/** The room the staff needs for the highest and lowest notes of a pattern, the same on every line. */
export function staffHeight(events: readonly PatternEvent[], bars: readonly Bar[]): StaffRoom {
  // The treble clef reaches a little above and below the staff.
  let above = 14;
  let below = 18;
  for (const event of events) {
    if (!event.notes.length) continue;
    const steps = writtenKeys(event, bars).map(staffStep);
    const [low, high] = [Math.min(...steps), Math.max(...steps)];
    const y = (step: number) => (8 - step) * HALF_LINE;
    // Beamed notes share a stem direction, so either may be needed: room is left for a stem on the notes' own side.
    const up = 4 - low > high - 4;
    const stem = event.duration === 'w' ? 0 : STEM;
    above = Math.max(above, (up ? stem : HALF_LINE) - y(high));
    below = Math.max(below, y(low) + (up ? HALF_LINE : stem) - STAFF);
  }
  // The "3" of a triplet and its bracket go over the stems.
  if (events.some(e => e.triplet)) above += 18;
  return { height: Math.ceil(above + STAFF + below + 2 * PAD), top: Math.ceil(above + PAD) };
}
