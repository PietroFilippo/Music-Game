import type { ReactNode } from 'react';
import { Fretboard } from '../components/Fretboard';
import { HearButton } from '../components/HearButton';
import { LessonShell, type LessonStep } from '../components/LessonShell';
import { MeasureNotation } from '../components/MeasureNotation';
import { StaffDiagram } from '../components/StaffDiagram';
import { createCopy } from '../games/fretboard/model';
import { FIRST_POSITION, firstPositionOf, parseVexKey, readingCopy } from '../games/module-five/common';
import { scaleMidi } from '../games/module-five/key-signatures';
import { keyCopy, keyedLine, keyedSound, realPitches } from '../games/module-five/keyed';
import { useI18n } from '../hooks/useI18n';
import { GUITAR_WRITTEN_OFFSET, vexKeyToMidi } from '../music/guitar';
import { FLAT_ORDER, inSignature, KEY_SIGNATURES, SHARP_ORDER, SIGNED_KEYS, splitKey, type KeyId } from '../music/keys';
import type { LetterNote } from '../music/notes';
import { describeKeyedLine, describeSignatureStaff } from '../music/staff-place';
import type { RhythmLine } from '../music/timing';
import { useSettings } from '../SettingsContext';
import type { LessonProps } from './index';

/** The topics about keys and signs with lessons here: Key Signatures and Accidentals in the Measure. */
export type KeyLessonId = 'armaduras' | 'acidentes-compasso';

// A signature alone on a short staff, cropped above and below: G♯'s sign still fits over the top line.
const SIGNATURE_STAFF = { width: 160, height: 104, staveY: 2 };

/**
 * Lessons for Module 5's topics 7 and 8 (docs/ROADMAP.md). Lines are in 4/4
 * and first position, on the staff alone, drawn from their real pitches (see
 * src/music/keys.ts); the names under them are what each note really is.
 */
