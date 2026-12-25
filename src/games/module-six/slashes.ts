import {
  chordAt, eventsOf, measure as m, onsetsOf, parseSymbol, pitchClassOf, spelledTones, strums, VOICINGS, type Chart, type ChartMeasure, type ChartSign,
} from '../../music/chart';
import { describeChart } from '../../music/describe-chart';
import { soundingMidi } from '../../music/guitar';
import type { SpelledNote } from '../../music/notes';
import { shuffle } from '../../music/theory';
import { isRest, METERS, type NoteEvent, type RhythmEvent } from '../../music/timing';
import { parseChord } from '../../practice/pattern';
import { chordText } from '../../practice/text';
import type { Language } from '../../types';
import { noteKey, type BoardView, type Choice, type Copy, type QuestionVisual, type QuizQuestion } from '../fretboard/model';
import { assignNumberWindows } from '../module-five/counting';

// Topic 7, Chord Symbols and Slashes (docs/ROADMAP.md, Module 6): which chord
// sounds where, how many times a written rhythm is strummed, what a slash
// chord stands on, and what each way of writing a measure asks for. Answers
// come from the chart model.

export const STRUM_TEMPO = 92;

const chart = (...measures: ChartMeasure[]): Chart => ({ meter: '4/4', measures });
const chords = (...symbols: string[]) => chart(...symbols.map(s => m(s)));

export interface ChordItem { id: string; chart: Chart; ring: { measure: number; event: number } }

/**
 * "Which chord do you play at the ringed slash?": a symbol lasts until the
 * next one, over bar lines too, so the ringed slash often has none over it, or
 * stands nearer the next one. Every line has four different chords, which are
 * the four choices. Neither the first or last symbol, nor the nearest, nor the
 * first over the ringed measure answers often.
 */
export const CHORD_ITEMS: readonly ChordItem[] = [
  { id: 'empty', chart: chords('G@1 D@4', 'Em', '', 'C'), ring: { measure: 2, event: 2 } },
  { id: 'push', chart: chords('Am@1 G@4', 'F', 'C', ''), ring: { measure: 0, event: 2 } },
  { id: 'half', chart: chords('C@1 G/B@3', 'Am', '', 'F'), ring: { measure: 0, event: 3 } },
  { id: 'late', chart: chords('Bm', 'D', 'A@3', 'G'), ring: { measure: 2, event: 1 } },
  { id: 'fourth', chart: chords('Em', 'C@1 D@4', 'G', ''), ring: { measure: 1, event: 3 } },
  { id: 'second', chart: chords('Bm@1 A@2', 'G', '', 'D'), ring: { measure: 0, event: 3 } },
  { id: 'anticipated', chart: chords('F', 'C@2', 'Dm', 'G'), ring: { measure: 1, event: 0 } },
  { id: 'held', chart: chords('Dm7', 'G7@1 Am@4', 'Cmaj7', ''), ring: { measure: 3, event: 1 } },
  { id: 'before', chart: chords('E', '', 'A@1 B7@3', 'C#m'), ring: { measure: 1, event: 3 } },
  { id: 'twoEmpty', chart: chords('G@1 Em@3', '', '', 'D@1 C@3'), ring: { measure: 2, event: 3 } },
  { id: 'lastBeat', chart: chords('C', 'Am@3', 'F', 'G@4'), ring: { measure: 3, event: 2 } },
  { id: 'firstHalf', chart: chords('A', 'D@1 E@3', 'F#m', ''), ring: { measure: 1, event: 1 } },
  { id: 'overBar', chart: chords('Em7@1 A7@3', '', 'Dmaj7', 'G'), ring: { measure: 1, event: 0 } },
  { id: 'busy', chart: chords('C@1 D@3 Em@4', 'G', '', 'C'), ring: { measure: 0, event: 2 } },
  { id: 'middle', chart: chords('Gm', 'Bb@1 F@4', 'C', ''), ring: { measure: 1, event: 2 } },
  { id: 'slashChord', chart: chords('D/F#', 'G@3', 'A', 'Bm'), ring: { measure: 1, event: 1 } },
  { id: 'above', chart: chords('F', 'Dm@4', 'Bb', 'C7'), ring: { measure: 1, event: 3 } },
  { id: 'again', chart: chords('A', 'E@3', 'F#m', 'D@1 A@4'), ring: { measure: 3, event: 3 } },
];

