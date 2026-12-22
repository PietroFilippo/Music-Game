import type { ComponentProps, ReactNode } from 'react';
import { Fretboard, type FretMarker, type MarkerTone } from '../components/Fretboard';
import { GuitarTab } from '../components/GuitarTab';
import { HearButton } from '../components/HearButton';
import { LessonShell, type LessonStep } from '../components/LessonShell';
import { MeasureNotation } from '../components/MeasureNotation';
import { RhythmFigure } from '../components/RhythmFigure';
import { StaffDiagram } from '../components/StaffDiagram';
import { MELODIES, melodyLine } from '../games/module-one/melodies';
import { nameAfter } from '../games/module-one/names';
import { NECK_NOTES } from '../games/module-one/neck';
import type { ModuleOneId } from '../games/module-one/questions';
import { evenSound } from '../games/module-one/sound';
import { FIRST_POSITION, firstPositionOf, parseVexKey } from '../games/module-five/common';
import { countingSound, onePitchLine, readingLine } from '../games/module-five/counting';
import { useI18n } from '../hooks/useI18n';
import { naturalAt, naturalFrets, OPEN_STRING_LETTERS, soundingMidi, type FretPosition } from '../music/guitar';
import { inNotation, LETTERS, noteLabel, shortNoteLabel, type LetterNote } from '../music/notes';
import { beatLabel, RHYTHM_VALUES, type RhythmId } from '../music/rhythm';
import { describeLine, describeMelody, describeNotes } from '../music/staff-place';
import { placeEvents, spokenCounts, writtenKey, type RhythmLine } from '../music/timing';
import { useSettings } from '../SettingsContext';
import type { LessonProps } from './index';

const LOW_TO_HIGH = [5, 4, 3, 2, 1, 0];
const open = (string: number): FretPosition => ({ string, fret: 0 });
/** The naturals of string 1, open to fret 12. */
const FIRST_STRING = naturalFrets(0).map(fret => ({ string: 0, fret }));

