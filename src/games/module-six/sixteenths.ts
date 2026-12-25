import type { Copy, QuizQuestion } from '../fretboard/model';
import type { HearItem } from '../module-five/counting';
import {
  changeBeats, hearFine, onsetQuestions, readAs, rivalLine, sixteenthGrid, tapQuestion,
  type Misplacing, type RhythmItem, type RingedItem,
} from './rhythm';

// Topic 1, Counting Sixteenths (docs/ROADMAP.md, Module 6). Lines of
// first-position notes with four sixteenths in a beat, an eighth with two
// sixteenths both ways, and sixteenth rests, mixed with eighths and quarters,
// in 4/4 and 2/4 at 60 beats a minute. Dotted eighths and
// sixteenth-eighth-sixteenth are topic 2's.

/**
 * "On which count does the ringed note start?": each of the four places of a
 * beat is the answer six times, in every beat of the measure. The rings on the
 * beat come after short notes, which a miscount of them moves.
 */
export const SIXTEENTH_RING_LINES: readonly RingedItem[] = [
  // On the beat
  { rhythm: '16 16 16 16 q h', pitches: 'e4 e4 g4 g4 a4 b4', ring: 5 },
  { rhythm: '8 16 16 8 16 16 h', pitches: 'a3 a3 a3 c4 c4 c4 d4', ring: 7 },
  { rhythm: 'q 16 16 8 q 8 8', pitches: 'g4 b4 a4 g4 e4 d4 e4', ring: 5 },
  { rhythm: 'q 16r 16 16 16 h', pitches: 'e4 g4 a4 b4 a4', ring: 6 },
  { rhythm: '16 16 8 8 8', meter: '2/4', pitches: 'c4 d4 e4 g4 e4', ring: 4 },
  { rhythm: '8 8 16 16 16 16 16 16 8 q', pitches: 'd4 e4 f4 e4 f4 g4 a4 g4 f4 d4', ring: 10 },
  // On the first sixteenth after it: "e" in English, "i" in Portuguese
  { rhythm: 'q 16 16 16 16 h', pitches: 'e4 g4 a4 g4 a4 b4', ring: 3 },
  { rhythm: '8 8 16 16 8 h', pitches: 'b4 a4 c5 b4 a4 g4', ring: 4 },
  { rhythm: 'h 16r 16 16 16 q', pitches: 'a4 e4 g4 a4 e4', ring: 3 },
  { rhythm: 'q q 8 8 16 16 8', pitches: 'c4 e4 g4 f4 e4 d4 c4', ring: 6 },
  { rhythm: 'q 16r 16 8', meter: '2/4', pitches: 'g4 b4 g4', ring: 3 },
  { rhythm: '8 16 16 16 16 16 16 h', pitches: 'e3 e3 e3 g3 g3 a3 g3 e3', ring: 5 },
  // Halfway: "&", "e"
  { rhythm: 'q 8 16 16 h', pitches: 'd4 f4 g4 a4 f4', ring: 3 },
  { rhythm: 'h 16 16 8 q', pitches: 'c5 b4 a4 g4 a4', ring: 4 },
  { rhythm: '16 16 16 16 8 8 h', pitches: 'a3 b3 c4 d4 e4 c4 a3', ring: 3 },
  { rhythm: 'q qr 8r 16 16 q', pitches: 'e4 g4 a4 b4', ring: 4 },
  { rhythm: '16r 16 16 16 q h', pitches: 'g4 a4 b4 d5 b4', ring: 3 },
  { rhythm: 'q q q 8 16 16', pitches: 'f4 e4 d4 c4 d4 e4', ring: 5 },
  // On the last sixteenth: "a"
  { rhythm: '8 16 16 q h', pitches: 'g4 g4 a4 b4 g4', ring: 3 },
  { rhythm: 'q 16 16 16 16 q q', pitches: 'c4 e4 f4 g4 a4 g4 e4', ring: 5 },
  { rhythm: 'h 8 16 16 q', pitches: 'b4 a4 g4 a4 b4', ring: 4 },
  { rhythm: 'q 8 8 q 16 16 16 16', pitches: 'a4 a4 c5 a4 g4 e4 g4 a4', ring: 8 },
  { rhythm: 'h 8r 16 16 q', pitches: 'e4 g4 b4 a4', ring: 4 },
  { rhythm: '16 16 8 16r 16 16 16 h', pitches: 'd4 e4 f4 a4 g4 f4 d4', ring: 7 },
];

/**
 * "Listen: which rhythm is it?": the figures of a beat against each other, a
 * note against a rest, and the same figure on another beat. No two choices
 * start their notes at the same moments, and one wrong choice is a step from
 * another, so that the drawing most like the others is not the answer.
 */
