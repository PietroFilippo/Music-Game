import { beatsText, valueName } from '../../music/rhythm';
import { describeLine } from '../../music/staff-place';
import { shuffle } from '../../music/theory';
import {
  beamGroups, buildLine, countLine, countSyllable, eventTicks, isRest, lineSound, METERS, parseRhythm, placeEvents, proseCounts, rhythmId, spokenCounts, TICKS_PER_QUARTER,
  timingInSeconds, tripletsOf, toQuarters, type Duration, type NoteEvent, type PlacedEvent, type RhythmEvent, type RhythmLine,
} from '../../music/timing';
import type { Language } from '../../types';
import type { Choice, Copy, FretboardQuestion, QuestionSound, QuestionVisual } from '../fretboard/model';
import { firstPositionOf } from './common';

// Shared by Module 1's beat and melody topics, Module 5's eighths and
// dots-and-ties topics and Module 6's rhythm topics (docs/ROADMAP.md): 4/4 lines of first-position notes, the count
// positions of a measure, the rhythm in words, and count-line choices built
// from real misreadings. Every answer comes from the timing model.

const Q = TICKS_PER_QUARTER;
/** Half a beat in 4/4, the grid of these topics: an eighth. */
export const HALF = Q / 2;
const MEASURE = METERS['4/4'].measure;

/** A 4/4 line of first-position notes: a rhythm (see parseRhythm) and the pitch of each attack. */
export const readingLine = (rhythm: string, pitches: readonly string[]): RhythmLine =>
  buildLine('4/4', rhythm, pitches, key => ({ position: firstPositionOf(key)[0] }));

/** Rhythms are heard at 80 quarter notes a minute, after a measure of clicks, with a click on every beat. */
export const COUNTING_TEMPO = 80;
export const countingSound = (line: RhythmLine): QuestionSound => ({ rhythm: lineSound(line, { tempo: COUNTING_TEMPO, clicks: true }) });

// Count positions ------------------------------------------------------------

/** The syllable at an onset inside its beat of a quarter note; it throws where none is counted. */
function syllableAt(onsetTicks: number, language: Language): string {
  const syllable = countSyllable(onsetTicks, '4/4', language);
  if (syllable === null) throw new Error(`No count at ${onsetTicks} ticks`);
  return syllable;
}

/** A count position's choice value, the same in every language: "2" on beat 2, "2&" on its offbeat, "2e", "2a", "2trip", "2let". */
export const positionValue = (onsetTicks: number) => `${Math.floor(onsetTicks / Q) + 1}${onsetTicks % Q ? syllableAt(onsetTicks, 'en') : ''}`;

/** Where an onset falls, as the counts write it with its beat: "2", or "2 e" / "2 &". */
export function countAt(onsetTicks: number, language: Language): string {
  const syllable = syllableAt(onsetTicks, language);
  return onsetTicks % Q === 0 ? syllable : `${Math.floor(onsetTicks / Q) + 1} ${syllable}`;
}

/** The same said aloud: the Portuguese offbeat is "e do 2", as the explanations write it; in English "and of 2". */
export function spokenCountAt(onsetTicks: number, language: Language): string {
  const beat = Math.floor(onsetTicks / Q) + 1;
  if (onsetTicks % Q === 0) return String(beat);
  const syllable = syllableAt(onsetTicks, language);
  return language === 'pt' ? `${syllable} do ${beat}` : `${syllable === '&' ? 'and' : syllable} of ${beat}`;
}

/** In prose: "no 2", "no “e” do 2"; "on 2", "on the “&” of 2". */
export function atCount(onsetTicks: number, language: Language): string {
  const beat = Math.floor(onsetTicks / Q) + 1;
  if (onsetTicks % Q === 0) return language === 'pt' ? `no ${beat}` : `on ${beat}`;
  const syllable = syllableAt(onsetTicks, language);
  return language === 'pt' ? `no “${syllable}” do ${beat}` : `on the “${syllable}” of ${beat}`;
}

/** The places of a 4/4 measure split in eighths, in ticks: the grid of Module 5's onset questions. */
const EIGHTHS: readonly number[] = Array.from({ length: MEASURE / HALF }, (_, i) => i * HALF);

/**
 * Four neighboring count positions from `startTicks`, e.g. "2", "2 e", "3", "3 e": an eighth apart, or the next ones
 * of another `grid` of places in the measure (every sixteenth, or thirds beside halves).
 */
