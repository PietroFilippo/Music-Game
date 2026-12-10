import { beatsText, valueName } from '../../music/rhythm';
import { describeLine } from '../../music/staff-place';
import {
  beamGroups, buildLine, countSyllable, eventTicks, isRest, LISTEN_TEMPO, lineSound, METERS, placeEvents, rhythmId, spokenCounts,
  TICKS_PER_QUARTER, type Meter, type PlacedEvent, type RhythmEvent, type RhythmLine,
} from '../../music/timing';
import type { Language } from '../../types';
import type { Choice, Copy, ModuleTwoQuestion as Question, QuestionSound, QuestionVisual } from '../fretboard/model';
import { firstPositionOf } from './common';
import { explainWithCounts, rhythmInWords } from './counting';

// Topic 6, Time Signatures (docs/ROADMAP.md, Module 5). Lines of first-position
// notes on the staff alone in 2/4, 3/4, 4/4, C, ¢ and 6/8, some with a pickup.
// Three questions: where the bar lines go (four barrings drawn over the same
// values), which time signature fits measures drawn without one, and on which
// count of 6/8 a ringed note starts. Every answer comes from the timing model.

const Q = TICKS_PER_QUARTER;
const EIGHTH = Q / 2;

/** A line in a meter, of first-position notes: a rhythm (see parseRhythm), the pitch of each attack, and a pickup. */
export const meterLine = (meter: Meter, rhythm: string, pitches: readonly string[], pickup = false): RhythmLine =>
  buildLine(meter, rhythm, pitches, key => ({ position: firstPositionOf(key)[0] }), { pickup });

/** What Listen plays: a measure of clicks to count in, then the line, at the meter's tempo (see LISTEN_TEMPO). */
export const meterSound = (line: RhythmLine): QuestionSound => ({ rhythm: lineSound(line, { tempo: LISTEN_TEMPO[line.meter], clicks: true }) });

/** A meter for IDs, without the slash: 24, 34, 44, 68, c, cut. */
const METER_CODES: Record<Meter, string> = { '2/4': '24', '3/4': '34', '4/4': '44', '6/8': '68', C: 'c', '¢': 'cut' };

/** What a question asks about, so a deck shows each line once: the rhythm of `bars-34-q.q.q_h.q`, `meter-q.8.8_h` or `six-qd.8.8.8-3`. */
export function meterSubject(questionId: string): string {
  const [kind, ...rest] = questionId.split('-');
  return kind === 'bars' ? rest[1] : rest[0];
}

// Where the bar lines go ------------------------------------------------------------

/**
 * How a learner may misread a line when barring it. Each changes how long the
 * values or the measure are taken to be, or where counting starts:
 * - `one-each`: every note and rest counted as one beat;
 * - `dot-ignored`: a dotted value read without its dot;
 * - `dot-as-beat`: a dot read as a whole beat (a dotted quarter as two);
 * - `eighth-as-quarter`: an eighth counted as a whole beat;
 * - `rests-skipped`: rests left out of the count (the bar line then comes before the rest);
 * - `bottom-as-count`: the bottom number read as the beats in a measure (2/4 and 3/4 barred in fours);
 * - `cut-as-two-four`: ¢ read as 2/4, two quarter notes a measure;
 * - `common-as-cut`: C taken for ¢, which alone bars the same, and with ¢ read as 2/4 bars in twos;
 * - `pickup-ignored`: counting from the first note as if it were count 1;
 * - `from-the-end`: counting back from the end, as the prompt suggests, on a line without a pickup: only
 *   wrong with a misreading of the values, which then leaves a measure short at the start instead of the end.
 */
export type BarMistake =
  | 'one-each' | 'dot-ignored' | 'dot-as-beat' | 'eighth-as-quarter' | 'rests-skipped' | 'bottom-as-count' | 'cut-as-two-four' | 'common-as-cut'
  | 'pickup-ignored' | 'from-the-end';
export const BAR_MISTAKES: readonly BarMistake[] = [
  'pickup-ignored', 'cut-as-two-four', 'common-as-cut', 'bottom-as-count', 'one-each', 'dot-ignored', 'dot-as-beat', 'eighth-as-quarter',
  'rests-skipped', 'from-the-end',
];
/** Misreadings of how long the values are: counting every value as one beat stands in for all of them. */
const VALUE_MISTAKES: readonly BarMistake[] = ['dot-ignored', 'dot-as-beat', 'eighth-as-quarter', 'rests-skipped'];

/** Beats in a measure of the meters barred here, as the top of the signature says (C is 4/4, ¢ 2/2). */
const TOP: Partial<Record<Meter, number>> = { '2/4': 2, '3/4': 3, '4/4': 4, C: 4, '¢': 2 };

/**
 * The bar lines a reading puts in a line, in ticks from its start, or null
 * when it cannot be drawn over the line's values: a bar line falls between
 * two values and on a quarter note of the line's own measures (so no beam
 * crosses it), and the reading's measures fill exactly. Without mistakes
 * this is the line's own barring. A line with a pickup ends with a full
 * measure, so it is counted back from the end, unless the pickup is ignored.
 */