export const SIXTEENTH_HEAR_ITEMS: readonly HearItem[] = [
  { rhythms: ['16 16 16 16 q h', '16r 16 16 16 q h', 'q 16 16 16 16 h', 'q 16 16 8 h'], pitch: 'g/4' },
  { rhythms: ['8 16 16 q h', '16 16 16 16 q h', '8 16 16 8 8 h', '16 16 16 16 8 8 h'], pitch: 'a/4' },
  { rhythms: ['16 16 8 q h', '8 16 16 q h', '8 8 q h', '16r 16 8 q h'], pitch: 'b/4' },
  { rhythms: ['q 16 16 16 16 h', 'q 8 16 16 h', 'q 16r 16 16 16 h', 'q h 16 16 16 16'], pitch: 'e/4' },
  { rhythms: ['q 8 16 16 h', 'q 16 16 16 16 h', 'q 16 16 8 h', 'q 16r 16 8 h'], pitch: 'c/5' },
  { rhythms: ['q 16 16 8 h', 'q 8 16 16 h', '16 16 8 q h', '8 8 8 8 h'], pitch: 'g/4' },
  { rhythms: ['h 8 16 16 q', 'h 16 16 16 16 q', 'h 16 16 8 q', 'h 8r 16 16 q'], pitch: 'a/4' },
  { rhythms: ['h 16 16 8 q', 'h 8 16 16 q', '16 16 8 h q', '16r 16 8 h q'], pitch: 'e/4' },
  { rhythms: ['h 16 16 16 16 q', 'h 8 16 16 q', 'h 16r 16 16 16 q', 'h q 16 16 16 16'], pitch: 'b/4' },
  { rhythms: ['8 16 16 8 16 16 h', '16 16 16 16 8 16 16 h', '16 16 16 16 h 8 16 16', '8 16 16 h 16 16 16 16'], pitch: 'g/4' },
  { rhythms: ['16 16 8 16 16 8 h', '8 16 16 16 16 8 h', '8 8 16 16 8 h', 'q 16 16 8 h'], pitch: 'c/5' },
  { rhythms: ['8 16 16 16 16 8 h', '8 8 16 16 8 h', '8 16 16 8 16 16 h', '16 16 8 8 16 16 h'], pitch: 'a/4' },
  { rhythms: ['8 8 8 16 16 h', '8 8 8 8 h', '8 8 h 8 16 16', '8 8 h 8 8'], pitch: 'e/4' },
  { rhythms: ['16r 16 16 16 q h', '16r 16 8 q h', '16r 16 16 16 h q', '16r 16 8 h q'], pitch: 'b/4' },
  { rhythms: ['q 8r 16 16 h', 'q 16r 16 16 16 h', '8r 16 16 q h', '16r 16 16 16 q h'], pitch: 'g/4' },
  { rhythms: ['16r 16 8 q h', '16 16 8 q h', '16r 16 8 h q', '16 16 8 8 8 h'], pitch: 'c/5' },
  { rhythms: ['16 16 8 8 8 h', '8 16 16 8 8 h', '8 8 16 16 8 h', '16 16 8 16 16 16 16 h'], pitch: 'a/4' },
  { rhythms: ['h 16r 16 16 16 q', 'h 16r 16 16 16 8 8', 'h q 16r 16 16 16', 'h q 8r 16 16'], pitch: 'e/4' },
];

/** "Tap the rhythm": one figure at a time beside quarters, then two together; at most three beats of short notes in a row. */
export const SIXTEENTH_TAP_LINES: readonly RhythmItem[] = [
  { rhythm: '16 16 16 16 q q q', pitches: 'e4 g4 a4 b4 a4 g4 e4' },
  { rhythm: 'q 16 16 16 16 q q', pitches: 'a3 c4 d4 e4 d4 c4 a3' },
  { rhythm: 'h 16 16 16 16 q', pitches: 'b4 a4 g4 a4 b4 g4' },
  { rhythm: '8 16 16 q 8 16 16 q', pitches: 'e3 e3 e3 g3 a3 a3 a3 e3' },
  { rhythm: '16 16 8 q 16 16 8 q', pitches: 'g4 a4 b4 g4 g4 a4 b4 d5' },
  { rhythm: 'q 8 16 16 h', pitches: 'c4 e4 e4 f4 g4' },
  { rhythm: '8 16 16 8 8 h', pitches: 'd4 d4 e4 f4 e4 d4' },
  { rhythm: '16 16 8 16 16 8 h', pitches: 'c5 b4 a4 b4 a4 g4 a4' },
  { rhythm: '16 16 16 16 8 8 q q', pitches: 'a4 a4 g4 g4 e4 g4 a4 e4' },
  { rhythm: '8 8 8 16 16 q q', pitches: 'g4 b4 a4 a4 g4 e4 g4' },
  { rhythm: 'q 8 16 16 16 16 8 q', pitches: 'e4 g4 g4 a4 b4 a4 g4 e4' },
  { rhythm: '16r 16 16 16 q 16r 16 16 16 q', pitches: 'e4 g4 a4 e4 e4 g4 a4 b4' },
  { rhythm: '8r 16 16 q 8r 16 16 q', pitches: 'c4 d4 e4 c4 d4 g4' },
  { rhythm: '8 16 16 q | 16 16 8 q', meter: '2/4', pitches: 'a3 a3 a3 c4 c4 b3 a3 e3' },
  { rhythm: '16 16 16 16 q | 8 8 q', meter: '2/4', pitches: 'd4 e4 f4 g4 a4 g4 f4 d4' },
  { rhythm: '16r 16 8 q | 16r 16 8 q', meter: '2/4', pitches: 'g4 a4 b4 a4 g4 e4' },
  { rhythm: '8 16 16 8 16 16 | 8 8 q', meter: '2/4', pitches: 'e3 e3 e3 e3 g3 g3 a3 g3 e3' },
  { rhythm: '16 16 16 16 8 8 | 16 16 8 q', meter: '2/4', pitches: 'b4 b4 a4 a4 g4 e4 g4 a4 b4 g4' },
];

