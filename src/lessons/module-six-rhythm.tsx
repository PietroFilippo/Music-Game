import type { ReactNode } from 'react';
import { Fretboard } from '../components/Fretboard';
import { HearButton } from '../components/HearButton';
import { LessonShell, type LessonStep } from '../components/LessonShell';
import { MeasureNotation } from '../components/MeasureNotation';
import { Said } from '../components/Said';
import { createCopy } from '../games/fretboard/model';
import { FIRST_POSITION, firstPositionOf, readingCopy } from '../games/module-five/common';
import { atCount, spokenCountAt } from '../games/module-five/counting';
import { FINE_TEMPO, fineSound, pitchKeys, rhythmLine } from '../games/module-six/rhythm';
import { SWING_TEMPO } from '../games/module-six/swing';
import { useI18n } from '../hooks/useI18n';
import { soundingMidi } from '../music/guitar';
import { describeLine } from '../music/staff-place';
import {
  countLine, countSyllable, isRest, METERS, placeEvents, proseCounts, spokenCounts, TICKS_PER_QUARTER, type NoteEvent, type RhythmLine, type RhythmTiming,
} from '../music/timing';
import { bar, placeBars, type Bar } from '../practice/pattern';
import { PatternView } from '../practice/PatternView';
import { useSettings } from '../SettingsContext';
import type { Language } from '../types';
import type { LessonProps } from './index';

/** The rhythm topics of Module 6: sixteenths, dotted eighths, triplets, and swing. */
export type FineRhythmLessonId = 'semicolcheias' | 'colcheia-pontuada' | 'tercinas' | 'swing';

const Q = TICKS_PER_QUARTER;
const SIXTEENTH = Q / 4;
const THIRD = Q / 3;

const made = (rhythm: string, pitches: string, { meter, swing }: { meter?: '2/4'; swing?: boolean } = {}) => rhythmLine({ rhythm, pitches, meter, swing });
const short = (rhythm: string, pitches: string) => made(rhythm, pitches, { meter: '2/4' });
const swung = (rhythm: string, pitches: string) => made(rhythm, pitches, { swing: true });
const straight = (line: RhythmLine): RhythmLine => ({ ...line, swing: undefined });

// The lines the lessons draw and play, in first position. Those to be played on the guitar keep their pitches, to be named.
const FOUR = made('16 16 16 16 q 16 16 16 16 q', 'e4 e4 e4 e4 g4 a4 a4 a4 a4 g4');
const EIGHTH_FIRST = short('8 16 16 q', 'g4 g4 g4 g4');
const EIGHTH_LAST = short('16 16 8 q', 'g4 g4 g4 g4');
const RESTS = made('16r 16 16 16 q 8r 16 16 q', 'g4 a4 b4 g4 a4 b4 g4');
const HAND = short('8 16 16 16r 16 8', 'g4 g4 a4 b4 a4');
const BY_BEATS = made('8 16 16 q 16 16 8 8 8 | 16 16 16 16 8 16 16 h', 'c4 c4 d4 e4 e4 f4 g4 f4 e4 d4 e4 f4 d4 c4 c4 d4 c4');
const GALLOP_KEYS = 'e3 e3 e3 g3 g3 g3 a3 a3 b3 e3';
const GALLOP = made('8 16 16 8 16 16 16 16 8 q', GALLOP_KEYS);

const DOTTED = made('8d 16 q 8d 16 q', 'e4 g4 a4 e4 g4 a4');
const DOT_FIRST = short('8d 16 q', 'g4 g4 g4');
const DOT_LAST = short('16 8d q', 'g4 g4 g4');
const SYNCOPATED = short('16 8 16 8d 16', 'g4 b4 g4 a4 g4');
const HELD = short('8d 16 16 8 16', 'g4 g4 g4 g4 g4');
const CUT = short('8 16r 16 16 16 16r 16', 'g4 g4 g4 g4 g4');
const EARLY = made('q 8d 16~ q q', 'e4 g4 a4 g4');
const RIFF_KEYS = 'a3 c4 d4 d4 c4 a3 g3';
const RIFF = made('8d 16 16 8 16 8d 16~ q', RIFF_KEYS);

const TRIPLETS = made('8t 8t 8t q 8t 8t 8t q', 'g4 a4 b4 g4 b4 a4 g4 e4');
const TWO = short('8 8 q', 'g4 g4 g4');
const THREE = short('8t 8t 8t q', 'g4 g4 g4 g4');
const UNEVEN = short('8 16 16 q', 'g4 g4 g4 g4');
const INSIDE = made('qt 8t 8t qt 8t 8tr 8t q', 'e4 g4 g4 a4 a4 g4 e4');
const SIX = made('8t 8t 8t 8t 8t 8t h', 'g4 g4 g4 g4 g4 g4 g4');
const WIDE = made('qt qt qt h', 'g4 g4 g4 g4');
const IN_THREES = short('8t 8t 8t 8t 8t 8t', 'e4 f4 g4 a4 g4 f4');
const BLUES_KEYS = 'e4 g4 a4 b4 a4 g4 e4 d4 e4';
const BLUES = made('8t 8t 8t 8t 8t 8t qt 8t q', BLUES_KEYS);

