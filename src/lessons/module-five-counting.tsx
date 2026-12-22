import type { ReactNode } from 'react';
import { Fretboard } from '../components/Fretboard';
import { HearButton } from '../components/HearButton';
import { LessonShell, type LessonStep } from '../components/LessonShell';
import { MeasureNotation } from '../components/MeasureNotation';
import { Said } from '../components/Said';
import { createCopy } from '../games/fretboard/model';
import { FIRST_POSITION, firstPositionOf, readingCopy } from '../games/module-five/common';
import { countingSound, readingLine, spokenCountAt } from '../games/module-five/counting';
import { useI18n } from '../hooks/useI18n';
import { describeLine } from '../music/staff-place';
import { countLine, isRest, placeEvents, proseCounts, spokenCounts, TICKS_PER_QUARTER, type RhythmLine } from '../music/timing';
import { useSettings } from '../SettingsContext';
import type { LessonProps } from './index';

/** The rhythm topics of Module 5 with lessons here: Counting Eighths and Dots and Ties. */
export type CountingLessonId = 'colcheias' | 'ponto-ligadura';

const Q = TICKS_PER_QUARTER;

/**
 * Lessons for Module 5's counting topics (docs/ROADMAP.md, topics 4 and 5).
 * Every line is 4/4 in first position on the staff alone (the tie lesson adds
 * its tab); Listen counts in one measure of clicks and plays it in rhythm.
 */
