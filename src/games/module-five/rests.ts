import { beatsText, valueName } from '../../music/rhythm';
import { describeLine } from '../../music/staff-place';
import { shuffle } from '../../music/theory';
import {
  buildLine, countLine, DURATION_QUARTERS, isRest, lineSound, METERS, placeEvents, rhythmId, type Duration, type PlacedEvent,
  type RhythmLine,
} from '../../music/timing';
import type { Choice, Copy, ModuleTwoQuestion as Question, QuestionVisual } from '../fretboard/model';
import { firstPositionOf } from './common';

// Topic 3, Rests (docs/ROADMAP.md, Module 5). Every line is in 4/4 and every
// note sits in first position, as Phase 1 taught; the staff is drawn alone.
// Answers come from the timing model (src/music/timing.ts), never typed here.

/** A 4/4 line of first-position notes: a rhythm (see parseRhythm) and the pitch of each attack. */
export const restLine = (rhythm: string, pitches: readonly string[]): RhythmLine =>
  buildLine('4/4', rhythm, pitches, key => ({ position: firstPositionOf(key)[0] }));

/** Rests are heard against a soft click on every count, at 80 quarter notes a minute. */
export const RESTS_TEMPO = 80;
export const restSound = (line: RhythmLine) => lineSound(line, { tempo: RESTS_TEMPO, clicks: true });

interface Item {
  rhythm: string;
  pitches: readonly string[];
  /** The ringed note or rest, by its place in the line from 1. */
  ring?: number;
}

/**
 * "On which beat does the ringed note start?" Whole beats only: an eighth
 * rest always follows an eighth note on a beat, so the next note starts on a
 * beat. A ringed note that opens measure 2 starts on beat 1.
 */
export const BEAT_LINES: readonly Item[] = [
  { rhythm: 'qr q q q', pitches: ['e/4', 'f/4', 'g/4'], ring: 2 },
  { rhythm: 'qr h q', pitches: ['g/4', 'e/4'], ring: 2 },
  { rhythm: 'qr q hr', pitches: ['c/5'], ring: 2 },
  { rhythm: '8 8r q h', pitches: ['d/4', 'e/4', 'f/4'], ring: 3 },
  { rhythm: 'h h | qr q h', pitches: ['c/4', 'e/4', 'g/4', 'e/4'], ring: 4 },
  { rhythm: 'hr q q', pitches: ['a/3', 'b/3'], ring: 2 },
  { rhythm: 'q qr h', pitches: ['g/3', 'b/3'], ring: 3 },
  { rhythm: 'qr 8 8r h', pitches: ['d/4', 'g/4'], ring: 4 },
  { rhythm: 'hr h', pitches: ['e/5'], ring: 2 },
  { rhythm: 'q q q q | hr h', pitches: ['e/4', 'f/4', 'g/4', 'a/4', 'b/4'], ring: 6 },
  { rhythm: 'h qr q', pitches: ['c/4', 'e/4'], ring: 3 },
  { rhythm: 'q qr qr q', pitches: ['a/4', 'f/4'], ring: 4 },
  { rhythm: 'hr qr q', pitches: ['b/4'], ring: 3 },
  { rhythm: 'q 8 8r qr q', pitches: ['e/4', 'g/4', 'c/5'], ring: 5 },
  { rhythm: 'w | h qr q', pitches: ['c/5', 'a/4', 'f/4'], ring: 4 },
  { rhythm: 'q q hr | q qr h', pitches: ['c/4', 'd/4', 'e/4', 'g/4'], ring: 4 },
  { rhythm: 'h hr | h qr q', pitches: ['g/4', 'e/4', 'c/4'], ring: 3 },
  { rhythm: 'q qr q qr | w', pitches: ['d/5', 'b/4', 'g/4'], ring: 5 },
  { rhythm: 'qr q q qr | h h', pitches: ['f/4', 'a/4', 'c/5', 'a/4'], ring: 5 },
  { rhythm: 'h q qr | q q h', pitches: ['e/4', 'g/4', 'a/4', 'b/4', 'c/5'], ring: 4 },
];