const SWUNG = swung('8 8 8 8 8 8 q', 'c4 d4 e4 g4 e4 d4 c4');
const PAIRS = swung('8 8 8 8 h', 'g4 e4 a4 g4 e4');
const WRITTEN_OUT = made('qt 8t qt 8t h', 'g4 e4 a4 g4 e4');
const UNCHANGED = swung('8 q 8 h | q 8 8 8t 8t 8t q', 'e4 g4 a4 b4 b4 a4 g4 a4 g4 f4 e4');
const SNAPPY = made('8d 16 8d 16 h', 'g4 e4 a4 g4 e4');
const SWING_KEYS = 'a3 c4 d4 e4 d4 c4 a3';
const SWING_LINE = swung('8 8 8 8 8 8 q', SWING_KEYS);
/** A blues shuffle on strings 5 and 4, written as it sounds. */
export const SHUFFLE: readonly Bar[] = [
  bar('qt 8t qt 8t qt 8t qt 8t', '[x02xxx]*2 [x04xxx]*2 [x02xxx]*2 [x04xxx]*2', { fingers: '1*2 3*2', strokes: 'D U', chords: 'A' }),
];

/** A pattern of the practice section as Listen plays it, twice through, after a measure of clicks. */
export function patternSound(bars: readonly Bar[], tempo: number, times = 2): RhythmTiming {
  const { measure } = METERS['4/4'];
  const once = bars.length * measure;
  const length = measure + times * once;
  return {
    tempo, beat: Q, countIn: measure, length,
    notes: Array.from({ length: times }, (_, i) => measure + i * once).flatMap(from =>
      placeBars(bars).flatMap(e => e.notes.map(note => ({ midi: soundingMidi(note), start: from + e.start, length: e.length })))),
    clicks: Array.from({ length: length / Q }, (_, i) => ({ start: i * Q, level: i % 4 === 0 ? 2 : 1 })),
  };
}

/**
 * Lessons for Module 6's rhythm topics (docs/ROADMAP.md, topics 1, 2, 4 and
 * 5). Lines are in first position on the staff alone (the anticipation adds
 * its tab); what is to be played names its strings and frets. Listen counts in
 * a measure of clicks.
 */