export function positionChoices(startTicks: number, language: Language, grid: readonly number[] = EIGHTHS): Choice[] {
  const from = grid.indexOf(startTicks);
  return grid.slice(from, from + 4).map(onset => {
    const label = countAt(onset, language);
    const spoken = spokenCountAt(onset, language);
    return spoken === label ? { value: positionValue(onset), label } : { value: positionValue(onset), label, spoken };
  });
}

/**
 * The windows of four positions for a bank of onset questions (`answers` in
 * ticks), as the tick each starts at. Each holds its answer and as many of
 * that question's `misreadings` as fit, the first ones (the commonest) first,
 * so a learner who misreads finds their answer among the buttons; among
 * windows that show the same, the answer goes in the slot used least so far.
 * The questions with fewest windows to choose from (an answer near the start
 * or end of the measure) are placed first.
 */
export function assignWindows(answers: number[], misreadings: number[][]): number[] {
  const used = [0, 0, 0, 0];
  const starts = answers.map(a => Array.from({ length: 5 }, (_, i) => i * HALF).filter(s => s <= a && a <= s + 3 * HALF));
  const order = answers.map((_, i) => i).sort((x, y) => starts[x].length - starts[y].length || x - y);
  const chosen: number[] = [];
  for (const i of order) {
    const a = answers[i];
    // The misreadings shown, the first ones (the commonest) weighing most; each counted once.
    const inside = (s: number) => {
      const seen = new Set<number>();
      return misreadings[i].reduce((score, m, k) => {
        if (m === a || m < s || m > s + 3 * HALF || seen.has(m)) return score;
        seen.add(m);
        return score + 2 ** (misreadings[i].length - k);
      }, 0);
    };
    const best = [...starts[i]].sort((x, y) => inside(y) - inside(x) || used[(a - x) / HALF] - used[(a - y) / HALF] || x - y)[0];
    used[(a - best) / HALF]++;
    chosen[i] = best;
  }
  return chosen;
}

/**
 * The same for questions answered by a number (how many times you pick):
 * windows of four numbers from `lowest` up, holding the first misreading
 * where it fits, the answer in the slot used least so far, and as many of the
 * other `misreadings` as fit.
 */
export function assignNumberWindows(answers: number[], misreadings: number[][], lowest = 1): number[] {
  const used = [0, 0, 0, 0];
  const starts = answers.map(a => [a - 3, a - 2, a - 1, a].filter(s => s >= lowest));
  const order = answers.map((_, i) => i).sort((x, y) => starts[x].length - starts[y].length || x - y);
  const chosen: number[] = [];
  for (const i of order) {
    const a = answers[i];
    const inside = (s: number) => new Set(misreadings[i].filter(m => m !== a && m >= s && m <= s + 3)).size;
    // The first misreading, the commonest, is always offered where it fits.
    const primary = misreadings[i][0];
    const holds = (s: number) => primary === a || primary < s || primary > s + 3 ? 0 : 1;
    const fits = starts[i].some(s => holds(s)) ? starts[i].filter(holds) : starts[i];
    const best = [...fits].sort((x, y) => used[a - x] - used[a - y] || inside(y) - inside(x) || x - y)[0];
    used[a - best]++;
    chosen[i] = best;
  }
  return chosen;
}

// The rhythm in words ----------------------------------------------------------

const capitalize = (s: string) => s[0].toUpperCase() + s.slice(1);
const tiedFrom = (placed: PlacedEvent[], i: number) => i > 0 && !isRest(placed[i - 1].event) && !!(placed[i - 1].event as NoteEvent).tie;

const ORDINALS = { pt: ['primeira', 'segunda', 'terceira', 'quarta'], en: ['first', 'second', 'third', 'fourth'] };
const NUMBERS = { pt: ['', '', 'duas', 'três', 'quatro'], en: ['', '', 'two', 'three', 'four'] };