export function barringOf(line: RhythmLine, mistakes: readonly BarMistake[] = []): number[] | null {
  const has = (m: BarMistake) => mistakes.includes(m);
  const info = METERS[line.meter];
  const top = TOP[line.meter];
  if (top === undefined) return null;
  let measure = info.measure;
  if (has('bottom-as-count')) {
    if (line.meter !== '2/4' && line.meter !== '3/4') return null;
    measure = 4 * Q;
  }
  if (has('common-as-cut') && line.meter !== 'C') return null;
  if (has('cut-as-two-four')) {
    if (line.meter !== '¢' && !has('common-as-cut')) return null;
    measure = 2 * Q;
  }
  if (has('pickup-ignored') && !line.pickup) return null;
  // A line with a pickup is always counted back from the end; counting back is a choice only on one without.
  if (has('from-the-end') && (line.pickup || mistakes.length < 2)) return null;
  // Every value as one beat of the reading's meter: a quarter, or a half in ¢ read as 2/2.
  const unit = measure / (has('bottom-as-count') ? 4 : has('cut-as-two-four') ? 2 : top);
  const length = (e: RhythmEvent) => {
    if (has('one-each')) return unit;
    if (isRest(e) && has('rests-skipped')) return 0;
    let ticks = eventTicks(e);
    if (e.dot && has('dot-ignored')) ticks = (ticks * 2) / 3;
    if (e.dot && e.duration === 'q' && has('dot-as-beat')) ticks = 2 * Q;
    if (e.duration === '8' && !e.dot && has('eighth-as-quarter')) ticks = Q;
    return ticks;
  };
  const placed = placeEvents(line);
  const starts: number[] = [];
  let total = 0;
  for (const p of placed) {
    starts.push(total);
    total += length(p.event);
  }
  const fromStart = (!line.pickup && !has('from-the-end')) || has('pickup-ignored');
  const read: number[] = [];
  if (fromStart) for (let b = measure; b < total; b += measure) read.push(b);
  else for (let b = total - measure; b > 0; b -= measure) read.unshift(b);
  const inBeam = new Set(beamGroups(line).flatMap(group => group.slice(1)));
  const bars: number[] = [];
  for (const b of read) {
    const i = starts.indexOf(b);
    if (i <= 0 || placed[i].onsetTicks % Q !== 0 || inBeam.has(i)) return null;
    bars.push(placed[i].startTicks);
  }
  return bars.length ? bars : null;
}

/** A barring's bar lines as a choice value: "96.192" (ticks), the same in every language. */
const barringKey = (bars: readonly number[]) => bars.join('.');

/** Measures as a barring splits the line: the values between bar lines. */
export function barredMeasures(line: RhythmLine, bars: readonly number[]): PlacedEvent[][] {
  const out: PlacedEvent[][] = [[]];
  for (const p of placeEvents(line)) {
    if (bars.includes(p.startTicks) && out[out.length - 1].length) out.push([]);
    out[out.length - 1].push(p);
  }
  return out;
}

/** Rules a learner might pick a barring by without reading it: each scores a choice, the best wins. */
export type BarringRule = (bars: number[], all: number[][], line: RhythmLine) => number;

const barDistance = (a: readonly number[], b: readonly number[]) => a.filter(x => !b.includes(x)).length + b.filter(x => !a.includes(x)).length;
const symbolCounts = (line: RhythmLine, bars: number[]) => barredMeasures(line, bars).map(m => m.length);
const lengths = (line: RhythmLine, bars: number[]) => barredMeasures(line, bars).map(m => m.reduce((sum, p) => sum + p.lengthTicks, 0));

/**
 * The simple rules barring choices must not give away: a bar line every so
 * many notes (the top number, each value one beat), measures holding as many
 * notes as each other, the most or fewest measures, the barring closest to or
 * farthest from the others, and measures of one length (the first may be
 * shorter) whatever the signature says.
 */
export const BARRING_RULES: readonly [string, BarringRule][] = [
  ['a bar line every so many notes', (bars, _, line) => -barDistance(bars, barringOf(line, ['one-each', ...(line.pickup ? ['pickup-ignored' as const] : [])]) ?? [])],
  ['measures of as many notes', (bars, _, line) => {
    const counts = symbolCounts(line, bars);
    return -(Math.max(...counts) - Math.min(...counts));
  }],
  ['most measures', bars => bars.length],
  ['fewest measures', bars => -bars.length],
  // A pickup puts the first bar line early: the earliest one must not give it away.
  ['the first bar line earliest', bars => -bars[0]],
  ['the first bar line latest', bars => bars[0]],
  ['closest to the others', (bars, all) => -all.reduce((sum, other) => sum + barDistance(bars, other), 0)],
  ['farthest from the others', (bars, all) => all.reduce((sum, other) => sum + barDistance(bars, other), 0)],
  // Measures all of one length, whatever the signature says: strictly, or with a shorter one at either end.
  ['every measure as long', (bars, _, line) => (new Set(lengths(line, bars)).size === 1 ? 1 : 0)],
  ['measures of one length, an end one shorter', (bars, _, line) => {
    const all = lengths(line, bars);
    const inner = all.length > 2 ? all.slice(1, -1) : all;
    const size = Math.max(...inner);
    return inner.every(l => l === size) && all.every(l => l <= size) ? 1 : 0;
  }],
  // The prompt says the line ends with a full measure: a learner may check only the last one.
  ['the last measure full', (bars, _, line) => (lengths(line, bars).at(-1) === METERS[line.meter].measure ? 1 : 0)],
];

/** How often a rule finds the right choice of one question: 1, 0, or a share when several choices tie. */
export function barringRuleScore(rule: BarringRule, choices: number[][], correct: number, line: RhythmLine): number {
  const scores = choices.map(c => rule(c, choices, line));
  const best = Math.max(...scores);
  const winners = scores.filter(s => s === best).length;
  return scores[correct] === best ? 1 / winners : 0;
}

/** A wrong barring: its bar lines and the misreadings that give it, the fewest first. */
export interface WrongBarring { bars: number[]; mistakes: BarMistake[] }

/** Every drawable wrong barring of a line from one or two misreadings, each once, the simplest reading first. */
export function wrongBarrings(line: RhythmLine): WrongBarring[] {
  const right = barringKey(barringOf(line)!);
  const seen = new Set([right]);
  const out: WrongBarring[] = [];
  const singles = BAR_MISTAKES.map(m => [m]);
  const pairs = BAR_MISTAKES.flatMap((a, i) => BAR_MISTAKES.slice(i + 1).map(b => [a, b]))
    // Counting every value as one beat replaces the other misreadings of values.
    .filter(pair => !(pair.includes('one-each') && pair.some(m => VALUE_MISTAKES.includes(m))));
  for (const mistakes of [...singles, ...pairs]) {
    const bars = barringOf(line, mistakes);
    if (!bars || seen.has(barringKey(bars))) continue;
    seen.add(barringKey(bars));
    out.push({ bars, mistakes });
  }
  return out;
}

/** A barring question: a line written with its own bar lines; the choices are worked out from it. */
export interface BarsItem {
  meter: Meter;
  rhythm: string;
  pitches: readonly string[];
  pickup?: boolean;
}

