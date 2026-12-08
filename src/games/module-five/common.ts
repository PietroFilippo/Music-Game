import type { FretMarker, MarkerTone } from '../../components/Fretboard';
import { fretsForVexKey, positionKey, type FretPosition } from '../../music/guitar';
import { LETTERS, spell, type Accidental, type LetterNote, type SpelledNote } from '../../music/notes';
import { NECK_FRETS, type BoardView, type Choice, type Copy, type NotatedPosition } from '../fretboard/model';

// Shared by Module 5's question banks and lessons. Every pitch is a written
// guitar pitch, as a VexFlow key such as 'bb/3'; the guitar sounds an octave lower.

/** First position: the index finger on fret 1, one finger per fret, frets 0–4. */
export const FIRST_POSITION: [number, number] = [0, 4];
const FIRST_POSITION_LAST_FRET = FIRST_POSITION[1];

// Between the naturals, the spelling common keys use: F♯, C♯ and G♯ from
// G, D and A major; B♭ and E♭ from F and B♭ major. One spelling per pitch,
// so every question and lesson writes the same note the same way.
const READING_SPELLING: Record<number, '#' | 'b'> = { 1: '#', 3: 'b', 6: '#', 8: '#', 10: 'b' };

export interface WrittenNote extends SpelledNote {
  octave: number;
}

export function parseVexKey(vexKey: string): WrittenNote {
  const [name, octave] = vexKey.split('/');
  return { letter: name[0].toUpperCase() as LetterNote, accidental: name.slice(1) as Accidental, octave: Number(octave) };
}

export function vexKeyOf({ letter, accidental, octave }: WrittenNote): string {
  return `${letter.toLowerCase()}${accidental}/${octave}`;
}

/** The written note for a MIDI number, spelled as Module 5 spells it. */
export function readingVexKey(writtenMidi: number): string {
  const note = spell(writtenMidi % 12, READING_SPELLING[writtenMidi % 12] ?? '#');
  // B♯ and C♭ are never used, so the octave is the MIDI number's.
  return vexKeyOf({ ...note, octave: Math.floor(writtenMidi / 12) - 1 });
}

/** The natural note `steps` lines and spaces above (or below) a written note, ignoring its accidental. */
export function diatonicShift(vexKey: string, steps: number): string {
  const { letter, octave } = parseVexKey(vexKey);
  const index = octave * 7 + LETTERS.indexOf(letter) + steps;
  return vexKeyOf({ letter: LETTERS[((index % 7) + 7) % 7], accidental: '', octave: Math.floor(index / 7) });
}

/** The same written note an octave up or down. */
export const octaveShift = (vexKey: string, octaves: number) => {
  const note = parseVexKey(vexKey);
  return vexKeyOf({ ...note, octave: note.octave + octaves });
};

/** Every place on frets 0–12 that plays the written note, lowest fret first. */
export const placesOf = (vexKey: string) => fretsForVexKey(vexKey, NECK_FRETS);
/** The written note's places in first position: one, or two for B4. */
export const firstPositionOf = (vexKey: string) => fretsForVexKey(vexKey, FIRST_POSITION_LAST_FRET);

/** The position and its spelling, for the feedback's tab and staff. */
export const notated = (p: FretPosition, vexKey: string): NotatedPosition =>
  (parseVexKey(vexKey).accidental === 'b' ? { ...p, flat: true } : p);

// Lines and spaces counted from the bottom line (E4, step 0) up to F5 (step 8).
const STAFF_STEP_E4 = 4 * 7 + LETTERS.indexOf('E');
const staffStep = (vexKey: string) => {
  const { letter, octave } = parseVexKey(vexKey);
  return octave * 7 + LETTERS.indexOf(letter) - STAFF_STEP_E4;
};

/** Whether the written note sits below the staff (D4 and lower). */
export const isBelowStaff = (vexKey: string) => staffStep(vexKey) < 0;