export function ModuleOneLesson({ id, onExit, onPractice }: LessonProps & { id: ModuleOneId }) {
  const { t, lang } = useI18n();
  const { settings } = useSettings();
  // The lesson on the notes' two kinds of names shows both, whatever the setting.
  const text = (pt: string, en: string) => id === 'notacao-alfabetica'
    ? (lang === 'pt' ? pt : en) : inNotation(lang === 'pt' ? pt : en, settings.notation, lang);
  const step = (ptTitle: string, enTitle: string, pt: string, en: string, visual: ReactNode): LessonStep => ({
    title: text(ptTitle, enTitle),
    body: <p className="lesson-copy">{text(pt, en)}</p>,
    visual,
  });
  const name = (letter: LetterNote) => noteLabel(letter, settings.notation, lang);
  const short = (letter: LetterNote) => shortNoteLabel(letter, settings.notation, lang);
  const letterOf = (key: string) => parseVexKey(key).letter;

  // Listen buttons sit on their own row, under the diagram they play.
  const listen = (...buttons: ComponentProps<typeof HearButton>[]) =>
    <div className="lesson-listen">{buttons.map((b, i) => <HearButton key={i} {...b} />)}</div>;
  const play = (keys: readonly string[]) => listen({ rhythm: evenSound(keys) });
  const sequence = (items: string[], arrow = '→') => <div className="note-sequence">
    {items.map((item, i) => <span key={i}>{i > 0 && `${arrow} `}{item}</span>)}
  </div>;

  /** Notes on a staff, with their names (or other labels) under it; `lit` ones in the accent. */
  const staff = (keys: readonly string[], { clef = 'treble', labels, lit = [], width = 100 + keys.length * 60, ...rest }: {
    clef?: 'treble' | 'none'; labels?: (string | undefined)[]; lit?: readonly string[];
  } & Partial<ComponentProps<typeof StaffDiagram>> = {}) => (
    <StaffDiagram clef={clef} width={Math.max(260, width)} height={175} label={describeNotes(keys, lang, { clef: clef !== 'none', names: labels })}
      notes={keys.map((vexKey, i) => ({ vexKey, label: labels?.[i], highlight: lit.includes(vexKey), ...(clef === 'none' ? { duration: 'q' } : {}) }))} {...rest} />
  );
  const namesOf = (keys: readonly string[]) => keys.map(key => short(letterOf(key)));

  const at = (p: FretPosition, tone: MarkerTone = 'accent', label = short(naturalAt(p)!)): FretMarker => ({ ...p, tone, label });
  const placed = (keys: readonly string[], tone?: MarkerTone) => keys.map(key => at(firstPositionOf(key)[0], tone));
  const board = (markers: FretMarker[], props: ComponentProps<typeof Fretboard> = {}) =>
    <Fretboard frets={5} stringLabels="number" showFretNumbers markers={markers} {...props} />;
  const openName = (string: number) => short(OPEN_STRING_LETTERS[string]);

  const figures = (ids: readonly RhythmId[]) => <div className="rhythm-reference">
    {RHYTHM_VALUES.filter(v => ids.includes(v.id)).map(v => <figure key={v.id}>
      <RhythmFigure value={v.id} label={v[lang]} />
      <figcaption><strong>{v[lang]}</strong><br />{beatLabel(v.beats, lang)}</figcaption>
    </figure>)}
  </div>;

  /** A line of music on the staff alone, with its counts or its notes' names under it. */
  const music = (line: RhythmLine, under: 'counts' | 'names' | 'nothing', highlight?: number) => {
    const names = placeEvents(line).map(p => (p.event.rest ? '' : short(letterOf(writtenKey(p.event)))));
    const said = under === 'counts' ? ` ${text('Contagem escrita embaixo', 'Counts written below')}: ${spokenCounts(line, lang)}.`
      : under === 'names' ? ` ${text('Nomes escritos embaixo', 'Names written below')}: ${names.join(', ')}.` : '';
    return <MeasureNotation line={line} tab={false} highlightIndex={highlight} counts={under === 'counts'} names={under === 'names' ? names : undefined}
      label={`${(id === 'primeiras-melodias' ? describeMelody : describeLine)(line, lang, { highlight })}${said}`} />;
  };
  const counted = (line: RhythmLine, highlight?: number) => <>{music(line, 'counts', highlight)}{listen(countingSound(line))}</>;

  // From Sound to Paper.
  const firstNotes = ['g/4', 'b/4', 'a/4', 'c/5'];
  const archNotes = ['e/4', 'g/4', 'c/5', 'a/4'];
  const lowHigh = ['e/4', 'e/5'];
  const oneString = [1, 3, 5, 8].map(fret => ({ string: 0, fret }));
  const upAndBack = ['e/5', 'f/5', 'g/5', 'f/5'];

  // Note Names: C to C (string 5, fret 3 to string 2, fret 1), as sounding pitches.
  const scale = ['c/4', 'd/4', 'e/4', 'f/4', 'g/4', 'a/4', 'b/4', 'c/5'].map(key => soundingMidi(firstPositionOf(key)[0]));
  const skipping = Array.from({ length: 8 }, (_, i) => nameAfter('C', 2 * i));
  const cards = (letters: readonly LetterNote[]) => letters.map(letter => <div className="reference-card" key={letter}>
    <strong>{letter}</strong>{noteLabel(letter, 'solfege', lang)}
  </div>);

  // The Staff.
  const stairs = ['e/4', 'f/4', 'g/4', 'a/4', 'b/4'];
  const skips = ['e/4', 'g/4', 'b/4', 'd/5'];
  const stepsAndSkip = ['b/4', 'c/5', 'd/5', 'b/4', 'd/5'];

  // Treble Clef and Landmark Notes.
  const landmarks = ['g/4', 'b/4', 'e/5'];
  const around = ['f/4', 'g/4', 'a/4', 'b/4', 'c/5', 'd/5', 'e/5', 'f/5'];
  const twice = ['e/4', 'e/5', 'f/4', 'f/5'];
  const onLines = ['e/4', 'g/4', 'b/4', 'd/5', 'f/5'];
  const inSpaces = ['f/4', 'a/4', 'c/5', 'e/5'];

  // From the Staff to the Neck.
  const middleStrings = ['g/4', 'a/4', 'b/4', 'c/5', 'd/5'];
  const topString = ['e/5', 'f/5', 'g/5'];
  const fourthString = ['e/4', 'f/4'];

  // How Long Notes Last, and Beat and Measure: on the open 3rd string.
  const g = 'g/4';
  const halving = onePitchLine('w | h h | q q q q | 8 8 8 8 8 8 8 8', g);
  const twoMeasures = readingLine('q q q q | q q q q', ['g/4', 'a/4', 'b/4', 'a/4', 'g/4', 'b/4', 'd/5', 'b/4']);
  const pulse = countingSound(onePitchLine('w', g)).rhythm!;

  // First Melodies.
  const [, skippingUp, , comingDown] = MELODIES;
  const melody = melodyLine(skippingUp);
  const longer = readingLine('q q q q | q q h | q q q q | w',
    ['g/4', 'b/4', 'a/4', 'b/4', 'c/5', 'a/4', 'g/4', 'e/5', 'd/5', 'c/5', 'b/4', 'c/5']);

  const lessons: Record<ModuleOneId, () => LessonStep[]> = {
    'som-partitura': () => [
      step('Da esquerda para a direita', 'From left to right',
        'A partitura é um desenho do som no tempo. Ela é lida da esquerda para a direita, como um texto: cada bolinha é uma nota (o traço preso a ela fica para mais tarde), e a da esquerda toca primeiro. Toque em Ouvir e acompanhe as quatro notas com os olhos.',
        'Written music is a drawing of sound in time. You read it from left to right, like text: each dot is a note (the line attached to it can wait), and the one on the left plays first. Tap Listen and follow the four notes with your eyes.',
        <>{staff(firstNotes, { clef: 'none' })}{play(firstNotes)}</>),
      step('Mais acima no papel, mais agudo no som', 'Higher on the page, higher in sound',
        'As cinco linhas se chamam pauta. Quanto mais acima a nota está na pauta, mais agudo é o som; quanto mais abaixo, mais grave. Agudo não quer dizer forte: o volume é outra coisa.',
        'The five lines are called the staff. The higher a note sits on the staff, the higher it sounds; the lower it sits, the lower it sounds. High does not mean loud: volume is something else.',
        <>{staff(lowHigh, { clef: 'none', labels: [text('grave', 'low'), text('agudo', 'high')], width: 300 })}{play(lowHigh)}</>),
      step('Na mesma corda', 'Along one string',
        'Na guitarra, há dois jeitos de mudar a altura do som. O primeiro é apertar a corda em outra casa, o espaço entre duas barrinhas de metal do braço. Quanto mais perto do corpo da guitarra, mais agudo. No desenho, o corpo fica para a direita, e a casa 1 é a primeira da esquerda.',
        'On the guitar, there are two ways to change how high a note sounds. The first is to press the string at another fret, the space between two metal bars on the neck. The closer to the guitar’s body, the higher the sound. In the drawing, the body is to the right, and fret 1 is the first on the left.',
        <>{board(oneString.map(p => at(p, 'accent', '')), { frets: 8, stringLabels: 'none' })}
          {listen({ notes: oneString.map(soundingMidi) })}</>),
      step('De uma corda para outra', 'From string to string',
        'O segundo jeito é trocar de corda. Soltas, isto é, sem apertar nada, as cordas mais finas soam mais agudas que as mais grossas. No desenho, a linha de cima é a corda mais fina, e a de baixo, a mais grossa. Ouça as seis, da mais grossa para a mais fina.',
        'The second is to change strings. Played open, with nothing pressed, thinner strings sound higher than thicker ones. In the drawing, the top line is the thinnest string and the bottom line the thickest. Listen to all six, from the thickest to the thinnest.',
        <>{board(LOW_TO_HIGH.map(s => at(open(s), 'accent', '')), { stringLabels: 'none', showFretNumbers: false })}
          {listen({ notes: LOW_TO_HIGH.map(s => soundingMidi(open(s))) })}</>),
      step('O caminho da melodia', 'The path of a melody',
        'Siga as notas com o dedo: aqui elas sobem e depois descem, e o som faz o mesmo caminho. Uma melodia também pode só subir, só descer ou repetir uma nota, que então fica na mesma altura da pauta.',
        'Follow the notes with your finger: here they go up and then down, and the sound takes the same path. A melody can also just go up, just go down, or repeat a note, which then stays at the same height on the staff.',
        <>{staff(archNotes, { clef: 'none' })}{play(archNotes)}</>),
      step('No seu instrumento', 'On your guitar',
        'Toque a corda mais grossa e depois a mais fina: grave e agudo. Depois, na corda mais fina, toque solta, aperte a casa 1, a casa 3 e volte para a 1: o som sobe duas vezes e desce uma, como no desenho. No quiz, você vai comparar alturas e escolher o desenho do que ouvir.',
        'Play the thickest string and then the thinnest: low and high. Then, on the thinnest string, play it open, press fret 1, then fret 3, and go back to fret 1: the sound goes up twice and down once, as in the drawing. In the quiz, you will compare heights and pick the drawing of what you hear.',
        <>{staff(upAndBack, { clef: 'none' })}{play(upAndBack)}</>),
    ],
    'notacao-alfabetica': () => [
      step('Sete nomes que se repetem', 'Seven names that repeat',
        'As notas naturais têm só sete nomes: Dó, Ré, Mi, Fá, Sol, Lá e Si. Depois de Si vem outro Dó, mais agudo, e a sequência recomeça. Ouça de um Dó até o próximo. Entre algumas delas há outras notas, os sustenidos e bemóis, que ficam para o Módulo 2.',
        'The natural notes have only seven names: C, D, E, F, G, A and B. After B comes another C, higher in sound, and the sequence starts again. Listen from one C to the next. Between some of them are other notes, the sharps and flats, which wait until Module 2.',
        <>{sequence([...LETTERS, 'C' as const].map(name))}{listen({ notes: scale })}</>),
      step('Cada nota tem dois nomes', 'Every note has two names',
        'As mesmas notas também são escritas com letras: Dó é C, Ré é D, Mi é E, Fá é F, Sol é G, Lá é A e Si é B. As cifras dos acordes e os afinadores usam as letras.',
        'The same notes also have solfège names: C is do, D is re, E is mi, F is fa, G is sol, A is la and B is ti. Tuners and chord symbols use the letters; much of the world says do, re, mi.',
        cards(LETTERS)),
      step('Subindo', 'Going up',
        'Subir, do grave para o agudo, é andar para a frente na sequência: depois de Mi vem Fá. O ponto que mais engana é a virada: depois de Sol (G) vem Lá (A), e depois de Si (B) vem Dó (C).',
        'Going up, from low to high, means moving forward in the sequence: after E comes F. The part that trips people up is the turn: after G comes A, and after B comes C.',
        sequence((['E', 'F', 'G', 'A', 'B', 'C', 'D'] as const).map(name))),
      step('Descendo', 'Going down',
        'Descer é dizer a sequência ao contrário: Dó, Si, Lá, Sol, Fá, Mi, Ré, Dó. As melodias descem tanto quanto sobem, então vale treinar as duas direções até elas saírem sem pensar.',
        'Going down is saying the sequence backward: C, B, A, G, F, E, D, C. Melodies go down as often as they go up, so practice both directions until they come without thinking.',
        <>{sequence((['C', 'B', 'A', 'G', 'F', 'E', 'D', 'C'] as const).map(name))}{listen({ notes: [...scale].reverse() })}</>),
      step('Pulando uma nota', 'Skipping a note',
        'Pular uma nota é passar por cima da vizinha: de Dó a Mi, de Mi a Sol. Pulando sempre, você passa pelas sete e volta ao Dó. Guarde esta ordem: é a que aparece quando se lê a pauta só pelas linhas ou só pelos espaços.',
        'To skip a note is to pass over the one next door: from C to E, from E to G. If you keep skipping, you go through all seven and come back to C. Keep this order in mind: it is the one you get when you read only the lines of the staff, or only the spaces.',
        sequence(skipping.map(name))),
      step('No seu instrumento', 'On your guitar',
        'Na corda mais fina, que solta é Mi, toque estas casas dizendo os nomes; depois volte dizendo ao contrário. De Mi a Fá e de Si a Dó é só uma casa; entre as outras vizinhas, são duas. No quiz, você vai completar a sequência e trocar nomes por letras.',
        'On the thinnest string, which is E when open, play these frets saying the names; then come back saying them in reverse. From E to F and from B to C is only one fret; between the other neighbors it is two. In the quiz, you will complete the sequence and match letters with their other names.',
        <>{board(FIRST_STRING.map(p => at(p)), { frets: 12, stringLabels: 'none' })}
          {listen({ notes: FIRST_STRING.map(soundingMidi) })}</>),
    ],
    'cordas-afinacao': () => [
      step('Seis cordas, numeradas de 1 a 6', 'Six strings, numbered 1 to 6',
        'As cordas são numeradas da mais fina para a mais grossa. A 1ª corda é a mais fina e aguda; a 6ª é a mais grossa e grave. Segurando a guitarra para tocar, a 1ª corda é a que fica mais perto do chão.',
        'Strings are numbered from the thinnest to the thickest. String 1 is the thinnest and highest-sounding; string 6 is the thickest and lowest. When you hold the guitar to play, string 1 is the one closest to the floor.',
        <Fretboard frets={5} stringLabels="number" highlightStrings={[0, 5]} />),
      step('As casas', 'The frets',
        'As barrinhas de metal do braço são os trastes, e o espaço entre dois deles é uma casa. A casa 1 fica na ponta do braço, perto das tarraxas, e os números crescem em direção ao corpo. Aperte a corda logo atrás do traste, não em cima dele. As marcas do braço costumam ficar nas casas 3, 5, 7, 9 e 12.',
        'The metal bars across the neck are the fret wires, and the space behind each one is a fret. Fret 1 is at the end of the neck, near the tuning pegs, and the numbers grow toward the body. Press the string just behind the wire, not on top of it. The marks on most necks are at frets 3, 5, 7, 9 and 12.',
        <Fretboard frets={12} whole stringLabels="number" showFretNumbers />),
      step('A 1ª corda fica em cima no diagrama', 'Diagrams put string 1 on top',
        'Nos diagramas deste app e na tablatura, a linha de cima é a 1ª corda e a de baixo é a 6ª. É o contrário do que você vê olhando para a guitarra, com a 6ª corda em cima. Na tablatura, cada número é uma casa: aqui, 3 na linha de baixo é a casa 3 da 6ª corda. O 0 é a corda solta.',
        'In this app’s diagrams and in tablature, the top line is string 1 and the bottom line is string 6. That is the opposite of what you see looking down at your guitar, where string 6 is on top. In tab, each number is a fret: here, 3 on the bottom line is fret 3 of string 6. A 0 means the open string.',
        <>
          {board([{ string: 5, fret: 3, label: '3', tone: 'accent' }], { stringLabels: 'both' })}
          <GuitarTab positions={[{ string: 5, fret: 3 }]} width={200} />
        </>),
      step('Afinação padrão', 'Standard tuning',
        'Da 6ª para a 1ª corda, as cordas soltas são Mi, Lá, Ré, Sol, Si e Mi. A 6ª e a 1ª são as duas cordas Mi: mesmo nome, uma grave e a outra aguda. Um afinador mostra as notas em letras: EADGBE.',
        'From string 6 to string 1, the open strings are E, A, D, G, B and E. Strings 6 and 1 are both E: same name, one low and one high. A tuner displays the notes as letters: EADGBE.',
        <>
          <Fretboard frets={5} stringLabels="number" markers={LOW_TO_HIGH.map(s => at(open(s)))} />
          {sequence(LOW_TO_HIGH.map(s => `${s + 1} ${openName(s)}`))}
          {listen({ notes: LOW_TO_HIGH.map(s => soundingMidi(open(s))) })}
        </>),
      step('Conferindo a afinação', 'Checking your tuning',
        'O Afinador deste app ajuda a afinar cada corda. Para conferir de ouvido, compare vizinhas: a casa 5 de uma corda soa igual à próxima corda mais fina solta. A casa 5 da 6ª corda é igual à 5ª corda solta (Lá), e assim por diante. A exceção é a 3ª corda: use a casa 4 para conferir a 2ª corda (Si).',
        'This app’s Tuner helps you tune each string. To check by ear, compare neighbors: fret 5 of a string sounds the same as the next thinner string, open. Fret 5 on string 6 equals open string 5 (A), and so on. The exception is string 3: use fret 4 to check string 2 (B).',
        board([
          at({ string: 5, fret: 5 }), at(open(4)), at({ string: 4, fret: 5 }), at(open(3)), at({ string: 3, fret: 5 }),
          at(open(2)), at({ string: 2, fret: 4 }, 'root'), at(open(1), 'root'), at({ string: 1, fret: 5 }), at(open(0)),
        ])),
      step('No seu instrumento', 'On your guitar',
        'Toque cada corda solta da 6ª para a 1ª, dizendo o número e a nota em voz alta: “6 – Mi, 5 – Lá…”. Depois volte da 1ª para a 6ª. Por fim, confira a afinação com a casa 5 (casa 4 na 3ª corda). No quiz, você vai identificar as cordas, dizer as notas delas e achar lugares pela tablatura.',
        'Play each open string from 6 to 1, saying its number and note aloud: “6 – E, 5 – A…”. Then go back from 1 to 6. Finally, check your tuning with fret 5 (fret 4 on string 3). In the quiz, you will identify the strings, name their notes and find places from tab.',
        sequence(LOW_TO_HIGH.map(s => `${s + 1} ${openName(s)}`))),
    ],
    'pauta-i': () => [
      step('Cinco linhas e quatro espaços', 'Five lines and four spaces',
        'A pauta tem cinco linhas e, entre elas, quatro espaços. As notas ficam nas linhas e também nos espaços. Notas mais graves ficam abaixo da pauta, e notas mais agudas, acima; elas aparecem mais adiante.',
        'The staff has five lines and, between them, four spaces. Notes go on the lines and in the spaces too. Lower notes go below the staff and higher notes above it; they come later.',
        <StaffDiagram width={360} />),
      step('Contamos de baixo para cima', 'Count from the bottom up',
        'As linhas são numeradas de baixo para cima, como os andares de um prédio: a 1ª é a mais baixa e a 5ª, a mais alta. Os espaços seguem a mesma regra, do 1º ao 4º.',
        'Lines are numbered from the bottom up, like the floors of a building: line 1 is the lowest and line 5 the highest. Spaces follow the same rule, from 1 to 4.',
        <StaffDiagram width={360} numberLines numberSpaces />),
      step('Na linha ou no espaço', 'On a line or in a space',
        'Quando uma nota está na linha, a linha passa pelo meio dela; não é como na escrita, em que as letras se apoiam em cima da linha. Quando está no espaço, ela cabe entre duas linhas. Aqui, a primeira está na 2ª linha e a outra, no 2º espaço.',
        'When a note is on a line, the line runs through the middle of it; it is not like handwriting, where letters sit on top of the line. When it is in a space, it fits between two lines. Here the first is on line 2 and the other in space 2.',
        staff(['g/4', 'a/4'], { clef: 'none', labels: [text('linha', 'line'), text('espaço', 'space')], width: 300, numberLines: true })),
      step('Um passo: a posição vizinha', 'A step: the place next door',
        'De uma linha para o espaço ao lado, ou de um espaço para a linha ao lado, a melodia anda um passo. Vários passos seguidos sobem ou descem a pauta como uma escada: linha, espaço, linha, espaço, linha.',
        'From a line to the space next to it, or from a space to the line next to it, the melody moves by a step. Several steps in a row climb or go down the staff like stairs: line, space, line, space, line.',
        <>{staff(stairs, { clef: 'none' })}{play(stairs)}</>),
      step('Um salto: pular uma posição', 'A skip: jumping over a place',
        'De uma linha para a linha seguinte, ou de um espaço para o espaço seguinte, a melodia pula uma posição: é um salto. É fácil de ver: as notas ficam todas em linhas ou todas em espaços. Há saltos maiores, mas estes são os primeiros a reconhecer.',
        'From one line to the next line, or from one space to the next space, the melody jumps over a place: a skip. It is easy to see: the notes are all on lines or all in spaces. There are bigger jumps, but these are the first to recognize.',
        <>{staff(skips, { clef: 'none' })}{play(skips)}</>),
      step('No seu instrumento', 'On your guitar',
        'Na 2ª corda, toque solta e depois as casas 1 e 3: são três notas vizinhas, dois passos. Agora toque solta e vá direto para a casa 3: você pulou a do meio, um salto. A pauta mostra a mesma coisa. No quiz, você vai achar linhas e espaços e dizer como a melodia anda.',
        'On string 2, play it open and then frets 1 and 3: three neighboring notes, two steps. Now play it open and go straight to fret 3: you jumped over the one in the middle, a skip. The staff shows the same thing. In the quiz, you will find lines and spaces and say how the melody moves.',
        <>{staff(stepsAndSkip, { clef: 'none' })}{play(stepsAndSkip)}</>),
    ],
    'clave-sol': () => [
      step('A clave dá nome às linhas', 'The clef gives the lines their names',
        'A pauta sozinha mostra se a melodia sobe ou desce, mas não diz os nomes das notas. Isso é trabalho da clave, o sinal no começo. A guitarra usa a clave de sol, que se enrola em volta da 2ª linha: a nota dessa linha é Sol. As notas vazadas têm os mesmos nomes das cheias; o que muda é a duração, que vem mais adiante.',
        'The staff alone shows whether a melody goes up or down, but not the names of the notes. That is the job of the clef, the sign at the start. Guitar music uses the treble clef, which curls around line 2: the note on that line is G. Hollow notes have the same names as filled ones; what changes is how long they last, which comes later.',
        staff(['g/4'], { labels: namesOf(['g/4']), lit: ['g/4'], width: 300, numberLines: [2] })),
      step('Três notas-guia: Sol, Si e Mi', 'Three landmarks: G, B and E',
        'Guarde três lugares: Sol na 2ª linha, Si na 3ª, a do meio, e Mi no 4º espaço, o último. São as três cordas mais finas da guitarra, soltas: a 3ª, a 2ª e a 1ª. Com elas você acha todas as outras.',
        'Learn three places: G on line 2, B on line 3, the middle one, and E in space 4, the top one. They are the guitar’s three thinnest strings, played open: the 3rd, the 2nd and the 1st. With them you can find all the others.',
        <>{staff(landmarks, { labels: namesOf(landmarks), lit: landmarks })}{board(placed(landmarks), { showFretNumbers: false })}{play(landmarks)}</>),
      step('Conte a partir da guia mais próxima', 'Count from the nearest landmark',
        'Cada linha e cada espaço é uma nota da sequência. Um lugar acima do Sol é Lá; um abaixo, Fá. Entre o Si e o Mi ficam Dó e Ré. Acima do Mi, na 5ª linha, Fá. Não é preciso contar desde o começo da pauta: comece na guia mais próxima.',
        'Every line and every space is one note of the sequence. One place above G is A; one below is F. Between B and E come C and D. Above E, on line 5, is F. There is no need to count from the bottom of the staff: start at the nearest landmark.',
        staff(around, { labels: namesOf(around), lit: landmarks, width: 560 })),
      step('O mesmo nome, em dois lugares', 'The same name in two places',
        'Como os nomes se repetem a cada sete, alguns aparecem duas vezes na pauta: Mi na 1ª linha e no 4º espaço, Fá no 1º espaço e na 5ª linha. Têm o mesmo nome, mas um soa mais agudo que o outro. Essa distância se chama oitava.',
        'Since the names repeat every seven notes, some appear twice on the staff: E on line 1 and in space 4, F in space 1 and on line 5. They share a name, but one sounds higher than the other. That distance is called an octave.',
        <>{staff(twice, { labels: namesOf(twice) })}{play(twice)}</>),
      step('Só linhas, só espaços', 'Lines only, spaces only',
        'Lidas de baixo para cima, as linhas são Mi, Sol, Si, Ré e Fá, e os espaços, Fá, Lá, Dó e Mi: é a sequência pulando uma nota. Serve para tirar uma dúvida. Para ler música, as notas-guia são mais rápidas do que recitar a lista inteira.',
        'Read from the bottom, the lines are E, G, B, D and F, and the spaces F, A, C and E: the sequence, skipping a note each time. It is useful for settling a doubt. For reading music, landmarks are faster than reciting the whole list.',
        <div className="lesson-stack">
          {staff(onLines, { labels: namesOf(onLines) })}
          {staff(inSpaces, { labels: namesOf(inSpaces) })}
        </div>),
      step('No seu instrumento', 'On your guitar',
        'Olhando para a pauta, toque a 3ª corda solta e diga Sol, a 2ª e diga Si, a 1ª e diga Mi. Depois aponte para uma das três sem ordem, diga o nome e toque. No quiz, você vai dar nome às guias e às notas em volta delas.',
        'Looking at the staff, play string 3 open and say G, string 2 and say B, string 1 and say E. Then point at one of the three in no particular order, say its name and play it. In the quiz, you will name the landmarks and the notes around them.',
        <>{staff(landmarks, { labels: namesOf(landmarks) })}{play(landmarks)}</>),
    ],
    'nome-notas': () => [
      step('A primeira posição', 'First position',
        'Na primeira posição, a mão fica no começo do braço e cada dedo cuida de uma casa: indicador na 1, médio na 2, anelar na 3 e mínimo na 4. Com as cordas soltas, todas as notas da pauta ficam ao alcance, sem a mão sair do lugar.',
        'In first position, your hand stays at the start of the neck and each finger looks after one fret: index on 1, middle on 2, ring on 3 and little finger on 4. With the open strings, every note on the staff is within reach without moving your hand.',
        board(placed(NECK_NOTES), { zone: FIRST_POSITION, stringLabels: 'both' })),
      step('Na 3ª e na 2ª corda', 'On strings 3 and 2',
        'Comece pelas guias. Sol, na 2ª linha, é a 3ª corda solta; Lá, no 2º espaço, é a casa 2 dela. Si, na 3ª linha, é a 2ª corda solta; Dó, no 3º espaço, é a casa 1, e Ré, na 4ª linha, a casa 3.',
        'Start from the landmarks. G, on line 2, is string 3 open; A, in space 2, is fret 2 on it. B, on line 3, is string 2 open; C, in space 3, is fret 1, and D, on line 4, fret 3.',
        <>{staff(middleStrings, { labels: namesOf(middleStrings), lit: ['g/4', 'b/4'] })}{board(placed(middleStrings))}{play(middleStrings)}</>),
      step('Na 1ª corda', 'On string 1',
        'Mi, no 4º espaço, é a 1ª corda solta. Fá, na 5ª linha, é a casa 1. Sol fica logo acima da pauta, apoiado na 5ª linha, e é a casa 3: é a nota mais aguda deste módulo.',
        'E, in space 4, is string 1 open. F, on line 5, is fret 1. G sits just above the staff, resting on line 5, and is fret 3: it is the highest note in this module.',
        <>{staff(topString, { labels: namesOf(topString), lit: ['e/5'] })}{board(placed(topString))}{play(topString)}</>),
      step('Na 4ª corda', 'On string 4',
        'As duas notas mais graves da pauta ficam na 4ª corda: Mi, na 1ª linha, é a casa 2, e Fá, no 1º espaço, a casa 3. Abaixo da pauta vêm o Ré, que é a 4ª corda solta, e depois as notas das cordas 5 e 6. Elas aparecem no Módulo 5.',
        'The two lowest notes on the staff are on string 4: E, on line 1, is fret 2, and F, in space 1, is fret 3. Below the staff come D, which is string 4 open, and then the notes of strings 5 and 6. Module 5 covers them.',
        <>{staff(fourthString, { labels: namesOf(fourthString) })}{board(placed(fourthString))}{play(fourthString)}</>),
      step('O mesmo som em outra corda', 'The same sound on another string',
        'Na guitarra, um som pode ter mais de um lugar: o Si da 2ª corda solta também está na 3ª corda, casa 4. A pauta não diz qual usar; na primeira posição, a corda solta costuma ser a mais simples. No quiz, os dois lugares valem.',
        'On the guitar, one sound can have more than one place: the B of string 2 open is also on string 3, fret 4. The staff does not say which to use; in first position, the open string is usually the simplest. In the quiz, both places count.',
        <>{staff(['b/4'], { labels: namesOf(['b/4']), width: 300 })}{board([at(open(1)), at({ string: 2, fret: 4 }, 'plain')])}
          {listen({ notes: [open(1), { string: 2, fret: 4 }].map(soundingMidi) })}</>),
      step('No seu instrumento', 'On your guitar',
        'Toque a pauta inteira subindo, de Mi, na 4ª corda, até Sol, na 1ª, dizendo cada nome antes de tocar. Depois desça. Vá devagar o bastante para não parar no meio. No quiz, você vai dar nome às notas e tocar o lugar delas no braço.',
        'Play the whole staff going up, from E on string 4 to G on string 1, saying each name before you play it. Then come back down. Go slowly enough that you never have to stop. In the quiz, you will name the notes and tap their place on the neck.',
        <>{staff(NECK_NOTES, { width: 600 })}{play(NECK_NOTES)}</>),
    ],
    'nome-figuras': () => [
      step('O desenho diz a duração', 'The shape shows the length',
        'A altura na pauta diz qual nota tocar; o desenho da nota diz quanto tempo ela dura. A bolinha é a cabeça da nota, e o traço é a haste. Medimos em tempos, as batidas regulares que você marca com o pé. Aqui, a semínima vale 1 tempo, e as outras figuras são medidas a partir dela.',
        'The height on the staff tells you which note to play; the shape of the note tells you how long it lasts. The dot is the head of the note, and the line is the stem. We measure in beats, the steady taps of your foot. Here, the quarter note is worth 1 beat, and the other notes are measured from it.',
        figures(['quarter'])),
      step('As longas: semibreve e mínima', 'The long ones: whole and half notes',
        'As figuras longas têm a cabeça vazada. A semibreve não tem haste e dura 4 tempos. A mínima tem haste e dura 2. Duas mínimas duram o mesmo que uma semibreve.',
        'Long notes have a hollow head. The whole note has no stem and lasts 4 beats. The half note has a stem and lasts 2. Two half notes last as long as one whole note.',
        figures(['whole', 'half'])),
      step('As curtas: colcheia e semicolcheia', 'The short ones: eighth and sixteenth notes',
        'A semínima tem a cabeça cheia e uma haste. As figuras mais curtas são iguais a ela, com bandeirolas na haste: com uma, é a colcheia, meio tempo; com duas, a semicolcheia, um quarto de tempo. Cada bandeirola corta a duração pela metade.',
        'The quarter note has a filled head and a stem. Shorter notes look the same, with flags on the stem: with one, it is an eighth note, half a beat; with two, a sixteenth note, a quarter of a beat. Each flag cuts the length in half.',
        figures(['quarter', 'eighth', 'sixteenth'])),
      step('Cada uma é metade da anterior', 'Each is half of the one before',
        'Os quatro trechos entre as linhas verticais duram o mesmo: uma semibreve, duas mínimas, quatro semínimas e oito colcheias. Em grupo, as colcheias trocam as bandeirolas por uma barra de ligação, que une as hastes. Ouça as notas ficarem mais curtas sobre cliques iguais.',
        'The four stretches between the vertical lines last the same: one whole note, two half notes, four quarter notes and eight eighth notes. In groups, eighth notes swap their flags for a beam that joins the stems. Listen to the notes get shorter over the same clicks.',
        <>{music(halving, 'nothing')}{listen(countingSound(halving))}</>),
      step('Todas juntas', 'All together',
        'Para reconhecer uma figura, faça duas perguntas: a cabeça é vazada ou cheia? E o que há na haste? Os tempos escritos aqui valem quando a semínima é 1 tempo, como em quase toda a música deste curso.',
        'To recognize a note, ask two questions: is the head hollow or filled? And what is on the stem? The beats written here hold when the quarter note is 1 beat, as in almost all of the music in this course.',
        figures(RHYTHM_VALUES.map(v => v.id))),
      step('No seu instrumento', 'On your guitar',
        'Conte “1, 2, 3, 4” sem parar. Na 3ª corda solta, toque só no 1 e deixe soar: é uma semibreve. Depois toque no 1 e no 3: duas mínimas. Depois em todos os números: quatro semínimas. A contagem não muda; o que muda é quanto cada nota soa.',
        'Count “1, 2, 3, 4” without stopping. On string 3 open, play only on 1 and let it ring: a whole note. Then play on 1 and 3: two half notes. Then on every number: four quarter notes. The count does not change; what changes is how long each note rings.',
        counted(onePitchLine('w | h h | q q q q', g))),
    ],
    'pulso-compasso': () => [
      step('O pulso', 'The beat',
        'Bata o pé com regularidade: cada batida é um tempo. A música pode ser lenta ou rápida, mas a distância entre as batidas fica sempre igual. Ouça oito tempos: o primeiro de cada quatro é um pouco mais agudo.',
        'Tap your foot steadily: each tap is a beat. Music can be slow or fast, but the distance between beats stays the same. Listen to eight beats: the first of every four is a little higher.',
        <>{sequence(['1', '2', '3', '4', '1', '2', '3', '4'], '·')}{listen({ rhythm: { ...pulse, notes: [] } })}</>),
      step('Grupos de quatro: o compasso', 'Groups of four: the measure',
        'As linhas verticais, as barras de compasso, dividem a música em compassos. O 4/4 no começo diz o tamanho deles: o 4 de cima são quatro tempos por compasso; o de baixo diz que a semínima vale um tempo.',
        'The vertical lines, the bar lines, divide the music into measures. The 4/4 at the start gives their size: the 4 on top means four beats per measure; the one below says the quarter note gets one beat.',
        counted(twoMeasures)),
      step('Conte enquanto a nota soa', 'Count while the note rings',
        'Uma nota longa ocupa os tempos seguintes. A mínima que começa no 1 ainda soa no 2: toque no 1 e continue contando. A semibreve soa pelos quatro tempos. Diga todos os números, mesmo quando não há nota nova.',
        'A long note takes up the beats that follow. A half note that starts on 1 is still ringing on 2: play on 1 and keep counting. A whole note rings for all four beats. Say every number, even when there is no new note.',
        counted(readingLine('h h | w', ['g/4', 'b/4', 'a/4']))),
      step('Todo compasso soma quatro', 'Every measure adds up to four',
        'Em 4/4, os valores de cada compasso somam sempre 4 tempos. Aqui, 2 + 1 + 1 no primeiro e 1 + 2 + 1 no segundo. Se a soma dá 3, falta uma semínima; se faltam 2 tempos, cabe uma mínima.',
        'In 4/4, the values in each measure always add up to 4 beats. Here, 2 + 1 + 1 in the first and 1 + 2 + 1 in the second. If the sum is 3, a quarter note is missing; if 2 beats are missing, a half note fits.',
        counted(readingLine('h q q | q h q', ['b/4', 'c/5', 'a/4', 'b/4', 'd/5', 'b/4']))),
      step('Em que tempo a nota começa?', 'On which beat does a note start?',
        'Some o que veio antes dela no mesmo compasso. Aqui, a mínima ocupa os tempos 1 e 2, então a nota circulada começa no 3. Contar as notas daria 2, e essa é a confusão mais comum. Depois da barra, a contagem volta ao 1.',
        'Add up what comes before it in the same measure. Here, the half note takes beats 1 and 2, so the ringed note starts on 3. Counting notes would give 2, and that is the most common mix-up. After the bar line, the count goes back to 1.',
        counted(readingLine('h q q | w', ['d/5', 'c/5', 'b/4', 'a/4']), 1)),
      step('No seu instrumento', 'On your guitar',
        'Bata o pé e conte em voz alta. Na 3ª corda solta, toque este ritmo com palhetadas para baixo (a palheta desce, em direção ao chão): no 1, no 2 e no 3, deixando a última soar pelo 4; depois no 1 e no 3. Repita até a contagem sair sem esforço. No quiz, você vai contar, completar compassos e reconhecer ritmos de ouvido.',
        'Tap your foot and count aloud. On string 3 open, play this rhythm with downstrokes (the pick moves down, toward the floor): on 1, 2 and 3, letting the last one ring through 4; then on 1 and 3. Repeat until counting feels easy. In the quiz, you will count, complete measures and recognize rhythms by ear.',
        counted(onePitchLine('q q h | h h', g))),
    ],
    'primeiras-melodias': () => [
      step('Tudo junto', 'All of it together',
        'Ler uma melodia é responder a duas perguntas ao mesmo tempo: qual nota, pela altura na pauta, e quando, pela contagem. Você já sabe fazer as duas. Ouça esta melodia de dois compassos acompanhando com o dedo.',
        'Reading a melody means answering two questions at once: which note, from its height on the staff, and when, from the count. You can already do both. Listen to this two-measure melody while following it with your finger.',
        <>{music(melody, 'nothing')}{listen(countingSound(melody))}</>),
      step('Primeiro, só o ritmo', 'First, the rhythm alone',
        'Antes de tocar, conte o compasso e bata palmas em cada nota: 1, 2, 3 (a mínima soa pelo 4), e de novo. É a mesma melodia, numa nota só. Com o ritmo resolvido, sobra atenção para as notas.',
        'Before you play, count the measure and clap on every note: 1, 2, 3 (the half note rings through 4), and again. It is the same melody on a single note. With the rhythm settled, your attention is free for the notes.',
        counted(onePitchLine(skippingUp.rhythm, g))),
      step('Depois, os nomes e os lugares', 'Then, the names and places',
        'Sem pressa e sem ritmo, diga o nome de cada nota e ponha o dedo no lugar dela. Use as guias e repare na direção: aqui a melodia sobe por saltos até o Mi, a 1ª corda solta, e desce até voltar ao Lá.',
        'With no hurry and no rhythm, say the name of each note and put your finger in its place. Use the landmarks and notice the direction: here the melody skips up to E, string 1 open, and comes down until it is back on A.',
        <>{music(melody, 'names')}{board(placed([...new Set(skippingUp.pitches)]))}</>),
      step('Olhe à frente', 'Look ahead',
        'Enquanto uma nota longa soa, seus olhos já podem ir para a próxima. Os fins de compasso são bons lugares para isso: durante a mínima circulada, leia o começo do compasso seguinte.',
        'While a long note rings, your eyes can already move to the next one. The ends of measures are good places for this: during the ringed half note, read the start of the next measure.',
        <>{music(melody, 'counts', 2)}{listen(countingSound(melody))}</>),
      step('Devagar e sem parar', 'Slowly, without stopping',
        'Escolha uma velocidade em que dê para chegar ao fim sem parar. Se errar uma nota, não volte: deixe passar e continue no tempo seguinte. Manter o pulso é o que permite tocar com outras pessoas. Corrija depois, repetindo só o trecho difícil.',
        'Choose a speed at which you can get to the end without stopping. If you miss a note, do not go back: let it go and carry on with the next beat. Keeping the beat is what lets you play with other people. Fix it afterward, repeating only the hard part.',
        counted(melodyLine(comingDown))),
      step('No seu instrumento', 'On your guitar',
        'Esta melodia tem quatro compassos. Siga a ordem: ritmo com palmas, nomes e lugares, e então toque contando. Só depois ouça para conferir. No quiz, você vai ler melodias curtas e reconhecer outras de ouvido. Com isso, o Módulo 1 está completo: o próximo passo é conhecer todas as notas do braço.',
        'This melody has four measures. Follow the order: clap the rhythm, find the names and places, then play while counting. Listen only afterward, to check. In the quiz, you will read short melodies and recognize others by ear. That completes Module 1: next, you will get to know every note on the neck.',
        <>{music(longer, 'nothing')}{listen(countingSound(longer))}</>),
    ],
  };

  return <LessonShell title={t(`games.${id}`)} steps={lessons[id]()} onExit={onExit} onPractice={onPractice} />;
}