/** The misreading a line's choices always include, when it gives a drawable barring: the pickup ignored, or ¢ read as 2/4. */
const requiredMistake = (line: RhythmLine): BarMistake | undefined =>
  (line.pickup ? 'pickup-ignored' : line.meter === '¢' ? 'cut-as-two-four' : undefined);

/**
 * The four barrings of each line of a bank: the right one first, then three
 * wrong ones from real misreadings. The commonest misreading of the line
 * (the pickup ignored, ¢ read as 2/4) is always among them; the others are
 * picked line by line so that, over the bank, each simple rule (see
 * BARRING_RULES) finds the right barring about a quarter of the time, and so
 * that one wrong barring is a step from another (one more misreading) rather
 * than every wrong one a step from the right one.
 */
export function barringBank(lines: RhythmLine[]): { bars: number[]; mistakes: BarMistake[] }[][] {
  // Every way to offer three wrong barrings for each line, with how each rule scores it.
  const options = lines.map(line => {
    const right = barringOf(line)!;
    const wrong = wrongBarrings(line);
    const required = requiredMistake(line);
    const must = wrong.find(w => w.mistakes.length === 1 && w.mistakes[0] === required);
    const free = wrong.filter(w => w !== must);
    const need = must ? 2 : 3;
    const triples: WrongBarring[][] = [];
    const choose = (from: number, picked: WrongBarring[]) => {
      if (picked.length === need) { triples.push(must ? [must, ...picked] : picked); return; }
      for (let i = from; i < free.length; i++) choose(i + 1, [...picked, free[i]]);
    };
    choose(0, []);
    if (!triples.length) throw new Error(`Too few wrong barrings for ${line.meter} ${JSON.stringify(right)}`);
    // A chain: a wrong barring whose misreadings hold another offered one's, so it is a step from it.
    const chained = (ws: WrongBarring[]) => ws.some(a => ws.some(b => a !== b && b.mistakes.length > a.mistakes.length
      && a.mistakes.every(m => b.mistakes.includes(m))));
    return triples.map(ws => {
      const choices = [right, ...ws.map(w => w.bars)];
      return {
        ws, right, scores: BARRING_RULES.map(([, rule]) => barringRuleScore(rule, choices, 0, line)),
        // Single misreadings and chains are preferred when the rules are even.
        extra: (chained(ws) ? 0 : 0.05) + ws.reduce((sum, w) => sum + 0.001 * w.mistakes.length, 0),
      };
    });
  });
  // Line by line, each rule is steered toward a quarter of the lines so far, and a rule past 30 % weighs more.
  const totals = BARRING_RULES.map(() => 0);
  const picked = options.map((triples, n) => {
    const target = (n + 1) * 0.25;
    const cost = (o: typeof triples[number]) => o.scores.reduce((sum, score, r) => {
      const total = totals[r] + score;
      return sum + (total - target) ** 2 + 10 * Math.max(0, total - (n + 1) * 0.3) ** 2;
    }, 0) + o.extra;
    const best = triples.reduce((a, b) => (cost(b) < cost(a) - 1e-9 ? b : a));
    best.scores.forEach((score, r) => { totals[r] += score; });
    return best;
  });
  // Then the bank as a whole: one line's choices at a time are swapped while that lowers the rule that wins most
  // often (then the spread of all rules), so no rule ends up over the others because of an early line.
  const measure = (set: typeof picked) => {
    const sums = BARRING_RULES.map((_, r) => set.reduce((sum, o) => sum + o.scores[r], 0) / set.length);
    return { worst: Math.max(...sums), spread: sums.reduce((sum, x) => sum + (x - 0.25) ** 2, 0) + set.reduce((sum, o) => sum + o.extra, 0) / 100 };
  };
  for (let pass = 0, improved = true; improved && pass < 20; pass++) {
    improved = false;
    options.forEach((triples, n) => {
      for (const o of triples) {
        const now = measure(picked);
        const trial = picked.map((p, k) => (k === n ? o : p));
        const then = measure(trial);
        if (then.worst < now.worst - 1e-9 || (Math.abs(then.worst - now.worst) < 1e-9 && then.spread < now.spread - 1e-9)) {
          picked[n] = o;
          improved = true;
        }
      }
    });
  }
  return picked.map(o => [{ bars: o.right, mistakes: [] }, ...o.ws]);
}

/**
 * "Where do the bar lines go?": the values of a line on one staff, with its
 * clef and time signature and no bar lines before the final one. Lines are
 * short, so four drawings of them fit the answer buttons; every note lies
 * between E4 and C5, so the four share one size. ¢ lines hold halves and
 * quarters only (its eighths have no count here). A line with a pickup ends
 * with a full measure. Misread values come before the last measure in most
 * lines, so a learner counting back from the end with a misreading also ends
 * on a full measure: checking only the last measure does not find the answer.
 */
