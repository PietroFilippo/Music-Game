import { isRest, lineSound, rhythmId, TICKS_PER_QUARTER, type RhythmLine } from '../../music/timing';
import type { Language } from '../../types';
import type { Choice, Copy, QuizQuestion } from '../fretboard/model';
import { countedDrawing, explainWithCounts, hearLines, onePitchLine, questionDrawing, rhythmInWords, type HeardLine } from '../module-five/counting';
import { fineSound, rhythmLine, rivalLine, tapQuestion, uncapital, walkBeats, whatDiffers, type RhythmItem, type RingedItem } from './rhythm';

// Topic 5, Swing and Shuffle (docs/ROADMAP.md, Module 6). Lines of eighths,
// marked swing or not, beside values that swing leaves alone: quarters, halves,
// written triplets. In an unmarked line a dotted eighth and its sixteenth
// stand for the rhythm that swing is most often written or played as by
// mistake. Where a note sounds comes from the playback's own timing.

/** Beats a minute of swung lines: quicker than the sixteenths', and still slow enough to feel the thirds. */
export const SWING_TEMPO = 66;

/**
 * "Where in its beat does the ringed note sound?": some lines are there twice,
 * marked and not, with one ring, so that only the mark tells them apart. In a
 * marked line the ring is on the beat as often as off it; in the others the
 * answer may be any of the four places.
 */
export const SWING_RING_LINES: readonly RingedItem[] = [
  // Marked, written on the "&": the last third, whatever the value that starts there
  { rhythm: '8 8 q h', pitches: 'g4 a4 b4 g4', ring: 2, swing: true },
  { rhythm: 'q 8r 8 h', pitches: 'e4 g4 a4', ring: 3, swing: true },
  { rhythm: '8 q 8 h', pitches: 'c4 e4 g4 a4', ring: 2, swing: true },
  { rhythm: 'qd 8 q q', pitches: 'a4 g4 e4 g4', ring: 2, swing: true },
  { rhythm: 'h 8 8 q', pitches: 'd4 f4 g4 a4', ring: 3, swing: true },
  // Marked, on the beat: it stays there
  { rhythm: 'q q 8 8 q', pitches: 'b4 a4 g4 a4 e4', ring: 3, swing: true },
  { rhythm: '8 8 8 8 h', pitches: 'e4 g4 a4 b4 a4', ring: 3, swing: true },
  { rhythm: '8 8 q 8 8 q', pitches: 'a3 c4 d4 e4 d4 c4', ring: 3, swing: true },
  { rhythm: '8 8 8t 8t 8t h', pitches: 'g4 b4 a4 g4 e4 g4', ring: 3, swing: true },
  { rhythm: 'qd 8 h', pitches: 'e3 g3 a3', ring: 3, swing: true },
  // Not marked, on the "&": halfway
  { rhythm: '8 8 q h', pitches: 'g4 a4 b4 g4', ring: 2 },
  { rhythm: 'q 8r 8 h', pitches: 'e4 g4 a4', ring: 3 },
  { rhythm: '8 q 8 h', pitches: 'c4 e4 g4 a4', ring: 2 },
  { rhythm: 'qd 8 q q', pitches: 'a4 g4 e4 g4', ring: 2 },
  { rhythm: 'q 8 16 16 h', pitches: 'd4 e4 e4 f4 g4', ring: 3 },
  // Not marked, on the last sixteenth
  { rhythm: '8d 16 q h', pitches: 'g4 a4 b4 g4', ring: 2 },
  { rhythm: 'q 8d 16 h', pitches: 'c4 e4 g4 e4', ring: 3 },
  { rhythm: 'h 8d 16 q', pitches: 'a4 b4 a4 g4', ring: 3 },
  { rhythm: '8 16 16 q h', pitches: 'e4 e4 g4 a4 e4', ring: 3 },
  // Not marked, the last of a written triplet
  { rhythm: '8t 8t 8t q h', pitches: 'e4 g4 a4 b4 g4', ring: 3 },
  { rhythm: 'q qt 8t h', pitches: 'a3 c4 d4 e4', ring: 3 },
  { rhythm: 'h 8t 8tr 8t q', pitches: 'b4 a4 g4 a4', ring: 4 },
  // Not marked, on the beat
  { rhythm: '8d 16 8 8 h', pitches: 'e4 e4 g4 a4 g4', ring: 3 },
  { rhythm: 'q 8t 8t 8t q q', pitches: 'd4 e4 f4 g4 a4 g4', ring: 5 },
];

/**
 * "Listen: how is it written?": one of two rhythms, straight or swung, so the
 * ear has both the rhythm and the feel to tell and no drawing is the odd one
 * out. Never a dotted eighth beside a swung pair: three to one and two to one
 * are too close to ask for.
 */
