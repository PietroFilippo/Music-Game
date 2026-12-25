import type { Copy, QuizQuestion } from '../fretboard/model';
import type { HearItem } from '../module-five/counting';
import {
  changeBeats, hearFine, onsetQuestions, readAs, rivalLine, tapQuestion, tripletGrid,
  type Misplacing, type RhythmItem, type RingedItem,
} from './rhythm';
import { SIXTEENTH_MISPLACINGS } from './sixteenths';

// Topic 4, Triplets (docs/ROADMAP.md, Module 6). Lines of first-position
// notes with eighth triplets, with a rest or a quarter inside them, and quarter
// triplets over two beats, against two eighths and against an eighth and two
// sixteenths. 4/4 and 2/4 at 60 beats a minute.

/**
 * "On which count does the ringed note start?": on the beat, on either third
 * inside it or halfway, six times each. Halfway is where a triplet read as two
 * even parts would put a note, and where the plain eighths of these lines are.
 */
export const TRIPLET_RING_LINES: readonly RingedItem[] = [
  // On the beat
  { rhythm: '8t 8t 8t q h', pitches: 'g4 a4 b4 a4 g4', ring: 4 },
  { rhythm: 'q 8t 8t 8t 8 8 q', pitches: 'e4 g4 a4 b4 a4 g4 e4', ring: 5 },
  { rhythm: 'qt qt qt 8 16 16 q', pitches: 'c4 e4 g4 a4 g4 f4 e4', ring: 4 },
  { rhythm: 'qt 8t 8 8 h', pitches: 'a4 g4 e4 g4 a4', ring: 3 },
  { rhythm: '8t 8t 8t 8 8 q q', pitches: 'd4 e4 f4 g4 f4 e4 d4', ring: 4 },
  { rhythm: 'q 8t 8tr 8t 8t 8t 8t q', pitches: 'b4 a4 g4 a4 g4 e4 g4', ring: 5 },
  // On the second third: "trip", "tri"
  { rhythm: 'h 8t 8t 8t q', pitches: 'g4 e4 f4 g4 a4', ring: 3 },
  { rhythm: '8 8 8t 8t 8t q q', pitches: 'c4 d4 e4 f4 g4 e4 c4', ring: 4 },
  { rhythm: '8t qt q h', pitches: 'e4 g4 a4 e4', ring: 2 },
  { rhythm: 'q q 8tr 8t 8t q', pitches: 'a4 g4 a4 b4 a4', ring: 4 },
  { rhythm: 'qt qt qt q q', pitches: 'a3 c4 d4 e4 c4', ring: 3 },
  { rhythm: 'q 8t 8t 8t | 8t qt q', meter: '2/4', pitches: 'b4 a4 g4 e4 g4 a4 b4', ring: 6 },
  // Halfway: "&", "e"
  { rhythm: '8t 8t 8t 8 8 h', pitches: 'e4 g4 a4 b4 a4 g4', ring: 5 },
  { rhythm: 'q 8 8 8t 8t 8t q', pitches: 'g4 a4 g4 f4 e4 d4 e4', ring: 3 },
  { rhythm: '8t 8t 8t 8 16 16 h', pitches: 'a3 b3 c4 d4 d4 c4 a3', ring: 5 },
  { rhythm: 'h 8t 8t 8t 8 8', pitches: 'c5 b4 a4 g4 a4 g4', ring: 6 },
  { rhythm: '8 8 qt 8t h', pitches: 'e3 g3 a3 b3 a3', ring: 2 },
  { rhythm: 'qt qt qt 8 8 q', pitches: 'e4 g4 b4 a4 g4 e4', ring: 5 },
  // On the last third: "let", "pla"
  { rhythm: '8t 8t 8t 8t 8t 8t h', pitches: 'e4 f4 g4 a4 g4 f4 e4', ring: 6 },
  { rhythm: 'q qt 8t h', pitches: 'g4 b4 a4 g4', ring: 3 },
  { rhythm: 'h 8t 8tr 8t q', pitches: 'a4 g4 e4 g4', ring: 4 },
  { rhythm: 'q q qt qt qt', pitches: 'd4 e4 f4 a4 g4', ring: 4 },
  { rhythm: 'h qt qt qt', pitches: 'g4 a4 g4 e4', ring: 3 },
  { rhythm: '8tr 8t 8t q h', pitches: 'g4 b4 a4 g4', ring: 3 },
];

/**
 * "Listen: which rhythm is it?": a triplet against two even eighths and
 * against an eighth and two sixteenths, long-short against short-long, a rest
 * in the triplet, and three quarters over two beats. Two choices always differ
 * by a sixth of a beat at the least, which is plain to hear at 60; a triplet's
 * long-short is never offered beside a dotted eighth. None is on A4: a drawn choice has no room for a 3 over its stem.
 */
