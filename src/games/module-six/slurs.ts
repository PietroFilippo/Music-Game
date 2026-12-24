import { soundingMidi, type FretPosition } from '../../music/guitar';
import { shuffle } from '../../music/theory';
import { isPlayed, noteBefore, noteSound, slurred, type PatternEvent } from '../../practice/pattern';
import type { WholeBend } from '../../practice/PatternView';
import { NECK_FRETS, STRINGS, type Choice, type Copy, type QuizQuestion } from '../fretboard/model';
import { capital } from '../module-five/common';
import { assignNumberWindows } from '../module-five/counting';
import { chart, eventsOf, listed, markedLine, markedSound, whereIn, type MarkedLine } from './marked';

// Topic 6, Slurs, Slides and Bends (docs/ROADMAP.md, Module 6). Three
// question types: how many times the picking hand plays, how a ringed note is
// sounded, and which fret a ringed note must sound like once the bend is
// read. The letters h and p are left out of the drawings, as many printed tabs
// leave them out: the way the numbers go tells a hammer-on from a pull-off.
// The answers come from the lines' own data.

/** Whether the pick sounds an event: not under a slur, not a release, not a note tied on; a slide with no slur is picked again. */
export const isPicked = (event: PatternEvent): boolean => isPlayed(event) && (!event.reach || event.reach === 'S');

// How many times you pick ------------------------------------------------------------

/**
 * Lines with slurs over two notes and over three, ties, slides with and
 * without a slur, bends and their releases: neither the numbers alone, nor
 * the numbers less one, nor taking one away for each curve or for each line
 * that joins two numbers answers them.
 */
export const PICKED_LINES: readonly MarkedLine[] = [
  markedLine('answer', ['8 8 q 8 8 q', '3/5 h3/7 2/5 2/8 p2/5 3/7']),
  markedLine('chain', ['8 16 16 q h', '3/5 h3/7 p3/5 4/7 =4/7']),
  markedLine('glide', ['q q h', '3/5 s3/7 2/5']),
  markedLine('shift', ['q q h', '3/5 S3/7 2/5']),
  markedLine('descent', ['8*4 q q', '2/8 p2/5 3/7 p3/5 4/7 S4/5']),
  markedLine('cry', ['q h q', '2/5 3/7b9 r3/7']),
  markedLine('held', ['q. 8 h', '4/7 3/5 =3/5']),
  markedLine('climb', ['q*4', '3/7 S3/9 S3/7 3/5']),
  markedLine('flutter', ['8*4 h', '1/5 h1/8 p1/5 2/8 =2/8']),
  markedLine('ladder', ['8*6 q', '3/5 h3/7 p3/5 2/5 h2/8 p2/5 3/7']),
  markedLine('twice', ['q*4', '3/7b9 3/7b9 r3/7 3/5']),
  markedLine('deep', ['q 8 8 q q', '4/5 s4/7 p4/5 5/7 =5/7']),
  markedLine('call', ['8t*3 q h', '3/5 h3/7 p3/5 4/7 2/5'], ['8 8 h.', '3/7 p3/5 4/7~']),
  markedLine('bridge', ['q 8 8 h', '2/5 3/7 p3/5 h3/7'], ['h h', '=3/7 4/5']),
  markedLine('slip', ['8 8 q h', '2/8 s2/6 3/7 3/5']),
  markedLine('reach', ['8*4 q q', '3/5 h3/7 3/7 S3/9 2/8 =2/8']),
  markedLine('stride', ['8 8 q q q', '3/7 3/7 2/5 3/7 S3/5']),
  markedLine('roll', ['8*6 q', '3/7 p3/5 h3/7 2/5 2/8 p2/5 3/7']),
  markedLine('sigh', ['h q q', '2/8b10 r2/8 p2/5']),
  markedLine('steps', ['8*4 h', '4/5 S4/7 3/5 S3/7 =3/7']),
];

/** What a line shows, for the count: its numbers, how many curves are drawn, and how many slanted lines. */
export function drawnIn(events: readonly PatternEvent[]) {
  return {
    numbers: events.filter(isPlayed).length,
    curves: slurred(events, ['h', 'p', 's', 'r']).length + events.filter(e => e.reach === '=').length,
    lines: events.filter(e => e.reach === 's' || e.reach === 'S').length,
  };
}

// How a note is sounded ---------------------------------------------------------------

/** How a note comes to sound: as the pattern writes it, or picked with a bend, with vibrato, or simply picked. */
export type Way = 'h' | 'p' | 's' | 'S' | '=' | 'r' | 'pick' | 'bend' | 'vibrato' | 'still' | 'off';

