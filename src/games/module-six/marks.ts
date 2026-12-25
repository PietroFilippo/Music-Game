import { shuffle } from '../../music/theory';
import { hearingSeconds, isPlayed, type PatternEvent } from '../../practice/pattern';
import type { Language } from '../../types';
import type { Choice, Copy, QuizQuestion } from '../fretboard/model';
import { capital } from '../module-five/common';
import { atCount } from '../module-five/counting';
import { balancedWrongs, type ChoiceRule } from './choices';
import { chart, eventsOf, listed, MARKED_TEMPO, markedLine, markedSound, type MarkedLine } from './marked';

// Topic 3, Accents, Staccato and Muting (docs/ROADMAP.md, Module 6). Three
// question types: how a ringed note's mark says to play it, which notes of a
// line are played one way, and which marks were heard. The answers come from
// the lines' own data.

/** The marks of this topic, by what they are in a pattern. */
export type Mark = 'accent' | 'short' | 'tenuto' | 'palm' | 'dead' | 'rings';
export const MARKS: readonly Mark[] = ['accent', 'short', 'tenuto', 'palm', 'dead', 'rings'];

export const hasMark = (event: PatternEvent, mark: Mark): boolean => (mark === 'dead' ? event.notes.some(n => n.dead) : !!event[mark]);
/** The marks on one event. */
export const marksOn = (event: PatternEvent): Mark[] => MARKS.filter(mark => hasMark(event, mark));

// What the ringed note's mark asks for ---------------------------------------------

/** What a learner may think a mark asks for: what each mark does, and three readings that no mark here has. */
export type Ask = Mark | 'quieter' | 'longer' | 'silence';

/** Lines with several marks and the notes to ring, from 1: each ringed note has one mark. */
export const MARK_LINES: readonly (MarkedLine & { rings: readonly number[] })[] = [
  { ...markedLine('riff', ['8*6 q', '5/0_ 5/0_ 4/2> 5/0_ 5/0_ 4/3> 4/2-']), rings: [3, 2, 7] },
  { ...markedLine('funk', ['8 16 16 8 8 q qr', '3/7. 3/x 3/x 2/5> 3/7 3/5.']), rings: [1, 2, 4] },
  { ...markedLine('ballad', ['8*4 q q', '5/3& 4/2& 3/0& 2/1& 3/2. 2/1-']), rings: [2, 5, 6] },
  { ...markedLine('blues', ['q 8 8 q q', '4/7- 3/5 3/7 2/5. 4/7>']), rings: [1, 4, 5] },
  { ...markedLine('punk', ['8*4 q q', '6/3_*4 5/5> 5/x']), rings: [3, 5, 6] },
  { ...markedLine('folk', ['q 8*4 q', '6/3> 4/0& 3/0& 2/3& 3/0& 1/3.']), rings: [4, 6] },
  { ...markedLine('groove', ['8*6 q', '6/3 6/x 6/5> 6/3 6/x 6/5. 6/3-']), rings: [2, 7] },
  { ...markedLine('gallop', ['8 16 16 8 16 16 q q', '6/0_*6 6/3> 6/2-']), rings: [5] },
  { ...markedLine('chord', ['8*4 h', '4/0& 3/2& 2/3& 1/2& 2/3-']), rings: [1] },
];

/** The wrong choices, in turn, for the notes with each mark: the readings nearest to it, none of which could also be right. */
const WRONG_ASKS: Record<Mark, readonly (readonly [Ask, Ask, Ask])[]> = {
  // A > looks like a short "getting softer".
  accent: [['quieter', 'tenuto', 'short'], ['quieter', 'palm', 'rings'], ['longer', 'short', 'dead'], ['quieter', 'tenuto', 'dead']],
  // A dot by the head is taken for the dot after it, which makes a note longer.
  short: [['longer', 'accent', 'tenuto'], ['quieter', 'accent', 'dead'], ['longer', 'tenuto', 'dead'], ['silence', 'accent', 'tenuto']],
  tenuto: [['short', 'accent', 'rings'], ['longer', 'short', 'accent'], ['short', 'palm', 'quieter'], ['short', 'rings', 'longer']],
  // Muting with the palm and with the fretting fingers are taken for each other. A palm-muted note is short too, so "short" is not offered.
  palm: [['dead', 'rings', 'accent'], ['silence', 'dead', 'tenuto'], ['dead', 'accent', 'rings']],
  // In a chord diagram an x says not to play the string.
  dead: [['silence', 'palm', 'accent'], ['silence', 'palm', 'rings'], ['palm', 'silence', 'tenuto']],
  rings: [['tenuto', 'short', 'palm'], ['tenuto', 'short', 'accent'], ['tenuto', 'palm', 'quieter']],
};

