import type { ReactNode } from 'react';
import { ChartNotation } from '../components/ChartNotation';
import { Fretboard } from '../components/Fretboard';
import { LessonShell, type LessonStep } from '../components/LessonShell';
import { MeasureNotation } from '../components/MeasureNotation';
import { PlayableChart } from '../components/PlayableChart';
import { Said } from '../components/Said';
import { createCopy } from '../games/fretboard/model';
import { FIRST_POSITION, firstPositionOf, readingCopy } from '../games/module-five/common';
import { ROAD_CHARTS, ROAD_TEMPO } from '../games/module-six/repeats';
import { chordBoard, STRUM_TEMPO } from '../games/module-six/slashes';
import { WHOLE_CHARTS } from '../games/module-six/whole-chart';
import { useI18n } from '../hooks/useI18n';
import { measure as m, strums, type Chart, type ChartMeasure } from '../music/chart';
import { describeChart, type ChartDescription } from '../music/describe-chart';
import { describeKeyedLine } from '../music/staff-place';
import { countLine, proseCounts, spokenCounts, writtenKey, type NoteEvent, type RhythmLine } from '../music/timing';
import { Grips } from '../practice/Grips';
import type { Grip } from '../practice/library';
import { useSettings } from '../SettingsContext';
import type { LessonProps } from './index';

export type ChartLessonId = 'cifras-ritmo' | 'repeticoes' | 'partitura-inteira';

const chart = (...measures: ChartMeasure[]): Chart => ({ meter: '4/4', measures });
const same = 'slashes' as const;

// Topic 7: chord symbols and slashes.
const LASTS = chart(m('G'), m(''), m('C D'), m('G'));
const FREE = chart(m('Em'), m('C'), m('G'), m('D'));
const WRITTEN = chart(m('G', strums('q 8 8 q q')), m('C', strums('q 8 8~ 8 8 q')), m('D', strums('q qr h')), m('G', strums('hd q')));
const ARM = chart(m('G', strums('q 8 8 8r 8 8 8')), m('C', strums('q 8 8 8r 8 8 8')));
const BASS_WALK = chart(m('C'), m('G/B'), m('Am'), m('Am/G'), m('F'));
const SIGNS = chart(m('E5'), m('', 'same'), m('N.C.', { strums: [{ duration: 'w', rest: true }] }), m('A5 E5'));
const CHORD_EXERCISE = chart(
  m('G', strums('q 8 8 8r 8 8 8'), { start: true }), m('D/F#', strums('q 8 8 8r 8 8 8')), m('Em', strums('q 8 8 8r 8 8 8')), m('C D', strums('q 8 8 q q'), { end: 2 }), m('G', strums('w')));
const EXERCISE_GRIPS: Grip[] = [
  { name: 'G', chart: '320003', fingers: '21---3' }, { name: 'D/F#', chart: '200232', fingers: 'T--132' }, { name: 'Em', chart: '022000', fingers: '-12---' },
  { name: 'C', chart: 'x32010', fingers: 'x32-1-' }, { name: 'D', chart: 'xx0232', fingers: 'xx-132' },
];

// Topic 8: repeats and jumps, one sign at a time.
const REPEAT = chart(m('G'), m('Em', same, { start: true }), m('C', same, { end: 2 }), m('D'));
const ROAD_EXERCISE = chart(
  m('Am', same, { start: true }), m('F'), m('G', same, { ending: [1], end: 2 }), m('Am', same, { ending: [2], fine: true }), m('Dm'), m('E7', same, { jump: { to: 'start', until: 'fine' } }));

