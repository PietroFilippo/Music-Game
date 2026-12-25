import { chordAt, eventsOf, measure as m, onsetsOf, type Chart, type ChartContent } from '../../music/chart';
import { describeChart } from '../../music/describe-chart';
import { inSignature, KEY_SIGNATURES, signatureSign, splitKey, type KeyId } from '../../music/keys';
import { shuffle } from '../../music/theory';
import { buildLine, countSyllable, eventTicks, isRest, METERS, writtenKey, type Meter } from '../../music/timing';
import { chordText } from '../../practice/text';
import type { Choice, Copy, QuestionVisual, QuizQuestion } from '../fretboard/model';
import { diatonicShift, firstPositionOf, notated, octaveShift, parseVexKey, readingCopy } from '../module-five/common';
import { atCount, countAt, positionValue, spokenCountAt } from '../module-five/counting';
import { balancedWrongs, NUMBER_RULES } from './choices';
import { crossings, nextQuestion } from './repeats';

// Topic 9, Reading a Whole Chart (docs/ROADMAP.md, Module 6): eight short
// charts, written for the app, with a melody in first position, chord symbols
// and a road map. Each question asks one thing a player has to read on the
// way; the answers come from the chart, key and timing models.

const line = (meter: Meter) => (rhythm: string, pitches: string): ChartContent => ({ notes: buildLine(meter, rhythm, pitches.split(' ')).measures[0] });
const four = line('4/4');
const three = line('3/4');
const free = 'slashes' as const;

export interface WholeChart {
  chart: Chart;
  /** Beats a minute. */
  tempo: number;
  /** The notes rung to be found on the neck, to name their chord and to count, by measure and place, from 0. */
  where: readonly [number, number][];
  chord: readonly [number, number][];
  count: readonly [number, number][];
}