const askText = ({ text }: Copy): Record<Ask, string> => ({
  accent: text('Palhetar com mais força que as notas em volta', 'Pick it harder than the notes around it'),
  short: text('Parar o som antes do fim do valor', 'Stop the sound before its time is up'),
  tenuto: text('Segurar o som até o fim do valor', 'Hold the sound to the end of its time'),
  palm: text('Palhetar com o lado da mão encostado junto da ponte', 'Pick with the side of the hand resting by the bridge'),
  dead: text('Palhetar com os dedos só encostados na corda', 'Pick with the fretting fingers only touching the string'),
  rings: text('Deixar soando por cima das notas seguintes', 'Let it go on sounding over the next notes'),
  quieter: text('Palhetar mais fraco que as notas em volta', 'Pick it softer than the notes around it'),
  longer: text('Aumentar a duração em metade', 'Make it longer by half its value'),
  silence: text('Não tocar: deixar um silêncio ali', 'Leave it out: a silence goes there'),
});

/** What the sign of each reading really looks like, for who picked it. */
function whyNot({ text }: Copy, right: Mark, picked: Ask): string {
  switch (picked) {
    case 'accent': return text('Quem pede mais força é o sinal > junto da nota.', 'What asks for more force is a > sign by the note.');
    case 'short': return text('Quem corta a nota é um ponto em cima ou embaixo da cabeça.', 'What cuts a note short is a dot above or below the head.');
    case 'tenuto': return text('Quem pede para segurar até o fim é um traço curto junto da cabeça.', 'What asks you to hold it to the end is a short dash by the head.');
    case 'palm': return text('A palma na ponte é pedida por “P.M.”, com uma linha tracejada até a última nota.', 'The palm by the bridge is asked for by “P.M.”, with a dashed line to the last note.');
    case 'dead': return text('A corda só encostada é escrita com um x no lugar do número.', 'A string that is only touched is written with an x in place of the number.');
    case 'rings': return text('Para deixar soando, a partitura escreve “let ring”.', 'To let notes sound on, a chart writes “let ring”.');
    case 'quieter': return right === 'accent'
      ? text(
        'O sinal que pede para ir diminuindo o volume também abre para a esquerda, mas é comprido e passa por baixo de várias notas. Este, pequeno e junto de uma nota só, é um acento.',
        'The sign for getting gradually softer opens to the left too, but it is long and runs under several notes. This small one, by a single note, is an accent.',
      )
      : text('Volume mais baixo é escrito com letras, como p (piano), ou com um sinal comprido embaixo de várias notas.', 'Playing softer is written with letters, such as p (piano), or with a long sign under several notes.');
    case 'longer': return right === 'short'
      ? text('O ponto que aumenta a duração fica à direita da cabeça da nota. Em cima ou embaixo dela, ele corta o som.', 'The dot that makes a note longer sits to the right of the head. Above or below it, a dot cuts the sound short.')
      : text('Quem aumenta a duração em metade é um ponto à direita da cabeça da nota.', 'What makes a note longer by half its value is a dot to the right of the head.');
    case 'silence': return right === 'dead'
      ? text(
        'No diagrama de um acorde, o x em cima de uma corda diz para não tocá-la. No meio de uma linha, o x é tocado: ele marca um som abafado.',
        'In a chord diagram, an x over a string says not to play it. In a line of music the x is played: it marks a muted sound.',
      )
      : text('O silêncio é escrito com uma pausa.', 'A silence is written with a rest.');
  }
}