/** Lines and what to ring in them, from 1: two notes and the sign between them, or one note with a sign of its own. */
export const WAY_LINES: readonly (MarkedLine & { rings: readonly (readonly [number, number] | readonly [number])[] })[] = [
  { ...markedLine('lick', ['8 8 q 8 8 q', '3/5 h3/7 2/5 2/8 p2/5 3/7~']), rings: [[1, 2], [4, 5], [6]] },
  { ...markedLine('spring', ['q q h', '2/5 h2/8 =2/8']), rings: [[1, 2], [2, 3]] },
  { ...markedLine('skate', ['8 8 q h', '3/5 s3/7 2/5 =2/5']), rings: [[1, 2], [3, 4]] },
  { ...markedLine('jump', ['q*4', '3/7 S3/9 2/10 p2/8']), rings: [[1, 2], [3, 4]] },
  { ...markedLine('moan', ['q h q', '2/5 3/7b9 r3/7']), rings: [[2], [2, 3]] },
  { ...markedLine('drop', ['8 8 q q q', '3/9 s3/7 3/5 4/7 S4/5']), rings: [[1, 2], [4, 5]] },
  { ...markedLine('open', ['8*4 h', '4/2 p4/0 5/2 h5/3 6/3']), rings: [[1, 2], [3, 4]] },
  { ...markedLine('bounce', ['q 8 8 q q', '4/7 4/5 h4/7 p4/5 5/7']), rings: [[3, 4]] },
  { ...markedLine('settle', ['h q q', '2/8b10 r2/8 2/5']), rings: [[1], [1, 2]] },
  { ...markedLine('pour', ['8 8 h q', '2/10 S2/8 3/9~ 3/7']), rings: [[1, 2], [3]] },
  { ...markedLine('tug', ['q q h', '3/5 3/7 3/7b8']), rings: [[3]] },
  { ...markedLine('glue', ['8 8 q h', '4/7 4/7 s4/9 3/7']), rings: [[2, 3]] },
  { ...markedLine('rest', ['q. 8 h', '2/8 p2/5 =2/5']), rings: [[2, 3]] },
];

/** The way a ringed note is sounded. */
export function wayOf(event: PatternEvent): Way {
  const { reach, notes, vibrato } = event;
  if (reach && reach !== 'v') return reach;
  return notes.some(n => n.bend !== undefined) ? 'bend' : vibrato ? 'vibrato' : 'pick';
}

/** The wrong choices, in turn, for each way: the signs it is taken for. "Pick it like any other note" is not offered for a slide that is picked again. */
const WRONG_WAYS: Partial<Record<Way, readonly (readonly [Way, Way, Way])[]>> = {
  h: [['p', 's', '='], ['p', 'S', 'pick'], ['p', '=', 'S']],
  p: [['h', '=', 's'], ['h', 'r', 'pick'], ['h', 'S', '='], ['h', 'r', '=']],
  s: [['S', 'h', '='], ['S', 'p', 'pick'], ['S', 'h', 'pick']],
  S: [['s', 'h', '='], ['s', 'p', '='], ['s', 'p', 'h']],
  '=': [['h', 'pick', 's'], ['pick', 'p', 'r'], ['pick', 'p', 'S']],
  r: [['p', '=', 'pick'], ['h', 'p', '=']],
  bend: [['vibrato', 'off', 'still'], ['off', 'vibrato', 'still']],
  vibrato: [['bend', 'still', 'off'], ['still', 'bend', 'off']],
};

function wayText({ text }: Copy, fret: number): Record<Way, string> {
  const at = text(`a casa ${fret}`, `fret ${fret}`);
  return {
    h: text(`Bater um dedo n${at}, sem palhetar`, `Bring a finger down on ${at}, without picking`),
    p: text('Tirar o dedo puxando a corda, sem palhetar', 'Pull the finger off the string, without picking'),
    s: text(`Escorregar o dedo até ${at}, sem palhetar`, `Slide the finger to ${at}, without picking`),
    S: text(`Escorregar o dedo até ${at} e palhetar de novo`, `Slide the finger to ${at} and pick again`),
    '=': text('Só continuar segurando: ela já está soando', 'Just keep holding: it is already sounding'),
    r: text('Soltar a corda empurrada, sem palhetar', 'Let the pushed string come back, without picking'),
    pick: text('Palhetar, como uma nota qualquer', 'Pick it, like any other note'),
    bend: text('Palhetar e empurrar a corda, para o som subir', 'Pick it and push the string, so the pitch goes up'),
    vibrato: text('Palhetar e balançar o som, de leve', 'Pick it and rock the pitch gently'),
    still: text('Palhetar e deixar a nota parada', 'Pick it and hold it still'),
    off: text('Palhetar e escorregar o dedo para outra casa', 'Pick it and slide the finger to another fret'),
  };
}