export interface StrumItem { id: string; measures: [chord: string, rhythm: string][] }

/**
 * "How many times do you strum?": slashes with stems, where a tie is held, a
 * rest is silent and a half slash is one strum. Neither counting the heads nor
 * the beats answers often.
 */
export const STRUM_ITEMS: readonly StrumItem[] = [
  { id: 'eighths', measures: [['G', 'q q 8 8 q']] },
  { id: 'heldOver', measures: [['Em', 'q 8 8~ 8 8 q']] },
  { id: 'rests', measures: [['Am', 'q qr q qr']] },
  { id: 'dotted', measures: [['C', 'qd 8 h']] },
  { id: 'dottedHeld', measures: [['D', 'qd 8~ h']] },
  { id: 'twoMeasures', measures: [['G@1 C@4', 'h q q~'], ['', 'h h']] },
  { id: 'overBar', measures: [['Am@1 F@4.5', 'q q q 8 8~'], ['', 'h h']] },
  { id: 'offbeats', measures: [['E', '8r 8 8r 8 8r 8 8r 8']] },
  { id: 'restAndHeld', measures: [['A', 'q 8r 8~ q q']] },
  { id: 'heldTwice', measures: [['D@1 G@4.5', 'q 8 8~ 8 8 8 8~'], ['', 'q q h']] },
  { id: 'folk', measures: [['G', 'q 8 8~ 8 8 8 8']] },
  { id: 'silentStart', measures: [['Dm', 'qr q q q'], ['A7', 'h hr']] },
  { id: 'long', measures: [['F', 'w~'], ['G@4', 'hd q']] },
  { id: 'pushed', measures: [['Bm', '8 8 8r 8~ h'], ['G', 'q q hr']] },
  { id: 'sixteenths', measures: [['Em', '8 16 16~ 8 16 16 q q']] },
  { id: 'heldQuarter', measures: [['C@1 Am@4', 'q~ 8 8 q q~'], ['', 'h h']] },
];
export const strumChart = (item: StrumItem): Chart => chart(...item.measures.map(([chord, rhythm]) => m(chord, strums(rhythm))));

/** Every value of a chart, with its measure. */
const valuesOf = (c: Chart): RhythmEvent[] => c.measures.flatMap((_, i) => eventsOf(c, i));
const tiedInto = (events: readonly RhythmEvent[], i: number) => i > 0 && !isRest(events[i - 1]) && !!(events[i - 1] as NoteEvent).tie;

/** How many times a chart's rhythm is strummed: rests are silent and a tie is held. */
export const strumCount = (c: Chart): number => valuesOf(c).filter((event, i, all) => !isRest(event) && !tiedInto(all, i)).length;
/** What misreading a strummed rhythm counts: every head, every value with its rests, every beat, and every beat that is not silent. */
export const STRUM_MISREADINGS: Record<string, (c: Chart) => number> = {
  heads: c => valuesOf(c).filter(event => !isRest(event)).length,
  'heads and rests': c => valuesOf(c).length,
  'ties as rests': c => valuesOf(c).filter((event, i, all) => !isRest(event) && !tiedInto(all, i) && !(event as NoteEvent).tie).length,
  beats: c => c.measures.length * 4,
};

/** "Which is the lowest note?": slash chords among plain ones, so the slash has to be read. */
export const BASS_SYMBOLS = ['C/E', 'D/F#', 'G/B', 'Am/G', 'C/G', 'F/C', 'A/C#', 'E/G#', 'D/A', 'Dm/F', 'Em/B', 'Am/C', 'G', 'Am', 'Dm', 'E7', 'C', 'F#m'] as const;

type Words = readonly [pt: string, en: string];
interface SignItem { id: string; chart: Chart; measure: number; sign: ChartSign; right: Words; wrong: readonly { say: Words; why?: Words }[]; more: Words }

