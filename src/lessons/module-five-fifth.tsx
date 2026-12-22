import type { ComponentProps, ReactNode } from 'react';
import { Fretboard, type MarkerTone } from '../components/Fretboard';
import { HearButton } from '../components/HearButton';
import { LessonShell, type LessonStep } from '../components/LessonShell';
import { MeasureNotation } from '../components/MeasureNotation';
import { StaffDiagram } from '../components/StaffDiagram';
import { createCopy } from '../games/fretboard/model';
import { firstPositionOf, parseVexKey, readingCopy } from '../games/module-five/common';
import {
  FIFTH_POSITION, FIFTH_POSITION_NOTES, fifthPositionOf, fifthRoute, placedLine, routeText, STRETCH_NOTES, type FifthPhrase,
} from '../games/module-five/fifth-position';
import { keyedSound } from '../games/module-five/keyed';
import { useI18n } from '../hooks/useI18n';
import { GUITAR_WRITTEN_OFFSET, vexKeyToMidi, type FretPosition } from '../music/guitar';
import type { LetterNote } from '../music/notes';
import { describeKeyedLine } from '../music/staff-place';
import type { RhythmLine } from '../music/timing';
import { useSettings } from '../SettingsContext';
import type { LessonProps } from './index';

/** Frets drawn on the lesson's necks: up to the little finger's stretch at fret 9. */
const FRETS = 9;
const INDEX_FRET = FIFTH_POSITION[0];

/** Read in both positions in step 4: it fits both, uses two open strings in first and one stretch in fifth. */
const PHRASE: FifthPhrase = { key: 'C', rhythm: 'q q 8 8 q', pitches: ['e/4', 'g/4', 'a/4', 'b/4', 'c/5'] };
// Step 6: the C major scale needs the stretch for B4; the line to read, in F with B♭4 in its place, needs none.
const C_MAJOR = ['c/4', 'd/4', 'e/4', 'f/4', 'g/4', 'a/4', 'b/4', 'c/5'];
const TO_READ: FifthPhrase = { key: 'F', rhythm: 'q q q q | q q h', pitches: ['f/4', 'a/4', 'c/5', 'bb/4', 'a/4', 'g/4', 'f/4'] };

// Sounding pitches of written notes: the guitar sounds an octave below the staff.
const sounding = (keys: string[]) => keys.map(key => vexKeyToMidi(key) - GUITAR_WRITTEN_OFFSET);

/**
 * The Fifth Position lesson (docs/ROADMAP.md, Module 5, topic 10): the hand at
 * fret 5, its notes string by string, the four stretches, one phrase in both
 * positions and how to choose between them.
 */
