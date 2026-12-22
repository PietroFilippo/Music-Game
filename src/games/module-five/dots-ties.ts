import { shuffle } from '../../music/theory';
import { attackCount, isRest, placeEvents, rhythmId, type NoteEvent, type PlacedEvent, type RhythmLine } from '../../music/timing';
import type { Choice, Copy, ModuleTwoQuestion as Question } from '../fretboard/model';
import {
  assignNumberWindows, assignWindows, atCount, countChoiceBank, countedDrawing, countingSound, countLineChoices, explainWithCounts, HALF,
  hearQuestion, positionChoices, positionValue, questionDrawing, readingLine, walkLine, type HearItem, type Misreading,
} from './counting';
import { EIGHTH_MISREADINGS, type LineItem, type RingItem } from './eighths';

// Topic 5, Dots and Ties (docs/ROADMAP.md, Module 5). 4/4 lines of
// first-position notes on the staff alone with dotted halves, dotted quarters
// and eighths, and ties inside the measure and over the barline. Every tie
// lands on a beat, so the count line never has to say whether a held note
// on the "e" is written. Dotted eighths and sixteenths are Module 6's.
// Answers come from the timing model.

const Q = HALF * 2;

/**
 * "How many times do you pick?": a tie joins two noteheads into one sound,
 * picked once. Lines have no tie, one, two or three, and only ties a chart
 * would write: over the barline, across the middle of the measure, from an
 * offbeat into the beat (syncopation), for a length no single value has (2½,
 * 3½ beats), or a quarter tied to an eighth, the dotted quarter's long form.
 * Most lines repeat a note without a tie, so only the curve tells one pick
 * from two: neither counting noteheads, nor taking one away, nor counting
 * changes of note answers.
 */
export const PICK_LINES: readonly LineItem[] = [
  { rhythm: 'h h | w', pitches: ['g/4', 'g/4', 'g/4'] },
  { rhythm: 'q q~ q q~ | q q h', pitches: ['g/4', 'g/4', 'g/4', 'g/4', 'a/4'] },
  { rhythm: 'hd q~ | w', pitches: ['e/4', 'e/4'] },
  { rhythm: 'qd 8 h~ | h h', pitches: ['c/4', 'd/4', 'e/4', 'e/4'] },
  { rhythm: 'q q~ q q~ | w', pitches: ['a/4', 'b/4', 'b/4'] },
  { rhythm: 'h~ 8 8~ q~ | q q h', pitches: ['g/4', 'g/4', 'g/4', 'a/4'] },
  { rhythm: '8 8~ 8 8 h', pitches: ['c/4', 'e/4', 'e/4', 'c/4'] },
  { rhythm: '8 8~ 8 8~ h~ | q q h', pitches: ['d/4', 'e/4', 'f/4', 'f/4', 'e/4'] },
  { rhythm: 'h~ 8 8 q~ | hd q', pitches: ['a/4', 'g/4', 'g/4', 'g/4'] },
  { rhythm: 'h h~ | q q h', pitches: ['c/5', 'b/4', 'b/4', 'a/4'] },
  { rhythm: 'hd q | qd 8 h', pitches: ['c/4', 'c/4', 'e/4', 'e/4', 'c/4'] },
  { rhythm: 'qd 8 qd 8 | h h', pitches: ['g/4', 'a/4', 'b/4', 'a/4', 'g/4', 'e/4'] },
  { rhythm: 'q q q q | qd 8 h', pitches: ['e/4', 'f/4', 'g/4', 'a/4', 'g/4', 'f/4', 'e/4'] },
  { rhythm: 'qd 8~ q q~ | w', pitches: ['g/4', 'a/4', 'a/4'] },
  { rhythm: 'q~ 8 8 q q~ | q h q', pitches: ['e/4', 'f/4', 'g/4', 'g/4', 'a/4', 'g/4'] },
  { rhythm: 'w~ | h h', pitches: ['g/4', 'g/4'] },
  { rhythm: 'h~ 8 8 q~ | q q h', pitches: ['g/4', 'g/4', 'b/4', 'b/4', 'g/4'] },
  { rhythm: 'hd~ 8 8~ | w', pitches: ['c/4', 'c/4'] },
  { rhythm: 'q q~ h~ | q q~ h', pitches: ['c/4', 'e/4', 'e/4'] },
];

