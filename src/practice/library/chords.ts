import { bar } from '../pattern';
import type { Exercise, Grip } from './types';

// Open chords, and the seventh chords used by more than one exercise.
const G: Grip = { name: 'G', chart: '320003', fingers: '21---3' };
const C: Grip = { name: 'C', chart: 'x32010', fingers: 'x32-1-' };
const D: Grip = { name: 'D', chart: 'xx0232', fingers: 'xx-132' };
const A: Grip = { name: 'A', chart: 'x02220', fingers: 'x-123-' };
const Em: Grip = { name: 'Em', chart: '022000', fingers: '-12---' };
const Am: Grip = { name: 'Am', chart: 'x02210', fingers: 'x-231-' };
export const OPEN = { G, C, D, A, Em, Am };

const change = (from: Grip, to: Grip) => [bar('h h', `[${from.chart}] [${to.chart}]`, { strokes: 'D', chords: `${from.name} ${to.name}` })];

export const CHORDS: Exercise[] = [
  {
    id: 'two-chords', technique: 'open-chords', level: 'easy', styles: ['rock', 'folk', 'country'], minutes: 5, hands: 'any',
    title: { pt: 'Dois acordes, um minuto', en: 'Two chords, one minute' },
    purpose: {
      pt: 'Deixar a troca entre dois acordes rápida e automática.',
      en: 'Make the change between two chords fast and automatic.',
    },
    how: [
      { pt: 'Toque o primeiro acorde uma vez, troque, toque o segundo uma vez, troque de novo.', en: 'Strum the first chord once, change, strum the second once, change back.' },
      { pt: 'Conte cada troca durante um minuto e anote o número.', en: 'Count every change for a minute and write the number down.' },
      { pt: 'Veja antes quais dedos ficam no lugar e qual tem o caminho mais longo.', en: 'First see which fingers stay in place, and which one has the longest way to go.' },
    ],
    count: { seconds: 60, goal: 60 },
    parts: [
      {
        id: 'c-am', name: { pt: 'C e Am', en: 'C and Am' }, tempo: { start: 60, goal: 120 }, grips: [C, Am], bars: change(C, Am),
        note: { pt: 'Os dedos 1 e 2 ficam; só o 3 se move.', en: 'Fingers 1 and 2 stay; only finger 3 moves.' },
      },
      {
        id: 'em-g', name: { pt: 'Em e G', en: 'Em and G' }, tempo: { start: 60, goal: 120 }, grips: [Em, G], bars: change(Em, G),
        note: { pt: 'O dedo 1 fica na corda 5.', en: 'Finger 1 stays on string 5.' },
      },
      {
        id: 'g-d', name: { pt: 'G e D', en: 'G and D' }, tempo: { start: 60, goal: 120 }, grips: [G, D], bars: change(G, D),
        note: { pt: 'Nenhum dedo fica: coloque todos juntos.', en: 'No finger stays: land them all together.' },
      },
      {
        id: 'd-em', name: { pt: 'D e Em', en: 'D and Em' }, tempo: { start: 60, goal: 120 }, grips: [D, Em], bars: change(D, Em),
        note: { pt: 'Os dedos 1 e 2 ficam na casa 2 e só trocam de corda.', en: 'Fingers 1 and 2 stay at fret 2 and only change string.' },
      },
      {
        id: 'd-a', name: { pt: 'D e A', en: 'D and A' }, tempo: { start: 60, goal: 120 }, grips: [D, A], bars: change(D, A),
        note: { pt: 'O dedo 3 não sai da corda 2: desliza da casa 3 para a 2.', en: 'Finger 3 stays on string 2, sliding from fret 3 to 2.' },
      },
      {
        id: 'c-g', name: { pt: 'C e G', en: 'C and G' }, tempo: { start: 60, goal: 120 }, grips: [C, G], bars: change(C, G),
      },
      {
        id: 'em-c', name: { pt: 'Em e C', en: 'Em and C' }, tempo: { start: 60, goal: 120 }, grips: [Em, C], bars: change(Em, C),
        note: { pt: 'O dedo 2 fica na corda 4.', en: 'Finger 2 stays on string 4.' },
      },
    ],
    done: {
      pt: 'Sessenta trocas em um minuto. Depois, quarenta com todas as cordas limpas.',
      en: 'Sixty changes in a minute. Then forty with every string clean.',
    },
    faults: [
      { fault: { pt: 'A mão inteira sai do braço.', en: 'The whole hand leaves the neck.' }, fix: { pt: 'Diga em voz alta quais dedos ficam e troque sem tocar, dez vezes.', en: 'Say aloud which fingers stay, and change without playing, ten times.' } },
      { fault: { pt: 'Os dedos chegam um por um.', en: 'The fingers land one by one.' }, fix: { pt: 'Forme o acorde no ar, a um centímetro das cordas, e pouse todos juntos.', en: 'Form the chord in the air, a centimeter above the strings, and land them together.' } },
    ],
    music: { pt: 'Escolha as duas trocas mais difíceis de uma música que você está aprendendo.', en: 'Pick the two hardest changes from a song you are learning.' },
  },
  {
    id: 'change-on-click', technique: 'open-chords', level: 'easy', styles: ['rock', 'folk', 'country'], minutes: 4, hands: 'any', warmup: true,
    title: { pt: 'Trocar no clique', en: 'The change on the click' },
    purpose: {
      pt: 'Trocar de acorde sem parar o ritmo.',
      en: 'Change chords without stopping the rhythm.',
    },
    before: ['two-chords'],
    how: [
      { pt: 'Toque os tempos 1, 2 e 3 e use o 4 para trocar.', en: 'Strum beats 1, 2 and 3, and use beat 4 to move.' },
      { pt: 'O tempo 1 manda: se o acorde não chegou, toque assim mesmo.', en: 'Beat 1 rules: if the chord is not there yet, strum anyway.' },
    ],
    parts: [
      {
        id: 'three', name: { pt: 'Um tempo para trocar', en: 'A beat to move' }, tempo: { start: 60, goal: 80 }, grips: [G, D, Em, C],
        bars: [G, D, Em, C].map(c => bar('q*3 qr', `[${c.chart}]*3`, { strokes: 'D', chords: c.name })),
      },
      {
        id: 'four', name: { pt: 'Sem intervalo', en: 'No gap' }, tempo: { start: 60, goal: 90 }, grips: [G, D, Em, C],
        bars: [G, D, Em, C].map(c => bar('q*4', `[${c.chart}]*4`, { strokes: 'D', chords: c.name })),
      },
      {
        id: 'two-beats', name: { pt: 'Dois tempos por acorde', en: 'Two beats a chord' }, tempo: { start: 60, goal: 90 }, grips: [G, D, Em, C],
        bars: [[G, D], [Em, C]].map(([a, b]) => bar('q*4', `[${a.chart}]*2 [${b.chart}]*2`, { strokes: 'D', chords: `${a.name} - ${b.name}` })),
      },
    ],
    done: {
      pt: 'Quatro voltas a 90 sem atrasar nenhum tempo 1.',
      en: 'Four times around at 90 without a late beat 1.',
    },
    faults: [
      { fault: { pt: 'A mão do ritmo espera o acorde.', en: 'The strumming hand waits for the chord.' }, fix: { pt: 'Deixe-a seguir, mesmo sobre cordas soltas. O tempo vale mais que o acorde.', en: 'Let it go on, even over open strings. The beat matters more than the chord.' } },
      { fault: { pt: 'Uma das trocas sempre atrasa.', en: 'One of the changes is always late.' }, fix: { pt: 'Leve só essa para “Dois acordes, um minuto”.', en: 'Take only that one to “Two chords, one minute”.' } },
    ],
    music: { pt: 'Toque uma música com estes acordes num andamento em que nada pare.', en: 'Play a song with these chords at a tempo where nothing stops.' },
  },
  {
    id: 'power-chords', technique: 'power-chords', level: 'easy', styles: ['rock', 'metal'], minutes: 4, hands: 'pick',
    title: { pt: 'Power chords pelo braço', en: 'Moving power chords' },
    purpose: {
      pt: 'Mover uma forma fixa e silenciar as cordas em volta dela.',
      en: 'Move one fixed shape, and silence the strings around it.',
    },
    before: ['pressure'],
    how: [
      { pt: 'Dedos 1, 3 e 4: fundamental, quinta e oitava. A forma não muda, só o lugar.', en: 'Fingers 1, 3 and 4: root, fifth and octave. The shape never changes, only its place.' },
      { pt: 'A parte de baixo do dedo 1 abafa as cordas finas. Na corda 5, a ponta dele também encosta na 6.', en: 'The underside of finger 1 mutes the thin strings. On string 5, its tip also touches string 6.' },
      { pt: 'Para mover, alivie a pressão sem desmontar a mão.', en: 'To move, release the pressure without opening the hand.' },
    ],
    parts: [
      {
        id: 'moves', name: { pt: 'Dois tempos cada', en: 'Two beats each' }, tempo: { start: 60, goal: 100 }, notes: 'A B D E',
        bars: [
          bar('h h', '[577xxx] [x577xx]', { strokes: 'D', chords: 'A5 D5' }),
          bar('h h', '[x799xx] [577xxx]', { strokes: 'D', chords: 'E5 A5' }),
        ],
        grips: [
          { name: 'A5', chart: '577xxx', fingers: '134xxx' }, { name: 'D5', chart: 'x577xx', fingers: 'x134xx' }, { name: 'E5', chart: 'x799xx', fingers: 'x134xx' },
        ],
      },
      {
        id: 'eighths', name: { pt: 'Em colcheias', en: 'In eighths' }, tempo: { start: 70, goal: 100 }, notes: 'A B D E',
        bars: [
          bar('8*8', '[577xxx]*4 [x577xx]*4', { strokes: 'D', chords: 'A5 -*3 D5' }),
          bar('8*8', '[x799xx]*4 [577xxx]*4', { strokes: 'D', chords: 'E5 -*3 A5' }),
        ],
      },
      {
        id: 'riff', name: { pt: 'Na música: com pausa', en: 'In music: with a rest' }, tempo: { start: 70, goal: 110 }, notes: 'A C D E G',
        note: { pt: 'Na pausa, alivie a mão do braço para o som parar.', en: 'On the rest, release the fretting hand so the sound stops.' },
        bars: [
          bar('q 8 8 8r 8 q', '[577xxx]*3 [8.10.10.x.x.x] [x577xx]', { strokes: 'D', chords: 'A5 -*3 C5 D5' }),
          bar('q 8 8 8r 8 q', '[577xxx]*3 [355xxx] [577xxx]', { strokes: 'D', chords: 'A5 -*3 G5 A5' }),
        ],
        grips: [
          { name: 'A5', chart: '577xxx', fingers: '134xxx' }, { name: 'C5', chart: '8.10.10.x.x.x', fingers: '134xxx' },
          { name: 'D5', chart: 'x577xx', fingers: 'x134xx' }, { name: 'G5', chart: '355xxx', fingers: '134xxx' },
        ],
      },
    ],
    done: {
      pt: 'A 100, você toca as seis cordas e só três soam.',
      en: 'At 100, you strum all six strings and only three sound.',
    },
    faults: [
      { fault: { pt: 'A forma desmonta no caminho.', en: 'The shape falls apart on the way.' }, fix: { pt: 'Mova a mão pelo braço sem tocar, com os dedos encostados nas cordas.', en: 'Move along the neck without playing, with the fingers touching the strings.' } },
      { fault: { pt: 'Uma corda fina soa.', en: 'A thin string rings.' }, fix: { pt: 'Deite um pouco mais o dedo 1.', en: 'Flatten finger 1 a little more.' } },
    ],
    music: { pt: 'Escreva um riff de dois compassos com três destes acordes e uma pausa.', en: 'Write a two-measure riff with three of these chords and one rest.' },
  },
  {
    id: 'barre', technique: 'barre', level: 'medium', styles: ['rock', 'folk', 'funk'], minutes: 5, hands: 'any',
    title: { pt: 'Acordes com pestana', en: 'Barre chords' },
    purpose: {
      pt: 'Fazer a pestana soar com pouca força e mudar de acorde no tempo.',
      en: 'Make a barre chord sound with little force, and change chords in time.',
    },
    before: ['pressure', 'change-on-click'],
    how: [
      { pt: 'Coloque primeiro os outros dedos e só depois a pestana, com a lateral do dedo 1 bem atrás do traste.', en: 'Place the other fingers first and the barre last, with the side of finger 1 right behind the fret.' },
      { pt: 'Ela só precisa apertar as cordas que nenhum outro dedo segura.', en: 'It only has to press the strings that no other finger holds.' },
      { pt: 'Solte a pressão a cada pausa. Dois minutos por vez: mão cansada aprende a apertar demais.', en: 'Release the pressure on every rest. Two minutes at a time: tired hands learn to squeeze.' },
    ],
    parts: [
      {
        id: 'press', name: { pt: 'Apertar e soltar', en: 'Press and release' }, tempo: { start: 50, goal: 70 }, notes: 'A B C# D E F# G#',
        note: { pt: 'Em D e E, a ponta do dedo 1 encosta na corda 6 e a parte de baixo dele abafa a 1.', en: 'In D and E, the tip of finger 1 touches string 6 and its underside mutes string 1.' },
        grips: [
          { name: 'A', chart: '577655', fingers: '134211' }, { name: 'D', chart: 'x5777x', fingers: 'x1234x' }, { name: 'E', chart: 'x7999x', fingers: 'x1234x' },
        ],
        bars: [
          bar('h hr', '[577655]', { strokes: 'D', chords: 'A' }), bar('h hr', '[x5777x]', { strokes: 'D', chords: 'D' }),
          bar('h hr', '[x7999x]', { strokes: 'D', chords: 'E' }), bar('h hr', '[577655]', { strokes: 'D', chords: 'A' }),
        ],
      },
      {
        id: 'changes', name: { pt: 'Trocas', en: 'Changes' }, tempo: { start: 60, goal: 84 }, notes: 'A B C# D E F# G#',
        note: { pt: 'De A para D o dedo 1 fica na casa 5; para E, tudo sobe duas casas.', en: 'From A to D finger 1 stays at fret 5; to E, everything moves up two frets.' },
        bars: [
          bar('q*4', '[577655]*4', { strokes: 'D', chords: 'A' }), bar('q*4', '[x5777x]*4', { strokes: 'D', chords: 'D' }),
          bar('q*4', '[x7999x]*4', { strokes: 'D', chords: 'E' }), bar('q*4', '[577655]*4', { strokes: 'D', chords: 'A' }),
        ],
      },
      {
        id: 'offbeats', name: { pt: 'Na música: no contratempo', en: 'In music: on the offbeats' }, tempo: { start: 60, goal: 90 }, notes: 'A C D E F',
        note: { pt: 'Toque entre os cliques e solte logo, sem tirar os dedos: o ritmo do reggae.', en: 'Strum between the clicks and release at once, without lifting the fingers: a reggae rhythm.' },
        grips: [{ name: 'Am', chart: '577555', fingers: '134111' }, { name: 'Dm', chart: 'x57765', fingers: 'x13421' }],
        bars: [
          bar('8r 8 8r 8 8r 8 8r 8', '[577555].*4', { strokes: 'D', chords: '- Am' }),
          bar('8r 8 8r 8 8r 8 8r 8', '[x57765].*4', { strokes: 'D', chords: '- Dm' }),
        ],
      },
    ],
    done: {
      pt: 'Cada corda soa limpa em quatro de cinco tentativas, e o tempo 1 chega na hora.',
      en: 'Every string is clean in four out of five tries, and beat 1 is on time.',
    },
    faults: [
      { fault: { pt: 'As cordas 1 e 2 saem mudas.', en: 'Strings 1 and 2 are dead.' }, fix: { pt: 'Role o dedo para a lateral e mova-o um pouco, para nenhuma corda cair na dobra.', en: 'Roll the finger onto its side and shift it a little, so no string sits in a crease.' } },
      { fault: { pt: 'O polegar dói.', en: 'The thumb hurts.' }, fix: { pt: 'Pare e descanse. Depois puxe de leve com o peso do braço, em vez de apertar com o polegar.', en: 'Stop and rest. Then pull back gently with the weight of the arm instead of squeezing with the thumb.' } },
    ],
    music: { pt: 'Desça uma casa por semana, até o F na primeira casa.', en: 'Go down one fret a week, until you reach F at the first fret.' },
  },
  {
    id: 'triad-inversions', technique: 'inversions', level: 'medium', styles: ['rock', 'jazz', 'funk'], minutes: 5, hands: 'any',
    title: { pt: 'Tríades e inversões', en: 'Triads and inversions' },
    purpose: {
      pt: 'Achar o mesmo acorde em três lugares, nas três cordas mais finas.',
      en: 'Find the same chord in three places on the three thinnest strings.',
    },
    before: ['major-to-minor'],
    how: [
      { pt: 'Diga o nome da inversão antes de tocar: em G, a primeira tem o {B} no baixo e a segunda, o {D}.', en: 'Say the inversion before you play it: in G, the first has {B} in the bass and the second has {D}.' },
      { pt: 'Procure primeiro a fundamental dentro de cada forma.', en: 'Find the root inside each shape first.' },
      { pt: 'Depois ligue acordes diferentes sempre pela posição mais próxima.', en: 'Then connect different chords, always by the nearest position.' },
    ],
    parts: [
      {
        id: 'major', name: { pt: 'G em três lugares', en: 'G in three places' }, tempo: { start: 50, goal: 72 }, notes: 'B D G',
        note: { pt: 'Na ordem: primeira inversão, segunda inversão e posição fundamental, com o {G} no baixo.', en: 'In order: first inversion, second inversion and root position, with {G} in the bass.' },
        bars: [
          bar('h h', '[xxx433] [xxx787]', { strokes: 'D', chords: 'G -' }),
          bar('h h', '[x.x.x.12.12.10] [xxx787]', { strokes: 'D' }),
        ],
        grips: [
          { name: 'G', chart: 'xxx433', fingers: 'xxx211' }, { name: 'G', chart: 'xxx787', fingers: 'xxx132' }, { name: 'G', chart: 'x.x.x.12.12.10', fingers: 'xxx341' },
        ],
      },
      {
        id: 'minor', name: { pt: 'Gm em três lugares', en: 'Gm in three places' }, tempo: { start: 50, goal: 72 }, notes: 'Bb D G',
        note: { pt: 'Só a terça desce uma casa em cada forma.', en: 'In each shape only the third moves, one fret down.' },
        bars: [
          bar('h h', '[xxx333] [xxx786]', { strokes: 'D', chords: 'Gm -', flats: true }),
          bar('h h', '[x.x.x.12.11.10] [xxx786]', { strokes: 'D', flats: true }),
        ],
        grips: [
          { name: 'Gm', chart: 'xxx333', fingers: 'xxx111' }, { name: 'Gm', chart: 'xxx786', fingers: 'xxx231' }, { name: 'Gm', chart: 'x.x.x.12.11.10', fingers: 'xxx321' },
        ],
      },
      {
        id: 'nearest', name: { pt: 'O acorde mais próximo', en: 'The nearest chord' }, tempo: { start: 60, goal: 80 }, notes: 'A B C D E F# G',
        note: { pt: 'G, C, D e G sem sair das casas 2 a 5. De G para C, o dedo 1 fica na corda 1; de D para G, a nota da corda 2 é a mesma, mas passa do dedo 3 para o 1.', en: 'G, C, D and G without leaving frets 2 to 5. From G to C finger 1 stays on string 1; from D to G the note on string 2 is the same, but passes from finger 3 to 1.' },
        bars: [
          bar('q*4', '[xxx433]*4', { strokes: 'D', chords: 'G' }), bar('q*4', '[xxx553]*4', { strokes: 'D', chords: 'C' }),
          bar('q*4', '[xxx232]*4', { strokes: 'D', chords: 'D' }), bar('q*4', '[xxx433]*4', { strokes: 'D', chords: 'G' }),
        ],
        grips: [
          { name: 'G', chart: 'xxx433', fingers: 'xxx211' }, { name: 'C', chart: 'xxx553', fingers: 'xxx341' }, { name: 'D', chart: 'xxx232', fingers: 'xxx132' },
        ],
      },
    ],
    done: {
      pt: 'Você sobe e desce pelas três formas a 72 sem parar e depois faz o mesmo em C e em D.',
      en: 'You go up and down the three shapes at 72 without stopping, then do the same in C and D.',
    },
    faults: [
      { fault: { pt: 'Você só reconhece a forma, não o acorde.', en: 'You know the shape but not the chord.' }, fix: { pt: 'Toque a fundamental sozinha antes de cada forma.', en: 'Play the root alone before each shape.' } },
      { fault: { pt: 'As cordas graves soam junto.', en: 'The low strings sound too.' }, fix: { pt: 'Abafe com a ponta dos dedos da mão do braço e com a palma da outra mão.', en: 'Mute them with the tips of the fretting fingers and the palm of the other hand.' } },
    ],
    music: { pt: 'Troque os acordes abertos de uma música por estas formas pequenas.', en: 'Swap the open chords of a song for these small shapes.' },
  },
  {
    id: 'shells', technique: 'shells', level: 'medium', styles: ['jazz', 'blues', 'funk'], minutes: 5, hands: 'any',
    title: { pt: 'Shell voicings: II–V–I', en: 'Three-note shells: ii–V–I' },
    purpose: {
      pt: 'Ouvir as terças e as sétimas se moverem de um acorde para o outro.',
      en: 'Hear the thirds and sevenths move from one chord to the next.',
    },
    before: ['sevenths'],
    how: [
      { pt: 'Shell voicing é a tétrade sem a quinta: só fundamental, terça e sétima.', en: 'A shell is a seventh chord without its fifth: only root, third and seventh.' },
      { pt: 'Ouça as cordas 4 e 3: o {C} desce para {B}, depois o {F} desce para {E}.', en: 'Listen to strings 4 and 3: {C} falls to {B}, then {F} falls to {E}.' },
      { pt: 'Solte a pressão depois de cada toque, para os quatro tempos ficarem curtos e iguais.', en: 'Release the pressure after each strum, so all four beats are short and equal.' },
    ],
    parts: [
      {
        id: 'shells', name: { pt: 'Só o essencial', en: 'Only the essential notes' }, tempo: { start: 60, goal: 100 }, notes: 'B C D E F G',
        bars: [
          bar('q*4', '[x535xx].*4', { strokes: 'D', chords: 'Dm7' }), bar('q*4', '[3x34xx].*4', { strokes: 'D', chords: 'G7' }),
          bar('q*4', '[x324xx].*4', { strokes: 'D', chords: 'Cmaj7' }), bar('q*4', '[x324xx].*4', { strokes: 'D', chords: 'Cmaj7' }),
        ],
        grips: [
          { name: 'Dm7', chart: 'x535xx', fingers: 'x213xx' }, { name: 'G7', chart: '3x34xx', fingers: '1x23xx' }, { name: 'Cmaj7', chart: 'x324xx', fingers: 'x214xx' },
        ],
      },
      {
        id: 'teacher', name: { pt: 'Com a quinta', en: 'With the fifth' }, tempo: { start: 56, goal: 80 }, notes: 'A B C D E F G',
        note: { pt: 'Três formações da folha “Formação dos acordes no braço”, na Consulta.', en: 'Three voicings from the “Seventh-chord voicings” sheet in Reference.' },
        bars: [
          bar('h h', '[x5756x]*2', { strokes: 'D', chords: 'Dm7' }), bar('h h', '[3x343x]*2', { strokes: 'D', chords: 'G7' }),
          bar('h h', '[x3545x]*2', { strokes: 'D', chords: 'Cmaj7' }), bar('w', '[x3545x]', { strokes: 'D' }),
        ],
        grips: [
          { name: 'Dm7', chart: 'x5756x', fingers: 'x1312x' }, { name: 'G7', chart: '3x343x', fingers: '1x121x' }, { name: 'Cmaj7', chart: 'x3545x', fingers: 'x1324x' },
        ],
      },
      {
        id: 'ninths', name: { pt: 'Mais um dedo: nonas e décima terceira', en: 'One more finger: ninths and a thirteenth' }, tempo: { start: 56, goal: 84 }, notes: 'B C D E F G',
        note: { pt: 'O acorde de três notas mais uma na corda 2.', en: 'The three-note chord plus one note on string 2.' },
        bars: [
          bar('q*4', '[x5355x].*4', { strokes: 'D', chords: 'Dm9' }), bar('q*4', '[3x345x].*4', { strokes: 'D', chords: 'G13' }),
          bar('q*4', '[x3243x].*4', { strokes: 'D', chords: 'Cmaj9' }), bar('q*4', '[x3243x].*4', { strokes: 'D', chords: 'Cmaj9' }),
        ],
        grips: [
          { name: 'Dm9', chart: 'x5355x', fingers: 'x2134x' }, { name: 'G13', chart: '3x345x', fingers: '1x234x' }, { name: 'Cmaj9', chart: 'x3243x', fingers: 'x2143x' },
        ],
      },
    ],
    done: {
      pt: 'A 100, os quatro tempos têm a mesma duração, e você canta a linha {C}–{B}.',
      en: 'At 100, all four beats are the same length, and you can sing the {C}–{B} line.',
    },
    faults: [
      { fault: { pt: 'A corda 5 soa no G7.', en: 'String 5 rings in G7.' }, fix: { pt: 'A ponta do dedo da corda 6 encosta nela.', en: 'Let the tip of the finger on string 6 touch it.' } },
      { fault: { pt: 'Os tempos 2 e 4 saem mais longos.', en: 'Beats 2 and 4 come out longer.' }, fix: { pt: 'Faça primeiro quatro toques iguais e só depois acentue o 2 e o 4.', en: 'First make four equal strums, then accent 2 and 4 lightly.' } },
    ],
    music: { pt: 'É o acompanhamento de muitas músicas de jazz: quatro toques por compasso, quase sem volume.', en: 'It is how many jazz tunes are accompanied: four strums a measure, quite softly.' },
  },
  {
    id: 'octaves', technique: 'double-stops', level: 'medium', styles: ['jazz', 'rock', 'funk', 'country'], minutes: 4, hands: 'any',
    title: { pt: 'Oitavas e terças', en: 'Octaves and thirds' },
    purpose: {
      pt: 'Engrossar uma melodia com duas notas, abafando as cordas do meio.',
      en: 'Thicken a melody with two notes, muting the strings in between.',
    },
    before: ['pressure'],
    how: [
      { pt: 'Oitavas: dedos 1 e 4. A parte de baixo do dedo 1 abafa a corda do meio (x) e a ponta, a corda ao lado.', en: 'Octaves: fingers 1 and 4. The underside of finger 1 mutes the string in the middle (x), and its tip the string beside it.' },
      { pt: 'Toque através da corda abafada, sem tentar desviar dela.', en: 'Strum through the muted string instead of trying to avoid it.' },
      { pt: 'Terças nas cordas 3 e 2: mesma casa quando é maior, uma casa de diferença quando é menor.', en: 'Thirds on strings 3 and 2: the same fret when major, one fret apart when minor.' },
    ],
    parts: [
      {
        id: 'octaves', name: { pt: 'Escala em oitavas', en: 'A scale in octaves' }, tempo: { start: 56, goal: 88 }, notes: 'A B C D E F G',
        note: { pt: 'Nas cordas 5 e 3 a forma cobre três casas; nas cordas 4 e 2, quatro. Ela muda entre {F} e {G}.', en: 'On strings 5 and 3 the shape covers three frets; on strings 4 and 2, four. It changes between {F} and {G}.' },
        bars: [
          bar('q*4', '5/3+4/x+3/5 5/5+4/x+3/7 5/7+4/x+3/9 5/8+4/x+3/10', { fingers: '1+4', strokes: 'D' }),
          bar('q*4', '4/5+3/x+2/8 4/7+3/x+2/10 4/9+3/x+2/12 4/10+3/x+2/13', { fingers: '1+4', strokes: 'D' }),
          bar('q*4', '4/10+3/x+2/13 4/9+3/x+2/12 4/7+3/x+2/10 4/5+3/x+2/8', { fingers: '1+4', strokes: 'D' }),
          bar('q*4', '5/8+4/x+3/10 5/7+4/x+3/9 5/5+4/x+3/7 5/3+4/x+3/5', { fingers: '1+4', strokes: 'D' }),
        ],
      },
      {
        id: 'thirds', name: { pt: 'Terças em duas cordas', en: 'Thirds on two strings' }, tempo: { start: 60, goal: 84 }, notes: 'A B C D E F G',
        note: { pt: '1+1: o dedo 1 deitado nas duas cordas. 3+2: o 3 na corda 3, o 2 na corda 2.', en: '1+1: finger 1 flat across both strings. 3+2: finger 3 on string 3, finger 2 on string 2.' },
        bars: [
          bar('q*4', '3/5+2/5 3/7+2/6 3/9+2/8 3/10+2/10', { fingers: '1+1 3+2 3+2 1+1', strokes: 'D' }),
          bar('q*4', '3/12+2/12 3/10+2/10 3/9+2/8 3/7+2/6', { fingers: '1+1 1+1 3+2 3+2', strokes: 'D' }),
        ],
      },
    ],
    done: {
      pt: 'A 88, as duas notas soam juntas e a corda do meio só estala.',
      en: 'At 88, both notes sound together and the string between them only clicks.',
    },
    faults: [
      { fault: { pt: 'A corda do meio soa.', en: 'The middle string rings.' }, fix: { pt: 'Deite um pouco mais o dedo 1.', en: 'Flatten finger 1 a little more.' } },
      { fault: { pt: 'A abertura muda no caminho.', en: 'The spread changes on the way.' }, fix: { pt: 'Mantenha a distância entre os dedos e olhe só para o dedo 1.', en: 'Keep the distance between the fingers, and watch only finger 1.' } },
    ],
    music: { pt: 'Toque uma melodia que você conhece em notas simples e depois em oitavas.', en: 'Play a melody you know in single notes, then in octaves.' },
  },
];