export const SWING_HEAR_ITEMS: readonly { rhythm: string; other: string; swing: boolean; pitch: string }[] = [
  { rhythm: '8 8 q h', other: 'q 8 8 h', swing: true, pitch: 'b/4' },
  { rhythm: '8 8 8 8 h', other: '8 8 q h', swing: false, pitch: 'c/5' },
  { rhythm: 'q 8 8 q 8 8', other: '8 8 q 8 8 q', swing: true, pitch: 'b/4' },
  { rhythm: 'h 8 8 q', other: 'h q 8 8', swing: false, pitch: 'c/5' },
  { rhythm: 'qd 8 h', other: 'q 8 8 h', swing: true, pitch: 'c/5' },
  { rhythm: 'q 8r 8 h', other: 'q 8 8 h', swing: false, pitch: 'b/4' },
  { rhythm: '8 8 8 8 q q', other: 'q 8 8 q q', swing: true, pitch: 'c/5' },
  { rhythm: '8 q 8 h', other: '8 8 8 8 h', swing: false, pitch: 'b/4' },
  { rhythm: '8r 8 q h', other: '8 8 q h', swing: true, pitch: 'c/5' },
  { rhythm: 'qd 8 qd 8', other: 'qd 8 h', swing: false, pitch: 'b/4' },
  { rhythm: '8 8 8t 8t 8t h', other: '8 8 8 8 h', swing: true, pitch: 'b/4' },
  { rhythm: 'q 8 8 8t 8t 8t q', other: 'q 8 8 8 8 q', swing: false, pitch: 'c/5' },
  { rhythm: 'h 8 8 8 8', other: 'h 8 8 q', swing: true, pitch: 'b/4' },
  { rhythm: 'q q 8 8 q', other: 'q 8 8 q q', swing: false, pitch: 'c/5' },
  { rhythm: '8 q 8 q q', other: 'qd 8 q q', swing: true, pitch: 'b/4' },
  { rhythm: '8 8 8 8 8 8 q', other: '8 8 q 8 8 q', swing: false, pitch: 'c/5' },
  { rhythm: 'q 8 8 8 8 q', other: '8 8 8 8 q q', swing: true, pitch: 'c/5' },
  { rhythm: '8r 8 8r 8 h', other: '8 8 8 8 h', swing: false, pitch: 'b/4' },
];

/** "Tap it as it is marked": about half the lines carry the mark, and each is judged against its other reading. */
export const SWING_TAP_LINES: readonly RhythmItem[] = [
  { rhythm: '8 8 q 8 8 q', pitches: 'a3 c4 d4 e4 d4 c4', swing: true },
  { rhythm: 'q 8 8 q 8 8', pitches: 'g4 b4 a4 g4 e4 g4', swing: true },
  { rhythm: '8 8 8 8 h', pitches: 'e4 g4 a4 b4 a4', swing: true },
  { rhythm: 'qd 8 q q', pitches: 'a4 g4 e4 g4', swing: true },
  { rhythm: 'q 8r 8 h', pitches: 'c4 e4 g4', swing: true },
  { rhythm: '8 q 8 h', pitches: 'd4 f4 g4 a4', swing: true },
  { rhythm: 'q 8 8 8 8 q', pitches: 'e3 g3 a3 b3 a3 g3', swing: true },
  { rhythm: '8 8 8t 8t 8t h', pitches: 'g4 b4 a4 g4 e4 g4', swing: true },
  { rhythm: 'qd 8 qd 8', pitches: 'a4 c5 b4 a4', swing: true },
  { rhythm: 'h 8 8 q', pitches: 'g4 a4 b4 g4' },
  { rhythm: '8 8 8 8 q q', pitches: 'c4 d4 e4 f4 g4 e4' },
  { rhythm: 'q 8 8 h', pitches: 'b4 a4 g4 e4' },
  { rhythm: '8r 8 q 8r 8 q', pitches: 'e4 g4 e4 a4' },
  { rhythm: '8 8 q h', pitches: 'a4 g4 e4 g4' },
  { rhythm: 'q q 8 8 8 8', pitches: 'd4 e4 f4 g4 a4 g4' },
  { rhythm: 'qd 8 h', pitches: 'e3 g3 a3' },
  { rhythm: '8 q 8 q q', pitches: 'g4 a4 b4 a4 g4' },
];

/** Where in its beat a note sounds, and the name each place goes by in the answers. */
const PLACES = {
  beat: { ticks: 0, pt: 'No tempo', en: 'On the beat' },
  half: { ticks: 24, pt: 'No meio do tempo', en: 'Halfway through the beat' },
  third: { ticks: 32, pt: 'No último terço do tempo', en: 'On the last third of the beat' },
  quarter: { ticks: 36, pt: 'No último quarto do tempo', en: 'On the last quarter of the beat' },
} as const;
type Place = keyof typeof PLACES;
const PLACE_IDS = Object.keys(PLACES) as Place[];