/**
 * "On which count does the ringed note start?" after dotted values and ties:
 * the ringed note falls on every count from "1 e" to "4 e" (two or three
 * times each), always with a dot or a tie before it in its measure, and in
 * most lines one after it too, so neither counting on from the barline before
 * nor back from the one after avoids them. Reading a dot as nothing or as a
 * whole beat, skipping a tied note, or counting each value as one beat puts
 * it elsewhere.
 */
export const START_LINES: readonly RingItem[] = [
  // 1 e, after a note tied over the barline
  { rhythm: 'h h~ | 8 8~ q h', pitches: ['c/4', 'e/4', 'f/4', 'e/4'], ring: 4 },
  { rhythm: 'w~ | 8 8 qd 8 q', pitches: ['g/4', 'a/4', 'b/4', 'a/4', 'g/4'], ring: 3 },
  // 2
  { rhythm: 'hd q~ | q qd 8 q', pitches: ['c/4', 'd/4', 'e/4', 'd/4', 'c/4'], ring: 4 },
  { rhythm: 'h h~ | q q~ 8 8 q', pitches: ['e/4', 'g/4', 'a/4', 'b/4', 'a/4'], ring: 4 },
  // 2 e
  { rhythm: 'qd 8 qd 8', pitches: ['c/4', 'd/4', 'e/4', 'c/4'], ring: 2 },
  { rhythm: 'q~ 8 8 q~ 8 8', pitches: ['e/4', 'f/4', 'g/4', 'a/4'], ring: 3 },
  { rhythm: 'h h | qd 8 q~ 8 8', pitches: ['c/5', 'a/4', 'g/4', 'a/4', 'b/4', 'a/4'], ring: 4 },
  // 3
  { rhythm: 'q~ 8 8 qd 8', pitches: ['g/4', 'a/4', 'b/4', 'a/4'], ring: 4 },
  { rhythm: '8 8~ 8 8 qd 8', pitches: ['c/4', 'd/4', 'e/4', 'f/4', 'e/4'], ring: 5 },
  { rhythm: 'w | qd 8 qd 8', pitches: ['g/4', 'e/4', 'f/4', 'g/4', 'a/4'], ring: 4 },
  // 3 e
  { rhythm: 'q qd 8~ q', pitches: ['g/4', 'a/4', 'b/4'], ring: 3 },
  { rhythm: 'qd 8~ 8 8~ q', pitches: ['g/4', 'a/4', 'b/4'], ring: 4 },
  { rhythm: 'qd 8 8 8~ q', pitches: ['e/4', 'f/4', 'g/4', 'a/4'], ring: 4 },
  // 4
  { rhythm: '8 8~ qd 8 q~ | w', pitches: ['c/4', 'd/4', 'e/4', 'f/4'], ring: 5 },
  { rhythm: 'qd 8~ 8 8 q~ | h h', pitches: ['g/4', 'a/4', 'b/4', 'a/4', 'g/4'], ring: 5 },
  { rhythm: 'qd 8 8 8 q~ | hd q', pitches: ['e/4', 'f/4', 'g/4', 'a/4', 'b/4', 'a/4'], ring: 5 },
  // 4 e
  { rhythm: 'q qd 8 8 8~ | w', pitches: ['g/4', 'b/4', 'a/4', 'g/4', 'a/4'], ring: 5 },
  { rhythm: 'qd 8~ q 8 8~ | w', pitches: ['e/4', 'g/4', 'a/4', 'g/4'], ring: 5 },
  { rhythm: 'q~ 8 8 qd 8~ | w', pitches: ['e/4', 'f/4', 'g/4', 'a/4'], ring: 5 },
];

