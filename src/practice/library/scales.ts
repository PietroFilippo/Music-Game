import { OPEN_STRING_MIDI } from '../../music/guitar';
import { LETTERS, PITCH_CLASS } from '../../music/notes';
import { bar } from '../pattern';
import { namesIn, scaleIn, type ScaleShape } from '../shapes';
import type { Text } from '../text';
import type { Exercise, Part } from './types';

/** Where a natural note is on each string between frets 1 and 12, from the 6th string to the 1st. */
const everywhere = (pitch: number) => [6, 5, 4, 3, 2, 1].map(s => `${s}/${(pitch - OPEN_STRING_MIDI[s - 1] + 119) % 12 + 1}`);

/** A scale shape as a part that can be played in any key. */
const inAnyKey = (id: string, name: Text, start: number, goal: number, shape: ScaleShape): Part => {
  const inKey = (pitch: number) => scaleIn(shape, pitch);
  return { id, name, tempo: { start, goal }, inKey, keyNames: shape.mode, bars: inKey(9), notes: namesIn(inKey(9)) };
};

export const SCALES: Exercise[] = [
  {
    id: 'one-note-six-strings', technique: 'fretboard', level: 'easy', styles: [], minutes: 2, hands: 'any', warmup: true,
    title: { pt: 'Uma nota nas seis cordas', en: 'One note on six strings' },
    purpose: {
      pt: 'Achar qualquer nota no braço sem precisar de uma escala.',
      en: 'Find any note on the neck without needing a scale.',
    },
    how: [
      { pt: 'Escolha a nota do dia e toque-a uma vez em cada corda, da 6 à 1.', en: 'Choose the note of the day and play it once on each string, from 6 to 1.' },
      { pt: 'Diga o número da corda antes de tocar. Use qualquer dedo.', en: 'Say the string number before you play. Any finger will do.' },
      { pt: 'Quando souber de cor, comece pela corda 1 ou pule cordas.', en: 'Once you know it by heart, start from string 1, or skip strings.' },
    ],
    // C first, the note the course starts from.
    parts: LETTERS.map(letter => ({
      id: letter.toLowerCase(), name: { pt: `{${letter}}`, en: `{${letter}}` }, tempo: { start: 50, goal: 80 }, notes: letter,
      bars: [0, 2, 4].map(i => bar('h h', everywhere(PITCH_CLASS[letter]).slice(i, i + 2).join(' '))),
    })),
    done: {
      pt: 'A 80, sem errar, as sete notas naturais ao longo de uma semana.',
      en: 'All seven natural notes at 80 without a mistake, over a week.',
    },
    faults: [
      { fault: { pt: 'Você conta as casas uma a uma.', en: 'You count the frets one by one.' }, fix: { pt: 'Use pontos conhecidos: casas 5, 7 e 12.', en: 'Use the places you know: frets 5, 7 and 12.' } },
      { fault: { pt: 'Só funciona começando na corda 6.', en: 'It only works starting on string 6.' }, fix: { pt: 'Comece cada volta numa corda diferente.', en: 'Start each time around on a different string.' } },
    ],
    music: { pt: 'Toque a fundamental de cada acorde de uma música em dois lugares diferentes.', en: 'Play the root of each chord of a song in two different places.' },
  },
  {
    id: 'fifth-position', technique: 'positions', level: 'medium', styles: [], minutes: 5, hands: 'pick',
    title: { pt: 'Escala na quinta posição', en: 'The scale in fifth position' },
    purpose: {
      pt: 'Tocar a escala de {C} maior com a mão num lugar só, na mesma posição das lições de leitura.',
      en: 'Play the {C} major scale with the hand in one place, the same position as the reading lessons.',
    },
    before: ['one-finger-per-fret'],
    how: [
      { pt: 'Um dedo por casa, da 5 à 8. Para o {B}, o dedo 4 estica até a casa 9 da corda 4 e volta.', en: 'One finger per fret, from 5 to 8. For {B}, finger 4 stretches to fret 9 on string 4, then returns.' },
      { pt: 'Diga o nome das notas enquanto toca.', en: 'Name the notes as you play.' },
      { pt: 'Quando a escala ficar fácil, passe para as terças e os grupos de quatro: é aí que ela começa a soar como música.', en: 'When the scale gets easy, move on to thirds and groups of four: that is where it starts to sound like music.' },
    ],
    parts: [
      {
        id: 'scale', name: { pt: 'Subir e descer', en: 'Up and down' }, tempo: { start: 60, goal: 92 }, notes: 'C D E F G A B',
        bars: [
          bar('8*8', '6/8 5/5 5/7 5/8 4/5 4/7 4/9 3/5', { fingers: '4 1 3 4 1 3 4 1', strokes: 'D U' }),
          bar('8*5 8 q', '3/7 2/5 2/6 2/8 1/5 1/7 1/8', { fingers: '3 1 2 4 1 3 4', strokes: 'D U' }),
          bar('8*8', '1/7 1/5 2/8 2/6 2/5 3/7 3/5 4/9', { fingers: '3 1 4 2 1 3 1 4', strokes: 'D U' }),
          bar('8*5 q.', '4/7 4/5 5/8 5/7 5/5 6/8', { fingers: '3 1 4 3 1 4', strokes: 'D U' }),
        ],
      },
      {
        id: 'thirds', name: { pt: 'Terças', en: 'Thirds' }, tempo: { start: 50, goal: 76 }, notes: 'C D E F G A B',
        note: { pt: 'Cada nota e, em seguida, a que está dois graus acima.', en: 'Each note, then the one a third above it.' },
        bars: [
          bar('8*8', '6/8 5/7 5/5 5/8 5/7 4/5 5/8 4/7', { fingers: '4 3 1 4 3 1 4 3', strokes: 'D U' }),
          bar('8*6 q', '4/5 4/9 4/7 3/5 4/9 3/7 3/5', { fingers: '1 4 3 1 4 3 1', strokes: 'D U' }),
        ],
      },
      {
        id: 'fours', name: { pt: 'Grupos de quatro', en: 'Groups of four' }, tempo: { start: 46, goal: 66 }, notes: 'C D E F G A B', groups: true,
        note: { pt: 'Quatro notas a partir de cada grau.', en: 'Four notes from each degree in turn.' },
        bars: [
          bar('16*16', '6/8 5/5 5/7 5/8 5/5 5/7 5/8 4/5 5/7 5/8 4/5 4/7 5/8 4/5 4/7 4/9', { fingers: '4 1 3 4 1 3 4 1 3 4 1 3 4 1 3 4', strokes: 'D U' }),
          bar('16*12 q', '4/5 4/7 4/9 3/5 4/7 4/9 3/5 3/7 4/9 3/5 3/7 2/5 3/5', { fingers: '1 3 4 1 3 4 1 3 4 1 3 1 1', strokes: 'D U' }),
        ],
      },
      {
        id: 'join', name: { pt: 'Da primeira à quinta', en: 'From first to fifth' }, tempo: { start: 56, goal: 80 }, notes: 'C D E F G A B',
        note: { pt: 'Saia da primeira posição com o dedo 1 indo até o {B}, na casa 4.', en: 'Leave first position with finger 1 moving up to {B}, at fret 4.' },
        bars: [
          bar('8*8', '5/3 4/0 4/2 4/3 3/0 3/2 3/4 3/5', { fingers: '3 - 2 3 - 2 1 2', strokes: 'D U' }),
          bar('8*6 q', '3/7 2/5 2/6 2/8 1/5 1/7 1/8', { fingers: '4 1 2 4 1 3 4', strokes: 'D U' }),
        ],
      },
    ],
    done: {
      pt: 'Sobe e desce a 92 em colcheias, dizendo as notas.',
      en: 'Up and down at 92 in eighths, naming the notes.',
    },
    faults: [
      { fault: { pt: 'O {B} chega atrasado.', en: 'The {B} comes late.' }, fix: { pt: 'Repita só {A}, {B} e {C} nas cordas 4 e 3.', en: 'Repeat only {A}, {B} and {C} on strings 4 and 3.' } },
      { fault: { pt: 'Os dedos tocam de memória, sem você saber as notas.', en: 'The fingers play from memory, without you knowing the notes.' }, fix: { pt: 'Pare em qualquer clique e diga a nota.', en: 'Stop on any click and name the note.' } },
    ],
    music: { pt: 'Toque uma melodia da lição “Quinta posição” e leia pela pauta, com a tablatura coberta.', en: 'Play a melody from the “Fifth Position” lesson, reading the staff with the tab covered.' },
  },
  {
    id: 'scale-any-key', technique: 'positions', level: 'medium', styles: [], minutes: 5, hands: 'pick',
    title: { pt: 'Escalas em qualquer tom', en: 'Scales in any key' },
    purpose: {
      pt: 'Levar o mesmo desenho de escala para qualquer tom, a partir da fundamental na corda 6 ou 5.',
      en: 'Take one scale shape to any key, from its root on string 6 or 5.',
    },
    before: ['fifth-position'],
    how: [
      { pt: 'Ache a fundamental do tom na corda que o nome da parte diz e ponha nela o dedo da tablatura.', en: 'Find the root of the key on the string the name of the part gives, and put the finger from the tab on it.' },
      { pt: 'Diga o nome das notas enquanto toca: o desenho é o mesmo, os nomes mudam.', en: 'Name the notes as you play: the shape is the same, the names change.' },
      { pt: 'Quando sair limpo, sorteie outro tom.', en: 'Once it is clean, draw another key.' },
    ],
    parts: [
      inAnyKey('major-6', { pt: 'Maior, corda 6', en: 'Major, string 6' }, 60, 92, {
        from: 7, mode: 'major', notes: '6/3 6/5 5/2 5/3 5/5 4/2 4/4 4/5 3/2 3/4 3/5 2/3 2/5 1/2 1/3', fingers: '2 4 1 2 4 1 3 4 1 3 4 2 4 1 2', twice: true,
      }),
      inAnyKey('major-5', { pt: 'Maior, corda 5', en: 'Major, string 5' }, 60, 92, {
        from: 2, mode: 'major', notes: '5/5 5/7 4/4 4/5 4/7 3/4 3/6 3/7', fingers: '2 4 1 2 4 1 3 4',
      }),
      inAnyKey('minor-6', { pt: 'Menor, corda 6', en: 'Minor, string 6' }, 60, 92, {
        from: 9, mode: 'minor', notes: '6/5 6/7 6/8 5/5 5/7 5/8 4/5 4/7 3/4 3/5 3/7 2/5 2/6 2/8 1/5', fingers: '1 3 4 1 3 4 1 3 1 2 4 1 2 4 1', twice: true,
      }),
      inAnyKey('minor-5', { pt: 'Menor, corda 5', en: 'Minor, string 5' }, 60, 92, {
        from: 2, mode: 'minor', notes: '5/5 5/7 5/8 4/5 4/7 4/8 3/5 3/7', fingers: '1 3 4 1 3 4 1 3',
      }),
      inAnyKey('pentatonic-6', { pt: 'Pentatônica menor, corda 6', en: 'Minor pentatonic, string 6' }, 60, 100, {
        from: 9, mode: 'minor', notes: '6/5 6/8 5/5 5/7 4/5 4/7 3/5 3/7 2/5 2/8 1/5 1/8', fingers: '1 4 1 3 1 3 1 3 1 4 1 4',
      }),
      inAnyKey('pentatonic-5', { pt: 'Pentatônica menor, corda 5', en: 'Minor pentatonic, string 5' }, 60, 100, {
        from: 2, mode: 'minor', notes: '5/5 5/8 4/5 4/7 3/5 3/7 2/6 2/8 1/5 1/8', fingers: '1 4 1 3 1 3 2 4 1 4',
      }),
    ],
    done: {
      pt: 'Três tons sorteados seguidos, limpos na meta, dizendo as notas.',
      en: 'Three keys drawn in a row, clean at the goal, naming the notes.',
    },
    faults: [
      { fault: { pt: 'A mão sabe o desenho, mas você não sabe as notas.', en: 'The hand knows the shape, but you do not know the notes.' }, fix: { pt: 'Toque devagar e pare em qualquer nota para dizer o nome dela.', en: 'Play slowly, and stop on any note to name it.' } },
      { fault: { pt: 'Perto da casa 1, os esticões cansam a mão.', en: 'Near fret 1, the stretches tire the hand.' }, fix: { pt: 'Comece num tom do meio do braço, onde as casas são menores.', en: 'Start in a key around the middle of the neck, where the frets are closer together.' } },
    ],
    music: { pt: 'Descubra o tom de uma música e improvise poucas notas com a escala dele.', en: 'Find the key of a song and improvise with a few notes of its scale.' },
  },
  {
    id: 'three-per-string', technique: 'three-per-string', level: 'medium', styles: ['rock', 'metal', 'jazz'], minutes: 5, hands: 'pick',
    title: { pt: 'Três notas por corda', en: 'Three notes per string' },
    purpose: {
      pt: 'Cobrir muitas notas com um desenho regular para as duas mãos.',
      en: 'Cover a wide range with one regular pattern for both hands.',
    },
    before: ['one-finger-per-fret', 'alternate-one-string', 'finger-pairs'],
    how: [
      { pt: 'Uma corda por clique: três notas em cada uma.', en: 'One string per click, with three notes on each.' },
      { pt: 'O dedo 1 pode soltar quando o 4 toca. Não é preciso segurar as três.', en: 'Finger 1 may let go when finger 4 plays. You don’t have to hold all three.' },
      { pt: 'Se a mão repuxar nas cordas graves, suba o desenho duas casas. Pare se doer.', en: 'If the low strings strain the hand, move the pattern up two frets. Stop if it hurts.' },
    ],
    parts: [
      {
        id: 'two-strings', name: { pt: 'Duas cordas', en: 'Two strings' }, tempo: { start: 50, goal: 76 }, notes: 'G A B C D E',
        bars: [bar('8t*12', '2/8 2/10 2/12 1/8 1/10 1/12 1/12 1/10 1/8 2/12 2/10 2/8', { fingers: '1 2 4 1 2 4 4 2 1 4 2 1', strokes: 'D U' })],
      },
      {
        id: 'legato', name: { pt: 'Uma palhetada por corda', en: 'One pick per string' }, tempo: { start: 50, goal: 80 }, notes: 'G A B C D E',
        note: { pt: 'Na descida, os dedos 1 e 2 já estão na corda antes de o 4 sair.', en: 'Coming down, fingers 1 and 2 are already on the string before 4 leaves.' },
        bars: [bar('8t*12', '2/8 h2/10 h2/12 1/8 h1/10 h1/12 1/12 p1/10 p1/8 2/12 p2/10 p2/8', { fingers: '1 2 4 1 2 4 4 2 1 4 2 1', strokes: 'D - -' })],
      },
      {
        id: 'six-strings', name: { pt: 'Seis cordas em {A} maior', en: 'Six strings in {A} major' }, tempo: { start: 50, goal: 76 }, notes: 'A B C# D E F# G#',
        bars: [
          bar('8t*12', '6/5 6/7 6/9 5/5 5/7 5/9 4/6 4/7 4/9 3/6 3/7 3/9', { fingers: '1 2 4', strokes: 'D U' }),
          bar('8t*12', '2/7 2/9 2/10 1/7 1/9 1/10 1/10 1/9 1/7 2/10 2/9 2/7', { fingers: '1 3 4 1 3 4 4 3 1 4 3 1', strokes: 'D U' }),
          bar('8t*12', '3/9 3/7 3/6 4/9 4/7 4/6 5/9 5/7 5/5 6/9 6/7 6/5', { fingers: '4 2 1', strokes: 'D U' }),
        ],
      },
    ],
    done: {
      pt: 'A 76, a troca de corda não se ouve.',
      en: 'At 76, you cannot hear the string changes.',
    },
    faults: [
      { fault: { pt: 'A primeira nota de cada corda atrasa.', en: 'The first note on each string is late.' }, fix: { pt: 'Repita só a última nota de uma corda e a primeira da seguinte.', en: 'Loop only the last note of one string and the first of the next.' } },
      { fault: { pt: 'O polegar passa por cima do braço.', en: 'The thumb hooks over the neck.' }, fix: { pt: 'Leve-o para trás do braço: a abertura aumenta na hora.', en: 'Bring it behind the neck: the reach grows at once.' } },
    ],
    music: { pt: 'Use só duas cordas do desenho e responda com uma nota longa.', en: 'Use just two strings of the pattern, and answer with one long note.' },
  },
  {
    id: 'box-to-box', technique: 'pentatonic', level: 'medium', styles: ['blues', 'rock', 'metal'], minutes: 4, hands: 'pick',
    title: { pt: 'Pentatônica: sair da caixa', en: 'Pentatonic: leave the box' },
    purpose: {
      pt: 'Ligar duas posições da pentatônica no meio de uma frase, sem parar.',
      en: 'Connect two pentatonic boxes in the middle of a line, without stopping.',
    },
    before: ['slides'],
    how: [
      { pt: 'Primeiro toque a caixa inteira, até não pensar mais nela.', en: 'First play the whole box until you no longer think about it.' },
      { pt: 'Depois suba e, na corda 3, deslize o dedo 3 da casa 7 para a 9: você já está na caixa seguinte.', en: 'Then go up and, on string 3, slide finger 3 from fret 7 to 9: you are now in the next box.' },
      { pt: 'Volte pelo mesmo slide.', en: 'Come back by the same slide.' },
    ],
    parts: [
      {
        id: 'box', name: { pt: 'A caixa 1', en: 'Box 1' }, tempo: { start: 60, goal: 100 }, notes: 'A C D E G',
        bars: [
          bar('8*8', '6/5 6/8 5/5 5/7 4/5 4/7 3/5 3/7', { fingers: '1 4 1 3 1 3 1 3', strokes: 'D U' }),
          bar('8*8', '2/5 2/8 1/5 1/8 1/5 2/8 2/5 3/7', { fingers: '1 4 1 4 1 4 1 3', strokes: 'D U' }),
          bar('8*6 q', '3/5 4/7 4/5 5/7 5/5 6/8 6/5', { fingers: '1 3 1 3 1 4 1', strokes: 'D U' }),
        ],
      },
      {
        id: 'slide', name: { pt: 'Da caixa 1 à 2', en: 'From box 1 to box 2' }, tempo: { start: 60, goal: 88 }, notes: 'A C D E G',
        bars: [
          bar('8*8', '6/5 6/8 5/5 5/7 4/5 4/7 3/5 3/7', { fingers: '1 4 1 3 1 3 1 3', strokes: 'D U' }),
          bar('8*4 h', 's3/9 2/8 2/10 1/8 1/10', { fingers: '3 2 4 2 4', strokes: '- U D U D' }),
          bar('8*8', '1/10 1/8 2/10 2/8 3/9 s3/7 3/5 4/7', { fingers: '4 2 4 2 3 3 1 3', strokes: 'D U D U D - D U' }),
          bar('8*4 h', '4/5 5/7 5/5 6/8 6/5', { fingers: '1 3 1 4 1', strokes: 'D U D U D' }),
        ],
      },
    ],
    done: {
      pt: 'A 88, ida e volta, sem um buraco no slide.',
      en: 'At 88, up and back, without a gap at the slide.',
    },
    faults: [
      { fault: { pt: 'O slide passa da casa 9.', en: 'The slide goes past fret 9.' }, fix: { pt: 'Mire no {E}, a quinta do tom, e olhe para a casa antes de sair.', en: 'Aim for {E}, the fifth of the key, and look at the fret before you leave.' } },
      { fault: { pt: 'Toda frase começa na nota mais grave.', en: 'Every line starts on the lowest note.' }, fix: { pt: 'Comece na corda 4 ou na 3.', en: 'Start on string 4 or 3.' } },
    ],
    music: { pt: 'Faça o slide, pare e segure a última nota por um compasso inteiro.', en: 'Play the slide, then stop and hold the last note for a whole measure.' },
  },
  {
    id: 'question-answer', technique: 'phrasing', level: 'easy', styles: ['blues', 'rock', 'jazz', 'country'], minutes: 5, hands: 'any',
    title: { pt: 'Pergunta e resposta', en: 'Question and answer' },
    purpose: {
      pt: 'Fazer música com poucas notas, usando ritmo e silêncio.',
      en: 'Make music with a few notes, using rhythm and silence.',
    },
    how: [
      { pt: 'Toque uma pergunta curta e deixe espaço. Ela termina no {D}, longe de casa.', en: 'Play a short question and leave room. It ends on {D}, away from home.' },
      { pt: 'A resposta começa igual e termina no {A}, a casa.', en: 'The answer begins the same way and ends on {A}, home.' },
      { pt: 'Depois invente a sua resposta nos compassos vazios, com as mesmas quatro notas.', en: 'Then make up your own answer in the empty measures, with the same four notes.' },
    ],
    parts: [
      {
        id: 'both', name: { pt: 'Pergunta e resposta', en: 'Question and answer' }, tempo: { start: 60, goal: 90 }, notes: 'A C D E',
        bars: [
          bar('8 8 q hr', '3/5 3/7 2/5', { fingers: '1 3 1', chords: 'Am' }),
          bar('8 q. hr', '3/5 3/7', { fingers: '1 3' }),
          bar('8 8 q hr', '3/5 3/7 2/5', { fingers: '1 3 1' }),
          bar('8 q. hr', '3/7 4/7~', { fingers: '3 3' }),
        ],
      },
      {
        id: 'yours', name: { pt: 'A sua resposta', en: 'Your answer' }, tempo: { start: 60, goal: 90 }, notes: 'C D E',
        note: { pt: 'Dois compassos escritos, dois seus. Cante a resposta antes de tocar.', en: 'Two written measures, two of your own. Sing the answer before you play it.' },
        bars: [
          bar('8 8 q hr', '3/5 3/7 2/5', { fingers: '1 3 1', chords: 'Am' }),
          bar('8 q. hr', '3/5 3/7', { fingers: '1 3' }),
          bar('wr', ''), bar('wr', ''),
        ],
      },
    ],
    done: {
      pt: 'Oito compassos gravados, com silêncio em cada um, que você consegue cantar de volta.',
      en: 'Eight recorded measures, with silence in each, that you can sing back.',
    },
    faults: [
      { fault: { pt: 'Não sobra silêncio.', en: 'There is no silence.' }, fix: { pt: 'Solte o ar em cada pausa e só volte a tocar depois.', en: 'Breathe out on every rest, and play again only after that.' } },
      { fault: { pt: 'Toda frase começa no tempo 1.', en: 'Every phrase starts on beat 1.' }, fix: { pt: 'Comece no “e” do 2.', en: 'Start on the “&” of 2.' } },
    ],
    music: { pt: 'No blues, a pergunta costuma vir duas vezes antes da resposta: diga, repita e responda.', en: 'In a blues the question often comes twice before the answer: say it, repeat it, answer it.' },
  },
];
