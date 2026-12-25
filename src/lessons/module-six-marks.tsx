import type { ReactNode } from 'react';
import { LessonShell, type LessonStep } from '../components/LessonShell';
import { useI18n } from '../hooks/useI18n';
import { MARKED_TEMPO } from '../games/module-six/marked';
import { HearPattern } from '../practice/HearPattern';
import { bar, type Bar } from '../practice/pattern';
import { PatternView, type ChartOptions } from '../practice/PatternView';
import type { LessonProps } from './index';

export type MarkLessonId = 'articulacoes' | 'ligados-bends';

// The lines of the lessons, for the drawings and for Listen. Every one can be
// played as it is written: one finger a fret, a slur on one string.
const ACCENTS = [bar('8*8', '4/7> 4/7 4/7 3/5> 3/5 3/5 3/7> 3/7')];
const STACCATO = [bar('q*4', '4/7. 3/5. 3/7. 3/5.')];
const WITH_RESTS = [bar('8 8r 8 8r 8 8r 8 8r', '4/7 3/5 3/7 3/5')];
const PALM = [bar('8*8', '5/0_*3 4/2 5/0_*3 4/3')];
const DEAD = [bar('8*6 q', '3/7 3/x 3/x 3/7 3/x 3/x 3/7')];
const TENUTO = [bar('8*6 q', '5/3- 4/2- 3/0- 2/1- 3/0- 4/2- 5/3-')];
const LET_RING = [bar('8*6 q', '5/3 4/2 3/0 2/1 3/0 4/2 5/3')];
export const MARKS_RIFF = [bar('8*6 q', '5/0_ 5/0_ 4/2> 5/0_ 5/0_ 4/2> 5/x'), bar('8*4 q q', '5/3& 4/2& 3/0& 2/1& 4/2. 4/2-')];

const SLUR = [bar('h h', '3/5 h3/7')];
const TIE = [bar('h h', '3/5 =3/5')];
const HAMMER_PULL = [bar('8 8 q 8 8 q', '3/5 h3/7 2/5 2/8 p2/5 3/7')];
const SLID = [bar('q q h', '3/5 s3/7 2/5')];
const SLID_PICKED = [bar('q q h', '3/5 S3/7 2/5')];
const HALF_BEND = [bar('h h', '3/8 3/7b8')];
const WHOLE_BEND = [bar('h h', '3/9 3/7b9')];
const RELEASE = [bar('q h q', '2/5 3/7b9 r3/7'), bar('q h.', '3/5 4/7~')];
export const SLURS_LICK = [bar('8 8 q q q', '3/5 h3/7 2/5 3/7b9 r3/7'), bar('8 8 h qr', '3/7 p3/5 4/7~')];

/**
 * Lessons for Module 6's two topics about how a note is played
 * (docs/ROADMAP.md, topics 3 and 6). Every step joins a sign, what the hands
 * do and what is heard; the lines are drawn as a printed chart, staff over
 * tab, and Listen plays them with their marks.
 */