/** The lessons of Module 6's chart topics: chord symbols and slashes, repeats and jumps, and a whole chart (docs/ROADMAP.md, topics 7 to 9). */
export function ChartLesson({ id, onExit, onPractice }: LessonProps & { id: ChartLessonId }) {
  const { t, lang } = useI18n();
  const { settings } = useSettings();
  const text = <T,>(pt: T, en: T): T => (lang === 'pt' ? pt : en);
  const step = (ptTitle: string, enTitle: string, pt: ReactNode, en: ReactNode, visual: ReactNode): LessonStep => ({
    title: text(ptTitle, enTitle),
    body: <p className="lesson-copy">{text(pt, en)}</p>,
    visual,
  });
  const c = createCopy(lang, settings.notation);
  const r = readingCopy(c);
  const drawn = (data: Chart, marks: ChartDescription = {}) => <ChartNotation chart={data} label={describeChart(data, lang, marks)} ringed={marks.ringed} ringedSign={marks.ringedSign} marked={marks.marked} />;
  const heard = (data: Chart, tempo: number, { order = false, ...marks }: ChartDescription & { order?: boolean } = {}) => (
    <PlayableChart chart={data} label={describeChart(data, lang, marks)} ringed={marks.ringed} ringedSign={marks.ringedSign} marked={marks.marked} tempo={tempo} showOrder={order} />
  );
  const road = (data: Chart) => heard(data, ROAD_TEMPO, { order: true });

  // Topic 9 follows one chart from the first look to playing it.
  const walk = WHOLE_CHARTS.walk;
  const walkSlashes: Chart = { ...walk.chart, measures: walk.chart.measures.map(x => ({ ...x, content: same })) };
  const hard: RhythmLine = { meter: '4/4', key: 'G', measures: [(walk.chart.measures[1].content as { notes: NoteEvent[] }).notes, (walk.chart.measures[6].content as { notes: NoteEvent[] }).notes] };
  const saidCounts = <Said text={proseCounts(countLine(hard, lang), lang)} spoken={spokenCounts(hard, lang)} />;
  const walkKeys = [...new Set(walk.chart.measures.flatMap(({ content }) => (typeof content === 'object' && 'notes' in content ? content.notes : []))
    .flatMap(event => (event.rest ? [] : [writtenKey(event)])))];
  const walkNeck = (
    <Fretboard frets={5} stringLabels="name" showFretNumbers zone={FIRST_POSITION}
      markers={walkKeys.map(key => r.marker(firstPositionOf(key)[0], key, key.startsWith('f#') ? 'root' : 'accent'))} />
  );

  const lessons: Record<ChartLessonId, LessonStep[]> = {
    'cifras-ritmo': [
      step('A cifra vale até a próxima', 'A symbol lasts until the next one',
        <>
          Muitas partituras de guitarra não escrevem notas para quem acompanha: escrevem cifras em cima da pauta. A
          cifra entra no tempo que está embaixo dela e vale até aparecer outra, mesmo depois da barra de compasso. Aqui o
          G dura dois compassos, porque o segundo não tem cifra; no terceiro, o C ocupa os tempos 1 e 2 e o D, os tempos 3 e 4.
        </>,
        <>
          Many guitar charts write no notes for the person playing along: they write chord symbols above the staff. A
          symbol comes in on the beat under it and lasts until another one appears, over bar lines too. Here G lasts two
          measures, because the second has no symbol; in the third, C takes beats 1 and 2 and D takes beats 3 and 4.
        </>,
        heard(LASTS, STRUM_TEMPO)),
      step('Barras sem haste: o ritmo é seu', 'Slashes without stems: the rhythm is yours',
        <>
          As barras inclinadas na pauta contam os tempos: quatro barras, quatro tempos. Sem haste, elas só dizem “acompanhe
          com este acorde”. O ritmo fica por sua conta, no estilo da música. Para começar, bata uma vez por tempo, para baixo;
          quando os acordes trocarem sem esforço, junte uma batida para cima entre os tempos.
        </>,
        <>
          The slanted slashes on the staff count the beats: four slashes, four beats. Without stems they only say “play
          along on this chord”. The rhythm is up to you, in the style of the song. To begin with, strum once a beat, down;
          when the chords change without effort, add an upstrum between the beats.
        </>,
        heard(FREE, STRUM_TEMPO)),
      step('Barras com haste: o ritmo está escrito', 'Slashes with stems: the rhythm is written',
        <>
          Quando as barras têm haste, o ritmo é aquele mesmo, e você já sabe lê-lo: a haste, a barra de ligação e o ponto
          valem o que valem nas notas. A barra vazada é uma mínima. Uma ligadura segura o acorde, sem bater de novo, e uma
          pausa pede silêncio: encoste a mão nas cordas. No segundo compasso, a batida do “e” do 2 soa até o “e” do 3.
        </>,
        <>
          When the slashes have stems, that exact rhythm is asked for, and you already know how to read it: stems, beams and
          dots mean what they mean on notes. A hollow slash is a half note. A tie holds the chord without strumming again,
          and a rest asks for silence: lay your hand on the strings. In the second measure, the strum on the “&” of 2 rings
          until the “&” of 3.
        </>,
        heard(WRITTEN, STRUM_TEMPO)),
      step('O braço continua contando', 'Your arm keeps counting',
        <>
          Como na palhetada alternada, o braço desce em todo número e sobe em todo “e”, tocando ou não. Assim o ritmo
          escrito já diz a direção: aqui, baixo no 1, baixo e cima no 2, só cima no “e” do 3 (no 3 o braço desce sem tocar nas
          cordas), baixo e cima no 4. É uma das levadas mais usadas para acompanhar canções.
        </>,
        <>
          As in alternate picking, the arm goes down on every number and up on every “&”, whether it plays or not. So the
          written rhythm already tells you the direction: here, down on 1, down and up on 2, only up on the “&” of 3 (on 3
          the arm comes down without touching the strings), down and up on 4. It is one of the most common strums for
          backing songs.
        </>,
        heard(ARM, STRUM_TEMPO)),
      step('Uma barra na cifra: o baixo', 'A slash in the symbol: the bass',
        <>
          Em G/B, antes da barra vem o acorde e depois dela, a nota mais grave: G com B no baixo. É assim que um
          acompanhamento ganha uma linha de baixo: aqui ela desce {c.spelled({ letter: 'C', accidental: '' })}, {c.spelled({ letter: 'B', accidental: '' })},{' '}
          {c.spelled({ letter: 'A', accidental: '' })}, {c.spelled({ letter: 'G', accidental: '' })}, {c.spelled({ letter: 'F', accidental: '' })}. No braço está o G/B: abafe a 6ª corda, para o {c.spelled({ letter: 'B', accidental: '' })} da 5ª ser mesmo o mais
          grave. Se houver um baixista tocando essa nota, tocar só o G também funciona.
        </>,
        <>
          In G/B the chord comes before the slash and its lowest note after it: G with B in the bass. This is how a backing
          part gets a bass line: here it walks down {c.spelled({ letter: 'C', accidental: '' })}, {c.spelled({ letter: 'B', accidental: '' })},{' '}
          {c.spelled({ letter: 'A', accidental: '' })}, {c.spelled({ letter: 'G', accidental: '' })}, {c.spelled({ letter: 'F', accidental: '' })}. The neck shows G/B: mute the 6th string, so that the {c.spelled({ letter: 'B', accidental: '' })} on the 5th really
          is the lowest. If a bass player has that note, playing a plain G works too.
        </>,
        <>
          {heard(BASS_WALK, STRUM_TEMPO)}
          <Fretboard frets={5} {...chordBoard('G/B', c)} />
        </>),
      step('Três sinais curtos', 'Three short signs',
        <>
          O 5 de E5 pede só a fundamental e a quinta, sem a terça: é o power chord, o acorde das guitarras com distorção. O sinal
          de porcentagem repete o compasso anterior inteiro, com a cifra e o ritmo dele. N.C. vem de no chord, “sem acorde”:
          pare os acordes até a próxima cifra. Costuma ser o lugar em que a banda inteira para, ou em que só a melodia continua.
        </>,
        <>
          The 5 in E5 asks for the root and the fifth only, without the third: it is the power chord, the chord of distorted
          guitars. The percent sign repeats the whole measure before it, with its chord and its rhythm. N.C. is “no chord”: stop
          the chords until the next symbol. It is often the place where the whole band stops, or where only the melody goes on.
        </>,
        heard(SIGNS, STRUM_TEMPO)),
      step('No seu instrumento', 'On your guitar',
        <>
          Toque esta partitura com a mesma levada do passo 4, enquanto o baixo desce de {c.spelled({ letter: 'G', accidental: '' })} para {c.spelled({ letter: 'F', accidental: '#' })} e {c.spelled({ letter: 'E', accidental: '' })}. No D/F♯, o T é o polegar por cima do braço; se
          ele não alcançar, toque D. Os dois pontos no fim mandam repetir desde o começo: o próximo tópico trata disso.
        </>,
        <>
          Play this chart with the same strum as in step 4, while the bass walks down from {c.spelled({ letter: 'G', accidental: '' })} to {c.spelled({ letter: 'F', accidental: '#' })} and {c.spelled({ letter: 'E', accidental: '' })}. In D/F♯, T is the thumb over the top of the neck; if it does
          not reach, play D. The two dots near the end send you back to the start: the next topic is about that.
        </>,
        <>
          {heard(CHORD_EXERCISE, 80)}
          <Grips grips={EXERCISE_GRIPS} />
        </>),
    ],
    repeticoes: [
      step('Voltar aos dois pontos', 'Back to the dots',
        <>
          Uma barra dupla com dois pontos fecha uma repetição: volte à barra que tem os pontos do outro lado e toque o trecho
          mais uma vez. Os pontos olham sempre para o trecho repetido. Se nenhum sinal abrir a repetição, volte ao começo.
          São duas vezes ao todo; se a partitura quiser mais, escreve 3x em cima. Aqui se toca 1, 2, 3, depois 2, 3 de novo e o 4.
          Ouça e siga a luz.
        </>,
        <>
          A double bar with two dots closes a repeat: go back to the bar with the dots on its other side and play the passage
          once more. The dots always face the passage to repeat. If no sign opens the repeat, go back to the start. That makes
          twice in all; a chart that wants more writes 3x above. Here you play 1, 2, 3, then 2, 3 again and 4. Listen, and follow
          the light.
        </>,
        road(REPEAT)),
      step('Um final para cada vez', 'An ending for each time',
        <>
          Quando o trecho termina de um jeito na primeira vez e de outro na segunda, os finais ficam debaixo de chaves com
          números. Na primeira vez toque a chave 1 e volte; na segunda, pule a chave 1 e vá direto para a 2. O erro comum é
          tocar as duas em seguida. Em português essas chaves também se chamam “casa 1” e “casa 2”: não têm nada a ver com as
          casas do braço.
        </>,
        <>
          When a passage ends one way the first time and another way the second, the endings stand under brackets with
          numbers. The first time, play bracket 1 and go back; the second time, skip bracket 1 and go straight to 2. The common
          mistake is to play both in a row. They are called first and second endings.
        </>,
        road(ROAD_CHARTS.endings)),
      step('D.C. al Fine: do começo até o fim', 'D.C. al Fine: from the top to the end',
        <>
          D.C. é da capo, “do começo” em italiano. Quem chega nele volta ao primeiro compasso. Al Fine diz até onde: a música
          termina no compasso em que está escrito Fine. Na primeira passada, o Fine não vale nada: passe por ele. Em geral as
          repetições que ficam no caminho não são feitas de novo depois do D.C.; se for para repetir, a partitura avisa.
        </>,
        <>
          D.C. is da capo, Italian for “from the top”. When you reach it, go back to the first measure. Al Fine says how far:
          the piece ends at the measure where Fine is written. The first time by, Fine means nothing: play on. Repeats on the
          way are usually not taken again after a D.C.; a chart that wants them says so.
        </>,
        road(ROAD_CHARTS.capoFine)),
      step('D.S.: do sinal', 'D.S.: from the sign',
        <>
          D.S. é dal segno, “do sinal”. Funciona como o D.C., mas a volta é só até o segno, o S inclinado com um traço e dois
          pontos. O começo fica de fora: costuma ser uma introdução que não se repete. Antes de tocar, ache o segno com os
          olhos, porque na hora da volta não dá tempo de procurar.
        </>,
        <>
          D.S. is dal segno, “from the sign”. It works like D.C., but you go back only as far as the segno, the slanted S with a
          stroke and two dots. The beginning is left out: it is often an introduction that does not come back. Find the segno
          with your eyes before you play, because there is no time to look for it on the way back.
        </>,
        road(ROAD_CHARTS.segnoFine)),
      step('A coda: outro final', 'The coda: another ending',
        <>
          Al Coda junta dois saltos. No D.C. ou no D.S. você volta; depois, ao chegar em To Coda, pula para o trecho marcado com
          o mesmo símbolo, o círculo cortado por uma cruz. Na primeira passada, o To Coda não vale nada. Coda quer dizer “cauda”: é o
          final da música, escrito à parte. Muitas partituras escrevem só o símbolo no lugar do salto.
        </>,
        <>
          Al Coda puts two jumps together. At the D.C. or D.S. you go back; then, when you reach To Coda, you jump to the section
          marked with the same sign, the circle with a cross through it. The first time by, To Coda means nothing. Coda means
          “tail”: it is the end of the piece, written apart. Many charts print only the sign where the jump is.
        </>,
        road(ROAD_CHARTS.segnoCoda)),
      step('No seu instrumento', 'On your guitar',
        <>
          Trace o caminho antes de tocar. Passe o dedo pela partitura dizendo os números em voz alta: 1, 2, 3, volta, 1, 2, pula
          para o 4, 5, 6, do começo, 1, 2, 4 e fim. Depois toque com uma batida por tempo, sem parar nas voltas: enquanto toca o
          último compasso antes de um salto, já olhe para o lugar aonde vai. Ouvir mostra o caminho com a luz.
        </>,
        <>
          Trace the road before you play. Run your finger over the chart saying the numbers aloud: 1, 2, 3, back, 1, 2, skip
          to 4, 5, 6, from the top, 1, 2, 4 and stop. Then play it with one strum a beat, without stopping at the turns: while you
          play the last measure before a jump, look at the place you are going to. Listen shows the road with its light.
        </>,
        road(ROAD_EXERCISE)),
    ],
    'partitura-inteira': [
      step('Olhe antes de tocar', 'Look before you play',
        <>
          Meio minuto de olhar vale mais que duas tentativas às cegas. De cima para baixo: a armadura (aqui um sustenido, sol
          maior: todo {c.spelled({ letter: 'F', accidental: '' })} é {c.spelled({ letter: 'F', accidental: '#' })}), a fórmula de compasso, 4/4, e se há alguma indicação em cima do primeiro compasso, como swing. Só depois
          olhe as notas: a mais grave e a mais aguda dizem em que posição a mão fica. Aqui vai do {r.named('f#/4')} ao {r.named('e/5')}: primeira posição.
        </>,
        <>
          Half a minute of looking is worth more than two blind tries. From the top: the key signature (here one sharp, G
          major: every {c.spelled({ letter: 'F', accidental: '' })} is {c.spelled({ letter: 'F', accidental: '#' })}), the time signature, 4/4, and any word above the first measure, such as swing. Only then the notes: the
          lowest and the highest tell you which position the hand takes. Here they run from {r.named('f#/4')} to {r.named('e/5')}: first position.
        </>,
        drawn(walk.chart)),
      step('Depois, o caminho', 'Then, the road',
        <>
          Ache os sinais que mudam a ordem e siga o caminho com o dedo, sem tocar. Aqui há uma repetição com dois finais: 1 a 4,
          volta ao 1, e na segunda vez do 3 você pula para o 5. São onze compassos ao todo, numa partitura de oito. Saber o tamanho
          ajuda a guardar fôlego e a não se perder na volta.
        </>,
        <>
          Find the signs that change the order and follow the road with a finger, without playing. Here there is a repeat with two
          endings: 1 to 4, back to 1, and the second time you skip from 3 to 5. That makes eleven measures out of the eight on the
          page. Knowing how long it is helps you pace yourself and not get lost on the way back.
        </>,
        heard(walk.chart, walk.tempo, { order: true, detail: [] })),
      step('Ache o ritmo difícil', 'Find the hard rhythm',
        <>
          Procure o compasso com o ritmo menos óbvio e conte só ele. Nesta partitura são o 2 e o 7, com semínima pontuada:{' '}
          {saidCounts}. No 2 ela está no começo do compasso; no 7, no fim, e a última colcheia cai no “e” do 4. Bata o ritmo na perna antes de
          pegar as notas. O resto são semínimas, colcheias e mínimas, que você já lê sem contar.
        </>,
        <>
          Look for the measure with the least obvious rhythm and count only that one. In this chart they are 2 and 7, with a
          dotted quarter: {saidCounts}. In 2 it comes at the start of the measure; in 7 at the end, and the last eighth falls on the
          “&” of 4. Tap the rhythm on your leg before you reach for the notes. The rest is quarters, eighths and halves, which you
          already read without counting.
        </>,
        <MeasureNotation line={hard} tab={false} counts label={`${describeKeyedLine(hard, lang)} ${text('Contagem escrita embaixo', 'Counts written below')}: ${spokenCounts(hard, lang)}.`} />),
      step('Marque as notas do sinal', 'Mark the notes the signature changes',
        <>
          Passe os olhos à procura das notas que a armadura muda, antes que elas peguem você de surpresa. Aqui são os{' '}
          {c.spelled({ letter: 'F', accidental: '#' })}: um no compasso 3 e outro no 7, os dois na {c.where(firstPositionOf('f#/4')[0])}, com o dedo 4. O braço mostra todas as notas da melodia; as
          outras caem em cordas soltas ou nos dedos de sempre da primeira posição.
        </>,
        <>
          Run your eyes over the notes the key signature changes, before they take you by surprise. Here they are the{' '}
          {c.spelled({ letter: 'F', accidental: '#' })}s: one in measure 3 and one in 7, both on {c.where(firstPositionOf('f#/4')[0])}, with finger 4. The neck shows every note of the
          melody; the others fall on open strings or on the usual fingers of first position.
        </>,
        <>
          {drawn(walk.chart, { ringed: { measure: 2, event: 1 }, detail: [2] })}
          {walkNeck}
        </>),
      step('Duas partes numa folha só', 'Two parts on one page',
        <>
          Uma partitura com melodia e cifras serve a duas pessoas: uma toca as notas, a outra os acordes. Comece pelos acordes, com uma batida
          por tempo: a mão descansa e você aprende a forma da música. No compasso 7 a troca é no meio, C e D. Depois toque a melodia, ouvindo
          os acordes por baixo. Se tiver com quem tocar, troquem de papel na repetição.
        </>,
        <>
          A chart with a melody and chord symbols serves two people: one plays the notes, the other the chords. Begin with the chords, one
          strum a beat: your hand has less to do and you learn the shape of the piece. In measure 7 the change comes halfway, C and D. Then
          play the melody, hearing the chords under it. If you have someone to play with, swap parts at the repeat.
        </>,
        heard(walkSlashes, walk.tempo)),
      step('No seu instrumento', 'On your guitar',
        <>
          Agora toque a partitura inteira, na ordem certa. Escolha um andamento em que você consiga tocar o compasso mais difícil e use-o do
          começo ao fim. Se errar uma nota, não volte: continue contando e entre no próximo compasso, como faria com uma banda. Só depois de
          chegar ao fim volte ao que saiu errado, e toque só aquele compasso, devagar, três vezes. Confira com Ouvir.
        </>,
        <>
          Now play the whole chart, in the right order. Choose a tempo at which you can play the hardest measure, and keep it from beginning to
          end. If you miss a note, do not go back: keep counting and come in on the next measure, as you would with a band. Only when you have
          reached the end, go back to what went wrong and play just that measure, slowly, three times. Check it with Listen.
        </>,
        <>
          {heard(walk.chart, 72, { order: true, detail: [] })}
          {walkNeck}
        </>),
    ],
  };

  return <LessonShell title={t(`games.${id}`)} steps={lessons[id]} onExit={onExit} onPractice={onPractice} />;
}
