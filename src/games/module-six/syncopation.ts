import type { Copy, QuizQuestion } from '../fretboard/model';
import type { HearItem } from '../module-five/counting';
import {
  changeBeats, hearFine, onsetQuestions, readAs, rivalLine, sixteenthGrid, tapQuestion,
  type Misplacing, type RhythmItem, type RingedItem,
} from './rhythm';
import { SIXTEENTH_MISPLACINGS } from './sixteenths';

// Topic 2, Dotted Eighths and Syncopation (docs/ROADMAP.md, Module 6). Lines
// of first-position notes with a dotted eighth and its sixteenth, both ways
// round, sixteenth-eighth-sixteenth, the same attacks written with a rest, and
// ties from the end of a beat into the next, only those that a chart would
// write. 4/4 and 2/4 at 60 beats a minute.

/**
 * "On which count does the ringed note start?": each of the four places of a
 * beat is the answer six times. A dot, a tie or a note held over the "&"
 * stands before every ring, in its measure or as part of its own figure.
 */
export const SYNCOPATED_RING_LINES: readonly RingedItem[] = [
  // On the beat
  { rhythm: '8d 16 8d 16 h', pitches: 'e4 e4 g4 g4 a4', ring: 5 },
  { rhythm: 'q 8d 16 8 8 q', pitches: 'c4 e4 f4 g4 f4 e4', ring: 4 },
  { rhythm: '16 8 16 q h', pitches: 'g4 a4 g4 b4 g4', ring: 4 },
  { rhythm: '8d 16~ q 8d 16 q', pitches: 'a4 g4 e4 d4 e4', ring: 4 },
  { rhythm: 'q 8d 16~ | 8 8 8d 16', meter: '2/4', pitches: 'd4 f4 g4 f4 e4 d4', ring: 6 },
  { rhythm: '8d 16 16 8 16 8 8 q', pitches: 'b4 a4 g4 a4 g4 e4 g4 a4', ring: 6 },
  // On the first sixteenth after it: "e" in English, "i" in Portuguese
  { rhythm: '16 8d q h', pitches: 'e4 g4 a4 b4', ring: 2 },
  { rhythm: 'q 16 8 16 h', pitches: 'a3 c4 d4 e4 c4', ring: 3 },
  { rhythm: '8d 16 16r 8 16 h', pitches: 'g4 g4 b4 a4 g4', ring: 4 },
  { rhythm: 'q 8d 16 16 8d q', pitches: 'g4 a4 g4 e4 g4 a4', ring: 5 },
  { rhythm: '8d 16 16 16 8', meter: '2/4', pitches: 'c5 b4 a4 b4 g4', ring: 4 },
  { rhythm: '8d 16~ 16 16 8 h', pitches: 'e4 a4 g4 f4 e4', ring: 4 },
  // Halfway: "&", "e"
  { rhythm: '8d 16~ 8 8 h', pitches: 'g4 b4 a4 g4', ring: 4 },
  { rhythm: 'q 8d 16~ 8 16 16 q', pitches: 'e4 g4 a4 a4 g4 e4', ring: 5 },
  { rhythm: '16 8 16~ 8 16 16 h', pitches: 'd4 e4 g4 f4 e4 d4', ring: 5 },
  { rhythm: '8d 16 8 16 16 h', pitches: 'a3 c4 d4 d4 e4 a3', ring: 4 },
  { rhythm: 'h 8d 16 16 16 16 16', pitches: 'c4 g4 f4 g4 f4 e4 d4', ring: 6 },
  { rhythm: 'q 8d 16~ | 8 8 q', meter: '2/4', pitches: 'a4 g4 b4 a4 g4', ring: 5 },
  // On the last sixteenth: "a"
  { rhythm: '8d 16 q h', pitches: 'g4 a4 b4 g4', ring: 2 },
  { rhythm: 'q 8 16r 16 h', pitches: 'e4 b4 a4 g4', ring: 4 },
  { rhythm: 'h 16 8 16 q', pitches: 'f4 e4 f4 g4 a4', ring: 4 },
  { rhythm: '8d 16 8d 16 q q', pitches: 'e3 g3 a3 g3 e3 e3', ring: 4 },
  { rhythm: 'q 16 16 16r 16 h', pitches: 'a4 g4 a4 b4 d5', ring: 5 },
  { rhythm: 'q q 8d 16~ q', pitches: 'c4 e4 g4 a4', ring: 4 },
];

/**
 * "Listen: which rhythm is it?": the pair both ways round, even eighths, a
 * note moved to the "e" or the "a", and a note held into the next beat or
 * picked again there. A rest that leaves the same attacks sounds almost the
 * same, so its twin is never offered.
 */