export function MarkLesson({ id, onExit, onPractice }: LessonProps & { id: MarkLessonId }) {
  const { t, lang } = useI18n();
  const text = <T,>(pt: T, en: T): T => (lang === 'pt' ? pt : en);
  const step = (ptTitle: string, enTitle: string, pt: ReactNode, en: ReactNode, visual: ReactNode): LessonStep => ({
    title: text(ptTitle, enTitle),
    body: <p className="lesson-copy">{text(pt, en)}</p>,
    visual,
  });
  const drawing = (bars: Bar[], { ring, ...options }: ChartOptions & { ring?: boolean } = {}) => (
    <PatternView bars={bars} label={t('practice.look.chart')} staff chart ring={ring} {...options} />
  );
  const alone = (bars: Bar[], options?: ChartOptions) => (
    <>
      <div className="lesson-pattern">{drawing(bars, options)}</div>
      <div className="lesson-listen"><HearPattern sound={{ bars, tempo: MARKED_TEMPO }} /></div>
    </>
  );
  /** Lines to compare, each named underneath beside a Listen of its own. */
  const compare = (items: { caption: string; listen: string; bars: Bar[]; ring?: boolean; letters?: boolean }[]) => (
    <div className="lesson-pattern pattern-compare">
      {items.map(({ caption, listen, bars, ring, letters }) => (
        <figure key={caption}>
          {drawing(bars, { ring, letters })}
          <figcaption><span>{caption}</span><HearPattern sound={{ bars, tempo: MARKED_TEMPO, ring }} label={listen} /></figcaption>
        </figure>
      ))}
    </div>
  );

  const lessons: Record<MarkLessonId, LessonStep[]> = {
    articulacoes: [
      step('Acento: a nota que salta', 'The accent: a note that jumps out',
        <>
          O sinal &gt; em cima ou embaixo de uma nota é um acento: ela soa mais forte que as outras. Quem faz isso é a mão da
          palheta, com um golpe mais decidido; a mão do braço aperta como sempre, porque apertar mais só desafina. Aqui as
          oito colcheias são iguais, mas os acentos no 1, no “e” do 2 e no 4 fazem você ouvir grupos de três, três e dois.
          Um sinal parecido, bem mais comprido e embaixo de várias notas, é outra coisa: pede para ir tocando mais fraco.
        </>,
        <>
          The &gt; sign above or below a note is an accent: that note sounds louder than the others. The picking hand does
          it, with a firmer stroke; the fretting hand presses as usual, since squeezing only pulls the note out of tune. Here
          the eight eighth notes are alike, but the accents on 1, on the “&amp;” of 2 and on 4 make you hear groups of three,
          three and two. A similar sign, much longer and under several notes, is something else: it asks you to get gradually
          softer.
        </>,
        alone(ACCENTS)),
      step('Staccato: curta, mas no lugar', 'Staccato: short, but in its place',
        <>
          Um ponto em cima ou embaixo da cabeça da nota é o staccato: o som dura mais ou menos metade do valor. A
          semínima com ponto soa como uma colcheia seguida de pausa, e as duas linhas aqui soam iguais. A contagem não muda:
          a nota seguinte continua entrando no seu tempo. Para cortar, alivie o dedo sem tirá-lo da corda; numa corda solta,
          encoste nela. Não confunda com o ponto à direita da cabeça, que aumenta a nota em metade.
        </>,
        <>
          A dot above or below the notehead is a staccato: the sound stops at about half the note’s value. A quarter note
          with a dot sounds like an eighth note followed by a rest, and the two lines here sound the same. The count does not
          change: the next note still comes in on its own beat. To cut a note, ease the finger without taking it off the
          string; on an open string, touch it. Do not mix it up with the dot to the right of the head, which makes a note
          longer by half its value.
        </>,
        compare([
          { caption: text('Com o ponto', 'With the dot'), listen: text('Ouvir o staccato', 'Listen to the staccato'), bars: STACCATO },
          { caption: text('Como soa, escrito com pausas', 'What it sounds like, written with rests'), listen: text('Ouvir com pausas', 'Listen with rests'), bars: WITH_RESTS },
        ])),
      step('P.M.: a palma na ponte', 'P.M.: the palm by the bridge',
        <>
          “P.M.” é palm mute, ou abafar com a palma. Encoste o lado da mão da palheta nas cordas, bem junto da ponte, e
          palhete normalmente: a nota sai curta e encorpada, mas dá para ouvir qual é. Se ela some, a mão está longe demais da
          ponte. A linha tracejada mostra até onde vale: aqui, três notas abafadas, uma aberta, com a palma levantada, e de
          novo. Sem linha, “P.M.” vale só para uma nota. Conforme a editora, ele vem acima ou abaixo da tablatura.
        </>,
        <>
          “P.M.” is palm mute. Rest the side of the picking hand on the strings, right by the bridge, and pick as usual: the
          note comes out short and thick, but you can hear which one it is. If it disappears, the hand is too far from the
          bridge. The dashed line shows how far it holds: here, three muted notes, one open, with the palm lifted, and again.
          With no line, “P.M.” is for a single note. Depending on the publisher, it is written above or below the tab.
        </>,
        alone(PALM)),
      step('O x: um toque sem nota', 'The x: a stroke with no note',
        <>
          Um x no lugar do número é uma nota morta, também chamada de nota abafada. Aqui quem abafa é a mão do braço: os
          dedos encostam na corda, sem apertar a casa, e a palheta toca; use dois ou três, porque um só pode soltar um
          harmônico. Sai um estalo sem altura, como uma caixa de bateria.
          Ele ocupa o seu tempo na contagem como qualquer nota, então a mão da palheta não para. É o contrário do x no
          diagrama de um acorde, que pede para não tocar aquela corda.
        </>,
        <>
          An x in place of the number is a dead note, also called a muted note. Here it is the fretting hand that mutes: the
          fingers touch the string without pressing a fret, and the pick strikes it; use two or three, since a single one may
          ring a harmonic. Out comes a click with no pitch, like a snare drum. It takes its time in the count like any other note, so the picking hand does not stop. It is the
          opposite of the x in a chord diagram, which asks you not to play that string.
        </>,
        alone(DEAD)),
      step('Até onde o som vai', 'How long the sound goes on',
        <>
          Um traço curto junto da cabeça é o tenuto: segure a nota até o fim do seu valor, sem silêncio antes da próxima, e
          solte ao trocar. É o contrário do staccato, e por isso costuma aparecer perto dele; algumas partituras pedem também
          um leve apoio. Já “let ring” (deixe soar) vai além do valor: cada nota continua por cima das seguintes. Para isso,
          arme o acorde inteiro antes de começar, deixe os dedos no lugar e não esbarre nas cordas que já estão soando.
        </>,
        <>
          A short dash by the head is the tenuto: hold the note to the end of its value, with no silence before the next one,
          and let go as you change. It is the opposite of the staccato, so the two often appear near each other; some charts
          also want a slight stress. “let ring” goes further than the value: each note sounds on over the ones after it. For
          that, hold the whole chord shape before you start, leave the fingers in place and stay clear of the strings already
          sounding.
        </>,
        compare([
          { caption: text('Tenuto: cada nota até a próxima', 'Tenuto: each note up to the next'), listen: text('Ouvir o tenuto', 'Listen to the tenuto'), bars: TENUTO },
          { caption: text('let ring: uma por cima da outra', 'let ring: one over the other'), listen: text('Ouvir com let ring', 'Listen with let ring'), bars: LET_RING, ring: true },
        ])),
      step('No seu instrumento', 'On your guitar',
        <>
          Dois compassos com tudo junto, devagar. No primeiro, a palma fica na ponte nas notas de “P.M.” e levanta nas
          acentuadas, que saem fortes e abertas; no 4, deite os dedos sobre a corda 5 para o x. No segundo, arme o acorde de C
          (corda 5 casa 3, corda 4 casa 2, corda 2 casa 1), deixe as quatro notas soando, corte a do 3 no meio e segure a do 4
          até o fim. Primeiro só conte e toque os lugares certos; depois ponha as marcas, uma de cada vez, e confira com Ouvir.
        </>,
        <>
          Two measures with everything in them, slowly. In the first, the palm rests by the bridge for the “P.M.” notes and
          lifts for the accented ones, which come out loud and open; on 4, lay your fingers across string 5 for the x. In the
          second, hold a C chord (string 5 fret 3, string 4 fret 2, string 2 fret 1), let the four notes ring, cut the one on 3
          halfway and hold the one on 4 to the end. First just count and play the right places; then add the marks, one kind at
          a time, and check with Listen.
        </>,
        alone(MARKS_RIFF)),
    ],
    'ligados-bends': [
      step('Uma curva, uma palhetada', 'One curve, one stroke',
        <>
          Você já conhece a ligadura de valor: uma curva entre duas notas iguais, que viram um som só. Entre notas
          diferentes, a mesma curva é um ligado: as duas soam, mas a palheta toca só a primeira, e a segunda sai da mão do
          braço. Então olhe os números: iguais, segure; diferentes, ligue. Nos dois casos a palheta toca uma vez. Uma curva
          pode cobrir três notas ou mais, e continua sendo uma palhetada só, na primeira. Na tablatura, o número entre
          parênteses é a nota que só continua soando.
        </>,
        <>
          You already know the tie: a curve between two notes that are the same, which become one sound. Between different
          notes the same curve is a slur: both sound, but the pick plays only the first, and the second comes from the
          fretting hand. So look at the numbers: the same, hold; different, slur. In both cases the pick plays once. A curve
          can cover three notes or more, and it is still a single stroke, on the first. In the tab, a number in parentheses is
          a note that just goes on sounding.
        </>,
        compare([
          { caption: text('Ligado: duas notas', 'Slur: two notes'), listen: text('Ouvir o ligado', 'Listen to the slur'), bars: SLUR, letters: false },
          { caption: text('Ligadura de valor: uma nota só', 'Tie: a single note'), listen: text('Ouvir a ligadura', 'Listen to the tie'), bars: TIE, letters: false },
        ])),
      step('Subindo, bata; descendo, puxe', 'Going up, hammer; going down, pull',
        <>
          Quando o número sobe, a segunda nota é um hammer-on (ligado ascendente): com a primeira casa apertada, bata outro
          dedo na casa mais alta, perto do traste, como um martelinho. Quando desce, é um pull-off (ligado descendente): os
          dois dedos já estão na corda, e o de cima sai puxando-a um pouco para baixo. A nota ligada soa mais macia, sem o
          ataque da palheta. Muitas tablaturas põem um h ou um p sobre a curva, como aqui; outras, só a curva, e aí é a
          direção dos números que conta. Nas tablaturas em texto você vai ver 5h7 e 8p5.
        </>,
        <>
          When the number goes up, the second note is a hammer-on: with the first fret pressed, bring another finger down on
          the higher one, close to the fret wire, like a little hammer. When it goes down, it is a pull-off: both fingers are
          already on the string, and the higher one leaves with a slight downward pull. The slurred note sounds softer,
          without the attack of the pick. Many tabs put an h or a p over the curve, as here; others print the curve alone, and
          then the direction of the numbers tells you. In text tabs you will see 5h7 and 8p5.
        </>,
        alone(HAMMER_PULL)),
      step('Slide: com curva ou sem', 'Slides: with a curve or without',
        <>
          Uma linha inclinada entre dois números é um slide: o dedo vai de uma casa à outra sem sair da corda, e você ouve o
          caminho. Aperte o suficiente para o som não morrer e chegue junto com a contagem. Com uma curva por cima, a segunda
          nota não é palhetada. Sem a curva, palhete de novo na chegada. Essa é a convenção de muitas edições impressas, mas
          não de todas: nas tablaturas em texto, 5/7 e 7\5 não dizem se há outra palhetada, e quem decide é a gravação.
        </>,
        <>
          A slanted line between two numbers is a slide: the finger goes from one fret to the other without leaving the
          string, and you hear the way there. Press enough to keep the sound alive, and arrive with the count. With a curve
          over it, the second note is not picked. Without the curve, pick again on arrival. That is the convention of many
          printed editions, but not of all: in text tabs, 5/7 and 7\5 do not say whether there is another stroke, and the
          recording decides.
        </>,
        compare([
          { caption: text('Com curva: uma palhetada', 'With a curve: one stroke'), listen: text('Ouvir com curva', 'Listen with the curve'), bars: SLID },
          { caption: text('Sem curva: duas palhetadas', 'No curve: two strokes'), listen: text('Ouvir sem curva', 'Listen without the curve'), bars: SLID_PICKED },
        ])),
      step('Bend: até soar como outra casa', 'Bends: until it sounds like another fret',
        <>
          A seta que sobe é um bend: palhete e empurre a corda pelo braço até o som subir o que está escrito na ponta. “½” é
          meio tom, o som de uma casa acima; “full” é um tom, o de duas casas acima. Algumas edições escrevem “1” no lugar de
          “full”: é um tom, não uma casa. Empurre com o dedo 3, com o 1 e o 2 ajudando atrás, para cima nas cordas 1 a 3.
          Aqui, toque primeiro a nota de chegada e depois chegue nela pelo bend: as duas têm de soar iguais, e por isso a
          pauta escreve a mesma nota. Muitas partituras mostram também a nota de partida, menor. Na seção Exercícios, o mesmo
          bend aparece como 7b9: casa 7, com o som da 9.
        </>,
        <>
          An arrow going up is a bend: pick, then push the string across the neck until the pitch has gone up by what is
          written at the tip. “½” is a half step, the sound of one fret higher; “full” is a whole step, that of two frets
          higher. Some editions write “1” instead of “full”: it means one whole step, not one fret. Push with finger 3, with 1
          and 2 helping behind it, upward on strings 1 to 3. Here, play the target note first, then reach it with the bend:
          the two must sound the same, which is why the staff writes the same note. Many charts also show the starting note,
          smaller. In the Exercises section the same bend is written 7b9: fret 7, sounding like 9.
        </>,
        compare([
          { caption: text('½: a casa 7 soa como a 8', '½: fret 7 sounds like 8'), listen: text('Ouvir meio tom', 'Listen to a half step'), bars: HALF_BEND },
          { caption: text('full: a casa 7 soa como a 9', 'full: fret 7 sounds like 9'), listen: text('Ouvir um tom', 'Listen to a whole step'), bars: WHOLE_BEND },
        ])),
      step('Soltar o bend e vibrar', 'Letting a bend down, and vibrato',
        <>
          Uma seta que desce até um número entre parênteses pede para soltar o bend: traga a corda de volta sem tirar o dedo
          e sem palhetar, até ouvir de novo a nota da casa. Subida e volta são uma palhetada só. A linha ondulada é o
          vibrato: deixe a nota firmar e balance a corda com o pulso, em bends bem pequenos que sempre voltam à nota. Aqui a
          linha vem depois do número; em muitas partituras ela corre por cima da pauta.
        </>,
        <>
          An arrow coming down to a number in parentheses asks you to release the bend: bring the string back without lifting
          the finger and without picking, until you hear the note of the fret again. Up and back are a single stroke. The wavy
          line is vibrato: let the note settle, then rock the string from the wrist, in very small bends that always come back
          to the note. Here the line comes after the number; in many charts it runs above the staff.
        </>,
        alone(RELEASE)),
      step('No seu instrumento', 'On your guitar',
        <>
          Uma frase na posição da casa 5: dedo 1 na casa 5, dedo 3 na 7. Antes de tocar, ache as palhetadas: são cinco, no 1,
          no 2 e no 3 do primeiro compasso, e no 1 e no 2 do segundo. O hammer-on, a volta do bend e o pull-off saem da mão do
          braço. No 3, confira aonde o bend chega: toque a casa 9 da corda 3, guarde o som e procure-o a partir da 7. Termine
          deixando a última nota parada por um instante e só então balance. Toque devagar três vezes e compare com Ouvir.
        </>,
        <>
          A phrase in the position of fret 5: finger 1 on fret 5, finger 3 on 7. Before you play, find the pick strokes: there
          are five, on 1, 2 and 3 of the first measure, and on 1 and 2 of the second. The hammer-on, the way back from the bend
          and the pull-off come from the fretting hand. On 3, check where the bend arrives: play fret 9 on string 3, keep its
          sound in mind and look for it from fret 7. At the end, hold the last note still for a moment and only then rock it.
          Play it slowly three times and compare with Listen.
        </>,
        alone(SLURS_LICK)),
    ],
  };

  return <LessonShell title={t(`games.${id}`)} steps={lessons[id]} onExit={onExit} onPractice={onPractice} />;
}