/** "Choose the count": whole beats only, at least one rest. */
export const COUNT_LINES: readonly Item[] = [
  { rhythm: 'q q qr q', pitches: ['e/4', 'f/4', 'a/4'] },
  { rhythm: 'q q q qr', pitches: ['c/4', 'd/4', 'e/4'] },
  { rhythm: 'h hr', pitches: ['g/4'] },
  { rhythm: 'hr q qr', pitches: ['b/4'] },
  { rhythm: 'q qr q qr', pitches: ['a/3', 'c/4'] },
  { rhythm: 'qr q qr q', pitches: ['e/4', 'g/4'] },
  { rhythm: 'q h qr', pitches: ['d/4', 'f/4'] },
  { rhythm: 'qr h q', pitches: ['f/4', 'd/4'] },
  { rhythm: 'q qr h', pitches: ['b/3', 'd/4'] },
  { rhythm: 'hr h', pitches: ['c/5'] },
  { rhythm: 'q qr h | hr q q', pitches: ['e/4', 'g/4', 'a/4', 'b/4'] },
  { rhythm: 'h hr | qr q h', pitches: ['d/4', 'e/4', 'f/4'] },
  { rhythm: 'qr q q q | h hr', pitches: ['c/4', 'd/4', 'e/4', 'c/4'] },
  { rhythm: 'q q qr q | wr', pitches: ['g/4', 'a/4', 'b/4'] },
];

/** "Which rest completes the measure?": the last value is a rest drawn as a box; a measure with nothing else is a whole rest. */
export const COMPLETE_LINES: readonly Item[] = [
  { rhythm: 'q q hr', pitches: ['e/4', 'g/4'] },
  { rhythm: 'h hr', pitches: ['a/4'] },
  { rhythm: '8 8 q hr', pitches: ['c/4', 'd/4', 'e/4'] },
  { rhythm: '8 8 8 8 hr', pitches: ['e/4', 'f/4', 'g/4', 'a/4'] },
  { rhythm: 'qr q hr', pitches: ['b/3'] },
  { rhythm: 'q q q qr', pitches: ['g/3', 'a/3', 'b/3'] },
  { rhythm: 'h q qr', pitches: ['c/5', 'b/4'] },
  { rhythm: 'qr q q qr', pitches: ['d/4', 'f/4'] },
  { rhythm: '8 8 h qr', pitches: ['e/5', 'd/5', 'c/5'] },
  { rhythm: 'q 8 8 q qr', pitches: ['f/4', 'e/4', 'd/4', 'c/4'] },
  { rhythm: 'q q q 8 8r', pitches: ['c/4', 'd/4', 'e/4', 'f/4'] },
  { rhythm: 'h q 8 8r', pitches: ['g/4', 'a/4', 'b/4'] },
  { rhythm: 'q h 8 8r', pitches: ['e/4', 'a/4', 'g/4'] },
  { rhythm: 'hr q 8 8r', pitches: ['d/5', 'b/4'] },
  { rhythm: 'q qr q 8 8r', pitches: ['a/3', 'c/4', 'e/4'] },
  { rhythm: 'q q h | wr', pitches: ['c/4', 'e/4', 'g/4'] },
  { rhythm: 'h h | wr', pitches: ['e/4', 'c/4'] },
  { rhythm: 'q q q q | wr', pitches: ['g/4', 'f/4', 'e/4', 'd/4'] },
  { rhythm: 'w | wr', pitches: ['c/5'] },
  { rhythm: 'qr q h | wr', pitches: ['d/4', 'f/4'] },
];

/** "Which rest is ringed?": each of the four rests, the whole rest always alone in its measure. */
export const NAME_LINES: readonly Item[] = [
  { rhythm: 'wr | q q h', pitches: ['e/4', 'f/4', 'g/4'], ring: 1 },
  { rhythm: 'q h q | wr', pitches: ['g/4', 'b/4', 'd/5'], ring: 4 },
  { rhythm: 'wr | w', pitches: ['c/4'], ring: 1 },
  { rhythm: 'h q q | wr', pitches: ['a/4', 'g/4', 'f/4'], ring: 4 },
  { rhythm: 'hr 8 8 q', pitches: ['c/4', 'd/4', 'e/4'], ring: 1 },
  { rhythm: 'q 8 8 hr', pitches: ['e/4', 'f/4', 'g/4'], ring: 4 },
  { rhythm: 'w | hr h', pitches: ['g/4', 'e/4'], ring: 2 },
  { rhythm: 'h hr | w', pitches: ['b/3', 'c/4'], ring: 2 },
  { rhythm: 'q qr 8 8 q', pitches: ['d/4', 'e/4', 'f/4', 'g/4'], ring: 2 },
  { rhythm: 'qr q h | w', pitches: ['e/4', 'g/4', 'c/5'], ring: 1 },
  { rhythm: 'h q qr | h h', pitches: ['c/5', 'a/4', 'f/4', 'e/4'], ring: 3 },
  { rhythm: '8 8 qr h', pitches: ['b/4', 'a/4', 'g/4'], ring: 3 },
  { rhythm: 'q 8 8r h', pitches: ['g/3', 'a/3', 'b/3'], ring: 3 },
  { rhythm: 'h 8 8r q', pitches: ['d/4', 'f/4', 'a/4'], ring: 3 },
  { rhythm: 'q q 8 8r q', pitches: ['c/4', 'e/4', 'g/4', 'c/5'], ring: 4 },
  { rhythm: '8 8r 8 8r h', pitches: ['e/4', 'g/4', 'e/4'], ring: 4 },
];