/** What the sign of the picked way looks like, against the one drawn between frets `a` and `b`. */
function whyNotWay({ text }: Copy, right: Way, picked: Way, a: number, b: number): string {
  switch (picked) {
    case 'h': return right === 'p'
      ? text(`O hammer-on vai para uma nota mais aguda. Aqui o número desce, de ${a} para ${b}.`, `A hammer-on goes to a higher note. Here the number goes down, from ${a} to ${b}.`)
      : right === '=' ? text('Os dois números são iguais: não há outra casa para bater.', 'The two numbers are the same: there is no other fret to hammer.')
        : right === 'r' ? text('Um hammer-on tem uma curva entre dois números que sobem. Aqui uma seta desce do bend.', 'A hammer-on has a curve between two numbers that go up. Here an arrow comes down from the bend.')
          : text('A linha inclinada pede um slide: o mesmo dedo viaja sem sair da corda.', 'The slanted line asks for a slide: the same finger travels without leaving the string.');
    case 'p': return right === 'h'
      ? text(`O pull-off vai para uma nota mais grave. Aqui o número sobe, de ${a} para ${b}.`, `A pull-off goes to a lower note. Here the number goes up, from ${a} to ${b}.`)
      : right === '=' ? text('Os dois números são iguais: não há outra nota por baixo do dedo.', 'The two numbers are the same: there is no other note behind the finger.')
        : right === 'r' ? text('No pull-off há uma curva entre dois números diferentes. Aqui uma seta desce do bend.', 'A pull-off has a curve between two different numbers. Here an arrow comes down from the bend.')
          : text('A linha inclinada pede um slide: o mesmo dedo viaja sem sair da corda.', 'The slanted line asks for a slide: the same finger travels without leaving the string.');
    case 's': return right === 'S'
      ? text('Para a segunda nota não ser palhetada, haveria uma curva por cima da linha.', 'For the second note not to be picked, there would be a curve over the line.')
      : text('O slide tem uma linha inclinada entre os números. Aqui há só a curva.', 'A slide has a slanted line between the numbers. Here there is only the curve.');
    case 'S': return right === 's'
      ? text('Seria assim sem a curva. Debaixo dela, só a primeira nota é palhetada.', 'It would be so without the curve. Under it, only the first note is picked.')
      : text('O slide tem uma linha inclinada entre os números. Aqui há só a curva.', 'A slide has a slanted line between the numbers. Here there is only the curve.');
    case '=': return right === 'r'
      ? text('Os parênteses dizem que ela não é palhetada, mas a seta diz que o som desce.', 'The parentheses say it is not picked, but the arrow says the pitch comes down.')
      : text(`A ligadura de valor junta duas notas iguais. Aqui os números mudam, de ${a} para ${b}: as duas soam.`, `A tie joins two notes that are the same. Here the numbers change, from ${a} to ${b}: both sound.`);
    case 'r': return text('Soltar um bend é uma seta que desce de uma nota empurrada.', 'Releasing a bend is an arrow that comes down from a pushed note.');
    case 'pick': return right === '=' || right === 'r'
      ? text('O número entre parênteses não é palhetado de novo.', 'A number in parentheses is not picked again.')
      : text('Debaixo de uma curva, só a primeira nota é palhetada.', 'Under a curve, only the first note is picked.');
    case 'bend': return text('O bend é uma seta que sobe, com “½”, “1” ou “full” na ponta.', 'A bend is an arrow going up, with “½”, “1” or “full” at its tip.');
    case 'vibrato': return text('O vibrato é uma linha ondulada, não uma seta.', 'Vibrato is a wavy line, not an arrow.');
    case 'still': return text('Uma nota parada não leva sinal nenhum.', 'A note held still has no sign at all.');
    case 'off': return text('O slide é uma linha inclinada e reta.', 'A slide is a straight, slanted line.');
  }
}