/** "What does the marked part ask you to do?": each way a chord chart writes a measure, against what it is mistaken for. */
export const PART_ITEMS: readonly SignItem[] = [
  {
    id: 'free', chart: chords('G', 'C', 'D', 'G'), measure: 1, sign: 'slashes',
    right: ['Acompanhar com C por quatro tempos, com a levada que combinar com a música', 'Play along on C for four beats, with whatever strum fits the song'],
    wrong: [{ say: ['Bater o C exatamente uma vez por tempo, sempre para baixo', 'Strum C exactly once a beat, always down'], why: ['Sem hastes, as barras só contam os tempos: o ritmo é seu.', 'Without stems the slashes only count the beats: the rhythm is yours.'] },
      { say: ['Tocar quatro notas soltas da escala de C', 'Play any four notes of the C scale'] }, { say: ['Abafar as cordas quatro vezes', 'Strum the muted strings four times'], why: ['Cordas abafadas são escritas com um X.', 'Muted strings are written with an X.'] }],
    more: ['Barras sem haste marcam os tempos e deixam o ritmo com você.', 'Slashes without stems mark the beats and leave the rhythm to you.'],
  },
  {
    id: 'written', chart: chart(m('Am', strums('q 8 8 q q')), m('F'), m('G')), measure: 0, sign: 'strums',
    right: ['Bater o Am exatamente neste ritmo', 'Strum Am in exactly this rhythm'],
    wrong: [{ say: ['Acompanhar com Am no ritmo que quiser', 'Play along on Am in any rhythm you like'], why: ['Com hastes, o ritmo está escrito, como nas notas.', 'With stems the rhythm is written out, as it is for notes.'] },
      { say: ['Tocar o Am nota por nota, neste ritmo', 'Play Am one note at a time in this rhythm'] }, { say: ['Bater o Am quatro vezes, uma por tempo', 'Strum Am four times, once a beat'] }],
    more: ['A haste muda tudo: as barras com haste têm o valor das notas com o mesmo desenho.', 'The stem changes everything: slashes with stems last as long as the notes they look like.'],
  },
  {
    id: 'none', chart: chords('E', 'N.C.', 'A', 'E'), measure: 1, sign: 'chord',
    right: ['Parar os acordes até a próxima cifra', 'Stop the chords until the next symbol'],
    wrong: [{ say: ['Tocar o acorde do compasso anterior de novo', 'Play the chord of the measure before again'], why: ['Para isso basta não escrever cifra nenhuma.', 'For that, writing no symbol at all is enough.'] },
      { say: ['Escolher o acorde que quiser', 'Play any chord you like'] }, { say: ['Tocar o acorde de N, com a nota C no baixo', 'Play an N chord with C in the bass'] }],
    more: ['N.C. é no chord, “sem acorde”: a banda costuma parar ali, ou só a melodia continua.', 'N.C. is “no chord”: the band often stops there, or only the melody goes on.'],
  },
  {
    id: 'bass', chart: chords('C', 'G/B', 'Am', 'F'), measure: 1, sign: 'chord',
    right: ['Tocar G com a nota B no baixo', 'Play G with the note B in the bass'],
    wrong: [{ say: ['Tocar G ou B, à sua escolha', 'Play either G or B'] }, { say: ['Tocar G por dois tempos e B por dois', 'Play G for two beats and B for two'], why: ['Uma troca no meio do compasso tem duas cifras separadas.', 'A change in the middle of a measure has two separate symbols.'] },
      { say: ['Tocar B com a nota G no baixo', 'Play B with the note G in the bass'], why: ['O acorde vem antes da barra; o baixo, depois.', 'The chord comes before the slash, the bass after it.'] }],
    more: ['Aqui o baixo desce de C para B e para A: é para isso que serve a barra.', 'Here the bass walks down from C to B to A: that is what the slash is for.'],
  },
  {
    id: 'percent', chart: chart(m('D'), m('', 'same'), m('A'), m('D')), measure: 1, sign: 'same',
    right: ['Tocar D por mais um compasso', 'Play D for one more measure'],
    wrong: [{ say: ['Ficar em silêncio por um compasso', 'Stay silent for a measure'], why: ['O silêncio de um compasso é uma pausa de semibreve.', 'A silent measure is a whole rest.'] }, { say: ['Tocar metade do compasso anterior', 'Play half of the measure before'] },
      { say: ['Passar direto para o A', 'Go straight on to A'] }],
    more: ['O sinal repete o compasso anterior inteiro, com cifra e ritmo.', 'The sign repeats the whole measure before it, chord and rhythm.'],
  },
  {
    id: 'power', chart: chords('E5', 'G5', 'A5', 'E5'), measure: 1, sign: 'chord',
    right: ['Tocar só a fundamental e a quinta: um power chord', 'Play only the root and the fifth: a power chord'],
    wrong: [{ say: ['Tocar G com o dedo 5', 'Play G with finger 5'] }, { say: ['Tocar G na casa 5', 'Play G at fret 5'], why: ['A cifra não diz onde tocar: o número é um grau do acorde.', 'A symbol does not say where to play: the number is a degree of the chord.'] },
      { say: ['Tocar G com sétima', 'Play G with a seventh'], why: ['A sétima é escrita com 7.', 'A seventh is written with a 7.'] }],
    more: ['Sem a terça, ele não é maior nem menor. É o acorde das guitarras com distorção.', 'Without a third it is neither major nor minor. It is the chord of distorted guitars.'],
  },
  {
    id: 'pushed', chart: chart(m('Em@1 C@4.5', strums('q q q 8 8~')), m('', strums('h h'))), measure: 0, sign: 'chord',
    right: ['Bater o C já no “e” do 4 e deixá-lo soar até o compasso seguinte', 'Strum C already on the “&” of 4, and let it ring into the next measure'],
    wrong: [{ say: ['Esperar o 1 do compasso seguinte para bater o C', 'Wait for 1 of the next measure to strum C'], why: ['A cifra do C está em cima da última batida, antes da barra de compasso: a troca vem com ela.', 'The C stands over the last strum, before the bar line: the change comes with it.'] },
      { say: ['Bater o C no “e” do 4 e de novo no 1', 'Strum C on the “&” of 4 and again on 1'], why: ['A curva junta as duas barras: é uma batida só.', 'The curve joins the two slashes: it is a single strum.'] },
      { say: ['Bater o Em até o fim e deslizar para o C', 'Strum Em to the end and slide to C'] }],
    more: ['É uma antecipação: o acorde novo entra meio tempo antes do compasso dele, e a cifra fica em cima da batida em que ele entra.', 'It is a push, or anticipation: the new chord comes in half a beat before its measure, and its symbol stands over the strum it comes in on.'],
  },
  {
    id: 'twoChords', chart: chords('G', 'C D', 'G', ''), measure: 1, sign: 'chord',
    right: ['Tocar C por dois tempos e D por dois', 'Play C for two beats and D for two'],
    wrong: [{ say: ['Tocar C e D ao mesmo tempo', 'Play C and D at the same time'] }, { say: ['Escolher entre C e D', 'Choose between C and D'] },
      { say: ['Tocar C com a nota D no baixo', 'Play C with the note D in the bass'], why: ['Isso se escreve C/D, numa cifra só.', 'That is written C/D, as one symbol.'] }],
    more: ['Cada cifra fica em cima do tempo em que entra: o D está sobre a terceira barra.', 'Each symbol stands over the beat it comes in on: D is over the third slash.'],
  },
  {
    id: 'empty', chart: chords('Am', '', 'F', 'G'), measure: 1, sign: 'slashes',
    right: ['Continuar com o Am por mais quatro tempos', 'Go on with Am for four more beats'],
    wrong: [{ say: ['Parar os acordes neste compasso', 'Stop the chords for this measure'], why: ['Para parar, a partitura escreve N.C. ou uma pausa.', 'To stop them, a chart writes N.C. or a rest.'] },
      { say: ['Já passar para o F, a próxima cifra escrita', 'Move on to F, the next symbol written'], why: ['O F só entra no tempo em que está escrito.', 'F comes in only on the beat it is written over.'] }, { say: ['Escolher o acorde que quiser', 'Play any chord you like'] }],
    more: ['Sem cifra nova, vale a última.', 'With no new symbol, the last one still holds.'],
  },
  {
    id: 'rest', chart: chart(m('D', strums('q qr h')), m('A', strums('q qr h'))), measure: 0, sign: 'strums',
    right: ['Bater no 1, abafar as cordas no 2 e bater de novo no 3', 'Strum on 1, stop the strings on 2 and strum again on 3'],
    wrong: [{ say: ['Bater no 1, no 2 e no 3', 'Strum on 1, 2 and 3'] }, { say: ['Bater no 1, deixar o acorde soar no 2 e bater de novo no 3', 'Strum on 1, let the chord ring through 2 and strum again on 3'], why: ['Para deixar soar haveria uma ligadura, ou um valor mais longo. A pausa pede silêncio.', 'To let it ring there would be a tie, or a longer value. A rest asks for silence.'] },
      { say: ['Bater no 1 e só voltar no compasso seguinte', 'Strum on 1 and come back in the next measure'] }],
    more: ['O corte do som no 2 faz parte do ritmo, tanto quanto as batidas.', 'Cutting the sound on 2 is as much a part of the rhythm as the strums are.'],
  },
  {
    id: 'hollow', chart: chart(m('C', strums('h q q')), m('G', strums('h h'))), measure: 1, sign: 'strums',
    right: ['Duas batidas, cada uma soando por dois tempos', 'Two strums, each ringing for two beats'],
    wrong: [{ say: ['Duas batidas curtas, uma por tempo', 'Two short strums, one per beat'], why: ['Isso seriam duas barras cheias.', 'Those would be two filled slashes.'] }, { say: ['Quatro batidas, uma por tempo', 'Four strums, one per beat'] },
      { say: ['Duas batidas com as cordas abafadas, uma por tempo', 'Two strums on muted strings, one on each beat'], why: ['Cordas abafadas são escritas com um X.', 'Muted strings are written with an X.'] }],
    more: ['A barra vazada com haste é uma mínima, como a cabeça vazada de uma nota.', 'A hollow slash with a stem is a half note, like the hollow head of a note.'],
  },
  {
    id: 'lastBeat', chart: chords('G', 'C@1 D@4', 'G', ''), measure: 1, sign: 'chord',
    right: ['Tocar C por três tempos e trocar para D no 4', 'Play C for three beats and change to D on 4'],
    wrong: [{ say: ['Tocar C por dois tempos e D por dois', 'Play C for two beats and D for two'], why: ['A cifra do D está sobre a quarta barra, não sobre a terceira.', 'D stands over the fourth slash, not the third.'] },
      { say: ['Tocar C o compasso inteiro e D no compasso seguinte', 'Play C for the whole measure and D in the next one'] }, { say: ['Tocar D por três tempos e C no 4', 'Play D for three beats and C on 4'] }],
    more: ['Conte até a barra que está embaixo da cifra: é ali que a mão troca.', 'Count to the slash under the symbol: that is where the hand changes.'],
  },
  {
    id: 'percentTwo', chart: chart(m('Bm A'), m('', 'same'), m('G'), m('D')), measure: 1, sign: 'same',
    right: ['Tocar Bm por dois tempos e A por dois, de novo', 'Play Bm for two beats and A for two, once more'],
    wrong: [{ say: ['Continuar no A, a última cifra, por mais quatro tempos', 'Stay on A, the last symbol, for four more beats'], why: ['Para continuar no A bastariam barras sem cifra. Este sinal repete o compasso inteiro, com a troca.', 'Slashes with no symbol would be enough for that. This sign repeats the whole measure, with its change.'] },
      { say: ['Tocar só o Bm por quatro tempos', 'Play only Bm for four beats'] }, { say: ['Voltar ao começo da partitura', 'Go back to the start of the chart'], why: ['Quem manda voltar são as barras com dois pontos, ou D.C.', 'What sends you back is a bar line with two dots, or D.C.'] }],
    more: ['O sinal vale pelo compasso anterior inteiro: as duas cifras, cada uma no seu tempo.', 'The sign stands for the whole measure before it: both symbols, each on its beat.'],
  },
  {
    id: 'seventh', chart: chords('Dm7', 'G7', 'Cmaj7', ''), measure: 2, sign: 'chord',
    right: ['Tocar C maior com a sétima maior, a nota B', 'Play C major with its major seventh, the note B'],
    wrong: [{ say: ['Tocar C maior com a sétima menor, a nota B♭', 'Play C major with a minor seventh, the note B♭'], why: ['Isso se escreve C7.', 'That is written C7.'] }, { say: ['Tocar C menor com sétima', 'Play C minor with a seventh'], why: ['O acorde menor é um m minúsculo sozinho: Cm7. O M maiúsculo, ou “maj”, fala da sétima.', 'A minor chord is an m on its own: Cm7. The “maj” here is about the seventh.'] },
      { say: ['Tocar C maior sete vezes', 'Play C major seven times'] }],
    more: ['Você montou este acorde no Módulo 4. Outras partituras o escrevem Cmaj7 ou CΔ.', 'You built this chord in Module 4. Other charts write it C7M or CΔ.'],
  },
];