export const SYNCOPATED_HEAR_ITEMS: readonly HearItem[] = [
  { rhythms: ['8d 16 q h', '8 8 q h', 'q 8d 16 h', 'q h 8d 16'], pitch: 'g/4' },
  { rhythms: ['q 8d 16 h', 'q 16 8d h', 'q 8 8 h', 'q h 8d 16'], pitch: 'a/4' },
  { rhythms: ['h 8d 16 q', 'h 16 8d q', '8d 16 h q', '16 8 16 h q'], pitch: 'b/4' },
  { rhythms: ['16 8d q h', '16 8 16 q h', '8 16r 16 q h', 'q 16 16 8 h'], pitch: 'e/4' },
  { rhythms: ['q 16 8d h', 'q 8d 16 h', 'q 8 8 h', 'q 16 16 8 h'], pitch: 'c/5' },
  { rhythms: ['h 16 8d q', 'h 8 8 q', 'h 16r 8d q', 'h 8 16r 16 q'], pitch: 'g/4' },
  { rhythms: ['16 8 16 q h', '8 16 16 q h', '16 8d q h', '8 16r 16 q h'], pitch: 'a/4' },
  { rhythms: ['q 16 8 16 h', 'q 8 16 16 h', 'q 8 16r 16 h', '8d 16 q h'], pitch: 'b/4' },
  { rhythms: ['h 16 8 16 q', 'h 16 16 8 q', 'h 16 8d q', 'h q 16 16 8'], pitch: 'e/4' },
  { rhythms: ['8d 16 8d 16 h', '16 8d 8d 16 h', '8 8 8d 16 h', '8 8 8 8 h'], pitch: 'c/5' },
  { rhythms: ['16r 8 16 q h', '16 8 16 q h', 'q 16r 8 16 h', '8 8 q h'], pitch: 'g/4' },
  { rhythms: ['8 16r 16 q h', '8 16 16 q h', '8 8 q h', '16 8d q h'], pitch: 'a/4' },
  { rhythms: ['q 16 16 16r 16 h', 'q 16 8d h', '16 16 16 16 q h', '16 8d q h'], pitch: 'b/4' },
  { rhythms: ['8d 16~ q h', '16 8 16~ q h', '8d 16~ 8 8 h', 'h 8d 16~ 8 8'], pitch: 'g/4' },
  { rhythms: ['h 8d 16~ q', 'h 8d 16~ 8 8', '8d 16~ q h', '8d 16 q h'], pitch: 'e/4' },
  { rhythms: ['q 8d 16~ q q', 'q q q q', '8d 16~ q q q', 'q q 8d 16~ q'], pitch: 'a/4' },
  { rhythms: ['16 8 16~ q h', '8d 16~ q h', '8 16 16~ q h', 'h 16 8 16~ q'], pitch: 'c/5' },
  { rhythms: ['8d 16~ 8 8 h', '8d 16 8 8 h', '8d 16~ q h', 'h q 8 8'], pitch: 'b/4' },
];

/** "Tap the rhythm": one or two of these figures a line, with whole beats around them to find the pulse again. */
export const SYNCOPATED_TAP_LINES: readonly RhythmItem[] = [
  { rhythm: '8d 16 q 8d 16 q', pitches: 'g4 a4 b4 g4 a4 e4' },
  { rhythm: '8d 16 8d 16 h', pitches: 'e4 e4 g4 g4 a4' },
  { rhythm: 'q 8d 16 q q', pitches: 'c4 e4 f4 g4 e4' },
  { rhythm: '16 8d q 16 8d q', pitches: 'e4 g4 a4 e4 g4 b4' },
  { rhythm: '16 8 16 q h', pitches: 'g4 a4 g4 b4 g4' },
  { rhythm: 'q 16 8 16 h', pitches: 'a3 c4 d4 e4 c4' },
  { rhythm: '16 8 16 q 16 8 16 q', pitches: 'a3 c4 a3 d4 a3 c4 a3 e4' },
  { rhythm: '8d 16~ q h', pitches: 'e4 g4 a4' },
  { rhythm: 'q 8d 16~ q q', pitches: 'e4 g4 a4 b4' },
  { rhythm: '8d 16~ 8 8 q q', pitches: 'a4 b4 a4 g4 e4' },
  { rhythm: '8 8 8d 16 h', pitches: 'd4 e4 f4 g4 a4' },
  { rhythm: '8 16r 16 q 8 16r 16 q', pitches: 'e3 g3 a3 e3 g3 a3' },
  { rhythm: '16 16 16r 16 q h', pitches: 'b4 b4 a4 g4 e4' },
  { rhythm: '16r 8 16 q h', pitches: 'c5 b4 a4 g4' },
  { rhythm: '8d 16 q | 16 8d q', meter: '2/4', pitches: 'g4 b4 a4 g4 b4 a4' },
  { rhythm: '8d 16 8 8 | 8d 16 q', meter: '2/4', pitches: 'e4 g4 a4 g4 e4 d4 e4' },
  { rhythm: '16 8 16 8 8 | q q', meter: '2/4', pitches: 'd4 f4 d4 g4 f4 d4 a3' },
  { rhythm: 'q 8d 16~ | q q', meter: '2/4', pitches: 'e4 g4 a4 e4' },
];