export const WHOLE_CHARTS = {
  // G major, two endings and a second part.
  walk: {
    tempo: 92, where: [[2, 1], [5, 2], [1, 0]], chord: [[0, 3], [3, 0], [6, 2]], count: [[0, 3], [5, 3], [6, 3]],
    chart: {
      meter: '4/4', key: 'G', measures: [
        m('G', four('q 8 8 q q', 'g/4 a/4 b/4 d/5 b/4'), { start: true }), m('C', four('qd 8 h', 'c/5 b/4 a/4')), m('D', four('8 8 8 8 h', 'a/4 f#/4 g/4 a/4 d/5')),
        m('G', four('h hr', 'b/4'), { ending: [1], end: 2 }), m('G', four('w', 'g/4'), { ending: [2] }),
        m('Em', four('q q 8 8 q', 'g/4 b/4 e/5 d/5 b/4')), m('C D', four('q q qd 8', 'c/5 a/4 f#/4 a/4')), m('G', four('hd qr', 'g/4'))],
    },
  },
  // A minor riff in sixteenths on the low strings, D.C. al Fine.
  riff: {
    tempo: 80, where: [[0, 6], [2, 1], [7, 1]], chord: [[1, 0], [2, 3], [5, 1]], count: [[0, 2], [0, 4], [4, 3]],
    chart: {
      meter: '4/4', key: 'C', measures: [
        m('Am', four('8 16 16 8 8 q q', 'a/3 a/3 c/4 d/4 c/4 a/3 g/3')), m('', four('8 16 16 8 8 h', 'a/3 a/3 c/4 d/4 c/4 a/3')), m('F', four('q 8 8 h', 'f/4 e/4 d/4 c/4')),
        m('Am', four('h hr', 'a/3'), { fine: true }), m('Dm', four('qd 8 q q', 'd/4 f/4 a/4 f/4')), m('Am', four('qd 8 h', 'e/4 c/4 a/3')),
        m('Dm', four('8 8 8 8 q q', 'd/4 e/4 f/4 g/4 a/4 f/4')), m('E7', four('h h', 'e/4 g#/4'), { jump: { to: 'start', until: 'fine' } })],
    },
  },
  // F major, swung, D.S. al Coda.
  swing: {
    tempo: 104, where: [[2, 0], [1, 2], [3, 4]], chord: [[2, 2], [5, 4], [7, 2]], count: [[1, 3], [5, 5], [5, 4]],
    chart: {
      meter: '4/4', key: 'F', swing: true, measures: [
        m('F', four('q qr q qr', 'f/4 a/4')), m('F', four('8 8 8 8 h', 'a/4 c/5 d/5 c/5 a/4'), { segno: true }), m('Bb', four('q 8 8~ h', 'bb/4 d/5 c/5')),
        m('C7', four('8 8 8 8 q qr', 'bb/4 a/4 g/4 e/4 c/4'), { toCoda: true }), m('Dm', four('q 8 8 h', 'd/4 f/4 a/4 d/5')), m('Gm C7', four('8 8 q 8 8 q', 'bb/4 a/4 g/4 a/4 g/4 e/4')),
        m('F', four('hd qr', 'f/4'), { jump: { to: 'segno', until: 'coda' } }), m('Bb C7', four('q q q q', 'd/5 c/5 bb/4 g/4'), { coda: true }), m('F', four('w', 'f/4'))],
    },
  },
  // A waltz in D major.
  waltz: {
    tempo: 104, where: [[0, 0], [2, 2], [5, 0]], chord: [[2, 1], [6, 2], [6, 1]], count: [[0, 1], [5, 2], [5, 3]],
    chart: {
      meter: '3/4', key: 'D', measures: [
        m('D', three('h q', 'f#/4 a/4'), { start: true }, '3/4'), m('G', three('h q', 'b/4 a/4'), {}, '3/4'), m('A7', three('q q q', 'g/4 e/4 c#/4'), {}, '3/4'),
        m('D', three('hd', 'd/4'), { ending: [1], end: 2 }, '3/4'), m('D', three('hd', 'd/4'), { ending: [2] }, '3/4'), m('Bm', three('q 8 8 q', 'b/3 d/4 f#/4 b/4'), {}, '3/4'),
        m('G@1 A7@3', three('q q q', 'b/4 g/4 e/4'), {}, '3/4'), m('D', three('hd', 'd/4'), {}, '3/4')],
    },
  },
  // E minor in triplets, with a D sharp the signature does not have.
  triplets: {
    tempo: 76, where: [[0, 1], [6, 1], [6, 3]], chord: [[0, 6], [3, 0], [5, 1]], count: [[0, 2], [0, 5], [2, 3]],
    chart: {
      meter: '4/4', key: 'G', measures: [
        m('Em', four('8t 8t 8t q 8t 8t 8t q', 'e/4 g/4 b/4 e/5 d/5 b/4 g/4 e/4'), { start: true }), m('Am', four('q q h', 'c/5 b/4 a/4')),
        m('D', four('8t 8t 8t q h', 'a/4 f#/4 d/4 f#/4 a/4')), m('Em', four('h hr', 'e/4'), { end: 2 }), m('C', four('qd 8 h', 'e/4 g/4 c/5')), m('G', four('qd 8 h', 'd/4 g/4 b/4')),
        m('B7', four('q q q q', 'b/3 d#/4 f#/4 a/4')), m('Em', four('w', 'e/4'))],
    },
  },
  // A major with dotted eighths, D.C. al Coda.
  rock: {
    tempo: 80, where: [[0, 2], [2, 1], [0, 4]], chord: [[1, 3], [2, 3], [6, 3]], count: [[0, 1], [0, 4], [1, 2]],
    chart: {
      meter: '4/4', key: 'A', measures: [
        m('A', four('8d 16 q 8d 16 q', 'a/3 b/3 c#/4 e/4 f#/4 e/4')), m('D', four('8d 16 q h', 'f#/4 e/4 d/4 f#/4')), m('E', four('q 8 8 h', 'e/4 g#/4 b/4 e/4'), { toCoda: true }),
        m('A', four('h hr', 'a/3')), m('F#m', four('qd 8 h', 'a/4 g#/4 f#/4')), m('E', four('qd 8 h', 'g#/4 f#/4 e/4'), { jump: { to: 'start', until: 'coda' } }),
        m('D E', four('q q q q', 'f#/4 d/4 e/4 g#/4'), { coda: true }), m('A', four('w', 'a/4'))],
    },
  },
  // C major: four measures of chords, then the melody, twice.
  song: {
    tempo: 92, where: [[5, 0], [6, 0], [8, 0]], chord: [[5, 1], [7, 2], [7, 1]], count: [[4, 3], [6, 3], [7, 2]],
    chart: {
      meter: '4/4', key: 'C', measures: [
        m('C', free), m('G/B', free), m('Am', free), m('F', free),
        m('C', four('q q 8 8 q', 'e/4 g/4 a/4 g/4 e/4'), { start: true }), m('G/B', four('h h', 'd/4 g/4')), m('Am', four('8 8 8 8 h', 'c/5 b/4 a/4 g/4 a/4')),
        m('F G', four('q q q qr', 'a/4 f/4 d/4'), { end: 2 }), m('C', four('w', 'c/4'))],
    },
  },
  // B flat major, the first part played three times.
  flats: {
    tempo: 88, where: [[0, 0], [2, 1], [5, 0]], chord: [[2, 4], [5, 2], [3, 0]], count: [[0, 4], [2, 4], [4, 4]],
    chart: {
      meter: '4/4', key: 'Bb', measures: [
        m('Bb', four('q q q 8 8', 'bb/3 d/4 f/4 g/4 f/4'), { start: true }), m('Gm', four('qd 8 h', 'g/4 f/4 d/4')), m('Cm', four('q 8 8 q q', 'c/4 eb/4 f/4 g/4 eb/4')),
        m('F7', four('h hr', 'f/4'), { end: 3 }), m('Gm', four('8 8 q 8 8 q', 'g/4 a/4 bb/4 a/4 g/4 f/4')), m('F/A', four('qd 8 h', 'a/4 g/4 f/4')), m('Bb', four('q q h', 'f/4 d/4 bb/3')),
        m('Bb', four('w', 'bb/3'))],
    },
  },
} satisfies Record<string, WholeChart>;
export type WholeChartId = keyof typeof WHOLE_CHARTS;