export const BARS_ITEMS: readonly BarsItem[] = [
  { meter: '2/4', rhythm: 'q qr | 8 8 8 8 | h | q q', pitches: ['g/4', 'a/4', 'b/4', 'c/5', 'b/4', 'a/4', 'g/4', 'e/4'] },
  { meter: '2/4', rhythm: 'q | q qr | 8 8 8 8 | q q', pitches: ['e/4', 'a/4', 'g/4', 'a/4', 'b/4', 'c/5', 'b/4', 'a/4'], pickup: true },
  { meter: '2/4', rhythm: '8 8 | 8 8 q | qr q | q q', pitches: ['g/4', 'a/4', 'b/4', 'a/4', 'g/4', 'e/4', 'f/4', 'g/4'], pickup: true },
  { meter: '3/4', rhythm: 'hd | q 8 8 q | q qr q | hd', pitches: ['e/4', 'g/4', 'a/4', 'b/4', 'a/4', 'g/4', 'f/4', 'e/4'] },
  { meter: '3/4', rhythm: 'qd 8 q | qr q q | h q | hd', pitches: ['g/4', 'a/4', 'b/4', 'c/5', 'b/4', 'a/4', 'f/4', 'g/4'] },
  { meter: '3/4', rhythm: 'q | q 8 8 q | h qr', pitches: ['e/4', 'a/4', 'b/4', 'c/5', 'a/4', 'g/4'], pickup: true },
  { meter: '3/4', rhythm: '8 8 | q 8 8 q | qr q q', pitches: ['e/4', 'f/4', 'g/4', 'a/4', 'g/4', 'f/4', 'e/4', 'g/4'], pickup: true },
  { meter: '4/4', rhythm: 'h q q | hd q | q 8 8 h', pitches: ['g/4', 'a/4', 'b/4', 'c/5', 'b/4', 'a/4', 'g/4', 'f/4', 'e/4'] },
  { meter: '4/4', rhythm: 'q | hd q | h qr q | q h q', pitches: ['g/4', 'c/5', 'b/4', 'a/4', 'g/4', 'f/4', 'e/4', 'g/4'], pickup: true },
  { meter: '4/4', rhythm: '8 8 | hd q | h qr q | hd q', pitches: ['e/4', 'f/4', 'g/4', 'e/4', 'a/4', 'g/4', 'f/4', 'e/4'], pickup: true },
  { meter: 'C', rhythm: 'h hr | h h | qd 8 q q', pitches: ['g/4', 'a/4', 'b/4', 'c/5', 'b/4', 'a/4', 'g/4'] },
  { meter: 'C', rhythm: 'q | h qr q | hd q | h q q', pitches: ['e/4', 'g/4', 'a/4', 'b/4', 'a/4', 'g/4', 'f/4', 'e/4'], pickup: true },
  { meter: 'C', rhythm: 'q | q q qr q | hd q | hd q', pitches: ['g/4', 'c/5', 'b/4', 'a/4', 'g/4', 'e/4', 'f/4', 'g/4'], pickup: true },
  { meter: '¢', rhythm: 'h q q | hr h | h h', pitches: ['c/5', 'b/4', 'a/4', 'g/4', 'e/4', 'g/4'] },
  { meter: '¢', rhythm: 'h hr | q q q q | h h', pitches: ['e/4', 'g/4', 'a/4', 'b/4', 'c/5', 'b/4', 'g/4'] },
  { meter: '¢', rhythm: 'q q | h q q | hr h', pitches: ['e/4', 'f/4', 'g/4', 'a/4', 'b/4', 'c/5'], pickup: true },
];

// Which time signature ---------------------------------------------------------------

/** The meters offered for measures drawn without a signature, in this order. */
export const SIGNATURE_CHOICES: readonly Meter[] = ['2/4', '3/4', '4/4', '6/8'];

export interface MeterItem {
  meter: Meter;
  rhythm: string;
  pitches: readonly string[];
  pickup?: boolean;
}

/**
 * What tells 6/8 from 3/4 in a line, each a convention of writing:
 * - in 6/8, three eighths under one beam, or two that cross a quarter
 *   note's middle; a dotted quarter or dotted quarter rest starting on count
 *   4 (in 3/4 it would hide beat 3); a dotted quarter rest anywhere (simple
 *   time takes none); a quarter starting on an even count (2 or 4, an "&"
 *   of 3/4, which would hide the next beat);
 * - in 3/4, two eighths beamed from a beat; a quarter starting on beat 2 (6/8
 *   would hide count 4 under it); a half note; a quarter rest (6/8 writes
 *   silence inside a beat in eighth rests).
 * Measures of other lengths are 2/4 or 4/4 by their length alone.
 */
export function meterCues(line: RhythmLine): { compound: string[]; simple: string[] } {
  const compound: string[] = [];
  const simple: string[] = [];
  const placed = placeEvents(line);
  for (const group of beamGroups(line)) {
    const first = placed[group[0]];
    if (group.length === 3) compound.push('three eighths under one beam');
    else if (first.onsetTicks % Q !== 0) compound.push('a beam across the middle of a quarter');
    else simple.push('two eighths beamed from a beat');
  }
  for (const p of placed) {
    const e = p.event;
    if (e.duration === 'q' && e.dot && isRest(e)) compound.push('a dotted quarter rest');
    else if (e.duration === 'q' && e.dot && p.onsetTicks === 3 * EIGHTH) compound.push('a dotted quarter on count 4');
    else if (e.duration === 'q' && !e.dot && !isRest(e) && p.onsetTicks % Q !== 0) compound.push('a quarter on an even count');
    else if (e.duration === 'q' && !e.dot && !isRest(e) && p.onsetTicks === Q) simple.push('a quarter on beat 2');
    else if (e.duration === 'h' && !e.dot) simple.push('a half note');
    else if (e.duration === 'q' && !e.dot && isRest(e)) simple.push('a quarter rest');
  }
  return { compound: [...new Set(compound)], simple: [...new Set(simple)] };
}

/**
 * "Which time signature goes in the box?": measures with bar lines and a box
 * where the signature goes. Measures of two or four quarter notes are 2/4 or
 * 4/4; measures of three are 3/4 or 6/8, told apart by how the eighths are
 * beamed and where the longer values and rests fall (see meterCues). Most
 * lines are 3/4 or 6/8. A pickup is never the measure to go by: two pickups
 * would read as another meter (two beats of 3/4 as 2/4, three of 4/4 as
 * 3/4). The lines are chosen so that neither their length, the number of
 * values in a measure, dots, eighths nor rests tell the meter.
 */