export function FineRhythmLesson({ id, onExit, onPractice }: LessonProps & { id: FineRhythmLessonId }) {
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

  const hear = (line: RhythmLine, label?: string, tempo = FINE_TEMPO) => <HearButton key={label ?? 'line'} {...fineSound(line, tempo)} label={label} />;
  const listen = (...buttons: ReactNode[]) => <div className="lesson-listen">{buttons}</div>;
  const looks = (line: RhythmLine, tab: boolean) => (tab
    ? describeLine(line, lang).replace(/^Pauta sem tablatura/, 'Pauta com tablatura embaixo').replace(/^Staff alone/, 'Staff with tab below')
      + text(' Na tablatura, a nota ligada está entre parênteses.', ' In the tab, the tied note is in parentheses.')
    : describeLine(line, lang));
  const rhythm = (line: RhythmLine, { counts = true, tab = false }: { counts?: boolean; tab?: boolean } = {}) => (
    <MeasureNotation line={line} tab={tab} counts={counts}
      label={`${looks(line, tab)}${counts ? ` ${text('Contagem escrita embaixo', 'Counts written below')}: ${spokenCounts(line, lang)}.` : ''}`} />
  );
  const figure = (caption: string, node: ReactNode) => <figure key={caption}>{node}<figcaption>{caption}</figcaption></figure>;
  /** Counts in prose: a line's, or a beat's as written here ("1 e & a"), its syllables joined so that they read as one beat, which no line of text breaks. */
  const counted = (counts: RhythmLine | string) => {
    const written = typeof counts === 'string' ? proseCounts(counts, lang).replace(/ /g, '\u00a0') : proseCounts(countLine(counts, lang), lang);
    return <Said text={written.replace(/-/g, '\u2011')} spoken={spokenCounts(counts, lang)} />;
  };
  /** Where a line's notes are on the neck, one after another; a repeated one is named once, with how many times. */
  const route = (names: string) => {
    const places: { key: string; times: number }[] = [];
    for (const key of pitchKeys(names)) {
      const last = places[places.length - 1];
      if (last?.key === key) last.times++;
      else places.push({ key, times: 1 });
    }
    return places.map(({ key, times }) => `${c.where(firstPositionOf(key)[0])}${times > 1 ? ` (${times} ${text('vezes', 'times')})` : ''}`).join(' – ');
  };
  const neck = (names: string) => (
    <Fretboard frets={5} stringLabels="name" showFretNumbers zone={FIRST_POSITION}
      markers={[...new Set(pitchKeys(names))].map(key => r.marker(firstPositionOf(key)[0], key))} />
  );
  const alternate = text('Palhetada alternada', 'Alternate picking');

  const lessons: Record<FineRhythmLessonId, LessonStep[]> = {
    semicolcheias: [
      step('Quatro sons em um tempo', 'Four sounds in one beat',
        <>
          A semicolcheia vale um quarto de tempo: quatro cabem num tempo, o dobro das colcheias. Sozinha, ela tem duas
          bandeirolas; em grupo, duas barras de ligação. Para contar, ponha duas sílabas novas entre as que você já usa:{' '}
          {counted('1 i e a')}. O número continua no tempo e o “e” continua bem no meio; o “i” e o “a” ficam entre eles.
          Esta linha se conta {counted(FOUR)}. Em Ouvir, o clique marca só os tempos: a primeira das quatro cai no clique,
          e as outras três vêm antes do próximo.
        </>,
        <>
          A sixteenth note lasts a quarter of a beat: four fit in one beat, twice as many as eighths. On its own it has two
          flags; in a group, two beams. To count them, put two new syllables between the ones you know:{' '}
          {counted('1 e & a')}, said “one ee and uh”. The number stays on the beat and the “&” stays exactly halfway; the
          “e” and the “a” fall between them. This line is counted {counted(FOUR)}. In Listen the click marks only the
          beats: the first of the four is on the click, and the other three come before the next one.
        </>,
        <>
          {rhythm(FOUR)}
          {listen(hear(FOUR))}
        </>),
      step('A segunda barra mostra as rápidas', 'The second beam shows the quick ones',
        <>
          Num tempo também cabem uma colcheia e duas semicolcheias. A primeira barra de ligação une as três notas; a segunda
          une só as duas semicolcheias, e é ela que diz onde estão as notas rápidas. Com a colcheia na frente,{' '}
          {counted('1 e a')}: uma longa e duas curtas, o galope de muitos riffs de rock e metal. Com a colcheia no fim,{' '}
          {counted('1 i e')}: duas curtas e uma longa. As duas figuras têm três notas: antes de tocar, procure de que lado
          está a segunda barra.
        </>,
        <>
          One beat also holds an eighth and two sixteenths. The first beam joins all three notes; the second joins only the
          two sixteenths, and it tells you where the quick notes are. With the eighth first, {counted('1 & a')}: one long
          and two short, the gallop of many rock and metal riffs. With the eighth last, {counted('1 e &')}: two short and
          one long. Both figures have three notes, so before you play, look for the side the second beam is on.
        </>,
        <>
          <div className="notation-stack">
            {figure(text('Colcheia na frente', 'Eighth first'), rhythm(EIGHTH_FIRST))}
            {figure(text('Colcheia no fim', 'Eighth last'), rhythm(EIGHTH_LAST))}
          </div>
          {listen(hear(EIGHTH_FIRST, text('Ouvir: colcheia na frente', 'Listen: eighth first')), hear(EIGHTH_LAST, text('Ouvir: colcheia no fim', 'Listen: eighth last')))}
        </>),
      step('A pausa de semicolcheia', 'The sixteenth rest',
        <>
          A pausa de semicolcheia lembra a de colcheia, em forma de 7, mas com duas bolinhas em vez de uma: tantas quantas
          são as bandeirolas da nota. Aqui ela está no tempo 1: conte o número em silêncio e entre no “i”. No tempo 3 a pausa
          é de colcheia: ela ocupa o número e o “i”, e a nota só entra no “e”. Contagem: {counted(RESTS)}. É fácil adiantar
          essas entradas. Diga o número junto com o clique, em voz baixa, e só depois toque.
        </>,
        <>
          The sixteenth rest looks like the eighth rest, shaped like a 7, but with two dots instead of one: as many as the
          note has flags. Here it is on beat 1: count the number silently and come in on the “e”. On beat 3 the rest is an
          eighth: it takes the number and the “e”, and the note comes in only on the “&”. Counted: {counted(RESTS)}. These
          entries are easy to rush. Say the number under your breath with the click, and only then play.
        </>,
        <>
          {rhythm(RESTS)}
          {listen(hear(RESTS))}
        </>),
      step('A mão vai duas vezes mais rápido', 'The hand goes twice as fast',
        <>
          Nas colcheias, a mão da palheta descia no número e subia no “e”. Nas semicolcheias ela faz quatro movimentos por
          tempo: desce no número, sobe no “i”, desce no “e” e sobe no “a”. Repare: o “e” agora é para baixo. A mão mantém
          esse vaivém na linha inteira. Onde há uma nota longa ou uma pausa, ela passa por cima da corda sem tocar, e assim
          a próxima nota já encontra a palheta do lado certo. Nesta linha, {strokeWords(HAND, lang)}.
        </>,
        <>
          On eighths, the picking hand came down on the number and up on the “&”. On sixteenths it makes four strokes a beat:
          down on the number, up on the “e”, down on the “&” and up on the “a”. Notice that the “&” is now a downstroke. The
          hand keeps this motion through the whole line. Where there is a long note or a rest it passes over the string
          without touching it, so the next note finds the pick on the right side. In this line, {strokeWords(HAND, lang)}.
        </>,
        <>
          {rhythm(HAND)}
          <StrokeStrip strokes={handStrokes(HAND, SIXTEENTH)} label={alternate} />
          {listen(hear(HAND))}
        </>),
      step('Leia por tempos', 'Read by the beat',
        <>
          Você já conhece todas as figuras desta linha. Não leia nota por nota: olhe o grupo de cada tempo, reconheça a
          forma e passe ao próximo. A semínima e a mínima dão um respiro para olhar adiante. Conte em voz alta antes de
          tocar e confira: {counted(BY_BEATS)}.
        </>,
        <>
          You already know every figure in this line. Do not read it note by note: look at the group of each beat, recognize
          its shape and move on to the next. The quarter note and the half note give you a moment to look ahead. Count out
          loud before you play, then check: {counted(BY_BEATS)}.
        </>,
        <>
          {rhythm(BY_BEATS)}
          {listen(hear(BY_BEATS))}
        </>),
      step('No seu instrumento', 'On your guitar',
        <>
          Um riff nas cordas graves: {route(GALLOP_KEYS)}. Primeiro só o ritmo: encoste os dedos nas cordas sem apertar e
          faça a palhetada, contando {counted(GALLOP)}. Quando o vaivém estiver firme, ponha as notas. As colcheias saem
          todas para baixo, e só o “i” e o “a” saem para cima. Comece bem devagar, por volta de 50 batidas por minuto; Ouvir
          toca a 60.
        </>,
        <>
          A riff on the low strings: {route(GALLOP_KEYS)}. Rhythm first: rest your fingers on the strings without pressing
          and play only the strokes, counting {counted(GALLOP)}. When the motion is steady, add the notes. Every eighth is
          a downstroke, and only the “e” and the “a” are upstrokes. Start slowly, at about 50 beats a minute; Listen plays
          at 60.
        </>,
        <>
          {rhythm(GALLOP, { counts: false })}
          {neck(GALLOP_KEYS)}
          {listen(hear(GALLOP))}
        </>),
    ],

    'colcheia-pontuada': [
      step('A colcheia pontuada', 'The dotted eighth',
        <>
          O ponto soma metade do valor. Na colcheia, ½ + ¼ = ¾ de tempo: três das quatro partes. Sobra uma, e quem costuma
          ocupá-la é uma semicolcheia, unida à colcheia por uma barra de ligação inteira e um pedacinho da segunda. Conte as
          quatro partes por dentro: toque no número, segure pelo “i” e pelo “e”, e toque a curta no “a”, bem perto do tempo
          seguinte. Na contagem escrita só aparece o que começa: {counted(DOTTED)}.
        </>,
        <>
          The dot adds half the value. For an eighth, ½ + ¼ = ¾ of a beat: three of its four parts. One is left, and it
          usually goes to a sixteenth, joined to the eighth by one full beam and a short piece of the second. Count the four
          parts inside your head: play on the number, hold through the “e” and the “&”, and play the short one on the “a”,
          right before the next beat. The written count shows only what starts: {counted(DOTTED)}.
        </>,
        <>
          {rhythm(DOTTED)}
          {listen(hear(DOTTED))}
        </>),
      step('A dupla ao contrário', 'The pair turned around',
        <>
          A semicolcheia também pode vir primeiro: {counted('1 i')}. A nota do tempo é curtíssima, e a segunda entra logo em
          seguida e segura até o próximo tempo. As duas duplas têm as mesmas figuras, e duas coisas mostram a ordem: o ponto
          fica ao lado da nota longa, e o pedacinho da segunda barra fica junto da curta. Ouça uma depois da outra: na
          primeira, a nota curta leva ao tempo seguinte; na segunda, ela é o próprio tempo.
        </>,
        <>
          The sixteenth can also come first: {counted('1 e')}. The note on the beat is very short, and the second one comes
          in right after it and holds until the next beat. Both pairs have the same values, and two things show their order:
          the dot is beside the long note, and the short piece of the second beam is at the short one. Listen to one after
          the other: in the first, the short note leads into the next beat; in the second, it is the beat itself.
        </>,
        <>
          <div className="notation-stack">
            {figure(text('Longa e curta', 'Long, short'), rhythm(DOT_FIRST))}
            {figure(text('Curta e longa', 'Short, long'), rhythm(DOT_LAST))}
          </div>
          {listen(hear(DOT_FIRST, text('Ouvir: longa e curta', 'Listen: long, short')), hear(DOT_LAST, text('Ouvir: curta e longa', 'Listen: short, long')))}
        </>),
      step('Semicolcheia, colcheia, semicolcheia', 'Sixteenth, eighth, sixteenth',
        <>
          Aqui a nota longa fica no meio: {counted('1 i a')}. Ela entra no “i” e continua soando quando o “e” passa, sem que
          nada comece nele. É uma síncope dentro do tempo, a cara do samba e do choro e muito usada no funk. Na palhetada, a
          mão segue o vaivém de sempre: baixo, cima, uma descida no ar, cima. Esta linha se conta {counted(SYNCOPATED)}. Se
          as três notas saírem iguais, a do meio está curta: segure-a até passar o “e”.
        </>,
        <>
          Here the long note is in the middle: {counted('1 e a')}. It comes in on the “e” and keeps sounding while the “&”
          goes by, with nothing starting on it. This is syncopation inside the beat, at home in funk and in Brazilian samba
          and choro. The picking hand keeps its usual motion: down, up, a downstroke in the air, up. This line is counted{' '}
          {counted(SYNCOPATED)}. If the three notes come out even, the middle one is too short: hold it until the “&” has
          passed.
        </>,
        <>
          {rhythm(SYNCOPATED)}
          <StrokeStrip strokes={handStrokes(SYNCOPATED, SIXTEENTH)} label={alternate} />
          {listen(hear(SYNCOPATED))}
        </>),
      step('As mesmas entradas, com pausa', 'The same attacks, with a rest',
        <>
          Um ritmo pode ter as mesmas entradas e notas mais curtas. Estas duas linhas são palhetadas nos mesmos lugares; na
          segunda, uma pausa de semicolcheia corta cada nota longa. Quem faz isso é a mão que pressiona as cordas: para a
          pausa, alivie a pressão sem tirar o dedo da corda. A primeira se conta {counted(HELD)}. A segunda, {counted(CUT)}:
          só entrou o “e” das pausas, em silêncio.
        </>,
        <>
          A rhythm can have the same attacks and shorter notes. These two lines are picked at the same places; in the second,
          a sixteenth rest cuts each long note short. The fretting hand does this: for the rest, ease the pressure without
          lifting the finger off the string. The first is counted {counted(HELD)}. The second, {counted(CUT)}: all it adds
          is the silent “&” of the rests.
        </>,
        <>
          <div className="notation-stack">
            {figure(text('Notas longas seguradas', 'Long notes held'), rhythm(HELD))}
            {figure(text('Notas longas cortadas', 'Long notes cut short'), rhythm(CUT))}
          </div>
          {listen(hear(HELD, text('Ouvir: seguradas', 'Listen: held')), hear(CUT, text('Ouvir: cortadas', 'Listen: cut short')))}
        </>),
      step('Um pouco antes do tempo', 'Just ahead of the beat',
        <>
          Uma nota que entra no “a” pode estar ligada ao tempo seguinte. O ouvido espera a nota no 3, e ela chega uma
          semicolcheia antes: é a antecipação, comum em riffs e na guitarra base. Palhete no “a” do 2 e segure. No 3 a mão
          desce sem tocar a corda, e você conta o 3 mesmo assim: {counted(EARLY)}. A ligadura está ali para você ver onde
          cai o tempo 3.
        </>,
        <>
          A note that comes in on the “a” can be tied to the next beat. The ear expects it on 3, and it arrives a sixteenth
          early: this is an anticipation, or push, common in riffs and rhythm guitar. Pick on the “a” of 2 and hold. On 3 the
          hand comes down without touching the string, and you count the 3 anyway: {counted(EARLY)}. The tie is there so
          that you can see where beat 3 falls.
        </>,
        <>
          {rhythm(EARLY, { tab: true })}
          {listen(hear(EARLY))}
        </>),
      step('No seu instrumento', 'On your guitar',
        <>
          Um riff com as três figuras: {route(RIFF_KEYS)}. Conte as quatro partes de cada tempo e toque só onde algo começa:{' '}
          {counted(RIFF)}. A última nota entra no “a” do 3 e atravessa o 4: segure até o fim do compasso. Com o vaivém de
          semicolcheias, as notas do número saem para baixo, e as do “i” e do “a”, para cima. Toque cada tempo sozinho
          algumas vezes, depois junte dois, e só então o compasso inteiro.
        </>,
        <>
          A riff with all three figures: {route(RIFF_KEYS)}. Count the four parts of each beat and play only where something
          starts: {counted(RIFF)}. The last note comes in on the “a” of 3 and rings through 4: hold it to the end of the
          measure. With the sixteenth motion, notes on a number are downstrokes, and those on the “e” and the “a” are
          upstrokes. Play each beat on its own a few times, then two together, and only then the whole measure.
        </>,
        <>
          {rhythm(RIFF, { counts: false })}
          {neck(RIFF_KEYS)}
          {listen(hear(RIFF))}
        </>),
    ],

    tercinas: [
      step('Três no lugar de duas', 'Three in the time of two',
        <>
          Num tempo cabem duas colcheias. Com um 3 escrito junto ao grupo, cabem três, iguais entre si: é a tercina. Cada
          nota dura um terço do tempo, um pouco menos que uma colcheia comum. Conte {counted('1 tri pla')}: o número no
          tempo, e o “tri” e o “pla” dividindo o resto em partes iguais. Esta linha se conta {counted(TRIPLETS)}. Diga as
          três sílabas por igual, sem parar na primeira.
        </>,
        <>
          Two eighths fit in a beat. With a 3 written by the group, three fit, all equal: this is a triplet. Each note lasts
          a third of the beat, a little less than an ordinary eighth. Count {counted('1 trip let')}: the number on the beat,
          and “trip” and “let” splitting the rest evenly. This line is counted {counted(TRIPLETS)}. Say the three syllables
          evenly, without leaning on the first.
        </>,
        <>
          {rhythm(TRIPLETS)}
          {listen(hear(TRIPLETS))}
        </>),
      step('Duas, três iguais, três desiguais', 'Two, an even three, an uneven three',
        <>
          Ouça as três linhas em sequência; o clique é o mesmo. Duas colcheias dividem o tempo ao meio. A tercina divide em
          três partes iguais. Uma colcheia com duas semicolcheias também tem três notas, mas a primeira dura o dobro das
          outras. O erro mais comum é tocar a tercina assim, com a primeira esticada e as outras duas correndo. Se isso
          acontecer, volte a falar as sílabas: {counted('1 tri pla')} tem três partes iguais, {counted('1 e a')} não.
        </>,
        <>
          Listen to the three lines one after another; the click is the same. Two eighths split the beat in half. The triplet
          splits it in three equal parts. An eighth and two sixteenths are three notes too, but the first lasts twice as long
          as the others. The commonest mistake is to play the triplet that way, stretching the first and rushing the other
          two. If that happens, go back to the syllables: {counted('1 trip let')} has three equal parts,{' '}
          {counted('1 & a')} does not.
        </>,
        <>
          <div className="notation-stack">
            {figure(text('Duas colcheias', 'Two eighths'), rhythm(TWO))}
            {figure(text('Tercina de colcheias', 'Eighth-note triplet'), rhythm(THREE))}
            {figure(text('Colcheia e duas semicolcheias', 'Eighth and two sixteenths'), rhythm(UNEVEN))}
          </div>
          {listen(hear(TWO, text('Ouvir: duas', 'Listen: two')), hear(THREE, text('Ouvir: tercina', 'Listen: triplet')), hear(UNEVEN, text('Ouvir: desiguais', 'Listen: uneven')))}
        </>),
      step('Dentro do colchete', 'Inside the bracket',
        <>
          O 3 divide o tempo em três partes, mas nem sempre há uma nota em cada uma. Uma semínima dentro da tercina ocupa duas
          partes: longa e curta no tempo 1, curta e longa no tempo 2. Uma pausa de colcheia ocupa uma: no tempo 3 o “tri” fica
          em silêncio. Quando a barra de ligação não une o grupo todo, um colchete mostra até onde vai o 3. Pense sempre as
          três sílabas e toque só as que têm nota: {counted(INSIDE)}.
        </>,
        <>
          The 3 splits the beat in three parts, but there is not always a note on each. A quarter inside the triplet takes two
          parts: long and short on beat 1, short and long on beat 2. An eighth rest takes one: on beat 3 the “trip” is
          silent. Where a beam does not join the whole group, a bracket shows how far the 3 reaches. Always think the three
          syllables and play only those with a note: {counted(INSIDE)}.
        </>,
        <>
          {rhythm(INSIDE)}
          {listen(hear(INSIDE))}
        </>),
      step('Três semínimas em dois tempos', 'Three quarters over two beats',
        <>
          Com um 3, três semínimas ocupam o lugar de duas, ou seja, dois tempos. Para acertá-las, pense nas seis notas de
          duas tercinas de colcheias e toque uma sim, uma não: a primeira no número, a segunda no “pla” e a terceira no “tri”
          do tempo seguinte, {counted(WIDE)}. O tempo 2 passa enquanto a segunda nota soa. Bata o pé nos tempos e deixe essas
          três notas flutuarem por cima dele.
        </>,
        <>
          With a 3, three quarter notes take the time of two, which is two beats. To place them, think of the six notes of two
          eighth-note triplets and play every other one: the first on the number, the second on the “let” and the third on
          the “trip” of the next beat, {counted(WIDE)}. Beat 2 goes by while the second note sounds. Tap your foot on the
          beats and let the three notes float over it.
        </>,
        <>
          <div className="notation-stack">
            {figure(text('Seis colcheias de tercina', 'Six triplet eighths'), rhythm(SIX))}
            {figure(text('Uma sim, uma não: três semínimas', 'Every other one: three quarters'), rhythm(WIDE))}
          </div>
          {listen(hear(SIX, text('Ouvir: as seis', 'Listen: all six')), hear(WIDE, text('Ouvir: as três', 'Listen: the three')))}
        </>),
      step('Duas palhetadas para a tercina', 'Two ways to pick a triplet',
        <>
          Três é ímpar, e isso muda a mão da palheta. Se ela seguir alternando, faz baixo, cima, baixo num tempo e cima,
          baixo, cima no outro: o movimento não muda, mas o segundo tempo começa para cima, e é preciso cuidar para que ele
          soe tão firme quanto o primeiro. A outra opção é repetir baixo, cima, baixo em todos os tempos: o número sai sempre
          para baixo, mas há duas descidas seguidas, da última nota para o tempo seguinte. Pratique as duas devagar; quando o
          andamento sobe, a alternada costuma ser a mais leve.
        </>,
        <>
          Three is odd, and that changes the picking hand. If it keeps alternating, it goes down, up, down on one beat and up,
          down, up on the next: the motion never changes, but the second beat starts on an upstroke, and it takes care to make
          it as firm as the first. The other way is to repeat down, up, down on every beat: the number is always a
          downstroke, but there are two downstrokes in a row, from the last note to the next beat. Practice both slowly; as
          the tempo rises, alternating is usually the lighter of the two.
        </>,
        <>
          {rhythm(IN_THREES)}
          <div className="notation-stack">
            {figure(text('Alternando sempre', 'Always alternating'),
              <StrokeStrip strokes={handStrokes(IN_THREES, THIRD)} label={text('Alternando sempre', 'Always alternating')} />)}
            {figure(text('Baixo, cima, baixo em cada tempo', 'Down, up, down on every beat'),
              <StrokeStrip strokes={handStrokes(IN_THREES, THIRD, [true, false, true])} label={text('Baixo, cima, baixo em cada tempo', 'Down, up, down on every beat')} />)}
          </div>
          {listen(hear(IN_THREES))}
        </>),
      step('No seu instrumento', 'On your guitar',
        <>
          Uma frase de blues na primeira posição: {route(BLUES_KEYS)}. Conte {counted(BLUES)}. No tempo 3 a tercina é longa e
          curta: segure a primeira nota pelo “tri” e toque a segunda no “pla”. Escolha uma das duas palhetadas e mantenha-a
          até o fim. Toque com o pé marcando os tempos: as três notas têm de caber iguais entre duas batidas. Depois confira
          com Ouvir.
        </>,
        <>
          A blues phrase in first position: {route(BLUES_KEYS)}. Count {counted(BLUES)}. On beat 3 the triplet is long and
          short: hold the first note through “trip” and play the second on “let”. Choose one of the two ways of picking and
          keep it to the end. Play with your foot tapping the beats: the three notes must fit evenly between two taps. Then
          check it with Listen.
        </>,
        <>
          {rhythm(BLUES, { counts: false })}
          {neck(BLUES_KEYS)}
          {listen(hear(BLUES))}
        </>),
    ],

    swing: [
      step('O que a indicação pede', 'What the mark asks for',
        <>
          Em muitas partituras de jazz e de blues, as colcheias são escritas iguais e tocadas desiguais: a do tempo mais longa,
          a do “e” mais curta. Quem avisa é uma indicação no começo, “Swing”, muitas vezes com um desenho entre parênteses:
          duas colcheias valem o mesmo que uma semínima e uma colcheia de tercina. Ela vale até o fim da música, ou até outra
          indicação. Sem ela, toque as colcheias iguais, ou “retas”. Ouça a mesma linha dos dois jeitos.
        </>,
        <>
          In many jazz and blues charts, eighths are written even and played uneven: the one on the beat longer, the one on
          the “&” shorter. A mark at the start says so, “Swing”, often with a picture in parentheses: two eighths are worth a
          quarter and an eighth of a triplet. It holds to the end of the tune, or until another mark. Without it, play the
          eighths even, or “straight”. Listen to the same line both ways.
        </>,
        <>
          {rhythm(SWUNG)}
          {listen(hear(SWUNG, text('Ouvir com swing', 'Listen with swing'), SWING_TEMPO), hear(straight(SWUNG), text('Ouvir sem swing', 'Listen without swing'), SWING_TEMPO))}
        </>),
      step('A primeira e a última da tercina', 'The outer two of a triplet',
        <>
          Divida o tempo em três, {counted('1 tri pla')}, e deixe o “tri” sem nota: a primeira colcheia ocupa os dois
          primeiros terços, e a segunda entra no último. Estas duas linhas soam iguais. A de cima é como a partitura escreve;
          a de baixo mostra por extenso o que se toca. A contagem da linha com swing continua sendo {counted('1 e')}, e quem
          anda é o “e”: em vez de cair no meio do tempo, ele cai onde estaria o “pla”.
        </>,
        <>
          Split the beat in three, {counted('1 trip let')}, and leave “trip” without a note: the first eighth takes the first
          two thirds, and the second comes in on the last. These two lines sound the same. The upper one is how charts write
          it; the lower one spells out what is played. The swung line is still counted {counted('1 &')}, and it is the “&” that moves:
          instead of halfway through the beat, it falls where “let” would be.
        </>,
        <>
          <div className="notation-stack">
            {figure(text('Como se escreve', 'As written'), rhythm(PAIRS))}
            {figure(text('Como se toca', 'As played'), rhythm(WRITTEN_OUT))}
          </div>
          {listen(hear(PAIRS, undefined, SWING_TEMPO))}
        </>),
      step('O que muda e o que não muda', 'What moves and what stays',
        <>
          O swing mexe só com o que começa no “e”. As notas que começam no tempo ficam no lugar, sejam colcheias, semínimas ou
          mínimas. Uma tercina escrita já está em terços e não muda. Mas uma nota mais longa que começa no “e” também atrasa:
          no primeiro compasso, a semínima entra no último terço do tempo 1. Contagem: {counted(UNCHANGED)}. Ao ler, pergunte
          a cada nota: ela começa no número ou no “e”?
        </>,
        <>
          Swing touches only what starts on the “&”. Notes that start on the beat stay where they are, whether eighths,
          quarters or halves. A written triplet is in thirds already and does not change. But a longer note that starts on the
          “&” comes late too: in the first measure, the quarter comes in on the last third of beat 1. Counted:{' '}
          {counted(UNCHANGED)}. As you read, ask of each note: does it start on the number or on the “&”?
        </>,
        <>
          {rhythm(UNCHANGED)}
          {listen(hear(UNCHANGED, undefined, SWING_TEMPO))}
        </>),
      step('Quanto swing?', 'How much swing?',
        <>
          Dois para um, a proporção da tercina, é uma regra prática, boa para começar. Na música de verdade ela varia: quanto
          mais rápido o andamento, mais iguais ficam as duas colcheias, e cada músico tem o seu jeito. Copie gravações de
          ouvido. Não confunda com a colcheia pontuada e a semicolcheia: ali a proporção é três para um, a segunda nota é
          ainda mais curta, colada no tempo seguinte, e o ritmo soa mais marcado e menos solto que o swing.
        </>,
        <>
          Two to one, the triplet’s proportion, is a rule of thumb and a good place to start. In real music it varies: the
          faster the tempo, the more even the two eighths become, and every player has their own way. Copy recordings by ear.
          Do not take it for a dotted eighth and a sixteenth: there the proportion is three to one, the second note is shorter
          still, right against the next beat, and the rhythm sounds snappier and less relaxed than swing.
        </>,
        <>
          <div className="notation-stack">
            {figure(text('Swing: cerca de dois para um', 'Swing: about two to one'), rhythm(PAIRS))}
            {figure(text('Colcheia pontuada: três para um', 'Dotted eighth: three to one'), rhythm(SNAPPY))}
          </div>
          {listen(hear(PAIRS, text('Ouvir: swing', 'Listen: swing'), SWING_TEMPO), hear(SNAPPY, text('Ouvir: colcheia pontuada', 'Listen: dotted eighth'), SWING_TEMPO))}
        </>),
      step('Shuffle: o swing no acompanhamento', 'Shuffle: swing in the accompaniment',
        <>
          Shuffle é essa mesma sensação de longa e curta, tocada sem parar no acompanhamento, típica do blues e do rock and
          roll. O exemplo clássico na guitarra usa duas cordas: a 5ª corda solta com a 4ª corda na casa 2, duas vezes, e de
          novo com a 4ª corda na casa 4, duas vezes. O dedo 1 fica na casa 2, e o dedo 3 vai e volta. Embaixo da tablatura, o
          sinal quadrado é a palhetada para baixo, e o V, para cima; os números são os dedos. Aqui o ritmo está por extenso,
          em tercinas. Numa partitura ele costuma vir em colcheias comuns, às vezes só com uma palavra no começo, “Shuffle”
          ou “Swing”, sem desenho. Leia do mesmo jeito.
        </>,
        <>
          A shuffle is the same long-short feel, played without a break in the accompaniment, typical of blues and rock and
          roll. The classic example on guitar uses two strings: open string 5 with string 4 at fret 2, twice, and again with
          string 4 at fret 4, twice. Finger 1 stays at fret 2, and finger 3 comes and goes. Under the tab, the square sign is
          a downstroke and the V an upstroke; the numbers are the fingers. Here the rhythm is spelled out in triplets. A chart
          usually has plain eighths, sometimes with only a word at the start, “Shuffle” or “Swing”, and no picture. Read it
          the same way.
        </>,
        <>
          <PatternView bars={SHUFFLE} label={text('Shuffle nas cordas 5 e 4, em tablatura', 'A shuffle on strings 5 and 4, in tab')} />
          {listen(<HearButton key="shuffle" rhythm={patternSound(SHUFFLE, SWING_TEMPO)} label={text('Ouvir o shuffle', 'Listen to the shuffle')} />)}
        </>),
      step('No seu instrumento', 'On your guitar',
        <>
          Uma linha na primeira posição: {route(SWING_KEYS)}. Toque primeiro sem swing, com as colcheias iguais, contando{' '}
          {counted(SWING_LINE)}. Depois com swing: a palhetada é a mesma, para baixo no número e para cima no “e”, mas a
          subida demora um pouco mais para vir. Segure bem a nota do tempo e não acentue a curta. Compare os dois jeitos com
          Ouvir. Depois faça o shuffle do passo anterior no mesmo andamento.
        </>,
        <>
          A line in first position: {route(SWING_KEYS)}. Play it first without swing, the eighths even, counting{' '}
          {counted(SWING_LINE)}. Then with swing: the picking is the same, down on the number and up on the “&”, but the
          upstroke waits a little longer. Hold the note on the beat, and do not accent the short one. Compare both ways with
          Listen. Then play the shuffle of the step before at the same tempo.
        </>,
        <>
          {rhythm(SWING_LINE, { counts: false })}
          {neck(SWING_KEYS)}
          {listen(hear(SWING_LINE, text('Ouvir com swing', 'Listen with swing'), SWING_TEMPO), hear(straight(SWING_LINE), text('Ouvir sem swing', 'Listen without swing'), SWING_TEMPO))}
        </>),
    ],
  };

  return <LessonShell title={t(`games.${id}`)} steps={lessons[id]} onExit={onExit} onPractice={onPractice} />;
}