/** The sign, both hands and the sound, for the explanation. */
const markText = ({ text }: Copy): Record<Mark, string> => ({
  accent: text(
    'O sinal > é um acento: esta nota soa mais forte que as vizinhas. A força vem da palheta, num golpe mais decidido; a mão do braço aperta como sempre. A altura e a duração não mudam.',
    'The > sign is an accent: this note sounds louder than its neighbors. The force comes from the pick, in a firmer stroke; the fretting hand presses as usual. The pitch and the length stay the same.',
  ),
  short: text(
    'O ponto em cima ou embaixo da cabeça é um staccato: o som dura mais ou menos metade do valor, e o resto é silêncio. Alivie o dedo sem tirá-lo da corda. A nota seguinte entra na contagem de sempre.',
    'The dot above or below the head is a staccato: the sound stops at about half the note’s value, and the rest is silence. Ease the finger without taking it off the string. The next note still comes in on its own count.',
  ),
  tenuto: text(
    'O traço é um tenuto: o som vai até o fim do valor, sem silêncio antes da nota seguinte. Mantenha a casa apertada até a hora de trocar. Algumas partituras pedem também um leve apoio na nota.',
    'The dash is a tenuto: the sound lasts to the end of the note’s value, with no silence before the next one. Keep the fret pressed until it is time to change. In some charts it also asks for a slight stress.',
  ),
  palm: text(
    '“P.M.” é palm mute e vale para todas as notas até o fim da linha tracejada. Encoste o lado da mão da palheta nas cordas, bem junto da ponte, e palhete: a nota sai curta e abafada, mas ainda se ouve qual é.',
    '“P.M.” is palm mute, and it covers every note to the end of the dashed line. Rest the side of the picking hand on the strings, right by the bridge, and pick: the note comes out short and muffled, but you can still hear which note it is.',
  ),
  dead: text(
    'O x é uma nota morta, ou abafada: os dedos da mão do braço só encostam na corda, sem apertar a casa, e a palheta toca. Sai um estalo sem altura, que ocupa o seu lugar na contagem.',
    'The x is a dead note, or muted note: the fretting fingers only touch the string, without pressing a fret, and the pick strikes it. Out comes a click with no pitch, which takes its place in the count.',
  ),
  rings: text(
    '“let ring” quer dizer “deixe soar” e vale até o fim da linha tracejada: cada nota continua por cima das seguintes, em vez de parar no fim do seu valor. Arme o acorde, deixe os dedos no lugar e não encoste nas cordas que já estão soando.',
    '“let ring” holds to the end of the dashed line: each note goes on over the next ones instead of stopping at the end of its value. Hold the chord shape, leave the fingers in place and stay clear of the strings already sounding.',
  ),
});

// Which notes are played one way --------------------------------------------------

/** Lines where one mark falls on some notes and other marks on others; `ask`, the mark whose notes are asked for. */
export const COVER_LINES: readonly (MarkedLine & { ask: Mark })[] = [
  { ...markedLine('pedal', ['8*8', '5/0_*5 4/2> 4/3 4/2.']), ask: 'palm' },
  { ...markedLine('verse', ['8*8', '4/2> 4/3 5/0_*4 4/2. 4/0']), ask: 'palm' },
  { ...markedLine('single', ['q 8*4 q', '6/3_ 6/3 6/3> 6/5. 6/5 6/3']), ask: 'palm' },
  { ...markedLine('ending', ['8*6 q', '4/2. 4/2 5/0_*4 5/0_']), ask: 'palm' },
  { ...markedLine('drive', ['q q 8*4', '5/3> 5/3 5/3_ 5/3_ 5/5_ 5/3_']), ask: 'palm' },
  { ...markedLine('pair', ['8*8', '6/0_ 6/0_ 6/3. 6/5> 6/3 6/0 6/0 6/0']), ask: 'palm' },
  { ...markedLine('intro', ['8*6 q', '5/3& 4/2& 3/0& 2/1& 3/0 2/1. 2/0']), ask: 'rings' },
  { ...markedLine('waves', ['q 8*6', '6/3> 4/0& 3/0& 2/0& 1/3& 2/0& 3/0&']), ask: 'rings' },
  { ...markedLine('bells', ['8*8', '4/0& 3/2& 2/3& 1/2 2/3. 3/2. 4/0 4/0']), ask: 'rings' },
  { ...markedLine('lament', ['q 8*4 q', '4/2- 4/2& 3/2& 2/1& 1/0& 4/2.']), ask: 'rings' },
  { ...markedLine('clave', ['8*8', '5/5> 5/5 5/5 5/7> 5/5 5/5 5/3> 5/5.']), ask: 'accent' },
  { ...markedLine('snare', ['q*4', '4/7 4/7> 4/5. 4/7>']), ask: 'accent' },
  { ...markedLine('upbeat', ['8*8', '3/5. 3/5> 3/7. 3/7 3/5 3/5> 3/7. 3/7>']), ask: 'accent' },
  { ...markedLine('climb', ['8*6 q', '4/5> 4/7. 3/5> 4/7 4/5. 4/7> 4/5']), ask: 'accent' },
  { ...markedLine('answer', ['q 8 8 q 8 8', '3/7> 3/5. 3/7 2/5> 3/7 3/5.']), ask: 'accent' },
  { ...markedLine('stabs', ['q*4', '3/5. 3/7> 2/5. 3/7-']), ask: 'short' },
  { ...markedLine('bounce', ['8*6 q', '4/5. 4/5. 4/7> 4/5 4/5. 4/5. 4/7-']), ask: 'short' },
  { ...markedLine('steps', ['q 8 8 q q', '2/5> 2/8. 2/5. 3/7- 3/5.']), ask: 'short' },
];