/** The sign, the hands and the sound of each way. */
function wayExplained({ text }: Copy, way: Way, a: number, b: number): string {
  switch (way) {
    case 'h': return text(
      `Uma curva e um número que sobe, de ${a} para ${b}: é um hammer-on (ligado ascendente). Palhete a primeira e bata outro dedo na casa ${b}, perto do traste, com a primeira casa ainda apertada. A segunda nota soa mais macia, sem o ataque da palheta.`,
      `A curve and a number that goes up, from ${a} to ${b}: it is a hammer-on. Pick the first note and bring another finger down on fret ${b}, close to the fret wire, with the first one still pressed. The second note sounds softer, without the attack of the pick.`,
    );
    case 'p': return text(
      `Uma curva e um número que desce, de ${a} para ${b}: é um pull-off (ligado descendente). ${b === 0 ? 'Tire o dedo puxando a corda um pouco para baixo: a corda solta soa sem palheta.' : `O dedo da casa ${b} já está no lugar; tire o outro puxando a corda um pouco para baixo, e ela soa sem palheta.`}`,
      `A curve and a number that goes down, from ${a} to ${b}: it is a pull-off. ${b === 0 ? 'Take the finger off with a slight downward pull: the open string sounds without the pick.' : `The finger on fret ${b} is already in place; take the other one off with a slight downward pull, and the string sounds without the pick.`}`,
    );
    case 's': return text(
      `Linha inclinada com uma curva por cima: slide sem palhetar a segunda nota. O dedo vai da casa ${a} à ${b} apertando a corda o caminho todo, e o som escorrega com ele.`,
      `A slanted line with a curve over it: a slide in which the second note is not picked. The finger goes from fret ${a} to ${b} pressing the string all the way, and the pitch slides with it.`,
    );
    case 'S': return text(
      `Linha inclinada sem curva: o dedo escorrega da casa ${a} à ${b} e a palheta toca de novo na chegada. Nem toda tablatura faz essa diferença; quando em dúvida, ouça a gravação.`,
      `A slanted line with no curve: the finger slides from fret ${a} to ${b} and the pick plays again on arrival. Not every tab makes this distinction; when in doubt, listen to the recording.`,
    );
    case '=': return text(
      'A curva junta duas notas iguais: é uma ligadura de valor, a do Módulo 5. O som é um só, com as duas durações somadas; os parênteses lembram que não se toca de novo.',
      'The curve joins two notes that are the same: it is a tie, the one from Module 5. There is one sound, as long as both together; the parentheses remind you not to play it again.',
    );
    case 'r': return text(
      `A seta desce: é a soltura do bend. A corda empurrada volta devagar ao lugar, ainda apertada, e o som desce até a nota da casa ${b}, sem outra palhetada.`,
      `The arrow comes down: it is the release of the bend. The pushed string goes slowly back to its place, still pressed, and the pitch comes down to the note of fret ${b}, with no other pick stroke.`,
    );
    case 'bend': return text(
      'A seta que sobe é um bend: palhete e empurre a corda pelo braço, com os dedos de trás ajudando, até o som chegar aonde a ponta da seta diz.',
      'The arrow going up is a bend: pick, then push the string across the neck, with the fingers behind helping, until the pitch gets to where the tip of the arrow says.',
    );
    case 'vibrato': return text(
      'A linha ondulada é vibrato: palhete, deixe a nota firmar e balance a corda com o pulso, em bends bem pequenos que sempre voltam à nota.',
      'The wavy line is vibrato: pick, let the note settle, then rock the string from the wrist, in very small bends that always come back to the note.',
    );
    default: throw new Error(`No sign asks for "${way}"`);
  }
}

// Which fret a bend must sound like ------------------------------------------------------

/**
 * Lines on the tab alone, since the staff writes a bent note where it sounds.
 * `whole`: how this one writes a bend of a whole step, since tabs differ. The
 * ringed note is a bend of a half or a whole step, the note a bend is let
 * down to, or a plain note whose neighbor has the arrow.
 */
