import { melodyLine, rhythmLine, type MelodyStyle, type RhythmStyle } from '../lines';
import type { Text } from '../text';
import type { Exercise, Part } from './types';

// What to read at first sight. The lines are not written here: src/practice/
// lines.ts makes a new one each time, in these styles, which follow the order
// of the course.

const EVEN: RhythmStyle = { plain: ['q q', 'h'], about: ['q q'] };
const EIGHTHS: RhythmStyle = { plain: ['q q', 'q q', 'h'], about: ['8 8 q', 'q 8 8'] };
const LONG_SHORT: RhythmStyle = { plain: ['q q', '8 8 q', 'q 8 8'], about: ['q. 8', '8 q 8', 'q 8r 8', 'q qr'], has: ['r', '.'], ties: true };

type LineInfo = Pick<Part, 'id' | 'tempo'> & { name: Text; note?: Text };
/** The line that stands for a part where none has been made yet: in its description and in the tests. */
const EXAMPLE = 1;
const rhythm = (info: LineInfo, style: RhythmStyle, place = '3/5'): Part => {
  const deal = (seed: number) => rhythmLine(style, place, seed);
  return { ...info, deal, bars: deal(EXAMPLE) };
};
const melody = (info: LineInfo, style: MelodyStyle): Part => {
  const deal = (seed: number, weak?: readonly string[]) => melodyLine(style, seed, weak);
  return { ...info, deal, bars: deal(EXAMPLE) };
};

const FIRST = { position: 'first', range: ['e/3', 'g#/5'], leap: 9 } as const;
const FIFTH = { position: 'fifth', range: ['a/3', 'c/6'], leap: 9 } as const;
const PLAIN: MelodyStyle['keys'] = [['C', 'major'], ['C', 'minor']];

/** What the four of them have in common: how to look at a line, and what to do when it goes wrong. */
const LOOK: Text = {
  pt: 'Antes de tocar, olhe a linha por uns dez segundos: armadura, ritmo, nota mais grave e mais aguda.',
  en: 'Before you play, look the line over for about ten seconds: key signature, rhythm, lowest and highest note.',
};
const GO_ON: Text = {
  pt: 'Conte um compasso e toque até o fim sem parar. Se errar, siga: volte a tocar no tempo seguinte.',
  en: 'Count one measure and play to the end without stopping. If you miss a note, keep going and come back in on the next beat.',
};
const CHECK: Text = {
  pt: 'Depois compare com a tablatura, que só então aparece, e ouça a linha.',
  en: 'Then check it against the tab, which appears only at that point, and listen to the line.',
};
const STOPS = {
  fault: { pt: 'Você para e volta para consertar a nota.', en: 'You stop and go back to fix the note.' },
  fix: { pt: 'Baixe o andamento até conseguir ir ao fim. Numa banda, a música não espera.', en: 'Lower the tempo until you can reach the end. In a band, the music does not wait.' },
};