const chartVisual = (whole: WholeChart, c: Copy, ring: readonly [number, number], played = false): QuestionVisual => {
  const ringed = { measure: ring[0], event: ring[1] };
  return {
    kind: 'chart', chart: whole.chart, label: describeChart(whole.chart, c.language, { ringed, detail: [ring[0]] }), ringed,
    ...(played && { tempo: whole.tempo }),
  };
};

/** The real pitch of a note of a chart. */
const pitchAt = (chart: Chart, [measure, event]: readonly [number, number]): string => {
  const note = eventsOf(chart, measure)[event];
  if (!note || isRest(note)) throw new Error(`No note ${event + 1} in measure ${measure + 1}`);
  return writtenKey(note);
};

/**
 * Notes a reader may take the ringed one for: without its sharp or flat, or
 * with the one that the signature puts elsewhere; a line or space too high or
 * low, as the key has it; and an octave away.
 */
export function misreadPitches(real: string, key: KeyId): string[] {
  const { place, sign } = splitKey(real);
  const plain = place;
  const signed = place.replace('/', `${KEY_SIGNATURES[key].sign || '#'}/`);
  const near = [2, -2, 1, -1].map(steps => inSignature(key, diatonicShift(plain, steps)));
  return [...new Set([sign ? plain : signed, ...near, octaveShift(real, 1), octaveShift(real, -1)])].filter(k => k !== real);
}

/**
 * Where a ringed note starts, in ticks into its measure, and where misreading
 * what comes before it would put it: every value read as one beat, dots passed
 * over; then its own beat, halfway through it, and the counts around it.
 */
export function countCandidates(chart: Chart, [measure, event]: readonly [number, number]): { right: number; wrongs: number[] } {
  const events = eventsOf(chart, measure);
  const right = onsetsOf(events)[event];
  const { measure: length, beat } = METERS[chart.meter];
  const before = events.slice(0, event);
  const own = right - (right % beat);
  // Inside a triplet, its other places come first.
  const thirds = events[event].triplet ? [own, own + beat / 3, own + (2 * beat) / 3] : [];
  const candidates = [...thirds, before.length * beat, before.reduce((sum, e) => sum + eventTicks({ ...e, dot: false }), 0),
    own, own + beat / 2, right + beat / 2, right - beat / 2, right + beat, right - beat, own - beat / 2, own + 1.5 * beat, own - beat, own + 2 * beat];
  return { right, wrongs: [...new Set(candidates)].filter(t => t >= 0 && t < length && t !== right && countSyllable(t, '4/4', 'en') !== null) };
}