export const BEND_LINES: readonly (MarkedLine & { whole: WholeBend; rings: readonly number[] })[] = [
  { ...markedLine('blue', ['q h q', '2/5 3/7b9 r3/7']), whole: 'full', rings: [2, 3] },
  { ...markedLine('high', ['q h q', '1/5 2/8b10 2/5']), whole: '1', rings: [2] },
  { ...markedLine('shade', ['q q h', '3/5 3/7b8 4/7']), whole: 'full', rings: [2] },
  { ...markedLine('minor', ['q h q', '2/7 3/9b10 r3/9']), whole: '1', rings: [2, 3] },
  { ...markedLine('wide', ['h q q', '2/10b12 r2/10 2/8']), whole: '1', rings: [1, 2] },
  { ...markedLine('double', ['q q h', '2/8 2/8b10 1/5']), whole: 'full', rings: [1] },
  { ...markedLine('edge', ['h h', '1/8b9 1/5']), whole: 'full', rings: [1] },
  { ...markedLine('low', ['q h q', '2/3 2/6b8 3/5']), whole: '1', rings: [2] },
  { ...markedLine('third', ['q h q', '2/3 3/5b7 r3/5']), whole: 'full', rings: [2, 3] },
  { ...markedLine('dark', ['q q h', '1/7 2/10b11 3/9']), whole: 'full', rings: [2] },
  { ...markedLine('top', ['q h q', '1/10 1/10b12 2/10']), whole: '1', rings: [1, 2] },
  { ...markedLine('half', ['q h q', '2/5 3/7b8 r3/7']), whole: 'full', rings: [2] },
];

const placesOf = (midi: number): FretPosition[] => STRINGS.flatMap(string =>
  Array.from({ length: NECK_FRETS + 1 }, (_, fret) => ({ string, fret })).filter(p => soundingMidi(p) === midi));

