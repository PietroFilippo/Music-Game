import type { ComponentProps, ReactNode } from 'react';
import { Fretboard, type FretMarker, type MarkerTone } from '../components/Fretboard';
import { HearButton } from '../components/HearButton';
import { LessonShell, type LessonStep } from '../components/LessonShell';
import { MeasureNotation } from '../components/MeasureNotation';
import { Said } from '../components/Said';
import { Staff } from '../components/Staff';
import { StaffDiagram } from '../components/StaffDiagram';
import { createCopy } from '../games/fretboard/model';
import {
  FIRST_POSITION, firstPositionOf, octaveShift, parseVexKey, placesOf, readingCopy,
} from '../games/module-five/common';
import { FIRST_POSITION_NOTES, phraseNotes } from '../games/module-five/first-position';
import { HIGH_NATURALS } from '../games/module-five/high-notes';
import { LOW_NATURALS } from '../games/module-five/low-notes';
import type { ModuleFiveId } from '../games/module-five/questions';
import { restLine, restSound } from '../games/module-five/rests';
import { measureSound } from '../games/module-two/reading';
import { useI18n } from '../hooks/useI18n';
import { GUITAR_WRITTEN_OFFSET, soundingMidi, vexKeyToMidi, type FretPosition } from '../music/guitar';
import type { LetterNote } from '../music/notes';
import { beatsText, valueName } from '../music/rhythm';
import { describeLine, describeRest, describeStaffNote } from '../music/staff-place';
import { countLine, proseCounts, spokenCounts, type Duration, type RhythmLine } from '../music/timing';
import { useSettings } from '../SettingsContext';
import type { LessonProps } from './index';
import { CountingLesson, type CountingLessonId } from './module-five-counting';
import { FifthPositionLesson } from './module-five-fifth';
import { KeyLesson, type KeyLessonId } from './module-five-keys';
import { MeterLesson } from './module-five-meters';

// Two staves side by side, even on phones.
const PAIR = { width: 160, height: 140 };

// Sounding pitches of written notes: the guitar sounds an octave below the staff.
const sounding = (keys: string[]) => keys.map(key => vexKeyToMidi(key) - GUITAR_WRITTEN_OFFSET);

/** Module 5's topics whose lessons are in this file. */
type ReadingLessonId = Exclude<ModuleFiveId, CountingLessonId | KeyLessonId | 'formulas-compasso' | 'quinta-posicao'>;

export function ModuleFiveLesson(props: LessonProps & { id: ModuleFiveId }) {
  const { id } = props;
  // The counting topics (eighths, dots and ties), time signatures, the key topics and fifth position have files of their own.
  if (id === 'formulas-compasso') return <MeterLesson {...props} />;
  if (id === 'armaduras' || id === 'acidentes-compasso') return <KeyLesson {...props} id={id} />;
  if (id === 'quinta-posicao') return <FifthPositionLesson {...props} />;
  return isCounting(id) ? <CountingLesson {...props} id={id} /> : <ReadingLesson {...props} id={id as ReadingLessonId} />;
}

const COUNTING: readonly string[] = ['colcheias', 'ponto-ligadura'] satisfies CountingLessonId[];
const isCounting = (id: ModuleFiveId): id is ModuleFiveId & CountingLessonId => COUNTING.includes(id);

