import { OPEN_STRING_MIDI, soundingMidi, vexKeyToMidi, type FretPosition } from '../music/guitar';
import type { KeyId } from '../music/keys';
import { DURATION_TICKS, TICKS_PER_QUARTER, type Duration } from '../music/timing';
import type { LoopClick, LoopPlan, LoopVoice } from '../audio/loop';

// The patterns of the practice section, written as short text next to their
// exercise and read into events placed in time. A bar has a row of rhythm and a
// row of notes, and may have rows of fingers, strokes and chord names:
//
//   bar('16*16', '1/5*4 1/7*4 1/8*4 1/7*4', { fingers: '1*4 3*4 4*4 3*4', strokes: 'D U' })
//
// Rhythm: w h q 8 16, then "." (dotted), "t" (triplet), "r" (rest): "8 8 q", "8t*12", "qt 8t", "qr".
// Notes, one per value that is not a rest: string/fret, the 1st string being the thinnest.
//   "3/7+2/8" together; "[x32010]" a chord, 6th string first ("[8.10.10.x.x.x]" with frets above 9);
//   "3/x" muted. How it is reached, before it: h hammer-on, p pull-off, s slide, r a bend released,
//   = held (not played again), v a pulse of vibrato on the held note. After it: "b9" bent up until it
//   sounds like fret 9, "~" vibrato, "." cut short, "_" muted with the palm.
// "*n" repeats any token. Fingers and strokes repeat from their start when the row is shorter; "-" is none.

export type Reach = 'h' | 'p' | 's' | 'r' | '=' | 'v';
/** D and U with the pick; t i m a, the fingers of the picking hand; T, a tap. */
export type Stroke = 'D' | 'U' | 't' | 'i' | 'm' | 'a' | 'T';

export interface PatternNote extends FretPosition {
  /** Muted: only the click of the pick is heard. */
  dead?: boolean;
  /** Bent up until it sounds like this fret. */
  bend?: number;
}

export interface PatternEvent {
  duration: Duration;
  dot?: boolean;
  triplet?: boolean;
  /** The notes sounding together, the thickest string first; empty in a rest. */
  notes: PatternNote[];
  reach?: Reach;
  vibrato?: boolean;
  /** Cut short: the note stops at half its value. */
  short?: boolean;
  /** Played with the palm resting on the bridge. */
  palm?: boolean;
  finger?: string;
  stroke?: Stroke;
  /** A chord name written above, from here on. */
  chord?: string;
  /** Its bar, from 0, and where it starts, in ticks from the start of its bar and of the pattern. */
  bar: number;
  onset: number;
  start: number;
  length: number;
}

export interface Bar {
  events: PatternEvent[];
  /** Spell the notes between naturals as flats. */
  flats?: boolean;
  /** The chord its notes are named from, as degrees: "A", "Eb". */
  root?: string;
  /** One written note that takes its neighbor's name, for a raised or lowered chord tone: "f=e#". */
  respell?: string;
  /** Its key signature, by the major key: the same in every bar of a pattern. */
  key?: KeyId;
}

interface Rows {
  fingers?: string;
  strokes?: string;
  /** One per event, rests included; "-" for none. */
  chords?: string;
  flats?: boolean;
  root?: string;
  respell?: string;
}

/** Beats in a bar: every pattern is in 4/4. */
export const BEATS = 4;
export const BAR_TICKS = BEATS * TICKS_PER_QUARTER;

const expand = (row: string): string[] => row.trim().split(/\s+/).filter(Boolean).flatMap(token => {
  const repeated = token.match(/^(.+)\*(\d+)$/);
  return repeated ? Array<string>(Number(repeated[2])).fill(repeated[1]) : [token];
});

function parseNote(text: string): PatternNote {
  const match = text.match(/^([1-6])\/(\d+|x)(?:b(\d+))?$/);
  if (!match) throw new Error(`Unknown note "${text}"`);
  const string = Number(match[1]) - 1;
  if (match[2] === 'x') return { string, fret: 0, dead: true };
  return { string, fret: Number(match[2]), ...(match[3] && { bend: Number(match[3]) }) };
}

/** A chord as charts write it, 6th string first: "x32010", or "8.10.10.x.x.x" with frets above 9. */
export function parseChord(chart: string): PatternNote[] {
  const cells = chart.includes('.') ? chart.split('.') : [...chart];
  if (cells.length !== 6) throw new Error(`A chord needs six strings: "${chart}"`);
  return cells.flatMap((cell, i): PatternNote[] => {
    const string = 5 - i;
    if (cell === 'x') return [];
    if (cell === 'm') return [{ string, fret: 0, dead: true }];
    return [{ string, fret: Number(cell) }];
  });
}

