import { valueName } from '../../music/rhythm';
import {
  buildLine, eventTicks, isRest, lineSound, METERS, parseRhythm, placeEvents, rhythmId, TICKS_PER_QUARTER, tripletsOf, type Meter, type PlacedEvent, type RhythmEvent, type RhythmLine,
} from '../../music/timing';
import type { Language } from '../../types';
import type { Copy, QuestionSound, QuizQuestion } from '../fretboard/model';
import { capital, firstPositionOf } from '../module-five/common';
import {
  atCount, attacksIn, countedDrawing, explainWithCounts, hearLines, onePitchLine, positionChoices, positionValue, questionDrawing,
  type HearItem,
} from '../module-five/counting';

// Shared by Module 6's rhythm topics (sixteenths, dotted eighths, triplets,
// swing): lines of first-position notes, how they sound, and their three
// kinds of question: on which count a ringed note starts, which notation is
// heard, and a rhythm answered by tapping it. Every answer comes from the
// timing model.

const Q = TICKS_PER_QUARTER;

/** A line of first-position notes: a rhythm (see parseRhythm) and the pitch of each attack. */
export interface RhythmItem {
  rhythm: string;
  /** The written pitches in short: "g4 a4 bb4". */
  pitches: string | readonly string[];
  /** 4/4 unless given; 2/4 for a line of short notes. */
  meter?: Meter;
  swing?: boolean;
}

/** Written pitches from their short names: "g4 a4 bb4" is 'g/4', 'a/4', 'bb/4'. */
export const pitchKeys = (names: string): string[] => names.split(' ').map(name => name.replace(/(\d)$/, '/$1'));

export const rhythmLine = ({ rhythm, pitches, meter = '4/4', swing }: RhythmItem): RhythmLine =>
  buildLine(meter, rhythm, typeof pitches === 'string' ? pitchKeys(pitches) : pitches, key => ({ position: firstPositionOf(key)[0] }), { swing });

/** Beats a minute these rhythms are heard and tapped at: slower than an eighth-note line, so four notes fit a beat. */
export const FINE_TEMPO = 60;
export const fineSound = (line: RhythmLine, tempo = FINE_TEMPO): QuestionSound => ({ rhythm: lineSound(line, { tempo, clicks: true }) });