/** "Choose the count": dotted values and ties, with rests, one or two measures; every line has an offbeat or a rest to read. */
export const DOT_COUNT_LINES: readonly LineItem[] = [
  { rhythm: 'qd 8 h', pitches: ['e/4', 'f/4', 'g/4'] },
  { rhythm: 'qd 8 qd 8', pitches: ['c/4', 'd/4', 'e/4', 'c/4'] },
  { rhythm: 'q qd 8 q', pitches: ['g/4', 'a/4', 'b/4', 'c/5'] },
  { rhythm: 'h~ 8 8 q', pitches: ['e/4', 'f/4', 'g/4'] },
  { rhythm: 'qd 8 q qr', pitches: ['a/4', 'g/4', 'e/4'] },
  { rhythm: 'hd 8 8', pitches: ['g/4', 'a/4', 'b/4'] },
  { rhythm: '8 8~ 8 8 h', pitches: ['c/4', 'e/4', 'd/4', 'c/4'] },
  { rhythm: 'qr qd 8 q', pitches: ['d/4', 'e/4', 'f/4'] },
  { rhythm: 'qd 8 hr', pitches: ['b/4', 'a/4'] },
  { rhythm: 'q~ 8 8 qd 8', pitches: ['g/4', 'e/4', 'f/4', 'g/4'] },
  { rhythm: 'h q~ 8 8', pitches: ['c/5', 'b/4', 'a/4'] },
  { rhythm: 'qd 8 8 8 q', pitches: ['e/4', 'g/4', 'a/4', 'g/4', 'e/4'] },
  { rhythm: 'hd qr', pitches: ['g/4'] },
  { rhythm: 'w | qd 8 h', pitches: ['c/4', 'e/4', 'd/4', 'c/4'] },
  { rhythm: 'qd 8 h~ | 8 8 qd 8 q', pitches: ['c/4', 'd/4', 'e/4', 'd/4', 'c/4', 'd/4', 'e/4'] },
];

/**
 * "Listen: which rhythm is it?": the same rhythm dotted, tied or plain. A
 * dotted value and a tie of the same length sound alike, so only one of them
 * is ever offered; the others pick again where the tie or dot holds (the
 * plain version), move the note, or change a wrong choice once more, so the
 * drawing most like the other three is not the answer. The right one is
 * dotted in some items, tied in some and plain in others, and where it is
 * tied, a wrong choice has a tie too.
 */
export const DOT_HEAR_ITEMS: readonly HearItem[] = [
  { rhythms: ['qd 8 h', 'q 8 8 h', 'q q h', 'h~ 8 8 q'], pitch: 'g/4' },
  { rhythms: ['q 8 8 h', 'qd 8 h', 'qd 8 q q', 'q q h'], pitch: 'b/4' },
  { rhythms: ['h~ 8 8 q', 'h 8 8 q', 'h 8 8~ q', 'hd 8 8'], pitch: 'a/4' },
  { rhythms: ['hd q', 'h q q', 'h h', 'w'], pitch: 'e/4' },
  { rhythms: ['8 8~ 8 8 h', '8 8 8 8 h', '8 8 8 8~ h', 'qd 8 h'], pitch: 'c/5' },
  { rhythms: ['q qd 8 q', 'q q 8 8 q', 'q q 8 8 8 8', 'q q 8 8~ q'], pitch: 'g/4' },
  { rhythms: ['h q~ 8 8', 'h q 8 8', 'q q q~ 8 8', 'hd 8 8'], pitch: 'b/4' },
  { rhythms: ['q 8 8 q 8 8', 'qd 8 qd 8', 'q q~ 8 8 q', 'qd 8 h'], pitch: 'a/4' },
  { rhythms: ['h h', 'w', 'hd q', 'h q q'], pitch: 'e/4' },
  { rhythms: ['h 8 8 q', 'h q q', 'q q q q', 'hd 8 8'], pitch: 'g/4' },
  { rhythms: ['qd 8 q q', 'q 8 8 q q', 'q 8 8 h', 'qd 8 h'], pitch: 'c/5' },
  { rhythms: ['q h q', 'q q q q', 'q q h', 'q q~ h'], pitch: 'b/4' },
  { rhythms: ['8 8~ 8 8 q q', '8 8 8 8 q q', '8 8 8 8~ q q', 'qd 8 q q'], pitch: 'a/4' },
];