/** Each figure of the topic with its beat split more evenly, which is how it is most often played by mistake. */
const EVENED: Record<string, string> = {
  '8d 16': '8 8', '16 8d': '8 8', '8 16r 16': '8 8', '16 8 16': '8 16 16', '16 16 16r 16': '16 16 8',
};
export const evened = (rhythm: string) => changeBeats(rhythm, figure => {
  const tie = figure.endsWith('~') ? '~' : '';
  const even = EVENED[tie ? figure.slice(0, -1) : figure];
  return even ? `${even}${tie}` : figure;
});

/** The attacks of this rhythm may also be written with a rest in place of a dot or a longer value, or the other way round. */
const hasTwin = (rhythm: string) => /8d|16 8 16|16r/.test(rhythm);

export const SYNCOPATED_MISPLACINGS: Record<'reversed' | 'dotIgnored' | 'tiedSkipped', Misplacing> = {
  reversed: {
    at: ({ beat, place, beatTicks }) => (beat.length === 2 && place === 1 && beat.some(p => p.event.dot && p.event.duration === '8')
      ? beatTicks + beat[1].lengthTicks : null),
    why: {
      pt: 'Assim, a dupla estaria ao contrário. Veja qual das duas notas tem o ponto: ela ocupa três das quatro partes do tempo.',
      en: 'That is the pair the other way round. See which of the two has the dot: it takes three of the four parts of the beat.',
    },
  },
  dotIgnored: {
    at: ringed => (ringed.earlier.some(p => p.event.dot)
      ? readAs(ringed, p => (p.event.dot ? (p.lengthTicks * 2) / 3 : p.lengthTicks)) : null),
    why: {
      pt: 'Aí o ponto ficou de fora. Ele soma metade do valor: a colcheia pontuada ocupa três das quatro partes do tempo, não duas.',
      en: 'There the dot was left out. It adds half of the value: a dotted eighth takes three of the four parts of a beat, not two.',
    },
  },
  tiedSkipped: {
    at: ringed => (ringed.earlier.some(ringed.tiedOn) ? readAs(ringed, p => (ringed.tiedOn(p) ? 0 : p.lengthTicks)) : null),
    why: {
      pt: 'Aí a nota ligada ficou de fora. Ela não é palhetada de novo, mas continua soando: o seu tempo conta.',
      en: 'There the tied note was left out. It is not picked again, but it goes on sounding, and its time counts.',
    },
  },
};

/** Whether a sixteenth rest comes after a note, which could be held over it instead; a rest that opens the line has none before it. */
const cutsNote = (rhythm: string) => /(^|\s)(8|16) 16r/.test(rhythm);

export function syncopationQuestions(c: Copy): QuizQuestion[][] {
  const { text } = c;
  const { reversed, dotIgnored, tiedSkipped } = SYNCOPATED_MISPLACINGS;
  const { longSixteenths, shortEighths, restsSkipped } = SIXTEENTH_MISPLACINGS;
  return [
    onsetQuestions(c, SYNCOPATED_RING_LINES, [reversed, dotIgnored, tiedSkipped, longSixteenths, shortEighths, restsSkipped], { grid: sixteenthGrid }),
    SYNCOPATED_HEAR_ITEMS.map(item => hearFine(c, item, {
      after: !hasTwin(item.rhythms[0]) ? undefined : cutsNote(item.rhythms[0]) ? text(
        'As mesmas entradas também se escrevem sem a pausa, com a nota segurada até a seguinte. Aqui só uma das duas escritas é oferecida.',
        'The same attacks can also be written without the rest, with the note held until the next one. Only one of the two is offered here.',
      ) : text(
        'As mesmas entradas também se escrevem com uma pausa, quando a nota é mais curta. Aqui só uma das duas escritas é oferecida.',
        'The same attacks can also be written with a rest, where the note is shorter. Only one of the two is offered here.',
      ),
    })),
    SYNCOPATED_TAP_LINES.map(item => {
      const even = evened(item.rhythm);
      return tapQuestion(c, item, even === item.rhythm ? {} : {
        rival: {
          line: rivalLine(item, even),
          say: text(
            'Você dividiu o tempo mais por igual do que está escrito. Conte “1 i e a” em voz baixa e ponha cada nota na sua sílaba.',
            'You split the beat more evenly than it is written. Count “1 e & a” under your breath and put each note on its own syllable.',
          ),
        },
      });
    }),
  ];
}