export function slurQuestions(c: Copy): QuizQuestion[][] {
  const { text, language } = c;

  const lines = PICKED_LINES.map(eventsOf);
  const answers = lines.map(events => events.filter(isPicked).length);
  const windows = assignNumberWindows(answers, lines.map(events => {
    const { numbers, curves } = drawnIn(events);
    return [numbers, numbers - curves, numbers - 1];
  }));
  const NOT_PICKED: Partial<Record<NonNullable<PatternEvent['reach']>, string>> = {
    h: 'hammer-on', p: 'pull-off', s: text('slide com curva', 'slide with a curve'), r: text('bend solto', 'bend let go'), '=': text('ligadura de valor', 'tie'),
  };
  const picks = PICKED_LINES.map((line, i): QuizQuestion => {
    const events = lines[i];
    const answer = answers[i];
    const { numbers } = drawnIn(events);
    const silent = events.filter(e => isPlayed(e) && !isPicked(e)).map(e => `${NOT_PICKED[e.reach!]} ${whereIn(e, line.bars, language)}`);
    const sum = silent.length
      ? text(
        `${numbers} números − ${silent.length} que não ${silent.length === 1 ? 'é palhetado' : 'são palhetados'} (${listed(silent, language)}) = ${answer} ${answer === 1 ? 'palhetada' : 'palhetadas'}.`,
        `${numbers} numbers − ${silent.length} not picked (${listed(silent, language)}) = ${answer} ${answer === 1 ? 'pick' : 'picks'}.`,
      )
      : text(`Todos os ${numbers} números são palhetados.`, `All ${numbers} numbers are picked.`);
    const chained = slurred(events, ['h', 'p', 's', 'r']).some(group => group.length > 2);
    const also = [
      chained && text('Uma curva pode cobrir três notas: só a primeira é palhetada.', 'One curve can cover three notes: only the first is picked.'),
      events.some(e => e.reach === 'S') && text('A linha inclinada sem curva é um slide em que a segunda nota é palhetada.', 'A slanted line with no curve is a slide in which the second note is picked.'),
      events.some(e => e.reach === 'r') && text('No bend, a corda sobe e desce com uma palhetada só.', 'In a bend, the string goes up and comes back on a single stroke.'),
    ].filter(Boolean);
    const visual = chart(line.bars, { letters: false });
    return {
      id: `picks-${line.id}`,
      prompt: text('Quantas vezes a mão da palheta toca nesta linha?', 'How many times does the picking hand play in this line?'),
      answer: { kind: 'choice', visual, choices: [0, 1, 2, 3].map(k => String(windows[i] + k)).map(value => ({ value, label: value })), correct: String(answer) },
      explanation: [sum, ...also].join(' '),
      // Drawn again with the letters.
      feedbackVisual: chart(line.bars),
      sound: markedSound(line.bars),
      timeScale: 2,
    };
  });

  // Each way's wrong choices are taken in turn.
  const seen = new Map<Way, number>();
  const ways = WAY_LINES.flatMap(line => line.rings.map((ring): QuizQuestion => {
    const events = eventsOf(line);
    const target = events[ring[ring.length - 1] - 1];
    const right = wayOf(target);
    const fretOf = (event: PatternEvent) => event.notes[0].fret;
    const [a, b] = [ring.length > 1 ? fretOf(events[ring[0] - 1]) : fretOf(target), fretOf(target)];
    const turn = seen.get(right) ?? 0;
    seen.set(right, turn + 1);
    const wrongs = WRONG_WAYS[right]!;
    const labels = wayText(c, b);
    const choices: Choice[] = [
      { value: right, label: labels[right] },
      ...wrongs[turn % wrongs.length].map(way => ({ value: way, label: labels[way], why: whyNotWay(c, right, way, a, b) })),
    ];
    const highlight = ring.map(n => n - 1);
    return {
      id: `way-${line.id}-${ring[ring.length - 1]}`,
      prompt: ring.length > 1
        ? text('Como você faz soar a segunda nota circulada?', 'How do you sound the second ringed note?')
        : text('O que você faz com a nota circulada?', 'What do you do with the ringed note?'),
      answer: { kind: 'choice', visual: chart(line.bars, { letters: false, highlight }), choices: shuffle(choices), correct: right },
      explanation: wayExplained(c, right, a, b),
      feedbackVisual: chart(line.bars, { highlight }),
      sound: markedSound(line.bars),
      timeScale: 1.75,
    };
  }));

  const bends = BEND_LINES.flatMap(line => line.rings.map((ring): QuizQuestion => {
    const events = eventsOf(line);
    const event = events[ring - 1];
    const [note] = event.notes;
    const target: FretPosition = { string: note.string, fret: note.bend ?? note.fret };
    const midi = noteSound(note);
    const accepts = placesOf(midi);
    const label = c.shortPitch(midi % 12);
    const others = accepts.filter(p => p.string !== target.string);
    const sign = note.bend === undefined ? '' : note.bend - note.fret === 1 ? '½' : line.whole;
    const from = event.reach === 'r' ? noteBefore(events, event)! : undefined;
    const read = note.bend !== undefined
      ? sign === '½'
        ? text(`A seta sobe até “½”: meio tom, uma casa acima da ${note.fret}.`, `The arrow goes up to “½”: a half step, one fret above fret ${note.fret}.`)
        : `${text(`A seta sobe até “${sign}”: um tom, duas casas acima da ${note.fret}.`, `The arrow goes up to “${sign}”: a whole step, two frets above fret ${note.fret}.`)}${sign === '1'
          ? ` ${text('Este “1” é um tom, não uma casa; outras tablaturas escrevem “full”.', 'This “1” is one whole step, not one fret; other tabs write “full”.')}` : ''}`
      : from
        ? text(
          `A seta desce até o número entre parênteses: o bend, que soava como a casa ${from.notes[0].bend}, é solto e volta à casa ${note.fret}.`,
          `The arrow comes down to the number in parentheses: the bend, which sounded like fret ${from.notes[0].bend}, is let go and comes back to fret ${note.fret}.`,
        )
        : text(`A seta sai da nota seguinte. A circulada não tem bend: soa como a própria casa ${note.fret}.`, `The arrow starts at the next note. The ringed one has no bend: it sounds like its own fret ${note.fret}.`);
    const practice = note.bend !== undefined ? ` ${text(
      `Toque primeiro a casa ${target.fret} e guarde o som; depois empurre a ${note.fret} até chegar nele.`,
      `Play fret ${target.fret} first and keep its sound in mind; then push from fret ${note.fret} until you get there.`,
    )}` : '';
    const also = others.length ? ` ${text(`A mesma nota também está em: ${others.map(c.where).join(' / ')}.`, `The same note is also at ${others.map(c.where).join(' / ')}.`)}` : '';
    return {
      id: `bend-${line.id}-${ring}`,
      prompt: text('Que nota deve soar no lugar circulado? Toque-a no braço, na casa em que ela soa sem bend.', 'Which note must sound at the ringed place? Tap it on the neck, at the fret where it sounds without a bend.'),
      answer: {
        kind: 'board', accepts, board: { stringLabels: 'name', showFretNumbers: true },
        visual: chart(line.bars, { staff: false, whole: line.whole, highlight: [ring - 1] }),
      },
      explanation: `${read} ${capital(c.where(target))}: ${label}.${practice}${also}`,
      reveal: {
        stringLabels: 'name', showFretNumbers: true,
        markers: [
          { ...target, label, tone: 'accent' },
          ...others.map(p => ({ ...p, label, tone: 'plain' as const })),
          ...(note.bend !== undefined ? [{ string: note.string, fret: note.fret, label: String(note.fret), tone: 'quiet' as const }] : []),
        ],
      },
      sound: markedSound(line.bars),
      timeScale: 1.75,
    };
  }));

  return [picks, ways, bends];
}
