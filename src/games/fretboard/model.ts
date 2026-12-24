import type { FretMarker, StringLabelMode } from '../../components/Fretboard';
import type { DiagramNote } from '../../components/StaffDiagram';
import { STRING_COUNT, type FretPosition } from '../../music/guitar';
import {
  noteLabel, pitchClassLabel, shortNoteLabel, shortPitchClassLabel, spelledLabel, spelledPitchClass,
  type LetterNote, type SpelledNote,
} from '../../music/notes';
import { shuffle } from '../../music/theory';
import type { Language, Notation } from '../../types';
import type { Chart, ChartSign } from '../../music/chart';
import type { KeyId } from '../../music/keys';
import type { MeasureNote } from '../../music/measure';
import type { RhythmId } from '../../music/rhythm';
import type { RhythmLine, RhythmTiming } from '../../music/timing';
import type { Bar, PatternSound } from '../../practice/pattern';
import type { ChartOptions } from '../../practice/PatternView';

// Fretboard quizzes stay between the open strings and the octave at fret 12.
export const NECK_FRETS = 12;
export const STRINGS = Array.from({ length: STRING_COUNT }, (_, s) => s);

export interface BoardView {
  markers?: FretMarker[];
  highlightStrings?: number[];
  stringLabels: StringLabelMode;
  showFretNumbers?: boolean;
  /** Frets tinted as a hand position, e.g. first position [0, 4]. */
  zone?: [number, number];
  /** Frets to draw when a board needs more than the quiz's 12. */
  frets?: number;
}

/**
 * A short pattern drawn as a printed chart writes it, staff over tab (practice/PatternView.tsx): accents, slurs,
 * bends, palm muting. `highlight`: the events the question asks about, by their place in the pattern. `staff: false`
 * leaves the tab alone, where the staff would give the answer.
 */
export interface PatternDrawing extends ChartOptions {
  bars: readonly Bar[];
  staff?: boolean;
  /** The whole of it marked "let ring". */
  ring?: boolean;
}

export type QuestionVisual =
  | { kind: 'board'; board: BoardView }
  | { kind: 'tab'; position: FretPosition }
  /**
   * `ottava`: an 8va bracket over the note. `clef`: 'treble8' draws the treble clef with an 8 below. `signature`: a key
   * signature after the clef; the note is drawn as `vexKey` says ('f/4' with no sign of its own).
   */
  | { kind: 'staff'; vexKey: string; ottava?: boolean; clef?: 'treble' | 'treble8'; signature?: KeyId }
  /**
   * Several notes on one staff, read from left to right, with their labels (numbers or names) under it.
   * `clef: 'none'` draws the staff alone, for questions about places and direction rather than names.
   */
  | { kind: 'notes'; notes: DiagramNote[]; clef: 'treble' | 'none'; label: string }
  /** One rhythm figure on its own, without a staff. */
  | { kind: 'figure'; value: RhythmId; label: string }
  /** A key signature alone: which key it is for is the question. */
  | { kind: 'signature'; signature: KeyId }
  /** `highlight`: the index of the note the question asks about. `tab`: false draws the staff alone. */
  | { kind: 'measure'; notes: MeasureNote[]; label: string; highlight?: number; tab?: boolean }
  /**
   * Measures with rests, dots and ties in any meter. `highlight`: a note or rest to ring, by its place in the
   * line. `placeholder`: an event drawn as a box to work out. `counts`: the counts under the staff, or `names`:
   * what each event is called; `countRoom` keeps their room empty, so the feedback's drawing with them replaces it
   * in place.
   * `barLines: false` draws every value on one staff with no bar lines before the final one (where they go is
   * the question); `signature: false` draws a box with a question mark in place of the time signature.
   * `openWidth`: in the two-pane stage, the width of the same line drawn without bar lines, so the line drawn
   * again with its bar lines and counts replaces that open line in place.
   */
  | {
    kind: 'rhythm'; line: RhythmLine; label: string; highlight?: number; placeholder?: number; tab?: boolean; counts?: boolean; names?: string[];
    countRoom?: boolean; barLines?: boolean; signature?: boolean; openWidth?: boolean;
  }
  /**
   * A rhythm to hear before answering: a Listen button in the question area that counts in and plays it.
   * `label` says what is heard (the meter and length), never the rhythm itself.
   */
  | { kind: 'listen'; rhythm: RhythmTiming; label: string }
  /**
   * A guitar chart. `ringed`: a slash or note to ring; `ringedSign`: a sign; `marked`: a measure in a dashed frame.
   * With `tempo` it has a Listen button that plays it, repeats and jumps included, with a light on the measure being
   * played; `order` writes the order of the measures under it.
   */
  | {
    kind: 'chart'; chart: Chart; label: string; ringed?: { measure: number; event: number }; ringedSign?: { measure: number; sign: ChartSign };
    marked?: number; tempo?: number; order?: boolean;
  }
  | { kind: 'pattern'; pattern: PatternDrawing }
  /** The same for a pattern: a Listen button that counts in and plays it with its marks, which `label` does not name. */
  | { kind: 'listen-pattern'; pattern: PatternSound; label: string }
  /** `asked` marks text the prompt points at ("this triad"), which the results repeat; other text only helps to answer. */
  | { kind: 'text'; text: string; asked?: boolean };

