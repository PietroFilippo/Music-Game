import type { ReactNode } from 'react';
import { Fretboard, type FretMarker, type MarkerTone } from '../components/Fretboard';
import { HearButton } from '../components/HearButton';
import { LessonShell, type LessonStep } from '../components/LessonShell';
import { MeasureNotation } from '../components/MeasureNotation';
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
import { measureSound } from '../games/module-two/reading';
import { useI18n } from '../hooks/useI18n';
import { soundingMidi, vexKeyToMidi, type FretPosition } from '../music/guitar';
import type { LetterNote } from '../music/notes';
import { useSettings } from '../SettingsContext';
import type { LessonProps } from './index';

// Two staves side by side, even on phones.
const PAIR = { width: 160, height: 140 };

// Sounding pitches of written notes: the guitar sounds an octave below the staff.
const sounding = (keys: string[]) => keys.map(key => vexKeyToMidi(key) - 12);

export function ModuleFiveLesson({ id, onExit, onPractice }: LessonProps & { id: ModuleFiveId }) {
  const { t, lang } = useI18n();
  const { settings } = useSettings();
  const text = (pt: string, en: string) => (lang === 'pt' ? pt : en);
  const step = (ptTitle: string, enTitle: string, pt: string, en: string, visual: ReactNode): LessonStep => ({
    title: text(ptTitle, enTitle),
    body: <p className="lesson-copy">{text(pt, en)}</p>,
    visual,
  });
  const c = createCopy(lang, settings.notation);
  const r = readingCopy(c);
  // A written note's name with its octave, e.g. "C4" or "Dó4".
  const n = r.named;
  const letter = (l: LetterNote) => c.name(l);
  const where = c.where;
  // A diagram label: the short name and octave, e.g. "C4" or "Dó4".
  const label = (key: string) => {
    const { octave, ...note } = parseVexKey(key);
    return `${c.shortSpelled(note)}${octave}`;
  };
  const diagram = (keys: string[], highlight: (key: string) => boolean = () => false) =>
    keys.map(vexKey => ({ vexKey, label: label(vexKey), highlight: highlight(vexKey) }));
  const at = (p: FretPosition, key: string, tone: MarkerTone = 'accent'): FretMarker => r.marker(p, key, tone);
  const firstAt = (key: string, tone: MarkerTone = 'accent') => at(firstPositionOf(key)[0], key, tone);
  const listen = (...buttons: { notes: number[]; label?: string; spacing?: number }[]) =>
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
  const stringMap = (pt: boolean) => [5, 4, 3, 2, 1, 0].map(string => {
    const notes = naturalsOn(string);
    const names = r.list(notes.map(({ key }) => letter(parseVexKey(key).letter)));
    const frets = notes.map(({ p }) => p.fret).join(', ');
    return pt ? `na ${string + 1}ª, ${names} (casas ${frets})` : `on string ${string + 1}, ${names} (frets ${frets})`;
  }).join('; ');
  const firstPositionMap = FIRST_POSITION_NOTES.flatMap(key => firstPositionOf(key)
    .map(p => at(p, key, parseVexKey(key).accidental ? 'quiet' : 'accent')));
  const positionPhrase = ['d/4', 'f#/4', 'a/4', 'd/5'];
  const cMajor = ['c/4', 'd/4', 'e/4', 'f/4', 'g/4', 'a/4', 'b/4', 'c/5'];
  const top = FIRST_POSITION_NOTES[FIRST_POSITION_NOTES.length - 1];

  // Topic 9: high notes.
  const highLines = ['a/5', 'c/6', 'e/6'];
  const onStrings12 = HIGH_NATURALS.flatMap(key => placesOf(key).filter(p => p.string <= 1)
    .map(p => at(p, key, p.string === 0 ? 'accent' : 'plain')));
  const fretsOn = (string: number) => HIGH_NATURALS.flatMap(key => placesOf(key).filter(p => p.string === string)
    .map(p => `${n(key)} ${text('na casa', 'at fret')} ${p.fret}`));
  const ottavaWritten = 'c/5';
  const ottavaPlayed = octaveShift(ottavaWritten, 1);
  const pair = (items: { caption: string; node: ReactNode }[]) => (
    <div className="notation-pair">
      {items.map(({ caption, node }) => <figure key={caption}>{node}<figcaption>{caption}</figcaption></figure>)}
    </div>
  );

  const lessons: Record<ModuleFiveId, LessonStep[]> = {
    'notas-graves': [
      step('Por que linhas suplementares', 'Why ledger lines',
        `A pauta tem só cinco linhas, mas a guitarra desce mais: as três cordas graves soltas — ${n('e/3')}, ${n('a/3')} e ${n('d/4')} — são escritas abaixo dela. Para essas notas desenhamos linhas curtas, do tamanho da nota: as linhas suplementares. Elas continuam a pauta para baixo, com linhas e espaços alternados, como dentro da pauta.`,
        `The staff has only five lines, but the guitar goes lower: the three low open strings — ${n('e/3')}, ${n('a/3')} and ${n('d/4')} — are written below it. For these notes we draw short lines, just as wide as the note: ledger lines. They extend the staff downward, alternating lines and spaces just as inside it.`,
        <>
          <StaffDiagram clef="treble" width={420} height={185} notes={diagram(['e/4', 'd/4', 'a/3', 'e/3'], key => key !== 'e/4')} />
          {listen({ notes: sounding(['e/3', 'a/3', 'd/4']) })}
        </>),
      step('Linhas: Dó, Lá, Fá', 'Lines: C, A, F',
        `Comece no ${letter('E')} da 1ª linha e desça uma nota por vez, alternando espaço e linha: ${letter('D')} fica no espaço logo abaixo da pauta; ${letter('C')}, na 1ª linha suplementar; ${letter('B')}, no espaço seguinte; ${letter('A')}, na 2ª linha; ${letter('G')}, no espaço; ${letter('F')}, na 3ª linha; e ${letter('E')}, no espaço abaixo dela. Decore só as linhas, de cima para baixo: ${r.list(['C', 'A', 'F'].map(l => letter(l as LetterNote)))}. Os espaços ficam entre elas: ${r.list(['D', 'B', 'G', 'E'].map(l => letter(l as LetterNote)))}.`,
        `Start from ${letter('E')} on the bottom line and step down one note at a time, alternating space and line: ${letter('D')} sits in the space just below the staff; ${letter('C')} on the 1st ledger line; ${letter('B')} in the next space; ${letter('A')} on the 2nd ledger line; ${letter('G')} in the space below it; ${letter('F')} on the 3rd ledger line; and ${letter('E')} in the space below that. Memorize just the lines, top to bottom: ${r.list(['C', 'A', 'F'].map(l => letter(l as LetterNote)))}. The spaces fall between them: ${r.list(['D', 'B', 'G', 'E'].map(l => letter(l as LetterNote)))}.`,
        <>
          <StaffDiagram clef="treble" width={480} height={185} notes={diagram(lowDown, key => lowLines.includes(key))} />
          {listen({ notes: sounding(lowDown), spacing: 0.45 })}
        </>),
      step('Referências no braço', 'Landmarks on the neck',
        `Ligue cada nota a um lugar no braço. ${n('d/4')} é a ${where(firstPositionOf('d/4')[0])}; ${n('c/4')}, a ${where(firstPositionOf('c/4')[0])}; ${n('a/3')}, a ${where(firstPositionOf('a/3')[0])}; ${n('f/3')}, a ${where(firstPositionOf('f/3')[0])}; e ${n('e/3')}, a ${where(firstPositionOf('e/3')[0])}. As outras ficam entre elas: ${n('b/3')} na ${where(firstPositionOf('b/3')[0])} e ${n('g/3')} na ${where(firstPositionOf('g/3')[0])}.`,
        `Tie each note to a place on the neck. ${n('d/4')} is ${where(firstPositionOf('d/4')[0])}; ${n('c/4')} is ${where(firstPositionOf('c/4')[0])}; ${n('a/3')} is ${where(firstPositionOf('a/3')[0])}; ${n('f/3')} is ${where(firstPositionOf('f/3')[0])}; and ${n('e/3')} is ${where(firstPositionOf('e/3')[0])}. The others sit between them: ${n('b/3')} at ${where(firstPositionOf('b/3')[0])} and ${n('g/3')} at ${where(firstPositionOf('g/3')[0])}.`,
        <>
          <Fretboard frets={5} stringLabels="name" showFretNumbers
            markers={LOW_NATURALS.map(key => firstAt(key, ['b/3', 'g/3'].includes(key) ? 'plain' : 'accent'))} />
          {listen({ notes: sounding(lowDown), spacing: 0.45 })}
        </>),
      step('A mesma letra em três oitavas', 'The same letter in three octaves',
        `Na guitarra, a mesma letra aparece em várias alturas, e cada uma tem o seu lugar na pauta. ${n('e/3')} fica ${r.place('e/3')} (${where(firstPositionOf('e/3')[0])}); ${n('e/4')}, ${r.place('e/4')} (${where(firstPositionOf('e/4')[0])}); ${n('e/5')}, ${r.place('e/5')} (${where(firstPositionOf('e/5')[0])}). Antes de procurar a casa, leia em qual oitava a nota está.`,
        `On the guitar the same letter comes in several octaves, and each one has its own place on the staff. ${n('e/3')} sits ${r.place('e/3')} (${where(firstPositionOf('e/3')[0])}); ${n('e/4')} ${r.place('e/4')} (${where(firstPositionOf('e/4')[0])}); ${n('e/5')} ${r.place('e/5')} (${where(firstPositionOf('e/5')[0])}). Before you look for the fret, read which octave the note is in.`,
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
        `Toque devagar de ${n('e/3')} (${where(firstPositionOf('e/3')[0])}) até ${n('d/4')} (${where(firstPositionOf('d/4')[0])}), dizendo o nome de cada nota e onde ela fica na pauta: “${letter('E')}, abaixo da 3ª linha suplementar; ${letter('F')}, na 3ª linha…”. Depois desça de volta. Por fim, toque ${n('e/3')}, ${n('e/4')} e ${n('e/5')} em seguida e diga a oitava de cada um.`,
        `Slowly play from ${n('e/3')} (${where(firstPositionOf('e/3')[0])}) up to ${n('d/4')} (${where(firstPositionOf('d/4')[0])}), saying each note's name and where it sits on the staff: “${letter('E')}, below the 3rd ledger line; ${letter('F')}, on the 3rd line…”. Then come back down. Finally, play ${n('e/3')}, ${n('e/4')} and ${n('e/5')} in a row and name the octave of each.`,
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
        `As notas naturais da primeira posição: ${stringMap(true)}. As casas entre elas são sustenidos e bemóis, tocados pelo dedo da casa, como qualquer outra nota.`,
        `The natural notes of first position: ${stringMap(false)}. The frets between them are sharps and flats, played by that fret's finger like any other note.`,
        <Fretboard frets={5} stringLabels="name" showFretNumbers zone={FIRST_POSITION} markers={firstPositionMap} />),
      step('Mais de duas oitavas sem mover a mão', 'Over two octaves without moving',
        `A primeira posição vai de ${n('e/3')}, a ${where(firstPositionOf('e/3')[0])}, até ${n(top)}, a ${where(firstPositionOf(top)[0])}. Na pauta, isso cobre as três linhas suplementares de baixo, a pauta inteira e o espaço logo acima dela. Quase toda melodia nessa região pode ser lida sem deslocar a mão.`,
        `First position runs from ${n('e/3')}, ${where(firstPositionOf('e/3')[0])}, up to ${n(top)}, ${where(firstPositionOf(top)[0])}. On the staff that covers the three ledger lines below, the whole staff and the space just above it. Almost any melody in that range can be read without shifting the hand.`,
        <>
          <StaffDiagram clef="treble" width={420} height={185} notes={diagram(['e/3', 'e/4', 'e/5', top], key => key === 'e/3' || key === top)} />
          {listen({ notes: sounding(['e/3', 'e/4', 'e/5', top]) })}
        </>),
      step('Si4 em dois lugares', 'B4 in two places',
        `Na afinação padrão, a 3ª e a 2ª cordas ficam a quatro casas de distância, e não cinco como as outras. Por isso ${n('b/4')}, na 3ª linha, aparece duas vezes na primeira posição: ${r.or(firstPositionOf('b/4').map(where))} (dedo 4). As duas estão certas; escolha a que deixa a frase mais confortável.`,
        `In standard tuning, strings 3 and 2 are four frets apart, not five like the others. That is why ${n('b/4')}, on the 3rd line, appears twice in first position: ${r.or(firstPositionOf('b/4').map(where))} (finger 4). Both are right; choose the one that makes the phrase more comfortable.`,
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
        `Ponha o indicador na casa 1 e deixe cada dedo sobre a sua casa. Toque a escala de ${letter('C')} maior na primeira posição, de ${n('c/4')} (${where(firstPositionOf('c/4')[0])}) até ${n('c/5')} (${where(firstPositionOf('c/5')[0])}), dizendo o nome de cada nota, e volte. Depois toque todas as notas naturais de ${n('e/3')} a ${n('g/5')} e volte. Por fim, leia a frase do passo anterior sem olhar para a mão.`,
        `Put your index finger at fret 1 and keep each finger over its fret. Play the ${letter('C')} major scale in first position, from ${n('c/4')} (${where(firstPositionOf('c/4')[0])}) to ${n('c/5')} (${where(firstPositionOf('c/5')[0])}), naming each note, and come back down. Then play every natural note from ${n('e/3')} to ${n('g/5')} and back. Finally, read the phrase from the previous step without looking at your hand.`,
        <>
          <Fretboard frets={5} stringLabels="name" showFretNumbers zone={FIRST_POSITION} markers={cMajor.map(key => firstAt(key))} />
          {listen({ notes: sounding(cMajor), spacing: 0.4 })}
        </>),
    ],
    'notas-agudas': [
      step('Acima da pauta: Lá, Dó, Mi', 'Above the staff: A, C, E',
        `Suba a partir do ${letter('F')} da 5ª linha: ${n('g/5')} fica no espaço logo acima da pauta; depois vêm as linhas suplementares ${n('a/5')} (1ª), ${n('c/6')} (2ª) e ${n('e/6')} (3ª), com ${n('b/5')} e ${n('d/6')} nos espaços entre elas. Decore as linhas de baixo para cima: ${r.list(['A', 'C', 'E'].map(l => letter(l as LetterNote)))}.`,
        `Count up from ${letter('F')} on the top line: ${n('g/5')} sits in the space just above the staff; then come the ledger lines ${n('a/5')} (1st), ${n('c/6')} (2nd) and ${n('e/6')} (3rd), with ${n('b/5')} and ${n('d/6')} in the spaces between them. Memorize the lines from the bottom up: ${r.list(['A', 'C', 'E'].map(l => letter(l as LetterNote)))}.`,
        <>
          <StaffDiagram clef="treble" width={440} notes={diagram(HIGH_NATURALS, key => highLines.includes(key))} />
          {listen({ notes: sounding(HIGH_NATURALS), spacing: 0.45 })}
        </>),
      step('Nas cordas 1 e 2', 'On strings 1 and 2',
        `Essas notas passam da primeira posição e ficam nas duas cordas mais agudas. Na 1ª corda: ${r.list(fretsOn(0))}. Guarde três referências: ${n('a/5')} na casa 5, ${n('c/6')} na 8 e ${n('e/6')} na 12, a oitava da corda solta. Na 2ª corda as mesmas notas ficam cinco casas acima: ${r.list(fretsOn(1))}.`,
        `These notes lie beyond first position, on the two highest strings. On string 1: ${r.list(fretsOn(0))}. Keep three landmarks: ${n('a/5')} at fret 5, ${n('c/6')} at 8 and ${n('e/6')} at 12, the octave of the open string. On string 2 the same notes sit five frets higher: ${r.list(fretsOn(1))}.`,
        <>
          <Fretboard stringLabels="name" showFretNumbers highlightStrings={[0]} markers={onStrings12} />
          {listen({ notes: sounding(HIGH_NATURALS), spacing: 0.45 })}
        </>),
      step('8va: uma oitava acima', '8va: an octave higher',
        `Notas muito agudas pedem muitas linhas suplementares, difíceis de ler. Por isso a partitura pode escrevê-las uma oitava abaixo e colocar 8va em cima: toque uma oitava acima do que está escrito. ${n(ottavaWritten)} escrito sob o 8va se toca como ${n(ottavaPlayed)}: ${where(placesOf(ottavaPlayed)[0])}, e não ${where(firstPositionOf(ottavaWritten)[0])}.`,
        `Very high notes need many ledger lines, which are hard to read. So the music may write them an octave lower and put 8va above them: play an octave higher than written. ${n(ottavaWritten)} written under the 8va is played as ${n(ottavaPlayed)}: ${where(placesOf(ottavaPlayed)[0])}, not ${where(firstPositionOf(ottavaWritten)[0])}.`,
        <>
          {pair([
            { caption: text('Escrito com 8va', 'Written with 8va'), node: <Staff noteVexKey={ottavaWritten} ottava {...PAIR} label={t('notation.ottava')} /> },
            { caption: text('O que você toca', 'What you play'), node: <Staff noteVexKey={ottavaPlayed} {...PAIR} /> },
          ])}
          {listen({ notes: sounding([ottavaPlayed]) })}
        </>),
      step('Até onde vale o 8va', 'How long 8va lasts',
        `O 8va vale para todas as notas sob o colchete tracejado, até o gancho no fim dele. Algumas partituras marcam a volta com a palavra “loco” (no lugar): dali em diante, toque como está escrito. Existe também o 8vb (8va bassa), escrito embaixo das notas, que manda tocar uma oitava abaixo; na guitarra ele é raro, porque as notas graves já são escritas uma oitava acima do som.`,
        `An 8va applies to every note under its dashed bracket, up to the hook at its end. Some music marks the return with the word “loco” (in place): from there on, play as written. There is also 8vb (8va bassa), written below the notes, which means play an octave lower; it is rare in guitar music, because low notes are already written an octave above the sound.`,
        <>
          <Fretboard stringLabels="name" showFretNumbers markers={[
            at(firstPositionOf(ottavaWritten)[0], ottavaWritten, 'plain'), at(placesOf(ottavaPlayed)[0], ottavaPlayed),
          ]} />
          {listen({ notes: sounding([ottavaWritten, ottavaPlayed]) })}
        </>),
      step('A clave de sol com um 8', 'The treble clef with an 8',
        `Muitas partituras de guitarra trazem a clave de sol com um 8 pequeno embaixo. Ele só lembra que a guitarra soa uma oitava abaixo do que está escrito, o que vale para toda música de guitarra, com ou sem o 8. Não é uma instrução para tocar diferente: ${n('e/4')}, na 1ª linha, continua na ${where(firstPositionOf('e/4')[0])}.`,
        `Much guitar music shows the treble clef with a small 8 below it. It only reminds you that the guitar sounds an octave below the written note, which is true of all guitar music, with or without the 8. It is not an instruction to play anything differently: ${n('e/4')} on the bottom line is still ${where(firstPositionOf('e/4')[0])}.`,
        <>
          {pair([
            { caption: text('Clave de sol com 8', 'Treble clef with 8'), node: <Staff noteVexKey="e/4" clef="treble8" {...PAIR} label={t('notation.clef8')} /> },
            { caption: text('Clave de sol', 'Treble clef'), node: <Staff noteVexKey="e/4" {...PAIR} /> },
          ])}
          <Fretboard frets={5} stringLabels="name" showFretNumbers markers={[firstAt('e/4')]} />
          {listen({ notes: sounding(['e/4']) })}
        </>),
      step('No seu instrumento', 'On your guitar',
        `Na 1ª corda, toque ${r.list(HIGH_NATURALS.map(n))}, dizendo onde cada nota fica na pauta: “${letter('G')}, no espaço acima; ${letter('A')}, na 1ª linha suplementar…”. Repita ${r.list(['g/5', 'a/5', 'b/5'].map(n))} na 2ª corda. Por fim, toque ${n(ottavaWritten)} na ${where(firstPositionOf(ottavaWritten)[0])} e depois como um 8va pediria: ${n(ottavaPlayed)} na ${where(placesOf(ottavaPlayed)[0])}.`,
        `On string 1, play ${r.list(HIGH_NATURALS.map(n))}, saying where each note sits on the staff: “${letter('G')}, in the space above; ${letter('A')}, on the 1st ledger line…”. Repeat ${r.list(['g/5', 'a/5', 'b/5'].map(n))} on string 2. Finally, play ${n(ottavaWritten)} at ${where(firstPositionOf(ottavaWritten)[0])}, then as an 8va would ask: ${n(ottavaPlayed)} at ${where(placesOf(ottavaPlayed)[0])}.`,
        <>
          <StaffDiagram clef="treble" width={440} notes={diagram(HIGH_NATURALS)} />
          {listen({ notes: sounding(HIGH_NATURALS), spacing: 0.45 })}
        </>),
    ],
  };

  return <LessonShell title={t(`games.${id}`)} steps={lessons[id]} onExit={onExit} onPractice={onPractice} />;
}
