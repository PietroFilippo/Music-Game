import { jumpText, measure as m, playOrder, type Chart, type ChartMeasure, type ChartSign, type Jump } from '../../music/chart';
import { describeChart } from '../../music/describe-chart';
import { shuffle } from '../../music/theory';
import type { Language } from '../../types';
import type { Choice, Copy, QuestionVisual, QuizQuestion } from '../fretboard/model';
import { NUMBER_RULES, pickWrong, type Rule } from './choices';

// Topic 8, Repeats and Jumps (docs/ROADMAP.md, Module 6): which measure comes
// next in a chart with repeat signs, endings, D.C., D.S., Fine and Coda. The
// charts are chord charts with slashes, so nothing but the signs is in the
// way. The order comes from the chart model (playOrder), and the wrong ones
// from reading a sign wrongly in that same model.

const same = 'slashes' as const;
const chart = (measures: ChartMeasure[], meter: Chart['meter'] = '4/4'): Chart => ({ meter, measures });
const jump = (to: Jump['to'], until: Jump['until']) => ({ jump: { to, until } });

/** Each chart by its name in question IDs, from a single repeat to a D.C. al Coda after two endings. */
export const ROAD_CHARTS = {
  repeat: chart([m('G', same, { start: true }), m('C'), m('D', same, { end: 2 }), m('G')]),
  fromStart: chart([m('Em'), m('C', same, { end: 2 }), m('G'), m('D')]),
  inner: chart([m('A'), m('D', same, { start: true }), m('E', same, { end: 2 }), m('A')]),
  tail: chart([m('C'), m('Am'), m('F', same, { start: true }), m('G', same, { end: 2 })]),
  twoRepeats: chart([m('G', same, { start: true }), m('D', same, { end: 2 }), m('Em', same, { start: true }), m('C', same, { end: 2 })]),
  thrice: chart([m('Am', same, { start: true }), m('G', same, { end: 3 }), m('F'), m('E7')]),
  endings: chart([m('C', same, { start: true }), m('F'), m('G', same, { ending: [1], end: 2 }), m('C', same, { ending: [2] })]),
  endingsAfter: chart([m('D'), m('G', same, { start: true }), m('A', same, { ending: [1], end: 2 }), m('D', same, { ending: [2] }), m('Bm')]),
  longEndings: chart([
    m('Am', same, { start: true }), m('F', same, { ending: [1] }), m('G', same, { ending: [1], end: 2 }), m('Dm', same, { ending: [2] }), m('E7', same, { ending: [2] }), m('Am')]),
  endingsPercent: chart([m('E', same, { start: true }), m('', 'same'), m('A', same, { ending: [1], end: 2 }), m('B7', same, { ending: [2] }), m('E')]),
  capoFine: chart([m('G'), m('C', same, { fine: true }), m('Em'), m('D', same, jump('start', 'fine'))]),
  capoFineLate: chart([m('Dm'), m('Gm'), m('Dm', same, { fine: true }), m('Bb'), m('A7', same, jump('start', 'fine'))]),
  segnoFine: chart([m('C'), m('Am', same, { segno: true }), m('F', same, { fine: true }), m('Dm'), m('G7', same, jump('segno', 'fine'))]),
  segnoFineFar: chart([m('A'), m('E'), m('D', same, { segno: true }), m('A', same, { fine: true }), m('Bm'), m('E7', same, jump('segno', 'fine'))]),
  capoCoda: chart([m('G'), m('D', same, { toCoda: true }), m('Em'), m('C', same, jump('start', 'coda')), m('C', same, { coda: true }), m('G')]),
  segnoCoda: chart([m('Em'), m('G', same, { segno: true }), m('D', same, { toCoda: true }), m('A'), m('C', same, jump('segno', 'coda')), m('Em', same, { coda: true })]),
  repeatFine: chart([m('A', same, { start: true }), m('D', same, { end: 2, fine: true }), m('F#m'), m('E', same, jump('start', 'fine'))]),
  endingsFine: chart([
    m('D', same, { start: true }), m('G', same, { ending: [1], end: 2 }), m('A', same, { ending: [2], fine: true }), m('Bm'), m('G', same, jump('start', 'fine'))]),
  endingsCoda: chart([
    m('C', same, { start: true }), m('Am', same, { ending: [1], end: 2 }), m('F', same, { ending: [2], toCoda: true }), m('G', same, jump('start', 'coda')), m('C', same, { coda: true })]),
  waltz: chart([m('G', same, { start: true }), m('Em'), m('C', same, { ending: [1], end: 2 }), m('D', same, { ending: [2] }), m('G')], '3/4'),
} satisfies Record<string, Chart>;
export type RoadChartId = keyof typeof ROAD_CHARTS;

