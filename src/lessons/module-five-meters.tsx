import type { ReactNode } from 'react';
import { Fretboard } from '../components/Fretboard';
import { HearButton } from '../components/HearButton';
import { LessonShell, type LessonStep } from '../components/LessonShell';
import { MeasureNotation } from '../components/MeasureNotation';
import { Said } from '../components/Said';
import { createCopy } from '../games/fretboard/model';
import { FIRST_POSITION, firstPositionOf, readingCopy } from '../games/module-five/common';
import { meterLine, meterSound } from '../games/module-five/meters';
import { useI18n } from '../hooks/useI18n';
import { describeLine } from '../music/staff-place';
import { countLine, proseCounts, spokenCounts, type RhythmLine } from '../music/timing';
import { useSettings } from '../SettingsContext';
import type { LessonProps } from './index';

/**
 * The Time Signatures lesson (docs/ROADMAP.md, Module 5, topic 6): what the
 * two numbers mean, C and ¢, 6/8 felt in two and told from 3/4, pickups, and
 * the same six eighths played in 3/4 and in 6/8. Every line is in first
 * position on the staff alone; Listen counts in one measure of clicks at the
 * meter's tempo, louder on its main beats. Where 3/4 and 6/8 are compared,
 * both play their eighths at one speed (3/4 at 90 quarter notes a minute,
 * 6/8 at 60 dotted quarters), so only the grouping changes.
 */
/** 3/4 at this tempo plays its eighths as fast as 6/8 at its own: a third of a second each. */
const THREE_FOUR_BESIDE_SIX_EIGHT = 90;

