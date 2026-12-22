import { bar } from '../pattern';
import type { Exercise } from './types';

/** Trills between two notes: the first is picked, the others hammered on and pulled off. */
const trill = (rhythm: string, string: number, low: number, high: number, fingers: string, count: number) =>
  bar(rhythm, [`${string}/${low}`, ...Array.from({ length: count - 1 }, (_, i) => (i % 2 ? `p${string}/${low}` : `h${string}/${high}`))].join(' '),
    { fingers, strokes: `D -*${count - 1}` });

export const FRETTING: Exercise[] = [
  {
    id: 'pressure', technique: 'muting', level: 'easy', styles: [], minutes: 2, hands: 'any', warmup: true,
    title: { pt: 'Pressão e abafamento', en: 'Pressure and muting' },
    purpose: {
      pt: 'Achar a menor força que faz a nota soar limpa e silenciar as cordas que não devem soar.',
      en: 'Find the least force that sounds a clean note, and silence the strings that should not ring.',
    },
    how: [
      { pt: 'Encoste os dedos 1, 2 e 3 na corda, sem apertar, e toque: o som sai mudo. Com um dedo só, a casa 7 solta um harmônico.', en: 'Touch the string with fingers 1, 2 and 3 without pressing, and play: the sound is dead. With a single finger, fret 7 rings as a harmonic.' },
      { pt: 'Aperte o dedo 3 um pouco mais a cada toque, até a nota sair limpa. Pare nesse ponto: é toda a força de que ela precisa.', en: 'Press finger 3 a little more on each stroke until the note is clean. Stop there: that is all the force it needs.' },
      { pt: 'Em “Uma nota, seis cordas”, toque as seis cordas e ouça só uma. A ponta do dedo 3 encosta na corda 4, a parte de baixo dos dedos abafa as cordas 2 e 1, e a lateral da outra mão, as cordas 6 e 5.', en: 'In “One note, six strings”, strum all six and hear only one. The tip of finger 3 touches string 4, the underside of the fingers mutes strings 2 and 1, and the side of the other hand mutes strings 6 and 5.' },
    ],
    parts: [
      {
        id: 'ladder', name: { pt: 'Do mudo ao limpo', en: 'From dead to clean' }, tempo: { start: 50, goal: 60 }, notes: 'D E',
        note: { pt: 'Toque 1 com os três dedos só encostando, 2 com a nota trastejando, 3 limpo, 4 solte sem tirar os dedos.', en: 'Stroke 1 with all three fingers only touching, 2 buzzing, 3 clean, 4 let go without lifting the fingers.' },
        bars: [bar('q*4', '3/x 3/7 3/7 3/x', { fingers: '- 3 3 -' }), bar('q*4', '5/x 5/7 5/7 5/x', { fingers: '- 3 3 -' })],
      },
      {
        id: 'one-note', name: { pt: 'Uma nota, seis cordas', en: 'One note, six strings' }, tempo: { start: 60, goal: 80 }, notes: 'D',
        bars: [bar('q qr q qr', '[mmm7mm]*2', { fingers: '3', strokes: 'D' })],
      },
    ],
    done: {
      pt: 'A nota sai limpa no terceiro toque sem olhar, e nas seis cordas só ela soa, oito vezes seguidas.',
      en: 'The note comes out clean on the third stroke without looking, and only it sounds when you strum all six, eight times in a row.',
    },
    faults: [
      { fault: { pt: 'Trasteja com qualquer força.', en: 'It buzzes at any pressure.' }, fix: { pt: 'Leve o dedo para mais perto do traste, sem apertar mais. Se continuar, a guitarra pode precisar de regulagem.', en: 'Move the finger closer to the fret instead of pressing harder. If it goes on, the guitar may need a setup.' } },
      { fault: { pt: 'Uma corda solta soa.', en: 'An open string rings.' }, fix: { pt: 'Toque cada corda sozinha para achar qual é e veja que dedo consegue encostar nela. Se for um harmônico, encoste dois dedos em vez de um.', en: 'Play each string alone to find which one, then see which finger can touch it. If it is a harmonic, touch with two fingers instead of one.' } },
    ],
    music: { pt: 'Repita o primeiro passo no meio de uma música difícil: é quando a mão volta a apertar.', en: 'Repeat the first step halfway through a hard song: that is when the hand starts squeezing again.' },
  },
  {
    id: 'one-finger-per-fret', technique: 'independence', level: 'easy', styles: [], minutes: 3, hands: 'pick', warmup: true,
    title: { pt: 'Um dedo por casa', en: 'One finger per fret' },
    purpose: {
      pt: 'Fazer cada dedo cair logo atrás do seu traste, junto com a palheta.',
      en: 'Land each finger just behind its fret, together with the pick.',
    },
    how: [
      { pt: 'Quatro dedos, quatro casas. Comece na casa 7, onde as casas são mais estreitas.', en: 'Four fingers, four frets. Start at fret 7, where the frets are closer together.' },
      { pt: 'Em 1-2-3-4: na subida, deixe cada dedo na corda até trocar de corda; na descida, coloque os quatro e vá tirando. Nas outras ordens, levante o dedo mais alto para a nota mais grave soar.', en: 'In 1-2-3-4: going up, keep each finger down until you change string; coming down, place all four and lift one at a time. In the other orders, lift the higher finger so the lower note can sound.' },
      { pt: 'Palhetada alternada, com os dedos livres perto das cordas.', en: 'Alternate picking, with the idle fingers close to the strings.' },
    ],
    parts: [
      {
        id: 'straight', name: { pt: '1-2-3-4', en: '1-2-3-4' }, tempo: { start: 60, goal: 90 },
        bars: [
          ...[6, 4, 2].map(s => bar('8*8', [s, s - 1].flatMap(n => [7, 8, 9, 10].map(f => `${n}/${f}`)).join(' '), { fingers: '1 2 3 4', strokes: 'D U' })),
          ...[1, 3, 5].map(s => bar('8*8', [s, s + 1].flatMap(n => [10, 9, 8, 7].map(f => `${n}/${f}`)).join(' '), { fingers: '4 3 2 1', strokes: 'D U' })),
        ],
      },
      {
        id: 'order', name: { pt: 'Outra ordem: 1-3-2-4', en: 'Another order: 1-3-2-4' }, tempo: { start: 50, goal: 80 },
        note: { pt: 'Há 24 ordens com quatro dedos. Troque de ordem quando esta ficar fácil: 1-4-2-3, 2-1-4-3…', en: 'Four fingers have 24 orders. Change when this one gets easy: 1-4-2-3, 2-1-4-3…' },
        bars: [
          ...[6, 4, 2].map(s => bar('8*8', [s, s - 1].flatMap(n => [7, 9, 8, 10].map(f => `${n}/${f}`)).join(' '), { fingers: '1 3 2 4', strokes: 'D U' })),
          ...[1, 3, 5].map(s => bar('8*8', [s, s + 1].flatMap(n => [10, 8, 9, 7].map(f => `${n}/${f}`)).join(' '), { fingers: '4 2 3 1', strokes: 'D U' })),
        ],
      },
      {
        id: 'spider', name: { pt: 'Aranha em duas cordas', en: 'Spider on two strings' }, tempo: { start: 50, goal: 80 },
        note: { pt: 'A corda muda a cada nota dentro de cada grupo de quatro. Solte cada dedo quando o seguinte tocar.', en: 'Within each group of four, the string changes on every note. Release each finger as the next one plays.' },
        bars: [bar('8*8', '5/7 4/8 5/9 4/10 4/7 5/8 4/9 5/10', { fingers: '1 2 3 4', strokes: 'D U' })],
      },
      {
        id: 'pairs', name: { pt: 'Dedos em pares', en: 'Fingers in pairs' }, tempo: { start: 40, goal: 60 },
        note: { pt: 'Os dois dedos caem juntos, com um som só.', en: 'Both fingers land together, as one sound.' },
        bars: [bar('q*4', '5/7+4/9 5/8+4/10 5/9+4/7 5/10+4/8', { fingers: '1+3 2+4 3+1 4+2', strokes: 'D' })],
      },
      {
        id: 'held', name: { pt: 'Com o baixo preso', en: 'Holding a bass note' }, tempo: { start: 56, goal: 76 }, ring: true, notes: 'A E F G',
        note: { pt: 'O dedo 3 segura o {A} enquanto os outros tocam a melodia.', en: 'Finger 3 holds the {A} while the others play the melody.' },
        bars: [bar('8*6 q', '4/7 2/5 2/6 2/8 4/7 2/6 2/5', { fingers: '3 1 2 4 3 2 1', strokes: 'D U', chords: 'Am -*6' })],
      },
    ],
    done: {
      pt: 'O 1-2-3-4 sai limpo a 90, com os dedos sempre a menos de dois centímetros das cordas.',
      en: '1-2-3-4 is clean at 90, with every finger staying within two centimeters of the strings.',
    },
    faults: [
      { fault: { pt: 'O dedo mínimo foge das cordas.', en: 'The little finger flies away.' }, fix: { pt: 'Repita só os dedos 3 e 4, devagar, olhando para ele.', en: 'Repeat only fingers 3 and 4, slowly, watching it.' } },
      { fault: { pt: 'O polegar aperta o braço.', en: 'The thumb squeezes the neck.' }, fix: { pt: 'Toque uma volta sem encostar o polegar e depois devolva-o, leve.', en: 'Play once around without the thumb, then put it back lightly.' } },
    ],
    music: { pt: 'Dois ou três minutos bastam. A escala na quinta posição usa a mesma mão, já com som de música.', en: 'Two or three minutes are enough. The fifth-position scale uses the same hand, with real music in it.' },
  },
  {
    id: 'finger-pairs', technique: 'legato', level: 'medium', styles: ['rock', 'metal', 'blues'], minutes: 4, hands: 'pick',
    title: { pt: 'Ligados em pares', en: 'Hammer-on and pull-off pairs' },
    purpose: {
      pt: 'Tocar notas sem a palheta (hammer-ons e pull-offs) com o mesmo volume das palhetadas.',
      en: 'Play notes without the pick (hammer-ons and pull-offs) as loud as the picked ones.',
    },
    before: ['one-finger-per-fret'],
    how: [
      { pt: 'Palhete só onde há sinal de palhetada. As outras notas são só da mão do braço.', en: 'Pick only where a stroke is marked. The fretting hand plays the other notes.' },
      { pt: 'h é hammer-on: o dedo cai na corda perto do traste, como um martelinho.', en: 'h is a hammer-on: the finger drops onto the string close to the fret.' },
      { pt: 'p é pull-off: o dedo sai puxando a corda de leve para baixo, em direção ao chão.', en: 'p is a pull-off: the finger leaves by plucking the string slightly toward the floor.' },
    ],
    parts: [
      {
        id: 'pairs', name: { pt: 'Dedos 1-2 e 1-3', en: 'Fingers 1-2 and 1-3' }, tempo: { start: 60, goal: 88 }, notes: 'E F F#',
        bars: [trill('8*8', 2, 5, 6, '1 2', 8), trill('8*8', 2, 5, 7, '1 3', 8)],
      },
      {
        id: 'outer', name: { pt: 'Dedos 2-4 e 3-4', en: 'Fingers 2-4 and 3-4' }, tempo: { start: 50, goal: 80 }, notes: 'F F# G',
        bars: [trill('8*8', 2, 6, 8, '2 4', 8), trill('8*8', 2, 7, 8, '3 4', 8)],
      },
      {
        id: 'one-pick', name: { pt: 'Uma palhetada por corda', en: 'One pick per string' }, tempo: { start: 60, goal: 92 }, notes: 'A C D E G',
        note: { pt: 'Pentatônica de {A} menor. Diga “um e” para a nota ligada não se adiantar.', en: 'The {A} minor pentatonic scale. Say “one and” so the slurred note does not come early.' },
        bars: [
          bar('8*8', '4/5 h4/7 3/5 h3/7 2/5 h2/8 1/5 h1/8', { fingers: '1 3 1 3 1 4 1 4', strokes: 'D -' }),
          bar('8*8', '1/8 p1/5 2/8 p2/5 3/7 p3/5 4/7 p4/5', { fingers: '4 1 4 1 3 1 3 1', strokes: 'D -' }),
        ],
      },
      {
        id: 'trill', name: { pt: 'Trinado medido', en: 'Measured trill' }, tempo: { start: 50, goal: 72 }, notes: 'C D', groups: true,
        note: { pt: 'Duas, três e quatro notas por clique. Pare quando o antebraço cansar e descanse pelo mesmo tempo.', en: 'Two, three and four notes to a click. Stop when the forearm tires, and rest for as long as you played.' },
        bars: [trill('8*8', 3, 5, 7, '1 3', 8), trill('8t*12', 3, 5, 7, '1 3', 12), trill('16*16', 3, 5, 7, '1 3', 16)],
      },
      {
        id: 'phrase', name: { pt: 'Na música', en: 'In music' }, tempo: { start: 60, goal: 90 }, notes: 'A C D E G',
        bars: [
          bar('8 8 q 8 8 q', '3/5 h3/7 2/5 2/8 p2/5 3/7', { fingers: '1 3 1 4 1 3', strokes: 'D - D D - D', chords: 'Am -*5' }),
          bar('8 8 h qr', '3/7 p3/5 4/7~', { fingers: '3 1 3', strokes: 'D - D' }),
        ],
      },
    ],
    done: {
      pt: 'De olhos fechados, você não distingue a nota palhetada das ligadas.',
      en: 'With your eyes closed, you cannot tell the picked note from the slurred ones.',
    },
    faults: [
      { fault: { pt: 'O pull-off quase não soa.', en: 'The pull-off is almost silent.' }, fix: { pt: 'O dedo está só levantando. Puxe a corda um pouco para baixo ao sair, com o dedo de trás firme.', en: 'The finger is only lifting. Pull the string down a little as it leaves, with the finger behind it still.' } },
      { fault: { pt: 'A palhetada soa muito mais forte.', en: 'The picked note is much louder.' }, fix: { pt: 'Palhete mais leve em vez de martelar mais forte.', en: 'Pick lighter instead of hammering harder.' } },
    ],
    music: { pt: 'Toque a frase sobre um acorde Am. Depois mantenha o ritmo e troque as notas.', en: 'Play the phrase over an Am chord. Then keep the rhythm and change the notes.' },
  },
  {
    id: 'slides', technique: 'shifts', level: 'medium', styles: ['rock', 'blues', 'country'], minutes: 4, hands: 'any',
    title: { pt: 'Mudanças de posição e slides', en: 'Shifts and slides' },
    purpose: {
      pt: 'Mover a mão pelo braço sem falhar o som nem o tempo.',
      en: 'Move the hand along the neck without a gap in the sound or the beat.',
    },
    how: [
      { pt: 'Antes de mover, olhe para a casa de chegada, não para a mão.', en: 'Before moving, look at the fret you are going to, not at your hand.' },
      { pt: 'Na mudança, alivie a pressão, mova polegar e mão juntos e não deixe ouvir o caminho.', en: 'To shift, release the pressure, move thumb and hand together, and keep the way there silent.' },
      { pt: 'No slide, mantenha a pressão e chegue exatamente na contagem seguinte.', en: 'To slide, keep the pressure and arrive exactly on the next count.' },
    ],
    parts: [
      {
        id: 'shift', name: { pt: 'Mudar de posição', en: 'Shift' }, tempo: { start: 56, goal: 80 }, notes: 'E F G A B',
        note: { pt: 'A mão muda entre {G} e {A}: do dedo 4 para o 1 na ida, do 1 para o 4 na volta.', en: 'The hand shifts between {G} and {A}: from finger 4 to 1 going up, from 1 to 4 coming back.' },
        bars: [
          bar('8 8 q 8 8 q', '2/5 2/6 2/8 2/10 2/12 2/10', { fingers: '1 2 4 1 3 1', strokes: 'D U D D U D' }),
          bar('8 8 h qr', '2/8 2/6 2/5', { fingers: '4 2 1', strokes: 'D U D' }),
        ],
      },
      {
        id: 'slide', name: { pt: 'Slide que chega no tempo', en: 'A slide that lands in time' }, tempo: { start: 60, goal: 84 }, notes: 'A C D E G',
        bars: [
          bar('8 8 q 8 8 q', '3/5 s3/7 2/5 3/7 s3/9 2/8', { fingers: '3 3 1 3 3 2', strokes: 'D - D D - D', chords: 'Am -*5' }),
          bar('8 8 q q qr', '3/9 s3/7 3/5 4/7', { fingers: '3 3 1 3', strokes: 'D - D D' }),
        ],
      },
    ],
    done: {
      pt: 'Quem ouve não percebe onde a mão mudou, e cada slide chega junto com a contagem.',
      en: 'Someone listening cannot tell where the hand moved, and every slide arrives with the count.',
    },
    faults: [
      { fault: { pt: 'A nota antes da mudança sai curta.', en: 'The note before the shift is cut short.' }, fix: { pt: 'Repita só {G} e {A}, segurando o {G} até o clique.', en: 'Repeat only {G} and {A}, holding the {G} until the click.' } },
      { fault: { pt: 'O slide some no caminho ou passa da casa.', en: 'The slide dies on the way, or goes past the fret.' }, fix: { pt: 'Pressão demais trava e pressão de menos apaga a nota: procure o meio, olhando para a chegada.', en: 'Too much pressure sticks and too little kills the note: find the middle, looking at the target.' } },
    ],
    music: { pt: 'As duas partes já são frases. Toque uma e responda com três outras notas.', en: 'Both parts are already phrases. Play one, then answer it with three other notes.' },
  },
  {
    id: 'bend-to-target', technique: 'bends', level: 'medium', styles: ['blues', 'rock', 'country'], minutes: 5, hands: 'pick',
    title: { pt: 'Bend até a nota certa', en: 'Bend to a target' },
    purpose: {
      pt: 'Treinar ouvido e mão para o bend chegar afinado.',
      en: 'Train the ear and the hand so the bend arrives in tune.',
    },
    before: ['pressure'],
    how: [
      { pt: 'Toque primeiro a nota-alvo, na outra corda, e guarde o som.', en: 'First play the target note, on the other string, and keep its sound in mind.' },
      { pt: '9b10 quer dizer: toque a casa 9 e empurre a corda até soar como a casa 10. Depois volte (r) sem palhetar.', en: '9b10 means: play fret 9 and push the string until it sounds like fret 10. Then come back (r) without picking.' },
      { pt: 'Os dedos 1 e 2 empurram junto com o 3. O pulso gira, como numa maçaneta; os dedos quase não se movem. Nas cordas 1, 2 e 3, empurre para cima, em direção ao teto.', en: 'Fingers 1 and 2 push along with finger 3. The wrist turns like a door handle; the fingers hardly move. On strings 1, 2 and 3, push up, toward the ceiling.' },
    ],
    parts: [
      {
        id: 'half', name: { pt: 'Meio tom', en: 'Half step' }, tempo: { start: 60, goal: 80 }, notes: 'E F',
        bars: [bar('q h q', '2/6 3/9b10 r3/9', { fingers: '1 3 3', strokes: 'D D -' })],
      },
      {
        id: 'whole', name: { pt: 'Um tom', en: 'Whole step' }, tempo: { start: 60, goal: 80 }, notes: 'D E G A',
        bars: [
          bar('q h q', '2/5 3/7b9 r3/7', { fingers: '1 3 3', strokes: 'D D -' }),
          bar('q h q', '1/5 2/8b10 r2/8', { fingers: '1 3 3', strokes: 'D D -' }),
        ],
      },
      {
        id: 'unison', name: { pt: 'Bend em uníssono', en: 'Unison bend' }, tempo: { start: 50, goal: 70 }, notes: 'E',
        note: { pt: 'As duas cordas juntas: suba a corda 3 até a ondulação entre as duas notas sumir. O dedo 1 segura a corda 2 sem empurrar: aqui só o 2 ajuda o 3.', en: 'Both strings together: raise string 3 until the wobble between the two notes is gone. Finger 1 holds string 2 without pushing: here only finger 2 helps finger 3.' },
        bars: [bar('h h', '3/7b9+2/5 3/7b9+2/5', { fingers: '3+1', strokes: 'D' })],
      },
      {
        id: 'phrase', name: { pt: 'Na música', en: 'In music' }, tempo: { start: 60, goal: 80 }, notes: 'A C D E',
        note: { pt: 'O bend e a volta são uma palhetada só. Termine com o {A} em vibrato lento.', en: 'The bend and its release are one stroke. End on the {A} with a slow vibrato.' },
        bars: [
          bar('h q q', '3/7b9 r3/7 3/5', { fingers: '3 3 1', strokes: 'D - D', chords: 'Am -*2' }),
          bar('h. qr', '4/7~', { fingers: '3', strokes: 'D' }),
        ],
      },
    ],
    done: {
      pt: 'Cinco bends seguidos chegam na nota-alvo. Confira no afinador: até 10 cents de diferença é um bom começo.',
      en: 'Five bends in a row reach the target. Check with a tuner: within 10 cents is a good start.',
    },
    faults: [
      { fault: { pt: 'O bend para antes da nota.', en: 'The bend stops short of the note.' }, fix: { pt: 'Empurre com três dedos e palhete de novo lá em cima para ouvir onde parou.', en: 'Push with three fingers, and pick again at the top to hear where you stopped.' } },
      { fault: { pt: 'A corda escapa por baixo do dedo.', en: 'The string slips from under the finger.' }, fix: { pt: 'Aperte um pouco mais contra o braço. Cordas grossas dificultam: um calibre mais leve ajuda.', en: 'Press a little more into the neck. Heavy strings make it hard: a lighter gauge helps.' } },
    ],
    music: { pt: 'Dez minutos de bends por dia já são bastante. Use a frase em qualquer solo em {A} menor.', en: 'Ten minutes of bends a day is plenty. Use the phrase in any solo in {A} minor.' },
  },
  {
    id: 'vibrato', technique: 'vibrato', level: 'medium', styles: ['blues', 'rock', 'metal'], minutes: 3, hands: 'any',
    title: { pt: 'Vibrato medido', en: 'Measured vibrato' },
    purpose: {
      pt: 'Um vibrato que você começa, controla e para quando quer.',
      en: 'A vibrato you start, control and stop on purpose.',
    },
    before: ['bend-to-target'],
    how: [
      { pt: 'Toque o {D} e deixe a nota parada por um tempo inteiro.', en: 'Play the {D} and hold it still for a whole beat.' },
      { pt: 'Depois faça um bend pequeno e volte, uma vez para cada ~ do desenho.', en: 'Then make one small bend and return for each ~ in the tab.' },
      { pt: 'Cada pulso precisa voltar à nota. O movimento vem do pulso, não do dedo.', en: 'Every pulse has to come back to the note. The movement comes from the wrist, not the finger.' },
    ],
    parts: [
      {
        id: 'eighths', name: { pt: 'Dois pulsos por clique', en: 'Two pulses a click' }, tempo: { start: 60, goal: 80 }, notes: 'D',
        bars: [bar('q 8*6', '3/7 v3/7*6', { fingers: '3 -*6', strokes: 'D -*6' })],
      },
      {
        id: 'triplets', name: { pt: 'Três pulsos por clique', en: 'Three pulses a click' }, tempo: { start: 50, goal: 70 }, notes: 'D',
        bars: [bar('q 8t*9', '3/7 v3/7*9', { fingers: '3 -*9', strokes: 'D -*9' })],
      },
      {
        id: 'phrase', name: { pt: 'Na música', en: 'In music' }, tempo: { start: 60, goal: 80 }, notes: 'A C D E',
        note: { pt: 'A mesma frase duas vezes: a última nota parada e, depois, com vibrato.', en: 'The same phrase twice: the last note still, then with vibrato.' },
        bars: [
          bar('8 8 q h', '3/5 h3/7 2/5 3/7', { fingers: '1 3 1 3', strokes: 'D - D D', chords: 'Am -*3' }),
          bar('8 8 h.', '3/7 p3/5 4/7', { fingers: '3 1 3', strokes: 'D - D' }),
          bar('8 8 q h', '3/5 h3/7 2/5 3/7', { fingers: '1 3 1 3', strokes: 'D - D D' }),
          bar('8 8 h.', '3/7 p3/5 4/7~', { fingers: '3 1 3', strokes: 'D - D' }),
        ],
      },
    ],
    done: {
      pt: 'Dois compassos de pulsos iguais, começando e parando na contagem.',
      en: 'Two measures of equal pulses, started and stopped on the count.',
    },
    faults: [
      { fault: { pt: 'A nota soa alta o tempo todo.', en: 'The note sounds sharp all the time.' }, fix: { pt: 'Os pulsos não estão voltando. Vá mais devagar e solte até a nota original.', en: 'The pulses are not coming back. Go slower, and release all the way to the note.' } },
      { fault: { pt: 'O vibrato treme.', en: 'The vibrato shakes.' }, fix: { pt: 'Faça menos pulsos, mais largos.', en: 'Make fewer, wider pulses.' } },
    ],
    music: { pt: 'Escolha só a última nota de cada frase para o vibrato e deixe as outras paradas.', en: 'Choose only the last note of each phrase for vibrato, and leave the others still.' },
  },
];
