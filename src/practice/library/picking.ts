import { bar } from '../pattern';
import type { Exercise } from './types';

export const PICKING: Exercise[] = [
  {
    id: 'alternate-one-string', technique: 'alternate', level: 'easy', styles: [], minutes: 4, hands: 'pick', warmup: true,
    title: { pt: 'Palhetada alternada em uma corda', en: 'Alternate picking on one string' },
    purpose: {
      pt: 'Igualar as palhetadas para baixo e para cima, com as duas mãos chegando juntas.',
      en: 'Make down- and upstrokes equal, with both hands arriving together.',
    },
    how: [
      { pt: 'Quatro palhetadas por nota, depois duas, depois uma. A mão da palheta não muda: só a outra acelera.', en: 'Four strokes per note, then two, then one. The picking hand never changes: only the other one gets faster.' },
      { pt: 'Mova o pulso, com pouca ponta da palheta para fora dos dedos.', en: 'Move from the wrist, with only a little of the pick showing past your fingers.' },
      { pt: 'Descanse um compasso sempre que o antebraço endurecer.', en: 'Rest for a measure whenever the forearm stiffens.' },
    ],
    parts: [
      {
        id: 'four-two-one', name: { pt: 'Quatro, duas, uma', en: 'Four, two, one' }, tempo: { start: 50, goal: 80 }, notes: 'A B C',
        bars: [
          bar('16*16', '1/5*4 1/7*4 1/8*4 1/7*4', { fingers: '1*4 3*4 4*4 3*4', strokes: 'D U' }),
          bar('16*16', '1/5*2 1/7*2 1/8*2 1/7*2 1/5*2 1/7*2 1/8*2 1/7*2', { fingers: '1*2 3*2 4*2 3*2', strokes: 'D U' }),
          bar('16*16', '1/5 1/7 1/8 1/7 1/5 1/7 1/8 1/7 1/5 1/7 1/8 1/7 1/5 1/7 1/8 1/7', { fingers: '1 3 4 3', strokes: 'D U' }),
        ],
      },
      {
        id: 'up-first', name: { pt: 'Começando para cima', en: 'Starting with an upstroke' }, tempo: { start: 50, goal: 80 }, notes: 'A B C',
        note: { pt: 'O mesmo compasso, com a palhetada para cima no clique.', en: 'The same measure, with the upstroke on the click.' },
        bars: [bar('16*16', '1/5*2 1/7*2 1/8*2 1/7*2 1/5*2 1/7*2 1/8*2 1/7*2', { fingers: '1*2 3*2 4*2 3*2', strokes: 'U D' })],
      },
      {
        id: 'phrase', name: { pt: 'Na música', en: 'In music' }, tempo: { start: 50, goal: 76 }, notes: 'A C D E F G',
        note: { pt: 'Uma melodia lenta com cada nota repetida: tremolo medido.', en: 'A slow melody with every note repeated: a measured tremolo.' },
        bars: [
          bar('16*16', '2/5*4 2/8*4 2/6*4 2/5*4', { fingers: '1*4 4*4 2*4 1*4', strokes: 'D U', chords: 'Am -*15' }),
          bar('16*12 q', '3/7*4 3/5*4 4/5*4 4/7', { fingers: '3*4 1*4 1*4 3', strokes: 'D U' }),
        ],
      },
    ],
    done: {
      pt: 'A 80, de olhos fechados, você não distingue as palhetadas para baixo das para cima.',
      en: 'At 80, with your eyes closed, you cannot tell the downstrokes from the upstrokes.',
    },
    faults: [
      { fault: { pt: 'As mãos se desencontram quando há uma palhetada por nota.', en: 'The hands come apart at one stroke per note.' }, fix: { pt: 'Volte ao compasso de duas e só então tente de novo.', en: 'Go back to the measure of two, then try again.' } },
      { fault: { pt: 'As palhetadas para cima saem fracas.', en: 'The upstrokes are weak.' }, fix: { pt: 'Toque um compasso acentuando só as de cima.', en: 'Play one measure accenting only the upstrokes.' } },
    ],
    music: { pt: 'É a base de qualquer solo palhetado e do tremolo do surf rock e do metal.', en: 'It is the base of any picked solo, and of the tremolo in surf rock and metal.' },
  },
  {
    id: 'outside-inside', technique: 'string-changes', level: 'medium', styles: ['rock', 'metal', 'country'], minutes: 5, hands: 'pick',
    title: { pt: 'Trocar de corda: por fora e por dentro', en: 'Changing strings: outside and inside' },
    purpose: {
      pt: 'Treinar a troca de corda, a parte mais difícil da palhetada alternada.',
      en: 'Practice the string change, the hardest part of alternate picking.',
    },
    before: ['alternate-one-string'],
    how: [
      { pt: 'Por fora: para baixo na corda mais grossa, para cima na mais fina. A palheta contorna as duas.', en: 'Outside: down on the thicker string, up on the thinner one. The pick goes around the two.' },
      { pt: 'Por dentro: o contrário. A palheta fica entre as cordas.', en: 'Inside: the reverse. The pick stays between the strings.' },
      { pt: 'As notas das duas primeiras partes são as mesmas: compare só a palhetada.', en: 'The first two parts have the same notes: compare only the strokes.' },
    ],
    parts: [
      {
        id: 'outside', name: { pt: 'Por fora', en: 'Outside' }, tempo: { start: 50, goal: 80 }, notes: 'D E G',
        bars: [bar('16*16', '3/7 2/8 2/5 2/8 3/7 2/8 2/5 2/8 3/7 2/8 2/5 2/8 3/7 2/8 2/5 2/8', { fingers: '3 4 1 4', strokes: 'D U' })],
      },
      {
        id: 'inside', name: { pt: 'Por dentro', en: 'Inside' }, tempo: { start: 50, goal: 70 }, notes: 'D E G',
        bars: [bar('16*16', '3/7 2/8 2/5 2/8 3/7 2/8 2/5 2/8 3/7 2/8 2/5 2/8 3/7 2/8 2/5 2/8', { fingers: '3 4 1 4', strokes: 'U D' })],
      },
      {
        id: 'skip', name: { pt: 'Saltando uma corda', en: 'Skipping a string' }, tempo: { start: 50, goal: 65 }, notes: 'A C D',
        bars: [bar('16*16', '3/7 1/8 1/5 1/8 3/7 1/8 1/5 1/8 3/7 1/8 1/5 1/8 3/7 1/8 1/5 1/8', { fingers: '3 4 1 4', strokes: 'D U' })],
      },
      {
        id: 'economy', name: { pt: 'Palhetada econômica', en: 'Economy picking' }, tempo: { start: 50, goal: 80 }, notes: 'A B C D E F G',
        note: { pt: 'Três notas por corda. Na troca, a mesma palhetada segue para a corda seguinte, sem levantar a palheta.', en: 'Three notes per string. At the change, the same stroke goes on into the next string without lifting the pick.' },
        bars: [
          bar('8t*9 q', '6/5 6/7 6/8 5/5 5/7 5/8 4/5 4/7 4/9 3/5', { fingers: '1 3 4 1 3 4 1 2 4 1', strokes: 'D U D D U D D U D D' }),
          bar('8t*9 qr', '4/9 4/7 4/5 5/8 5/7 5/5 6/8 6/7 6/5', { fingers: '4 2 1 4 3 1 4 3 1', strokes: 'U D U U D U U D U' }),
        ],
      },
    ],
    done: {
      pt: 'Por fora a 80 e por dentro a 70, sem a palheta bater na outra corda.',
      en: 'Outside at 80 and inside at 70, without the pick catching the other string.',
    },
    faults: [
      { fault: { pt: 'A palheta prende na corda vizinha.', en: 'The pick catches the next string.' }, fix: { pt: 'Diminua o movimento e volte à parte “Por fora”.', en: 'Make the stroke smaller, and go back to “Outside”.' } },
      { fault: { pt: 'A troca chega atrasada.', en: 'The change comes late.' }, fix: { pt: 'Repita só as duas notas em volta da troca, várias vezes.', en: 'Loop only the two notes around the change.' } },
    ],
    music: { pt: 'Em um lick que trava, veja se a troca é por dentro. Às vezes basta começar para cima.', en: 'When a lick sticks, check whether the change is inside. Sometimes starting with an upstroke is enough.' },
  },
  {
    id: 'palm-mute', technique: 'palm-muting', level: 'easy', styles: ['rock', 'metal'], minutes: 3, hands: 'pick',
    title: { pt: 'Palm mute', en: 'Palm muting' },
    purpose: {
      pt: 'Controlar quanto a palma abafa, da nota aberta à bem seca.',
      en: 'Control how much the palm mutes, from an open note to a very dry one.',
    },
    before: ['power-chords'],
    how: [
      { pt: 'Apoie a lateral da mão nas cordas bem onde elas encontram a ponte.', en: 'Rest the side of your hand on the strings right where they meet the bridge.' },
      { pt: 'Um ou dois milímetros mudam o som: em direção ao braço abafa mais, em direção à ponte abafa menos.', en: 'A millimeter or two changes the sound: toward the neck mutes more, toward the bridge mutes less.' },
      { pt: 'P.M. no desenho marca as notas abafadas. Só para baixo.', en: 'P.M. in the tab marks the muted notes. Downstrokes only.' },
    ],
    parts: [
      {
        id: 'open-muted', name: { pt: 'Aberta e abafada', en: 'Open and muted' }, tempo: { start: 70, goal: 100 }, notes: 'A',
        bars: [bar('8*8', '5/0*8', { strokes: 'D' }), bar('8*8', '5/0_*8', { strokes: 'D' })],
      },
      {
        id: 'accents', name: { pt: 'Acordes soando entre notas abafadas', en: 'Chords ringing between muted notes' }, tempo: { start: 60, goal: 100 }, notes: 'A C D E G',
        note: { pt: 'Levante a palma só para os acordes.', en: 'Lift the palm only for the chords.' },
        bars: [
          bar('8*8', '5/0_*2 [x022xx] 5/0_*2 [x022xx] 5/0_*2', { strokes: 'D', chords: '-*2 A5 -*2 A5 -*2' }),
          bar('8*8', '5/0_*2 [x355xx] 5/0_*2 [x577xx] 5/0_*2', { strokes: 'D', chords: '-*2 C5 -*2 D5 -*2' }),
        ],
        grips: [
          { name: 'A5', chart: 'x022xx', fingers: 'x-11xx' }, { name: 'C5', chart: 'x355xx', fingers: 'x134xx' }, { name: 'D5', chart: 'x577xx', fingers: 'x134xx' },
        ],
      },
    ],
    done: {
      pt: 'A nota abafada é bem mais curta que a aberta, com o mesmo volume e a mesma afinação.',
      en: 'The muted note is clearly shorter than the open one, at the same volume and pitch.',
    },
    faults: [
      { fault: { pt: 'A nota some e vira um baque.', en: 'The note disappears into a thud.' }, fix: { pt: 'A mão está longe da ponte: aproxime-a um pouco.', en: 'The hand is too far from the bridge: move it a little closer.' } },
      { fault: { pt: 'A nota desafina para cima.', en: 'The note goes sharp.' }, fix: { pt: 'Encoste em vez de apertar. Numa ponte flutuante, o peso da mão já muda a afinação.', en: 'Touch instead of pressing. On a floating bridge, the weight of the hand already changes the pitch.' } },
    ],
    music: { pt: 'Treine sem distorção e depois com ela: o ganho mostra o que ainda soa solto.', en: 'Practice clean, then with distortion: the gain shows what is still ringing.' },
  },
  {
    id: 'gallop', technique: 'palm-muting', level: 'medium', styles: ['metal', 'rock'], minutes: 4, hands: 'pick',
    title: { pt: 'Palhetadas para baixo e galope', en: 'Downpicking and gallops' },
    purpose: {
      pt: 'Ganhar resistência sem tensão e dividir o clique com exatidão.',
      en: 'Build relaxed endurance, and divide the click exactly.',
    },
    before: ['palm-mute'],
    how: [
      { pt: 'Toque de 20 a 30 segundos, descanse o mesmo tempo e repita quatro vezes.', en: 'Play for 20 to 30 seconds, rest for as long, and repeat four times.' },
      { pt: 'O galope é uma nota longa e duas curtas: diga “um, e-a”.', en: 'The gallop is one long note and two short ones: say “one, and-a”.' },
      { pt: 'Pulso solto, palheta firme sem apertar. Pare se arder ou doer.', en: 'Loose wrist, steady grip without squeezing. Stop if it burns or hurts.' },
    ],
    parts: [
      {
        id: 'down', name: { pt: 'Só para baixo', en: 'Downstrokes only' }, tempo: { start: 80, goal: 120 }, notes: 'A',
        note: { pt: 'Um compasso tocando, um descansando.', en: 'One measure playing, one resting.' },
        bars: [bar('8*8', '5/0_*8', { strokes: 'D' }), bar('wr', '')],
      },
      {
        id: 'gallop', name: { pt: 'Galope', en: 'Gallop' }, tempo: { start: 60, goal: 100 }, notes: 'A',
        bars: [bar('8 16 16 8 16 16 8 16 16 8 16 16', '5/0_*12', { strokes: 'D D U' })],
      },
      {
        id: 'reverse', name: { pt: 'Galope invertido', en: 'Reverse gallop' }, tempo: { start: 60, goal: 100 }, notes: 'A',
        bars: [bar('16 16 8 16 16 8 16 16 8 16 16 8', '5/0_*12', { strokes: 'D U D' })],
      },
      {
        id: 'riff', name: { pt: 'Na música', en: 'In music' }, tempo: { start: 60, goal: 100 }, notes: 'A C D E G',
        bars: [
          bar('8 16 16 8 16 16 8 16 16 q', '5/0_*9 [x022xx]', { strokes: 'D D U D D U D D U D', chords: '-*9 A5' }),
          bar('8 16 16 8 16 16 q q', '5/0_*6 [x355xx] [x577xx]', { strokes: 'D D U D D U D D', chords: '-*6 C5 D5' }),
        ],
        grips: [
          { name: 'A5', chart: 'x022xx', fingers: 'x-11xx' }, { name: 'C5', chart: 'x355xx', fingers: 'x134xx' }, { name: 'D5', chart: 'x577xx', fingers: 'x134xx' },
        ],
      },
    ],
    done: {
      pt: 'O último compasso soa como o primeiro e o antebraço continua solto.',
      en: 'The last measure sounds like the first, and the forearm is still loose.',
    },
    faults: [
      { fault: { pt: 'O galope vira tercina.', en: 'The gallop turns into a triplet.' }, fix: { pt: 'As duas notas curtas cabem na segunda metade do clique. Conte alto, devagar.', en: 'The two short notes fit in the second half of the click. Count aloud, slowly.' } },
      { fault: { pt: 'O braço inteiro trabalha.', en: 'The whole arm is working.' }, fix: { pt: 'Baixe o andamento e mova só o pulso, com palhetadas menores.', en: 'Lower the tempo and move only the wrist, with smaller strokes.' } },
    ],
    music: { pt: 'É a base de muitos riffs de metal. Misture os dois galopes num riff seu.', en: 'Many metal riffs are built on it. Mix both gallops in a riff of your own.' },
  },
  {
    id: 'hybrid', technique: 'hybrid', level: 'medium', styles: ['country', 'rock', 'blues'], minutes: 4, hands: 'hybrid',
    title: { pt: 'Palheta e dedos', en: 'Hybrid picking' },
    purpose: {
      pt: 'Tocar cordas separadas sem precisar cruzar com a palheta.',
      en: 'Play separate strings without having to cross over with the pick.',
    },
    how: [
      { pt: 'A palheta toca a corda mais grossa; o dedo médio (m) e o anelar (a) puxam as agudas.', en: 'The pick plays the lower string; the middle (m) and ring (a) fingers pluck the higher ones.' },
      { pt: 'Segure o acorde inteiro e deixe tudo soar.', en: 'Hold the whole chord and let everything ring.' },
      { pt: 'Puxe com a polpa do dedo, sem estalar a corda.', en: 'Pluck with the pad of the finger, without snapping the string.' },
    ],
    parts: [
      {
        id: 'one-chord', name: { pt: 'Um acorde', en: 'One chord' }, tempo: { start: 60, goal: 90 }, notes: 'A C E', ring: true,
        bars: [bar('8*8', '4/7 3/5 2/5 3/5 4/7 3/5 2/5 3/5', { fingers: '3 1 1 1', strokes: 'D m a m', chords: 'Am -*7' })],
        grips: [{ name: 'Am', chart: 'xx755x', fingers: 'xx311x' }],
      },
      {
        id: 'three-chords', name: { pt: 'Três acordes', en: 'Three chords' }, tempo: { start: 60, goal: 84 }, notes: 'A B C D E F G', ring: true,
        bars: [
          bar('8*8', '4/7 3/5 2/5 3/5 4/7 3/5 2/5 3/5', { fingers: '3 1 1 1', strokes: 'D m a m', chords: 'Am -*7' }),
          bar('8*8', '4/5 3/4 2/3 3/4 4/5 3/4 2/3 3/4', { fingers: '3 2 1 2', strokes: 'D m a m', chords: 'G -*7' }),
          bar('8*8', '4/3 3/2 2/1 3/2 4/3 3/2 2/1 3/2', { fingers: '3 2 1 2', strokes: 'D m a m', chords: 'F -*7' }),
          bar('8*8', '4/5 3/4 2/3 3/4 4/5 3/4 2/3 3/4', { fingers: '3 2 1 2', strokes: 'D m a m', chords: 'G -*7' }),
        ],
        grips: [
          { name: 'Am', chart: 'xx755x', fingers: 'xx311x' }, { name: 'G', chart: 'xx543x', fingers: 'xx321x' }, { name: 'F', chart: 'xx321x', fingers: 'xx321x' },
        ],
      },
    ],
    done: {
      pt: 'As três cordas soam com o mesmo volume a 90.',
      en: 'All three strings are equally loud at 90.',
    },
    faults: [
      { fault: { pt: 'A palheta soa mais forte que os dedos.', en: 'The pick is louder than the fingers.' }, fix: { pt: 'Palhete mais leve: os dedos definem o volume.', en: 'Pick lighter: the fingers set the volume.' } },
      { fault: { pt: 'A palheta gira na mão.', en: 'The pick turns in your hand.' }, fix: { pt: 'Faça movimentos menores com os dedos e a mão parada.', en: 'Make smaller finger movements, with the hand still.' } },
    ],
    music: { pt: 'Toque uma frase só com a palheta e depois com palheta e dedos, e fique com a que soar melhor.', en: 'Play a phrase with the pick alone, then with pick and fingers, and keep the one that sounds better.' },
  },
  {
    id: 'thumb-and-fingers', technique: 'fingerstyle', level: 'easy', styles: ['folk', 'country', 'blues', 'classical'], minutes: 5, hands: 'fingers', warmup: true,
    title: { pt: 'Polegar e dedos', en: 'Thumb and fingers' },
    purpose: {
      pt: 'Um polegar que marca o tempo enquanto os outros dedos fazem outra coisa.',
      en: 'A thumb that keeps the beat while the other fingers do something else.',
    },
    how: [
      { pt: 'Sem palheta: polegar (t), indicador (i), médio (m) e anelar (a).', en: 'No pick: thumb (t), index (i), middle (m) and ring (a).' },
      { pt: 'Comece só com o polegar, até ele andar sozinho.', en: 'Start with the thumb alone, until it runs by itself.' },
      { pt: 'Monte o acorde inteiro antes de começar e deixe soar.', en: 'Place the whole chord before you start, and let it ring.' },
    ],
    parts: [
      {
        id: 'thumb', name: { pt: 'Só o polegar', en: 'Thumb alone' }, tempo: { start: 60, goal: 100 }, notes: 'A E', ring: true,
        bars: [bar('q*4', '5/0 4/2 6/0 4/2', { fingers: '- 1', strokes: 't', chords: 'A -*3' })],
        grips: [{ name: 'A', chart: '002220', fingers: '--123-' }],
      },
      {
        id: 'between', name: { pt: 'Um dedo entre os tempos', en: 'A finger between the beats' }, tempo: { start: 60, goal: 90 }, notes: 'A C# D E F#', ring: true,
        bars: [
          bar('q 8 8 q 8 8', '5/0 4/2 2/2 6/0 4/2 2/2', { fingers: '- 1 3', strokes: 't t i', chords: 'A -*5' }),
          bar('q 8 8 q 8 8', '4/0 3/2 2/3 5/0 3/2 1/2', { fingers: '- 1 3 - 1 2', strokes: 't t i t t m', chords: 'D -*5' }),
        ],
        grips: [{ name: 'A', chart: '002220', fingers: '--123-' }, { name: 'D', chart: 'x00232', fingers: 'x--132' }],
      },
      {
        id: 'rolling', name: { pt: 'Acordes dedilhados', en: 'Rolling chords' }, tempo: { start: 50, goal: 80 }, notes: 'A C E G', ring: true,
        note: { pt: 'Só um dedo muda de um acorde para o outro: o 3.', en: 'Only one finger moves from one chord to the next: finger 3.' },
        bars: [
          bar('8*8', '5/3 4/2 3/0 2/1 1/0 2/1 3/0 4/2', { fingers: '3 2 - 1 - 1 - 2', strokes: 't t i m a m i t', chords: 'C -*7' }),
          bar('8*8', '5/0 4/2 3/2 2/1 1/0 2/1 3/2 4/2', { fingers: '- 2 3 1 - 1 3 2', strokes: 't t i m a m i t', chords: 'Am -*7' }),
        ],
        grips: [{ name: 'C', chart: 'x32010', fingers: 'x32-1-' }, { name: 'Am', chart: 'x02210', fingers: 'x-231-' }],
      },
    ],
    done: {
      pt: 'Um minuto a 90 contando alto, sem o polegar esperar pelos outros dedos.',
      en: 'One minute at 90 while counting aloud, without the thumb waiting for the other fingers.',
    },
    faults: [
      { fault: { pt: 'O polegar para quando o dedo entra.', en: 'The thumb stops when the finger comes in.' }, fix: { pt: 'Volte ao polegar sozinho e acrescente uma só nota por compasso.', en: 'Go back to the thumb alone, and add just one note per measure.' } },
      { fault: { pt: 'O baixo cobre a melodia.', en: 'The bass covers the melody.' }, fix: { pt: 'Encoste a palma de leve nas cordas graves, junto à ponte.', en: 'Rest the palm lightly on the low strings, by the bridge.' } },
    ],
    music: { pt: 'Escolha uma música de dois ou três acordes, mantenha o polegar e cante por cima.', en: 'Take a song with two or three chords, keep the thumb going and sing over it.' },
  },
  {
    id: 'tapping', technique: 'tapping', level: 'medium', styles: ['rock', 'metal'], minutes: 4, hands: 'any',
    title: { pt: 'Tapping com um acorde', en: 'Tapping a chord' },
    purpose: {
      pt: 'Notas iguais com as duas mãos no braço e as outras cordas em silêncio.',
      en: 'Even notes with both hands on the neck, and the other strings silent.',
    },
    before: ['finger-pairs'],
    how: [
      { pt: 'Bata na casa marcada com T usando o dedo médio, para não largar a palheta.', en: 'Tap the fret marked T with your middle finger, so you can keep hold of the pick.' },
      { pt: 'Enquanto a nota batida soa, levante o dedo 4. Depois tire o dedo que bateu, puxando a corda de leve para o lado: a casa 5, já apertada, soa. Por fim, martele a 8.', en: 'While the tapped note sounds, lift finger 4. Then take the tapping finger off, pulling the string slightly sideways: fret 5, already held, sounds. Last, hammer fret 8.' },
      { pt: 'Encoste a palma nas cordas 6 a 3 e deixe a ponta do dedo 1 tocar de leve na corda 2.', en: 'Rest the palm on strings 6 to 3, and let the tip of finger 1 lightly touch string 2.' },
    ],
    parts: [
      {
        id: 'one-chord', name: { pt: 'Um acorde', en: 'One chord' }, tempo: { start: 60, goal: 100 }, notes: 'A C E',
        bars: [bar('8t*12', '1/12 p1/5 h1/8 1/12 p1/5 h1/8 1/12 p1/5 h1/8 1/12 p1/5 h1/8', { fingers: '- 1 4', strokes: 'T - -', chords: 'Am -*11', root: 'A' })],
      },
      {
        id: 'two-chords', name: { pt: 'Dois acordes', en: 'Two chords' }, tempo: { start: 60, goal: 90 }, notes: 'A C E F',
        note: { pt: 'Só a nota batida muda: da casa 12 para a 13.', en: 'Only the tapped note changes: from fret 12 to 13.' },
        bars: [
          bar('8t*12', '1/12 p1/5 h1/8 1/12 p1/5 h1/8 1/12 p1/5 h1/8 1/12 p1/5 h1/8', { fingers: '- 1 4', strokes: 'T - -', chords: 'Am -*11', root: 'A' }),
          bar('8t*12', '1/13 p1/5 h1/8 1/13 p1/5 h1/8 1/13 p1/5 h1/8 1/13 p1/5 h1/8', { fingers: '- 1 4', strokes: 'T - -', chords: 'F -*11', root: 'F' }),
        ],
      },
    ],
    done: {
      pt: 'As três notas têm o mesmo volume e nenhuma outra corda soa.',
      en: 'All three notes are equally loud, and no other string sounds.',
    },
    faults: [
      { fault: { pt: 'A nota da casa 5 sai fraca.', en: 'The note at fret 5 is weak.' }, fix: { pt: 'Puxe a corda ao sair, em vez de só levantar o dedo.', en: 'Pull the string as you leave, instead of just lifting the finger.' } },
      { fault: { pt: 'As tercinas saem desiguais.', en: 'The triplets are uneven.' }, fix: { pt: 'Acentue a nota batida: ela cai sempre no clique.', en: 'Accent the tapped note: it always falls on the click.' } },
    ],
    music: { pt: 'Troque a nota batida para acompanhar a harmonia: cada casa dá outro acorde.', en: 'Change the tapped note to follow the harmony: each fret makes another chord.' },
  },
];