export const METER_ITEMS: readonly MeterItem[] = [
  { meter: '6/8', rhythm: 'q 8 q 8 | 8 8 8 q 8', pitches: ['e/4', 'f/4', 'g/4', 'e/4', 'a/4', 'g/4', 'f/4', 'e/4', 'd/4'] },
  { meter: '6/8', rhythm: 'q 8 8 8 8 | q 8 8 8 8', pitches: ['c/5', 'b/4', 'a/4', 'g/4', 'f/4', 'e/4', 'f/4', 'g/4', 'a/4', 'b/4'] },
  { meter: '6/8', rhythm: '8 q 8 8 8 | qd qd', pitches: ['g/4', 'a/4', 'b/4', 'a/4', 'g/4', 'e/4', 'c/4'] },
  { meter: '6/8', rhythm: 'qd q 8 | 8 8 8 qd | hd', pitches: ['e/4', 'g/4', 'a/4', 'b/4', 'a/4', 'g/4', 'e/4', 'g/4'] },
  { meter: '6/8', rhythm: 'q 8 q 8 | qd qd', pitches: ['c/4', 'd/4', 'e/4', 'c/4', 'g/4', 'c/4'] },
  { meter: '6/8', rhythm: 'qd qd | qd qdr | hd', pitches: ['e/4', 'g/4', 'a/4', 'b/4'] },
  { meter: '6/8', rhythm: '8 8 8 | qd qd | q 8 qd', pitches: ['d/4', 'e/4', 'f/4', 'g/4', 'e/4', 'c/4', 'd/4', 'c/4'], pickup: true },
  { meter: '3/4', rhythm: 'q 8 8 q | h q', pitches: ['c/4', 'd/4', 'e/4', 'f/4', 'g/4', 'e/4'] },
  { meter: '3/4', rhythm: '8 8 8 8 q | hd', pitches: ['g/4', 'a/4', 'b/4', 'a/4', 'g/4', 'e/4'] },
  { meter: '3/4', rhythm: 'h q | 8 8 q 8 8 | hd', pitches: ['e/4', 'g/4', 'a/4', 'b/4', 'c/5', 'b/4', 'a/4', 'g/4'] },
  { meter: '3/4', rhythm: 'q 8 8 8 8 | h q', pitches: ['c/5', 'b/4', 'a/4', 'g/4', 'f/4', 'e/4', 'd/4'] },
  { meter: '3/4', rhythm: 'h qr | 8 8 8 8 q | hd', pitches: ['g/4', 'a/4', 'b/4', 'a/4', 'g/4', 'f/4', 'e/4'] },
  { meter: '3/4', rhythm: '8 8 q q | h q | q q q | hd', pitches: ['c/4', 'd/4', 'e/4', 'f/4', 'g/4', 'e/4', 'f/4', 'd/4', 'b/3', 'c/4'] },
  { meter: '3/4', rhythm: 'q q | h q | hd', pitches: ['e/4', 'f/4', 'g/4', 'c/5', 'g/4'], pickup: true },
  { meter: '2/4', rhythm: '8 8 8 8 | qd 8 | h', pitches: ['g/4', 'f/4', 'e/4', 'd/4', 'e/4', 'f/4', 'e/4'] },
  { meter: '2/4', rhythm: 'q 8 8 | q q | h', pitches: ['c/4', 'e/4', 'g/4', 'c/5', 'g/4', 'e/4'] },
  { meter: '2/4', rhythm: '8 8 | q q | h', pitches: ['g/4', 'a/4', 'b/4', 'g/4', 'c/5'], pickup: true },
  { meter: '4/4', rhythm: 'q q h | 8 8 q h | w', pitches: ['e/4', 'f/4', 'g/4', 'a/4', 'g/4', 'f/4', 'e/4', 'd/4'] },
  { meter: '4/4', rhythm: 'q 8 8 q q | qd 8 h | w', pitches: ['c/4', 'd/4', 'e/4', 'f/4', 'g/4', 'a/4', 'g/4', 'e/4', 'c/4'] },
  { meter: '4/4', rhythm: 'q q q | h h | w', pitches: ['g/4', 'a/4', 'b/4', 'c/5', 'g/4', 'e/4'], pickup: true },
];

// Counts in 6/8 ------------------------------------------------------------------------

export interface SixItem {
  rhythm: string;
  pitches: readonly string[];
  /** The ringed note, by its place in the line from 1. */
  ring: number;
  pickup?: boolean;
}

/**
 * "On which count of 6/8 does the ringed note start?": the ringed note falls
 * on counts 2 to 6, three times each. Dotted quarters, quarters, eighth rests
 * and dotted quarter rests before it keep counting each value as one count,
 * reading a dot as nothing, or counting the measure like 3/4 from working.
 * Some lines open with a pickup, counted from where it falls.
 */
export const SIX_ITEMS: readonly SixItem[] = [
  // Count 2
  { rhythm: '8r 8 8 qd', pitches: ['e/4', 'f/4', 'g/4'], ring: 2 },
  { rhythm: 'qd qdr | 8r 8 8 qd', pitches: ['c/5', 'g/4', 'a/4', 'b/4'], ring: 4 },
  // Count 3
  { rhythm: 'q 8 qd', pitches: ['g/4', 'a/4', 'b/4'], ring: 2 },
  { rhythm: '8 8r 8 qd', pitches: ['d/4', 'e/4', 'c/4'], ring: 3 },
  // Count 4
  { rhythm: '8 q 8 q', pitches: ['c/4', 'e/4', 'f/4', 'g/4'], ring: 3 },
  { rhythm: 'qdr 8 8 8 | qd qd', pitches: ['g/4', 'a/4', 'b/4', 'c/5', 'g/4'], ring: 2 },
  { rhythm: '8 8 | qd q 8 | hd', pitches: ['e/4', 'f/4', 'g/4', 'a/4', 'b/4', 'g/4'], ring: 4, pickup: true },
  { rhythm: 'q 8 8 8 8 | qdr qd', pitches: ['a/4', 'g/4', 'f/4', 'e/4', 'd/4', 'e/4'], ring: 7 },
  // Count 5
  { rhythm: 'qd 8r q', pitches: ['e/4', 'g/4'], ring: 3 },
  { rhythm: 'qd 8r 8 8 | qd qd', pitches: ['c/4', 'd/4', 'e/4', 'g/4', 'c/5'], ring: 3 },
  { rhythm: '8 | qdr 8 q | qd qd', pitches: ['d/4', 'g/4', 'a/4', 'b/4', 'g/4'], ring: 4, pickup: true },
  { rhythm: '8 8 8 | qd qd | qd qd', pitches: ['g/4', 'a/4', 'b/4', 'c/5', 'e/4', 'g/4', 'c/4'], ring: 2, pickup: true },
  // Count 6
  { rhythm: 'qd q 8', pitches: ['g/4', 'e/4', 'c/4'], ring: 3 },
  { rhythm: 'qdr q 8 | 8 8 8 qd', pitches: ['b/4', 'a/4', 'g/4', 'a/4', 'b/4', 'g/4'], ring: 3 },
  { rhythm: '8 8 8 | qd 8r 8 8', pitches: ['c/4', 'd/4', 'e/4', 'f/4', 'g/4', 'a/4'], ring: 7, pickup: true },
];