/** A multiple-choice answer, shown as its label, or drawn as notation. */
export interface Choice {
  value: string;
  /** The visible text; for a drawn choice, its accessible name instead, the rhythm in words. */
  label: string;
  /**
   * How screen readers should say the label when it reads wrongly aloud (they skip the parentheses of
   * "1 (2) 3 4"): given as the button's description, after its visible label, which stays its name.
   */
  spoken?: string;
  /** A rhythm drawn in the button in place of the label (staff only, no clef): the picture is the choice. */
  notation?: RhythmLine;
  /** A rhythm figure drawn in the button in place of the label, which describes its look. */
  figure?: RhythmId;
  /** A pattern of one bar drawn small on the staff, with its marks, in place of the label, which names them. */
  pattern?: readonly Bar[];
  /** With `notation`, the bar lines to draw over its values instead of its own: a barring to choose. */
  bars?: ChoiceBars;
  /** For a wrong choice: the misreading that leads to it, shown in the feedback when it is picked. */
  why?: string;
}

/**
 * Bar lines drawn over a line's values, in ticks from its start (`at`). `slots` holds every place where any
 * choice of the question draws one, so the four drawings keep their values at the same places.
 */
export interface ChoiceBars {
  at: number[];
  slots: number[];
}

export type QuestionAnswer =
  | { kind: 'choice'; visual: QuestionVisual; choices: Choice[]; correct: string }
  | { kind: 'board'; board: BoardView; accepts: FretPosition[]; visual?: QuestionVisual };
/** A rhythm to read and tap along to clicks, at `tempo` beats of its meter a minute (see TapAnswer): Module 6's rhythm topics. */
export interface TapAnswer {
  kind: 'tap';
  visual: QuestionVisual;
  line: RhythmLine;
  tempo: number;
  /** The rhythm this one is easily taken for, such as the same line played straight, and what to tell who taps it. */
  rival?: { line: RhythmLine; say: string };
}

/** A position shown as tablature and written notation; `flat` spells it with a flat, `signature` writes it under a key signature. */
export interface NotatedPosition extends FretPosition {
  flat?: boolean;
  signature?: KeyId;
}

/**
 * What the feedback's Listen button plays: sounding pitches (MIDI numbers) one
 * after another (`spacing` seconds apart; near 0 strums them as a chord), a
 * measure in its rhythm, or a pattern with its marks.
 */
export type QuestionSound =
  | { notes: number[]; spacing?: number; rhythm?: undefined; pattern?: undefined }
  | { rhythm: RhythmTiming; notes?: undefined; spacing?: undefined; pattern?: undefined }
  | { pattern: PatternSound; notes?: undefined; spacing?: undefined; rhythm?: undefined };