/**
 * A rhythm in words, value by value, for a drawn choice's name: "Semínima,
 * duas colcheias unidas por barra de ligação, mínima"; "Quarter note, two
 * beamed eighth notes, half note". Every written value is named once, in order: eighths
 * under one beam together ("three beamed eighth notes" in a beat of 6/8), or a beam's
 * values one by one where they differ ("under one beam: dotted eighth note and sixteenth
 * note"), a triplet as one thing ("triplet: quarter note and eighth note"), a
 * tie on the value it starts from ("half note tied to the next note"; in a
 * beamed group "the second tied to the next note", or "the first tied to the
 * second"), and "bar line" between measures. `bars` says the bar lines at
 * other places instead (ticks from the line's start), for a barring drawn
 * over the same values; the beams stay those of the line's own measures.
 * Portuguese names both kinds of "barra" in full: a beam is a "barra de
 * ligação", a bar line a "barra de compasso".
 * Where a part needs a comma of its own, parts are separated by semicolons.
 */
export function rhythmInWords(line: RhythmLine, language: Language, { bars }: { bars?: readonly number[] } = {}): string {
  const pt = language === 'pt';
  const placed = placeEvents(line);
  const tied = (i: number) => !isRest(placed[i].event) && !!(placed[i].event as NoteEvent).tie && !!placed[i + 1];
  // Where a tie goes: the next note, after the bar line when it crosses one.
  const barBefore = (i: number) => (bars ? bars.includes(placed[i].startTicks) : placed[i].measure !== placed[i - 1].measure);
  // Where a tie goes: the next note, after the bar line when it crosses one (the bar lines drawn, in a barring).
  const toNext = (i: number) => {
    const over = barBefore(i + 1);
    return pt ? `ligada à nota seguinte${over ? ', depois da barra de compasso' : ''}` : `tied to the next note${over ? ', over the bar line' : ''}`;
  };
  const beams = new Map(beamGroups(line).map(group => [group[0], group.length]));
  const triplets = new Map(tripletsOf(line).triplets.map(({ flats }) => [flats[0], flats.length]));
  const named = (i: number) => `${valueName({ ...p(i), triplet: false }, language)}${tied(i) ? ` ${toNext(i)}` : ''}`;
  const p = (i: number) => placed[i].event;
  const listed = (from: number, size: number) => {
    const names = Array.from({ length: size }, (_, k) => named(from + k));
    return `${names.slice(0, -1).join(', ')} ${pt ? 'e' : 'and'} ${names[size - 1]}`;
  };
  const parts: string[] = [];
  for (let i = 0; i < placed.length; i++) {
    if (i > 0 && barBefore(i)) parts.push(pt ? 'barra de compasso' : 'bar line');
    // Eighth notes in one beat share a beam (an eighth rest breaks it): two, or three in a beat of 6/8.
    const size = beams.get(i);
    const three = triplets.get(i);
    if (three) {
      const plain = three === 3 && [0, 1, 2].every(k => !isRest(p(i + k)) && p(i + k).duration === p(i).duration && !tied(i + k));
      parts.push(plain ? (pt ? `tercina de ${valueName({ duration: p(i).duration }, language, 2)}` : `${valueName({ duration: p(i).duration }, language).replace(' note', '-note')} triplet`)
        : `${pt ? 'tercina' : 'triplet'}: ${listed(i, three)}`);
      i += three - 1;
      continue;
    }
    // Under one beam, sixteenths beside eighths: each is named.
    if (size && !Array.from({ length: size }, (_, k) => p(i + k)).every(e => e.duration === '8' && !e.dot)) {
      const same = Array.from({ length: size }, (_, k) => p(i + k)).every((e, k) => e.duration === '16' && !e.dot && !tied(i + k));
      parts.push(same ? (pt ? `${NUMBERS.pt[size]} semicolcheias unidas por barras de ligação` : `${NUMBERS.en[size]} beamed sixteenth notes`)
        : `${pt ? 'sob uma barra de ligação' : 'under one beam'}: ${listed(i, size)}`);
      i += size - 1;
      continue;
    }
    if (size) {
      const ord = ORDINALS[language];
      const ties = Array.from({ length: size }, (_, k) => {
        if (!tied(i + k)) return '';
        if (k < size - 1) return pt ? `a ${ord[k]} ligada à ${ord[k + 1]}` : `the ${ord[k]} tied to the ${ord[k + 1]}`;
        return pt ? `a ${ord[k]} ${toNext(i + k)}` : `the ${ord[k]} ${toNext(i + k)}`;
      }).filter(Boolean);
      const group = pt ? `${NUMBERS.pt[size]} colcheias unidas por barra de ligação` : `${NUMBERS.en[size]} beamed eighth notes`;
      parts.push([group, ...ties].join(', '));
      i += size - 1;
      continue;
    }
    parts.push(named(i));
  }
  return capitalize(parts.join(parts.some(part => part.includes(',')) ? '; ' : ', '));
}