/**
 * Misreadings of where a note starts in 6/8, as the count a learner would say,
 * from the values before it in its measure. The first, counting the measure
 * like 3/4, is always offered.
 */
export const sixMisreadings: Record<string, (earlier: PlacedEvent[], target: PlacedEvent) => number> = {
  // Counted like 3/4: the quarter-note beat the note falls in ("1 & 2 & 3 &" over the six eighths).
  'like 3/4': (_, target) => Math.floor(target.onsetTicks / Q) + 1,
  // A pickup counted from 1, as if it were a full measure.
  'a pickup counted from 1': (earlier, target) => 1 + (target.onsetTicks - (earlier[0] ?? target).onsetTicks) / EIGHTH,
  'every value one count': (earlier, target) => countFrom(earlier, target) + earlier.length,
  'dot read as nothing': (earlier, target) => countFrom(earlier, target) + earlier.reduce((sum, p) => sum + (p.event.dot ? (p.lengthTicks * 2) / 3 : p.lengthTicks), 0) / EIGHTH,
  'rests skipped': (earlier, target) => countFrom(earlier, target) + earlier.reduce((sum, p) => sum + (isRest(p.event) ? 0 : p.lengthTicks), 0) / EIGHTH,
  // Counting the two main beats and naming the beat: count 4 read as "2".
  'in two, the beat number': (_, target) => Math.floor(target.onsetTicks / (3 * EIGHTH)) + 1,
};
/** Where counting starts in the target's measure: 1, or a pickup's own first count. */
const countFrom = (earlier: PlacedEvent[], target: PlacedEvent) => (earlier[0] ?? target).onsetTicks / EIGHTH + 1;

/**
 * The window of four neighboring counts (from 1 to 6) for each question of a
 * bank, as the count it starts at: it holds the answer and the 3/4 misreading
 * (the first of `misreadings`) always. Of the windows that do, the bank takes
 * the ones that put the answer in each slot as evenly as can be, then those
 * that show the most of the other misreadings, the first ones (the
 * commonest) weighing most.
 */
export function sixWindows(answers: number[], misreadings: number[][]): number[] {
  const options = answers.map((a, i) => [1, 2, 3].filter(s => s <= a && a <= s + 3 && s <= misreadings[i][0] && misreadings[i][0] <= s + 3));
  options.forEach((o, i) => { if (!o.length) throw new Error(`No window for count ${answers[i]}`); });
  const shown = (i: number, s: number) => {
    const seen = new Set<number>();
    return misreadings[i].reduce((score, m, k) => {
      if (m === answers[i] || m < s || m > s + 3 || seen.has(m)) return score;
      seen.add(m);
      return score + 2 ** (misreadings[i].length - k);
    }, 0);
  };
  let best: { starts: number[]; most: number; shown: number } | undefined;
  const walk = (i: number, starts: number[]) => {
    if (i === answers.length) {
      const used = [0, 0, 0, 0];
      starts.forEach((s, k) => { used[answers[k] - s]++; });
      const most = Math.max(...used);
      const total = starts.reduce((sum, s, k) => sum + shown(k, s), 0);
      if (!best || most < best.most || (most === best.most && total > best.shown)) best = { starts: [...starts], most, shown: total };
      return;
    }
    for (const s of options[i]) walk(i + 1, [...starts, s]);
  };
  walk(0, []);
  return best!.starts;
}

// Wording ------------------------------------------------------------------------------

/** A signature said aloud: "três por quatro", "three-four". */
export function spokenMeter(meter: Meter, language: Language): string {
  const pt = { '2/4': 'dois por quatro', '3/4': 'três por quatro', '4/4': 'quatro por quatro', '6/8': 'seis por oito', C: 'C', '¢': 'C cortado' };
  const en = { '2/4': 'two-four', '3/4': 'three-four', '4/4': 'four-four', '6/8': 'six-eight', C: 'common time', '¢': 'cut time' };
  return (language === 'pt' ? pt : en)[meter];
}

/** What a measure of the meter holds, as a sentence: "In 3/4, each measure adds up to 3 quarter-note beats." */
function measureRule(meter: Meter, language: Language): string {
  const pt = language === 'pt';
  switch (meter) {
    case '2/4': return pt ? 'Em 2/4, cada compasso soma 2 tempos de semínima.' : 'In 2/4, each measure adds up to 2 quarter-note beats.';
    case '3/4': return pt ? 'Em 3/4, cada compasso soma 3 tempos de semínima.' : 'In 3/4, each measure adds up to 3 quarter-note beats.';
    case '4/4': return pt ? 'Em 4/4, cada compasso soma 4 tempos de semínima.' : 'In 4/4, each measure adds up to 4 quarter-note beats.';
    case 'C': return pt ? 'C é o mesmo que 4/4: cada compasso soma 4 tempos de semínima.' : 'C is the same as 4/4: each measure adds up to 4 quarter-note beats.';
    case '¢': return pt
      ? 'C cortado é o 2/2: cada compasso soma 2 tempos de mínima, o mesmo que 4 semínimas, contados em 2.'
      : 'Cut time is 2/2: each measure adds up to 2 half-note beats, the same as 4 quarter notes, counted in 2.';
    case '6/8': return pt
      ? 'Em 6/8, cada compasso soma 6 colcheias, em 2 tempos de semínima pontuada.'
      : 'In 6/8, each measure adds up to 6 eighths, in 2 dotted-quarter beats.';
  }
}

/** A value's length in the meter's beats, for sums: "1 tempo", "meio tempo"; in 6/8 in eighths: "3 colcheias". */
function lengthIn(meter: Meter, ticks: number, language: Language): string {
  if (meter === '6/8') {
    const n = ticks / EIGHTH;
    return language === 'pt' ? `${n} ${n === 1 ? 'colcheia' : 'colcheias'}` : `${n} ${n === 1 ? 'eighth' : 'eighths'}`;
  }
  return beatsText(ticks / METERS[meter].beat, language);
}