export function KeyLesson({ id, onExit, onPractice }: LessonProps & { id: KeyLessonId }) {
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
  const k = keyCopy(c, r);
  const n = r.named;
  const letter = (l: LetterNote) => c.name(l);
  const sharps = SHARP_ORDER.map(l => c.spelled({ letter: l, accidental: '#' }));
  const flats = FLAT_ORDER.map(l => c.spelled({ letter: l, accidental: 'b' }));
  const place = (key: string) => c.where(firstPositionOf(key)[0]);

  const listen = (...buttons: { line?: RhythmLine; notes?: number[]; label?: string }[]) => (
    <div className="lesson-listen">
      {buttons.map(({ line, notes, label }, i) => (
        <HearButton key={i} {...(line ? keyedSound(line) : { notes, spacing: 0.4 })} label={label} />
      ))}
    </div>
  );
  // A line on the staff alone, with each note's real name under it unless the text asks the reader to find them.
  const staff = (line: RhythmLine, { names = true }: { names?: boolean } = {}) => {
    const written = realPitches(line).map(k.shortName);
    return (
      <MeasureNotation line={line} tab={false} names={names ? written : undefined}
        label={`${describeKeyedLine(line, lang)}${names ? ` ${text('Nomes escritos embaixo', 'Names written below')}: ${written.join(', ')}.` : ''}`} />
    );
  };
  const figures = (items: { caption: string; node: ReactNode }[]) => (
    <div className="notation-stack">
      {items.map(({ caption, node }) => <figure key={caption}>{node}<figcaption>{caption}</figcaption></figure>)}
    </div>
  );
  const signatures = (keys: readonly KeyId[]) => (
    <div className="notation-pair signature-chart">
      {keys.map(key => (
        <figure key={key}>
          <StaffDiagram clef="treble" signature={key} {...SIGNATURE_STAFF} label={describeSignatureStaff(key, lang)} />
          <figcaption>{k.keyName(key)}</figcaption>
        </figure>
      ))}
    </div>
  );
  // Notes in first position: the ones a sign changes lit, the others plain.
  const neck = (keys: readonly string[]) => (
    <Fretboard frets={5} stringLabels="name" showFretNumbers zone={FIRST_POSITION}
      markers={[...new Set(keys)].map(key => r.marker(firstPositionOf(key)[0], key, parseVexKey(key).accidental ? 'accent' : 'plain'))} />
  );
  const sounding = (keys: readonly string[]) => keys.map(key => vexKeyToMidi(key) - GUITAR_WRITTEN_OFFSET);
  const route = (keys: readonly string[]) => keys.map(key => `${n(key)}, ${place(key)}`).join('; ');

  // Topic 7: key signatures.
  const tune = ['d/4', 'f#/4', 'a/4', 'f#/4', 'c#/4', 'd/4'];
  const spelledOut = keyedLine('C', 'q q h | q q h', tune);
  const signed = keyedLine('D', 'q q h | q q h', tune);
  const threeFs = ['f/3', 'f/4', 'f/5'].map(p => inSignature('G', p));
  const leading = (key: KeyId) => {
    const { sign, letters } = KEY_SIGNATURES[key];
    const last = c.spelled({ letter: letters[letters.length - 1], accidental: sign });
    return `${last} → ${k.keyName(key)}`;
  };
  const relatives = (['C', ...SIGNED_KEYS] as const).map(key => `${k.keyName(key)} – ${k.keyName(key, 'minor')}`).join('; ');
  const inMajor = keyedLine('G', 'q q q q | q q h', ['d/4', 'g/4', 'b/4', 'a/4', 'e/4', 'f#/4', 'g/4']);
  const inMinor = keyedLine('G', 'q q q q | q q h', ['e/4', 'g/4', 'b/4', 'a/4', 'f#/4', 'd#/4', 'e/4']);
  const gScale = ['g/3', 'a/3', 'b/3', 'c/4', 'd/4', 'e/4', 'f#/4', 'g/4', 'a/4', 'b/4', 'c/5', 'd/5', 'e/5', 'f#/5', 'g/5'];
  const gSharps = gScale.filter(key => splitKey(key).sign);
  const exercise = keyedLine('D', 'q q q q | q q h', ['d/5', 'c#/5', 'b/4', 'a/4', 'g/4', 'f#/4', 'd/4']);

  // Topic 8: accidentals in the measure.
  const toBarline = keyedLine('C', 'q q q q | q q h', ['f#/4', 'g/4', 'f#/4', 'e/4', 'f/4', 'e/4', 'c/4']);
  const octaves = keyedLine('C', 'q q q q | w', ['f#/4', 'a/4', 'd/5', 'f/5', 'e/5']);
  const cancelsSign = keyedLine('C', 'q q q q', ['f#/4', 'g/4', 'f/4', 'e/4']);
  const cancelsKey = keyedLine('F', 'q q q q | h h', ['a/4', 'b/4', 'c/5', 'b/4', 'bb/4', 'a/4']);
  const tiedOver = keyedLine('C', 'h h~ | q q h', ['e/4', 'f#/4', 'e/4', 'f/4']);
  const reminder = keyedLine('G', 'q q h | q q h', ['b/4', 'c#/5', 'd/5', 'c/5', 'b/4', 'g/4'], { courtesy: [3] });
  const riff = ['g/4', 'f/4', 'd/4', 'f/4', 'f#/4', 'g/4'];
  const mixed = keyedLine('G', 'q q q q | h h', riff);

  const steps: Record<KeyLessonId, LessonStep[]> = {
    armaduras: [
      step('Sinais que valem para a música toda', 'Signs for the whole piece',
        `A armadura de clave é o grupo de sustenidos ou bemóis entre a clave e a fórmula de compasso, repetido no começo de cada pauta. Cada sinal altera uma nota na música inteira: com ${k.signedNotes('D')} na armadura, todo ${letter('F')} é ${sharps[0]} e todo ${letter('C')} é ${sharps[1]}, sem outro sinal antes da nota. As duas linhas são a mesma melodia: a primeira escreve cada sustenido; a segunda diz tudo uma vez só, na armadura. Sem armadura, as sete notas são naturais.`,
        `A key signature is the group of sharps or flats between the clef and the time signature, repeated at the start of every staff. Each sign changes one letter for the whole piece: with ${k.signedNotes('D')} in the signature, every ${letter('F')} is ${sharps[0]} and every ${letter('C')} is ${sharps[1]}, with no sign before the note. Both lines are the same tune: the first writes out each sharp; the second says it once, in the signature. With no signature, all seven letters are natural.`,
        <>
          {figures([
            { caption: text('Um sustenido em cada nota', 'A sharp on each note'), node: staff(spelledOut) },
            { caption: text('Com armadura', 'With a key signature'), node: staff(signed) },
          ])}
          {listen({ line: signed })}
        </>),
      step('Em todas as oitavas', 'In every octave',
        `O sinal é escrito numa linha ou num espaço só, mas vale para essa nota em todas as oitavas. Com ${sharps[0]} na armadura, o sustenido fica na 5ª linha e muda também o ${letter('F')} do 1º espaço e o da 3ª linha suplementar inferior: ${r.list(threeFs.map(n))}. Na primeira posição: ${route(threeFs)}. Ler ${letter('F')} natural nas oitavas em que o sinal não aparece é o engano mais comum.`,
        `The sign is written on one line or space only, but it applies to that letter in every octave. With ${sharps[0]} in the signature, the sharp sits on the 5th line and also changes the ${letter('F')} in the 1st space and the one on the 3rd ledger line below the staff: ${r.list(threeFs.map(n))}. In first position: ${route(threeFs)}. Reading a plain ${letter('F')} in the octaves where the sign is not drawn is the most common slip.`,
        <>
          <StaffDiagram clef="treble" signature="G" width={300} height={172}
            notes={threeFs.map(key => ({ vexKey: splitKey(key).place, label: `${k.shortName(key)}${parseVexKey(key).octave}` }))} />
          {neck(threeFs)}
          {listen({ notes: sounding(threeFs) })}
        </>),
      step(`Sustenidos: ${SHARP_ORDER.map(letter).join(', ')}`, `Sharps: ${SHARP_ORDER.map(letter).join(', ')}`,
        `Os sustenidos entram sempre na mesma ordem: ${sharps.join(', ')}. Um sustenido é sempre ${sharps[0]}; três são sempre ${r.list(sharps.slice(0, 3))}. Para achar o tom maior, suba meio tom (uma casa) a partir do último sustenido, o da direita: ${(['G', 'D', 'A', 'E'] as const).map(leading).join('; ')}. São tons muito comuns na guitarra, porque usam bem as cordas soltas. A ordem continua depois do 4º, em tons que este tópico deixa de fora.`,
        `Sharps always join in the same order: ${sharps.join(', ')}. One sharp is always ${sharps[0]}; three are always ${r.list(sharps.slice(0, 3))}. To find the major key, go up a half step (one fret) from the last sharp, the one on the right: ${(['G', 'D', 'A', 'E'] as const).map(leading).join('; ')}. These are very common guitar keys, because they use the open strings well. The order goes on after the 4th, in keys this topic leaves out.`,
        signatures(['G', 'D', 'A', 'E'])),
      step(`Bemóis: ${FLAT_ORDER.map(letter).join(', ')}`, `Flats: ${FLAT_ORDER.map(letter).join(', ')}`,
        `Os bemóis também têm ordem fixa e começam por ${r.list(flats)}. Um bemol só, ${flats[0]}, é ${k.keyName('F')}: decore este. Com dois bemóis ou mais, o penúltimo é a tônica do tom maior: em ${r.list(flats)}, o penúltimo é ${flats[0]}, então o tom é ${k.keyName('Bb')}. Sem sustenidos nem bemóis, o tom maior é ${k.keyName('C')}. Ouça as duas escalas.`,
        `Flats have a fixed order too, starting with ${r.list(flats)}. A single flat, ${flats[0]}, is ${k.keyName('F')}: memorize this one. With two or more flats, the second-to-last is the tonic of the major key: in ${r.list(flats)}, the second-to-last is ${flats[0]}, so the key is ${k.keyName('Bb')}. With no sharps or flats, the major key is ${k.keyName('C')}. Listen to both scales.`,
        <>
          {signatures(['F', 'Bb'])}
          {listen({ notes: scaleMidi('F', 'major'), label: k.keyName('F') }, { notes: scaleMidi('Bb', 'major'), label: k.keyName('Bb') })}
        </>),
      step('Maior ou menor?', 'Major or minor?',
        `Cada armadura serve a dois tons: um maior e a sua relativa menor, que começa uma terça menor (três casas) abaixo. ${relatives}. A armadura não diz qual dos dois é: veja em que nota a melodia repousa, quase sempre a última. Aqui, com um sustenido, a primeira linha termina em ${n('g/4')}: ${k.keyName('G')}. A segunda termina em ${n('e/4')}: ${k.keyName('G', 'minor')}. Outra pista do tom menor é um sinal extra na nota logo abaixo da tônica: ${k.noteName('d#/4')}, que não está na armadura, leva a ${k.noteName('e/4')}.`,
        `Each signature serves two keys: a major key and its relative minor, which starts a minor third (three frets) below. ${relatives}. The signature does not say which one it is: see which note the tune rests on, almost always the last. Here, with one sharp, the first line ends on ${n('g/4')}: ${k.keyName('G')}. The second ends on ${n('e/4')}: ${k.keyName('G', 'minor')}. Another clue to a minor key is an extra sign on the note just below the tonic: ${k.noteName('d#/4')}, which is not in the signature, leads to ${k.noteName('e/4')}.`,
        <>
          {figures([
            { caption: k.keyName('G'), node: staff(inMajor) },
            { caption: k.keyName('G', 'minor'), node: staff(inMinor) },
          ])}
          {listen({ line: inMajor, label: k.keyName('G') }, { line: inMinor, label: k.keyName('G', 'minor') })}
        </>),
      step('No seu instrumento', 'On your guitar',
        `Toque a escala de ${k.keyName('G')} na primeira posição, de ${n(gScale[0])} (${place(gScale[0])}) a ${n(gScale[gScale.length - 1])} (${place(gScale[gScale.length - 1])}), dizendo o nome de cada nota. Todo ${letter('F')} é sustenido, nas duas oitavas: ${route(gSharps)}. Depois leia a linha: olhe a armadura (${k.signedNotes('D')}), ache as notas que ela muda e só então toque: ${realPitches(exercise).map(place).join(' – ')}. Use Ouvir para conferir.`,
        `Play the ${k.keyName('G')} scale in first position, from ${n(gScale[0])} (${place(gScale[0])}) to ${n(gScale[gScale.length - 1])} (${place(gScale[gScale.length - 1])}), saying each note’s name. Every ${letter('F')} is sharp, in both octaves: ${route(gSharps)}. Then read the line: look at the signature (${k.signedNotes('D')}), find the notes it changes, and only then play: ${realPitches(exercise).map(place).join(' – ')}. Use Listen to check.`,
        <>
          {staff(exercise, { names: false })}
          {neck(gScale)}
          {listen({ line: exercise }, { notes: sounding(gScale), label: k.keyName('G') })}
        </>),
    ],
    'acidentes-compasso': [
      step('Até a barra de compasso', 'Until the barline',
        `Um sinal escrito antes de uma nota, fora da armadura, vale dali até a barra de compasso, para todas as notas na mesma linha ou no mesmo espaço. A nota 1 tem um ♯: é ${k.noteName('f#/4')}. A nota 3 está no mesmo espaço e não precisa de outro ♯: também é ${k.noteName('f#/4')}. A barra de compasso encerra o sinal: a nota 5 volta a ser ${k.noteName('f/4')} natural. Os nomes embaixo dizem o que cada nota é.`,
        `A sign written before a note, outside the key signature, holds from there to the barline, for every note on the same line or space. Note 1 has a ♯: it is ${k.noteName('f#/4')}. Note 3 is in the same space and needs no sign: it is ${k.noteName('f#/4')} too. The barline ends the sign: note 5 is ${k.noteName('f/4')} natural again. The names below say what each note is.`,
        <>
          {staff(toBarline)}
          {listen({ line: toBarline })}
        </>),
      step('Só na sua linha ou no seu espaço', 'On its own line or space only',
        `A armadura vale para todas as oitavas; um sinal no meio da música, não: vale só na linha ou no espaço em que está escrito. O ♯ da nota 1 fica no 1º espaço e não chega à nota 4, o ${letter('F')} da 5ª linha, que é natural: ${n('f#/4')} na ${place('f#/4')}, e ${n('f/5')} na ${place('f/5')}. Para outro ${k.noteName('f#/4')} ali, seria preciso escrever outro ♯.`,
        `A key signature applies in every octave; a sign in the middle of the music does not: it counts only on the line or space it is written on. The ♯ on note 1 is in the 1st space and does not reach note 4, the ${letter('F')} on the 5th line, which is natural: ${n('f#/4')} at ${place('f#/4')}, and ${n('f/5')} at ${place('f/5')}. For another ${k.noteName('f#/4')} there, another ♯ would have to be written.`,
        <>
          {staff(octaves)}
          {neck(['f#/4', 'f/5'])}
          {listen({ line: octaves })}
        </>),
      step('O bequadro (♮)', 'The natural sign (♮)',
        `O bequadro desfaz um sustenido ou um bemol: a nota volta a ser natural. Na primeira linha, ele desfaz o ♯ escrito na nota 1. Na segunda, desfaz a armadura, que faz de todo ${letter('B')} um ${flats[0]}: a nota 2 é ${letter('B')} natural, e a nota 4, na mesma linha, também. O bequadro dura como qualquer sinal: até a barra de compasso. Depois dela volta a valer a armadura, e a nota 5 é ${flats[0]}. Para ter ${flats[0]} de novo antes da barra, seria preciso escrever um ♭.`,
        `The natural sign takes back a sharp or a flat: the note is natural again. In the first line it takes back the ♯ written on note 1. In the second it takes back the key signature, which makes every ${letter('B')} a ${flats[0]}: note 2 is ${letter('B')} natural, and so is note 4, on the same line. A natural lasts as long as any other sign: until the barline. After it the signature applies again, and note 5 is ${flats[0]}. To have ${flats[0]} again before the barline, a ♭ would have to be written.`,
        <>
          {figures([
            { caption: text('Desfaz um ♯ do compasso', 'Takes back a ♯ in the measure'), node: staff(cancelsSign) },
            { caption: text('Desfaz a armadura até a barra', 'Takes back the signature until the barline'), node: staff(cancelsKey) },
          ])}
          {listen({ line: cancelsSign, label: text('Ouvir: 1ª linha', 'Listen: line 1') }, { line: cancelsKey, label: text('Ouvir: 2ª linha', 'Listen: line 2') })}
        </>),
      step('Com ligadura, passa da barra', 'A tie carries it over',
        `Uma ligadura une duas notas de mesma altura num som só. Por isso, quando ela passa pela barra de compasso, a segunda nota mantém o sinal da primeira: a nota 3 ainda é ${k.noteName('f#/4')}, sem outro ♯. Mas só a nota ligada: o ♯ não vale para o resto do novo compasso, e a nota 5, no mesmo espaço, é ${k.noteName('f/4')} natural. Para ${k.noteName('f#/4')} ali, seria preciso outro ♯.`,
        `A tie joins two notes of the same pitch into one sound. So when it crosses the barline, the second note keeps the first one’s sign: note 3 is still ${k.noteName('f#/4')}, with no new ♯. But only the tied note: the ♯ does not hold for the rest of the new measure, and note 5, in the same space, is ${k.noteName('f/4')} natural. For ${k.noteName('f#/4')} there, another ♯ would be needed.`,
        <>
          {staff(tiedOver)}
          {listen({ line: tiedOver })}
        </>),
      step('Lembretes', 'Reminders',
        `Às vezes a partitura traz um sinal que as regras dispensam, para evitar dúvida: é o acidente de precaução, muitas vezes entre parênteses. Aqui, o ♯ da nota 2 acabou na barra de compasso, e a nota 4 já seria ${k.noteName('c/5')} natural; o ♮ entre parênteses só confirma. Esses lembretes aparecem depois da barra ou em outra oitava, e muitas edições os escrevem sem parênteses: a leitura é a mesma.`,
        `Sometimes the music has a sign the rules do not require, to prevent doubt: a courtesy accidental, often in parentheses. Here the ♯ on note 2 ended at the barline, so note 4 would be ${k.noteName('c/5')} natural anyway; the ♮ in parentheses only confirms it. You will see them after a barline or in another octave. Many editions write these reminders without parentheses: they read the same.`,
        <>
          {staff(reminder)}
          {listen({ line: reminder })}
        </>),
      step('No seu instrumento', 'On your guitar',
        `Leia esta linha na primeira posição. Antes de tocar, olhe a armadura (${k.signedNotes('G')}), depois os sinais, e diga o nome de cada nota até a barra de compasso. O ♮ da nota 2 vale também para a nota 4; depois da barra, o ${letter('F')} volta a ser ${sharps[0]}, uma casa acima: ${riff.map(place).join(' – ')}. Confira os nomes: ${riff.map(k.noteName).join(', ')}. Toque devagar, sem parar na barra, e use Ouvir para conferir.`,
        `Read this line in first position. Before you play, look at the signature (${k.signedNotes('G')}), then at the signs, and name every note up to the barline. The ♮ on note 2 holds for note 4 too; after the barline ${letter('F')} is ${sharps[0]} again, one fret higher: ${riff.map(place).join(' – ')}. Check the names: ${riff.map(k.noteName).join(', ')}. Play slowly, without stopping at the barline, and use Listen to check.`,
        <>
          {staff(mixed, { names: false })}
          {neck(riff)}
          {listen({ line: mixed })}
        </>),
    ],
  };

  return <LessonShell title={t(`games.${id}`)} steps={steps[id]} onExit={onExit} onPractice={onPractice} />;
}