function ReadingLesson({ id, onExit, onPractice }: LessonProps & { id: ReadingLessonId }) {
  const { t, lang } = useI18n();
  const { settings } = useSettings();
  const text = <T,>(pt: T, en: T): T => (lang === 'pt' ? pt : en);
  // A step's text may hold a count line, written for the eye and said for screen readers.
  const step = (ptTitle: string, enTitle: string, pt: ReactNode, en: ReactNode, visual: ReactNode): LessonStep => ({
    title: text(ptTitle, enTitle),
    body: <p className="lesson-copy">{text(pt, en)}</p>,
    visual,
  });
  const c = createCopy(lang, settings.notation);
  const r = readingCopy(c);
  // A written note's name with its octave, e.g. "C4" or "Dó4".
  const n = r.named;
  const letter = (l: LetterNote) => c.name(l);
  const letters = (ls: string) => r.list([...ls].map(l => letter(l as LetterNote)));
  // In a title: "C, A, F" or "Dó, Lá, Fá".
  const titleLetters = (ls: string) => [...ls].map(l => letter(l as LetterNote)).join(', ');
  const where = c.where;
  const firstPlace = (key: string) => where(firstPositionOf(key)[0]);
  // A diagram label: the short name and octave, e.g. "C4" or "Dó4".
  const label = (key: string) => {
    const { octave, ...note } = parseVexKey(key);
    return `${c.shortSpelled(note)}${octave}`;
  };
  const diagram = (keys: string[], highlight: (key: string) => boolean = () => false) =>
    keys.map(vexKey => ({ vexKey, label: label(vexKey), highlight: highlight(vexKey) }));
  const at = (p: FretPosition, key: string, tone: MarkerTone = 'accent'): FretMarker => r.marker(p, key, tone);
  const firstAt = (key: string, tone: MarkerTone = 'accent') => at(firstPositionOf(key)[0], key, tone);
  const listen = (...buttons: ComponentProps<typeof HearButton>[]) =>
    <div className="lesson-listen">{buttons.map((b, i) => <HearButton key={i} {...b} />)}</div>;
  const route = (keys: string[]) => phraseNotes(keys).map(note => where(note.position)).join(' – ');
  const measureLabel = text('Compasso em 4/4 só na pauta, sem tablatura', '4/4 measure on the staff alone, without tab');

  // Topic 1: low notes.
  const lowDown = [...LOW_NATURALS].reverse();
  const lowLines = ['c/4', 'a/3', 'f/3'];
  const lowPhrase = ['c/4', 'b/3', 'a/3', 'e/3'];
  const threeEs = ['e/3', 'e/4', 'e/5'];

  // Topic 2: first position.
  const naturalsOn = (string: number) => FIRST_POSITION_NOTES.flatMap(key => firstPositionOf(key)
    .filter(p => p.string === string && !parseVexKey(key).accidental).map(p => ({ p, key })));
  const stringMap = [5, 4, 3, 2, 1, 0].map(string => {
    const notes = naturalsOn(string);
    const names = r.list(notes.map(({ key }) => letter(parseVexKey(key).letter)));
    const frets = notes.map(({ p }) => p.fret).join(', ');
    return text(`na ${string + 1}ª corda: ${names} (casas ${frets})`, `on string ${string + 1}: ${names} (frets ${frets})`);
  }).join('; ');
  const firstPositionMap = FIRST_POSITION_NOTES.flatMap(key => firstPositionOf(key)
    .map(p => at(p, key, parseVexKey(key).accidental ? 'quiet' : 'accent')));
  const positionPhrase = ['d/4', 'f#/4', 'a/4', 'd/5'];
  const cMajor = ['c/4', 'd/4', 'e/4', 'f/4', 'g/4', 'a/4', 'b/4', 'c/5'];
  const top = FIRST_POSITION_NOTES[FIRST_POSITION_NOTES.length - 1];

  // Topic 9: high notes.
  const highLines = ['a/5', 'c/6', 'e/6'];
  // Every place of the high notes on frets 0–12: string 1 lit, the other strings plain.
  const highMap = HIGH_NATURALS.flatMap(key => placesOf(key).map(p => at(p, key, p.string === 0 ? 'accent' : 'plain')));
  const fretsOnFirst = HIGH_NATURALS.map(key => `${n(key)} ${text('na casa', 'at fret')} ${placesOf(key).find(p => p.string === 0)!.fret}`);
  const elsewhere = HIGH_NATURALS.filter(key => placesOf(key).some(p => p.string > 0))
    .map(key => `${n(key)}: ${r.places(placesOf(key).filter(p => p.string > 0))}`);
  const firstStringOnly = HIGH_NATURALS.filter(key => placesOf(key).every(p => p.string === 0));
  const [g5] = firstPositionOf('g/5');
  const ottavaWritten = 'c/5';
  const ottavaPlayed = octaveShift(ottavaWritten, 1);
  // A passage under one 8va bracket, then "loco": written C5 D5 E5 | C5, played C6 D6 E6 | C5.
  const passage = ['c/5', 'd/5', 'e/5', 'c/5'];
  const passagePlayed = [...passage.slice(0, 3).map(key => octaveShift(key, 1)), passage[3]];
  const pair = (items: { caption: string; node: ReactNode }[], className = '') => (
    <div className={`notation-pair${className ? ` ${className}` : ''}`}>
      {items.map(({ caption, node }) => <figure key={caption}>{node}<figcaption>{caption}</figcaption></figure>)}
    </div>
  );

  // Topic 3: rests. Every line is 4/4 in first position; Listen plays it in rhythm with a click on each beat.
  const counted = (line: RhythmLine) => countLine(line, lang);
  const rhythm = (line: RhythmLine, { counts = true, width }: { counts?: boolean; width?: number } = {}) => (
    <MeasureNotation line={line} tab={false} counts={counts} width={width}
      label={`${describeLine(line, lang)}${counts ? ` ${text('Contagem escrita embaixo', 'Counts written below')}: ${spokenCounts(line, lang)}.` : ''}`} />
  );
  // A count line in prose: written as under the staff (the Portuguese "e" quoted, so it does not read as
  // the word "e"), and said with its silent beats named, as screen readers skip parentheses.
  const saidCounts = (counts: string | RhythmLine) => (
    <Said text={proseCounts(typeof counts === 'string' ? counts : counted(counts), lang)} spoken={spokenCounts(counts, lang)} />
  );
  const restName = (duration: Duration) => valueName({ duration, rest: true }, lang);
  const firstLine = restLine('q qr h', ['c/4', 'e/4']);
  // The four rests, each on a small staff named underneath in page text: the whole and half rest first,
  // with every line numbered (two numbers alone would read as a time signature), then the quarter and eighth rest.
  const restFigure = (duration: 'w' | 'h' | 'q' | '8', vexKey: string) => {
    const name = restName(duration);
    const shape = describeRest(duration, lang);
    const numbered = duration === 'w' || duration === 'h';
    return (
      <figure>
        <StaffDiagram width={numbered ? 118 : 100} height={74} staveY={-18} centered numberLines={numbered}
          notes={[{ vexKey, duration: `${duration}r` }]} label={`${shape.charAt(0).toUpperCase()}${shape.slice(1)}`} />
        <figcaption>
          <strong>{`${name.charAt(0).toUpperCase()}${name.slice(1)}`}</strong>
          <span>{beatsText({ w: 4, h: 2, q: 1, '8': 0.5 }[duration], lang)}</span>
        </figcaption>
      </figure>
    );
  };
  const restChart = (
    <div className="rest-chart" role="group" aria-label={text('As quatro pausas', 'The four rests')}>
      {restFigure('w', 'd/5')}
      {restFigure('h', 'b/4')}
      {restFigure('q', 'b/4')}
      {restFigure('8', 'b/4')}
    </div>
  );
  const acrossMiddle = restLine('q hr q', ['e/4', 'g/4']);
  const twoQuarters = restLine('q qr qr q', ['e/4', 'g/4']);
  const countingLine = restLine('qr q h | q 8 8r hr', ['d/4', 'f/4', 'a/4', 'g/4']);
  const stopLine = restLine('q qr q qr', ['c/4', 'g/4']);
  const [fretted] = firstPositionOf('c/4');
  const [open] = firstPositionOf('g/4');
  const exercise = restLine('q qr h | 8 8r q hr', ['c/4', 'e/4', 'g/4', 'e/4']);
  const exerciseKeys = ['c/4', 'e/4', 'g/4', 'e/4'];

  const lessons: Record<ReadingLessonId, LessonStep[]> = {
    'notas-graves': [
      step('Por que linhas suplementares', 'Why ledger lines',
        `A pauta tem só cinco linhas, mas a guitarra desce mais. ${n('e/3')} (${firstPlace('e/3')}) e ${n('a/3')} (${firstPlace('a/3')}) precisam de linhas suplementares: linhas curtas, um pouco mais largas que a cabeça da nota, que continuam a pauta para baixo, com linhas e espaços alternados como dentro dela. ${n('a/3')} fica na 2ª linha suplementar; ${n('e/3')}, no espaço abaixo da 3ª. ${n('d/4')} (${firstPlace('d/4')}) fica logo abaixo da pauta, sem nenhuma linha suplementar.`,
        `The staff has only five lines, but the guitar goes lower. ${n('e/3')} (${firstPlace('e/3')}) and ${n('a/3')} (${firstPlace('a/3')}) need ledger lines: short lines, a little wider than the notehead, that extend the staff downward, alternating lines and spaces just as inside it. ${n('a/3')} sits on the 2nd ledger line; ${n('e/3')} hangs below the 3rd. ${n('d/4')} (${firstPlace('d/4')}) hangs just below the staff, with no ledger line.`,
        <>
          <StaffDiagram clef="treble" width={420} height={185} notes={diagram(['e/4', 'd/4', 'a/3', 'e/3'], key => key !== 'e/4')} />
          {listen({ notes: sounding(['e/3', 'a/3', 'd/4']) })}
        </>),
      step(`Linhas suplementares: ${titleLetters('CAF')}`, `Ledger lines: ${titleLetters('CAF')}`,
        `Comece no ${letter('E')} da 1ª linha e desça uma nota por vez, alternando espaço e linha: ${letter('D')} fica no espaço logo abaixo da pauta; ${letter('C')}, na 1ª linha suplementar; ${letter('B')}, no espaço seguinte; ${letter('A')}, na 2ª linha suplementar; ${letter('G')}, no espaço abaixo dela; ${letter('F')}, na 3ª linha suplementar; e ${letter('E')}, no espaço abaixo dela. Decore só as linhas suplementares, de cima para baixo: ${letters('CAF')}. Os espaços, de cima para baixo, são ${letters('DBGE')}: um logo abaixo da pauta e um abaixo de cada linha suplementar.`,
        `Start from ${letter('E')} on the bottom line and step down one note at a time, alternating space and line: ${letter('D')} sits in the space just below the staff; ${letter('C')} on the 1st ledger line; ${letter('B')} in the next space; ${letter('A')} on the 2nd ledger line; ${letter('G')} in the space below it; ${letter('F')} on the 3rd ledger line; and ${letter('E')} in the space below that. Memorize just the ledger lines, top to bottom: ${letters('CAF')}. The spaces, top to bottom, are ${letters('DBGE')}: one just below the staff and one below each ledger line.`,
        <>
          <StaffDiagram clef="treble" width={480} height={185} notes={diagram(lowDown, key => lowLines.includes(key))} />
          {listen({ notes: sounding(lowDown), spacing: 0.45 })}
        </>),
      step('Referências no braço', 'Landmarks on the neck',
        `Ligue cada nota a um lugar no braço. ${n('d/4')} é a ${firstPlace('d/4')}; ${n('c/4')}, a ${firstPlace('c/4')}; ${n('a/3')}, a ${firstPlace('a/3')}; ${n('f/3')}, a ${firstPlace('f/3')}; e ${n('e/3')}, a ${firstPlace('e/3')}. As outras ficam entre elas: ${n('b/3')} na ${firstPlace('b/3')} e ${n('g/3')} na ${firstPlace('g/3')}. Todas estão na primeira posição: a mão no começo do braço, nas casas 0 a 4, com um dedo por casa (o indicador na casa 1).`,
        `Tie each note to a place on the neck. ${n('d/4')} is ${firstPlace('d/4')}; ${n('c/4')} is ${firstPlace('c/4')}; ${n('a/3')} is ${firstPlace('a/3')}; ${n('f/3')} is ${firstPlace('f/3')}; and ${n('e/3')} is ${firstPlace('e/3')}. The others sit between them: ${n('b/3')} at ${firstPlace('b/3')} and ${n('g/3')} at ${firstPlace('g/3')}. All of them are in first position: the hand at the headstock end of the neck, over frets 0–4, one finger per fret (the index finger on fret 1).`,
        <>
          <Fretboard frets={5} stringLabels="name" showFretNumbers zone={FIRST_POSITION}
            markers={LOW_NATURALS.map(key => firstAt(key, ['b/3', 'g/3'].includes(key) ? 'plain' : 'accent'))} />
          {listen({ notes: sounding(lowDown), spacing: 0.45 })}
        </>),
      step('A mesma nota em três oitavas', 'The same note in three octaves',
        `Na guitarra, a mesma nota aparece em várias alturas, e cada uma tem o seu lugar na pauta. ${n('e/3')} fica ${r.place('e/3')} (${firstPlace('e/3')}); ${n('e/4')}, ${r.place('e/4')} (${firstPlace('e/4')}); ${n('e/5')}, ${r.place('e/5')} (${firstPlace('e/5')}). Antes de procurar a casa, leia em qual oitava a nota está.`,
        `On the guitar the same letter comes in several octaves, and each one has its own place on the staff. ${n('e/3')} sits ${r.place('e/3')} (${firstPlace('e/3')}); ${n('e/4')} ${r.place('e/4')} (${firstPlace('e/4')}); ${n('e/5')} ${r.place('e/5')} (${firstPlace('e/5')}). Before you look for the fret, read which octave the note is in.`,
        <>
          <StaffDiagram clef="treble" width={420} height={185} notes={diagram(threeEs, () => true)} />
          <Fretboard frets={5} stringLabels="name" showFretNumbers markers={threeEs.map(key => firstAt(key))} />
          {listen({ notes: sounding(threeEs) })}
        </>),
      step('Leia uma frase grave', 'Read a low phrase',
        `Leia nota por nota a partir de uma referência: ${n('c/4')} na 1ª linha suplementar, ${n('b/3')} no espaço abaixo, ${n('a/3')} na 2ª linha suplementar e ${n('e/3')} no espaço abaixo da 3ª. São quatro semínimas, uma por tempo. No braço: ${route(lowPhrase)}.`,
        `Read note by note from a landmark: ${n('c/4')} on the 1st ledger line, ${n('b/3')} in the space below it, ${n('a/3')} on the 2nd ledger line and ${n('e/3')} in the space below the 3rd. These are four quarter notes, one per beat. On the neck: ${route(lowPhrase)}.`,
        <>
          <MeasureNotation notes={phraseNotes(lowPhrase)} label={measureLabel} tab={false} />
          <Fretboard frets={5} stringLabels="name" showFretNumbers markers={lowPhrase.map(key => firstAt(key))} />
          {listen(measureSound(phraseNotes(lowPhrase)))}
        </>),
      step('No seu instrumento', 'On your guitar',
        `Toque devagar de ${n('e/3')} (${firstPlace('e/3')}) até ${n('d/4')} (${firstPlace('d/4')}), dizendo o nome de cada nota e onde ela fica na pauta: “${letter('E')}, abaixo da 3ª linha suplementar; ${letter('F')}, na 3ª linha suplementar…”. Depois desça de volta. Por fim, toque ${n('e/3')}, ${n('e/4')} e ${n('e/5')} em seguida e diga a oitava de cada um.`,
        `Slowly play from ${n('e/3')} (${firstPlace('e/3')}) up to ${n('d/4')} (${firstPlace('d/4')}), saying each note's name and where it sits on the staff: “${letter('E')}, below the 3rd ledger line; ${letter('F')}, on the 3rd ledger line…”. Then come back down. Finally, play ${n('e/3')}, ${n('e/4')} and ${n('e/5')} in a row and name the octave of each.`,
        <>
          <StaffDiagram clef="treble" width={480} height={185} notes={diagram(LOW_NATURALS)} />
          {listen({ notes: sounding(LOW_NATURALS), spacing: 0.45 })}
        </>),
    ],
    'primeira-posicao': [
      step('Um dedo por casa', 'One finger per fret',
        'Na primeira posição, o indicador fica na casa 1, o médio na 2, o anelar na 3 e o mínimo na 4. As cordas soltas completam a região: casas 0 a 4. A mão não precisa se mover: leia a nota, ache a casa, e o número da casa é o número do dedo.',
        'In first position the index finger sits at fret 1, the middle finger at fret 2, the ring finger at 3 and the little finger at 4. The open strings complete the area: frets 0–4. The hand does not need to move: read the note, find the fret, and the fret number is the finger number.',
        <Fretboard frets={5} stringLabels="name" showFretNumbers zone={FIRST_POSITION}
          markers={[1, 2, 3, 4].map(fret => ({ string: 5, fret, label: String(fret), tone: 'accent' as MarkerTone }))} />),
      step('O mapa, corda por corda', 'The map, string by string',
        `As notas naturais da primeira posição: ${stringMap}. As casas entre elas são sustenidos e bemóis, tocados pelo dedo da casa, como qualquer outra nota.`,
        `The natural notes of first position: ${stringMap}. The frets between them are sharps and flats, played by that fret's finger like any other note.`,
        <Fretboard frets={5} stringLabels="name" showFretNumbers zone={FIRST_POSITION} markers={firstPositionMap} />),
      step('Mais de duas oitavas sem mover a mão', 'Over two octaves without moving',
        `A primeira posição vai de ${n('e/3')}, a ${firstPlace('e/3')}, até ${n(top)}, a ${firstPlace(top)}. Na pauta, isso cobre as três linhas suplementares de baixo, a pauta inteira e o espaço logo acima dela. Quase toda melodia nessa região pode ser lida sem deslocar a mão.`,
        `First position runs from ${n('e/3')}, ${firstPlace('e/3')}, up to ${n(top)}, ${firstPlace(top)}. On the staff that covers the three ledger lines below, the whole staff and the space just above it. Almost any melody in that range can be read without shifting the hand.`,
        <>
          <StaffDiagram clef="treble" width={420} height={185} notes={diagram(['e/3', 'e/4', 'e/5', top], key => key === 'e/3' || key === top)} />
          {listen({ notes: sounding(['e/3', 'e/4', 'e/5', top]) })}
        </>),
      step(`${n('b/4')} em dois lugares`, `${n('b/4')} in two places`,
        `Na afinação padrão, a 2ª corda é afinada quatro casas acima da 3ª (uma terça maior), e não cinco como as outras. Por isso ${n('b/4')}, na 3ª linha, aparece duas vezes na primeira posição: ${r.or(firstPositionOf('b/4').map(where))} (dedo 4). As duas estão certas; escolha a que deixa a frase mais confortável.`,
        `In standard tuning, string 2 is tuned four frets above string 3 (a major third), not five like the others. That is why ${n('b/4')}, on the 3rd line, appears twice in first position: ${r.or(firstPositionOf('b/4').map(where))} (finger 4). Both are right; choose the one that makes the phrase more comfortable.`,
        <>
          <StaffDiagram clef="treble" width={260} notes={diagram(['b/4'], () => true)} />
          <Fretboard frets={5} stringLabels="name" showFretNumbers zone={FIRST_POSITION} markers={firstPositionOf('b/4').map(p => at(p, 'b/4'))} />
          {listen({ notes: firstPositionOf('b/4').map(soundingMidi) })}
        </>),
      step('Uma frase lida em posição', 'A phrase read in position',
        `Leia esta frase sem tablatura: ${positionPhrase.map(n).join(' – ')}. Cada nota tem um lugar na primeira posição, então a mão fica parada: ${route(positionPhrase)}. Toque cada uma com o dedo da sua casa.`,
        `Read this phrase without tab: ${positionPhrase.map(n).join(' – ')}. Every note has a place in first position, so the hand stays put: ${route(positionPhrase)}. Play each one with its fret's finger.`,
        <>
          <MeasureNotation notes={phraseNotes(positionPhrase)} label={measureLabel} tab={false} />
          <Fretboard frets={5} stringLabels="name" showFretNumbers zone={FIRST_POSITION} markers={positionPhrase.map(key => firstAt(key))} />
          {listen(measureSound(phraseNotes(positionPhrase)))}
        </>),
      step('No seu instrumento', 'On your guitar',
        `Ponha o indicador na casa 1 e deixe cada dedo sobre a sua casa. Toque a escala de ${letter('C')} maior na primeira posição, de ${n('c/4')} (${firstPlace('c/4')}) até ${n('c/5')} (${firstPlace('c/5')}), dizendo o nome de cada nota, e volte. Depois toque todas as notas naturais de ${n('e/3')} a ${n('g/5')} e volte. Por fim, leia a frase do passo anterior sem olhar para a mão.`,
        `Put your index finger at fret 1 and keep each finger over its fret. Play the ${letter('C')} major scale in first position, from ${n('c/4')} (${firstPlace('c/4')}) to ${n('c/5')} (${firstPlace('c/5')}), naming each note, and come back down. Then play every natural note from ${n('e/3')} to ${n('g/5')} and back. Finally, read the phrase from the previous step without looking at your hand.`,
        <>
          <Fretboard frets={5} stringLabels="name" showFretNumbers zone={FIRST_POSITION} markers={cMajor.map(key => firstAt(key))} />
          {listen({ notes: sounding(cMajor), spacing: 0.4 })}
        </>),
    ],
    pausas: [
      step('O que é uma pausa', 'What a rest is',
        `Uma pausa é um silêncio com duração: ocupa tempos do compasso como uma nota, só que sem som. Ela é contada como uma nota. Neste compasso, a semínima soa no tempo 1, a ${restName('q')} deixa o tempo 2 em silêncio e a mínima soa nos tempos 3 e 4. Ouvir conta um compasso de cliques e toca o compasso no ritmo, com um clique suave em cada tempo, inclusive nos tempos em silêncio.`,
        `A rest is silence with a length: it takes beats of the measure just like a note, only without sound, and it is counted like a note. In this measure the quarter note sounds on beat 1, the ${restName('q')} keeps beat 2 silent, and the half note sounds on beats 3 and 4. Listen clicks one measure to count you in, then plays the measure in rhythm with a soft click on every beat, the silent ones too.`,
        <>
          {rhythm(firstLine)}
          {listen(restSound(firstLine))}
        </>),
      step('As quatro pausas', 'The four rests',
        `Cada figura tem a sua pausa, com o mesmo valor. Em 4/4: a ${restName('w')} vale 4 tempos; a ${restName('h')}, 2; a ${restName('q')}, 1; e a ${restName('8')}, meio tempo. As duas primeiras são pequenos blocos: a de semibreve fica pendurada na 4ª linha, e a de mínima, sentada sobre a 3ª. Para lembrar: a semibreve vale mais, pesa mais e fica pendurada; a mínima vale a metade e senta na linha como um chapéu. A ${restName('w')} também marca um compasso inteiro de silêncio, em qualquer fórmula de compasso, mesmo quando ele não tem 4 tempos.`,
        `Each value has its own rest, worth the same. In 4/4 the ${restName('w')} lasts 4 beats; the ${restName('h')}, 2; the ${restName('q')}, 1; and the ${restName('8')}, half a beat. The first two are small blocks: the whole rest hangs from the 4th line, and the half rest sits on the 3rd. To remember: the whole rest is worth more, so it is heavier and hangs; the half rest is worth half, so it sits on the line like a hat. The ${restName('w')} also marks a whole measure of silence in any time signature, even when the measure does not have 4 beats.`,
        restChart),
      step('As pausas seguem os tempos', 'Rests follow the beats',
        `As pausas são escritas de modo que os tempos fiquem à vista. Em 4/4, o meio do compasso, entre o tempo 2 e o 3, precisa aparecer: um silêncio nos tempos 2 e 3 se escreve com duas pausas de semínima, e não com uma ${restName('h')} atravessando o meio. Nos tempos 1 e 2, ou 3 e 4, use uma só ${restName('h')}. E um compasso inteiro de silêncio leva uma só ${restName('w')}. A contagem é a mesma; a escrita certa deixa você ver onde cada tempo começa. Uma nota pode atravessar o meio do compasso (como a mínima em “semínima, mínima, semínima”); uma pausa, não.`,
        `Rests are written so the beats stay in sight. In 4/4 the middle of the measure, between beats 2 and 3, must show: silence on beats 2 and 3 is written as two quarter rests, not as one ${restName('h')} across the middle. On beats 1 and 2, or 3 and 4, use a single ${restName('h')}. And a whole measure of silence takes a single ${restName('w')}. The count is the same; the right spelling lets you see where each beat begins. A note may cross the middle of the measure (like the half note in “quarter, half, quarter”); a rest may not.`,
        pair([
          { caption: text('Evite', 'Avoid'), node: rhythm(acrossMiddle, { width: 300 }) },
          { caption: text('Escreva assim', 'Write it like this'), node: rhythm(twoQuarters, { width: 300 }) },
        ])),
      step('Conte as pausas', 'Count through the rests',
        <>
          Conte em voz alta todos os tempos, inclusive os das pausas. Aqui os tempos em silêncio aparecem entre
          parênteses: {saidCounts(countingLine)}. Diga esses tempos baixinho, ou só na cabeça, mas sem pular
          nenhum: assim a nota seguinte entra no tempo certo. A {restName('8')} dura meio tempo, o “e” depois do
          número: {saidCounts('2 (e)')}. Ouvir conta um compasso de cliques antes de começar e segue com um clique em
          cada tempo; o clique do primeiro tempo é um pouco mais forte e mais agudo.
        </>,
        <>
          Count every beat out loud, the rests’ beats too. Here the count shows the silent beats in
          parentheses: {saidCounts(countingLine)}. Say those beats quietly, or just in your head, but never
          skip one: that way the next note comes in on time. The {restName('8')} lasts half a beat, the {'“&”'} after the
          number: {saidCounts('2 (&)')}. Listen clicks one measure to count you in, then a click on every beat; the
          click on beat 1 is a little louder and higher.
        </>,
        <>
          {rhythm(countingLine)}
          {listen(restSound(countingLine))}
        </>),
      step('Na guitarra, a pausa é parar o som', 'On the guitar, a rest means stopping the sound',
        `A corda continua soando depois de tocada; a pausa só acontece se você parar o som. Numa nota presa, como ${n('c/4')} (${where(fretted)}), alivie a pressão do dedo sem tirá-lo da corda: ela para de vibrar e o dedo continua no lugar para a próxima nota. Se você levantar o dedo, a corda continua soando, agora como corda solta. Numa corda solta, como ${n('g/4')} (${where(open)}), encoste nela um dedo livre da mão que pressiona as cordas, ou a lateral da mão que palheta. Pare o som bem no tempo da pausa, nem antes nem depois.`,
        `A string keeps ringing after you pick it; a rest only happens if you stop the sound. On a fretted note, such as ${n('c/4')} (${where(fretted)}), ease the finger’s pressure without lifting it off the string: the string stops, and the finger stays in place for the next note. If you lift the finger, the string keeps ringing, now as an open string. On an open string, such as ${n('g/4')} (${where(open)}), touch it with a free finger of your fretting hand, or with the side of your picking hand. Stop the sound right on the rest’s beat, not before or after.`,
        <>
          {rhythm(stopLine)}
          <Fretboard frets={5} stringLabels="name" showFretNumbers zone={FIRST_POSITION} markers={[at(fretted, 'c/4'), at(open, 'g/4')]} />
          {listen(restSound(stopLine))}
        </>),
      step('No seu instrumento', 'On your guitar',
        <>
          Leia esta linha de dois compassos na primeira posição: {route(exerciseKeys)}. Conte “1, 2, 3, 4” antes de
          começar e mantenha a contagem até o fim: {saidCounts(exercise)}. Pare o som em cada pausa, como no
          passo anterior. E ao passar para outra corda, pare a que você deixa: depois de {n('e/4')} na 4ª corda,
          alivie o dedo 2 ao tocar {n('g/4')} solto, senão {n('e/4')} continua soando por baixo; o dedo, ainda
          encostado, abafa a 4ª corda. Toque três vezes, depois use Ouvir para conferir o ritmo: ele também conta um
          compasso antes de começar, e o clique marca cada tempo.
        </>,
        <>
          Read this two-measure line in first position: {route(exerciseKeys)}. Count “1, 2, 3, 4” before you start
          and keep counting to the end: {saidCounts(exercise)}. Stop the sound at each rest, as in the
          previous step. And when you move to another string, stop the one you leave: after {n('e/4')} on string 4,
          ease finger 2 as you pick the open {n('g/4')}, or {n('e/4')} keeps ringing under it; the finger, still
          touching, damps string 4. Play it three times, then use Listen to check the rhythm: it also counts one
          measure in, and the click marks every beat.
        </>,
        <>
          {rhythm(exercise, { counts: false })}
          <Fretboard frets={5} stringLabels="name" showFretNumbers zone={FIRST_POSITION} markers={[...new Set(exerciseKeys)].map(key => firstAt(key))} />
          {listen(restSound(exercise))}
        </>),
    ],
    'notas-agudas': [
      step(`Acima da pauta: ${titleLetters('ACE')}`, `Above the staff: ${titleLetters('ACE')}`,
        `Suba a partir do ${letter('F')} da 5ª linha: ${n('g/5')} fica no espaço logo acima da pauta; depois vêm as linhas suplementares ${n('a/5')} (1ª), ${n('c/6')} (2ª) e ${n('e/6')} (3ª), com ${n('b/5')} e ${n('d/6')} nos espaços entre elas. Decore as linhas suplementares de baixo para cima: ${letters('ACE')}.`,
        `Count up from ${letter('F')} on the top line: ${n('g/5')} sits in the space just above the staff; then come the ledger lines ${n('a/5')} (1st), ${n('c/6')} (2nd) and ${n('e/6')} (3rd), with ${n('b/5')} and ${n('d/6')} in the spaces between them. Memorize the ledger lines from the bottom up: ${letters('ACE')}.`,
        <>
          <StaffDiagram clef="treble" width={440} notes={diagram(HIGH_NATURALS, key => highLines.includes(key))} />
          {listen({ notes: sounding(HIGH_NATURALS), spacing: 0.45 })}
        </>),
      step('Onde ficam no braço', 'Where they lie on the neck',
        `${n('g/5')}, no espaço logo acima da pauta, ainda está na primeira posição: ${where(g5)}, dedo ${g5.fret}. A partir de ${n('a/5')}, as notas saem da primeira posição. Na 1ª corda: ${r.list(fretsOnFirst)}. Guarde três referências: ${n('a/5')} na casa 5, ${n('c/6')} na 8 e ${n('e/6')} na 12, a oitava da corda solta. Nas casas 0 a 12, algumas também estão em outras cordas (${elsewhere.join('; ')}); ${r.list(firstStringOnly.map(n))} só estão na 1ª corda.`,
        `${n('g/5')}, in the space just above the staff, is still in first position: ${where(g5)}, finger ${g5.fret}. From ${n('a/5')} up the notes leave first position. On string 1: ${r.list(fretsOnFirst)}. Keep three landmarks: ${n('a/5')} at fret 5, ${n('c/6')} at 8 and ${n('e/6')} at 12, the octave of the open string. Within frets 0–12 some are also on other strings (${elsewhere.join('; ')}); ${r.list(firstStringOnly.map(n))} are on string 1 only.`,
        <>
          <Fretboard stringLabels="name" showFretNumbers zone={FIRST_POSITION} markers={highMap} />
          {listen({ notes: sounding(HIGH_NATURALS), spacing: 0.45 })}
        </>),
      step('8va: uma oitava acima', '8va: an octave higher',
        `Notas muito agudas pedem muitas linhas suplementares, difíceis de ler. Por isso a partitura pode escrevê-las uma oitava abaixo e colocar 8va em cima: toque uma oitava acima do que está escrito. ${n(ottavaWritten)} escrito sob o 8va se toca como ${n(ottavaPlayed)}, ${r.atPlaces(placesOf(ottavaPlayed))}, e não na ${firstPlace(ottavaWritten)}. Depois da casa 12, de ${n('c/6')} a ${n('e/6')} as notas também ficam na 2ª corda, cinco casas acima do que na 1ª: ${n('c/6')} na casa 13, ${n('e/6')} na 17. Na música, o 8va cobre um trecho inteiro de notas agudas; no quiz, ele aparece em notas isoladas, como treino do sinal.`,
        `Very high notes need many ledger lines, which are hard to read. So the music may write them an octave lower and put 8va above them: play an octave higher than written. ${n(ottavaWritten)} written under the 8va is played as ${n(ottavaPlayed)}, ${r.atPlaces(placesOf(ottavaPlayed))}, not at ${firstPlace(ottavaWritten)}. Past fret 12, ${n('c/6')} to ${n('e/6')} are also on string 2, five frets higher than on string 1: ${n('c/6')} at fret 13, ${n('e/6')} at 17. In real music an 8va covers a whole passage of high notes; the quiz drills the sign on single notes.`,
        <>
          {pair([
            { caption: text('Escrito com 8va', 'Written with 8va'), node: <Staff noteVexKey={ottavaWritten} ottava {...PAIR} label={describeStaffNote(ottavaWritten, lang, { ottava: true })} /> },
            { caption: text('O que você toca', 'What you play'), node: <Staff noteVexKey={ottavaPlayed} {...PAIR} label={describeStaffNote(ottavaPlayed, lang)} /> },
          ])}
          {listen({ notes: sounding([ottavaPlayed]) })}
        </>),
      step('Até onde vale o 8va', 'How long 8va lasts',
        `O 8va vale para todas as notas sob o colchete tracejado, até o gancho no fim dele: aqui, as três primeiras, que você toca como ${r.list(passagePlayed.slice(0, 3).map(n))}. Depois do gancho, ou onde aparecer a palavra “loco” (no lugar), toque como está escrito: a última nota é ${n(passage[3])}. Existe também o 8vb (8va bassa), escrito embaixo das notas, que manda tocar uma oitava abaixo; na guitarra ele é raro, porque as notas graves já são escritas uma oitava acima do som.`,
        `An 8va applies to every note under its dashed bracket, up to the hook at its end: here the first three, which you play as ${r.list(passagePlayed.slice(0, 3).map(n))}. After the hook, or where the word “loco” (in place) appears, play as written: the last note is ${n(passage[3])}. There is also 8vb (8va bassa), written below the notes, which means play an octave lower; it is rare in guitar music, because low notes are already written an octave above the sound.`,
        <>
          <MeasureNotation notes={phraseNotes(passage)} tab={false} ottava={{ from: 0, to: 2 }}
            label={text('Compasso em 4/4 só na pauta: as notas 1 a 3 sob um colchete de 8va, a nota 4 marcada loco',
              '4/4 measure on the staff alone: notes 1 to 3 under an 8va bracket, note 4 marked loco')} />
          <Fretboard stringLabels="name" showFretNumbers
            markers={passagePlayed.map((key, i) => at(i < 3 ? placesOf(key)[0] : firstPositionOf(key)[0], key, i < 3 ? 'accent' : 'plain'))} />
          {listen({ notes: sounding(passagePlayed) })}
        </>),
      step('A clave de sol oitavada', 'The treble clef with an 8',
        `Muitas partituras de guitarra usam a clave de sol oitavada: a clave de sol com um 8 pequeno embaixo. Ela só lembra que a guitarra soa uma oitava abaixo do que está escrito, o que vale para toda música de guitarra, com ou sem o 8. Não é uma instrução para tocar diferente: ${n('e/4')}, na 1ª linha, continua na ${firstPlace('e/4')}.`,
        `Much guitar music shows the treble clef with a small 8 below it. It only reminds you that the guitar sounds an octave below the written note, which is true of all guitar music, with or without the 8. It is not an instruction to play anything differently: ${n('e/4')} on the bottom line is still ${firstPlace('e/4')}.`,
        <>
          {pair([
            { caption: text('Clave de sol oitavada', 'Treble clef with an 8'), node: <Staff noteVexKey="e/4" clef="treble8" {...PAIR} label={describeStaffNote('e/4', lang, { clef: 'treble8' })} /> },
            { caption: text('Clave de sol', 'Treble clef'), node: <Staff noteVexKey="e/4" {...PAIR} label={describeStaffNote('e/4', lang)} /> },
          ])}
          <Fretboard frets={5} stringLabels="name" showFretNumbers markers={[firstAt('e/4')]} />
          {listen({ notes: sounding(['e/4']) })}
        </>),
      step('No seu instrumento', 'On your guitar',
        `Na 1ª corda, toque ${r.list(HIGH_NATURALS.map(n))}, dizendo onde cada nota fica na pauta: “${letter('G')}, no espaço acima; ${letter('A')}, na 1ª linha suplementar…”. Repita ${r.list(['g/5', 'a/5', 'b/5'].map(n))} na 2ª corda, cinco casas acima. Por fim, toque ${n(ottavaWritten)} na ${firstPlace(ottavaWritten)}, e depois como um 8va pediria: ${n(ottavaPlayed)} na ${where(placesOf(ottavaPlayed)[0])}.`,
        `On string 1, play ${r.list(HIGH_NATURALS.map(n))}, saying where each note sits on the staff: “${letter('G')}, in the space above; ${letter('A')}, on the 1st ledger line…”. Repeat ${r.list(['g/5', 'a/5', 'b/5'].map(n))} on string 2, five frets higher. Finally, play ${n(ottavaWritten)} at ${firstPlace(ottavaWritten)}, then as an 8va would ask: ${n(ottavaPlayed)} at ${where(placesOf(ottavaPlayed)[0])}.`,
        <>
          <StaffDiagram clef="treble" width={440} notes={diagram(HIGH_NATURALS)} />
          {listen({ notes: sounding(HIGH_NATURALS), spacing: 0.45 })}
        </>),
    ],
  };

  return <LessonShell title={t(`games.${id}`)} steps={lessons[id]} onExit={onExit} onPractice={onPractice} />;
}