/** Module 5's wording helpers, on top of the shared ones. */
export function readingCopy(c: Copy) {
  const { text } = c;
  const ordinalPt = (n: number, feminine: boolean) => `${n}${feminine ? 'ª' : 'º'}`;
  const ordinalEn = (n: number) => `${n}${['st', 'nd', 'rd'][n - 1] ?? 'th'}`;
  const ledger = (step: number) => {
    const below = step < 0;
    // Ledger lines away from the staff: 1 for C4 or A5, 2 for A3 or C6, 3 for F3 or E6.
    const distance = below ? -step : step - 8;
    const sidePt = below ? 'inferior' : 'superior';
    const sidePtPlural = below ? 'inferiores' : 'superiores';
    const sideEn = below ? 'below the staff' : 'above the staff';
    if (distance === 1) {
      return text(`no espaço logo ${below ? 'abaixo' : 'acima'} da pauta`, `in the space just ${sideEn}`);
    }
    const line = Math.floor(distance / 2);
    if (distance % 2 === 0) {
      return text(`na ${ordinalPt(line, true)} linha suplementar ${sidePt}`, `on the ${ordinalEn(line)} ledger line ${sideEn}`);
    }
    if (line === 3) {
      return text(`no espaço ${below ? 'abaixo' : 'acima'} da 3ª linha suplementar ${sidePt}`,
        `in the space ${below ? 'below' : 'above'} the 3rd ledger line ${sideEn}`);
    }
    return text(`no espaço entre a ${ordinalPt(line, true)} e a ${ordinalPt(line + 1, true)} linhas suplementares ${sidePtPlural}`,
      `in the space between the ${ordinalEn(line)} and ${ordinalEn(line + 1)} ledger lines ${sideEn}`);
  };
  /** Where the note sits on the staff, e.g. "on the 2nd ledger line below the staff". */
  const place = (vexKey: string) => {
    const step = staffStep(vexKey);
    if (step < 0 || step > 8) return ledger(step);
    return step % 2 === 0
      ? text(`na ${ordinalPt(step / 2 + 1, true)} linha`, `on the ${ordinalEn(step / 2 + 1)} line`)
      : text(`no ${ordinalPt((step + 1) / 2, false)} espaço`, `in the ${ordinalEn((step + 1) / 2)} space`);
  };
  /** The written note's name with its octave, e.g. "B♭3" or "Si♭3". */
  const named = (vexKey: string) => {
    const { octave, ...note } = parseVexKey(vexKey);
    return c.spelledOctave(note, octave);
  };
  /** A short marker label, e.g. "B♭" or "Si♭". */
  const marker = (p: FretPosition, vexKey: string, tone: MarkerTone = 'accent'): FretMarker =>
    ({ ...p, label: c.shortSpelled(parseVexKey(vexKey)), tone });
  /** Every place of a written note on frets 0–12, with the first position tinted. */
  const placesBoard = (vexKey: string, tone: MarkerTone = 'accent'): BoardView => ({
    markers: placesOf(vexKey).map(p => marker(p, vexKey, tone)),
    stringLabels: 'name', showFretNumbers: true, zone: FIRST_POSITION,
  });
  const list = (items: string[]) => (items.length < 2 ? items.join('')
    : `${items.slice(0, -1).join(', ')} ${text('e', 'and')} ${items[items.length - 1]}`);
  const or = (items: string[]) => items.join(text(' ou ', ' or '));
  /** Several places, e.g. "string 5, fret 3 / string 6, fret 8". */
  const places = (positions: FretPosition[]) => positions.map(c.where).join(' / ');
  /** Position choices: each value a position key, each label "String 2, fret 1". */
  const positionChoices = (positions: FretPosition[]): Choice[] => positions.map(p => {
    const label = c.where(p);
    return { value: positionKey(p), label: label[0].toUpperCase() + label.slice(1) };
  });
  const lowRule = text(
    `Abaixo da pauta, desça a partir do ${c.name('E')} da 1ª linha: as linhas suplementares são ${list(['C', 'A', 'F'].map(l => c.name(l as LetterNote)))}, e os espaços, ${list(['D', 'B', 'G', 'E'].map(l => c.name(l as LetterNote)))}.`,
    `Below the staff, count down from ${c.name('E')} on the bottom line: the ledger lines read ${list(['C', 'A', 'F'].map(l => c.name(l as LetterNote)))}, and the spaces ${list(['D', 'B', 'G', 'E'].map(l => c.name(l as LetterNote)))}.`,
  );
  const highRule = text(
    `Acima da pauta, suba a partir do ${c.name('F')} da 5ª linha: ${c.name('G')} fica no espaço logo acima; as linhas suplementares são ${list(['A', 'C', 'E'].map(l => c.name(l as LetterNote)))}, e os espaços entre elas, ${list(['B', 'D'].map(l => c.name(l as LetterNote)))}.`,
    `Above the staff, count up from ${c.name('F')} on the top line: ${c.name('G')} sits in the space just above; the ledger lines read ${list(['A', 'C', 'E'].map(l => c.name(l as LetterNote)))}, and the spaces between them ${list(['B', 'D'].map(l => c.name(l as LetterNote)))}.`,
  );
  return { place, named, marker, placesBoard, list, or, places, positionChoices, lowRule, highRule };
}

export type ReadingCopy = ReturnType<typeof readingCopy>;

/**
 * Letter choices for naming a note above or below the staff: the answer, the
 * notes one ledger line nearer and farther (a line read as its neighbor), and
 * the step toward the staff (a line read as a space), which is what miscounting
 * ledger lines gives.
 */
export function misreadLetters(vexKey: string): LetterNote[] {
  const toward = isBelowStaff(vexKey) ? 1 : -1;
  return [0, 2 * toward, -2 * toward, toward].map(steps => parseVexKey(diatonicShift(vexKey, steps)).letter);
}