/**
 * Each sound and silence of a line with where it falls, for explanations:
 * "Semínima no 1; colcheia no 2; colcheia no “e” do 2; mínima no 3 (2
 * tempos)." A note tied on is one sound, named with what it is tied to, and
 * a length is given where it is held past a beat, dotted or tied; measures
 * are walked one by one.
 */
export function walkLine(line: RhythmLine, language: Language, capital = true): string {
  const pt = language === 'pt';
  const placed = placeEvents(line);
  const parts: string[][] = line.measures.map(() => []);
  for (let i = 0; i < placed.length; i++) {
    const p = placed[i];
    if (tiedFrom(placed, i)) continue;
    // A sound tied on lasts until its chain ends.
    let end = i;
    while (!isRest(placed[end].event) && (placed[end].event as NoteEvent).tie && placed[end + 1]) end++;
    const length = placed.slice(i, end + 1).reduce((sum, e) => sum + e.lengthTicks, 0);
    // "colcheia ligada a uma colcheia, no “e” do 1"; "eighth note tied to an eighth note, on the “&” of 1".
    const tiedTo = (e: PlacedEvent) => {
      const name = valueName(e.event, language);
      return pt ? `ligada a uma ${name}` : `tied to ${/^[aeiou]/.test(name) ? 'an' : 'a'} ${name}`;
    };
    const name = end > i
      ? `${[valueName(p.event, language), ...placed.slice(i + 1, end + 1).map(tiedTo)].join(' ')},`
      : valueName(p.event, language);
    // The length is said where it is worth reading: a value held past a beat, dotted or tied.
    const worth = length > Q || end > i || !!p.event.dot;
    const held = worth ? ` (${beatsText(toQuarters(length), language)}${placed[end].measure !== p.measure ? (pt ? ', atravessando a barra de compasso' : ', over the bar line') : ''})` : '';
    parts[p.measure].push(`${name} ${atCount(p.onsetTicks, language)}${held}`);
  }
  const measures = parts.map(items => items.join('; '));
  if (measures.length === 1) return `${capital ? capitalize(measures[0]) : measures[0]}.`;
  // A measure held through by a tie from the one before starts nothing: it is left out.
  return `${measures.map((text, m) => (text ? `${pt ? 'Compasso' : 'Measure'} ${m + 1}: ${text}` : '')).filter(Boolean).join('. ')}.`;
}

// Drawings ---------------------------------------------------------------------

/** The question's line on the staff alone, with room kept for the counts the feedback draws. */
export const questionDrawing = (line: RhythmLine, language: Language, marks: { highlight?: number } = {}): QuestionVisual => ({
  kind: 'rhythm', line, tab: false, countRoom: true, ...marks, label: describeLine(line, language, marks),
});

/** The line again with its counts, said for screen readers (they skip parentheses). */
export const countedDrawing = (line: RhythmLine, language: Language, highlight?: number): QuestionVisual => ({
  kind: 'rhythm', line, tab: false, counts: true, highlight,
  label: `${describeLine(line, language, { highlight })} ${language === 'pt' ? 'Contagem escrita embaixo' : 'Counts written below'}: ${spokenCounts(line, language)}.`,
});

/** "Contagem: 1 2 “e” 3 4." for the eye, and said with its silent counts named for screen readers. */
export function countedText(line: RhythmLine, language: Language): { text: string; spoken: string } {
  const head = language === 'pt' ? 'Contagem' : 'Counted';
  return {
    text: `${head}: ${proseCounts(countLine(line, language), language)}.`,
    spoken: `${head}: ${spokenCounts(line, language)}.`,
  };
}

/** An explanation and its spoken form, built from the same parts around the count line. */
export function explainWithCounts(line: RhythmLine, language: Language, before: string, after = '') {
  const counted = countedText(line, language);
  const join = (count: string) => [before, count, after].filter(Boolean).join(' ');
  return { explanation: join(counted.text), explanationSpoken: join(counted.spoken) };
}

// Count lines from misreadings -----------------------------------------------------

/** A value as a misreading sees it: its length in ticks, whether it is silent, and which written value it is (`origin`). */
export interface Read { ticks: number; rest: boolean; duration: Duration; dot: boolean; tie: boolean; origin: number }