/** Notes of a line, by their place among its events, from 0. */
type Notes = readonly number[];
const same = (a: Notes, b: Notes) => a.join() === b.join();
/** Notes in one of two sets and not in the other. */
export const notesApart = (a: Notes, b: Notes): number => a.filter(i => !b.includes(i)).length + b.filter(i => !a.includes(i)).length;

/** Rules a learner might choose a group of notes by, without reading the marks. */
export const NOTES_RULES: readonly [string, ChoiceRule<Notes>][] = [
  ['most notes', c => c.length], ['fewest notes', c => -c.length],
  ['most like the others', (c, all) => -all.reduce((sum, o) => sum + notesApart(c, o), 0)],
  ['least like the others', (c, all) => all.reduce((sum, o) => sum + notesApart(c, o), 0)],
  ['ends last', c => c[c.length - 1]], ['ends first', c => -c[c.length - 1]],
  ['starts first', c => -c[0]], ['starts last', c => c[0]],
];

/** What a misreading of the marks gives, the commonest first. A stretch under a dashed line is misread as another stretch. */
function misreadNotes(events: readonly PatternEvent[], ask: Mark): { right: Notes; wrongs: Notes[] } {
  const all = events.flatMap((e, i) => (isPlayed(e) ? [i] : []));
  const right = all.filter(i => hasMark(events[i], ask));
  const [first, last, end] = [right[0], right[right.length - 1], all[all.length - 1]];
  const stretch = (from: number, to: number) => all.filter(i => i >= from && i <= to);
  const wrongs = ask === 'palm' || ask === 'rings' ? [
    // Only the note the words stand under; as if there were no end to the line; the last note left out, or the next one taken in.
    stretch(first, first), stretch(first, end), stretch(first, last - 1), stretch(first, last + 1),
    // All that comes before the end of the line; the next stretch over.
    stretch(0, last), stretch(first + 1, last + 1), stretch(first, last + 2), stretch(0, first),
  ] : [
    // Every note with a sign of any kind; another sign's notes; the last one missed; the note after each; the first one missed.
    all.filter(i => marksOn(events[i]).length > 0),
    ...MARKS.filter(mark => mark !== ask).map(mark => all.filter(i => hasMark(events[i], mark))),
    right.slice(0, -1), right.map(i => i + 1).filter(i => i <= end), right.slice(1),
    // The notes that have no sign at all.
    all.filter(i => marksOn(events[i]).length === 0),
  ];
  return { right, wrongs: wrongs.filter((w, i) => w.length > 0 && !same(w, right) && wrongs.findIndex(o => same(o, w)) === i) };
}

let coverBank: { right: Notes; wrongs: Notes[] }[] | undefined;
/** The right notes of each line and three misreadings: worked out once, the same in every language. */
export function coverChoices(): { right: Notes; wrongs: Notes[] }[] {
  if (!coverBank) {
    const bank = COVER_LINES.map(line => misreadNotes(eventsOf(line), line.ask));
    const wrongs = balancedWrongs(bank, NOTES_RULES.map(([, rule]) => rule));
    coverBank = bank.map(({ right }, i) => ({ right, wrongs: wrongs[i] }));
  }
  return coverBank;
}

/** A count named without "on": "1", "“e” do 2" / "the “&” of 2". */
const countName = (event: PatternEvent, language: Language) => atCount(event.onset, language).replace(/^(no|on) /, '');

