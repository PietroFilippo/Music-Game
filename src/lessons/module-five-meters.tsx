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
 * meter's tempo, louder on its main beats.
 */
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
  const listen = (...lines: [RhythmLine, string][]) => (
    <div className="lesson-listen">{lines.map(([line, label]) => <HearButton key={label} {...meterSound(line)} label={label} />)}</div>
  );
  const rhythm = (line: RhythmLine, { counts = true }: { counts?: boolean } = {}) => (
    <MeasureNotation line={line} tab={false} counts={counts}
      label={`${describeLine(line, lang, { groups: line.meter === '6/8' || line.meter === '3/4' })}${counts ? ` ${text('Contagem escrita embaixo', 'Counts written below')}: ${spokenCounts(line, lang)}.` : ''}`} />
  );
  // A count line in prose, as written under the staff (the Portuguese "e" quoted), and said for screen readers.
  const saidCounts = (line: RhythmLine) => <Said text={proseCounts(countLine(line, lang), lang)} spoken={spokenCounts(line, lang)} />;
  const figures = (items: { caption: string; node: ReactNode }[]) => (
    <div className="notation-stack">
      {items.map(({ caption, node }) => <figure key={caption}>{node}<figcaption>{caption}</figcaption></figure>)}
    </div>
  );
  const listenLabel = (meter: string) => text(`Ouvir ${meter}`, `Listen: ${meter}`);

  // Step 1: the two numbers.
  const twoFour = meterLine('2/4', 'q q | h', ['c/4', 'e/4', 'g/4']);
  const threeFour = meterLine('3/4', 'q q q | hd', ['c/4', 'e/4', 'g/4', 'c/5']);
  const fourFour = meterLine('4/4', 'q q q q | w', ['c/4', 'e/4', 'g/4', 'e/4', 'c/4']);
  // Step 2: C and ¢, the same notes.
  const cutNotes = ['g/4', 'a/4', 'b/4', 'c/5', 'b/4', 'a/4', 'g/4'];
  const common = meterLine('C', 'q q h | q q h', cutNotes.slice(0, 6));
  const cut = meterLine('¢', 'q q h | q q h', cutNotes.slice(0, 6));
  // Steps 3 and 4: 6/8 in two, and told from 3/4.
  const sixEight = meterLine('6/8', '8 8 8 8 8 8 | qd qd', ['e/4', 'f/4', 'g/4', 'a/4', 'g/4', 'f/4', 'e/4', 'g/4']);
  const sixEighths = ['e/4', 'g/4', 'b/4', 'e/4', 'g/4', 'b/4'];
  const pairs = meterLine('3/4', '8 8 8 8 8 8 | q q q', [...sixEighths, 'e/4', 'g/4', 'b/4']);
  const threes = meterLine('6/8', '8 8 8 8 8 8 | qd qd', [...sixEighths, 'e/4', 'b/4']);
  const restsThreeFour = meterLine('3/4', 'q qr q | h q', ['g/4', 'a/4', 'b/4', 'g/4']);
  const restsSixEight = meterLine('6/8', 'q 8 qdr | qd 8r 8 8', ['g/4', 'a/4', 'b/4', 'a/4', 'g/4']);
  // Step 5: a pickup.
  const pickup = meterLine('3/4', 'q | h q | q q q | hd', ['d/4', 'g/4', 'g/4', 'a/4', 'b/4', 'a/4', 'g/4'], true);
  // Step 6: the same six eighths, in 3/4 and in 6/8.
  const guitarThree = meterLine('3/4', '8 8 8 8 8 8 | 8 8 8 8 8 8', Array<string>(12).fill('g/4'));
  const guitarSix = meterLine('6/8', '8 8 8 8 8 8 | 8 8 8 8 8 8', Array<string>(12).fill('g/4'));
  const [openG] = firstPositionOf('g/4');

  const steps: LessonStep[] = [
    step('Os dois números', 'The two numbers',
      <>
        A fórmula de compasso fica no começo da pauta, depois da clave. O número de cima diz quantos tempos cabem
        em cada compasso; o de baixo, qual figura vale um tempo: 4 é a semínima, 8 é a colcheia e 2 é a mínima. Em
        2/4 contam-se 2 semínimas por compasso, em 3/4 contam-se 3 e em 4/4 contam-se 4. Cada compasso começa
        com um tempo forte, o 1: o 2/4 se sente em dois ({saidCounts(twoFour)}), o 3/4 em três, como uma valsa
        ({saidCounts(threeFour)}), e o 4/4 em quatro ({saidCounts(fourFour)}). Ouvir conta um compasso de cliques
        antes, com o clique do 1 mais forte.
      </>,
      <>
        The time signature sits at the start of the staff, after the clef. The top number says how many beats fit in
        each measure; the bottom one, which value is one beat: 4 is the quarter note, 8 the eighth and 2 the half.
        2/4 counts 2 quarter notes a measure, 3/4 counts 3 and 4/4 counts 4. Every measure starts on a strong beat,
        the 1: 2/4 is felt in two ({saidCounts(twoFour)}), 3/4 in three, like a waltz ({saidCounts(threeFour)}),
        and 4/4 in four ({saidCounts(fourFour)}). Listen clicks one measure first, with a louder click on 1.
      </>,
      <>
        {figures([
          { caption: '2/4', node: rhythm(twoFour) },
          { caption: '3/4', node: rhythm(threeFour) },
          { caption: '4/4', node: rhythm(fourFour) },
        ])}
        {listen([twoFour, listenLabel('2/4')], [threeFour, listenLabel('3/4')], [fourFour, listenLabel('4/4')])}
      </>),
    step('C e C cortado', 'C and cut time',
      <>
        Um C no lugar dos números é o 4/4: quatro tempos de semínima. O C cortado por um traço, ¢, é o 2/2, também
        chamado alla breve: o compasso tem o mesmo tamanho, 4 semínimas, mas o tempo é a mínima e se conta em 2.
        Cada semínima cai num número ou no “e”: {saidCounts(cut)}, onde o C contaria {saidCounts(common)}. O C
        cortado aparece em música rápida, como marchas e muitas músicas aceleradas: dois tempos largos são mais
        fáceis de sentir do que quatro apressados. Ouça as mesmas notas nos dois: no ¢, o clique marca só os dois
        tempos, e as notas andam mais depressa.
      </>,
      <>
        A C in place of the numbers is 4/4, also called common time: four quarter-note beats. A C with a line
        through it, ¢, is 2/2, called cut time or alla breve: the measure is the same size, 4 quarter notes, but the
        beat is the half note and it is counted in 2. Each quarter note falls on a number or on the “&”:{' '}
        {saidCounts(cut)}, where C would count {saidCounts(common)}. Cut time shows up in fast music, such as
        marches and many fast tunes: two broad beats are easier to feel than four hurried ones. Hear the
        same notes in both: in ¢ the click marks only the two beats, and the notes move faster.
      </>,
      <>
        {figures([
          { caption: text('C: 4 tempos de semínima', 'C: 4 quarter-note beats'), node: rhythm(common) },
          { caption: text('¢: 2 tempos de mínima', '¢: 2 half-note beats'), node: rhythm(cut) },
        ])}
        {listen([common, listenLabel('C')], [cut, listenLabel('¢')])}
      </>),
    step('6/8: dois tempos de três', '6/8: two beats of three',
      <>
        Em 6/8 cabem 6 colcheias por compasso, contadas de 1 a 6: {saidCounts(sixEight)}. Mas elas se agrupam de
        três em três, numa barra só, e o compasso se sente em dois tempos: o 1 e o 4 são os fortes. Cada tempo é
        uma semínima pontuada, que vale três colcheias; por isso o 6/8 é um compasso composto, em que o tempo se
        divide em três, enquanto 2/4, 3/4 e 4/4 são simples, com o tempo dividido em dois. Em Ouvir, o clique
        marca as seis colcheias, mais forte no 1 e no 4.
      </>,
      <>
        6/8 holds 6 eighths a measure, counted 1 to 6: {saidCounts(sixEight)}. But they group in threes, under one
        beam, and the measure is felt in two beats: 1 and 4 are the strong ones. Each beat is a dotted quarter,
        worth three eighths; that makes 6/8 a compound meter, whose beat splits in three, while 2/4, 3/4 and 4/4 are
        simple meters, whose beat splits in two. In Listen, the click marks all six eighths, louder on 1 and 4.
      </>,
      <>
        {rhythm(sixEight)}
        {listen([sixEight, listenLabel('6/8')])}
      </>),
    step('3/4 ou 6/8?', '3/4 or 6/8?',
      <>
        Um compasso de 3/4 e um de 6/8 têm o mesmo tamanho: seis colcheias. O que muda é o agrupamento. Em 3/4 há
        três tempos de duas colcheias, e as barras de ligação vêm em pares ({saidCounts(pairs)}); em 6/8 há dois
        tempos de três, e as barras unem três colcheias ({saidCounts(threes)}). As pausas também mostram o tempo:
        em 3/4 um tempo em silêncio é uma pausa de semínima; em 6/8 é uma pausa de semínima pontuada, e o silêncio
        dentro de um tempo se escreve com pausas de colcheia, nunca com pausa de semínima. Nas linhas de baixo,{' '}
        {saidCounts(restsThreeFour)} em 3/4 e {saidCounts(restsSixEight)} em 6/8.
      </>,
      <>
        A measure of 3/4 and one of 6/8 are the same size: six eighths. What changes is the grouping. 3/4 has three
        beats of two eighths, and the beams come in pairs ({saidCounts(pairs)}); 6/8 has two beats of three, and the
        beams join three eighths ({saidCounts(threes)}). Rests show the beat too: in 3/4 a silent beat is a quarter
        rest; in 6/8 it is a dotted quarter rest, and silence inside a beat is written with eighth rests, never a
        quarter rest. In the lines below, {saidCounts(restsThreeFour)} in 3/4 and {saidCounts(restsSixEight)} in
        6/8.
      </>,
      <>
        {figures([
          { caption: text('3/4: pares', '3/4: pairs'), node: rhythm(pairs) },
          { caption: text('6/8: grupos de três', '6/8: groups of three'), node: rhythm(threes) },
          { caption: text('3/4: pausa de semínima', '3/4: a quarter rest'), node: rhythm(restsThreeFour) },
          { caption: text('6/8: pausa de semínima pontuada', '6/8: a dotted quarter rest'), node: rhythm(restsSixEight) },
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
        Toque doze colcheias na 3ª corda solta, {n('g/4')}, com palhetada alternada, duas vezes. Primeiro em 3/4:
        conte {saidCounts(guitarThree)} e acentue os números, palhetando mais forte a cada duas notas. Depois em
        6/8: conte {saidCounts(guitarSix)} e acentue só o 1 e o 4, a cada três notas. As notas são as mesmas; o que
        muda é onde cai o acento, e é ele que faz o ouvinte sentir três tempos ou dois. Faça o mesmo com um acorde,
        tocando as batidas para baixo e para cima, e confira com Ouvir.
      </>,
      <>
        Play twelve eighths on the open 3rd string, {n('g/4')}, with alternate picking, twice. First in 3/4: count{' '}
        {saidCounts(guitarThree)} and accent the numbers, picking harder every two notes. Then in 6/8: count{' '}
        {saidCounts(guitarSix)} and accent only 1 and 4, every three notes. The notes are the same; what changes is
        where the accent falls, and that is what makes a listener feel three beats or two. Do the same with a chord,
        strumming down and up, and check yourself with Listen.
      </>,
      <>
        {figures([
          { caption: '3/4', node: rhythm(guitarThree, { counts: true }) },
          { caption: '6/8', node: rhythm(guitarSix, { counts: true }) },
        ])}
        <Fretboard frets={5} stringLabels="name" showFretNumbers zone={FIRST_POSITION} markers={[r.marker(openG, 'g/4')]} />
        {listen([guitarThree, listenLabel('3/4')], [guitarSix, listenLabel('6/8')])}
      </>),
  ];

  return <LessonShell title={t('games.formulas-compasso')} steps={steps} onExit={onExit} onPractice={onPractice} />;
}