interface Marks { ringed?: { measure: number; event: number }; ringedSign?: { measure: number; sign: ChartSign } }
const shown = (c: Chart, language: Language, marks: Marks = {}): QuestionVisual => ({ kind: 'chart', chart: c, label: describeChart(c, language, marks), ...marks });
const played = (c: Chart, language: Language, marks: Marks = {}): QuestionVisual => ({ kind: 'chart', chart: c, label: describeChart(c, language, marks), ...marks, tempo: STRUM_TEMPO });

/** A chord on the neck: its notes with their names, the lowest one marked as the root is. */
export function chordBoard(symbol: string, c: Pick<Copy, 'shortSpelled'>): BoardView {
  const tones = [...spelledTones(symbol), parseSymbol(symbol).bass];
  const notes = parseChord(VOICINGS[symbol]);
  const low = notes.reduce((a, b) => (soundingMidi(b) < soundingMidi(a) ? b : a));
  return {
    markers: notes.map(note => ({
      string: note.string, fret: note.fret, tone: note === low ? 'root' : 'accent',
      label: c.shortSpelled(tones.find(tone => pitchClassOf(tone) === soundingMidi(note) % 12)!),
    })),
    stringLabels: 'name', showFretNumbers: true,
  };
}

const other = (items: readonly SpelledNote[], not: readonly SpelledNote[]) => items.filter(item => !not.some(n => pitchClassOf(n) === pitchClassOf(item)));
/** Notes to fill four choices with when a chord has only three: its neighbors on the way down the scale. */
const FILLERS: readonly SpelledNote[] = [{ letter: 'D', accidental: '' }, { letter: 'A', accidental: '' }, { letter: 'B', accidental: '' }, { letter: 'F', accidental: '' }, { letter: 'E', accidental: '' }];