/** The rests, longest first: the choices of "which rest". */
export const REST_VALUES: readonly Duration[] = ['w', 'h', 'q', '8'];

/** What a question asks about, so a deck shows each line once: IDs look like `beat-qr.q.q.q-2`. */
export const restSubject = (questionId: string) => questionId.split('-')[1];

const capitalize = (s: string) => s[0].toUpperCase() + s.slice(1);

export function restQuestions(c: Copy): Question[][] {
  const { text, language } = c;
  const name = (duration: Duration) => valueName({ duration, rest: true }, language);
  const restChoices: Choice[] = REST_VALUES.map(d => ({ value: d, label: capitalize(name(d)) }));

  /** Beats in words: "on beat 2", "on beats 2, 3 and 4"; "no tempo 2", "nos tempos 2, 3 e 4". */
  const onBeats = (beats: number[]) => {
    if (beats.length === 4) return text('nos quatro tempos', 'on all four beats');
    const last = beats[beats.length - 1];
    if (beats.length === 1) return text(`no tempo ${last}`, `on beat ${last}`);
    return text(`nos tempos ${beats.slice(0, -1).join(', ')} e ${last}`, `on beats ${beats.slice(0, -1).join(', ')} and ${last}`);
  };
  /** Where an event sits in its measure: "on beat 2", "on beats 3 and 4", "on the “&” of 2"; "no tempo 2", "nos tempos 3 e 4", "no “e” do 2". */
  const span = (p: PlacedEvent) => {
    const beat = Math.floor(p.onset) + 1;
    if (!Number.isInteger(p.onset)) return text(`no “e” do ${beat}`, `on the “&” of ${beat}`);
    return onBeats(Array.from({ length: Math.max(1, Math.ceil(p.length)) }, (_, i) => beat + i));
  };
  /** Runs of the same value: a run of quarters on the beat reads "quarter notes on beats 2, 3 and 4". */
  const runs = (events: PlacedEvent[], joinable: (p: PlacedEvent) => boolean) => events.reduce<PlacedEvent[][]>((all, p) => {
    const run = all[all.length - 1];
    const same = run && joinable(p) && joinable(run[0]) && valueName(run[0].event, language) === valueName(p.event, language);
    if (same) run.push(p);
    else all.push([p]);
    return all;
  }, []);
  /** Each note and rest with its beats, measure by measure. */
  const walk = (line: RhythmLine) => {
    const placed = placeEvents(line);
    const quarterOnBeat = (p: PlacedEvent) => p.length === 1 && Number.isInteger(p.onset);
    const parts = line.measures.map((_, m) => runs(placed.filter(p => p.measure === m), quarterOnBeat)
      .map(run => (run.length === 1 ? `${valueName(run[0].event, language)} ${span(run[0])}`
        : `${valueName(run[0].event, language, run.length)} ${onBeats(run.map(p => p.onset + 1))}`)).join(', '));
    if (parts.length === 1) return `${capitalize(parts[0])}.`;
    return `${parts.map((part, m) => `${m === 0 ? text('Compasso', 'Measure') : text('compasso', 'measure')} ${m + 1}: ${part}`).join('; ')}.`;
  };
  const counted = (line: RhythmLine) => text(`Contagem: ${countLine(line, 'pt')}.`, `Counted: ${countLine(line, 'en')}.`);

  // The question shows the line with room kept for the counts; the feedback draws it again with them.
  const question = (line: RhythmLine, marks: { highlight?: number; placeholder?: number }): QuestionVisual => ({
    kind: 'rhythm', line, tab: false, countRoom: true, ...marks, label: describeLine(line, language, marks),
  });
  const withCounts = (line: RhythmLine, highlight?: number): QuestionVisual => ({
    kind: 'rhythm', line, tab: false, counts: true, highlight,
    label: `${describeLine(line, language, { highlight })} ${text('Contagem escrita embaixo', 'Counts written below')}: ${countLine(line, language)}.`,
  });
  const listen = (line: RhythmLine) => restSound(line);

  const beatChoices: Choice[] = [1, 2, 3, 4].map(n => ({ value: String(n), label: text(`Tempo ${n}`, `Beat ${n}`) }));
  const beat = BEAT_LINES.map(({ rhythm, pitches, ring }): Question => {
    const line = restLine(rhythm, pitches);
    const target = placeEvents(line)[ring! - 1];
    const where = line.measures.length > 1
      ? text(`no tempo ${target.beat} do compasso ${target.measure + 1}`, `on beat ${target.beat} of measure ${target.measure + 1}`)
      : text(`no tempo ${target.beat}`, `on beat ${target.beat}`);
    return {
      id: `beat-${rhythmId(rhythm)}-${ring}`,
      prompt: text('Em qual tempo do compasso começa a nota circulada?', 'On which beat of its measure does the ringed note start?'),
      answer: {
        kind: 'choice', visual: question(line, { highlight: ring! - 1 }), choices: beatChoices, correct: String(target.beat),
      },
      explanation: `${text('Conte todos os tempos, também os das pausas.', 'Count every beat, the rests’ beats too.')} ${walk(line)} ${counted(line)} ${text(`A nota circulada começa ${where}.`, `The ringed note starts ${where}.`)}`,
      feedbackVisual: withCounts(line, ring! - 1),
      sound: listen(line),
      timeScale: 1.5,
    };
  });

  const count = COUNT_LINES.map(({ rhythm, pitches }): Question => {
    const line = restLine(rhythm, pitches);
    const { choices, correct } = countChoices(line);
    return {
      id: `count-${rhythmId(rhythm)}`,
      prompt: text('Qual contagem corresponde à partitura? Os tempos em silêncio ficam entre parênteses.',
        'Which count matches the music? Silent beats are in parentheses.'),
      answer: { kind: 'choice', visual: question(line, {}), choices, correct },
      explanation: `${text(
        'A pausa é contada como uma nota: diga os tempos dela em silêncio, que aqui ficam entre parênteses.',
        'A rest is counted like a note: say its beats silently, which here go in parentheses.',
      )} ${walk(line)} ${counted(line)}`,
      feedbackVisual: withCounts(line),
      sound: listen(line),
      timeScale: 2,
    };
  });

  const complete = COMPLETE_LINES.map(({ rhythm, pitches }): Question => {
    const line = restLine(rhythm, pitches);
    const placed = placeEvents(line);
    const box = placed[placed.length - 1];
    const before = placed.filter(p => p.measure === box.measure && p.flat !== box.flat);
    const used = before.reduce((total, p) => total + p.length, 0);
    const left = METERS[line.meter].quarters - used;
    // A measure with nothing else is a whole measure of silence: a whole rest, whatever it lasts.
    const answer: Duration = before.length === 0 ? 'w' : REST_VALUES.find(d => d !== 'w' && DURATION_QUARTERS[d] === left)!;
    // Equal values side by side are added up together: "2 eighth notes (1 beat) + quarter note (1 beat)".
    const groups = runs(before, () => true);
    const values = groups.map(run => `${run.length > 1 ? `${run.length} ` : ''}${valueName(run[0].event, language, run.length)} (${beatsText(run.length * run[0].length, language)})`).join(' + ');
    const sum = groups.length > 1 ? ` = ${beatsText(used, language)}` : '';
    const why = before.length === 0
      ? text(
        `O compasso ${box.measure + 1} não tem notas. Um compasso inteiro de silêncio se escreve com uma só pausa de semibreve, pendurada na 4ª linha, em qualquer fórmula de compasso.`,
        `Measure ${box.measure + 1} has no notes. A whole measure of silence is written with a single whole rest, hanging from the 4th line, in any time signature.`,
      )
      : text(
        `Antes do “?”: ${values}${sum}. O compasso 4/4 tem 4 tempos, então ${left === 1 || left === 0.5 ? 'falta' : 'faltam'} ${beatsText(left, 'pt')}: a ${name(answer)}.`,
        `Before the “?”: ${values}${sum}. A 4/4 measure holds 4 beats, so ${beatsText(left, 'en')} ${left === 1 || left === 0.5 ? 'is' : 'are'} left: the ${name(answer)}.`,
      );
    return {
      id: `complete-${rhythmId(rhythm)}`,
      prompt: text('Qual pausa vai no lugar do “?” para completar o compasso?', 'Which rest goes in place of the “?” to complete the measure?'),
      answer: { kind: 'choice', visual: question(line, { placeholder: box.flat }), choices: restChoices, correct: answer },
      explanation: `${why} ${counted(line)}`,
      feedbackVisual: withCounts(line, box.flat),
      sound: listen(line),
      timeScale: 1.5,
    };
  });

  const looks: Record<Duration, string> = {
    w: text(
      'Ela fica pendurada na 4ª linha: é a pausa de semibreve, que marca um compasso inteiro de silêncio. A pausa de mínima é parecida, mas fica sentada sobre a 3ª linha.',
      'It hangs from the 4th line: the whole rest, which marks a whole measure of silence. The half rest looks alike but sits on the 3rd line.',
    ),
    h: text(
      'Ela fica sentada sobre a 3ª linha: é a pausa de mínima, que vale 2 tempos. A pausa de semibreve é parecida, mas fica pendurada na 4ª linha.',
      'It sits on the 3rd line: the half rest, worth 2 beats. The whole rest looks alike but hangs from the 4th line.',
    ),
    q: text('O zigue-zague de pé é a pausa de semínima, que vale 1 tempo.', 'The upright zigzag is the quarter rest, worth 1 beat.'),
    '8': text(
      'A pausa em forma de 7, com uma bolinha no alto, é a pausa de colcheia: vale meio tempo.',
      'The rest shaped like a 7, with a dot at the top, is the eighth rest: worth half a beat.',
    ),
    '16': '',
  };
  const ringedRest = NAME_LINES.map(({ rhythm, pitches, ring }): Question => {
    const line = restLine(rhythm, pitches);
    const target = placeEvents(line)[ring! - 1];
    if (!isRest(target.event)) throw new Error(`${rhythm}: value ${ring} is not a rest`);
    const { duration } = target.event;
    const where = line.measures.length > 1
      ? text(`No compasso ${target.measure + 1}, ela fica ${span(target)}.`, `In measure ${target.measure + 1} it falls ${span(target)}.`)
      : text(`Aqui ela fica ${span(target)}.`, `Here it falls ${span(target)}.`);
    return {
      id: `rest-${rhythmId(rhythm)}-${ring}`,
      prompt: text('Qual é a pausa circulada?', 'Which rest is ringed?'),
      answer: { kind: 'choice', visual: question(line, { highlight: ring! - 1 }), choices: restChoices, correct: duration },
      explanation: `${looks[duration]} ${duration === 'w' ? '' : `${where} `}${counted(line)}`,
      feedbackVisual: withCounts(line, ring! - 1),
      sound: listen(line),
    };
  });

  return [beat, count, complete, ringedRest];
}