function parseNotes(token: string): Pick<PatternEvent, 'notes' | 'reach' | 'vibrato' | 'short' | 'palm'> {
  const match = token.match(/^([hpsrv=]?)(\[[\dxm.]+\]|[\dx/+b]+)(~?)(\.?)(_?)$/);
  if (!match) throw new Error(`Unknown notes "${token}"`);
  const [, reach, body, vibrato, short, palm] = match;
  const notes = body.startsWith('[') ? parseChord(body.slice(1, -1)) : body.split('+').map(parseNote);
  return {
    notes: notes.sort((a, b) => b.string - a.string),
    ...(reach && { reach: reach as Reach }), ...(vibrato && { vibrato: true }), ...(short && { short: true }), ...(palm && { palm: true }),
  };
}

const STROKES = ['D', 'U', 't', 'i', 'm', 'a', 'T'];

/** One bar of a pattern, from its rows. */
export function bar(rhythm: string, notes: string, rows: Rows = {}): Bar {
  const played = expand(notes);
  const fingers = expand(rows.fingers ?? '');
  const strokes = expand(rows.strokes ?? '');
  const chords = expand(rows.chords ?? '');
  let k = 0;
  let onset = 0;
  const events = expand(rhythm).map((token, i): PatternEvent => {
    const match = token.match(/^(w|h|q|8|16)(\.?)(t?)(r?)$/);
    if (!match) throw new Error(`Unknown value "${token}"`);
    const duration = match[1] as Duration;
    const length = DURATION_TICKS[duration] * (match[2] ? 1.5 : 1) * (match[3] ? 2 / 3 : 1);
    const timed = {
      duration, ...(match[2] && { dot: true }), ...(match[3] && { triplet: true }),
      ...(chords[i] && chords[i] !== '-' && { chord: chords[i] }),
      bar: 0, onset, start: onset, length,
    };
    onset += length;
    if (match[4]) return { ...timed, notes: [] };
    if (k >= played.length) throw new Error(`"${rhythm}" has more values than notes in "${notes}"`);
    const finger = fingers.length ? fingers[k % fingers.length] : '-';
    const stroke = strokes.length ? strokes[k % strokes.length] : '-';
    if (stroke !== '-' && !STROKES.includes(stroke)) throw new Error(`Unknown stroke "${stroke}"`);
    return {
      ...timed, ...parseNotes(played[k++]),
      ...(finger !== '-' && { finger }), ...(stroke !== '-' && { stroke: stroke as Stroke }),
    };
  });
  if (k !== played.length) throw new Error(`"${notes}" has more notes than values in "${rhythm}"`);
  if (onset !== BAR_TICKS) throw new Error(`"${rhythm}" lasts ${onset / TICKS_PER_QUARTER} beats`);
  const { flats, root, respell } = rows;
  return { events, ...(flats && { flats }), ...(root && { root }), ...(respell && { respell }) };
}

/** Bars one after another, each event placed in the whole. */
export const placeBars = (bars: readonly Bar[]): PatternEvent[] =>
  bars.flatMap((b, i) => b.events.map(event => ({ ...event, bar: i, start: i * BAR_TICKS + event.onset })));

/** The pitch a note sounds, bend included. */
export const noteSound = (note: PatternNote): number =>
  (note.bend === undefined ? soundingMidi(note) : OPEN_STRING_MIDI[note.string] + note.bend);

/** How many notes start in each beat of a bar: what a click is divided into. */
export function notesPerBeat(events: readonly PatternEvent[], barIndex: number): number[] {
  return Array.from({ length: BEATS }, (_, beat) => events.filter(e =>
    e.bar === barIndex && e.notes.length > 0 && e.reach !== '=' && Math.floor(e.onset / TICKS_PER_QUARTER) === beat).length);
}

/** Which beats of a bar the click sounds on. */
export const CLICK_MODES = ['every', 'two-four', 'one'] as const;
export type ClickMode = typeof CLICK_MODES[number];
export const CLICKED: Record<ClickMode, readonly number[]> = { every: [0, 1, 2, 3], 'two-four': [1, 3], one: [0] };

export interface SoundOptions {
  /** Notes go on ringing until their string is played again, as written "let ring". */
  ring?: boolean;
  clicks?: ClickMode;
}

// Levels of the notes in a playback: chords are several notes at once, and a slurred note is softer than a picked one.
const NOTE_GAIN = 0.24;
const CHORD_GAIN = 0.13;
const SLUR = 0.75;
/** The time between the strings of a strum, in seconds. */
const STRUM = 0.012;
/** How long a ringing note is held at most, in ticks: two bars. */
const MAX_RING = 2 * BAR_TICKS;
/** How far a pulse of vibrato goes up, in semitones. */
const PULSE = 0.4;