/** One movement of the picking hand, and whether it plays a note or passes over the string. */
export interface Stroke { onset: number; down: boolean; plays: boolean }

/**
 * The movements of the picking hand over the first measure of a line, one every `step` ticks: down and up in turn, or
 * by a `pattern` of downs that starts again on every beat.
 */
export function handStrokes(line: RhythmLine, step: number, pattern?: readonly boolean[]): Stroke[] {
  const placed = placeEvents(line).filter(p => p.measure === 0);
  const picked = placed.filter((p, i) => !isRest(p.event) && !(i > 0 && (placed[i - 1].event as NoteEvent).tie)).map(p => p.onsetTicks);
  return Array.from({ length: METERS[line.meter].measure / step }, (_, k) => ({
    onset: k * step, down: pattern ? pattern[k % pattern.length] : k % 2 === 0, plays: picked.includes(k * step),
  }));
}

/** The strokes that play, in words: "down on 1, down on the “&” of 1, up on the “a” of 1". */
function strokeWords(line: RhythmLine, language: Language): string {
  const pt = language === 'pt';
  return handStrokes(line, SIXTEENTH).filter(s => s.plays)
    .map(s => `${s.down ? (pt ? 'para baixo' : 'down') : (pt ? 'para cima' : 'up')} ${atCount(s.onset, language)}`).join(', ');
}

/** The picking hand's movements under a measure, each with its count: the ones that play in full ink, the others faint. Screen readers get a list. */
function StrokeStrip({ strokes, label }: { strokes: Stroke[]; label: string }) {
  const { lang } = useI18n();
  const say = ({ onset, down, plays }: Stroke) => {
    const way = down ? (lang === 'pt' ? 'para baixo' : 'down') : (lang === 'pt' ? 'para cima' : 'up');
    return `${spokenCountAt(onset, lang)}: ${way}${plays ? '' : lang === 'pt' ? ', sem tocar' : ', passing over'}`;
  };
  return (
    <ol className="stroke-strip" aria-label={label} style={{ gridTemplateColumns: `repeat(${strokes.length}, minmax(28px, 44px))` }}>
      {strokes.map(s => (
        <li key={s.onset} className={s.plays ? 'stroke-on' : 'stroke-off'}>
          <span aria-hidden="true" className="stroke-count">{countSyllable(s.onset, '4/4', lang)}</span>
          <span aria-hidden="true" className="stroke-arrow">{s.down ? '↓' : '↑'}</span>
          <span className="visually-hidden">{say(s)}</span>
        </li>
      ))}
    </ol>
  );
}