// Onset misreadings: where a learner who misreads the values before the ring would put it, in ticks into its measure.
const tiedOn = (placed: PlacedEvent[], p: PlacedEvent) => p.flat > 0 && !isRest(placed[p.flat - 1].event) && !!(placed[p.flat - 1].event as NoteEvent).tie;
const undotted = (p: PlacedEvent) => (p.event.dot ? (p.lengthTicks * 2) / 3 : p.lengthTicks);
export const dotMisreadings: Record<string, (earlier: PlacedEvent[], placed: PlacedEvent[]) => number> = {
  'dots ignored': earlier => earlier.reduce((sum, p) => sum + undotted(p), 0),
  'tied notes skipped': (earlier, placed) => earlier.reduce((sum, p) => sum + (tiedOn(placed, p) ? 0 : p.lengthTicks), 0),
  'a dot as a whole beat': earlier => earlier.reduce((sum, p) => sum + (p.event.dot ? undotted(p) + Q : p.lengthTicks), 0),
  'every value as one beat': earlier => earlier.length * Q,
};

/** Misreadings of a measure with dots, for count choices. */
export const DOT_MISREADINGS: Misreading[] = [
  // A dot read as nothing: each dotted value as the plain one.
  values => values.flatMap((v, i) => (v.dot ? [values.map((w, k) => (k === i ? { ...w, ticks: (w.ticks * 2) / 3, dot: false } : w))] : [])),
  // A dot read as a whole beat: a dotted quarter as two beats.
  values => values.flatMap((v, i) => (v.dot && v.duration === 'q' ? [values.map((w, k) => (k === i ? { ...w, ticks: 2 * Q } : w))] : [])),
  // A dotted quarter and its eighth read the other way round: the eighth first.
  values => values.flatMap((v, i) => (v.dot && v.duration === 'q' && values[i + 1]?.duration === '8'
    ? [[...values.slice(0, i), values[i + 1], v, ...values.slice(i + 2)]] : [])),
  // And the misreadings of eighths: each as a whole beat, a rest read as a note, a note as a rest, a pair on the wrong beat.
  ...EIGHTH_MISREADINGS,
];

let countBank: string[][][][] | undefined;
const dotCountBank = () => (countBank ??= countChoiceBank(DOT_COUNT_LINES.map(item => readingLine(item.rhythm, item.pitches)), DOT_MISREADINGS));

/** Noteheads in a line, and the ties between them: every tie takes one pick away. */
export function noteheadsAndTies(line: RhythmLine) {
  const notes = line.measures.flat().filter(e => !isRest(e)) as NoteEvent[];
  return { noteheads: notes.length, ties: notes.filter(e => e.tie).length };
}