export function CountingLesson({ id, onExit, onPractice }: LessonProps & { id: CountingLessonId }) {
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
  const n = r.named;
  const where = c.where;
  const listen = (line: RhythmLine, label?: string) => <div className="lesson-listen"><HearButton {...countingSound(line)} label={label} /></div>;
  // Lines are named by how they look; one drawn with its tab says so, with the tied note's number in parentheses.
  const looks = (line: RhythmLine, tab: boolean) => (tab
    ? describeLine(line, lang).replace(/^Pauta sem tablatura/, 'Pauta com tablatura embaixo').replace(/^Staff alone/, 'Staff with tab below')
      + text(' Na tablatura, a nota ligada está entre parênteses.', ' In the tab, the tied note is in parentheses.')
    : describeLine(line, lang));
  const rhythm = (line: RhythmLine, { counts = true, width, tab = false, slurs }: { counts?: boolean; width?: number; tab?: boolean; slurs?: [number, number][] } = {}) => (
    <MeasureNotation line={line} tab={tab} counts={counts} width={width} slurs={slurs}
      label={`${looks(line, tab)}${slurs?.length ? text(' Uma curva liga as notas 1 e 2.', ' A curve joins notes 1 and 2.') : ''}${counts ? ` ${text('Contagem escrita embaixo', 'Counts written below')}: ${spokenCounts(line, lang)}.` : ''}`} />
  );
  // A count line in prose, as written under the staff (the Portuguese "e" quoted), and said for screen readers.
  const saidCounts = (line: RhythmLine) => <Said text={proseCounts(countLine(line, lang), lang)} spoken={spokenCounts(line, lang)} />;
  const pair = (items: { caption: string; node: ReactNode }[]) => (
    <div className="notation-pair">
      {items.map(({ caption, node }) => <figure key={caption}>{node}<figcaption>{caption}</figcaption></figure>)}
    </div>
  );
  const route = (keys: string[]) => keys.map(key => where(firstPositionOf(key)[0])).join(' – ');
  const neck = (keys: string[]) => (
    <Fretboard frets={5} stringLabels="name" showFretNumbers zone={FIRST_POSITION} markers={[...new Set(keys)].map(key => r.marker(firstPositionOf(key)[0], key))} />
  );

  // Topic 4: counting eighths.
  const eightEighths = readingLine('8 8 8 8 8 8 8 8', ['c/4', 'd/4', 'e/4', 'f/4', 'g/4', 'f/4', 'e/4', 'd/4']);
  const beamed = readingLine('q 8 8 q 8 8', ['g/4', 'a/4', 'b/4', 'c/5', 'b/4', 'a/4']);
  const offbeat = readingLine('8r 8 q 8r 8 q', ['e/4', 'g/4', 'a/4', 'g/4']);
  const strokes = readingLine('q 8 8 8r 8 q', ['g/4', 'g/4', 'a/4', 'b/4', 'g/4']);
  const reading = readingLine('q 8 8 8r 8 q | 8 8 q h', ['c/4', 'd/4', 'e/4', 'f/4', 'g/4', 'a/4', 'g/4', 'e/4', 'c/4']);
  const eighthKeys = ['g/4', 'g/4', 'a/4', 'b/4', 'a/4', 'g/4', 'e/4', 'g/4', 'g/4'];
  const eighthExercise = readingLine('q 8 8 q 8 8 | 8r 8 8r 8 h', eighthKeys);

  // Topic 5: dots and ties.
  const dotted = readingLine('hd q | qd 8 h', ['c/4', 'e/4', 'g/4', 'e/4', 'c/4']);
  const dottedPair = readingLine('qd 8 qd 8', ['e/4', 'f/4', 'g/4', 'e/4']);
  const dottedOnTwo = readingLine('q qd 8 q', ['e/4', 'f/4', 'g/4', 'e/4']);
  const tied = readingLine('h~ 8 8 q~ | q q h', ['g/4', 'a/4', 'b/4', 'a/4', 'g/4']);
  const syncopatedTie = readingLine('8 8~ 8 8 h', ['c/4', 'e/4', 'd/4', 'c/4']);
  const syncopatedPlain = readingLine('8 q 8 h', ['c/4', 'e/4', 'd/4', 'c/4']);
  const tieWhole = readingLine('h~ h', ['g/4']);
  const slurHalves = readingLine('h h', ['g/4', 'a/4']);
  const dotKeys = ['c/4', 'd/4', 'e/4', 'd/4', 'c/4', 'd/4', 'e/4'];
  const dotExercise = readingLine('qd 8 h~ | 8 8 qd 8 q', dotKeys);

  const lessons: Record<CountingLessonId, LessonStep[]> = {
    colcheias: [
      step('Dois sons em um tempo', 'Two sounds in one beat',
        <>
          A colcheia vale meio tempo: duas colcheias cabem num tempo, no lugar de uma semínima. Para contá-las,
          divida cada tempo em dois e diga {saidCounts(eightEighths)}: o número cai no tempo, junto com o pé que
          marca o pulso, e o “e” cai no meio, quando o pé sobe. Esse meio do tempo é o contratempo. Ouvir conta um compasso de
          cliques e toca o compasso; o clique continua só nos tempos, e as colcheias do “e” caem entre dois cliques.
        </>,
        <>
          An eighth note lasts half a beat: two eighths fit in one beat, in place of a quarter note. To count them,
          split each beat in two and say {saidCounts(eightEighths)}: the number falls on the beat, with your foot
          tapping the pulse, and the “&” falls halfway, as the foot comes up. That half of the beat is the offbeat. Listen clicks
          one measure to count you in, then plays the measure; the click stays on the beats, and the eighths on the
          “&” fall between two clicks.
        </>,
        <>
          {rhythm(eightEighths)}
          {listen(eightEighths)}
        </>),
      step('A barra de ligação mostra o tempo', 'Beams show the beat',
        <>
          Duas colcheias no mesmo tempo são unidas por uma barra de ligação; uma colcheia sozinha leva bandeirola.
          As colcheias são agrupadas para mostrar os tempos: aqui, uma dupla por tempo, com a primeira colcheia no
          número e a segunda no “e”. Em partituras você também vai ver quatro colcheias numa só barra de ligação, cobrindo meio
          compasso de 4/4 (do 1 ao 2, ou do 3 ao 4); ela não atravessa o meio do compasso, entre o 2 e o 3. Na
          contagem escrita, todo tempo tem o seu número e o “e” só aparece onde uma nota ou pausa começa: esta linha
          se conta {saidCounts(beamed)}.
        </>,
        <>
          Two eighths in the same beat are joined by a beam; an eighth on its own has a flag. Eighths are grouped to
          show the beats: here, one pair per beat, the first eighth on the number and the second on the “&”. In
          printed music you will also see four eighths under one beam across half a 4/4 measure (1 to 2, or 3 to 4);
          a beam does not cross the middle of the measure, between 2 and 3. In the written count every beat gets its
          number and the “&” appears only where a note or rest starts: this line is counted {saidCounts(beamed)}.
        </>,
        <>
          {rhythm(beamed)}
          {listen(beamed)}
        </>),
      step('Pausa no tempo, nota no “e”', 'A rest on the beat, a note on the “&”',
        <>
          A pausa de colcheia, em forma de 7 com uma bolinha no alto, também vale meio tempo. Quando ela fica no
          tempo e a nota vem logo depois, a nota entra no contratempo: conte o número em silêncio e toque no “e”.
          Esta linha se conta {saidCounts(offbeat)}. É uma figura comum em riffs e na guitarra base, e é fácil
          adiantá-la: segure o número em silêncio até o fim antes de tocar.
        </>,
        <>
          The eighth rest, shaped like a 7 with a dot at the top, also lasts half a beat. When it sits on the beat
          and the note comes right after it, the note comes in on the offbeat: count the number silently and play
          on the “&”. This line is counted {saidCounts(offbeat)}. It is common in riffs and rhythm guitar, and easy
          to rush: hold the silent number to its end before you play.
        </>,
        <>
          {rhythm(offbeat)}
          {listen(offbeat)}
        </>),
      step('Palhetada alternada: o braço conta', 'Alternate picking: your arm keeps count',
        <>
          Com palhetada alternada, a mão que palheta não para: desce em cada número e sobe em cada “e”, como um
          pêndulo, oito movimentos por compasso. Ela só toca a corda onde há nota; nos outros movimentos passa por
          cima, sem tocar. Assim, nota no tempo sai sempre para baixo, e nota no “e”, para cima: o movimento guarda
          a contagem por você, mesmo nas pausas e nas notas longas. Nesta linha, {strokeWords(strokes, lang)}.
        </>,
        <>
          With alternate picking the picking hand never stops: it moves down on every number and up on every “&”,
          like a pendulum, eight strokes a measure. It hits the string only where there is a note; on the other
          strokes it passes over without touching. So a note on the beat is always a downstroke and a note on the
          “&” an upstroke: the motion keeps the count for you, through rests and long notes too. In this line,{' '}
          {strokeWords(strokes, lang)}.
        </>,
        <>
          {rhythm(strokes)}
          <StrokeStrip line={strokes} />
          {listen(strokes)}
        </>),
      step('Leia uma linha', 'Read a line',
        <>
          Junte tudo numa linha de dois compassos: semínimas, duplas de colcheias, uma pausa de colcheia e uma
          mínima. Conte em voz alta, dividindo cada tempo em dois, antes de tocar: {saidCounts(reading)}. Os números
          entre parênteses ficam em silêncio, e o “e” aparece onde algo começa no meio do tempo.
        </>,
        <>
          Put it all in a two-measure line: quarter notes, eighth pairs, an eighth rest and a half note. Count out
          loud, splitting each beat in two, before you play: {saidCounts(reading)}. The counts in parentheses are
          silent, and the “&” appears where something starts halfway through a beat.
        </>,
        <>
          {rhythm(reading)}
          {listen(reading)}
        </>),
      step('No seu instrumento', 'On your guitar',
        <>
          Leia esta linha na primeira posição: {route(eighthKeys)}. Conte “1 e 2 e 3 e 4 e” antes de começar e
          mantenha a contagem até o fim: {saidCounts(eighthExercise)}. Use palhetada alternada: para baixo no
          número, para cima no “e”, e deixe a mão seguir descendo e subindo mesmo onde não toca. No segundo
          compasso, as notas do “e” saem todas para cima. Toque devagar três vezes, depois use Ouvir para conferir o
          ritmo: ele conta um compasso de cliques antes de começar.
        </>,
        <>
          Read this line in first position: {route(eighthKeys)}. Count “1 & 2 & 3 & 4 &” before you start and keep
          counting to the end: {saidCounts(eighthExercise)}. Use alternate picking: down on the number, up on the
          “&”, and keep the hand moving down and up even where it does not play. In the second measure, every note
          on the “&” is an upstroke. Play it slowly three times, then use Listen to check the rhythm: it clicks one
          measure in before it starts.
        </>,
        <>
          {rhythm(eighthExercise, { counts: false })}
          {neck(eighthKeys)}
          {listen(eighthExercise)}
        </>),
    ],
    'ponto-ligadura': [
      step('O ponto de aumento', 'The dot',
        <>
          Um ponto depois da nota acrescenta metade do seu valor. A mínima vale 2 tempos; a mínima pontuada, 2 + 1 = 3.
          A semínima vale 1; a semínima pontuada, 1 + ½ = 1 tempo e meio. A nota pontuada é palhetada uma vez, no
          tempo em que começa, e continua soando nos seguintes: aqui, a mínima pontuada soa no 1, no 2 e no 3. Contagem:{' '}
          {saidCounts(dotted)}.
        </>,
        <>
          A dot after a note adds half its value. A half note lasts 2 beats; a dotted half, 2 + 1 = 3. A quarter note
          lasts 1; a dotted quarter, 1 + ½ = 1½ beats. A dotted note is picked once, on the count where it starts,
          and keeps sounding through the next ones: here the dotted half sounds on 1, 2 and 3. Counted:{' '}
          {saidCounts(dotted)}.
        </>,
        <>
          {rhythm(dotted)}
          {listen(dotted)}
        </>),
      step('Semínima pontuada e colcheia', 'Dotted quarter and eighth',
        <>
          A dupla mais comum com ponto é a semínima pontuada seguida de uma colcheia: juntas, 2 tempos. Para tocá-la,
          pense em colcheias, “1 e 2 e”: palhete no 1, segure pelo “e” e pelo 2, e toque a colcheia no “e” do 2.
          Na contagem escrita, todo tempo tem o seu número, escrito mesmo quando a nota só continua soando nele, e o
          “e” só aparece onde algo começa. Por isso a dupla se escreve “1 2 e”, e esta linha se conta{' '}
          {saidCounts(dottedPair)}. Muitos métodos põem entre parênteses o tempo em que a nota só continua soando,
          como <Said text="1 (2) “e”" spoken="1, 2 entre parênteses, e do 2" />; aqui os parênteses marcam só silêncio. A
          semínima pontuada também pode começar no 2 e atravessar o meio do compasso, {saidCounts(dottedOnTwo)}:
          conte o 3 mesmo assim. Com palhetada alternada, a colcheia do
          “e” sai para cima.
        </>,
        <>
          The commonest pair with a dot is a dotted quarter followed by an eighth: 2 beats together. To play it,
          think in eighths, “1 & 2 &”: pick on 1, hold through the “&” and 2, and play the eighth on the “&” of 2. In
          the written count every beat gets its number, written even when the note only keeps sounding on it, and the
          “&” appears only where something starts. So the pair is written “1 2 &”, and this line is counted{' '}
          {saidCounts(dottedPair)}. Many method books put a count the note only holds through in parentheses, as in{' '}
          <Said text="1 (2) &" spoken="1, 2 in parentheses, and of 2" />; here parentheses mark silence only. A dotted quarter
          can also start on 2 and cross the middle of the measure, {saidCounts(dottedOnTwo)}: count the 3 anyway. With alternate picking, the eighth on the “&” is an upstroke.
        </>,
        <>
          {rhythm(dottedPair)}
          {listen(dottedPair)}
        </>),
      step('A ligadura', 'The tie',
        <>
          A ligadura é uma curva entre duas notas de mesma altura: elas viram um som só, que dura as duas somadas.
          Palhete só a primeira e segure pela segunda, sem tocar de novo. Ela pode ficar dentro do compasso, como a
          mínima ligada à colcheia (2 tempos e meio, que nenhuma figura sozinha escreve), ou atravessar a barra de
          compasso, levando o som do 4 até o 1 seguinte. Uma semínima ligada a uma colcheia dura o mesmo que uma
          semínima pontuada: o ponto é a forma curta dessa ligadura. Se a linha quebra no meio de uma ligadura, a
          curva sai do fim de uma linha e continua no começo da seguinte: é uma ligadura só. Na tablatura, a nota
          ligada aparece entre parênteses: é para segurar, não para palhetar. Contagem: {saidCounts(tied)}.
        </>,
        <>
          A tie is a curve between two notes of the same pitch: they become one sound that lasts as long as both
          together. Pick only the first and hold through the second without picking again. It can sit inside the
          measure, like the half note tied to an eighth (2½ beats, which no single value can write), or cross the
          bar line, carrying the sound from 4 into the next 1. A quarter tied to an eighth lasts as long as a dotted
          quarter: the dot is the short way to write that tie. Where a line breaks in the middle of a tie, the curve
          runs off the end of one line and continues at the start of the next: it is still one tie. In the tab the
          tied note is in parentheses: hold it, do not pick it. Counted: {saidCounts(tied)}.
        </>,
        <>
          {rhythm(tied, { tab: true })}
          {listen(tied)}
        </>),
      step('Síncope com ligadura', 'Syncopation with a tie',
        <>
          Na síncope, a nota entra fora do tempo e continua soando no tempo seguinte. Aqui a nota do “e” do 1 está
          ligada a uma colcheia no 2: palhete no “e” e segure pelo 2, sem palhetar; no 2 a mão ainda desce, como na
          palhetada alternada, mas passa por cima da corda. A mesma síncope também se escreve sem ligadura, com uma
          semínima no “e” do 1, e é assim que as partituras impressas costumam escrevê-la. As duas soam iguais e se
          contam igual, {saidCounts(syncopatedTie)}; a ligadura deixa você ver onde cai o 2.
        </>,
        <>
          In syncopation a note comes in off the beat and keeps sounding into the next beat. Here the note on the “&”
          of 1 is tied to an eighth on 2: pick on the “&” and hold through 2 without picking; on 2 the hand still
          comes down, as in alternate picking, but passes over the string. The same syncopation is also written
          without a tie, as a quarter note on the “&” of 1, which is how printed music mostly writes it. Both sound
          the same and are counted the same, {saidCounts(syncopatedTie)}; the tie lets you see where 2 falls.
        </>,
        <>
          {pair([
            { caption: text('Com ligadura', 'With a tie'), node: rhythm(syncopatedTie, { width: 300 }) },
            { caption: text('Sem ligadura', 'Without a tie'), node: rhythm(syncopatedPlain, { width: 300 }) },
          ])}
          {listen(syncopatedTie)}
        </>),
      step('Ligadura ou ligado?', 'Tie or slur?',
        <>
          Uma curva entre duas notas diferentes não é uma ligadura de valor: é uma ligadura de expressão, o ligado.
          Nela as duas notas soam, mas só a primeira é palhetada; a segunda sai da mão que pressiona as cordas, com
          ligado ascendente (hammer-on), ligado descendente (pull-off) ou slide, assunto do Módulo 6. Para não confundir: a mesma nota dos dois lados da curva é
          ligadura de valor, tocada uma vez só; notas diferentes, ligado. Aqui, {n('g/4')} com ligadura para {n('g/4')} soa
          uma vez por 4 tempos; {n('g/4')} ligado a {n('a/4')} são duas notas.
        </>,
        <>
          A curve between two different notes is not a tie but a slur. Both notes sound, but only the first is
          picked; the second comes from the fretting hand, with a hammer-on, pull-off or slide, covered in Module 6.
          So: the same note on both sides of the curve is a tie, played once; different notes, a slur. Here{' '}
          {n('g/4')} tied to {n('g/4')} sounds once for 4 beats; {n('g/4')} slurred to {n('a/4')} is two notes.
        </>,
        <>
          {pair([
            { caption: text('Ligadura: mesma nota', 'Tie: the same note'), node: rhythm(tieWhole, { width: 240, counts: false }) },
            { caption: text('Ligado: notas diferentes', 'Slur: different notes'), node: rhythm(slurHalves, { width: 240, counts: false, slurs: [[0, 1]] }) },
          ])}
          <div className="lesson-listen">
            <HearButton {...countingSound(tieWhole)} label={text('Ouvir a ligadura', 'Listen to the tie')} />
          </div>
        </>),
      step('No seu instrumento', 'On your guitar',
        <>
          Leia esta linha na primeira posição: {route(dotKeys)}. Conte em colcheias, “1 e 2 e…”, e palhete só onde
          uma nota começa: {saidCounts(dotExercise)}. A semínima pontuada segura pelo 2 e a colcheia entra no “e”;
          a mínima do 3 está ligada à colcheia do compasso seguinte, então segure {n('e/4')} por cima da barra de compasso até o 1 e só
          palhete de novo no “e” do 1. Toque devagar três vezes, com palhetada alternada, e confira com Ouvir.
        </>,
        <>
          Read this line in first position: {route(dotKeys)}. Count in eighths, “1 & 2 &…”, and pick only where a
          note starts: {saidCounts(dotExercise)}. The dotted quarter holds through 2 and the eighth comes in on the
          “&”; the half note on 3 is tied to the next measure’s eighth, so hold {n('e/4')} over the bar line to 1 and
          pick again only on the “&” of 1. Play it slowly three times, with alternate picking, and check it with
          Listen.
        </>,
        <>
          {rhythm(dotExercise, { counts: false })}
          {neck(dotKeys)}
          {listen(dotExercise)}
        </>),
    ],
  };

  return <LessonShell title={t(`games.${id}`)} steps={lessons[id]} onExit={onExit} onPractice={onPractice} />;
}

