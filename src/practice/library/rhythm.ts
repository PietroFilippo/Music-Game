import { bar } from '../pattern';
import { OPEN } from './chords';
import type { Exercise } from './types';

const { G, C, D, Em } = OPEN;
/** One pentatonic box of A minor up and down strings 4 to 1: fourteen notes that lead back to the first. */
const FOURTEEN = '4/5 4/7 3/5 3/7 2/5 2/8 1/5 1/8 1/5 2/8 2/5 3/7 3/5 4/7';
const fourteen = (rhythm: string) => bar(rhythm, FOURTEEN, { fingers: '1 3 1 3 1 4 1 4 1 4 1 3 1 3', strokes: 'D U' });
/** The syncopated strum: down, down up, up down up, with the arm passing silently on beat 3. */
const strum = (chart: string, chord: string) => bar('q 8 q 8 8 8', `[${chart}]*6`, { strokes: 'D D U U D U', chords: chord });
const PULSE = [bar('8*8', '5/0 5/0 5/3 5/0 4/0 5/0 5/3 5/0', { fingers: '- - 3 - - - 3 -', strokes: 'D U' })];

export const RHYTHM: Exercise[] = [
  {
    id: 'one-to-four', technique: 'subdivisions', level: 'easy', styles: [], minutes: 3, hands: 'any', warmup: true,
    title: { pt: 'De uma a quatro notas por clique', en: 'One to four notes a click' },
    purpose: {
      pt: 'Mudar a divisão do clique sem hesitar e sem mudar o andamento.',
      en: 'Change how the click is divided without hesitating or changing the tempo.',
    },
    how: [
      { pt: 'O clique não muda. Só muda quantas notas cabem nele: o número em cima de cada um.', en: 'The click never changes. Only the number of notes inside it does: the number above each one.' },
      { pt: 'Diga em voz alta: “um”, “um-e”, “um-tri-pla”, “um-i-e-a”.', en: 'Say it aloud: “one”, “one-and”, “one-trip-let”, “one-e-and-a”.' },
      { pt: 'Bata o pé em cada clique.', en: 'Tap your foot on every click.' },
    ],
    parts: [
      {
        id: 'ladder', name: { pt: 'Subir e descer', en: 'Up and down' }, tempo: { start: 50, goal: 80 }, notes: 'C', groups: true,
        bars: [
          bar('q*4', '3/5*4', { strokes: 'D' }), bar('8*8', '3/5*8', { strokes: 'D U' }), bar('8t*12', '3/5*12', { strokes: 'D U' }),
          bar('16*16', '3/5*16', { strokes: 'D U' }), bar('8t*12', '3/5*12', { strokes: 'D U' }), bar('8*8', '3/5*8', { strokes: 'D U' }),
        ],
      },
      {
        id: 'two-three', name: { pt: 'De duas para três', en: 'From two to three' }, tempo: { start: 50, goal: 80 }, notes: 'C D E', groups: true,
        note: { pt: 'A troca mais difícil. As três notas da tercina são iguais: nada de duas rápidas e uma longa.', en: 'The hardest change. The three are equal: not two quick ones and a long one.' },
        bars: [bar('8*4 8t*6', '3/5 3/7 2/5 3/7 3/5 3/7 2/5 3/5 3/7 2/5', { fingers: '1 3 1 3 1 3 1 1 3 1', strokes: 'D U' })],
      },
    ],
    done: {
      pt: 'Duas voltas inteiras a 80 sem tropeçar no compasso de três.',
      en: 'Twice all the way around at 80 without stumbling on the measure of three.',
    },
    faults: [
      { fault: { pt: 'A tercina sai desigual.', en: 'The triplet is uneven.' }, fix: { pt: 'Largue a guitarra e bata palmas primeiro.', en: 'Put the guitar down and clap it first.' } },
      { fault: { pt: 'O andamento sobe junto com as notas.', en: 'The tempo rises with the notes.' }, fix: { pt: 'Conte alto e ouça se a primeira nota de cada grupo cai no clique.', en: 'Count aloud, and listen for the first note of each group landing on the click.' } },
    ],
    music: { pt: 'Toque a mesma frase de três notas em colcheias e depois em tercinas.', en: 'Play the same three-note phrase in eighths, then in triplets.' },
  },
  {
    id: 'three-and-four', technique: 'subdivisions', level: 'hard', styles: ['rock', 'metal', 'jazz'], minutes: 5, hands: 'pick',
    title: { pt: 'Três e quatro: mesmas notas, outro ritmo', en: 'Three and four: same notes, new rhythm' },
    purpose: {
      pt: 'Misturar tercinas e semicolcheias no mesmo compasso sem perder o clique.',
      en: 'Mix triplets and sixteenths in the same measure without losing the click.',
    },
    before: ['one-to-four'],
    how: [
      { pt: 'As três versões têm as mesmas quatorze notas, na mesma ordem. Os números da tablatura são iguais.', en: 'All three versions have the same fourteen notes in the same order. The tab numbers are identical.' },
      { pt: 'O que muda é quantas notas cabem em cada clique. Leia os números em cima dos grupos.', en: 'What changes is how many notes go into each click. Read the numbers above the groups.' },
      { pt: 'Antes de tocar, conte só o ritmo: “um-dois-três, um-dois-três-quatro”.', en: 'Before playing, count only the rhythm: “one-two-three, one-two-three-four”.' },
    ],
    parts: [
      {
        id: 'one-note', name: { pt: 'Numa nota só', en: 'On one note' }, tempo: { start: 50, goal: 80 }, notes: 'C', groups: true,
        bars: [bar('8t*3 16*4 8t*3 16*4', '3/5*14', { fingers: '1', strokes: 'D U' })],
      },
      {
        id: 'three-three-four-four', name: { pt: '3-3-4-4', en: '3-3-4-4' }, tempo: { start: 50, goal: 80 }, notes: 'A C D E G', groups: true,
        bars: [fourteen('8t*6 16*8')],
      },
      {
        id: 'three-four', name: { pt: '3-4-3-4', en: '3-4-3-4' }, tempo: { start: 50, goal: 80 }, notes: 'A C D E G', groups: true,
        bars: [fourteen('8t*3 16*4 8t*3 16*4')],
      },
      {
        id: 'four-three', name: { pt: '4-3-4-3', en: '4-3-4-3' }, tempo: { start: 50, goal: 80 }, notes: 'A C D E G', groups: true,
        bars: [fourteen('16*4 8t*3 16*4 8t*3')],
      },
    ],
    done: {
      pt: 'As três versões a 80, trocando de uma para outra sem parar.',
      en: 'All three versions at 80, moving from one to the next without stopping.',
    },
    faults: [
      { fault: { pt: 'Todos os grupos ficam com o mesmo ritmo.', en: 'Every group ends up with the same rhythm.' }, fix: { pt: 'Volte para uma nota só e acentue a que cai no clique.', en: 'Go back to one note, and accent the one that lands on the click.' } },
      { fault: { pt: 'As quatro notas atrasam o clique seguinte.', en: 'The four notes make the next click late.' }, fix: { pt: 'Baixe o andamento até as semicolcheias caberem sem pressa.', en: 'Lower the tempo until the sixteenths fit without rushing.' } },
    ],
    music: { pt: 'Escolha uma frase que você já sabe e mude só o ritmo dela.', en: 'Take a phrase you already know and change only its rhythm.' },
  },
  {
    id: 'fewer-clicks', technique: 'metronome', level: 'medium', styles: [], minutes: 4, hands: 'any',
    title: { pt: 'Menos cliques', en: 'Fewer clicks' },
    purpose: {
      pt: 'Passar para você a tarefa de marcar o tempo.',
      en: 'Hand the job of keeping time over to you.',
    },
    before: ['one-to-four'],
    how: [
      { pt: 'A frase é a mesma; o clique vai sumindo: em todos os tempos, só no 2 e no 4, só no 1.', en: 'The phrase stays the same while the click disappears: on every beat, on 2 and 4, on 1 only.' },
      { pt: 'A contagem de entrada sempre marca os quatro tempos.', en: 'The count-in always gives you all four beats.' },
      { pt: 'Chegou a 100? Tente a 60: quanto mais devagar, mais difícil, porque há mais silêncio entre um clique e outro.', en: 'Reached 100? Try it at 60: the slower it goes, the harder it is, because there is more silence between the clicks.' },
    ],
    parts: [
      { id: 'every', name: { pt: 'Em todos os tempos', en: 'On every beat' }, tempo: { start: 80, goal: 100 }, notes: 'A C D', bars: PULSE },
      {
        id: 'two-four', name: { pt: 'No 2 e no 4', en: 'On 2 and 4' }, tempo: { start: 80, goal: 100 }, notes: 'A C D', clicks: 'two-four', bars: PULSE,
        note: { pt: 'O clique vira a caixa da bateria.', en: 'The click becomes the snare drum.' },
      },
      { id: 'one', name: { pt: 'Só no 1', en: 'On 1 only' }, tempo: { start: 80, goal: 100 }, notes: 'A C D', clicks: 'one', bars: PULSE },
    ],
    done: {
      pt: 'Com o clique só no 1, ele cai junto com a sua nota oito vezes seguidas.',
      en: 'With the click only on 1, it lands together with your note eight times in a row.',
    },
    faults: [
      { fault: { pt: 'O 2 e o 4 viram 1 e 3.', en: '2 and 4 turn into 1 and 3.' }, fix: { pt: 'Pare, espere a contagem de entrada e conte em voz alta.', en: 'Stop, wait for the count-in, and count aloud.' } },
      { fault: { pt: 'Você acelera no silêncio.', en: 'You rush in the silence.' }, fix: { pt: 'Pense em colcheias: há mais notas em que se apoiar.', en: 'Think in eighths: there is more to hold on to.' } },
    ],
    music: { pt: 'Toque uma música inteira com o metrônomo só no 2 e no 4.', en: 'Play a whole song with the metronome only on 2 and 4.' },
  },
  {
    id: 'strumming', technique: 'strumming', level: 'easy', styles: ['folk', 'rock', 'country'], minutes: 4, hands: 'any', warmup: true,
    title: { pt: 'A mão que não para', en: 'The hand that never stops' },
    purpose: {
      pt: 'Manter o ritmo com um braço que desce e sobe o tempo todo, mesmo sem tocar.',
      en: 'Keep the rhythm with an arm that goes down and up all the time, even when it misses the strings.',
    },
    before: ['change-on-click'],
    how: [
      { pt: 'Para baixo nos números, para cima entre eles. O braço nunca para.', en: 'Down on the numbers, up between them. The arm never stops.' },
      { pt: 'No tempo 3, o braço desce sem tocar nas cordas: o acorde continua soando.', en: 'On beat 3 the arm goes down without touching the strings: the chord keeps ringing.' },
      { pt: 'Para cima, só três ou quatro cordas bastam.', en: 'Going up, three or four strings are enough.' },
    ],
    parts: [
      {
        id: 'muted', name: { pt: 'Cordas abafadas', en: 'Muted strings' }, tempo: { start: 60, goal: 100 },
        note: { pt: 'Deite os dedos da mão do braço sobre as seis cordas, sem apertar.', en: 'Lay the fretting fingers across all six strings without pressing.' },
        bars: [bar('8*8', '[mmmmmm]*8', { strokes: 'D U' })],
      },
      {
        id: 'pattern', name: { pt: 'A batida, num acorde', en: 'The pattern, on one chord' }, tempo: { start: 60, goal: 96 }, grips: [Em],
        bars: [strum(Em.chart, 'Em')],
      },
      {
        id: 'song', name: { pt: 'Na música: quatro acordes', en: 'In music: four chords' }, tempo: { start: 60, goal: 96 }, grips: [G, D, Em, C],
        note: { pt: 'No último toque para cima, os dedos já podem estar saindo: algumas cordas soltas ali são normais.', en: 'On the last upstroke your fingers may already be leaving: a few open strings there are normal.' },
        bars: [G, D, Em, C].map(c => strum(c.chart, c.name)),
      },
    ],
    done: {
      pt: 'A 96, quatro acordes sem que o braço pare nenhuma vez.',
      en: 'At 96, four chords without the arm stopping once.',
    },
    faults: [
      { fault: { pt: 'O braço trava no tempo 3.', en: 'The arm freezes on beat 3.' }, fix: { pt: 'Diga “três” em voz alta quando ele passa pelas cordas.', en: 'Say “three” aloud as it passes the strings.' } },
      { fault: { pt: 'A palheta prende para cima.', en: 'The pick catches on the way up.' }, fix: { pt: 'Segure com menos força e incline a palheta um pouco para baixo.', en: 'Hold it more loosely, and tilt it slightly downward.' } },
    ],
    music: { pt: 'Toque um verso inteiro de uma música que você canta, sem parar para consertar acordes.', en: 'Play a whole verse of a song you can sing, without stopping to fix a chord.' },
  },
  {
    id: 'sixteenth-hits', technique: 'sixteenths', level: 'medium', styles: ['funk', 'rock'], minutes: 5, hands: 'pick',
    title: { pt: 'Semicolcheias de funk', en: 'Funk sixteenths' },
    purpose: {
      pt: 'Manter semicolcheias constantes e colocar o acorde onde você quiser.',
      en: 'Keep steady sixteenths going, and place the chord wherever you want.',
    },
    before: ['strumming', 'barre'],
    how: [
      { pt: 'Para baixo e para cima sem parar. O x é a corda abafada: dedos encostados, sem apertar.', en: 'Down and up without stopping. The x is a muted string: fingers touching, not pressing.' },
      { pt: 'Aperte o acorde só por um instante e solte sem tirar os dedos.', en: 'Press the chord only for an instant, then release without lifting the fingers.' },
      { pt: 'Um dedo só, deitado na casa 5, faz o acorde nas três cordas finas.', en: 'One finger laid flat at fret 5 makes the chord on the three thin strings.' },
    ],
    parts: [
      {
        id: 'lengths', name: { pt: 'Longo, curto, mudo', en: 'Long, short, muted' }, tempo: { start: 60, goal: 90 }, notes: 'A C E',
        bars: [
          bar('q*4', '[577555]*4', { strokes: 'D', chords: 'Am' }), bar('q*4', '[577555].*4', { strokes: 'D' }), bar('q*4', '[mmmmmm]*4', { strokes: 'D' }),
        ],
        grips: [{ name: 'Am', chart: '577555', fingers: '134111' }],
      },
      {
        id: 'moving', name: { pt: 'O acorde muda de lugar', en: 'Moving the hit' }, tempo: { start: 50, goal: 84 }, notes: 'A C E',
        note: { pt: 'Em cada clique o acorde cai uma semicolcheia depois.', en: 'On each click the chord lands one sixteenth later.' },
        bars: [bar('16*16', '[xxx555] [xxxmmm]*4 [xxx555] [xxxmmm]*4 [xxx555] [xxxmmm]*4 [xxx555]', { strokes: 'D U', chords: 'Am' })],
      },
      {
        id: 'groove', name: { pt: 'Na música', en: 'In music' }, tempo: { start: 56, goal: 84 }, notes: 'A C D E F#',
        note: { pt: 'Am e D7(9) têm as mesmas três notas agudas: deite o dedo 3 nelas e só acrescente o 2 e o 1.', en: 'Am and D9 share the same three high notes: lay finger 3 across them, and just add fingers 2 and 1.' },
        bars: [
          bar('16*16', '[xxx555] [xxxmmm]*4 [xxx555] [xxxmmm] [xxx555] [xxxmmm]*2 [xxx555] [xxxmmm]*4 [xxx555]', { strokes: 'D U', chords: 'Am' }),
          bar('16*16', '[x54555] [xmmmmm]*4 [x54555] [xmmmmm] [x54555] [xmmmmm]*2 [x54555] [xmmmmm]*4 [x54555]', { strokes: 'D U', chords: 'D9' }),
        ],
        grips: [{ name: 'Am', chart: 'xxx555', fingers: 'xxx333' }, { name: 'D9', chart: 'x54555', fingers: 'x21333' }],
      },
    ],
    done: {
      pt: 'Dois minutos a 84 sem o braço endurecer.',
      en: 'Two minutes at 84 without the arm tightening.',
    },
    faults: [
      { fault: { pt: 'O acorde soa demais.', en: 'The chord rings too long.' }, fix: { pt: 'Aperte e solte no mesmo gesto. A corda abafada seguinte faz o resto.', en: 'Press and release in one gesture. The next muted stroke does the rest.' } },
      { fault: { pt: 'Um harmônico soa na casa 5.', en: 'A harmonic rings at fret 5.' }, fix: { pt: 'Encoste dois dedos ao abafar, ou suba tudo uma casa.', en: 'Touch with two fingers when muting, or move everything up a fret.' } },
    ],
    music: { pt: 'Dois compassos de Am, dois de D7(9), com uma bateria. Um acorde por clique já basta.', en: 'Two measures of Am, two of D9, over drums. One hit per click is already enough.' },
  },
  {
    id: 'swing', technique: 'swing', level: 'medium', styles: ['jazz', 'blues'], minutes: 4, hands: 'any',
    title: { pt: 'Da tercina ao swing', en: 'From triplets to swing' },
    purpose: {
      pt: 'Colcheias longas e curtas que soam relaxadas.',
      en: 'Long and short eighths that sound relaxed.',
    },
    before: ['one-to-four', 'fifth-position'],
    how: [
      { pt: 'Toque três notas iguais por clique. Depois tire a do meio: a primeira fica longa e a última, curta.', en: 'Play three equal notes to a click. Then leave out the middle one: the first gets long and the last short.' },
      { pt: 'Cante “du-ba” enquanto toca.', en: 'Sing “doo-ba” as you play.' },
      { pt: 'A tercina é só o ponto de partida: quanto mais rápido, mais iguais ficam as duas. Copie gravações de ouvido.', en: 'The triplet is only a starting point: the faster it goes, the more equal the two become. Copy recordings by ear.' },
    ],
    parts: [
      {
        id: 'triplets', name: { pt: 'Três e depois duas', en: 'Three, then two' }, tempo: { start: 80, goal: 110 }, notes: 'C D E F',
        bars: [
          bar('8t*12', '3/5*3 3/7*3 2/5*3 2/6*3', { fingers: '1*3 3*3 1*3 2*3', strokes: 'D U' }),
          bar('qt 8t qt 8t qt 8t qt 8t', '3/5*2 3/7*2 2/5*2 2/6*2', { fingers: '1*2 3*2 1*2 2*2', strokes: 'D U' }),
        ],
      },
      {
        id: 'line', name: { pt: 'Uma frase, clique no 2 e no 4', en: 'A line, with the click on 2 and 4' }, tempo: { start: 80, goal: 120 }, notes: 'C D E F G A B', clicks: 'two-four',
        bars: [
          bar('qt 8t qt 8t qt 8t qt 8t', '3/5 3/7 2/5 2/6 2/8 2/6 2/5 3/7', { fingers: '1 3 1 2 4 2 1 3', strokes: 'D U' }),
          bar('qt 8t qt 8t h', '3/5 4/9 4/7 4/5 3/7', { fingers: '1 4 3 1 3', strokes: 'D U' }),
        ],
      },
      {
        id: 'shuffle', name: { pt: 'Shuffle de blues', en: 'Blues shuffle' }, tempo: { start: 70, goal: 120 }, notes: 'A E F#',
        note: { pt: 'O mesmo ritmo no acompanhamento: os dedos 1 e 3 se revezam na corda 4.', en: 'The same rhythm in an accompaniment: fingers 1 and 3 take turns on string 4.' },
        bars: [bar('qt 8t qt 8t qt 8t qt 8t', '[x02xxx]*2 [x04xxx]*2 [x02xxx]*2 [x04xxx]*2', { fingers: '1*2 3*2', strokes: 'D U', chords: 'A' })],
      },
    ],
    done: {
      pt: 'Doze compassos a 120 em que dá vontade de bater o pé.',
      en: 'Twelve measures at 120 that make you want to tap your foot.',
    },
    faults: [
      { fault: { pt: 'Soa saltitante e duro.', en: 'It sounds jerky and stiff.' }, fix: { pt: 'A nota curta está curta demais. Volte às três notas iguais.', en: 'The short note is too short. Go back to the three equal notes.' } },
      { fault: { pt: 'O swing fica exagerado quando acelera.', en: 'The swing is too strong at fast tempos.' }, fix: { pt: 'Acima de 200, toque as duas quase iguais.', en: 'Above 200, play the two almost equal.' } },
    ],
    music: { pt: 'Grave os acordes de “Shell voicings” e toque a frase por cima.', en: 'Record the chords of “Three-note shells” and play the line over them.' },
  },
];