/** How a measure is read: each value with its length. */
export const readMeasure = (measure: RhythmEvent[]): Read[] => measure.map((e, origin) => ({
  ticks: eventTicks(e), rest: isRest(e), duration: e.duration, dot: !!e.dot, tie: !isRest(e) && !!e.tie, origin,
}));

/** A misreading: every way it reads the measure wrongly (none where it does not apply). Each value keeps its `origin`. */
export type Misreading = (values: Read[]) => Read[][];

/**
 * The count slots of one 4/4 measure read as `values`: eight eighths, each
 * 'N' (a beat, sounding or held), 'S' (a beat in a rest), 'e' (an offbeat
 * where a note or tied note starts), 's' (an offbeat where a rest starts) or
 * '' (an offbeat where nothing starts). A reading too long is cut at the
 * barline; one too short holds its last value to the barline, as a player
 * who misread would.
 */
export function countSlots(values: Read[]): string[] {
  const slots: string[] = [];
  let onset = 0;
  const spans = values.map(v => {
    const span = { onset, end: onset + v.ticks, rest: v.rest };
    onset += v.ticks;
    return span;
  }).filter(s => s.onset < MEASURE);
  if (spans.length) spans[spans.length - 1].end = MEASURE;
  for (let tick = 0; tick < MEASURE; tick += HALF) {
    const here = spans.find(s => s.onset <= tick && tick < s.end)!;
    if (tick % Q === 0) slots.push(here.rest ? 'S' : 'N');
    else slots.push(here.onset === tick ? (here.rest ? 's' : 'e') : '');
  }
  return slots;
}

/** A count line from slots, measure by measure, as the counts write it. */
export function slotText(measures: string[][], language: Language): string {
  const off = language === 'pt' ? 'e' : '&';
  return measures.map(slots => slots.map((slot, i) => {
    const text = i % 2 === 0 ? String(i / 2 + 1) : off;
    if (slot === '') return null;
    return slot === 'S' || slot === 's' ? `(${text})` : text;
  }).filter((t): t is string => t !== null).join(' ')).join(' | ');
}

/** Silent counts and written offbeats of a reading: what the eye sees first in a count line. */
export const silentCount = (slots: string[][]) => slots.flat().filter(s => s === 'S' || s === 's').length;
export const offbeatCount = (slots: string[][]) => slots.flat().filter(s => s === 'e' || s === 's').length;
/** Places where two readings differ. */
export const slotDistance = (a: string[][], b: string[][]) => a.flat().reduce((n, s, i) => n + (s === b.flat()[i] ? 0 : 1), 0);

/** Rules a learner might answer a count question by without reading it: each scores a choice, the best wins. */
export type CountRule = (choice: string[][], all: string[][][], line: RhythmLine) => number;

/**
 * The simple rules count choices must not give away: the most or fewest
 * silent counts, the longest or shortest line, the line farthest from or
 * closest to the others, and the line nearest to reading every value as one
 * beat (`oneEach`).
 */
export function countRules(oneEach: (line: RhythmLine) => string[][]): [string, CountRule][] {
  const spread = (c: string[][], all: string[][][]) => all.reduce((n, o) => n + slotDistance(c, o), 0);
  return [
    ['most silent counts', c => silentCount(c)],
    ['fewest silent counts', c => -silentCount(c)],
    ['longest line', c => offbeatCount(c)],
    ['shortest line', c => -offbeatCount(c)],
    ['farthest from the others', (c, all) => spread(c, all)],
    ['closest to the others', (c, all) => -spread(c, all)],
    ['nearest to one beat per value', (c, _, line) => -slotDistance(c, oneEach(line))],
  ];
}

/** How often a rule finds the right choice of one question: 1, 0, or a share when several choices tie. */
export function ruleScore(rule: CountRule, choices: string[][][], correct: number, line: RhythmLine): number {
  const scores = choices.map(c => rule(c, choices, line));
  const best = Math.max(...scores);
  const winners = scores.filter(s => s === best).length;
  return scores[correct] === best ? 1 / winners : 0;
}

/** Every value read as one beat, the last one lasting to the barline: the commonest miscount. */
export const oneBeatEach: Misreading = values => [values.map(v => ({ ...v, ticks: Q, dot: false }))];
/** The count slots of a line with every value read as one beat. */
export const oneEachSlots = (line: RhythmLine) => line.measures.map(measure => countSlots(oneBeatEach(readMeasure(measure))[0]));