/** Each measure summed: "Compasso 1: semínima + mínima = 3 tempos." */
function measureSums(line: RhythmLine, language: Language): string {
  const pt = language === 'pt';
  const placed = placeEvents(line);
  return line.measures.map((_, m) => {
    const events = placed.filter(p => p.measure === m);
    const total = events.reduce((sum, p) => sum + p.lengthTicks, 0);
    const values = events.map(p => valueName(p.event, language)).join(' + ');
    const pickup = line.pickup && m === 0 ? (pt ? ' (anacruse)' : ' (pickup)') : '';
    return `${pt ? 'Compasso' : 'Measure'} ${m + 1}${pickup}: ${values} = ${lengthIn(line.meter, total, language)}.`;
  }).join(' ');
}

/** Where a pickup starts, as counted: "3", "4 e" / "4 &". */
function pickupStart(line: RhythmLine, language: Language): string {
  const first = placeEvents(line)[0];
  const syllable = countSyllable(first.onsetTicks, line.meter, language)!;
  if (/^\d+$/.test(syllable)) return syllable;
  return `${Math.floor(first.onsetTicks / METERS[line.meter].count) + 1} ${syllable}`;
}

// Questions ----------------------------------------------------------------------------

let barsBank: ReturnType<typeof barringBank> | undefined;
/** The bank of barrings, worked out once: for each line, the right barring first, then three wrong ones. */
export const meterBarsBank = () => (barsBank ??= barringBank(BARS_ITEMS.map(item => meterLine(item.meter, item.rhythm, item.pitches, item.pickup))));

/**
 * Where the right barring sits among the four, question by question: each
 * slot as often, in a fixed order, so it is the same in every language and
 * play. The wrong ones keep their order around it.
 */
const ANSWER_SLOTS = [2, 0, 3, 1, 1, 3, 0, 2];

let windows: number[] | undefined;
/** The windows of the 6/8 count questions, worked out once over the bank. */
const sixPlan = () => (windows ??= (() => {
  const lines = SIX_ITEMS.map(item => meterLine('6/8', item.rhythm, item.pitches, item.pickup));
  const targets = SIX_ITEMS.map((item, i) => placeEvents(lines[i])[item.ring - 1]);
  return sixWindows(targets.map(t => t.onsetTicks / EIGHTH + 1), SIX_ITEMS.map((_, i) => {
    const earlier = placeEvents(lines[i]).filter(p => p.measure === targets[i].measure && p.index < targets[i].index);
    return Object.values(sixMisreadings).map(f => f(earlier, targets[i]));
  }));
})());

export function meterQuestions(c: Copy): Question[][] {
  const { text, language } = c;
  const lang: Language = language;
  // The line again with its counts, said for screen readers (they skip parentheses); `openWidth` keeps the open line's width.
  const counted = (line: RhythmLine, { highlight, openWidth }: { highlight?: number; openWidth?: boolean } = {}): QuestionVisual => ({
    kind: 'rhythm', line, tab: false, counts: true, highlight, ...(openWidth ? { openWidth } : {}),
    label: `${describeLine(line, lang, { highlight })} ${text('Contagem escrita embaixo', 'Counts written below')}: ${spokenCounts(line, lang)}.`,
  });

  // Where the bar lines go.
  const bank = meterBarsBank();
  const bars = BARS_ITEMS.map((item, n): Question => {
    const line = meterLine(item.meter, item.rhythm, item.pitches, item.pickup);
    const options = bank[n];
    const slots = [...new Set(options.flatMap(o => o.bars))].sort((a, b) => a - b);
    const drawn: Choice[] = options.map(o => ({
      value: barringKey(o.bars), label: rhythmInWords(line, lang, { bars: o.bars }), notation: line, bars: { at: o.bars, slots },
    }));
    const [right, ...wrong] = drawn;
    const slot = ANSWER_SLOTS[n % ANSWER_SLOTS.length];
    const choices = [...wrong.slice(0, slot), right, ...wrong.slice(slot)];
    // A pickup is what is left at the start when the line is counted back from its last, full measure.
    const left = item.pickup ? lengthIn(item.meter, placeEvents(line).filter(p => p.measure === 0).reduce((sum, p) => sum + p.lengthTicks, 0), lang) : '';
    const pickup = item.pickup ? text(
      `A linha termina num compasso completo: contando de trás para frente, sobra no começo ${left}, uma anacruse, contada a partir do ${pickupStart(line, lang)}.`,
      `The line ends with a full measure: counting back from the end leaves ${left} at the start, a pickup, counted from ${pickupStart(line, lang)}.`,
    ) : '';
    return {
      id: `bars-${METER_CODES[item.meter]}-${rhythmId(item.rhythm)}`,
      prompt: text('Onde ficam as barras de compasso? A linha termina num compasso completo.',
        'Where do the bar lines go? The line ends with a full measure.'),
      answer: {
        kind: 'choice',
        visual: { kind: 'rhythm', line, tab: false, barLines: false, countRoom: true, label: describeLine(line, lang, { bars: false }) },
        choices, correct: right.value,
      },
      ...explainWithCounts(line, lang, [measureRule(item.meter, lang), pickup, measureSums(line, lang)].filter(Boolean).join(' ')),
      feedbackVisual: counted(line, { openWidth: true }),
      sound: meterSound(line),
      // Four drawn barrings to compare, each summed measure by measure.
      timeScale: 2.5,
    };
  });

  // Which time signature.
  const signatureChoices: Choice[] = SIGNATURE_CHOICES.map(meter => ({ value: meter, label: meter, spoken: spokenMeter(meter, lang) }));
  const signatures = METER_ITEMS.map((item): Question => {
    const line = meterLine(item.meter, item.rhythm, item.pitches, item.pickup);
    const quarters = METERS[item.meter].measure / Q;
    const length = text(`Cada compasso completo soma ${quarters} ${quarters === 1 ? 'semínima' : 'semínimas'}`,
      `Each full measure adds up to ${quarters} quarter ${quarters === 1 ? 'note' : 'notes'}`);
    const pickup = item.pickup ? text(' (o primeiro compasso é uma anacruse e não conta)', ' (the first measure is a pickup and does not count)') : '';
    let reason: string;
    if (item.meter === '2/4' || item.meter === '4/4') {
      reason = text(`${length}${pickup}: ${item.meter}.`, `${length}${pickup}: ${item.meter}.`);
    } else {
      const cues = meterCues(line);
      const shown = (item.meter === '6/8' ? cues.compound : cues.simple).map(cue => cueWords(cue, lang));
      reason = item.meter === '6/8'
        ? text(`${length}${pickup}, como 3/4 ou 6/8. Aqui ${listWords(shown, lang)}: dois tempos de três colcheias, 6/8.`,
          `${length}${pickup}, as 3/4 or 6/8 would. Here ${listWords(shown, lang)}: two beats of three eighths, 6/8.`)
        : text(`${length}${pickup}, como 3/4 ou 6/8. Aqui ${listWords(shown, lang)}: três tempos de semínima, 3/4.`,
          `${length}${pickup}, as 3/4 or 6/8 would. Here ${listWords(shown, lang)}: three quarter-note beats, 3/4.`);
    }
    return {
      id: `meter-${rhythmId(item.rhythm)}`,
      prompt: text('Qual fórmula de compasso vai no quadro?', 'Which time signature goes in the box?'),
      answer: {
        kind: 'choice',
        visual: { kind: 'rhythm', line, tab: false, signature: false, countRoom: true, label: describeLine(line, lang, { meter: false, groups: true }) },
        choices: signatureChoices, correct: item.meter,
      },
      ...explainWithCounts(line, lang, reason),
      feedbackVisual: counted(line),
      sound: meterSound(line),
      timeScale: 2,
    };
  });

  // Counts in 6/8.
  const plan = sixPlan();
  const six = SIX_ITEMS.map((item, i): Question => {
    const line = meterLine('6/8', item.rhythm, item.pitches, item.pickup);
    const ring = item.ring - 1;
    const target = placeEvents(line)[ring];
    if (isRest(target.event)) throw new Error(`${item.rhythm}: value ${item.ring} is a rest`);
    const answer = target.onsetTicks / EIGHTH + 1;
    const where = line.measures.length > 1
      ? text(`no ${answer} do compasso ${target.measure + 1}`, `on ${answer} of measure ${target.measure + 1}`)
      : text(`no ${answer}`, `on ${answer}`);
    return {
      id: `six-${rhythmId(item.rhythm)}-${item.ring}`,
      prompt: text('Em que contagem do 6/8 começa a nota circulada?', 'On which count of 6/8 does the ringed note start?'),
      answer: {
        kind: 'choice',
        visual: { kind: 'rhythm', line, tab: false, countRoom: true, highlight: ring, label: describeLine(line, lang, { highlight: ring }) },
        choices: [0, 1, 2, 3].map(k => ({ value: String(plan[i] + k), label: String(plan[i] + k) })),
        correct: String(answer),
      },
      ...explainWithCounts(line, lang, `${measureRule('6/8', lang)} ${walkCounts(line, lang)}`,
        text(`A nota circulada começa ${where}.`, `The ringed note starts ${where}.`)),
      feedbackVisual: counted(line, { highlight: ring }),
      sound: meterSound(line),
      timeScale: 1.5,
    };
  });

  return [bars, signatures, six];
}