export function wholeChartQuestions(c: Copy): QuizQuestion[][] {
  const { text, language } = c;
  const r = readingCopy(c);
  const charts = Object.entries(WHOLE_CHARTS) as [WholeChartId, WholeChart][];
  const at = ([measure, event]: readonly [number, number]) => `${measure + 1}.${event + 1}`;

  const where = charts.flatMap(([id, whole]) => whole.where.map((ring): QuizQuestion => {
    const key = whole.chart.key!;
    const real = pitchAt(whole.chart, ring);
    const [right] = firstPositionOf(real);
    const wrong: string[] = [];
    const used = new Set([`${right.string}/${right.fret}`]);
    for (const other of misreadPitches(real, key)) {
      const [place] = firstPositionOf(other);
      if (!place || used.has(`${place.string}/${place.fret}`) || wrong.length === 3) continue;
      used.add(`${place.string}/${place.fret}`);
      wrong.push(other);
    }
    const { letter, sign } = splitKey(real);
    const bySignature = !!sign && signatureSign(key, letter) === sign;
    const reason = bySignature
      ? text(`A armadura muda todo ${c.name(letter)} para ${c.spelled(parseVexKey(real))}, em qualquer altura.`, `The key signature turns every ${c.name(letter)} into ${c.spelled(parseVexKey(real))}, in every octave.`)
      : sign ? text('O sinal está escrito antes da nota, porque não faz parte da armadura.', 'The sign is written before the note, because it is not in the key signature.')
        : signsIn(key) ? text('A armadura não muda esta nota.', 'The key signature leaves this note alone.') : text('Não há armadura: a nota é natural.', 'There is no key signature: the note is natural.');
    const choices = [real, ...wrong].map((k): Choice => {
      const [place] = firstPositionOf(k);
      const why = k === real ? undefined : text(`Ali fica ${r.named(k)}.`, `That is ${r.named(k)}.`);
      return { value: `${place.string}.${place.fret}`, label: c.where(place)[0].toUpperCase() + c.where(place).slice(1), ...(why && { why }) };
    });
    return {
      id: `where-${id}.${at(ring)}`,
      prompt: text('Onde você toca a nota circulada, na primeira posição?', 'Where do you play the ringed note, in first position?'),
      answer: { kind: 'choice', visual: chartVisual(whole, c, ring), choices: shuffle(choices), correct: choices[0].value },
      explanation: `${text(`É ${r.named(real)}`, `It is ${r.named(real)}`)}, ${text(c.where(right).replace(/^/, 'na '), c.where(right))}. ${reason}`,
      feedbackVisual: chartVisual(whole, c, ring, true),
      reveal: { ...r.placesBoard(real), markers: [r.marker(right, real)] },
      notation: { ...notated(right, real), signature: key },
      timeScale: 2.5,
    };
  }));

  const chord = charts.flatMap(([id, whole]) => whole.chord.map((ring): QuizQuestion => {
    const { chart } = whole;
    const onset = onsetsOf(eventsOf(chart, ring[0]))[ring[1]];
    const right = chordAt(chart, ring[0], onset)!;
    // The chords around the note, nearest first: those a reader who looks at the wrong symbol would give.
    const around = chart.measures.flatMap((x, i) => x.chords.map(s => ({ symbol: s.symbol, far: Math.abs((i - ring[0]) * METERS[chart.meter].measure + (s.beat - 1) * METERS[chart.meter].beat - onset) })))
      .sort((a, b) => a.far - b.far).map(s => s.symbol);
    const choices = [...new Set([right, ...around])].slice(0, 4);
    const name = chordText(right, language);
    return {
      id: `chord-${id}.${at(ring)}`,
      prompt: text('Que acorde acompanha a nota circulada?', 'Which chord goes with the ringed note?'),
      answer: { kind: 'choice', visual: chartVisual(whole, c, ring), choices: shuffle(choices.map(symbol => ({ value: symbol, label: chordText(symbol, language) }))), correct: right },
      explanation: text(`A última cifra escrita até ali é ${name}, e ela vale até a próxima.`, `The last symbol written up to there is ${name}, and it lasts until the next one.`),
      feedbackVisual: chartVisual(whole, c, ring, true),
      timeScale: 2,
    };
  }));

  const counted = charts.flatMap(([id, whole]) => whole.count.map(ring => ({ id, whole, ring, ...countCandidates(whole.chart, ring) })));
  const wrongCounts = balancedWrongs(counted, Object.values(NUMBER_RULES));
  const count = counted.map(({ id, whole, ring, right }, i): QuizQuestion => {
    const choices = [right, ...wrongCounts[i]].sort((a, b) => a - b).map((t): Choice => {
      const [label, spoken] = [countAt(t, language), spokenCountAt(t, language)];
      return { value: positionValue(t), label, ...(spoken !== label && { spoken }) };
    });
    const offbeat = right % METERS[whole.chart.meter].beat !== 0;
    return {
      id: `count-${id}.${at(ring)}`,
      prompt: text('Em que contagem do compasso começa a nota circulada?', 'On which count of its measure does the ringed note start?'),
      answer: { kind: 'choice', visual: chartVisual(whole, c, ring), choices, correct: positionValue(right) },
      explanation: `${text('A nota circulada começa', 'The ringed note starts')} ${atCount(right, language)}.${whole.chart.swing && offbeat
        ? ` ${text('Com o swing, ela soa mais tarde, no último terço do tempo.', 'With the swing, it sounds later, on the last third of the beat.')}` : ''}`,
      feedbackVisual: chartVisual(whole, c, ring, true),
      timeScale: 2.5,
    };
  });

  const next = charts.flatMap(([id, whole]) => crossings(whole.chart).map(({ at: moment, time }) => {
    const q = nextQuestion(c, id, whole.chart, { at: moment, time }, whole.tempo);
    // One subject a question: the chart and the moment, so a deck may ask two things about one chart.
    return { ...q, id: q.id.replace(/-(\d+\.\d+)$/, '.n$1') };
  }));
  return [where, chord, count, next];
}

/** How many sharps or flats a key's signature has. */
const signsIn = (key: KeyId) => KEY_SIGNATURES[key].letters.length;