/**
 * The count line of a line of whole beats, with three plausible miscounts:
 * a rest counted as a note, a half rest counted as one beat, a quarter rest
 * counted as two, the silence a beat late or early, a note read as a rest.
 */
export function countChoices(line: RhythmLine): { choices: Choice[]; correct: string } {
  const placed = placeEvents(line);
  const per = METERS[line.meter].quarters;
  const total = line.measures.length * per;
  const at = (b: number) => placed.find(p => p.start <= b && b < p.start + p.length)!;
  const silent = Array.from({ length: total }, (_, b) => isRest(at(b).event));
  const format = (beats: boolean[]) => Array.from({ length: line.measures.length }, (_, m) => beats.slice(m * per, (m + 1) * per)
    .map((quiet, i) => (quiet ? `(${i + 1})` : String(i + 1))).join(' ')).join(' | ');
  const beatsOf = (p: PlacedEvent) => Array.from({ length: p.length }, (_, i) => p.start + i);
  const set = (beats: number[], quiet: boolean) => silent.map((x, b) => (beats.includes(b) ? quiet : x));
  const rests = placed.filter(p => isRest(p.event));
  const notes = placed.filter(p => !isRest(p.event));
  const misreads: boolean[][] = [
    ...rests.slice(0, 1).map(r => set(beatsOf(r), false)),
    ...rests.filter(r => r.length === 2).map(r => [...silent.slice(0, r.start + 1), ...silent.slice(r.start + 2), false]),
    ...rests.filter(r => r.length === 1).map(r => [...silent.slice(0, r.start + 1), true, ...silent.slice(r.start + 1)].slice(0, total)),
    ...rests.filter(r => r.length < per).flatMap(r => [1, -1].flatMap(shift => {
      const moved = beatsOf(r).map(b => b + shift);
      const measure = Math.floor(r.start / per);
      if (moved.some(b => Math.floor(b / per) !== measure)) return [];
      return [set(beatsOf(r), false).map((x, b) => (moved.includes(b) ? true : x))];
    })),
    ...rests.slice(1).map(r => set(beatsOf(r), false)),
    ...notes.map(n => set(beatsOf(n), true)),
  ];
  const correct = format(silent);
  const wrong = [...new Set(misreads.map(format))].filter(s => s !== correct).slice(0, 3);
  return { choices: shuffle([correct, ...wrong]).map(value => ({ value, label: value })), correct };
}