/** Some notes of a line by their counts: "Do 1 ao “e” do 2" for a stretch, "1, “e” do 2 e 4" for single notes. */
export function notesText(events: readonly PatternEvent[], notes: Notes, stretch: boolean, language: Language): string {
  const pt = language === 'pt';
  const names = notes.map(i => countName(events[i], language));
  if (stretch && notes.length === 1) return pt ? `Só no ${names[0]}` : `Only on ${names[0]}`;
  if (stretch) return pt ? `Do ${names[0]} ao ${names[names.length - 1]}` : `From ${names[0]} to ${names[names.length - 1]}`;
  return capital(listed(names, language));
}

// Listen and pick the marks ----------------------------------------------------------

/**
 * One bar of notes and four ways to mark it, a sign for each note: "0" none, "x" a dead note. The first is the one
 * played. The four differ where the difference is plain by ear in this app: in a note that is louder (about 7 dB), cut
 * short, only a click, or still sounding under the next. A palm-muted note and a staccato one both stop early and are
 * told apart by their color alone, which a phone's speaker loses, so they are never offered on the same notes; a tenuto
 * sounds like a plain note here. Which one is played was chosen so that neither the number of marks nor their kind, nor
 * the drawing most or least like the others, finds it.
 */
export interface HearMarks { id: string; rhythm: string; notes: string; marks: readonly [string, string, string, string] }
export const HEAR_MARKS: readonly HearMarks[] = [
  { id: 'backbeat', rhythm: 'q*4', notes: '3/7 3/7 2/5 3/7', marks: ['0 0 0 >', '0 > 0 >', '> 0 > 0', '> 0 0 0'] },
  { id: 'tresillo', rhythm: '8*8', notes: '4/7 4/7 4/7 4/7 4/7 4/7 4/7 4/7', marks: ['> 0 0 > 0 0 > 0', '> 0 > 0 > 0 > 0', '> 0 0 0 > 0 0 0', '> 0 0 > 0 0 0 0'] },
  { id: 'stops', rhythm: 'q*4', notes: '3/5 3/7 2/5 2/8', marks: ['0 0 . .', '. . 0 0', '. 0 . 0', '. . . .'] },
  { id: 'halfpalm', rhythm: '8*8', notes: '4/5 4/5 4/7 4/7 4/5 4/5 4/7 4/7', marks: ['_ _ 0 0 _ _ 0 0', '_ _ _ _ 0 0 0 0', '0 0 0 0 _ _ _ _', '_ _ _ _ _ _ _ _'] },
  { id: 'scratch', rhythm: '8*8', notes: '3/7 3/7 3/7 3/7 3/7 3/7 3/7 3/7', marks: ['0 0 x x 0 0 x x', '0 x 0 x 0 x 0 x', '0 x x 0 0 x x 0', 'x 0 x 0 x 0 x 0'] },
  { id: 'kinds', rhythm: 'q*4', notes: '2/5 3/7 2/5 3/7', marks: ['0 _ 0 _', '0 x 0 x', '0 > 0 >', '_ x _ x'] },
  { id: 'chug', rhythm: '8*4 q q', notes: '4/5 4/5 4/5 4/5 3/5 4/7', marks: ['0 0 0 0 > 0', '_ _ _ _ > 0', '_ _ _ _ 0 0', '0 0 0 0 0 >'] },
  { id: 'arpeggio', rhythm: '8*6 q', notes: '4/7 3/5 2/5 1/5 2/5 3/5 4/7', marks: ['& & & & & & &', '0 0 0 0 0 0 0', '_ _ _ _ _ _ _', '> 0 0 > 0 0 >'] },
  { id: 'broken', rhythm: '8*4 h', notes: '4/7 3/7 2/8 1/5 2/8', marks: ['. . . . >', '& & & & 0', '0 0 0 0 0', '. . . . 0'] },
  { id: 'walk', rhythm: 'q*4', notes: '3/7 2/5 2/8 2/5', marks: ['> . 0 0', '> . . .', '0 . . .', '> 0 0 0'] },
  { id: 'hook', rhythm: '8 8 q 8 8 q', notes: '3/5 3/7 2/5 3/5 3/7 2/5', marks: ['. . 0 . . 0', '0 0 . 0 0 .', '0 0 > 0 0 >', '0 0 > 0 0 .'] },
  { id: 'fill', rhythm: 'q 8 8 q q', notes: '3/7 3/7 3/7 2/5 3/5', marks: ['0 _ _ 0 0', '0 x x 0 0', '0 > > 0 0', '0 x x > 0'] },
  { id: 'clean', rhythm: 'q*4', notes: '2/5 2/8 2/5 3/7', marks: ['0 0 0 0', '. . . .', '> 0 0 0', '0 . 0 0'] },
  { id: 'offbeats', rhythm: '8*8', notes: '2/5 2/5 2/5 2/5 2/5 2/5 2/5 2/5', marks: ['> 0 > 0 > 0 > 0', '0 > 0 > 0 > 0 >', '> 0 0 0 0 0 0 0', '0 > 0 0 0 > 0 0'] },
];