/** At most this many wrong lines are weighed per question: single misreadings first, then pairs. */
const CANDIDATES = 16;

/** One misread measure: how it is read, and which written values it reads wrongly or out of place. */
interface Wrong { m: number; values: Read[]; touched: Set<number>; moved: boolean }

const same = (a: Read, b: Read) => a.ticks === b.ticks && a.rest === b.rest && a.dot === b.dot;
function wrongOf(m: number, original: Read[], values: Read[]): Wrong {
  const moved = values.length !== original.length || values.some((v, i) => v.origin !== original[i]?.origin);
  const touched = new Set<number>();
  values.forEach((v, i) => {
    if (!same(v, original[v.origin]) || v.origin !== original[i]?.origin) touched.add(v.origin);
  });
  return { m, values, touched, moved };
}

/**
 * Two misreadings at once: in different measures, or in one measure on
 * different values, at most one of them moving values around. The same
 * value is never misread two ways.
 */
function together(original: Read[][], a: Wrong, b: Wrong): Read[][] | null {
  if (a.m !== b.m) return original.map((values, m) => (m === a.m ? a.values : m === b.m ? b.values : values));
  if (a.moved && b.moved) return null;
  if ([...a.touched].some(o => b.touched.has(o))) return null;
  const [base, other] = a.moved ? [a, b] : [b, a];
  const values = base.values.map(v => (other.touched.has(v.origin) ? other.values.find(w => w.origin === v.origin)! : v));
  return original.map((measure, m) => (m === a.m ? values : measure));
}

/**
 * The count choices of a bank of lines: for each line its right count line
 * and three wrong ones, each one or two real misreadings (`misreadings`; two
 * only on different values). The one-beat-per-value miscount is always
 * offered where it is wrong. The others are picked line by line so that, over
 * the bank, each simple rule (see countRules) finds the right line about as
 * often as the others, near a quarter of the time: a rule that scores too
 * often on earlier lines is steered away from on the next. The choice is made
 * on count slots, so it is the same in every language.
 */
export function countChoiceBank(lines: RhythmLine[], misreadings: Misreading[]): string[][][][] {
  const rules = countRules(oneEachSlots);
  const totals = rules.map(() => 0);
  return lines.map((line, n) => {
    const original = line.measures.map(readMeasure);
    const slotsOf = (read: Read[][]) => read.map(countSlots);
    const correct = slotsOf(original);
    const key = (s: string[][]) => JSON.stringify(s);
    const right = key(correct);
    const oneEach = oneEachSlots(line);
    const seen = new Set([right, key(oneEach)]);
    const singles: { slots: string[][]; wrong: Wrong }[] = [];
    original.forEach((values, m) => misreadings.forEach(r => r(values).forEach(read => {
      const slots = slotsOf(original.map((v, k) => (k === m ? read : v)));
      if (seen.has(key(slots))) return;
      seen.add(key(slots));
      singles.push({ slots, wrong: wrongOf(m, values, read) });
    })));
    const pairs: string[][][] = [];
    singles.forEach((a, i) => singles.slice(i + 1).forEach(b => {
      const read = together(original, a.wrong, b.wrong);
      if (!read) return;
      const slots = slotsOf(read);
      if (seen.has(key(slots))) return;
      seen.add(key(slots));
      pairs.push(slots);
    }));
    const required = key(oneEach) !== right ? [oneEach] : [];
    const pairKeys = new Set(pairs.map(key));
    const free = [...singles.map(s => s.slots), ...pairs].slice(0, CANDIDATES);
    const triples: string[][][][] = [];
    const need = 3 - required.length;
    const choose = (from: number, picked: string[][][]) => {
      if (picked.length === need) { triples.push([...required, ...picked]); return; }
      for (let i = from; i < free.length; i++) choose(i + 1, [...picked, free[i]]);
    };
    choose(0, []);
    if (!triples.length) throw new Error(`Too few misreadings for ${countLine(line, 'en')}`);
    // Steer every rule toward a quarter of the lines so far; prefer single misreadings, in order, on a tie.
    const target = (n + 1) * 0.25;
    const cost = (wrong: string[][][]) => {
      const choices = [correct, ...wrong];
      const twice = wrong.filter(w => pairKeys.has(key(w))).length;
      return rules.reduce((sum, [, rule], r) => sum + (totals[r] + ruleScore(rule, choices, 0, line) - target) ** 2, 0) + twice * 0.001;
    };
    const best = triples.reduce((a, b) => (cost(b) < cost(a) - 1e-9 ? b : a));
    const chosen = [correct, ...best];
    rules.forEach(([, rule], r) => { totals[r] += ruleScore(rule, chosen, 0, line); });
    return chosen;
  });
}