/** The place of the ringed note, read from when the playback starts it. */
export function soundingPlace(line: RhythmLine, ring: number): Place {
  const before = line.measures.flat().slice(0, ring).filter(event => !isRest(event)).length;
  const into = lineSound(line).notes[before].start % TICKS_PER_QUARTER;
  const place = PLACE_IDS.find(id => PLACES[id].ticks === into);
  if (!place) throw new Error(`A note ${into} ticks into its beat has no place`);
  return place;
}

/** Why the ringed note is where it is, and what puts it elsewhere. */
function aboutPlace(right: Place, line: RhythmLine, ring: number, language: Language): { reason: string; why: Partial<Record<Place, string>> } {
  const text = (pt: string, en: string) => (language === 'pt' ? pt : en);
  const event = line.measures.flat()[ring];
  const swing = !!line.swing;
  const beatTaken = text('No tempo começa o valor de antes. A nota circulada entra depois dele.', 'The value before it starts on the beat. The ringed note comes in after that one.');
  if (right === 'beat') {
    const next = text('O que vem antes dela enche tempos inteiros: a nota circulada começa o tempo seguinte.', 'What comes before it fills whole beats, so the ringed note starts the next one.');
    const stays = text('O swing só atrasa o que começa no “e”. O que começa no tempo fica no lugar.', 'Swing delays only what starts on the “&”. What starts on the beat stays where it is.');
    return {
      reason: `${text('A nota circulada começa no tempo.', 'The ringed note starts on the beat.')}${swing ? ` ${stays}` : ''}`,
      why: swing ? { half: stays, third: stays, quarter: next } : { half: next, third: next, quarter: next },
    };
  }
  if (right === 'third' && event.triplet) {
    return {
      reason: text('A nota circulada é a última de uma tercina escrita: ela soa no último terço do tempo.', 'The ringed note is the last of a written triplet: it sounds on the last third of the beat.'),
      why: {
        beat: beatTaken,
        half: text('O 3 divide o tempo em três partes, não em duas.', 'The 3 splits the beat in three parts, not in two.'),
        quarter: text('O último quarto é o lugar de uma semicolcheia. Sob o 3, as partes são terços.', 'The last quarter is a sixteenth’s place. Under the 3 the parts are thirds.'),
      },
    };
  }
  if (right === 'third') {
    return {
      reason: text('A linha tem a indicação de swing: o que está escrito no “e” soa no último terço do tempo.', 'The line is marked swing: what is written on the “&” sounds on the last third of the beat.'),
      why: {
        beat: beatTaken,
        half: text('Aí ela soaria sem a indicação. O “Swing” no começo da linha leva o “e” para o último terço.', 'That is where it would sound without the mark. “Swing” at the start of the line moves the “&” to the last third.'),
        quarter: text('Assim soaria uma colcheia pontuada com semicolcheia, em que a segunda nota é ainda mais curta. O swing pede a primeira e a última nota de uma tercina.', 'That would be a dotted eighth and a sixteenth, which is snappier: its second note is shorter still. Swing asks for the first and last notes of a triplet.'),
      },
    };
  }
  if (right === 'half') {
    return {
      reason: text('Nada na linha pede swing: o “e” fica bem no meio do tempo.', 'Nothing on the line asks for swing: the “&” is exactly halfway through the beat.'),
      why: {
        beat: beatTaken,
        third: text('Assim soaria com swing, e esta linha não tem essa indicação.', 'That is how it would sound swung, and this line has no such mark.'),
        quarter: text('O último quarto é o lugar da semicolcheia que termina o tempo.', 'The last quarter is the place of a sixteenth that ends the beat.'),
      },
    };
  }
  const dotted = line.measures.flat()[ring - 1].dot;
  return {
    reason: dotted
      ? text('A colcheia pontuada ocupa três quartos do tempo, e a semicolcheia soa no último: a nota curta é ainda mais curta que no swing.', 'The dotted eighth takes three quarters of the beat, and the sixteenth sounds on the last one. It is snappier than swing.')
      : text('A nota circulada é a segunda das duas semicolcheias: ela soa no último quarto do tempo.', 'The ringed note is the second of the two sixteenths: it sounds on the last quarter of the beat.'),
    why: {
      beat: beatTaken,
      half: dotted ? text('Aí o ponto ficou de fora: ele leva a semicolcheia para depois do meio.', 'There the dot was left out: it moves the sixteenth past the middle.')
        : text('No meio do tempo começa a primeira das duas semicolcheias.', 'Halfway through the beat is where the first of the two sixteenths starts.'),
      third: text('O último terço é o lugar do swing e da tercina. Aqui não há nem indicação nem 3.', 'The last third is the place of swing and of triplets. Here there is neither a mark nor a 3.'),
    },
  };
}