/** The bar with one set of marks. */
export function hearBars({ id, rhythm, notes }: HearMarks, marks: string) {
  const signs = marks.split(' ');
  const marked = notes.split(' ').map((note, i) => (signs[i] === 'x' ? `${note[0]}/x` : `${note}${signs[i] === '0' ? '' : signs[i]}`));
  return markedLine(id, [rhythm, marked.join(' ')]).bars;
}

const markName = ({ text }: Copy): Record<Mark, string> => ({
  accent: text('acento', 'accent'), short: 'staccato', tenuto: 'tenuto', palm: 'palm mute', dead: text('notas mortas (x)', 'dead notes (x)'), rings: 'let ring',
});

const lower = (s: string) => s[0].toLowerCase() + s.slice(1);

/** The marks of a bar in words, each with the counts it falls on: "Acento no 1 e no 3; staccato no 2". */
export function marksText(events: readonly PatternEvent[], c: Copy): string {
  const parts = MARKS.flatMap(mark => {
    const notes = events.flatMap((e, i) => (hasMark(e, mark) ? [i] : []));
    if (!notes.length) return [];
    const counts = notes.map(i => atCount(events[i].onset, c.language));
    // "no 1 e no 3", but "on 1 and 3".
    const onCounts = listed(c.language === 'pt' ? counts : counts.map((count, i) => (i ? count.replace(/^on /, '') : count)), c.language);
    // Three neighbors or more are a stretch, from one count to another.
    const stretch = notes.length > 2 && notes[notes.length - 1] - notes[0] === notes.length - 1;
    return [`${markName(c)[mark]} ${stretch ? lower(notesText(events, notes, true, c.language)) : onCounts}`];
  });
  return parts.length ? capital(parts.join('; ')) : c.text('Nenhuma marca', 'No marks');
}