export const READING: Exercise[] = [
  {
    id: 'read-rhythm', technique: 'rhythm-reading', level: 'easy', styles: [], minutes: 4, hands: 'any', reads: true,
    title: { pt: 'Ritmo à primeira vista', en: 'Rhythm at first sight' },
    purpose: {
      pt: 'Ler o ritmo de uma linha nova, sem se preocupar com as notas.',
      en: 'Read the rhythm of a new line without having to think about the notes.',
    },
    how: [
      { pt: 'Toque tudo numa nota só, o {C} da corda 3, casa 5. Na parte 5, nas cordas abafadas.', en: 'Play everything on one note, the {C} on string 3, fret 5. In part 5, on muted strings.' },
      { pt: 'Antes de tocar, olhe a linha por uns dez segundos e conte em silêncio o compasso mais cheio.', en: 'Before you play, look the line over for about ten seconds and count the fullest measure in your head.' },
      { pt: 'Conte em voz alta enquanto toca. Nas pausas, alivie o dedo para a corda calar.', en: 'Count aloud as you play. On the rests, release the finger so the string goes quiet.' },
      GO_ON, CHECK,
    ],
    parts: [
      rhythm({
        id: 'quarters', name: { pt: 'Semínimas, mínimas e pausas', en: 'Quarters, halves and rests' }, tempo: { start: 60, goal: 100 },
      }, { plain: ['q q', 'q q', 'h'], about: ['q qr', 'qr q'], strokes: 24 }),
      rhythm({
        id: 'eighths', name: { pt: 'Colcheias', en: 'Eighths' }, tempo: { start: 60, goal: 96 },
        note: { pt: 'Palheta para baixo no tempo e para cima no “e”.', en: 'Pick down on the beat and up on the “and”.' },
      }, { plain: ['q q', 'h', 'q qr'], about: ['8 8 q', 'q 8 8', '8 8 8 8'], strokes: 24 }),
      rhythm({
        id: 'offbeats', name: { pt: 'Contratempos', en: 'Off the beat' }, tempo: { start: 50, goal: 84 },
        note: { pt: 'A pausa cai no tempo e a nota, no “e”. A mão desce em silêncio e toca subindo.', en: 'The rest falls on the beat and the note on the “and”. The hand goes down in silence and plays on its way up.' },
      }, { plain: ['q q', '8 8 q', 'q 8 8'], about: ['8r 8 q', 'q 8r 8', '8r 8 8r 8', '8r 8 8 8'], strokes: 24 }),
      rhythm({
        id: 'dots', name: { pt: 'Pontos e ligaduras', en: 'Dots and ties' }, tempo: { start: 50, goal: 84 },
        note: { pt: 'Uma nota ligada não é tocada de novo: conte o tempo dela e deixe soar.', en: 'A tied note is not played again: count its beat and let it ring.' },
      }, { plain: ['q q', '8 8 q', 'q 8 8'], about: ['q. 8', '8 q 8'], has: ['.'], ties: true, strokes: 24 }),
      rhythm({
        id: 'sixteenths', name: { pt: 'Semicolcheias abafadas', en: 'Muted sixteenths' }, tempo: { start: 44, goal: 72 },
        note: { pt: 'Encoste a mão do braço nas cordas, sem apertar: só o ataque soa. A mão da palheta não para.', en: 'Rest the fretting hand on the strings without pressing: only the attack sounds. The picking hand never stops.' },
      }, { plain: ['q q', '8 8 q', 'q 8 8'], about: ['16 16 16 16 q', '8 16 16 q', '16 16 8 q', 'q 8 16 16', 'q 16 16 8', '8. 16 q', 'q 8. 16'], strokes: 12 }, '3/x'),
      rhythm({
        id: 'triplets', name: { pt: 'Tercinas', en: 'Triplets' }, tempo: { start: 50, goal: 80 },
        note: { pt: 'Três notas iguais num tempo. Diga “um-tri-pla” onde houver um 3.', en: 'Three even notes in a beat. Say “trip-uh-let” wherever there is a 3.' },
      }, { plain: ['q q', '8 8 q', 'q 8 8'], about: ['8t 8t 8t q', 'q 8t 8t 8t', '8t 8t 8t 8 8', '8 8 8t 8t 8t'] }),
    ],
    done: {
      pt: 'Três linhas novas seguidas, certas de primeira, no andamento da meta.',
      en: 'Three new lines in a row, right the first time, at the goal tempo.',
    },
    faults: [
      { fault: { pt: 'As notas longas ficam curtas.', en: 'The long notes come out short.' }, fix: { pt: 'Conte os tempos dentro da nota: “um, dois”.', en: 'Count the beats inside the note: “one, two”.' } },
      STOPS,
    ],
    music: { pt: 'Escolha uma partitura qualquer e bata só o ritmo da melodia antes de tocar as notas.', en: 'Take any piece of sheet music and tap only the rhythm of the melody before you play its notes.' },
  },
  {
    id: 'read-first', technique: 'melody-reading', level: 'easy', styles: [], minutes: 5, hands: 'any', reads: true,
    title: { pt: 'Melodia à primeira vista', en: 'Melody at first sight' },
    purpose: {
      pt: 'Ler na pauta uma melodia que você nunca viu e tocar de primeira, com a mão na primeira posição.',
      en: 'Read a melody you have never seen from the staff and play it the first time through, with the hand in first position.',
    },
    before: ['read-rhythm'],
    how: [
      LOOK,
      { pt: 'Mão na primeira posição: cada dedo cuida de uma casa, da 1 à 4. Olhe para a pauta, não para a mão.', en: 'Hand in first position: one finger per fret, from 1 to 4. Keep your eyes on the staff, not on your hand.' },
      { pt: 'Leia os desenhos, não nota por nota: sobe por graus conjuntos, repete, salta uma terça.', en: 'Read shapes instead of single notes: going up by step, repeating, skipping a third.' },
      GO_ON, CHECK,
    ],
    parts: [
      melody({
        id: 'high', name: { pt: 'Cordas 1 a 3', en: 'Strings 1 to 3' }, tempo: { start: 50, goal: 84 },
        note: { pt: 'Do {G} da corda 3 solta ao {G} da corda 1. A tônica é {C} ou {A}.', en: 'From {G} on the open 3rd string to {G} on the 1st. The home note is {C} or {A}.' },
      }, { rhythm: EVEN, keys: PLAIN, position: 'first', range: ['g/4', 'g/5'], leap: 7 }),
      melody({
        id: 'low', name: { pt: 'Cordas 4 a 6', en: 'Strings 4 to 6' }, tempo: { start: 46, goal: 80 },
        note: { pt: 'Quase tudo fica abaixo da pauta: conte as linhas suplementares.', en: 'Almost all of it sits below the staff: count the ledger lines.' },
      }, { rhythm: EVEN, keys: PLAIN, position: 'first', range: ['e/3', 'f/4'], leap: 7 }),
      melody({
        id: 'eighths', name: { pt: 'As seis cordas, com colcheias', en: 'All six strings, with eighths' }, tempo: { start: 46, goal: 76 },
      }, { ...FIRST, rhythm: EIGHTHS, keys: PLAIN }),
      melody({
        id: 'rests', name: { pt: 'Com pausas, pontos e ligaduras', en: 'With rests, dots and ties' }, tempo: { start: 44, goal: 72 },
      }, { ...FIRST, rhythm: LONG_SHORT, keys: PLAIN }),
    ],
    done: {
      pt: 'Três linhas novas seguidas, certas de primeira, no andamento da meta.',
      en: 'Three new lines in a row, right the first time, at the goal tempo.',
    },
    faults: [
      STOPS,
      { fault: { pt: 'Você olha para a mão a cada nota.', en: 'You look at your hand for every note.' }, fix: { pt: 'Fique só nas cordas 1 a 3 até a mão achar as casas sozinha.', en: 'Stay on strings 1 to 3 until the hand finds the frets by itself.' } },
    ],
    music: { pt: 'Abra um songbook de melodias simples e leia uma nova por dia, uma vez só.', en: 'Open a book of simple tunes and read a new one every day, once.' },
  },
  {
    id: 'read-keys', technique: 'melody-reading', level: 'medium', styles: [], minutes: 5, hands: 'any', reads: true,
    title: { pt: 'Melodias com armadura', en: 'Melodies with a key signature' },
    purpose: {
      pt: 'Lembrar os sustenidos e bemóis da armadura enquanto lê, sem que eles apareçam ao lado das notas.',
      en: 'Keep the sharps and flats of the key signature in mind as you read, with nothing written beside the notes.',
    },
    before: ['read-first'],
    how: [
      { pt: 'Diga em voz alta quais notas a armadura muda e ache cada uma na linha antes de tocar.', en: 'Say aloud which notes the signature changes, and find each of them in the line before you play.' },
      { pt: 'Todas as melodias ficam na primeira posição e terminam na tônica.', en: 'Every melody stays in first position and ends on its home note.' },
      GO_ON, CHECK,
    ],
    parts: [
      melody({
        id: 'one', name: { pt: 'Um sustenido ou um bemol', en: 'One sharp or one flat' }, tempo: { start: 46, goal: 76 },
      }, { ...FIRST, rhythm: EIGHTHS, keys: [['G', 'major'], ['G', 'minor'], ['F', 'major'], ['F', 'minor']] }),
      melody({
        id: 'two', name: { pt: 'Dois', en: 'Two' }, tempo: { start: 44, goal: 72 },
      }, { ...FIRST, rhythm: EIGHTHS, keys: [['D', 'major'], ['D', 'minor'], ['Bb', 'major'], ['Bb', 'minor']] }),
      melody({
        id: 'more', name: { pt: 'Três ou quatro sustenidos', en: 'Three or four sharps' }, tempo: { start: 40, goal: 66 },
      }, { ...FIRST, rhythm: EIGHTHS, keys: [['A', 'major'], ['A', 'minor'], ['E', 'major'], ['E', 'minor']] }),
      melody({
        id: 'raised', name: { pt: 'Menor com a sétima elevada', en: 'Minor with a raised seventh' }, tempo: { start: 40, goal: 66 },
        note: { pt: 'Um sinal escrito ao lado da nota vale até a barra de compasso.', en: 'A sign written beside a note holds until the bar line.' },
      }, { ...FIRST, rhythm: EIGHTHS, keys: [['C', 'minor'], ['G', 'minor'], ['F', 'minor'], ['D', 'minor']], raised: true }),
    ],
    done: {
      pt: 'Três linhas novas seguidas, em tons diferentes, certas de primeira.',
      en: 'Three new lines in a row, in different keys, right the first time.',
    },
    faults: [
      { fault: { pt: 'Você esquece o sustenido no meio da linha.', en: 'You forget the sharp halfway through the line.' }, fix: { pt: 'Antes de tocar a linha, toque a escala do tom uma vez.', en: 'Play the scale of the key once before you play the line.' } },
      STOPS,
    ],
    music: { pt: 'Leia a melodia de uma música que você conhece num tom com armadura e confira de ouvido.', en: 'Read the melody of a song you know in a key with a signature, and check it by ear.' },
  },
  {
    id: 'read-fifth', technique: 'melody-reading', level: 'medium', styles: [], minutes: 5, hands: 'any', reads: true,
    title: { pt: 'Leitura na quinta posição', en: 'Reading in fifth position' },
    purpose: {
      pt: 'Ler longe das cordas soltas: as mesmas notas em outro lugar, e as agudas que só cabem ali.',
      en: 'Read away from the open strings: the same notes in another place, and the high ones that only fit there.',
    },
    before: ['fifth-position', 'read-first'],
    how: [
      { pt: 'Um dedo por casa, da 5 à 8. Três notas não cabem ali: o {B} da 3ª linha, o {F#} do 1º espaço e o {C#} da 1ª linha suplementar abaixo da pauta. Abra a mão: dedo 4 na casa 9 ou dedo 1 na casa 4.', en: 'One finger per fret, from 5 to 8. Three notes do not fit there: {B} on the 3rd line, {F#} in the 1st space and {C#} on the 1st ledger line below. Stretch for them: finger 4 at fret 9 or finger 1 at fret 4.' },
      LOOK,
      { pt: 'Nenhuma corda solta: se a mão quiser voltar para a casa 1, baixe o andamento.', en: 'No open strings: if your hand wants to go back to fret 1, lower the tempo.' },
      GO_ON, CHECK,
    ],
    parts: [
      melody({
        id: 'naturals', name: { pt: 'Sem armadura', en: 'No key signature' }, tempo: { start: 46, goal: 76 },
      }, { ...FIFTH, rhythm: EVEN, keys: PLAIN }),
      melody({
        id: 'signs', name: { pt: 'Com armadura', en: 'With a key signature' }, tempo: { start: 42, goal: 70 },
      }, { ...FIFTH, rhythm: EIGHTHS, keys: [['G', 'major'], ['G', 'minor'], ['F', 'major'], ['F', 'minor'], ['D', 'major'], ['D', 'minor']] }),
      melody({
        id: 'rests', name: { pt: 'Com pausas, pontos e ligaduras', en: 'With rests, dots and ties' }, tempo: { start: 40, goal: 66 },
      }, { ...FIFTH, rhythm: LONG_SHORT, keys: [...PLAIN, ['G', 'major'], ['F', 'major']] }),
    ],
    done: {
      pt: 'Três linhas novas seguidas, certas de primeira, sem sair da posição.',
      en: 'Three new lines in a row, right the first time, without leaving the position.',
    },
    faults: [
      { fault: { pt: 'Você lê na primeira posição e traduz para a quinta.', en: 'You read in first position and translate to fifth.' }, fix: { pt: 'Diga o nome das notas de cada corda nas casas 5 a 8 antes de começar.', en: 'Name the notes of each string from fret 5 to 8 before you start.' } },
      STOPS,
    ],
    music: { pt: 'Toque uma melodia que você já lê na primeira posição, agora inteira na quinta.', en: 'Take a melody you already read in first position and play all of it in fifth.' },
  },
];
