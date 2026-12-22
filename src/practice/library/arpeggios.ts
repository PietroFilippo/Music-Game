import { bar } from '../pattern';
import { namesIn, triadIn, type TriadShape } from '../shapes';
import type { Exercise } from './types';

const reversed = (row: string) => row.split(' ').reverse().join(' ');
/** Three strings swept down and back, twice, in triplets. Notes and fingers are written once, going down. */
const sweep = (notes: string, fingers: string, root: string, chord: string) =>
  bar('8t*12', `${notes} ${reversed(notes)} ${notes} ${reversed(notes)}`,
    { fingers: `${fingers} ${reversed(fingers)}`, strokes: 'D*3 U*3', chords: `${chord} -*11`, root });
/** The same sweep and back, ending on a held note. */
const lastSweep = (notes: string, fingers: string, root: string, chord: string) =>
  bar('8t*9 q', `${notes} ${reversed(notes)} ${notes}`.split(' ').slice(0, 9).join(' ') + ` =${notes.split(' ')[2]}`,
    { fingers: `${fingers} ${reversed(fingers)} ${fingers} -`, strokes: 'D*3 U*3 D*3 -', chords: `${chord} -*9`, root });

// The teacher's ten shapes (src/music/handouts.ts), in A, with the fingers of
// docs/practice/PICKING-ARPEGGIOS.md, part 4. Major and minor of a shape share its place on the neck.
const SHAPES: Record<'E' | 'A' | 'D' | 'C' | 'G', TriadShape> = {
  E: { major: '6/5 5/4 5/7 4/7 3/6 2/5 1/5', majorFingers: '2 1 4 4 3 2 2', minor: '6/5 6/8 5/7 4/7 3/5 2/5 1/5 1/8', minorFingers: '1 4 3 3 1 1 1 4' },
  A: { major: '6/12 5/12 4/11 4/14 3/14 2/14 1/12', majorFingers: '2 2 1 3 3 3 1', minor: '6/12 5/12 5/15 4/14 3/14 2/13 1/12', minorFingers: '1 1 4 3 3 2 1' },
  D: { major: '6/9 5/7 4/7 3/6 3/9 2/10 1/9', majorFingers: '4 2 2 1 1 2 1', minor: '6/8 5/7 4/7 4/10 3/9 2/10 1/8', minorFingers: '2 1 1 4 3 4 2' },
  C: { major: '6/9 6/12 5/12 4/11 3/9 2/10 1/9 1/12', majorFingers: '1 4 4 3 1 2 1 4', minor: '6/12 5/12 4/10 3/9 2/10 2/13 1/12', minorFingers: '4 4 2 1 2 4 3' },
  G: { major: '6/5 5/4 4/2 3/2 2/2 2/5 1/5', majorFingers: '4 3 1 1 1 4 4', minor: '6/5 5/3 4/2 3/2 3/5 2/5 1/5', minorFingers: '4 2 1 1 4 4 4' },
};
/** Where the lowest root of each shape is. */
const ROOT_STRING = { E: 6, A: 5, D: 4, C: 5, G: 6 };