export function FifthPositionLesson({ onExit, onPractice }: LessonProps) {
  const { t, lang } = useI18n();
  const { settings } = useSettings();
  const text = <T,>(pt: T, en: T): T => (lang === 'pt' ? pt : en);
  const step = (ptTitle: string, enTitle: string, pt: string, en: string, visual: ReactNode): LessonStep => ({
    title: text(ptTitle, enTitle),
    body: <p className="lesson-copy">{text(pt, en)}</p>,
    visual,
  });
  const c = createCopy(lang, settings.notation);
  const r = readingCopy(c);
  // A written note's name with its octave, e.g. "C4" or "Dó4".
  const n = r.named;
  const where = c.where;
  const letter = (l: LetterNote) => c.name(l);
  const letters = (keys: string[]) => r.list(keys.map(key => letter(parseVexKey(key).letter)));
  const route = (places: readonly FretPosition[]) => routeText(c, places);
  const diagram = (keys: string[], highlight: (key: string) => boolean = () => false) => keys.map(vexKey => {
    const { octave, ...note } = parseVexKey(vexKey);
    return { vexKey, label: `${c.shortSpelled(note)}${octave}`, highlight: highlight(vexKey) };
  });
  const listen = (...buttons: ComponentProps<typeof HearButton>[]) =>
    <div className="lesson-listen">{buttons.map((b, i) => <HearButton key={i} {...b} />)}</div>;
  const inFifth = (key: string, tone: MarkerTone = 'accent') => fifthPositionOf(key).map(p => r.marker(p, key, tone));
  const neck = { frets: FRETS, stringLabels: 'name' as const, showFretNumbers: true, zone: FIFTH_POSITION };

  const natural = (key: string) => !parseVexKey(key).accidental;
  const stretched = (key: string) => STRETCH_NOTES.includes(key);
  const inHand = FIFTH_POSITION_NOTES.filter(key => !stretched(key));
  // The map in words, for screen readers: the neck shows it.
  const stringMap = [5, 4, 3, 2, 1, 0].map(string => {
    const notes = inHand.filter(key => natural(key) && fifthPositionOf(key)[0].string === string);
    const frets = notes.map(key => fifthPositionOf(key)[0].fret).join(', ');
    return text(`${string + 1}ª corda: ${letters(notes)} (casas ${frets})`, `string ${string + 1}: ${letters(notes)} (frets ${frets})`);
  }).join('; ');
  const underIndex = inHand.filter(key => fifthPositionOf(key)[0].fret === INDEX_FRET);
  const [low, high] = [FIFTH_POSITION_NOTES[0], FIFTH_POSITION_NOTES[FIFTH_POSITION_NOTES.length - 1]];
  const [lowPlace, highPlace] = [low, high].map(key => fifthPositionOf(key)[0]);
  const [firstLow, firstHigh] = ['e/3', 'g#/5'];
  const [bBack, bForward] = fifthPositionOf('b/4');
  const otherStretches = STRETCH_NOTES.filter(key => key !== 'b/4');

  const firstPlaces = PHRASE.pitches.map(key => firstPositionOf(key)[0]);
  const fifthPlaces = fifthRoute(PHRASE.pitches);
  // Named like the quiz's lines, by where each note sits, and then its tab.
  const withTab = (line: RhythmLine, places: readonly FretPosition[]) => (
    <MeasureNotation line={line} tab
      label={`${describeKeyedLine(line, lang).replace(/^Pauta sem tablatura/, 'Pauta com tablatura embaixo').replace(/^Staff alone/, 'Staff with tab below')} ${text('Tablatura', 'Tab')}: ${route(places)}.`} />
  );
  const firstLine = placedLine(PHRASE, firstPlaces);
  const fifthLine = placedLine(PHRASE, fifthPlaces);
  const readPlaces = fifthRoute(TO_READ.pitches);
  const toRead = placedLine(TO_READ, readPlaces);

  const steps: LessonStep[] = [
    step('A mão na casa 5', 'The hand at fret 5',
      'A posição leva o número da casa onde fica o indicador. Na quinta posição, o indicador fica na casa 5, o médio na 6, o anelar na 7 e o mínimo na 8: a mão da primeira posição, quatro casas acima. O número do dedo é o da casa menos 4. Quase toda guitarra tem uma marca na casa 5, que ajuda a achar o lugar, e algumas partituras indicam a posição com um algarismo romano: V. Aqui não usamos cordas soltas: toda nota é presa por um dedo.',
      'A position is named after the fret where the index finger sits. In fifth position the index finger is at fret 5, the middle finger at 6, the ring finger at 7 and the little finger at 8: the hand of first position, four frets up. The finger number is the fret minus 4. Almost every guitar has an inlay at fret 5 to find it by, and some sheet music marks the position with a Roman numeral, V. We use no open strings here: a finger presses every note.',
      <Fretboard {...neck} markers={[1, 2, 3, 4].map(finger => ({ string: 5, fret: finger + INDEX_FRET - 1, label: String(finger), tone: 'accent' as MarkerTone }))} />),
    step('O mapa, corda por corda', 'The map, string by string',
      `No desenho do braço, as notas naturais das casas 5 a 8 estão em destaque; as outras casas são sustenidos e bemóis. A região vai de ${n(low)} (${where(lowPlace)}) a ${n(high)} (${where(highPlace)}), mais de duas oitavas, e chega a três notas naturais que a primeira posição não tem: ${r.list(['a/5', 'b/5', 'c/6'].map(n))}. Para começar, decore as seis notas do indicador, da 6ª corda à 1ª: ${letters(underIndex)}. A 6ª e a 1ª corda têm os mesmos nomes nas mesmas casas, a duas oitavas de distância.`,
      `On the neck below, the natural notes on frets 5–8 stand out; the other frets are sharps and flats. The area runs from ${n(low)} (${where(lowPlace)}) to ${n(high)} (${where(highPlace)}), over two octaves, and reaches three natural notes first position does not have: ${r.list(['a/5', 'b/5', 'c/6'].map(n))}. To start, memorize the six notes under the index finger, from string 6 to string 1: ${letters(underIndex)}. Strings 6 and 1 have the same names at the same frets, two octaves apart.`,
      <>
        <StaffDiagram clef="treble" width={440} height={185} notes={diagram(underIndex)} />
        <Fretboard {...neck} markers={inHand.flatMap(key => inFifth(key, natural(key) ? 'accent' : 'quiet'))}
          label={text(`Notas naturais nas casas 5 a 8. ${stringMap}`, `Natural notes on frets 5–8. ${stringMap}`)} />
        {listen({ notes: sounding(underIndex), spacing: 0.45 })}
      </>),
    step(`As aberturas: ${n('b/4')} primeiro`, `The stretches: ${n('b/4')} first`,
      `Procure ${n('b/4')} nas casas 5 a 8: ele não está lá. A 4ª corda para em ${n('bb/4')}, na casa 8, e a 3ª começa em ${n('c/5')}, na casa 5. Então um dedo se estica e volta, sem tirar a mão do lugar: o indicador até a casa 4 (${where(bBack)}) ou o mínimo até a casa 9 (${where(bForward)}). Escolha o dedo que as notas vizinhas deixam livre: antes de ${n('c/5')}, que pede o indicador na casa 5, use o mínimo. ${n('b/4')} é a única nota natural que pede abertura; ${r.list(otherStretches.map(n))} também pedem. O motivo é a afinação: quase todas as cordas estão cinco casas acima da anterior, e a mão cobre quatro, então falta uma nota em cada passagem. Só da 3ª para a 2ª corda, com quatro casas de diferença, não falta nenhuma.`,
      `Look for ${n('b/4')} on frets 5–8: it is not there. String 4 stops at ${n('bb/4')}, fret 8, and string 3 starts at ${n('c/5')}, fret 5. So a finger stretches and comes back while the hand stays put: the index finger to fret 4 (${where(bBack)}) or the little finger to fret 9 (${where(bForward)}). Use the finger the notes beside it leave free: before ${n('c/5')}, which needs the index finger at fret 5, use the little finger. ${n('b/4')} is the only natural note that needs a stretch; ${r.list(otherStretches.map(n))} need one too. The tuning is why: most strings are five frets above the one before, and the hand covers four, so one note goes missing at each crossing. Only from string 3 to string 2, four frets apart, is none missing.`,
      <>
        <StaffDiagram clef="treble" width={360} height={175} notes={diagram(STRETCH_NOTES, key => key === 'b/4')} />
        <Fretboard {...neck} markers={STRETCH_NOTES.flatMap(key => inFifth(key, key === 'b/4' ? 'accent' : 'plain'))} />
        {listen({ notes: sounding(STRETCH_NOTES) })}
      </>),
    step('Uma frase em duas posições', 'One phrase in two positions',
      `A pauta é a mesma nas duas figuras; só a tablatura muda. ${PHRASE.pitches.map(n).join(' – ')} cabe na primeira posição, com a 3ª e a 2ª corda soltas (${route(firstPlaces)}), e na quinta, com uma abertura do mínimo para ${n('b/4')} (${route(fifthPlaces)}). As alturas são iguais, por isso há um só botão Ouvir. O que muda é o timbre: na quinta posição, cada uma dessas notas sai em uma corda mais grossa e soa um pouco mais escura e quente. Compare na sua guitarra.`,
      `The staff is the same in both figures; only the tab changes. ${PHRASE.pitches.map(n).join(' – ')} fits in first position, with strings 3 and 2 open (${route(firstPlaces)}), and in fifth, with a little-finger stretch for ${n('b/4')} (${route(fifthPlaces)}). The pitches are identical, so there is a single Listen button. What changes is the tone: in fifth position each of these notes is on a thicker string and sounds a little darker and warmer. Compare them on your guitar.`,
      <>
        <div className="notation-stack">
          <figure>{withTab(firstLine, firstPlaces)}<figcaption>{text('Primeira posição', 'First position')}</figcaption></figure>
          <figure>{withTab(fifthLine, fifthPlaces)}<figcaption>{text('Quinta posição', 'Fifth position')}</figcaption></figure>
        </div>
        {listen(keyedSound(fifthLine))}
      </>),
    step('Qual posição escolher', 'Which position to choose',
      `Antes de tocar, ache na pauta a nota mais grave e a mais aguda da frase. Se há algo abaixo de ${n(low)}, a frase pede a primeira posição; se há algo acima de ${n(firstHigh)}, pede a quinta. Se passa dos dois limites, a mão vai ter que se deslocar: planeje a troca em uma pausa ou nota longa. Entre ${n(low)} e ${n(firstHigh)}, as duas servem, e outras coisas decidem. As cordas soltas da primeira posição são fáceis e continuam soando, mas não dá para fazer vibrato com o dedo nelas. Na quinta, todas as notas são presas: você controla a duração e o vibrato, e o mesmo desenho serve para outros tons, em outra casa. E olhe o que vem depois: se ${n('a/5')} está logo adiante, já comece na quinta.`,
      `Before you play, find the lowest and the highest note of the phrase on the staff. Anything below ${n(low)} calls for first position; anything above ${n(firstHigh)}, for fifth. If the phrase goes past both limits, the hand will have to shift: plan the move for a rest or a long note. Between ${n(low)} and ${n(firstHigh)} both work, and other things decide. First position's open strings are easy and keep ringing, but your finger cannot add vibrato to them. In fifth every note is fretted: you control its length and its vibrato, and the same shape works in other keys at another fret. And look at what comes next: if ${n('a/5')} is just ahead, start in fifth.`,
      <>
        <div className="notation-pair">
          <figure>
            <StaffDiagram clef="treble" width={170} height={185} notes={diagram([firstLow, firstHigh])} />
            <figcaption>{text('Primeira: casas 0 a 4', 'First: frets 0–4')}</figcaption>
          </figure>
          <figure>
            <StaffDiagram clef="treble" width={170} height={185} notes={diagram([low, high], () => true)} />
            <figcaption>{text('Quinta: casas 5 a 8', 'Fifth: frets 5–8')}</figcaption>
          </figure>
        </div>
        {listen({ notes: sounding([firstLow, firstHigh]), label: text('Ouvir a primeira', 'Listen: first') },
          { notes: sounding([low, high]), label: text('Ouvir a quinta', 'Listen: fifth') })}
      </>),
    step('No seu instrumento', 'On your guitar',
      `Ponha o indicador na casa 5 e deixe cada dedo sobre a sua casa. Toque a escala de ${letter('C')} maior, de ${n('c/4')} a ${n('c/5')}, dizendo o nome de cada nota, e volte: ${route(fifthRoute(C_MAJOR))}. A única abertura é a do mínimo, em ${n('b/4')}: estique o dedo e traga-o de volta sem mover o polegar. Se a casa 9 ficar longe, relaxe a mão e vá bem devagar; se doer, pare. Depois leia a linha na quinta posição, sem olhar para a mão. Ela começa em ${n(TO_READ.pitches[0])} (${where(readPlaces[0])}) e, com ${n('bb/4')} pela armadura, não pede nenhuma abertura. Leia de novo na primeira posição e use Ouvir para conferir.`,
      `Put your index finger at fret 5 and keep each finger over its fret. Play the ${letter('C')} major scale from ${n('c/4')} to ${n('c/5')}, naming each note, then come back down: ${route(fifthRoute(C_MAJOR))}. The only stretch is the little finger's, on ${n('b/4')}: reach out and bring it back without moving your thumb. If fret 9 feels far away, relax your hand and go slowly; if it hurts, stop. Then read the line in fifth position, without looking at your hand. It starts on ${n(TO_READ.pitches[0])} (${where(readPlaces[0])}) and, with ${n('bb/4')} from the key signature, needs no stretch at all. Read it again in first position, and use Listen to check.`,
      <>
        <Fretboard {...neck} markers={C_MAJOR.map((key, i) => r.marker(fifthRoute(C_MAJOR)[i], key))} />
        <MeasureNotation line={toRead} tab={false} label={describeKeyedLine(toRead, lang)} />
        {listen({ notes: sounding(C_MAJOR), spacing: 0.4, label: text(`Ouvir ${letter('C')} maior`, `Listen: ${letter('C')} major`) },
          { ...keyedSound(toRead), label: text('Ouvir a linha', 'Listen: the line') })}
      </>),
  ];

  return <LessonShell title={t('games.quinta-posicao')} steps={steps} onExit={onExit} onPractice={onPractice} />;
}