/** A cue of meterCues in words, for the explanation. */
function cueWords(cue: string, language: Language): string {
  const pt: Record<string, string> = {
    'three eighths under one beam': 'há três colcheias numa barra só',
    'a beam across the middle of a quarter': 'duas colcheias unidas atravessam o meio de um tempo de semínima',
    'a dotted quarter rest': 'há uma pausa de semínima pontuada',
    'a dotted quarter on count 4': 'uma semínima pontuada começa no 4',
    'a quarter on an even count': 'uma semínima começa numa contagem par, dentro do tempo de três colcheias',
    'two eighths beamed from a beat': 'as colcheias vêm em pares, cada par num tempo',
    'a quarter on beat 2': 'uma semínima começa no tempo 2',
    'a half note': 'há uma mínima',
    'a quarter rest': 'há uma pausa de semínima',
  };
  const en: Record<string, string> = {
    'three eighths under one beam': 'three eighths share one beam',
    'a beam across the middle of a quarter': 'eighths are beamed across the middle of a quarter-note beat',
    'a dotted quarter rest': 'there is a dotted quarter rest',
    'a dotted quarter on count 4': 'a dotted quarter starts on count 4',
    'a quarter on an even count': 'a quarter starts on an even count, inside a beat of three eighths',
    'two eighths beamed from a beat': 'the eighths come in pairs, one pair a beat',
    'a quarter on beat 2': 'a quarter starts on beat 2',
    'a half note': 'there is a half note',
    'a quarter rest': 'there is a quarter rest',
  };
  return (language === 'pt' ? pt : en)[cue];
}

const listWords = (items: string[], language: Language) => (items.length < 2 ? items.join('')
  : `${items.slice(0, -1).join(', ')} ${language === 'pt' ? 'e' : 'and'} ${items[items.length - 1]}`);

/**
 * Each sound and silence of a 6/8 line with the count it starts on and, past
 * one count, how many eighths it lasts: "Semínima pontuada no 1 (3
 * colcheias); colcheia no 4." A pickup is named as such.
 */
export function walkCounts(line: RhythmLine, language: Language): string {
  const pt = language === 'pt';
  const placed = placeEvents(line);
  const parts = line.measures.map((_, m) => placed.filter(p => p.measure === m).map(p => {
    const count = countSyllable(p.onsetTicks, line.meter, language);
    const held = p.lengthTicks > EIGHTH ? ` (${lengthIn(line.meter, p.lengthTicks, language)})` : '';
    return `${valueName(p.event, language)} ${pt ? 'no' : 'on'} ${count}${held}`;
  }).join('; '));
  const capital = (text: string) => text[0].toUpperCase() + text.slice(1);
  if (parts.length === 1) return `${capital(parts[0])}.`;
  return `${parts.map((text, m) => {
    const name = line.pickup && m === 0 ? (pt ? 'Anacruse' : 'Pickup') : `${pt ? 'Compasso' : 'Measure'} ${m + 1}`;
    return `${name}: ${text}`;
  }).join('. ')}.`;
}