/** Each picking stroke of a 4/4 measure: down on every count, up on every "&", and whether it plays a note. */
export function pickStrokes(line: RhythmLine) {
  const placed = placeEvents(line);
  const tied = (i: number) => i > 0 && !isRest(placed[i - 1].event) && !!(placed[i - 1].event as { tie?: boolean }).tie;
  return line.measures.flatMap((_, m) => Array.from({ length: 8 }, (_, k) => {
    const onset = k * (Q / 2);
    const index = placed.findIndex(p => p.measure === m && p.onsetTicks === onset);
    const plays = index >= 0 && !isRest(placed[index].event) && !tied(index);
    return { measure: m, onset, down: k % 2 === 0, plays };
  }));
}

/** The strokes that play, in words: "para baixo no 1, ..., para cima no “e” do 3". */
function strokeWords(line: RhythmLine, language: 'pt' | 'en'): string {
  const pt = language === 'pt';
  const played = pickStrokes(line).filter(s => s.plays).map(s => {
    const beat = Math.floor(s.onset / Q) + 1;
    const at = s.down ? (pt ? `no ${beat}` : `on ${beat}`) : (pt ? `no “e” do ${beat}` : `on the “&” of ${beat}`);
    return `${s.down ? (pt ? 'para baixo' : 'down') : (pt ? 'para cima' : 'up')} ${at}`;
  });
  return played.join(', ');
}