const FIGURES: Record<string, string> = { '8 16 16': '16 16 8', '16 16 8': '8 16 16' };
/** Every beat of an eighth and two sixteenths written the other way round. */
export const mirrored = (rhythm: string) => changeBeats(rhythm, figure => FIGURES[figure] ?? figure);

const EIGHTH = 24;
const SIXTEENTH = 12;

/** What puts a ringed note of these lines on another count, the commonest first. Topic 2's lines share the ones that apply there. */
export const SIXTEENTH_MISPLACINGS: Record<'mirrored' | 'shortEighths' | 'longSixteenths' | 'restsSkipped', Misplacing> = {
  mirrored: {
    at: ({ beat, place, beatTicks }) => {
      if (beat.length !== 3 || !place || beat.some(p => p.event.rest || p.event.dot || p.event.triplet)) return null;
      const lengths = beat.map(p => p.lengthTicks);
      if (lengths[0] === lengths[2]) return null;
      return beatTicks + lengths.reverse().slice(0, place).reduce((sum, ticks) => sum + ticks, 0);
    },
    why: {
      pt: 'Assim, a colcheia e as duas semicolcheias estariam ao contrário. A segunda barra de ligação mostra onde estão as semicolcheias.',
      en: 'That is the eighth and the two sixteenths the other way round. The second beam shows where the sixteenths are.',
    },
  },
  longSixteenths: {
    at: ({ beat, place, beatTicks }) => (beat.slice(0, place).some(p => p.event.duration === '16')
      ? beatTicks + beat.slice(0, place).reduce((sum, p) => sum + (p.event.duration === '16' ? EIGHTH : p.lengthTicks), 0) : null),
    why: {
      pt: 'Aí cada semicolcheia ocupou meio tempo. Ela dura um quarto: quatro delas enchem um tempo.',
      en: 'There each sixteenth was given half a beat. It lasts a quarter of one: four of them fill a beat.',
    },
  },
  shortEighths: {
    at: ringed => (ringed.earlier.some(p => p.event.duration === '8' && !p.event.dot)
      ? readAs(ringed, p => (p.event.duration === '8' && !p.event.dot ? SIXTEENTH : p.lengthTicks)) : null),
    why: {
      pt: 'Aí uma colcheia foi contada como semicolcheia. A colcheia, nota ou pausa, ocupa duas das quatro partes do tempo.',
      en: 'There an eighth was counted as a sixteenth. An eighth, note or rest, takes two of the four parts of a beat.',
    },
  },
  restsSkipped: {
    at: ringed => (ringed.earlier.some(p => p.event.rest) ? readAs(ringed, p => (p.event.rest ? 0 : p.lengthTicks)) : null),
    why: {
      pt: 'Aí a pausa ficou de fora. Ela também ocupa o seu lugar no tempo: conte-a em silêncio antes da nota.',
      en: 'There the rest was left out. It takes its part of the beat too: count it silently before the note.',
    },
  },
};

export function sixteenthQuestions(c: Copy): QuizQuestion[][] {
  const { text } = c;
  const { mirrored: reversed, longSixteenths, shortEighths, restsSkipped } = SIXTEENTH_MISPLACINGS;
  return [
    onsetQuestions(c, SIXTEENTH_RING_LINES, [reversed, longSixteenths, restsSkipped, shortEighths], { grid: sixteenthGrid }),
    SIXTEENTH_HEAR_ITEMS.map(item => hearFine(c, item)),
    SIXTEENTH_TAP_LINES.map(item => {
      const other = mirrored(item.rhythm);
      return tapQuestion(c, item, other === item.rhythm ? {} : {
        rival: {
          line: rivalLine(item, other),
          say: text(
            'Você tocou ao contrário a colcheia e as duas semicolcheias. A segunda barra de ligação une só as semicolcheias: é ali que as notas vêm mais juntas.',
            'You tapped the eighth and the two sixteenths the other way round. The second beam joins only the sixteenths: that is where the notes come closer together.',
          ),
        },
      });
    }),
  ];
}