/** The measures as they are played, by their numbers. */
export const numbersOf = (c: Chart, options?: { again?: boolean }): number[] => playOrder(c, options).map(p => p.index + 1);

export interface Misreading { order: number[]; why: (c: Pick<Copy, 'text'>) => string }

/** The chart with something changed on every measure. */
const changed = (c: Chart, change: (measure: ChartMeasure) => ChartMeasure): Chart => ({ ...c, measures: c.measures.map(change) });
const without = (...signs: (keyof ChartMeasure)[]) => (measure: ChartMeasure): ChartMeasure => {
  const left = { ...measure };
  for (const sign of signs) delete left[sign];
  return left;
};

/** The orders a reader gets from reading one sign wrongly, the commonest mistakes first; none is the right order, and no two are the same. */
export function misreadOrders(c: Chart): Misreading[] {
  const { measures } = c;
  const has = (sign: keyof ChartMeasure) => measures.some(measure => measure[sign]);
  const all: Misreading[] = [];
  const add = (applies: boolean, order: () => number[], pt: string, en: string) => { if (applies) all.push({ order: order(), why: ({ text }) => text(pt, en) }); };
  const right = numbersOf(c);
  const jumpAt = right.findIndex(n => measures[n - 1].jump);
  const target = () => (measures.find(measure => measure.jump)!.jump!.to === 'start' ? 0 : measures.findIndex(measure => measure.segno));

  add(has('ending'), () => numbersOf(changed(c, without('ending'))),
    'Essa ordem toca as duas chaves em cada passada. Na segunda vez, a chave da 1ª vez é pulada.',
    'That order plays both endings each time through. The second time, the first ending is skipped.');
  add(has('fine'), () => numbersOf(changed(c, measure => ({ ...without('fine')(measure), ...(measure.jump && { jump: { ...measure.jump, until: 'end' as const } }) }))),
    'Essa ordem não para no Fine. Depois do D.C. ou do D.S., a música termina onde está escrito Fine.',
    'That order does not stop at Fine. After the D.C. or D.S., the piece ends where Fine is written.');
  add(has('fine'), () => right.slice(0, right.findIndex(n => measures[n - 1].fine) + 1),
    'Essa ordem para no Fine na primeira vez. O Fine só vale depois do D.C. ou do D.S.',
    'That order stops at Fine the first time. Fine counts only after the D.C. or D.S.');
  add(has('toCoda'), () => {
    // Straight from "To Coda" to the coda the first time by.
    const at = right.findIndex(n => measures[n - 1].toCoda);
    const coda = measures.findIndex(measure => measure.coda);
    return [...right.slice(0, at + 1), ...measures.slice(coda).map((_, i) => coda + i + 1)];
  },
  'Essa ordem pula para a coda na primeira vez. O To Coda só vale depois do D.C. ou do D.S.',
  'That order jumps to the coda the first time. To Coda counts only after the D.C. or D.S.');
  add(has('toCoda'), () => {
    // Back as asked, then past "To Coda" and on to the end of the page; a first ending is still skipped.
    const rest = measures.map((_, i) => i + 1).slice(target()).filter(n => !measures[n - 1].ending?.includes(1));
    return [...right.slice(0, jumpAt + 1), ...rest];
  },
  'Essa ordem passa direto pelo To Coda depois da volta. É ali que se pula para a coda.',
  'That order passes To Coda after going back. That is where you jump to the coda.');
  add(measures.some(measure => measure.jump?.to === 'segno'),
    () => numbersOf(changed(c, measure => (measure.jump ? { ...measure, jump: { ...measure.jump, to: 'start' as const } } : measure))),
    'Essa ordem volta ao começo. D.S. volta ao segno; quem volta ao começo é o D.C.',
    'That order goes back to the start. D.S. goes back to the segno; D.C. is the one that goes to the start.');
  add(has('jump') && has('end'), () => numbersOf(c, { again: true }),
    'Essa ordem repete tudo de novo depois do D.C. Em geral as repetições não são feitas outra vez; quando são, a partitura avisa.',
    'That order takes the repeats again after the D.C. Usually they are not taken again; a chart that wants them says so.');
  add(measures.some((measure, i) => measure.start && i > 0), () => numbersOf(changed(c, without('start'))),
    'Essa ordem não respeita o sinal que abre a repetição. A volta é só até ele.',
    'That order passes over the sign that opens the repeat. You go back only as far as it.');
  add(has('jump'), () => numbersOf(changed(c, without('jump', 'fine', 'toCoda', 'segno', 'coda'))),
    'Essa ordem ignora o D.C. ou o D.S. no fim do compasso.',
    'That order passes over the D.C. or D.S. at the end of its measure.');
  add(true, () => measures.map((_, i) => i + 1),
    'Essa ordem lê os compassos como estão no papel, sem voltar.',
    'That order reads the measures as they stand on the page, without going back.');
  add(has('end'), () => numbersOf(changed(c, measure => (measure.end ? { ...measure, end: measure.end + 1 } : measure))),
    'Essa ordem toca o trecho uma vez a mais. O sinal conta todas as vezes: sem número, são duas ao todo.',
    'That order plays the passage once too often. The sign counts every time through: without a number, twice in all.');
  add(measures.some(measure => (measure.end ?? 0) > 2), () => numbersOf(changed(c, measure => (measure.end ? { ...measure, end: 2 } : measure))),
    'Essa ordem toca o trecho duas vezes. O 3x em cima do sinal pede três ao todo.',
    'That order plays the passage twice. The 3x above the sign asks for three times in all.');
  add(has('end'), () => {
    const [from, to] = [Math.max(0, measures.findIndex(measure => measure.start)), measures.findIndex(measure => measure.end)];
    return measures.flatMap((_, i) => (i >= from && i <= to ? [i + 1, i + 1] : [i + 1]));
  },
  'Essa ordem repete compasso por compasso. A repetição toca o trecho inteiro e depois volta.',
  'That order repeats measure by measure. A repeat plays the whole passage, then goes back.');
  add(has('jump'), () => [...right.slice(0, jumpAt + 1), ...measures.map((_, i) => i + 1).slice(target())],
    'Essa ordem volta e toca tudo outra vez, até o fim da partitura.',
    'That order goes back and plays everything again, to the end of the chart.');

  add(has('fine'), () => right.slice(0, -1),
    'Essa ordem para antes do compasso do Fine. O Fine fica no fim do compasso, que ainda é tocado.',
    'That order stops before the measure with Fine. Fine stands at the end of its measure, which is still played.');
  add(has('toCoda'), () => {
    const at = right.lastIndexOf(measures.findIndex(measure => measure.toCoda) + 1);
    return right.filter((_, i) => i !== at);
  },
  'Essa ordem pula para a coda um compasso antes. O To Coda fica no fim do compasso, que ainda é tocado.',
  'That order jumps to the coda a measure too soon. To Coda stands at the end of its measure, which is still played.');
  add(has('ending'), () => {
    // The endings the wrong way round: each time through takes the other one's.
    const [first, second] = [1, 2].map(n => measures.flatMap((measure, i) => (measure.ending?.includes(n) ? [i + 1] : [])));
    const from = right.findIndex(n => n === first[0]);
    const back = right.findIndex(n => n === second[0]);
    return [...right.slice(0, from), ...second, ...right.slice(from + first.length, back), ...first, ...right.slice(back + second.length)];
  },
  'Essa ordem troca as chaves. A do número 1 é a da primeira vez, e é ela que tem o sinal de repetição.',
  'That order swaps the endings. Number 1 is for the first time, and it is the one with the repeat sign.');
  add(has('end') && !has('jump'), () => {
    const last = measures.map((measure, i) => (measure.end || measure.ending ? i + 1 : 0)).reduce((a, b) => Math.max(a, b));
    return right.slice(0, right.lastIndexOf(last) + 1);
  },
  'Essa ordem para depois da repetição. O que vem depois dela ainda é tocado.',
  'That order stops after the repeat. What comes after it is still played.');
  add(has('jump'), () => right.filter((_, i) => i !== jumpAt),
    'Essa ordem volta um compasso cedo demais. O D.C. ou o D.S. fica no fim do compasso, que ainda é tocado.',
    'That order goes back a measure too soon. D.C. or D.S. stands at the end of its measure, which is still played.');

  const seen = new Set([right.join()]);
  return all.filter(({ order }) => {
    const key = order.join();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

// Rules an order could be guessed by: its length, and how much it is like the others.
const alike = (a: readonly number[], b: readonly number[]) => {
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  return i - Math.abs(a.length - b.length);
};
export const ORDER_RULES: Record<string, Rule<number[]>> = {
  longest: order => order.length,
  shortest: order => -order.length,
  'most like the others': (order, all) => all.reduce((sum, other) => sum + (other === order ? 0 : alike(order, other)), 0),
  'least like the others': (order, all) => -all.reduce((sum, other) => sum + (other === order ? 0 : alike(order, other)), 0),
};

/** Whether a moment of the order comes after the chart's D.C. or D.S. was taken. */
function jumpedBefore(c: Chart, at: number): boolean {
  const order = playOrder(c);
  const jumpAt = order.findIndex(p => c.measures[p.index].jump);
  return jumpAt >= 0 && at > jumpAt;
}

/** Why the measure after one moment of the order is the one it is, as a sentence without its capital and full stop. */
function turn(c: Chart, at: number, { text }: Pick<Copy, 'text'>): string {
  const order = playOrder(c);
  const { measures } = c;
  const here = measures[order[at].index];
  const next = order[at + 1];
  const jumped = jumpedBefore(c, at);
  if (!next) return jumped && here.fine ? text('depois da volta, a música para no Fine', 'after going back, the piece stops at Fine') : text('é o último compasso, e nada manda voltar', 'it is the last measure, and nothing sends you back');
  const to = next.index + 1;
  if (here.jump && !jumped) {
    return here.jump.to === 'start' ? text(`${jumpText(here.jump)} manda voltar ao começo`, `${jumpText(here.jump)} sends you back to the start`)
      : text(`${jumpText(here.jump)} manda voltar ao segno, no compasso ${to}`, `${jumpText(here.jump)} sends you back to the segno, at measure ${to}`);
  }
  if (jumped && here.toCoda) return text(`depois da volta, o To Coda manda pular para a coda, no compasso ${to}`, `after going back, To Coda sends you to the coda, at measure ${to}`);
  if (here.end && next.index <= order[at].index) return text(`o sinal de repetição manda voltar ao compasso ${to}`, `the repeat sign sends you back to measure ${to}`);
  if (measures[next.index].ending && !here.ending) {
    if (next.index === order[at].index + 1) return text(`na primeira passada você entra na chave da 1ª vez, no compasso ${to}`, `the first time through, you go into the first ending, at measure ${to}`);
    return jumped
      ? text(`depois da volta não se repete: você vai direto para a última chave, no compasso ${to}`, `after going back no repeat is taken: you go straight to the last ending, at measure ${to}`)
      : text(`desta vez a chave da 1ª vez é pulada, e você vai para a da 2ª, no compasso ${to}`, `this time the first ending is skipped, and you go to the second, at measure ${to}`);
  }
  if (here.fine && !jumped) return text(`o Fine só vale depois do D.C. ou do D.S., então você segue para o compasso ${to}`, `Fine counts only after the D.C. or D.S., so you go on to measure ${to}`);
  if (here.toCoda) return text(`o To Coda só vale depois do D.C. ou do D.S., então você segue para o compasso ${to}`, `To Coda counts only after the D.C. or D.S., so you go on to measure ${to}`);
  if (here.end) {
    return jumped ? text(`depois da volta não se repete, então você segue para o compasso ${to}`, `after going back no repeat is taken, so you go on to measure ${to}`)
      : text(`o trecho já foi repetido, então você segue para o compasso ${to}`, `the passage has been repeated, so you go on to measure ${to}`);
  }
  return text(`nada manda sair daqui, então você segue para o compasso ${to}`, `nothing sends you elsewhere, so you go on to measure ${to}`);
}

const sentence = (words: string) => `${words[0].toUpperCase()}${words.slice(1)}.`;

/** Why the measure after one moment of the order is the one it is. */
export const tellNext = (c: Chart, at: number, copy: Pick<Copy, 'text'>): string => sentence(turn(c, at, copy));

/** How a chart is played, told from sign to sign: "Measures 1 to 3; the repeat sign sends you back to measure 1; …". */
export function tellOrder(c: Chart, copy: Pick<Copy, 'text'>): string {
  const { text } = copy;
  const order = playOrder(c);
  const parts: string[] = [];
  let from = 0;
  order.forEach(({ index }, i) => {
    const next = order[i + 1];
    // A single measure repeated comes back to itself.
    if (next && next.index === index + 1) return;
    const [a, b] = [order[from].index + 1, index + 1];
    parts.push(a === b ? text(`compasso ${a}`, `measure ${a}`) : text(`compassos ${a} a ${b}`, `measures ${a} to ${b}`));
    if (next || (jumpedBefore(c, i) && c.measures[index].fine)) parts.push(turn(c, i, copy));
    from = i + 1;
  });
  return sentence(parts.join('; '));
}

const say = (order: readonly number[]) => order.join(', ');
const orderChoice = (order: readonly number[], why?: string): Choice => ({ value: order.join('.'), label: order.join(' '), spoken: say(order), ...(why && { why }) });

/** Charts are played a little fast, so that a whole order is heard in about half a minute. */
export const ROAD_TEMPO = 138;

interface Marks { marked?: number; ringedSign?: { measure: number; sign: ChartSign } }
const chartVisual = (c: Chart, language: Language, marks: Marks = {}): QuestionVisual => ({ kind: 'chart', chart: c, label: describeChart(c, language, marks), ...marks });
/** The chart again after answering: with Listen, and the order it is played in under it. */
const playedVisual = (c: Chart, language: Language, marks: Marks = {}): QuestionVisual => ({
  kind: 'chart', chart: c, label: describeChart(c, language, marks), ...marks, tempo: ROAD_TEMPO, order: true,
});

/** The moments a sign decides what comes next: closing repeats, endings, Fine, To Coda and jumps, each time they are reached. */
export function crossings(c: Chart): { at: number; time: number }[] {
  const order = playOrder(c);
  return order.flatMap(({ index }, at) => {
    const { end, fine, toCoda, jump: goes, ending } = c.measures[index];
    const beforeEndings = !!c.measures[index + 1]?.ending && !ending;
    if (!end && !fine && !toCoda && !goes && !beforeEndings) return [];
    return [{ at, time: order.slice(0, at + 1).filter(p => p.index === index).length }];
  });
}

/** The choice for a piece that ends. */
const END = 'end';

type Words = readonly [pt: string, en: string];
export interface SignItem { id: string; chart: RoadChartId; measure: number; sign: ChartSign; right: Words; wrong: readonly [Words, Words, Words]; more: Words }

/** "What does the ringed sign tell you to do?": each sign on a chart that needs it, against what it is mistaken for. */
export const SIGN_ITEMS: readonly SignItem[] = [
  {
    id: 'close', chart: 'inner', measure: 2, sign: 'end',
    right: ['Voltar ao sinal que abre a repetição e tocar o trecho de novo', 'Go back to the sign that opens the repeat and play the passage again'],
    wrong: [['Voltar ao primeiro compasso da partitura e tocar tudo de novo desde lá', 'Go back to the first measure of the chart and play it all again from there'], ['Tocar só este compasso de novo', 'Play only this measure again'],
      ['Parar: a música acaba aqui', 'Stop: the piece ends here']],
    more: ['Os dois pontos olham para o trecho repetido. Sem um sinal que abra a repetição, a volta é ao começo.', 'The two dots face the passage to repeat. With no opening sign, you go back to the start.'],
  },
  {
    id: 'open', chart: 'inner', measure: 1, sign: 'start',
    right: ['Marcar o ponto para onde a repetição volta', 'Mark the place the repeat comes back to'],
    wrong: [['Tocar este compasso duas vezes antes de seguir', 'Play this measure twice before going on'], ['Pular para o fim da repetição', 'Jump to the end of the repeat'],
      ['Voltar daqui para o começo da partitura', 'Go back from here to the start of the chart']],
    more: ['Na primeira passada ele não muda nada: é a volta que para nele.', 'It changes nothing the first time by: it is where the way back stops.'],
  },
  {
    id: 'first', chart: 'endings', measure: 2, sign: 'ending',
    right: ['Tocar este compasso só na primeira vez', 'Play this measure only the first time'],
    wrong: [['Tocar este compasso em todas as vezes', 'Play this measure every time through'], ['Começar a música por este compasso', 'Start the piece with this measure'], ['Tocar este compasso com o dedo 1', 'Play this measure with finger 1']],
    more: ['O número da chave diz em que vez ela é tocada.', 'The bracket’s number says which time through it is played.'],
  },
  {
    id: 'second', chart: 'endings', measure: 3, sign: 'ending',
    right: ['Na segunda vez, vir direto para cá, sem tocar a chave da 1ª vez', 'The second time, come straight here, without playing the first ending'],
    wrong: [['Tocar este compasso duas vezes seguidas', 'Play this measure twice in a row'], ['Na segunda vez, tocar a chave da 1ª vez e, logo depois dela, esta', 'The second time, play the first ending and then, right after it, this one'],
      ['Voltar daqui para o começo da repetição', 'Go back from here to the start of the repeat']],
    more: ['As chaves são finais diferentes do mesmo trecho.', 'The brackets are different endings of the same passage.'],
  },
  {
    id: 'percent', chart: 'endingsPercent', measure: 1, sign: 'same',
    right: ['Tocar de novo o que está no compasso anterior', 'Play again what the measure before says'],
    wrong: [['Ficar em silêncio por um compasso', 'Stay silent for a measure'], ['Voltar ao sinal que abre a repetição', 'Go back to the sign that opens the repeat'], ['Tocar o acorde uma vez e deixar soar o compasso inteiro', 'Strum the chord once and let it ring for the whole measure']],
    more: ['Ele vale um compasso inteiro, contado como os outros.', 'It stands for a whole measure, counted like the others.'],
  },
  {
    id: 'capo', chart: 'capoFine', measure: 3, sign: 'jump',
    right: ['Voltar ao começo e parar onde está escrito Fine', 'Go back to the start and stop where Fine is written'],
    wrong: [['Voltar ao começo e tocar tudo de novo, até o último compasso', 'Go back to the start and play it all again, to the last measure'], ['Pular direto para o compasso do Fine e parar', 'Jump straight to the measure with Fine and stop'],
      ['Voltar ao segno e parar onde está escrito Fine', 'Go back to the segno and stop where Fine is written']],
    more: ['D.C. é da capo, “do começo” em italiano; al Fine é “até o fim”.', 'D.C. is da capo, Italian for “from the top”; al Fine is “to the end”.'],
  },
  {
    id: 'fine', chart: 'segnoFine', measure: 2, sign: 'fine',
    right: ['Parar aqui, mas só depois do D.S.', 'Stop here, but only after the D.S.'],
    wrong: [['Parar aqui na primeira vez que chegar', 'Stop here the first time you reach it'], ['Tocar este compasso bem baixinho', 'Play this measure very softly'], ['Voltar daqui para o segno', 'Go back from here to the segno']],
    more: ['Fine quer dizer “fim”. Na primeira passada você segue adiante.', 'Fine means “end”. The first time by, you go on.'],
  },
  {
    id: 'segno', chart: 'segnoFine', measure: 1, sign: 'segno',
    right: ['Marcar o ponto para onde o D.S. volta', 'Mark the place D.S. goes back to'],
    wrong: [['Marcar o ponto para onde o D.C. volta', 'Mark the place D.C. goes back to'], ['Tocar este compasso duas vezes seguidas', 'Play this measure twice in a row'], ['Pular daqui para a coda', 'Jump from here to the coda']],
    more: ['É o segno, “sinal” em italiano. Sozinho ele não muda nada: quem manda voltar é o D.S., dal segno.', 'It is the segno, Italian for “sign”. On its own it changes nothing: D.S., dal segno, is what sends you back.'],
  },
  {
    id: 'dalSegno', chart: 'segnoCoda', measure: 4, sign: 'jump',
    right: ['Voltar ao segno e, no To Coda, pular para a coda', 'Go back to the segno and, at To Coda, jump to the coda'],
    wrong: [['Pular daqui direto para a coda', 'Jump straight from here to the coda'], ['Voltar ao começo e, no To Coda, pular para a coda', 'Go back to the start and, at To Coda, jump to the coda'],
      ['Voltar ao segno e tocar até o fim da página, sem pular', 'Go back to the segno and play to the end of the page without jumping']],
    more: ['São duas instruções: D.S. diz para onde voltar, al Coda diz como terminar.', 'It is two instructions: D.S. says where to go back to, al Coda how to end.'],
  },
  {
    id: 'toCoda', chart: 'capoCoda', measure: 1, sign: 'toCoda',
    right: ['Depois do D.C., pular daqui para a coda', 'After the D.C., jump from here to the coda'],
    wrong: [['Pular daqui para a coda na primeira vez', 'Jump from here to the coda the first time'], ['Voltar daqui para o começo', 'Go back from here to the start'], ['Depois do D.C., parar aqui', 'After the D.C., stop here']],
    more: ['Na primeira vez você passa direto. Muitas partituras escrevem aqui só o símbolo da coda, sem “To”.', 'The first time by, you play on. Many charts print only the coda sign here, without “To”.'],
  },
  {
    id: 'coda', chart: 'segnoCoda', measure: 5, sign: 'coda',
    right: ['Marcar o trecho final, aonde se chega pulando do To Coda', 'Mark the closing section, reached by the jump from To Coda'],
    wrong: [['Marcar um trecho que se toca em todas as passadas, desde a primeira', 'Mark a section that is played every time through, from the first'], ['Marcar o ponto para onde o D.S. volta', 'Mark the place D.S. goes back to'], ['Marcar o compasso em que o Fine manda parar', 'Mark the measure where Fine tells you to stop']],
    more: ['Coda é “cauda” em italiano: o fim da música, escrito à parte.', 'Coda is Italian for “tail”: the end of the piece, written apart.'],
  },
  {
    id: 'three', chart: 'thrice', measure: 1, sign: 'end',
    right: ['Tocar o trecho três vezes ao todo', 'Play the passage three times in all'],
    wrong: [['Tocar o trecho e depois repetir mais três vezes', 'Play the passage, then repeat it three more times'], ['Tocar o trecho duas vezes ao todo', 'Play the passage twice in all'], ['Tocar só este compasso três vezes', 'Play only this measure three times']],
    more: ['3x conta todas as vezes. Sem número, a repetição são duas vezes ao todo.', '3x counts every time through. Without a number, a repeat means twice in all.'],
  },
];

/** The lengths of the misread orders, and the numbers beside the right one. */
export function misreadTotals(right: readonly number[], misread: readonly Misreading[]): number[] {
  const lengths = misread.map(o => o.order.length);
  return [...new Set([...lengths, right.length + 1, right.length - 1, right.length + 2])].filter(n => n !== right.length && n > 0);
}

let banks: { orders: number[][]; totals: number[][] } | undefined;
/** The wrong orders (by their places among the misreadings) and totals offered for each chart, settled once over the bank. */
function wrongBank() {
  if (banks) return banks;
  const all = Object.values(ROAD_CHARTS).map(c => ({ right: numbersOf(c), misread: misreadOrders(c) }));
  const orders = pickWrong(all.map(({ right, misread }) => ({ right, wrong: misread.map(o => o.order) })), Object.values(ORDER_RULES));
  const wrong = all.map(({ right, misread }) => misreadTotals(right, misread));
  const totals = pickWrong(all.map(({ right }, i) => ({ right: right.length, wrong: wrong[i] })), Object.values(NUMBER_RULES)).map((picked, i) => picked.map(k => wrong[i][k]));
  return (banks = { orders, totals });
}

/**
 * "Which measure comes next?": the framed measure has just been played for a
 * given time, and a sign decides. The choices are where the chart's signs
 * could send a reader, and the end of the piece where it might be.
 */
export function nextQuestion(c: Copy, id: string, road: Chart, { at, time }: { at: number; time: number }, tempo: number): QuizQuestion {
  const { text, language } = c;
  const order = playOrder(road);
  const here = order[at].index;
  const { measures } = road;
  const right = order[at + 1] ? String(order[at + 1].index + 1) : END;
  // Where each sign could send a reader: on, back to the start, to the repeat, the segno or the coda, into an ending; then the neighbors.
  const candidates = [here + 1, 0, measures.findIndex(x => x.start), measures.findIndex(x => x.segno), measures.findIndex(x => x.coda),
    ...measures.flatMap((x, i) => (x.ending ? [i] : [])), here + 2, here, here - 1, ...measures.keys()];
  const others = [...new Set(candidates.filter(i => i >= 0 && i < measures.length).map(i => String(i + 1)))].filter(n => n !== right);
  const mayEnd = !!measures[here].fine || here === measures.length - 1;
  const offered = right !== END && mayEnd ? [...others.slice(0, 2), END] : others.slice(0, 3);
  const nth = text(`pela ${time}ª vez`, `for the ${time}${['st', 'nd', 'rd'][time - 1] ?? 'th'} time`);
  const place = (value: string) => (value === END ? measures.length + 1 : Number(value));
  const told = tellNext(road, at, c);
  const whole = text('A ordem inteira:', 'The whole order:');
  const marks = { marked: here };
  return {
    id: `next-${id}-${here + 1}.${time}`,
    prompt: text(`Você acaba de tocar o compasso com a moldura ${nth}. Qual vem agora?`, `You have just played the framed measure ${nth}. Which one comes next?`),
    answer: {
      kind: 'choice', visual: chartVisual(road, language, marks),
      choices: [right, ...offered].sort((a, b) => place(a) - place(b))
        .map(value => ({ value, label: value === END ? text('Nenhum: a música acaba', 'None: the piece ends') : text(`Compasso ${value}`, `Measure ${value}`) })),
      correct: right,
    },
    explanation: `${told} ${whole} ${numbersOf(road).join(' ')}.`,
    explanationSpoken: `${told} ${whole} ${say(numbersOf(road))}.`,
    feedbackVisual: { kind: 'chart', chart: road, label: describeChart(road, language, marks), ...marks, tempo, order: true },
    timeScale: 2.5,
  };
}

export function repeatQuestions(c: Copy): QuizQuestion[][] {
  const { text, language } = c;
  const charts = Object.entries(ROAD_CHARTS) as [RoadChartId, Chart][];
  const bank = wrongBank();

  const orders = charts.map(([id, road], i): QuizQuestion => {
    const right = orderChoice(numbersOf(road));
    const misread = misreadOrders(road);
    return {
      id: `order-${id}`,
      prompt: text('Em que ordem os compassos são tocados?', 'In what order are the measures played?'),
      answer: {
        kind: 'choice', visual: chartVisual(road, language),
        choices: shuffle([right, ...bank.orders[i].map(k => orderChoice(misread[k].order, misread[k].why(c)))]), correct: right.value,
      },
      explanation: tellOrder(road, c),
      feedbackVisual: playedVisual(road, language),
      timeScale: 3,
    };
  });

  const totals = charts.map(([id, road], i): QuizQuestion => {
    const right = numbersOf(road).length;
    const misread = misreadOrders(road);
    return {
      id: `total-${id}`,
      prompt: text('Quantos compassos você toca ao todo, com as repetições e os saltos?', 'How many measures do you play in all, repeats and jumps included?'),
      answer: {
        kind: 'choice', visual: chartVisual(road, language),
        choices: [right, ...bank.totals[i]].sort((a, b) => a - b).map((n): Choice => {
          const why = n === right ? undefined : misread.find(o => o.order.length === n)?.why(c);
          return { value: String(n), label: String(n), ...(why && { why }) };
        }),
        correct: String(right),
      },
      explanation: `${tellOrder(road, c)} ${text(`São ${right} compassos.`, `That makes ${right} measures.`)}`,
      feedbackVisual: playedVisual(road, language),
      timeScale: 3,
    };
  });

  const nexts = charts.flatMap(([id, road]) => crossings(road).map(crossing => nextQuestion(c, id, road, crossing, ROAD_TEMPO)));

  const signs = SIGN_ITEMS.map((item): QuizQuestion => {
    const road = ROAD_CHARTS[item.chart];
    const ringedSign = { measure: item.measure, sign: item.sign };
    const told = tellOrder(road, c);
    return {
      id: `sign-${item.id}`,
      prompt: text('O que o sinal marcado manda fazer?', 'What does the marked sign tell you to do?'),
      answer: {
        kind: 'choice', visual: chartVisual(road, language, { ringedSign }),
        choices: shuffle([{ value: 'right', label: text(...item.right) }, ...item.wrong.map((w, i) => ({ value: `wrong${i + 1}`, label: text(...w) }))]), correct: 'right',
      },
      explanation: `${text(...item.more)} ${text('Aqui:', 'Here:')} ${told[0].toLowerCase()}${told.slice(1)}`,
      feedbackVisual: playedVisual(road, language, { ringedSign }),
      timeScale: 2.5,
    };
  });
  return [orders, totals, nexts, signs];
}