const swingTag = (item: { swing?: boolean }) => (item.swing ? 'swing' : '');

export function swingQuestions(c: Copy): QuizQuestion[][] {
  const { text, language } = c;

  const placed = SWING_RING_LINES.map((item): QuizQuestion => {
    const line = rhythmLine(item);
    const ring = item.ring - 1;
    const right = soundingPlace(line, ring);
    const { reason, why } = aboutPlace(right, line, ring, language);
    const choices = PLACE_IDS.map((value): Choice => ({ value, label: PLACES[value][language], ...(value !== right && why[value] && { why: why[value] }) }));
    return {
      id: `on-${rhythmId(item.rhythm)}-${item.ring}${swingTag(item)}`,
      prompt: text('Em que ponto do tempo soa a nota circulada?', 'Where in its beat does the ringed note sound?'),
      answer: { kind: 'choice', visual: questionDrawing(line, language, { highlight: ring }), choices, correct: right },
      ...explainWithCounts(line, language, walkBeats(line, language), reason),
      feedbackVisual: countedDrawing(line, language, ring),
      sound: fineSound(line, SWING_TEMPO),
      timeScale: 1.5,
    };
  });

  const heard = SWING_HEAR_ITEMS.map(item => {
    const asHeard = (rhythm: string, swing: boolean): HeardLine => {
      const line: RhythmLine = { ...onePitchLine(rhythm, item.pitch), ...(swing && { swing }) };
      return {
        line, value: `${rhythmId(rhythm)}${swing ? '.swing' : ''}`,
        label: `${swing ? text('Com swing', 'Swung') : text('Sem swing', 'Straight')}: ${uncapital(rhythmInWords(line, language))}`,
      };
    };
    const right = asHeard(item.rhythm, item.swing);
    const feel = item.swing
      ? text('O “e” soou no último terço do tempo, perto do tempo seguinte: isso é swing.', 'The “&” sounded on the last third of the beat, close to the next one: that is swing.')
      : text('O “e” soou bem no meio do tempo: não há swing.', 'The “&” sounded halfway through the beat: there is no swing.');
    const others = [[item.rhythm, !item.swing], [item.other, item.swing], [item.other, !item.swing]] as const;
    return hearLines(c, `hear-${rhythmId(item.rhythm)}-${item.swing ? 'swing' : 'straight'}`, [right, ...others.map(([rhythm, swing]) => {
      const wrong = asHeard(rhythm, swing);
      const mark = swing ? text('A linha que você escolheu pede swing.', 'The line you picked is marked swing.')
        : text('A linha que você escolheu não pede swing.', 'The line you picked is not marked swing.');
      const why = [swing === item.swing ? '' : mark, rhythm === item.rhythm ? '' : whatDiffers(wrong.line, right.line, language)].filter(Boolean).join(' ');
      return { ...wrong, why };
    })], {
      prompt: text('Ouça e escolha como está escrito: o ritmo, e com ou sem swing.', 'Listen and pick how it is written: the rhythm, and swung or not.'),
      lead: text('Você ouviu:', 'You heard:'),
      after: feel,
    }, { tempo: SWING_TEMPO, told: line => uncapital(walkBeats(line, language)) });
  });

  const tapped = SWING_TAP_LINES.map(item => tapQuestion(c, item, {
    tempo: SWING_TEMPO,
    prompt: text('Toque este ritmo. Antes, veja se a linha pede swing.', 'Tap this rhythm. Look first for a swing mark.'),
    after: item.swing
      ? text('Com swing, o “e” soa no último terço do tempo.', 'With swing, the “&” sounds on the last third of the beat.')
      : text('Sem indicação de swing, o “e” fica bem no meio do tempo.', 'With no swing mark, the “&” is exactly halfway through the beat.'),
    rival: {
      line: rivalLine(item, item.rhythm, { swing: !item.swing }),
      say: item.swing
        ? text('Você tocou as colcheias iguais, e esta linha pede swing. Segure mais a nota do tempo: a do “e” só vem no último terço.',
          'You tapped the eighths even, and this line is marked swing. Hold the note on the beat longer: the one on the “&” comes only on the last third.')
        : text('Você tocou com swing, e nada nesta linha pede isso. Sem a indicação, as colcheias são iguais.',
          'You swung it, and nothing on this line asks for that. Without the mark, eighths are even.'),
    },
  }));

  return [placed, heard, tapped];
}