/** What a pattern sounds like, for the loop player: its notes, its clicks and a bar of clicks to count in. */
export function patternPlan(bars: readonly Bar[], { ring = false, clicks = 'every' }: SoundOptions = {}): LoopPlan {
  const events = placeBars(bars);
  const length = bars.length * BAR_TICKS;
  const voices: LoopVoice[] = [];
  // The voice last sounding on each string, which held, released and pulsing notes continue.
  const sounding = new Map<number, LoopVoice>();
  events.forEach((event, i) => {
    const { notes, reach, start, stroke } = event;
    const chord = notes.length > 1;
    const lasts = event.short ? event.length / 2 : event.length;
    notes.forEach((note, order) => {
      const before = sounding.get(note.string);
      if (before && (reach === '=' || reach === 'r' || reach === 'v')) {
        const at = start - before.tick;
        before.ticks = at + lasts;
        if (reach === 'r') before.bends = [...(before.bends ?? []), { tick: at, semitones: 0 }];
        if (reach === 'v') before.bends = [...(before.bends ?? []), { tick: at, semitones: PULSE }, { tick: at + lasts / 2, semitones: 0 }];
        return;
      }
      const ringing = events.slice(i + 1).find(e => e.notes.some(n => n.string === note.string));
      const voice: LoopVoice = {
        tick: start,
        ticks: ring && !note.dead ? Math.min((ringing?.start ?? length) - start, MAX_RING) : lasts,
        midi: soundingMidi(note),
        gain: (chord ? CHORD_GAIN : NOTE_GAIN) * (reach === 'h' || reach === 'p' || reach === 's' ? SLUR : 1),
        tone: note.dead ? 'dead' : event.palm ? 'mute' : 'open',
        // Down strums start on the thickest string, up strums on the thinnest.
        ...(chord && { delay: STRUM * (stroke === 'U' ? notes.length - 1 - order : order) }),
        ...(note.bend !== undefined && { bends: [{ tick: 0, semitones: note.bend - note.fret }] }),
        ...(event.vibrato && { vibrato: true }),
      };
      voices.push(voice);
      sounding.set(note.string, voice);
    });
  });
  const click = (tick: number, beat: number): LoopClick => ({ tick, level: beat === 0 ? 2 : 1 });
  return {
    beat: TICKS_PER_QUARTER,
    length,
    voices,
    clicks: bars.flatMap((_, b) => CLICKED[clicks].map(beat => click(b * BAR_TICKS + beat * TICKS_PER_QUARTER, beat))),
    // The count-in always clicks every beat, so the player can find the time first.
    countIn: { length: BAR_TICKS, clicks: CLICKED.every.map(beat => click(beat * TICKS_PER_QUARTER, beat)) },
  };
}

export const isPlayed = (event: PatternEvent): boolean => event.notes.length > 0;
const isShort = (event: PatternEvent) => event.duration === '8' || event.duration === '16';
export const beatOf = (event: PatternEvent): number => Math.floor(event.start / TICKS_PER_QUARTER);

/** The notes shorter than a beat, in groups under one beam: neighbors in the same beat. One alone keeps its flag. */
export function beamed(events: readonly PatternEvent[]): PatternEvent[][] {
  const groups: PatternEvent[][] = [];
  for (const event of events) {
    const last = groups[groups.length - 1];
    if (!isPlayed(event) || !isShort(event)) groups.push([]);
    else if (last?.length && beatOf(last[0]) === beatOf(event)) last.push(event);
    else groups.push([event]);
  }
  return groups.filter(group => group.length > 0);
}

export interface TripletGroup {
  events: PatternEvent[];
  /** The number written over it: 3, or 6 for a beat of triplet sixteenths. */
  count: 3 | 6;
  /** All its notes under one beam, which need no bracket over the number. */
  joined: boolean;
}

/** The triplets, beat by beat. */
export function triplets(events: readonly PatternEvent[]): TripletGroup[] {
  const beats = new Map<number, PatternEvent[]>();
  for (const event of events) if (event.triplet) beats.set(beatOf(event), [...(beats.get(beatOf(event)) ?? []), event]);
  return [...beats.values()].map(group => {
    const count = group.length === 6 ? 6 : 3;
    return { events: group, count, joined: group.length === count && group.every(e => isPlayed(e) && isShort(e)) };
  });
}

// A chord tone's distance from the root, in the words of the lessons and of Reference.
const DEGREES = ['1', '♭9', '9', '♭3', '3', '4', '♭5', '5', '♯5', '6', '♭7', '7'];

/** The pitch class of a name such as "A", "F#" or "Eb". */
export const pitchOf = (name: string): number => vexKeyToMidi(`${name.toLowerCase()}/4`) % 12;

/** What a note is in the chord named by its bar's root: "1", "♭3", "5". */
export const degreeOf = (note: PatternNote, root: string): string =>
  DEGREES[(noteSound(note) - pitchOf(root) + 120) % 12];