export const ARPEGGIOS: Exercise[] = [
  {
    id: 'triad-shape', technique: 'triads', level: 'easy', styles: [], minutes: 4, hands: 'pick', warmup: true,
    title: { pt: 'Conhecer uma forma de tríade', en: 'Know one triad shape' },
    purpose: {
      pt: 'Saber onde estão a fundamental, a terça e a quinta de um acorde no braço.',
      en: 'Know where the root, third and fifth of a chord are on the neck.',
    },
    how: [
      { pt: 'Diga o grau de cada nota em voz alta: 1, 3, 5 (na menor, 1, ♭3, 5). Os graus estão embaixo da tablatura.', en: 'Say each note’s degree aloud: 1, 3, 5 (1, ♭3, 5 in the minor shape). The degrees are under the tab.' },
      { pt: 'Solte cada nota antes da seguinte: é um arpejo, não um acorde.', en: 'Release each note before the next one: it is an arpeggio, not a chord.' },
      { pt: 'Quando souber a forma de cor, passe para outra. As dez formas, cinco maiores e cinco menores, estão na Consulta.', en: 'When you know the shape by heart, move on to another. All ten shapes, five major and five minor, are in Reference.' },
    ],
    parts: [
      {
        id: 'major', name: { pt: 'Maior, forma E', en: 'Major, E shape' }, tempo: { start: 60, goal: 80 }, notes: 'A C# E',
        bars: [
          bar('q*4', '6/5 5/4 5/7 4/7', { fingers: '2 1 4 4', strokes: 'D U', chords: 'A -*3', root: 'A' }),
          bar('q*4', '3/6 2/5 1/5 2/5', { fingers: '3 2 2 2', strokes: 'D U', root: 'A' }),
          bar('q*4', '3/6 4/7 5/7 5/4', { fingers: '3 4 4 1', strokes: 'D U', root: 'A' }),
          bar('w', '6/5', { fingers: '2', strokes: 'D', root: 'A' }),
        ],
      },
      {
        id: 'minor', name: { pt: 'Menor, forma E', en: 'Minor, E shape' }, tempo: { start: 60, goal: 80 }, notes: 'A C E',
        bars: [
          bar('q*4', '6/5 6/8 5/7 4/7', { fingers: '1 4 3 3', strokes: 'D U', chords: 'Am -*3', root: 'A' }),
          bar('q*4', '3/5 2/5 1/5 1/8', { fingers: '1 1 1 4', strokes: 'D U', root: 'A' }),
          bar('q*4', '1/5 2/5 3/5 4/7', { fingers: '1 1 1 3', strokes: 'D U', root: 'A' }),
          bar('q q h', '5/7 6/8 6/5', { fingers: '3 4 1', strokes: 'D U D', root: 'A' }),
        ],
      },
      {
        id: 'joined', name: { pt: 'Duas formas ligadas', en: 'Two shapes joined' }, tempo: { start: 60, goal: 80 }, notes: 'A C# E',
        note: { pt: 'As formas E e D se encontram na corda 3: o dedo 2 desliza da casa 6 para a 9.', en: 'The E and D shapes meet on string 3: finger 2 slides from fret 6 to 9.' },
        bars: [
          bar('8*8', '6/5 5/4 5/7 4/7 3/6 s3/9 2/10 1/9', { fingers: '2 1 4 4 2 2 4 3', strokes: 'D U', chords: 'A -*7', root: 'A' }),
          bar('8*8', '1/9 2/10 3/9 s3/6 4/7 5/7 5/4 6/5', { fingers: '3 4 2 2 4 4 1 2', strokes: 'D U', root: 'A' }),
        ],
      },
    ],
    done: {
      pt: 'Você toca a forma e diz os graus sem olhar para o desenho.',
      en: 'You play the shape and name the degrees without looking at the diagram.',
    },
    faults: [
      { fault: { pt: 'Você pensa em casas, não em graus.', en: 'You think of frets, not of degrees.' }, fix: { pt: 'Toque só as fundamentais da forma, depois só as terças.', en: 'Play only the roots of the shape, then only the thirds.' } },
      { fault: { pt: 'As notas se sobrepõem.', en: 'The notes ring together.' }, fix: { pt: 'Alivie o dedo assim que a nota seguinte tocar.', en: 'Release the finger as soon as the next note plays.' } },
    ],
    music: { pt: 'Escolha um acorde de uma música e toque suas três notas por cima da gravação.', en: 'Pick a chord from a song and play its three notes over the recording.' },
  },
  {
    id: 'major-to-minor', technique: 'triads', level: 'easy', styles: [], minutes: 3, hands: 'any',
    title: { pt: 'Uma nota muda: maior e menor', en: 'One note changes: major and minor' },
    purpose: {
      pt: 'Ouvir e ver que é a terça que decide se o acorde é maior ou menor.',
      en: 'Hear and see that the third decides whether a chord is major or minor.',
    },
    how: [
      { pt: 'Só uma nota muda, uma casa para trás. As outras duas ficam onde estão.', en: 'Only one note changes, one fret back. The other two stay where they are.' },
      { pt: 'Diga “maior” ou “menor” ao tocar a terça.', en: 'Say “major” or “minor” as you play the third.' },
      { pt: 'Faça o mesmo nas três regiões do braço.', en: 'Do the same in all three places on the neck.' },
    ],
    parts: [
      {
        id: 'd-shape', name: { pt: 'A terça na corda 1', en: 'The third on string 1' }, tempo: { start: 60, goal: 80 }, notes: 'A C C# E', ring: true,
        bars: [
          bar('8*8', '3/9 2/10 1/9 2/10 3/9 2/10 1/9 2/10', { fingers: '2 4 3 4', strokes: 'D U', chords: 'A -*7', root: 'A' }),
          bar('8*8', '3/9 2/10 1/8 2/10 3/9 2/10 1/8 2/10', { fingers: '2 4 1 4', strokes: 'D U', chords: 'Am -*7', root: 'A' }),
        ],
      },
      {
        id: 'a-shape', name: { pt: 'A terça na corda 2', en: 'The third on string 2' }, tempo: { start: 60, goal: 80 }, notes: 'A C C# E', ring: true,
        bars: [
          bar('8*8', '3/14 2/14 1/12 2/14 3/14 2/14 1/12 2/14', { fingers: '3 4 1 4', strokes: 'D U', chords: 'A -*7', root: 'A' }),
          bar('8*8', '3/14 2/13 1/12 2/13 3/14 2/13 1/12 2/13', { fingers: '3 2 1 2', strokes: 'D U', chords: 'Am -*7', root: 'A' }),
        ],
      },
      {
        id: 'e-shape', name: { pt: 'A terça na corda 3', en: 'The third on string 3' }, tempo: { start: 60, goal: 80 }, notes: 'A C C# E', ring: true,
        bars: [
          bar('8*8', '3/6 2/5 1/5 2/5 3/6 2/5 1/5 2/5', { fingers: '2 1 1 1', strokes: 'D U', chords: 'A -*7', root: 'A' }),
          bar('8*8', '3/5 2/5 1/5 2/5 3/5 2/5 1/5 2/5', { fingers: '1', strokes: 'D U', chords: 'Am -*7', root: 'A' }),
        ],
      },
      {
        id: 'four-qualities', name: { pt: 'As quatro tríades', en: 'All four triads' }, tempo: { start: 60, goal: 80 }, ring: true,
        note: { pt: 'Agora a quinta também se move: sobe na aumentada e desce na diminuta.', en: 'Now the fifth moves too: up for the augmented triad, down for the diminished one.' },
        bars: [
          bar('8*8', '3/9 2/10 1/9 2/10 3/9 2/10 1/9 2/10', { fingers: '2 4 3 4', strokes: 'D U', chords: 'A -*7', root: 'A' }),
          bar('8*8', '3/10 2/10 1/9 2/10 3/10 2/10 1/9 2/10', { fingers: '3 4 1 4', strokes: 'D U', chords: 'Aaug -*7', root: 'A', respell: 'f=e#' }),
          bar('8*8', '3/9 2/10 1/8 2/10 3/9 2/10 1/8 2/10', { fingers: '2 4 1 4', strokes: 'D U', chords: 'Am -*7', root: 'A' }),
          bar('8*8', '3/8 2/10 1/8 2/10 3/8 2/10 1/8 2/10', { fingers: '1 4 2 4', strokes: 'D U', chords: 'Adim -*7', root: 'A', flats: true }),
        ],
      },
    ],
    done: {
      pt: 'Você grava os acordes fora de ordem, ouve depois e diz qual é maior e qual é menor.',
      en: 'You record the chords in mixed order, listen later, and can tell major from minor.',
    },
    faults: [
      { fault: { pt: 'A mão inteira se move.', en: 'The whole hand moves.' }, fix: { pt: 'Troque sem tocar, dez vezes, olhando os dedos que ficam.', en: 'Change without playing, ten times, watching the fingers that stay.' } },
      { fault: { pt: 'Uma corda apaga a outra.', en: 'One string mutes another.' }, fix: { pt: 'Fique na ponta dos dedos. Na terceira parte é o contrário: o dedo 1 deita e segura as cordas na mesma casa.', en: 'Stay on your fingertips. The third part is the opposite: finger 1 lies flat and holds the strings at the same fret.' } },
    ],
    music: { pt: 'Pegue uma música em tom maior e troque um dos acordes maiores pelo menor: ouça o que muda.', en: 'Take a song in a major key and make one of its chords minor: hear what changes.' },
  },
  {
    id: 'arpeggio-any-key', technique: 'triads', level: 'medium', styles: [], minutes: 5, hands: 'pick',
    title: { pt: 'Arpejos em qualquer tom', en: 'Arpeggios in any key' },
    purpose: {
      pt: 'Tocar as dez formas de tríade a partir de qualquer fundamental, a maior e a menor no mesmo lugar do braço.',
      en: 'Play the ten triad shapes from any root, major and minor in the same place on the neck.',
    },
    before: ['triad-shape', 'major-to-minor'],
    how: [
      { pt: 'Ache primeiro a fundamental mais grave, na corda que o nome da parte diz, e só então toque.', en: 'First find the lowest root, on the string the name of the part gives, and only then play.' },
      { pt: 'Suba até a nota mais aguda, desça até a mais grave e volte à fundamental. Depois, o mesmo na menor.', en: 'Go up to the highest note, down to the lowest, and back to the root. Then do the same in minor.' },
      { pt: 'Quando sair limpo, sorteie outro tom: a forma é a mesma, em outra casa.', en: 'Once it is clean, draw another key: the shape is the same, at another fret.' },
    ],
    parts: (['E', 'A', 'D', 'C', 'G'] as const).map(shape => {
      const inKey = (pitch: number) => triadIn(SHAPES[shape], pitch);
      return {
        id: `shape-${shape.toLowerCase()}`, tempo: { start: 50, goal: 80 }, inKey, keyNames: 'root' as const, bars: inKey(9), notes: namesIn(inKey(9)),
        name: { pt: `Forma ${shape}, corda ${ROOT_STRING[shape]}`, en: `${shape} shape, string ${ROOT_STRING[shape]}` },
        ...(shape === 'D' && { note: { pt: 'Na maior, o dedo 1 desliza três casas na corda 3, para cima e depois de volta.', en: 'In the major shape, finger 1 slides three frets along string 3, up and later back.' } }),
      };
    }),
    done: {
      pt: 'Três tons sorteados seguidos, limpos a 80, sem procurar a fundamental.',
      en: 'Three keys drawn in a row, clean at 80, without hunting for the root.',
    },
    faults: [
      { fault: { pt: 'Você demora a achar a fundamental.', en: 'You take long to find the root.' }, fix: { pt: 'Faça antes “Uma nota nas seis cordas” com a nota do tom.', en: 'Do “One note on six strings” first, with the note of the key.' } },
      { fault: { pt: 'Notas na mesma casa soam juntas.', en: 'Notes on the same fret ring together.' }, fix: { pt: 'Role o dedo de uma corda para a outra em vez de deitá-lo sobre as duas.', en: 'Roll the finger from one string to the next instead of laying it across both.' } },
    ],
    music: { pt: 'Pegue os acordes de uma música e toque o arpejo de cada um perto do anterior, sem mudar de região.', en: 'Take the chords of a song and play each one’s arpeggio near the one before, without moving to another part of the neck.' },
  },
  {
    id: 'sevenths', technique: 'sevenths', level: 'medium', styles: ['jazz', 'blues', 'funk'], minutes: 5, hands: 'pick',
    title: { pt: 'Arpejos com sétima', en: 'Seventh arpeggios' },
    purpose: {
      pt: 'Reconhecer cada tétrade pela nota que muda e ligar os acordes de uma progressão.',
      en: 'Know each seventh chord by the note that changes, and connect the chords of a progression.',
    },
    before: ['triad-shape', 'major-to-minor'],
    how: [
      { pt: 'Em “Uma nota por vez”, cada compasso muda uma só nota do anterior. Diga qual: 7 para ♭7, 3 para ♭3, 5 para ♭5.', en: 'In “One note at a time”, each measure changes only one note of the one before. Say which: 7 to ♭7, 3 to ♭3, 5 to ♭5.' },
      { pt: 'Em “II–V–I”, cada acorde começa na nota mais próxima do anterior. Tudo fica entre as casas 4 e 7.', en: 'In “ii–V–I”, each chord starts on the nearest note to the last one. Everything stays between frets 4 and 7.' },
    ],
    parts: [
      {
        id: 'one-note', name: { pt: 'Uma nota por vez', en: 'One note at a time' }, tempo: { start: 60, goal: 90 },
        bars: [
          bar('8*8', '6/5 5/4 5/7 4/6 4/7 4/6 5/7 5/4', { fingers: '2 1 4 3 4 3 4 1', strokes: 'D U', chords: 'Amaj7 -*7', root: 'A' }),
          bar('8*8', '6/5 5/4 5/7 4/5 4/7 4/5 5/7 5/4', { fingers: '2 1 4 2 4 2 4 1', strokes: 'D U', chords: 'A7 -*7', root: 'A' }),
          bar('8*8', '6/5 6/8 5/7 4/5 4/7 4/5 5/7 6/8', { fingers: '1 4 3 1 3 1 3 4', strokes: 'D U', chords: 'Am7 -*7', root: 'A' }),
          bar('8*8', '6/5 6/8 5/6 4/5 4/7 4/5 5/6 6/8', { fingers: '1 4 2 1 3 1 2 4', strokes: 'D U', chords: 'Am7b5 -*7', root: 'A', flats: true }),
        ],
      },
      {
        id: 'guide-tones', name: { pt: 'Só terças e sétimas', en: 'Thirds and sevenths only' }, tempo: { start: 60, goal: 90 }, notes: 'A C# D G#',
        note: { pt: 'II–V–I em {A}. Uma nota fica de um acorde para o outro: {D}, depois {G#}.', en: 'ii–V–I in {A}. One note stays from each chord to the next: {D}, then {G#}.' },
        bars: [
          bar('h h', '3/7 4/7', { fingers: '4 4', strokes: 'D U', chords: 'Bm7 -', root: 'B' }),
          bar('h h', '4/6 3/7', { fingers: '3 4', strokes: 'D U', chords: 'E7 -', root: 'E' }),
          bar('h h', '3/6 4/6', { fingers: '3 3', strokes: 'D U', chords: 'Amaj7 -', root: 'A' }),
          bar('w', '3/6', { fingers: '3', strokes: 'D', root: 'A' }),
        ],
      },
      {
        id: 'two-five-one', name: { pt: 'II–V–I', en: 'ii–V–I' }, tempo: { start: 60, goal: 100 }, notes: 'A B C# D E F# G#',
        bars: [
          bar('8*8', '6/7 5/5 4/4 4/7 3/4 3/7 2/7 1/5', { fingers: '4 2 1 4 1 4 4 2', strokes: 'D U', chords: 'Bm7 -*7', root: 'B' }),
          bar('8*8', '1/4 2/5 3/7 3/4 4/6 5/7 5/5 6/7', { fingers: '1 2 4 1 3 4 2 4', strokes: 'D U', chords: 'E7 -*7', root: 'E' }),
          bar('8*8', '5/4 5/7 4/6 4/7 3/6 2/5 1/4 1/5', { fingers: '1 4 3 4 3 2 1 2', strokes: 'D U', chords: 'Amaj7 -*7', root: 'A' }),
          bar('w', '3/6', { fingers: '3', strokes: 'D', root: 'A' }),
        ],
      },
    ],
    done: {
      pt: 'A 90, você diz qual nota mudou em cada compasso.',
      en: 'At 90, you can say which note changed in each measure.',
    },
    faults: [
      { fault: { pt: 'Todos os acordes parecem a mesma forma.', en: 'All the chords feel like the same shape.' }, fix: { pt: 'Pare na nota que mudou e segure-a por um compasso.', en: 'Stop on the note that changed and hold it for a measure.' } },
      { fault: { pt: 'Há um buraco na troca de acorde.', en: 'There is a gap at the chord change.' }, fix: { pt: 'Repita só a última nota de um acorde e a primeira do seguinte.', en: 'Loop only the last note of one chord and the first of the next.' } },
    ],
    music: { pt: 'Improvise num II–V–I começando sempre na terça do acorde.', en: 'Improvise over a ii–V–I, always starting on the third of the chord.' },
  },
  {
    id: 'sweep-motion', technique: 'sweep', level: 'easy', styles: ['metal', 'rock', 'jazz'], minutes: 3, hands: 'pick', warmup: true,
    title: { pt: 'Sweep: o movimento', en: 'Sweep: the motion' },
    purpose: {
      pt: 'Sentir uma palhetada só que atravessa várias cordas, antes de pensar em notas.',
      en: 'Feel one stroke that crosses several strings, before thinking about notes.',
    },
    how: [
      { pt: 'Deite dois ou mais dedos sobre todas as cordas, sem apertar, longe das casas 5, 7 e 12: ali soam harmônicos.', en: 'Lay two or more fingers across all the strings without pressing, away from frets 5, 7 and 12: harmonics ring there.' },
      { pt: 'Empurre a palheta pela corda até ela parar encostada na corda seguinte.', en: 'Push the pick through the string until it stops against the next one.' },
      { pt: 'Cada estalo cai no seu tempo. Se saírem juntos, você está rasgueando um acorde.', en: 'Each click lands in its own time. If they come together, you are strumming a chord.' },
    ],
    parts: [
      {
        id: 'wait', name: { pt: 'Uma palhetada e espera', en: 'One stroke, then wait' }, tempo: { start: 60, goal: 80 },
        bars: [bar('8t*3 qr 8t*3 qr', '3/x 2/x 1/x 1/x 2/x 3/x', { strokes: 'D*3 U*3' })],
      },
      {
        id: 'two', name: { pt: 'Duas cordas', en: 'Two strings' }, tempo: { start: 60, goal: 100 },
        bars: [bar('8*8', '3/x 2/x 2/x 3/x 3/x 2/x 2/x 3/x', { strokes: 'D D U U' })],
      },
      {
        id: 'three', name: { pt: 'Três cordas', en: 'Three strings' }, tempo: { start: 60, goal: 90 },
        note: { pt: 'Faça também nas cordas 5, 4 e 3.', en: 'Do it on strings 5, 4 and 3 too.' },
        bars: [bar('8t*12', '3/x 2/x 1/x 1/x 2/x 3/x 3/x 2/x 1/x 1/x 2/x 3/x', { strokes: 'D*3 U*3' })],
      },
    ],
    done: {
      pt: 'Os estalos são iguais na ida e na volta, a 90 em três cordas.',
      en: 'The clicks are even both ways, at 90 on three strings.',
    },
    faults: [
      { fault: { pt: 'Os estalos saem colados.', en: 'The clicks come too close together.' }, fix: { pt: 'Deixe a palheta descansar em cada corda antes de seguir.', en: 'Let the pick rest on each string before going on.' } },
      { fault: { pt: 'A palheta afunda e prende.', en: 'The pick digs in and sticks.' }, fix: { pt: 'Mostre menos ponta e incline a palheta no sentido do movimento.', en: 'Show less of the tip, and tilt the pick along the direction of travel.' } },
    ],
    music: { pt: 'É o aquecimento de todos os exercícios de sweep. Um minuto antes de cada um basta.', en: 'It is the warm-up for every sweep exercise. A minute before each one is enough.' },
  },
  {
    id: 'sweep-three', technique: 'sweep', level: 'medium', styles: ['metal', 'rock', 'jazz'], minutes: 6, hands: 'pick',
    title: { pt: 'Sweep em três cordas', en: 'Three-string sweep' },
    purpose: {
      pt: 'Tocar um arpejo com uma palhetada para cada lado e todas as notas separadas.',
      en: 'Play an arpeggio with one stroke each way and every note separate.',
    },
    before: ['sweep-motion', 'triad-shape'],
    how: [
      { pt: 'Uma palhetada para baixo nas três cordas e uma para cima na volta.', en: 'One downstroke across the three strings, and one upstroke back.' },
      { pt: 'Solte cada dedo assim que a nota seguinte tocar.', en: 'Release each finger as soon as the next note plays.' },
      { pt: 'A lateral da mão da palheta repousa nas cordas 6, 5 e 4. Teste: pare em qualquer nota e toque todas as cordas. Só ela deve soar.', en: 'The side of the picking hand rests on strings 6, 5 and 4. Test: stop on any note and strum all the strings. Only that note should sound.' },
    ],
    parts: [
      {
        id: 'wait', name: { pt: 'Uma palhetada e espera', en: 'One stroke, then wait' }, tempo: { start: 60, goal: 80 }, notes: 'A C E',
        bars: [bar('8t*3 qr 8t*3 qr', '3/14 2/13 1/12 1/12 2/13 3/14', { fingers: '3 2 1 1 2 3', strokes: 'D*3 U*3', chords: 'Am -*7', root: 'A' })],
      },
      {
        id: 'loop', name: { pt: 'Ida e volta', en: 'Up and back' }, tempo: { start: 60, goal: 90 }, notes: 'A C E',
        bars: [sweep('3/14 2/13 1/12', '3 2 1', 'A', 'Am')],
      },
      {
        id: 'minor-major', name: { pt: 'Menor e maior', en: 'Minor and major' }, tempo: { start: 60, goal: 90 }, notes: 'A C C# E',
        note: { pt: 'A forma D: só o último dedo muda.', en: 'The D shape: only the last finger changes.' },
        bars: [sweep('3/9 2/10 1/8', '2 4 1', 'A', 'Am'), sweep('3/9 2/10 1/9', '2 4 3', 'A', 'A')],
      },
      {
        id: 'roll', name: { pt: 'Rolar o dedo', en: 'The roll' }, tempo: { start: 50, goal: 80 }, notes: 'A C# D E F#',
        note: { pt: 'Um dedo toca duas cordas na mesma casa. Comece na ponta e deite o dedo para a corda seguinte, sem prender as duas.', en: 'One finger plays two strings at the same fret. Start on the tip, then flatten the finger onto the next string, without holding both.' },
        bars: [sweep('3/11 2/10 1/10', '2 1 1', 'D', 'D'), sweep('3/14 2/14 1/12', '3 3 1', 'A', 'A')],
      },
      {
        id: 'speeds', name: { pt: 'Duas velocidades', en: 'Two speeds' }, tempo: { start: 50, goal: 70 }, notes: 'A C E', groups: true,
        note: { pt: 'O mesmo movimento, com o dobro da velocidade no terceiro clique.', en: 'The same motion, at double speed on the third click.' },
        bars: [bar('8t*6 16t*6 q', '3/14 2/13 1/12 1/12 2/13 3/14 3/14 2/13 1/12 1/12 2/13 3/14 3/14',
          { fingers: '3 2 1 1 2 3 3 2 1 1 2 3 3', strokes: 'D*3 U*3 D*3 U*3 D', chords: 'Am -*12', root: 'A' })],
      },
      {
        id: 'progression', name: { pt: 'Na música: I–IV–V–I', en: 'In music: I–IV–V–I' }, tempo: { start: 50, goal: 80 }, notes: 'A B C# D E F# G#',
        bars: [
          sweep('3/9 2/10 1/9', '2 4 3', 'A', 'A'), sweep('3/11 2/10 1/10', '2 1 1', 'D', 'D'),
          sweep('3/9 2/9 1/7', '2 3 1', 'E', 'E'), lastSweep('3/9 2/10 1/9', '2 4 3', 'A', 'A'),
        ],
      },
    ],
    done: {
      pt: 'A 90 em tercinas, cada nota soa sozinha.',
      en: 'At 90 in triplets, every note sounds alone.',
    },
    faults: [
      { fault: { pt: 'Soa como um acorde rasgueado.', en: 'It sounds like a strummed chord.' }, fix: { pt: 'Os dedos estão ficando na corda. Solte um por um e faça o teste.', en: 'The fingers are staying down. Release them one by one, and do the test.' } },
      { fault: { pt: 'Viram três palhetadas separadas.', en: 'It turns into three separate strokes.' }, fix: { pt: 'Devagar demais também atrapalha: faça uma palhetada em velocidade média e espere.', en: 'Too slow is a problem too: do one stroke at a medium speed, then wait.' } },
    ],
    music: { pt: 'A última parte é uma progressão inteira numa região só. Grave os acordes e toque por cima.', en: 'The last part is a whole progression in one place. Record the chords and play over them.' },
  },
  {
    id: 'sweep-turn', technique: 'sweep', level: 'hard', styles: ['metal', 'rock'], minutes: 5, hands: 'pick',
    title: { pt: 'Sweep: a virada', en: 'Sweep: the turn' },
    purpose: {
      pt: 'Mudar de direção na corda 1 sem perder o ritmo.',
      en: 'Change direction on string 1 without losing the rhythm.',
    },
    before: ['sweep-three', 'finger-pairs'],
    how: [
      { pt: 'Na corda 1: para baixo na nota grave, para cima na aguda, pull-off e siga voltando.', en: 'On string 1: down on the lower note, up on the higher one, pull off, and keep going back.' },
      { pt: 'A palheta já está indo para cima quando a volta começa: não é preciso saltar.', en: 'The pick is already moving up when the way back starts: no jump is needed.' },
      { pt: 'Repita só a virada até as três notas ficarem iguais.', en: 'Play the turn alone until its three notes are equal.' },
    ],
    parts: [
      {
        id: 'turn', name: { pt: 'Só a virada', en: 'The turn alone' }, tempo: { start: 60, goal: 90 }, notes: 'A C# E',
        bars: [bar('8*5 8r qr', '2/10 1/9 1/12 p1/9 2/10', { fingers: '2 1 4 1 2', strokes: 'D D U - U', chords: 'A -*6', root: 'A' })],
      },
      {
        id: 'major', name: { pt: 'Maior', en: 'Major' }, tempo: { start: 60, goal: 100 }, notes: 'A C# E',
        bars: [bar('8*7 8r', '3/9 2/10 1/9 1/12 p1/9 2/10 3/9', { fingers: '1 2 1 4 1 2 1', strokes: 'D D D U - U U', chords: 'A -*7', root: 'A' })],
      },
      {
        id: 'minor', name: { pt: 'Menor, com o dedo 1 rolando', en: 'Minor, rolling finger 1' }, tempo: { start: 50, goal: 90 }, notes: 'A C E',
        bars: [bar('8*7 8r', '3/5 2/5 1/5 1/8 p1/5 2/5 3/5', { fingers: '1 1 1 4 1 1 1', strokes: 'D D D U - U U', chords: 'Am -*7', root: 'A' })],
      },
      {
        id: 'loop', name: { pt: 'Sem pausa', en: 'Without a pause' }, tempo: { start: 50, goal: 80 }, notes: 'A C# E',
        note: { pt: 'A palheta precisa saltar sobre a corda 3 antes de cada grupo novo.', en: 'The pick has to jump over string 3 before each new group.' },
        bars: [bar('8t*12', '3/9 2/10 1/9 1/12 p1/9 2/10 3/9 2/10 1/9 1/12 p1/9 2/10', { fingers: '1 2 1 4 1 2', strokes: 'D D D U - U', chords: 'A -*11', root: 'A' })],
      },
    ],
    done: {
      pt: 'As três notas da virada têm a mesma duração e o mesmo volume.',
      en: 'The three notes of the turn are equally long and equally loud.',
    },
    faults: [
      { fault: { pt: 'O pull-off some.', en: 'The pull-off disappears.' }, fix: { pt: 'Puxe a corda para o lado ao sair. Pratique só as notas da corda 1.', en: 'Pull the string sideways as you leave. Practice only the notes on string 1.' } },
      { fault: { pt: 'O dedo 1 não chega à corda 1.', en: 'Finger 1 does not reach string 1 in time.' }, fix: { pt: 'Solte a corda 3 assim que a corda 2 tocar.', en: 'Release string 3 as soon as string 2 plays.' } },
    ],
    music: { pt: 'Use a virada no fim de uma frase e segure a última nota.', en: 'Use the turn at the end of a phrase, and hold the last note.' },
  },
  {
    id: 'sweep-long', technique: 'sweep', level: 'hard', styles: ['metal', 'rock'], minutes: 8, hands: 'pick',
    title: { pt: 'Sweep de quatro a seis cordas', en: 'Four- to six-string sweep' },
    purpose: {
      pt: 'Levar o mesmo movimento para arpejos longos, com as cordas graves em silêncio na volta.',
      en: 'Take the same motion into long arpeggios, keeping the low strings silent on the way back.',
    },
    before: ['sweep-three', 'sweep-turn'],
    how: [
      { pt: 'Aprenda as notas devagar, com palhetada alternada. Só depois faça o sweep.', en: 'Learn the notes slowly, with alternate picking. Sweep only after that.' },
      { pt: 'A lateral da palma repousa nas cordas mais grossas que a que você toca.', en: 'The side of the palm rests on the strings thicker than the one you are playing.' },
      { pt: 'Pratique a volta sozinha: ela costuma ser a mais fraca.', en: 'Practice the way back on its own: it is usually the weaker one.' },
    ],
    parts: [
      {
        id: 'four', name: { pt: 'Quatro cordas', en: 'Four strings' }, tempo: { start: 70, goal: 120 }, notes: 'A C C# E',
        bars: [
          bar('8*8', '4/10 3/9 2/10 1/8 1/8 2/10 3/9 4/10', { fingers: '3 2 4 1 1 4 2 3', strokes: 'D*4 U*4', chords: 'Am -*7', root: 'A' }),
          bar('8*8', '4/11 3/9 2/10 1/9 1/9 2/10 3/9 4/11', { fingers: '3 1 2 1 1 2 1 3', strokes: 'D*4 U*4', chords: 'A -*7', root: 'A' }),
        ],
      },
      {
        id: 'five-major', name: { pt: 'Cinco cordas, maior', en: 'Five strings, major' }, tempo: { start: 50, goal: 80 }, notes: 'A C# E',
        bars: [bar('8t*11 8tr', '5/12 4/11 3/9 2/10 1/9 1/12 p1/9 2/10 3/9 4/11 5/12', { fingers: '4 3 1 2 1 4 1 2 1 3 4', strokes: 'D*5 U - U*4', chords: 'A -*11', root: 'A' })],
      },
      {
        id: 'five-minor', name: { pt: 'Cinco cordas, menor', en: 'Five strings, minor' }, tempo: { start: 50, goal: 80 }, notes: 'A C E',
        note: { pt: 'O hammer-on na corda 5 põe a fundamental no clique. O dedo 3 rola entre as cordas 4 e 3.', en: 'The hammer-on on string 5 puts the root on the click. Finger 3 rolls between strings 4 and 3.' },
        bars: [bar('8t*12', '5/12 h5/15 4/14 3/14 2/13 1/12 1/12 2/13 3/14 4/14 5/15 p5/12', { fingers: '1 4 3 3 2 1 1 2 3 3 4 1', strokes: 'D - D*4 U*5 -', chords: 'Am -*11', root: 'A' })],
      },
      {
        id: 'six', name: { pt: 'Seis cordas', en: 'Six strings' }, tempo: { start: 40, goal: 60 }, notes: 'A C# E',
        note: { pt: 'O dedo 4 toca as cordas 6 e 5 na casa 12: role o dedo.', en: 'Finger 4 plays strings 6 and 5 at fret 12: roll it.' },
        bars: [bar('16*15 16r', '6/9 h6/12 5/12 4/11 3/9 2/10 1/9 1/12 p1/9 2/10 3/9 4/11 5/12 6/12 p6/9',
          { fingers: '1 4 4 3 1 2 1 4 1 2 1 3 4 4 1', strokes: 'D - D*5 U - U*5 -', chords: 'A -*15', root: 'A' })],
      },
    ],
    done: {
      pt: 'Quatro e cinco cordas limpas, um acorde maior e um menor. As seis são um extra.',
      en: 'Four and five strings clean, one major and one minor chord. Six is a bonus.',
    },
    faults: [
      { fault: { pt: 'As cordas do meio saem apressadas.', en: 'The middle strings rush.' }, fix: { pt: 'Acentue a nota que cai no segundo clique.', en: 'Accent the note that falls on the second click.' } },
      { fault: { pt: 'As cordas graves ficam soando.', en: 'The low strings keep ringing.' }, fix: { pt: 'Traga a palma junto com a palheta na volta.', en: 'Bring the palm along with the pick on the way back.' } },
    ],
    music: { pt: 'Um arpejo longo por frase já basta. Termine numa nota longa, com vibrato.', en: 'One long arpeggio per phrase is enough. End on a held note with vibrato.' },
  },
];