export const TRIPLET_HEAR_ITEMS: readonly HearItem[] = [
  { rhythms: ['8t 8t 8t q h', 'q 8t 8t 8t h', '8t 8t 8t h q', '8t 8t 8t 8t qt h'], pitch: 'g/4' },
  { rhythms: ['q 8t 8t 8t h', 'q 8 8 h', 'q 8t qt h', 'q h 8t 8t 8t'], pitch: 'e/4' },
  { rhythms: ['h 8t 8t 8t q', 'h 8 8 q', 'h 8t qt q', 'h q qt 8t'], pitch: 'b/4' },
  { rhythms: ['8t 8t 8t 8t 8t 8t h', '8 8 8t 8t 8t h', '8t qt 8t 8t 8t h', '8t 8t 8t qt 8t h'], pitch: 'g/4' },
  { rhythms: ['8t 8t 8t 8 8 h', '8t 8tr 8t 8 8 h', '8t 8t 8t 8tr 8t 8t h', '8 8 8t 8t 8t h'], pitch: 'c/5' },
  { rhythms: ['8 8 8t 8t 8t h', 'qt 8t 8t 8t 8t h', '8t 8t 8t 8 8 h', '8t qt 8t qt h'], pitch: 'g/4' },
  { rhythms: ['qt 8t q h', '8t qt q h', 'qt 8t 8 8 h', '8t qt h q'], pitch: 'e/4' },
  { rhythms: ['q qt 8t h', 'q 8t qt h', 'qt 8t q h', '8t 8tr 8t qt 8t h'], pitch: 'b/4' },
  { rhythms: ['qt 8t qt 8t h', '8t 8t 8t qt 8t h', '8 8 qt 8t h', '8t 8t 8t h qt 8t'], pitch: 'e/4' },
  { rhythms: ['8t qt q h', 'qt 8t q h', 'q 8t qt h', 'q h 8t qt'], pitch: 'c/5' },
  { rhythms: ['h 8t qt q', 'h 8t 8t 8t q', 'h 8t 8tr 8t q', 'h 8t 8t 8t 8 8'], pitch: 'g/4' },
  { rhythms: ['8tr 8t 8t q h', '8tr 8t 8t 8 8 h', '8tr 8t 8t h q', '8t 8t 8t h q'], pitch: 'e/4' },
  { rhythms: ['q 8tr 8t 8t h', 'q 8 8 h', '8tr 8t 8t q h', 'q h 8tr 8t 8t'], pitch: 'b/4' },
  { rhythms: ['qt qt qt h', '8 8 q h', 'q q h', '8t 8t 8t q h'], pitch: 'e/4' },
  { rhythms: ['h qt qt qt', 'h q 8 8', 'h q q', 'h 8t 8t 8t q'], pitch: 'c/5' },
  { rhythms: ['8t 8tr 8t q h', 'q 8t 8tr 8t h', '8t 8tr 8t h q', '8t 8t 8t h q'], pitch: 'g/4' },
  { rhythms: ['8 16 16 8t 8t 8t h', '16 16 8 8t 8t 8t h', '8t 8t 8t 8 16 16 h', '8t 8tr 8t 8 16 16 h'], pitch: 'e/4' },
  { rhythms: ['q 8 16 16 h', 'q 8t 8t 8t h', 'q 16 16 8 h', '8 16 16 q h'], pitch: 'b/4' },
];

/** "Tap the rhythm": triplets beside whole beats and beside even eighths, so that three and two are felt in one line. */
export const TRIPLET_TAP_LINES: readonly RhythmItem[] = [
  { rhythm: '8t 8t 8t q 8t 8t 8t q', pitches: 'e4 g4 a4 b4 a4 g4 e4 g4' },
  { rhythm: 'q 8t 8t 8t q q', pitches: 'c4 e4 f4 g4 e4 c4' },
  { rhythm: '8t 8t 8t 8t 8t 8t h', pitches: 'g4 a4 b4 b4 a4 g4 a4' },
  { rhythm: '8 8 8t 8t 8t q q', pitches: 'd4 f4 g4 f4 e4 d4 a3' },
  { rhythm: '8t 8t 8t 8 8 h', pitches: 'b4 a4 g4 a4 g4 e4' },
  { rhythm: 'qt 8t qt 8t h', pitches: 'e3 e3 g3 g3 a3' },
  { rhythm: 'qt 8t q qt 8t q', pitches: 'a3 c4 d4 a3 c4 e4' },
  { rhythm: '8t qt q 8t qt q', pitches: 'g4 b4 a4 g4 b4 g4' },
  { rhythm: '8t 8tr 8t q h', pitches: 'a4 g4 e4 g4' },
  { rhythm: '8tr 8t 8t q 8tr 8t 8t q', pitches: 'e4 g4 a4 e4 g4 b4' },
  { rhythm: 'qt qt qt h', pitches: 'c4 e4 g4 a4' },
  { rhythm: 'h qt qt qt', pitches: 'b4 a4 g4 e4' },
  { rhythm: 'q q qt qt qt', pitches: 'd4 e4 f4 a4 g4' },
  { rhythm: '8t 8t 8t q | 8 8 q', meter: '2/4', pitches: 'g4 a4 b4 g4 b4 a4 g4' },
  { rhythm: 'qt 8t q | 8t 8t 8t q', meter: '2/4', pitches: 'e4 g4 a4 a4 g4 e4 d4' },
  { rhythm: 'q 8t 8t 8t | 8t 8t 8t q', meter: '2/4', pitches: 'a4 c5 b4 a4 b4 a4 g4 e4' },
  { rhythm: '8t 8t 8tr q h', pitches: 'c5 a4 b4 g4' },
  { rhythm: '8 16 16 8t 8t 8t h', pitches: 'e3 e3 e3 g3 a3 b3 e4' },
];