/** Count-line choices from a bank entry (the right slots first): each labelled as written and spoken. */
export function countLineChoices(slots: string[][][], language: Language): { choices: Choice[]; correct: string } {
  const values = slots.map(s => slotText(s, language === 'pt' ? 'pt' : 'en'));
  // The value is the English count line, the same in both languages.
  const keys = slots.map(s => slotText(s, 'en'));
  return {
    choices: keys.map((value, i) => ({ value, label: values[i], spoken: spokenCounts(values[i], language) })),
    correct: keys[0],
  };
}

// Listening ------------------------------------------------------------------------

/** A rhythm to hear and four ways to write it: the right one first, then rhythms a listener could take it for. */
export interface HearItem {
  rhythms: readonly [string, string, string, string];
  /** Every note of every choice on this written pitch, so the contour gives nothing away. */
  pitch: string;
}

/** How many notes a rhythm picks: a note tied from the one before is not picked again. */
export const attacksIn = (rhythm: string) => parseRhythm(rhythm).flat()
  .filter((token, i, all) => !token.rest && !(i > 0 && all[i - 1].tie)).length;

/** A rhythm on one written pitch, for listening: every attack the same note. */
export const onePitchLine = (rhythm: string, pitch: string): RhythmLine =>
  readingLine(rhythm, Array<string>(attacksIn(rhythm)).fill(pitch));

/** A rhythm offered by a listening question: its drawing, its choice value, its name where the rhythm in words does not say it all, and why it is wrong. */
export interface HeardLine {
  line: RhythmLine;
  value: string;
  label?: string;
  why?: string;
}

interface HearWords { prompt: string; lead: string; after?: string }
interface HearOptions {
  /** Main beats a minute. */
  tempo?: number;
  /** The rhythm told in words, for the explanation: value by value unless given. */
  told?: (line: RhythmLine) => string;
}

/**
 * A "listen and pick the notation" question: Listen in the question area
 * plays the right rhythm on one note after a measure of clicks; the four
 * choices are drawn, named by their rhythm in words. Shared by Module 1's
 * beat topic, Module 5's counting topics and Module 6's rhythm topics.
 */
export function hearQuestion(c: Copy, item: HearItem, words: HearWords, options: HearOptions = {}): FretboardQuestion {
  const lines = item.rhythms.map((r): HeardLine => ({ line: onePitchLine(r, item.pitch), value: rhythmId(r) }));
  return hearLines(c, `hear-${rhythmId(item.rhythms[0])}`, lines, words, options);
}

/** The same for lines made elsewhere, the right one first. */
export function hearLines(c: Copy, id: string, lines: readonly HeardLine[], words: HearWords,
  { tempo = COUNTING_TEMPO, told = line => walkLine(line, c.language, false) }: HearOptions = {}): FretboardQuestion {
  const { text, language } = c;
  const [{ line: right }] = lines;
  const choices: Choice[] = lines.map(({ line, value, label, why }) => ({
    value, label: label ?? rhythmInWords(line, language), notation: line, ...(why && { why }),
  }));
  const rhythm = lineSound(right, { tempo, clicks: true });
  return {
    id,
    prompt: words.prompt,
    answer: {
      kind: 'choice',
      visual: {
        kind: 'listen', rhythm,
        label: text('Um compasso em 4/4, numa nota só, depois de um compasso de cliques para contar.',
          'One measure of 4/4 on a single note, after a measure of clicks to count you in.'),
      },
      choices: shuffle(choices),
      correct: choices[0].value,
    },
    ...explainWithCounts(right, language, `${words.lead} ${told(right)}`, words.after),
    feedbackVisual: countedDrawing(right, language),
    sound: { rhythm },
    // Four drawings to compare take half again the base time, and hearing the measure twice (each time
    // after a measure of clicks) is added at every difficulty.
    timeScale: 1.5,
    extraSeconds: Math.round(2 * timingInSeconds(rhythm).duration),
  };
}