export function markQuestions(c: Copy): QuizQuestion[][] {
  const { text, language } = c;
  const asks = askText(c);
  const about = markText(c);

  // Each mark's wrong choices are taken in turn.
  const seen = new Map<Mark, number>();
  const asked = MARK_LINES.flatMap(line => line.rings.map((ring): QuizQuestion => {
    const marks = marksOn(eventsOf(line)[ring - 1]);
    if (marks.length !== 1) throw new Error(`${line.id}: note ${ring} has ${marks.length} marks`);
    const [right] = marks;
    const turn = seen.get(right) ?? 0;
    seen.set(right, turn + 1);
    const wrongs = WRONG_ASKS[right][turn % WRONG_ASKS[right].length];
    const visual = chart(line.bars, { highlight: [ring - 1] });
    return {
      id: `mark-${line.id}-${ring}`,
      prompt: text('Como a marca diz para tocar a nota circulada?', 'How does its mark tell you to play the ringed note?'),
      answer: {
        kind: 'choice', visual, correct: right,
        choices: shuffle<Choice>([{ value: right, label: asks[right] }, ...wrongs.map(ask => ({ value: ask, label: asks[ask], why: whyNot(c, right, ask) }))]),
      },
      explanation: about[right],
      feedbackVisual: visual,
      sound: markedSound(line.bars),
      timeScale: 1.75,
    };
  }));

  const PROMPTS: Partial<Record<Mark, string>> = {
    palm: text('Em quais notas a palma da mão abafa as cordas? Responda pela contagem.', 'Which notes are muted with the palm? Answer by the count.'),
    rings: text('Quais notas continuam soando por cima das seguintes? Responda pela contagem.', 'Which notes go on sounding over the ones after them? Answer by the count.'),
    accent: text('Quais notas devem soar mais fortes? Responda pela contagem.', 'Which notes should sound louder? Answer by the count.'),
    short: text('Quais notas são cortadas antes do fim? Responda pela contagem.', 'Which notes are cut short? Answer by the count.'),
  };
  const SIGNS: Partial<Record<Mark, string>> = {
    palm: text(
      '“P.M.” começa na nota acima das letras e vale até a ponta da linha tracejada; sem linha, vale só para aquela nota.',
      '“P.M.” starts at the note above the letters and holds to the end of the dashed line; with no line, it is for that note alone.',
    ),
    rings: text(
      '“let ring” começa na nota acima das palavras e vale até a ponta da linha tracejada.',
      '“let ring” starts at the note above the words and holds to the end of the dashed line.',
    ),
    accent: text('Cada > vale só para a sua nota. O ponto é outra coisa: corta o som.', 'Each > is for its own note alone. A dot is something else: it cuts the sound short.'),
    short: text(
      'O ponto em cima ou embaixo da cabeça corta o som, e vale só para a sua nota. O > pede força, não corte.',
      'A dot above or below the head cuts the sound short, for its own note alone. A > asks for force, not for a shorter note.',
    ),
  };
  const covered = COVER_LINES.map((line, i): QuizQuestion => {
    const events = eventsOf(line);
    const { right, wrongs } = coverChoices()[i];
    const stretch = line.ask === 'palm' || line.ask === 'rings';
    const choice = (notes: Notes): Choice => ({ value: notes.map(n => n + 1).join('.'), label: notesText(events, notes, stretch, language) });
    return {
      id: `cover-${line.id}`,
      prompt: PROMPTS[line.ask]!,
      answer: { kind: 'choice', visual: chart(line.bars), choices: shuffle([right, ...wrongs].map(choice)), correct: choice(right).value },
      explanation: `${choice(right).label}. ${SIGNS[line.ask]}`,
      feedbackVisual: chart(line.bars, { highlight: right }),
      sound: markedSound(line.bars),
      timeScale: 2,
    };
  });

  const HEARD: Record<Mark, string> = {
    accent: text('A nota com > salta das outras.', 'A note with a > jumps out from the others.'),
    short: text('Depois de cada nota com ponto sobra um silêncio.', 'After each note with a dot there is a bit of silence.'),
    tenuto: '',
    palm: text('As notas com P.M. saem curtas e opacas.', 'The notes under P.M. come out short and dull.'),
    dead: text('O x é só um estalo, sem altura.', 'The x is only a click, with no pitch.'),
    rings: text('As notas se somam, como um acorde que se abre.', 'The notes add up, like a chord opening out.'),
  };
  const heard = HEAR_MARKS.map((item): QuizQuestion => {
    const options = item.marks.map(marks => {
      const bars = hearBars(item, marks);
      return { value: marks.replace(/ /g, ''), bars, label: marksText(eventsOf({ bars }), c) };
    });
    const [right] = options;
    const used = MARKS.filter(mark => eventsOf(right).some(e => hasMark(e, mark)));
    const pattern = { bars: right.bars, tempo: MARKED_TEMPO };
    return {
      id: `hear-${item.id}`,
      prompt: text('Ouça e escolha o desenho com as marcas que você ouviu.', 'Listen, and pick the drawing with the marks you heard.'),
      answer: {
        kind: 'choice',
        visual: {
          kind: 'listen-pattern', pattern,
          label: text(
            'As notas são as mesmas nos quatro desenhos; só as marcas mudam. Antes vem um compasso de cliques.',
            'The notes are the same in all four drawings; only the marks change. A measure of clicks comes first.',
          ),
        },
        choices: shuffle(options.map((option, i): Choice => ({
          value: option.value, label: option.label, pattern: option.bars,
          ...(i > 0 && { why: text(`O desenho que você escolheu pede outra coisa: ${lower(option.label)}.`, `The drawing you picked asks for something else: ${lower(option.label)}.`) }),
        }))),
        correct: right.value,
      },
      explanation: [
        text(`Você ouviu: ${lower(right.label)}.`, `You heard: ${lower(right.label)}.`),
        ...(used.length ? used.map(mark => HEARD[mark])
          : [text('Todas as notas têm o mesmo volume e duram o seu valor inteiro.', 'Every note is as loud as the others and lasts its whole value.')]),
      ].join(' '),
      feedbackVisual: chart(right.bars),
      sound: markedSound(right.bars),
      timeScale: 1.5,
      // Time to hear it twice, each time after a measure of clicks.
      extraSeconds: Math.round(2 * hearingSeconds(pattern)),
    };
  });

  return [asked, covered, heard];
}