const NUMBERS = {
  pt: ['', '', 'duas', 'três', 'quatro', 'cinco', 'seis', 'sete', 'oito'],
  en: ['', '', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight'],
};

/** Values next to each other in words, equal ones together: "eighth note and two sixteenth notes". */
function valuesInWords(events: readonly PlacedEvent[], language: Language): string {
  const pt = language === 'pt';
  const parts: string[] = [];
  for (let i = 0; i < events.length;) {
    const { event } = events[i];
    const tie = !isRest(event) && event.tie;
    // A tied value stands alone: the words after it say where it goes.
    let size = 1;
    while (!tie && events[i + size] && valueName(events[i + size].event, language) === valueName(event, language)
      && !(!isRest(events[i + size].event) && 'tie' in events[i + size].event)) size++;
    const name = valueName({ ...event, triplet: false }, language, size);
    parts.push(`${size > 1 ? `${NUMBERS[language][size]} ` : ''}${name}${tie ? (pt ? ' ligada à próxima' : ' tied to the next') : ''}`);
    i += size;
  }
  return parts.length === 1 ? parts[0] : `${parts.slice(0, -1).join(', ')} ${pt ? 'e' : 'and'} ${parts[parts.length - 1]}`;
}

/**
 * A rhythm's text with some figures changed: `change` gets each beat's values ("8 16 16"), or those of the beats
 * that a value held over joins, and gives what to write in their place.
 */
export function changeBeats(rhythm: string, change: (figure: string) => string): string {
  return rhythm.split('|').map(measure => {
    const written = measure.trim().split(/\s+/);
    const figures: string[][] = [];
    let onset = 0;
    parseRhythm(measure)[0].forEach(({ duration, dot, triplet }, i) => {
      if (onset % Q === 0) figures.push([]);
      figures[figures.length - 1].push(written[i]);
      onset += eventTicks({ duration, dot, triplet, rest: true });
    });
    return figures.map(figure => change(figure.join(' '))).join(' ');
  }).join(' | ');
}

/** What is written from one beat to the next, or to the beat where a value held over ends. */
interface BeatSpan { from: number; to: number; values: string }

/** A line by its beats, measure by measure. */
function beatSpans(line: RhythmLine, language: Language): BeatSpan[][] {
  const pt = language === 'pt';
  const { beat } = METERS[line.meter];
  const { triplets } = tripletsOf(line);
  return line.measures.map((_, m) => {
    const spans: PlacedEvent[][] = [];
    for (const p of placeEvents(line).filter(p => p.measure === m)) {
      if (p.onsetTicks % beat === 0) spans.push([p]);
      else spans[spans.length - 1].push(p);
    }
    return spans.map(span => {
      const last = span[span.length - 1];
      const triplet = triplets.find(({ flats }) => flats[0] === span[0].flat);
      const plain = triplet?.flats.length === 3 && span.every(p => !isRest(p.event) && !p.event.tie);
      const { duration } = span[0].event;
      return {
        from: span[0].onsetTicks / beat + 1,
        to: Math.ceil((last.onsetTicks + last.lengthTicks) / beat),
        values: !triplet ? valuesInWords(span, language)
          : plain ? (pt ? `tercina de ${valueName({ duration }, language, 2)}` : `${valueName({ duration }, language).replace(' note', '-note')} triplet`)
            : `${pt ? 'tercina com' : 'triplet of'} ${valuesInWords(span, language)}`,
      };
    });
  });
}

/**
 * A line of short notes beat by beat, for explanations: "Beat 1: four
 * sixteenth notes; beat 2: quarter note; beats 3–4: half note." Values that
 * hold over a beat are told with the beats they join, so that every part
 * starts on a beat, as a reader takes them in.
 */
export function walkBeats(line: RhythmLine, language: Language): string {
  const pt = language === 'pt';
  const beats = ({ from, to }: BeatSpan) =>
    (pt ? (to > from ? `tempos ${from} a ${to}` : `tempo ${from}`) : (to > from ? `beats ${from}–${to}` : `beat ${from}`));
  const measures = beatSpans(line, language).map(spans => spans.map(span => `${beats(span)}: ${span.values}`).join('; '));
  if (measures.length === 1) return `${capital(measures[0])}.`;
  return measures.map((text, m) => `${pt ? 'Compasso' : 'Measure'} ${m + 1}, ${text}.`).join(' ');
}

/** Where a drawn choice departs from what was heard, beat by beat, for who picks it. Both are one measure. */
export function whatDiffers(picked: RhythmLine, heard: RhythmLine, language: Language): string {
  const pt = language === 'pt';
  const [mine, right] = [picked, heard].map(line => beatSpans(line, language)[0].map(({ from, to, values }) => `${values} ${pt
    ? (to > from ? `nos tempos ${from} a ${to}` : `no tempo ${from}`) : (to > from ? `on beats ${from}–${to}` : `on beat ${from}`)}`));
  const apart = (a: string[], b: string[]) => a.filter(item => !b.includes(item)).join('; ');
  return pt ? `A sua escolha: ${apart(mine, right)}. O que soou: ${apart(right, mine)}.`
    : `Your pick: ${apart(mine, right)}. What sounded: ${apart(right, mine)}.`;
}

// On which count a ringed note starts ------------------------------------------------

/** The ringed note, by its place in the line from 1. */
export interface RingedItem extends RhythmItem { ring: number }

/** A ringed note where it stands in its measure: what a misreading goes by. */
export interface Ringed {
  target: PlacedEvent;
  /** The values before it in its measure. */
  earlier: PlacedEvent[];
  /** The values that start in its beat, itself included, and its place among them. */
  beat: PlacedEvent[];
  place: number;
  /** Where its beat starts, in ticks into the measure. */
  beatTicks: number;
  /** The triplet it is part of: its values, and what it fills in ticks. */
  triplet?: { values: PlacedEvent[]; ticks: number };
  tiedOn: (p: PlacedEvent) => boolean;
}

/** A misreading that puts the ringed note on another count: where, in ticks into the measure (null where it does not apply), and what to tell who picks it. */
export interface Misplacing {
  at: (ringed: Ringed) => number | null;
  why: Record<Language, string>;
}

/** Where the ringed note falls when each value before it is given another length, in ticks. */
export const readAs = (ringed: Ringed, length: (p: PlacedEvent) => number) => ringed.earlier.reduce((sum, p) => sum + length(p), 0);

/** One count too early, in any rhythm: the ringed note is put where the value before it starts. */
const VALUE_BEFORE: Misplacing = {
  at: ({ earlier }) => earlier[earlier.length - 1]?.onsetTicks ?? null,
  why: {
    pt: 'Aí começa o valor de antes. A nota circulada só entra quando ele termina.',
    en: 'That is where the value before it starts. The ringed note comes in when that one ends.',
  },
};

/** Every sixteenth of a measure, in ticks. */
export const sixteenthGrid = (meter: Meter): number[] => Array.from({ length: METERS[meter].measure / 12 }, (_, i) => i * 12);
/** The thirds of every beat and its half, in ticks: where triplets and even eighths start. */
export const tripletGrid = (meter: Meter): number[] =>
  Array.from({ length: METERS[meter].measure / Q }, (_, i) => [0, 16, 24, 32].map(tick => i * Q + tick)).flat();

function ringedNote(line: RhythmLine, ring: number): Ringed {
  const placed = placeEvents(line);
  const target = placed[ring];
  const tiedOn = (p: PlacedEvent) => {
    const before: RhythmEvent | undefined = placed[p.flat - 1]?.event;
    return !!before && !isRest(before) && !!before.tie;
  };
  if (isRest(target.event) || tiedOn(target)) throw new Error(`Value ${ring + 1} is not a picked note`);
  const own = placed.filter(p => p.measure === target.measure);
  const beatOf = (p: PlacedEvent) => Math.floor(p.onsetTicks / Q);
  const beat = own.filter(p => beatOf(p) === beatOf(target));
  const triplet = tripletsOf(line).triplets.find(({ flats }) => flats.includes(target.flat));
  return {
    target, earlier: own.filter(p => p.index < target.index), beat, place: beat.indexOf(target), beatTicks: beatOf(target) * Q, tiedOn,
    ...(triplet && { triplet: { values: triplet.flats.map(flat => placed[flat]), ticks: triplet.ticks } }),
  };
}

/**
 * Four neighboring counts for each question, as the tick they start at: those that hold its two likeliest misreadings
 * (the first before the second, where only one fits) and, among them, those that put the answer in the place it has
 * had least, among all the answers and among those on its own syllable. So neither a choice's place, nor where the
 * number of a beat stands among the four, says anything about the answer.
 */
function placeAnswers(questions: readonly { answer: number; grid: readonly number[]; likeliest: readonly number[] }[]): number[] {
  const used = new Map<string, number>();
  const times = (key: string) => used.get(key) ?? 0;
  return questions.map(({ answer, grid, likeliest }) => {
    const windows = grid.slice(0, -3).map((_, k) => grid.slice(k, k + 4)).filter(window => window.includes(answer));
    const holds = (window: readonly number[]) => likeliest.reduce((sum, at, k) => sum + (window.includes(at) ? likeliest.length - k : 0), 0);
    const keys = (window: readonly number[]) => [`any ${window.indexOf(answer)}`, `${answer % Q} ${window.indexOf(answer)}`];
    const worn = (window: readonly number[]) => keys(window).reduce((sum, key) => sum + times(key), 0);
    const best = windows.reduce((a, b) => ((holds(b) - holds(a) || worn(a) - worn(b)) > 0 ? b : a));
    for (const key of keys(best)) used.set(key, times(key) + 1);
    return best[0];
  });
}

/**
 * "On which count does the ringed note start?": four neighboring counts of the
 * `grid` that hold the likeliest misreadings, each with what it misread. The
 * first misreadings of `misplacings` are the commonest.
 */
export function onsetQuestions(c: Copy, items: readonly RingedItem[], misplacings: readonly Misplacing[],
  { grid, tempo = FINE_TEMPO }: { grid: (meter: Meter) => number[]; tempo?: number }): QuizQuestion[] {
  const { text, language } = c;
  const lines = items.map(rhythmLine);
  const ringed = items.map((item, i) => ringedNote(lines[i], item.ring - 1));
  // A count too early is offered where no misreading of the figures has a place among the choices.
  const all = [...misplacings, VALUE_BEFORE];
  const misread = ringed.map(r => all.map(m => m.at(r)));
  const grids = lines.map(line => grid(line.meter));
  const starts = placeAnswers(ringed.map((r, i) => {
    const answer = r.target.onsetTicks;
    const from = grids[i].indexOf(answer);
    // Within three places of the answer, so that the four choices can show it.
    const fits = (at: number | null): at is number => at !== null && at !== answer && Math.abs(grids[i].indexOf(at) - from) <= 3 && grids[i].includes(at);
    const real = [...new Set(misread[i].slice(0, -1))].filter(fits).slice(0, 2);
    return { answer, grid: grids[i], likeliest: real.length ? real : misread[i].slice(-1).filter(fits) };
  }));
  return items.map((item, i): QuizQuestion => {
    const line = lines[i];
    const { target } = ringed[i];
    const correct = positionValue(target.onsetTicks);
    const why = (value: string) => all.find((_, m) => {
      const at = misread[i][m];
      return at !== null && grids[i].includes(at) && positionValue(at) === value;
    })?.why[language];
    const choices = positionChoices(starts[i], language, grids[i]).map(choice => {
      const said = choice.value === correct ? undefined : why(choice.value);
      return said ? { ...choice, why: said } : choice;
    });
    const count = atCount(target.onsetTicks, language);
    const where = line.measures.length > 1 ? text(`${count} do compasso ${target.measure + 1}`, `${count} of measure ${target.measure + 1}`) : count;
    return {
      id: `on-${rhythmId(item.rhythm)}-${item.ring}`,
      prompt: text('Em que contagem do seu compasso começa a nota circulada?', 'On which count of its measure does the ringed note start?'),
      answer: { kind: 'choice', visual: questionDrawing(line, language, { highlight: target.flat }), choices, correct },
      ...explainWithCounts(line, language, walkBeats(line, language), text(`A nota circulada começa ${where}.`, `The ringed note starts ${where}.`)),
      feedbackVisual: countedDrawing(line, language, target.flat),
      sound: fineSound(line, tempo),
      timeScale: 1.5,
    };
  });
}

// Listening ------------------------------------------------------------------------

/** "Listen: which rhythm is it?" at the pace of short notes, told beat by beat; a wrong pick is told where it differs. */
export function hearFine(c: Copy, item: HearItem, { tempo = FINE_TEMPO, after }: { tempo?: number; after?: string } = {}): QuizQuestion {
  const { text, language } = c;
  const [heard, ...others] = item.rhythms.map(rhythm => ({ line: onePitchLine(rhythm, item.pitch), value: rhythmId(rhythm) }));
  return hearLines(c, `hear-${heard.value}`, [heard, ...others.map(o => ({ ...o, why: whatDiffers(o.line, heard.line, language) }))], {
    prompt: text('Ouça o ritmo e escolha como ele é escrito.', 'Listen to the rhythm and pick how it is written.'),
    lead: text('Você ouviu:', 'You heard:'),
    after,
  }, { tempo, told: line => uncapital(walkBeats(line, language)) });
}

/** A sentence's first letter in lower case, to go on after a colon. */
export const uncapital = (s: string) => s[0].toLowerCase() + s.slice(1);

// Tapping --------------------------------------------------------------------------

/** Another rhythm over the same measures, on one note: what a tapped line is easily taken for. */
export const rivalLine = ({ meter = '4/4' }: Pick<RhythmItem, 'meter'>, rhythm: string, { swing = false } = {}): RhythmLine =>
  buildLine(meter, rhythm, Array<string>(attacksIn(rhythm)).fill('b/4'), undefined, { swing });

/** "Tap the rhythm": the line on the staff, tapped along to clicks; the feedback writes its counts and plays it. */
export function tapQuestion(c: Copy, item: RhythmItem, { tempo = FINE_TEMPO, prompt, after = '', rival }: {
  tempo?: number; prompt?: string; after?: string; rival?: { line: RhythmLine; say: string };
} = {}): QuizQuestion {
  const { text, language } = c;
  const line = rhythmLine(item);
  return {
    id: `tap-${rhythmId(item.rhythm)}`,
    prompt: prompt ?? text('Toque este ritmo.', 'Tap this rhythm.'),
    answer: { kind: 'tap', visual: questionDrawing(line, language), line, tempo, ...(rival && { rival }) },
    ...explainWithCounts(line, language, walkBeats(line, language), after),
    feedbackVisual: countedDrawing(line, language),
    sound: fineSound(line, tempo),
    // Time to read the line; the try itself does not use it.
    timeScale: 2.5,
  };
}