/**
 * The eight strokes of a measure under its counts: ↓ on the numbers, ↑ on the
 * "&", the ones that play a note in full ink and the ones that pass over the
 * string faint. Screen readers get the same as a list.
 */
function StrokeStrip({ line }: { line: RhythmLine }) {
  const { lang } = useI18n();
  const strokes = pickStrokes(line).filter(s => s.measure === 0);
  const say = (s: (typeof strokes)[number]) => {
    const where = spokenCountAt(s.onset, lang);
    const way = s.down ? (lang === 'pt' ? 'para baixo' : 'down') : (lang === 'pt' ? 'para cima' : 'up');
    return `${where}: ${way}${s.plays ? '' : lang === 'pt' ? ', sem tocar' : ', passing over'}`;
  };
  return (
    <ol className="stroke-strip" aria-label={lang === 'pt' ? 'Palhetada alternada' : 'Alternate picking'}>
      {strokes.map(s => (
        <li key={s.onset} className={s.plays ? 'stroke-on' : 'stroke-off'}>
          <span aria-hidden="true" className="stroke-count">{s.down ? String(Math.floor(s.onset / Q) + 1) : lang === 'pt' ? 'e' : '&'}</span>
          <span aria-hidden="true" className="stroke-arrow">{s.down ? '↓' : '↑'}</span>
          <span className="visually-hidden">{say(s)}</span>
        </li>
      ))}
    </ol>
  );
}