export function dotTieQuestions(c: Copy): Question[][] {
  const { text, language: lang } = c;

  const pickLines = PICK_LINES.map(item => readingLine(item.rhythm, item.pitches));
  const pickAnswers = pickLines.map(attackCount);
  const pickWindows = assignNumberWindows(pickAnswers, pickLines.map(line => {
    const { noteheads } = noteheadsAndTies(line);
    return [noteheads, noteheads - 1, line.measures.flat().length];
  }));
  const picks = PICK_LINES.map((item, i): Question => {
    const line = pickLines[i];
    const { noteheads, ties } = noteheadsAndTies(line);
    const answer = pickAnswers[i];
    const choices: Choice[] = [0, 1, 2, 3].map(k => String(pickWindows[i] + k)).map(value => ({ value, label: value }));
    const sum = ties === 0
      ? text(`Não há ligaduras: cada uma das ${noteheads} notas é palhetada.`, `There are no ties: each of the ${noteheads} notes is picked.`)
      : text(
        `${noteheads} notas escritas − ${ties} ${ties === 1 ? 'ligadura' : 'ligaduras'} = ${answer} palhetadas.`,
        `${noteheads} written notes − ${ties} ${ties === 1 ? 'tie' : 'ties'} = ${answer} picks.`,
      );
    // On a phone the measures wrap, and a tie over the bar line is drawn as a curve leaving one line and another
    // reaching the next: still one tie.
    const overBarline = line.measures.slice(0, -1).some(measure => {
      const last = measure[measure.length - 1];
      return !isRest(last) && !!last.tie;
    });
    const split = overBarline ? text(
      ' Se a linha quebra na barra de compasso, a ligadura sai do fim de uma linha e continua na seguinte: conta uma vez só.',
      ' Where the line breaks at the bar line, a tie leaves the end of one line and continues on the next: it counts once.',
    ) : '';
    return {
      id: `picks-${rhythmId(item.rhythm)}`,
      prompt: text('Quantas vezes você palheta para tocar esta linha?', 'How many times do you pick to play this line?'),
      answer: { kind: 'choice', visual: questionDrawing(line, lang), choices, correct: String(answer) },
      ...explainWithCounts(line, lang, `${walkLine(line, lang)} ${sum}${split}`),
      feedbackVisual: countedDrawing(line, lang),
      sound: countingSound(line),
      timeScale: 1.5,
    };
  });

  const startLines = START_LINES.map(item => readingLine(item.rhythm, item.pitches));
  const targets = START_LINES.map((item, i) => placeEvents(startLines[i])[item.ring - 1]);
  const windows = assignWindows(targets.map(t => t.onsetTicks), START_LINES.map((_, i) => {
    const placed = placeEvents(startLines[i]);
    const earlier = placed.filter(p => p.measure === targets[i].measure && p.index < targets[i].index);
    return Object.values(dotMisreadings).map(f => f(earlier, placed));
  }));
  const starts = START_LINES.map((item, i): Question => {
    const line = startLines[i];
    const target = targets[i];
    const ring = item.ring - 1;
    if (isRest(target.event) || tiedOn(placeEvents(line), target)) throw new Error(`${item.rhythm}: value ${item.ring} is not a picked note`);
    const where = line.measures.length > 1
      ? text(`${atCount(target.onsetTicks, lang)} do compasso ${target.measure + 1}`, `${atCount(target.onsetTicks, lang)} of measure ${target.measure + 1}`)
      : atCount(target.onsetTicks, lang);
    return {
      id: `on-${rhythmId(item.rhythm)}-${item.ring}`,
      prompt: text('Em que contagem do seu compasso começa a nota circulada?', 'On which count of its measure does the ringed note start?'),
      answer: {
        kind: 'choice', visual: questionDrawing(line, lang, { highlight: ring }),
        choices: positionChoices(windows[i], lang), correct: positionValue(target.onsetTicks),
      },
      ...explainWithCounts(line, lang, walkLine(line, lang), text(`A nota circulada começa ${where}.`, `The ringed note starts ${where}.`)),
      feedbackVisual: countedDrawing(line, lang, ring),
      sound: countingSound(line),
      timeScale: 1.5,
    };
  });

  const bank = dotCountBank();
  const counted = DOT_COUNT_LINES.map((item, i): Question => {
    const line = readingLine(item.rhythm, item.pitches);
    const { choices, correct } = countLineChoices(bank[i], lang);
    return {
      id: `count-${rhythmId(item.rhythm)}`,
      prompt: text(
        'Qual contagem corresponde à partitura? Cada tempo é escrito, entre parênteses se estiver em silêncio, e o “e” só onde algo começa.',
        'Which count matches the music? Every beat is written, in parentheses when silent, and the “&” only where something starts.',
      ),
      answer: { kind: 'choice', visual: questionDrawing(line, lang), choices: shuffle(choices), correct },
      ...explainWithCounts(line, lang, walkLine(line, lang)),
      feedbackVisual: countedDrawing(line, lang),
      sound: countingSound(line),
      timeScale: line.measures.length > 1 ? 2.5 : 2,
    };
  });

  const heard = DOT_HEAR_ITEMS.map(item => hearQuestion(c, item, {
    prompt: text('Ouça o ritmo e escolha como ele é escrito.', 'Listen to the rhythm and pick how it is written.'),
    lead: text('Você ouviu:', 'You heard:'),
    // Where the right rhythm is dotted or tied, its twin written the other way sounds the same and is never offered.
    after: /[d~]/.test(item.rhythms[0]) ? text(
      'Uma nota pontuada e a mesma duração escrita com ligadura soam iguais; aqui só uma das duas escritas é oferecida.',
      'A dotted note and the same length written with a tie sound alike; only one of the two is offered here.',
    ) : undefined,
  }));

  return [picks, starts, counted, heard];
}