export function MeterLesson({ onExit, onPractice }: LessonProps) {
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
  // Listen buttons: a line, its label, and how a screen reader should say the label (¢ reads as "cent").
  const listen = (...lines: [RhythmLine, string, string?][]) => (
    <div className="lesson-listen">
      {lines.map(([line, label, spoken]) => (
        <HearButton key={label} {...meterSound(line, compared(line))} label={label} description={spoken} />
      ))}
    </div>
  );
  // In the steps that set 3/4 beside 6/8, both play their eighths at one speed.
  const sideBySide = new Set<RhythmLine>();
  const compared = (line: RhythmLine) => (sideBySide.has(line) && line.meter === '3/4' ? THREE_FOUR_BESIDE_SIX_EIGHT : undefined);
  const cutTime = <Said text="¢" spoken={text('C cortado', 'cut time')} />;
  const rhythm = (line: RhythmLine, { counts = true }: { counts?: boolean } = {}) => (
    <MeasureNotation line={line} tab={false} counts={counts}
      label={`${describeLine(line, lang, { groups: line.meter === '6/8' || line.meter === '3/4' })}${counts ? ` ${text('Contagem escrita embaixo', 'Counts written below')}: ${spokenCounts(line, lang)}.` : ''}`} />
  );
  // A count line in prose, as written under the staff (the Portuguese "e" quoted), and said for screen readers.
  const saidCounts = (line: RhythmLine) => <Said text={proseCounts(countLine(line, lang), lang)} spoken={spokenCounts(line, lang)} />;
  const figures = (items: { caption: ReactNode; key: string; node: ReactNode }[]) => (
    <div className="notation-stack">
      {items.map(({ caption, key, node }) => <figure key={key}>{node}<figcaption>{caption}</figcaption></figure>)}
    </div>
  );
  const listenLabel = (meter: string) => text(`Ouvir ${meter}`, `Listen: ${meter}`);

  // Step 1: the two numbers.
  const twoFour = meterLine('2/4', 'q q', ['c/4', 'g/4']);
  const threeFour = meterLine('3/4', 'q q q', ['c/4', 'e/4', 'g/4']);
  const fourFour = meterLine('4/4', 'q q q q', ['c/4', 'e/4', 'g/4', 'e/4']);
  // Step 2: C and ¢, the same notes.
  const common = meterLine('C', 'q q h', ['g/4', 'a/4', 'b/4']);
  const cut = meterLine('¢', 'q q h', ['g/4', 'a/4', 'b/4']);
  // Steps 3 and 4: 6/8 in two, and told from 3/4.
  const sixEight = meterLine('6/8', '8 8 8 8 8 8 | qd qd', ['e/4', 'f/4', 'g/4', 'a/4', 'g/4', 'f/4', 'e/4', 'g/4']);
  const sixEighths = ['e/4', 'g/4', 'b/4', 'e/4', 'g/4', 'b/4'];
  const pairs = meterLine('3/4', '8 8 8 8 8 8 | q qr q', [...sixEighths, 'e/4', 'g/4']);
  const threes = meterLine('6/8', '8 8 8 8 8 8 | qd 8r 8 8', [...sixEighths, 'e/4', 'g/4', 'b/4']);
  // Step 5: a pickup.
  const pickup = meterLine('3/4', 'q | h q | q q q | hd', ['d/4', 'g/4', 'g/4', 'a/4', 'b/4', 'a/4', 'g/4'], true);
  // Step 6: the same six eighths, in 3/4 and in 6/8.
  const guitarThree = meterLine('3/4', '8 8 8 8 8 8', Array<string>(6).fill('g/4'));
  const guitarSix = meterLine('6/8', '8 8 8 8 8 8', Array<string>(6).fill('g/4'));
  const [openG] = firstPositionOf('g/4');
  for (const line of [pairs, threes, guitarThree, guitarSix]) sideBySide.add(line);

  const steps: LessonStep[] = [
    step('Os dois números', 'The two numbers',
      <>
        A fórmula de compasso fica no começo da pauta, depois da clave. O número de cima diz quantas figuras cabem
        em cada compasso; o de baixo, qual figura é contada: 4 é a semínima, 8 é a colcheia e 2 é a mínima. Em
        2/4 contam-se 2 semínimas por compasso, em 3/4 contam-se 3 e em 4/4 contam-se 4, e nesses compassos cada
        semínima é um tempo. Cada compasso começa
        com um tempo forte, o 1: o 2/4 se sente em dois ({saidCounts(twoFour)}), o 3/4 em três, como uma valsa
        ({saidCounts(threeFour)}), e o 4/4 em quatro ({saidCounts(fourFour)}). Ouvir conta um compasso de cliques
        antes e toca o compasso, com o clique do 1 mais forte.
      </>,
      <>
        The time signature sits at the start of the staff, after the clef. The top number says how many values fit
        in each measure; the bottom one names the value being counted: 4 is the quarter note, 8 the eighth and 2 the
        half. 2/4 counts 2 quarter notes a measure, 3/4 counts 3 and 4/4 counts 4, and in these meters each quarter
        note is a beat. Every measure starts on a strong beat,
        the 1: 2/4 is felt in two ({saidCounts(twoFour)}), 3/4 in three, like a waltz ({saidCounts(threeFour)}),
        and 4/4 in four ({saidCounts(fourFour)}). Listen clicks one measure first and then plays the measure, with a
        louder click on 1.
      </>,
      <>
        {figures([
          { caption: '2/4', key: '2/4', node: rhythm(twoFour) },
          { caption: '3/4', key: '3/4', node: rhythm(threeFour) },
          { caption: '4/4', key: '4/4', node: rhythm(fourFour) },
        ])}
        {listen([twoFour, listenLabel('2/4')], [threeFour, listenLabel('3/4')], [fourFour, listenLabel('4/4')])}
      </>),
    step('C e C cortado', 'C and cut time',
      <>
        Um C no lugar dos números é o 4/4: quatro tempos de semínima. O C cortado por um traço, {cutTime}, é o 2/2,
        também chamado alla breve: o compasso tem o mesmo tamanho, 4 semínimas, mas o tempo é a mínima e se conta
        em 2. As semínimas caem no número e no “e”: {saidCounts(cut)}, onde o C conta {saidCounts(common)}. O C
        cortado é comum em marchas e em outras músicas de andamento vivo: dois tempos largos são mais fáceis de
        sentir do que quatro apressados. Ouça o mesmo compasso nos dois: no {cutTime}, o clique marca só os dois
        tempos, e as notas andam mais depressa.
      </>,
      <>
        A C in place of the numbers is 4/4, also called common time: four quarter-note beats. A C with a line
        through it, {cutTime}, is 2/2, called cut time or alla breve: the measure is the same size, 4 quarter notes,
        but the beat is the half note and it is counted in 2. The quarter notes fall on the number and on the
        “&”: {saidCounts(cut)}, where C counts {saidCounts(common)}. Cut time is common in marches and other
        brisk music: two broad beats are easier to feel than four hurried ones. Hear the same measure in both: in
        {' '}{cutTime} the click marks only the two beats, and the notes move faster.
      </>,
      <>
        {figures([
          { caption: text('C: 4 tempos de semínima', 'C: 4 quarter-note beats'), key: 'C', node: rhythm(common) },
          {
            caption: <Said text={text('¢: 2 tempos de mínima', '¢: 2 half-note beats')} spoken={text('C cortado: 2 tempos de mínima', 'Cut time: 2 half-note beats')} />,
            key: '¢', node: rhythm(cut),
          },
        ])}
        {listen([common, listenLabel('C'), text('C, o 4/4', 'common time, 4/4')], [cut, listenLabel('¢'), text('C cortado, o 2/2', 'cut time, 2/2')])}
      </>),
    step('6/8: dois tempos de três', '6/8: two beats of three',
      <>
        Em 6/8 cabem 6 colcheias por compasso, contadas de 1 a 6: {saidCounts(sixEight)}. O 6 conta colcheias,
        não tempos: de três em três, numa barra de ligação, elas formam 2 tempos de semínima pontuada, e o compasso
        se sente em dois. O 1 é o mais forte; o 4, o segundo apoio. Como o tempo se divide em três, o 6/8 é um
        compasso composto; 2/4, 3/4 e 4/4 são simples, com o tempo dividido em dois. Em Ouvir, o clique marca as
        seis colcheias, mais forte no 1 e no 4.
      </>,
      <>
        6/8 holds 6 eighths a measure, counted 1 to 6: {saidCounts(sixEight)}. The 6 counts eighths, not beats: in
        threes, under one beam, they make 2 dotted-quarter beats, and the measure is felt in two. 1 is the strongest;
        4, the second accent. Since the beat splits in three, 6/8 is a compound meter; 2/4, 3/4 and 4/4 are simple
        meters, whose beat splits in two. In Listen, the click marks all six eighths, louder on 1 and 4.
      </>,
      <>
        {rhythm(sixEight)}
        {listen([sixEight, listenLabel('6/8')])}
      </>),
    step('3/4 ou 6/8?', '3/4 or 6/8?',
      <>
        Um compasso de 3/4 e um de 6/8 têm o mesmo tamanho: seis colcheias. O que muda é o agrupamento. No
        primeiro compasso das duas linhas estão as mesmas seis colcheias: em 3/4 são três tempos de duas, e as
        barras de ligação vêm em pares; em 6/8 são dois tempos de três, e as barras unem três colcheias. As pausas
        também mostram o tempo: em 3/4 um tempo em silêncio é uma pausa de semínima; em 6/8, a pausa de semínima
        pontuada cala um tempo inteiro. Dentro de um tempo de 6/8, aqui escrevemos o silêncio com pausas de
        colcheia; algumas edições usam uma pausa de semínima para as duas primeiras colcheias. Contagem:{' '}
        {saidCounts(pairs)} em 3/4 e {saidCounts(threes)} em 6/8. Em Ouvir, as colcheias têm a mesma velocidade
        nas duas linhas: só muda o agrupamento.
      </>,
      <>
        A measure of 3/4 and one of 6/8 are the same size: six eighths. What changes is the grouping. The first
        measure of both lines holds the same six eighths: in 3/4 they are three beats of two, and the beams come in
        pairs; in 6/8 they are two beats of three, and the beams join three eighths. Rests show the beat too: in 3/4
        a silent beat is a quarter rest; in 6/8 a dotted quarter rest silences a whole beat. Inside a 6/8 beat, this
        app writes silence in eighth rests; some editions use a quarter rest for the first two eighths. Counted:{' '}
        {saidCounts(pairs)} in 3/4 and {saidCounts(threes)} in 6/8. In Listen the eighths go at the same speed in
        both lines: only the grouping changes.
      </>,
      <>
        {figures([
          { caption: text('3/4: pares e uma pausa de semínima', '3/4: pairs and a quarter rest'), key: '3/4', node: rhythm(pairs) },
          { caption: text('6/8: grupos de três e uma pausa de colcheia', '6/8: groups of three and an eighth rest'), key: '6/8', node: rhythm(threes) },
        ])}
        {listen([pairs, listenLabel('3/4')], [threes, listenLabel('6/8')])}
      </>),
    step('Anacruse', 'Pickups',
      <>
        Uma melodia pode começar antes do tempo forte, com um compasso incompleto: a anacruse. Conte-a de onde
        ela cai no compasso, não a partir do 1: esta linha em 3/4 começa no 3, {saidCounts(pickup)}. Conte “1, 2”
        em silêncio e entre no 3; Ouvir também conta um compasso inteiro antes. Numa música completa, o último
        compasso costuma ser incompleto também, e ele e a anacruse somam um compasso. Nos exercícios, as linhas são
        trechos que terminam num compasso completo: para achar as barras, conte de trás para frente, e o que
        sobrar no começo é a anacruse.
      </>,
      <>
        A melody may start before the strong beat, with an incomplete measure: a pickup, or anacrusis. Count it from
        where it falls in the measure, not from 1: this 3/4 line starts on 3, {saidCounts(pickup)}. Count “1, 2”
        silently and come in on 3; Listen also counts a whole measure first. In a complete piece the last measure is
        often incomplete too, and it and the pickup add up to one measure. In the exercises, lines are excerpts that
        end with a full measure: to find the bar lines, count back from the end, and whatever is left at the start
        is the pickup.
      </>,
      <>
        {rhythm(pickup)}
        {listen([pickup, text('Ouvir', 'Listen')])}
      </>),
    step('No seu instrumento', 'On your guitar',
      <>
        Toque seis colcheias na 3ª corda solta, {n('g/4')}, com palhetada alternada, várias vezes seguidas.
        Primeiro em 3/4: conte {saidCounts(guitarThree)} e acentue os números, palhetando mais forte a cada duas
        notas. Depois em 6/8: conte {saidCounts(guitarSix)} e acentue só o 1 e o 4, a cada três notas. Com
        palhetada alternada, o 4 cai numa palhetada para cima: acentue-a mesmo assim, ou palhete
        baixo-cima-baixo, baixo-cima-baixo, recomeçando para baixo em cada tempo. As notas são as mesmas; o que muda
        é onde cai o acento, e é ele que faz o ouvinte sentir três tempos ou dois. Faça o mesmo com um acorde,
        palhetando para baixo e para cima. Ouvir marca os tempos com cliques, o 1 mais forte, e toca as colcheias
        na mesma velocidade nos dois compassos: toque junto.
      </>,
      <>
        Play six eighths on the open 3rd string, {n('g/4')}, with alternate picking, over and over. First in 3/4:
        count {saidCounts(guitarThree)} and accent the numbers, picking harder every two notes. Then in 6/8: count{' '}
        {saidCounts(guitarSix)} and accent only 1 and 4, every three notes. With alternate picking, 4 falls on an
        upstroke: accent it anyway, or pick down-up-down, down-up-down, starting each beat with a downstroke. The
        notes are the same; what changes is where the accent falls, and that is what makes a listener feel three
        beats or two. Do the same with a chord, strumming down and up. Listen marks the beats with clicks, 1 the
        loudest, and plays the eighths at the same speed in both measures: play along.
      </>,
      <>
        {/* No captions: each staff shows its own time signature, and the panel keeps room for the neck. */}
        <div className="notation-stack">{rhythm(guitarThree)}{rhythm(guitarSix)}</div>
        <Fretboard frets={5} stringLabels="name" showFretNumbers zone={FIRST_POSITION} markers={[r.marker(openG, 'g/4')]} />
        {listen([guitarThree, listenLabel('3/4')], [guitarSix, listenLabel('6/8')])}
      </>),
  ];

  return <LessonShell title={t('games.formulas-compasso')} steps={steps} onExit={onExit} onPractice={onPractice} />;
}