/** Each triplet's beat, or two beats, split evenly in halves instead: how it is played when the 3 is missed. */
const IN_HALVES: Record<string, string> = {
  '8t 8t 8t': '8 8', 'qt 8t': '8 8', '8t qt': '8 8', '8t 8tr 8t': '8 8', '8t 8t 8tr': '8 8', '8tr 8t 8t': '8r 8', 'qt qt qt': 'q 8 8',
};
export const inHalves = (rhythm: string) => changeBeats(rhythm, figure => IN_HALVES[figure] ?? figure);

export const TRIPLET_MISPLACINGS: Record<'halves' | 'thirds' | 'threeIgnored' | 'partsSwapped', Misplacing> = {
  halves: {
    // A quarter triplet's second and third notes go to the next beat and to its half, as a quarter and two eighths would.
    at: ({ target, triplet, beatTicks }) => {
      if (!triplet || target === triplet.values[0]) return null;
      return triplet.ticks === 48 ? beatTicks + 24 : triplet.values[0].onsetTicks + (target === triplet.values[1] ? 48 : 72);
    },
    why: {
      pt: 'Essa é a divisão em metades. O 3 pede três partes iguais no lugar de duas.',
      en: 'That is where halves would fall. The 3 asks for three equal parts in place of two.',
    },
  },
  thirds: {
    at: ({ place, triplet, beatTicks }) => (!triplet && place === 1 ? beatTicks + 32 : null),
    why: {
      pt: 'Esse é um lugar de tercina, e aqui não há um 3: a colcheia vale metade do tempo.',
      en: 'That is a place in a triplet, and there is no 3 here: the eighth takes half of the beat.',
    },
  },
  threeIgnored: {
    at: ringed => (ringed.earlier.some(p => p.event.triplet) ? readAs(ringed, p => (p.event.triplet ? (p.lengthTicks * 3) / 2 : p.lengthTicks)) : null),
    why: {
      pt: 'Aí o 3 ficou de fora: as notas da tercina foram contadas pelo valor inteiro. Três cabem no lugar de duas.',
      en: 'There the 3 was left out and the triplet’s notes were counted at full value. Three of them fit in the time of two.',
    },
  },
  partsSwapped: {
    at: ({ target, triplet, place, beatTicks }) => (triplet?.values.length === 2 && target === triplet.values[1] && place === 1
      ? beatTicks + target.lengthTicks : null),
    why: {
      pt: 'Dentro da tercina, a semínima ocupa duas das três partes, e a colcheia, uma. Veja qual das duas vem primeiro.',
      en: 'Inside the triplet a quarter takes two of the three parts, and an eighth one. See which of the two comes first.',
    },
  },
};

export function tripletQuestions(c: Copy): QuizQuestion[][] {
  const { text } = c;
  const { halves, thirds, threeIgnored, partsSwapped } = TRIPLET_MISPLACINGS;
  return [
    onsetQuestions(c, TRIPLET_RING_LINES, [halves, thirds, threeIgnored, partsSwapped, SIXTEENTH_MISPLACINGS.restsSkipped], { grid: tripletGrid }),
    TRIPLET_HEAR_ITEMS.map(item => hearFine(c, item, {
      after: /qt 8t|8t qt|8t 8tr 8t/.test(item.rhythms[0]) ? text(
        'Uma semínima dentro da tercina e uma colcheia com pausa fazem as notas entrarem nos mesmos lugares. Aqui só uma das duas escritas é oferecida.',
        'A quarter inside the triplet, and an eighth with a rest, make the notes start at the same places. Only one of the two is offered here.',
      ) : undefined,
    })),
    TRIPLET_TAP_LINES.map(item => tapQuestion(c, item, {
      rival: {
        line: rivalLine(item, inHalves(item.rhythm)),
        say: text(
          'Você dividiu em metades o que o 3 divide em três partes iguais. Conte “1 tri pla” no andamento dos cliques antes de tentar de novo.',
          'You split in half what the 3 splits into three equal parts. Count “1 trip let” to the clicks before you try again.',
        ),
      },
    })),
  ];
}