export function slashQuestions(c: Copy): QuizQuestion[][] {
  const { text, language } = c;

  const sounding = CHORD_ITEMS.map((item): QuizQuestion => {
    const { measure, event } = item.ring;
    const onset = onsetsOf(eventsOf(item.chart, measure))[event];
    const right = chordAt(item.chart, measure, onset)!;
    const all = [...new Set(item.chart.measures.flatMap(x => x.chords.map(chord => chord.symbol)))];
    // Where the symbol in force was written.
    let from = measure;
    while (!item.chart.measures[from].chords.some(x => x.symbol === right && (from < measure || (x.beat - 1) * METERS['4/4'].beat <= onset))) from--;
    const beat = item.chart.measures[from].chords.filter(x => x.symbol === right && (from < measure || (x.beat - 1) * METERS['4/4'].beat <= onset)).pop()!.beat;
    const place = from === measure ? text(`no tempo ${beat} deste compasso`, `on beat ${beat} of this measure`) : text(`no tempo ${beat} do compasso ${from + 1}`, `on beat ${beat} of measure ${from + 1}`);
    const name = chordText(right, language);
    return {
      id: `chord-${item.id}`,
      prompt: text('Que acorde você toca na barra circulada?', 'Which chord do you play at the ringed slash?'),
      answer: {
        kind: 'choice', visual: shown(item.chart, language, { ringed: item.ring }),
        choices: shuffle(all.map((symbol): Choice => ({ value: symbol, label: chordText(symbol, language) }))), correct: right,
      },
      explanation: text(`Uma cifra vale até a próxima, mesmo depois da barra de compasso. ${name} entrou ${place}, e nenhuma outra veio antes da barra circulada.`,
        `A chord symbol lasts until the next one, over bar lines too. ${name} came in ${place}, and no other came before the ringed slash.`),
      feedbackVisual: played(item.chart, language, { ringed: item.ring }),
      timeScale: 1.5,
    };
  });

  const charts = STRUM_ITEMS.map(strumChart);
  const counts = charts.map(strumCount);
  const windows = assignNumberWindows(counts, charts.map(x => Object.values(STRUM_MISREADINGS).map(f => f(x))));
  const strummed = STRUM_ITEMS.map((item, i): QuizQuestion => {
    const events = valuesOf(charts[i]);
    const [heads, right] = [STRUM_MISREADINGS.heads(charts[i]), counts[i]];
    const rests = events.filter(isRest).length;
    const held = heads - right;
    const parts = [
      text(`${heads} ${heads === 1 ? 'barra com haste' : 'barras com haste'}`, `${heads} ${heads === 1 ? 'slash with a stem' : 'slashes with stems'}`),
      ...(held ? [text(`${held} ${held === 1 ? 'só continua' : 'só continuam'} a anterior, pela ligadura`, `${held} only ${held === 1 ? 'holds' : 'hold'} the one before, by the tie`)] : []),
      ...(rests ? [text('as pausas são silêncio', 'the rests are silent')] : []),
    ];
    const said = parts.join('; ');
    return {
      id: `strum-${item.id}`,
      prompt: text('Quantas vezes você bate o acorde neste trecho?', 'How many times do you strum in this passage?'),
      answer: {
        kind: 'choice', visual: shown(charts[i], language),
        choices: [0, 1, 2, 3].map(k => windows[i] + k).map(n => ({
          value: String(n), label: String(n),
          ...(n !== right && n === heads && { why: text('Esse é o número de barras: a que vem depois da ligadura não é batida de novo.', 'That is the number of slashes: the one after a tie is not strummed again.') }),
        })),
        correct: String(right),
      },
      explanation: `${said[0].toUpperCase()}${said.slice(1)}. ${text(`${right} ${right === 1 ? 'batida' : 'batidas'}.`, `${right} ${right === 1 ? 'strum' : 'strums'}.`)}`,
      feedbackVisual: played(charts[i], language),
      timeScale: charts[i].measures.length > 1 ? 2 : 1.5,
    };
  });

  const basses = BASS_SYMBOLS.map((symbol): QuizQuestion => {
    const { bass, root } = parseSymbol(symbol);
    const tones = spelledTones(symbol);
    const slash = symbol.includes('/');
    const options = [bass, ...other(tones, [bass]), ...other(FILLERS, [bass, ...tones])].slice(0, 4);
    const name = chordText(symbol, language);
    const [chordName] = name.split('/');
    return {
      id: `bass-${symbol}`,
      prompt: text('Qual é a nota mais grave deste acorde?', 'Which is the lowest note of this chord?'),
      answer: { kind: 'choice', visual: { kind: 'text', text: name, asked: true }, choices: shuffle(options.map(n => ({ value: noteKey(n), label: c.spelled(n) }))), correct: noteKey(bass) },
      explanation: slash
        ? text(`${name} é o acorde ${chordName} com ${c.spelled(bass)} no baixo: antes da barra vem o acorde, depois dela a nota mais grave.`, `${name} is the chord ${chordName} with ${c.spelled(bass)} in the bass: the chord comes before the slash, its lowest note after it.`)
        : text(`Sem barra na cifra, o baixo é a fundamental: ${c.spelled(root)}.`, `With no slash in the symbol, the bass is the root: ${c.spelled(root)}.`),
      reveal: chordBoard(symbol, c),
      sound: { notes: parseChord(VOICINGS[symbol]).map(soundingMidi), spacing: 0.02 },
    };
  });

  const parts = PART_ITEMS.map((item): QuizQuestion => {
    const ringedSign = { measure: item.measure, sign: item.sign };
    return {
      id: `part-${item.id}`,
      prompt: text('O que a parte marcada pede?', 'What does the marked part ask you to do?'),
      answer: {
        kind: 'choice', visual: shown(item.chart, language, { ringedSign }),
        choices: shuffle([{ value: 'right', label: text(...item.right) },
          ...item.wrong.map((w, i): Choice => ({ value: `wrong${i + 1}`, label: text(...w.say), ...(w.why && { why: text(...w.why) }) }))]),
        correct: 'right',
      },
      explanation: text(...item.more),
      feedbackVisual: played(item.chart, language, { ringedSign }),
      timeScale: 2,
    };
  });
  return [sounding, strummed, basses, parts];
}