/** A question, answered with choices or on the neck; Module 6's may be tapped too (`QuizQuestion`). */
export interface FretboardQuestion<Answer = QuestionAnswer> {
  /** Stable across plays and languages, for answer history and review. */
  id: string;
  prompt: string;
  answer: Answer;
  explanation: string;
  /** The explanation as screen readers should say it, when it quotes a count line ("1, 2 silent, 3, 4"). */
  explanationSpoken?: string;
  /** Fretboard shown after answering; rhythm questions have none. */
  reveal?: BoardView;
  /** Drawn after answering instead of the question's visual, e.g. the measure again with its counts. */
  feedbackVisual?: QuestionVisual;
  /** Position shown as tablature and written notation after answering. */
  notation?: NotatedPosition;
  /** What Listen plays after answering; defaults to the notation position's sounding pitch. */
  sound?: QuestionSound;
  /** Answer time as a share of the difficulty's (15, 8 or 4 s): more for a question with more to read. Defaults to 1. */
  timeScale?: number;
  /** Seconds added at every difficulty: a question heard before it is answered gets time to hear it twice. */
  extraSeconds?: number;
}

/** Any question a quiz can show. */
export type QuizQuestion = FretboardQuestion<QuestionAnswer | TapAnswer>;

export type ModuleTwoQuestion = FretboardQuestion;

/** Choice value for a spelled note, e.g. "F#" or "Bb". */
export const noteKey = (n: SpelledNote) => `${n.letter}${n.accidental}`;

// Wording helpers shared by the topic question banks.
export function createCopy(language: Language, notation: Notation) {
  const text = (pt: string, en: string) => (language === 'pt' ? pt : en);
  return {
    language,
    text,
    name: (letter: LetterNote) => noteLabel(letter, notation, language),
    /** A note with its octave number, e.g. "E4", "Mi4" or "E4 / Mi4". */
    withOctave: (letter: LetterNote, octave: number) => (notation === 'both'
      ? `${letter}${octave} / ${noteLabel(letter, 'solfege', language)}${octave}`
      : `${noteLabel(letter, notation, language)}${octave}`),
    /** A spelled note with its octave, e.g. "B♭3", "Si♭3" or "B♭3 / Si♭3". */
    spelledOctave: (note: SpelledNote, octave: number) => {
      const named = (format: 'letter' | 'solfege') => `${spelledLabel(note, format, language)}${octave}`;
      return notation === 'both' ? `${named('letter')} / ${named('solfege')}` : named(notation);
    },
    short: (letter: LetterNote) => shortNoteLabel(letter, notation, language),
    spelled: (note: SpelledNote) => spelledLabel(note, notation, language),
    shortSpelled: (note: SpelledNote) => spelledLabel(note, notation === 'solfege' ? 'solfege' : 'letter', language),
    /** Both names of a note between naturals, e.g. "F♯ / G♭". */
    dual: (pitchClass: number) => pitchClassLabel(pitchClass, notation, language),
    /** Short marker label for any pitch class, e.g. "G" or "F♯". */
    shortPitch: (pitchClass: number) => shortPitchClassLabel(pitchClass, notation, language),
    where: (p: FretPosition) => (p.fret === 0
      ? text(`${p.string + 1}ª corda solta`, `open string ${p.string + 1}`)
      : text(`${p.string + 1}ª corda, casa ${p.fret}`, `string ${p.string + 1}, fret ${p.fret}`)),
    stringChoices: (s: number): Choice[] =>
      shuffle([s, ...shuffle(STRINGS.filter(n => n !== s)).slice(0, 3)])
        .map(n => ({ value: String(n), label: text(`${n + 1}ª corda`, `String ${n + 1}`) })),
    letterChoices: (letters: LetterNote[]): Choice[] =>
      letters.map(value => ({ value, label: noteLabel(value, notation, language) })),
    /** The answer plus three candidates; every choice sounds different, so only one is right. */
    spelledChoices: (correct: SpelledNote, candidates: SpelledNote[]): Choice[] => {
      const used = new Set([spelledPitchClass(correct)]);
      const picked: SpelledNote[] = [];
      for (const note of shuffle(candidates)) {
        const pc = spelledPitchClass(note);
        if (used.has(pc)) continue;
        used.add(pc);
        picked.push(note);
        if (picked.length === 3) break;
      }
      return shuffle([correct, ...picked]).map(n => ({ value: noteKey(n), label: spelledLabel(n, notation, language) }));
    },
  };
}

export type Copy = ReturnType<typeof createCopy>;
