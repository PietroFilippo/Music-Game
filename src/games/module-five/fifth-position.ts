import type { FretMarker } from '../../components/Fretboard';
import { fretsForVexKey, positionKey, vexKeyToMidi, type FretPosition } from '../../music/guitar';
import { pitchReasons, type KeyId } from '../../music/keys';
import type { RhythmLine } from '../../music/timing';
import type { BoardView, Choice, Copy, ModuleTwoQuestion as Question, NotatedPosition } from '../fretboard/model';
import { FIRST_POSITION, firstPositionOf, notated, parseVexKey, readingCopy, readingVexKey } from './common';
import { phraseId } from './first-position';
import { keyCopy, keyedDrawing, keyedLine, keyedSound, realPitches } from './keyed';

// Topic 10, Fifth Position (docs/ROADMAP.md, Module 5): the hand at fret 5,
// the four notes that need a stretch, and which position holds a phrase.

/** Fifth position: the index finger on fret 5, one finger per fret, frets 5–8. */
export const FIFTH_POSITION: [number, number] = [5, 8];
/** What its stretches add: the index finger back to fret 4, the little finger forward to fret 9. */
const STRETCH_BACK = FIFTH_POSITION[0] - 1;
const STRETCH_FORWARD = FIFTH_POSITION[1] + 1;

const inHand = (p: FretPosition) => p.fret >= FIFTH_POSITION[0] && p.fret <= FIFTH_POSITION[1];

/**
 * The written note's places in fifth position: the one on frets 5–8 or, for a
 * note they do not have, the places a stretch reaches (two for C♯4, F♯4, B4
 * and G♯5).
 */
export function fifthPositionOf(vexKey: string): FretPosition[] {
  const reached = fretsForVexKey(vexKey, STRETCH_FORWARD).filter(p => p.fret >= STRETCH_BACK);
  const still = reached.filter(inHand);
  return still.length ? still : reached;
}

const chromatic = (from: string, to: string) => Array.from(
  { length: vexKeyToMidi(to) - vexKeyToMidi(from) + 1 }, (_, i) => readingVexKey(vexKeyToMidi(from) + i));

/**
 * Every note this topic reads in fifth position, A3 (string 6, fret 5) to C6
 * (string 1, fret 8). A stretch also reaches G♯3 and C♯6, just outside; only
 * the lesson mentions them, and no phrase has either, so whether they count as
 * part of the position never decides an answer.
 */
export const FIFTH_POSITION_NOTES = chromatic('a/3', 'c/6');
/** The notes frets 5–8 do not have, low to high: C♯4, F♯4, B4 and G♯5. */
export const STRETCH_NOTES = FIFTH_POSITION_NOTES.filter(key => !fifthPositionOf(key).some(inHand));

/** The finger that plays a place in fifth position: '1' to '4' on frets 5–8, the index `back` at fret 4, the little finger `forward` at fret 9. */
export type FifthFinger = '1' | '2' | '3' | '4' | 'back' | 'forward';
export const fifthFinger = ({ fret }: FretPosition): FifthFinger => (fret === STRETCH_BACK ? 'back'
  : fret === STRETCH_FORWARD ? 'forward' : String(fret - STRETCH_BACK) as FifthFinger);
/** Its number, stretched or not. */
export const fingerNumber = ({ fret }: FretPosition) => Math.min(4, Math.max(1, fret - STRETCH_BACK));

/**
 * Where note `i` of a phrase is played in fifth position. A note that needs a
 * stretch takes the finger the notes beside it leave free: B4 before C5, which
 * needs the index finger at fret 5, goes to the little finger at fret 9. With
 * both free it is the index finger's, the easier stretch.
 */
function fifthPlaceAt(pitches: readonly string[], i: number): FretPosition {
  const beside = [pitches[i - 1], pitches[i + 1]].filter(key => key !== undefined).map(fifthPositionOf)
    .filter(places => places.length === 1).map(([p]) => fingerNumber(p));
  const clashes = (p: FretPosition) => beside.filter(finger => finger === fingerNumber(p)).length;
  return fifthPositionOf(pitches[i]).reduce((best, p) => (clashes(p) < clashes(best) ? p : best));
}

/** Where each note of a phrase that fits fifth position is played there. */
export const fifthRoute = (pitches: readonly string[]) => pitches.map((_, i) => fifthPlaceAt(pitches, i));

const within = (from: string, to: string) => (vexKey: string) =>
  vexKeyToMidi(vexKey) >= vexKeyToMidi(from) && vexKeyToMidi(vexKey) <= vexKeyToMidi(to);
const FIRST_RANGE = ['e/3', 'g#/5'] as const;
const FIFTH_RANGE = ['a/3', 'c/6'] as const;
const fitsFirst = within(...FIRST_RANGE);
const fitsFifth = within(...FIFTH_RANGE);

export const HOLDS = ['first', 'fifth', 'both', 'neither'] as const;
/** Which position holds every note of a phrase, so the hand can stay where it is. */
export type Hold = typeof HOLDS[number];
export function holdOf(pitches: readonly string[]): Hold {
  const first = pitches.every(fitsFirst);
  const fifth = pitches.every(fitsFifth);
  return first ? (fifth ? 'both' : 'first') : fifth ? 'fifth' : 'neither';
}

export interface FifthPhrase {
  key: KeyId;
  rhythm: string;
  pitches: readonly string[];
}

/**
 * Phrases to place in a position, six for each answer: scale runs, broken
 * chords and small cadences that end on a note of the key's main chord. Each
 * answer comes in every length from four to seven notes and in different keys,
 * and the note that decides comes early, in the middle or last. Shapes repeat
 * from one answer to the next (G3 B3 D4 G4 B4 D5 G5 is first position only,
 * A3 E4 A4 C5 E5 A5 C6 fifth only), and most phrases that fit fifth position
 * have ledger lines below the staff too, so A3 has to be told from G3. None
 * has E3: on the open 6th string, a hand in fifth position can play it too.
 */
export const FIFTH_PHRASES: readonly FifthPhrase[] = [
  // First position only: something below A3.
  { key: 'C', rhythm: 'q q q q | h h', pitches: ['c/4', 'd/4', 'e/4', 'c/4', 'g/3', 'c/4'] },
  { key: 'G', rhythm: 'q q q q | w', pitches: ['b/3', 'a/3', 'g/3', 'f#/3', 'g/3'] },
  { key: 'G', rhythm: 'q q q q | q q h', pitches: ['g/3', 'b/3', 'd/4', 'g/4', 'b/4', 'd/5', 'g/5'] },
  { key: 'D', rhythm: 'h q q | h h', pitches: ['d/4', 'a/3', 'f#/3', 'a/3', 'd/4'] },
  { key: 'F', rhythm: 'q q q q', pitches: ['f/4', 'c/4', 'a/3', 'f/3'] },
  { key: 'C', rhythm: 'q q q q | q q h', pitches: ['c/5', 'e/5', 'g/5', 'c/5', 'g/4', 'g/3', 'c/4'] },
  // Fifth position only: something above G♯5.
  { key: 'C', rhythm: 'q q q q | h h', pitches: ['c/4', 'g/4', 'c/5', 'e/5', 'a/5', 'g/5'] },
  { key: 'C', rhythm: 'q q q q | q q h', pitches: ['a/3', 'e/4', 'a/4', 'c/5', 'e/5', 'a/5', 'c/6'] },
  { key: 'G', rhythm: 'qd 8 q q | w', pitches: ['d/5', 'g/5', 'b/5', 'a/5', 'g/5'] },
  { key: 'F', rhythm: 'q q q q | h h', pitches: ['a/5', 'f/5', 'c/5', 'a/4', 'c/4', 'f/4'] },
  { key: 'D', rhythm: 'q q q q', pitches: ['d/5', 'f#/5', 'a/5', 'd/5'] },
  { key: 'G', rhythm: 'q q q q | q q h', pitches: ['b/3', 'd/4', 'g/4', 'b/4', 'd/5', 'b/5', 'g/5'] },
  // Both: nothing below A3 or above G♯5.
  { key: 'C', rhythm: 'h q q | h h', pitches: ['e/4', 'd/4', 'c/4', 'b/3', 'a/3'] },
  { key: 'F', rhythm: 'q q q q | h h', pitches: ['c/4', 'e/4', 'g/4', 'bb/4', 'a/4', 'f/4'] },
  { key: 'D', rhythm: 'q q q q', pitches: ['f#/5', 'e/5', 'c#/5', 'd/5'] },
  { key: 'G', rhythm: 'q q q q', pitches: ['a/3', 'b/3', 'd/4', 'g/4'] },
  { key: 'C', rhythm: 'q q q q | q q h', pitches: ['b/3', 'e/4', 'g#/4', 'b/4', 'e/5', 'g#/5', 'e/5'] },
  { key: 'D', rhythm: 'q q q q | q q h', pitches: ['a/3', 'd/4', 'a/4', 'd/5', 'c#/5', 'a/4', 'd/5'] },
  // Neither: something below A3 and something above G♯5.
  { key: 'G', rhythm: 'q q q q | w', pitches: ['b/5', 'g/5', 'd/5', 'g/4', 'g/3'] },
  { key: 'C', rhythm: 'h q q | h h', pitches: ['g/3', 'e/4', 'c/5', 'a/5', 'g/5'] },
  { key: 'G', rhythm: 'q q q q | h h', pitches: ['g/3', 'd/4', 'g/4', 'd/5', 'a/5', 'g/5'] },
  { key: 'F', rhythm: 'q q q q | h h', pitches: ['c/5', 'a/5', 'f/5', 'a/4', 'f/4', 'f/3'] },
  { key: 'D', rhythm: 'q q q q | q q h', pitches: ['a/3', 'f#/3', 'd/4', 'a/4', 'f#/5', 'a/5', 'd/5'] },
  { key: 'C', rhythm: 'q q q q | q q h', pitches: ['e/5', 'a/5', 'e/5', 'c/5', 'e/4', 'g/3', 'a/3'] },
];

/** A phrase as a line of music, with each note at the given places in turn. */
export function placedLine({ key, rhythm, pitches }: FifthPhrase, places: readonly FretPosition[]): RhythmLine {
  let next = 0;
  return keyedLine(key, rhythm, pitches, {}, () => places[next++]);
}

/** Where any phrase can be played: in fifth position the notes it has, the lower ones in first. */
const anyRoute = (pitches: readonly string[]) =>
  pitches.map((key, i) => (fitsFifth(key) ? fifthPlaceAt(pitches, i) : firstPositionOf(key)[0]));

/** Places in order, naming the string once for notes in a row on it: "string 5, frets 5 and 7 – string 4, fret 5". */
export function routeText(c: Copy, places: readonly FretPosition[]): string {
  const { list } = readingCopy(c);
  const runs: FretPosition[][] = [];
  for (const p of places) {
    const last = runs[runs.length - 1];
    // An open string has no fret to list, so it stands on its own.
    if (last && last[0].string === p.string && last[0].fret > 0 && p.fret > 0) last.push(p);
    else runs.push([p]);
  }
  return runs.map(run => {
    const frets = list(run.map(p => String(p.fret)));
    return run.length === 1 ? c.where(run[0])
      : c.text(`${run[0].string + 1}ª corda, casas ${frets}`, `string ${run[0].string + 1}, frets ${frets}`);
  }).join(' – ');
}

/** Each different note of a phrase once, low to high. */
const byPitch = (pitches: readonly string[]) => [...new Set(pitches)].sort((a, b) => vexKeyToMidi(a) - vexKeyToMidi(b));

/** Markers without a second one on the same place: the first given stays. */
const oncePerPlace = (markers: FretMarker[]) =>
  markers.filter((m, i) => markers.findIndex(other => positionKey(other) === positionKey(m)) === i);

/**
 * What a question asks about, so a deck asks it once: a note (finding it, and
 * its finger on either of its strings) or a phrase (the position that holds
 * it, and each of its notes). IDs look like `find-b/4`, `finger-3-b/4`,
 * `hold-c4.d4…` or `phrase-c4.d4…-2`.
 */
export function fifthSubject(questionId: string): string {
  const [kind, first, second] = questionId.split('-');
  if (kind === 'find') return `note:${first}`;
  return kind === 'finger' ? `note:${second}` : `phrase:${first}`;
}

export function fifthPositionQuestions(c: Copy): Question[][] {
  const { text } = c;
  const r = readingCopy(c);
  const k = keyCopy(c, r);
  const board: BoardView = { stringLabels: 'name', showFretNumbers: true, zone: FIFTH_POSITION };
  // "(finger 3)"; in first position the fret is the finger, and an open string needs none.
  const withFinger = (p: FretPosition, finger: number) => (p.fret === 0 ? c.where(p) : `${c.where(p)} (${text('dedo', 'finger')} ${finger})`);
  const [firstLow, firstHigh] = FIRST_RANGE.map(r.named);
  const [fifthLow, fifthHigh] = FIFTH_RANGE.map(r.named);

  // Where the note is in fifth position and with which finger. `sits` says where it is written.
  const inFifth = (vexKey: string, sits = r.placeAndSign(vexKey)) => {
    const places = fifthPositionOf(vexKey);
    if (places.length === 1) return `${r.named(vexKey)}, ${sits}: ${withFinger(places[0], fingerNumber(places[0]))}.`;
    const [back, forward] = places;
    return text(
      `${r.named(vexKey)}, ${sits}, não está nas casas 5 a 8, então um dedo se estica: o indicador até a casa 4 (${c.where(back)}) ou o mínimo até a casa 9 (${c.where(forward)}).`,
      `${r.named(vexKey)}, ${sits}, is not on frets 5–8, so a finger stretches: the index finger to fret 4 (${c.where(back)}) or the little finger to fret 9 (${c.where(forward)}).`,
    );
  };
  // Where first position has the same note, if it does.
  const inFirst = (vexKey: string) => {
    const places = firstPositionOf(vexKey);
    if (!places.length) {
      return text(`A primeira posição vai só até ${firstHigh}: ela não tem esta nota.`, `First position stops at ${firstHigh}: it does not have this note.`);
    }
    const listed = places.map(p => text(`na ${withFinger(p, p.fret)}`, withFinger(p, p.fret)));
    const shared = fifthPositionOf(vexKey).some(p => p.fret === STRETCH_BACK) ? text(
      ' A casa 4 é o mesmo lugar nas duas posições; só muda o dedo: o mínimo na primeira, o indicador na quinta.',
      ' Fret 4 is the same place in both positions; only the finger changes: the little finger in first, the index finger in fifth.',
    ) : '';
    return `${text(`Na primeira posição, a mesma nota fica ${r.or(listed)}.`, `In first position the same note is ${r.or(listed)}.`)}${shared}`;
  };
  // The note's places in fifth position, over its first-position ones in a quieter tone.
  const bothPositions = (vexKey: string): BoardView => ({
    ...board,
    markers: oncePerPlace([
      ...fifthPositionOf(vexKey).map(p => r.marker(p, vexKey)),
      ...firstPositionOf(vexKey).map(p => r.marker(p, vexKey, 'quiet')),
    ]),
  });
  const rule = text('casas 5 a 8, esticando até a casa 4 ou 9 só se ela não estiver ali', 'frets 5–8, stretching to fret 4 or 9 only if it is not there');

  const find = FIFTH_POSITION_NOTES.map((vexKey): Question => {
    const accepts = fifthPositionOf(vexKey);
    return {
      id: `find-${vexKey}`,
      prompt: text(`Toque esta nota na quinta posição: ${rule}.`, `Tap this note in fifth position: ${rule}.`),
      answer: { kind: 'board', visual: { kind: 'staff', vexKey }, board, accepts },
      explanation: `${inFifth(vexKey)} ${inFirst(vexKey)}`,
      reveal: bothPositions(vexKey),
      notation: notated(accepts[0], vexKey),
    };
  });

  // The stretches say how far the finger goes, not to which fret: the fret is what the learner works out.
  const fingerNames = c.language === 'pt' ? ['indicador', 'médio', 'anelar', 'mínimo'] : ['index', 'middle', 'ring', 'little'];
  const fingerChoices: Choice[] = [
    // Only fingers 1 and 4 also stretch, so only they need telling apart from their stretch.
    ...fingerNames.map((name, i) => ({ value: String(i + 1), label: `${text('Dedo', 'Finger')} ${i + 1} (${name})${i % 3 ? '' : text(', sem abertura', ', no stretch')}` })),
    { value: 'back', label: text('Dedo 1 esticado uma casa para trás', 'Finger 1 stretched back one fret') },
    { value: 'forward', label: text('Dedo 4 esticado uma casa para a frente', 'Finger 4 stretched forward one fret') },
  ];
  const handRule = text(
    'Na quinta posição o indicador fica na casa 5 e cada dedo cuida de uma casa: casa 5, dedo 1; casa 8, dedo 4.',
    'In fifth position the index finger sits at fret 5 and each finger takes one fret: fret 5, finger 1; fret 8, finger 4.',
  );
  const whichFinger = FIFTH_POSITION_NOTES.flatMap(vexKey => fifthPositionOf(vexKey).map((p, _, places): Question => {
    const finger = fifthFinger(p);
    const other = places.find(place => place !== p);
    const string = p.string + 1;
    const here = text(`${r.named(vexKey)}, ${r.placeAndSign(vexKey)}, fica na casa ${p.fret} da ${string}ª corda`,
      `${r.named(vexKey)}, ${r.placeAndSign(vexKey)}, is at fret ${p.fret} on string ${string}`);
    const how = finger === 'back' ? text(', uma casa antes da mão: o dedo 1 se estica para trás.', ', one fret behind the hand: finger 1 stretches back.')
      : finger === 'forward' ? text(', uma casa depois da mão: o dedo 4 se estica para a frente.', ', one fret past the hand: finger 4 stretches forward.')
        : text(`: dedo ${finger} (${fingerNames[Number(finger) - 1]}).`, `: finger ${finger} (${fingerNames[Number(finger) - 1]}).`);
    const instead = other ? text(
      ` Também dá para tocá-la na ${c.where(other)}, com o dedo ${fingerNumber(other)} esticado.`,
      ` You can also play it at ${c.where(other)}, stretching finger ${fingerNumber(other)}.`,
    ) : '';
    return {
      id: `finger-${string}-${vexKey}`,
      prompt: text(`Na quinta posição, qual dedo toca esta nota na ${string}ª corda?`, `In fifth position, which finger plays this note on string ${string}?`),
      answer: { kind: 'choice', visual: { kind: 'staff', vexKey }, choices: fingerChoices, correct: finger },
      explanation: `${here}${how} ${handRule}${instead}`,
      reveal: { ...board, markers: [r.marker(p, vexKey), ...(other ? [r.marker(other, vexKey, 'quiet')] : [])] },
      notation: notated(p, vexKey),
    };
  }));

  // Where a note of a line is written, and what gives it its sharp or flat.
  const written = (line: RhythmLine, i: number) => {
    const pitch = realPitches(line)[i];
    if (pitchReasons(line)[i]?.by !== 'signature') return r.placeAndSign(pitch);
    return `${r.place(pitch)}, ${parseVexKey(pitch).accidental === 'b'
      ? text('com o bemol da armadura de clave', 'flat by the key signature')
      : text('com o sustenido da armadura de clave', 'sharp by the key signature')}`;
  };
  // The place on the staff and tab of the feedback, under the phrase's signature.
  const placedNote = (p: FretPosition, vexKey: string, key: KeyId): NotatedPosition => ({ ...notated(p, vexKey), ...(key === 'C' ? {} : { signature: key }) });
  const phraseBoard = (pitches: readonly string[], places: readonly FretPosition[], tone: FretMarker['tone']) =>
    pitches.map((key, i) => r.marker(places[i], key, tone));

  const holdChoices: Choice[] = [
    { value: 'first', label: text('Só na primeira posição (casas 0 a 4)', 'Only first position (frets 0–4)') },
    { value: 'fifth', label: text('Só na quinta posição (casas 5 a 8, esticando até a 4 e a 9)', 'Only fifth position (frets 5–8, stretching to 4 and 9)') },
    { value: 'both', label: text('Nas duas', 'Both') },
    { value: 'neither', label: text('Em nenhuma das duas', 'Neither') },
  ];
  const verdict: Record<Hold, string> = {
    first: text('Só na primeira posição a mão pode ficar parada.', 'Only in first position can the hand stay put.'),
    fifth: text('Só na quinta posição a mão pode ficar parada.', 'Only in fifth position can the hand stay put.'),
    both: text('A mão pode ficar parada em qualquer uma das duas.', 'The hand can stay put in either one.'),
    neither: text('Em nenhuma das duas a mão pode ficar parada: ela precisa se deslocar.', 'In neither one can the hand stay put: it has to shift.'),
  };
  const hold = FIFTH_PHRASES.map((phrase): Question => {
    const { pitches } = phrase;
    const answer = holdOf(pitches);
    const places = anyRoute(pitches);
    const line = placedLine(phrase, places);
    const notes = byPitch(pitches);
    const [low, high] = [notes[0], notes[notes.length - 1]];
    const noteAndPlace = (vexKey: string) => `${r.named(vexKey)} (${written(line, pitches.indexOf(vexKey))})`;
    const tooHigh = notes.filter(p => !fitsFirst(p));
    const tooLow = notes.filter(p => !fitsFifth(p));
    const stretched = notes.filter(p => STRETCH_NOTES.includes(p));
    const first = tooHigh.length ? text(
      `A primeira posição tem todas as notas de ${firstLow} a ${firstHigh}; ${r.list(tooHigh.map(r.named))} ${tooHigh.length > 1 ? 'ficam' : 'fica'} acima delas.`,
      `First position has every note from ${firstLow} to ${firstHigh}; ${r.list(tooHigh.map(r.named))} ${tooHigh.length > 1 ? 'are' : 'is'} above them.`,
    ) : text(`A primeira posição, de ${firstLow} a ${firstHigh}, tem a frase inteira.`, `First position, from ${firstLow} to ${firstHigh}, holds the whole phrase.`);
    const fifth = tooLow.length ? text(
      `A quinta tem todas as notas de ${fifthLow} a ${fifthHigh}; ${r.list(tooLow.map(r.named))} ${tooLow.length > 1 ? 'ficam' : 'fica'} abaixo delas.`,
      `Fifth position has every note from ${fifthLow} to ${fifthHigh}; ${r.list(tooLow.map(r.named))} ${tooLow.length > 1 ? 'are' : 'is'} below them.`,
    ) : text(
      `A quinta, de ${fifthLow} a ${fifthHigh}, ${answer === 'both' ? 'também tem' : 'tem'} a frase inteira${stretched.length ? `, esticando um dedo para ${r.list(stretched.map(r.named))}` : ''}.`,
      `Fifth position, from ${fifthLow} to ${fifthHigh}, holds ${answer === 'both' ? 'it too' : 'the whole phrase'}${stretched.length ? `, stretching a finger for ${r.list(stretched.map(r.named))}` : ''}.`,
    );
    const firstPlaces = pitches.map(p => firstPositionOf(p)[0]);
    // One position: the phrase there. Both: fifth lit and first plain. Neither: the notes that rule each one out lit, no tint.
    const reveal: BoardView = answer === 'first' ? { ...board, zone: FIRST_POSITION, markers: oncePerPlace(phraseBoard(pitches, firstPlaces, 'accent')) }
      : answer === 'neither' ? {
        ...board, zone: undefined,
        markers: oncePerPlace(pitches.map((p, i) => r.marker(places[i], p, fitsFirst(p) && fitsFifth(p) ? 'plain' : 'accent'))),
      } : {
        ...board,
        markers: oncePerPlace([
          ...phraseBoard(pitches, places, 'accent'), ...(answer === 'both' ? phraseBoard(pitches, firstPlaces, 'plain') : []),
        ]),
      };
    return {
      id: `hold-${phraseId(pitches)}`,
      prompt: text('Em qual posição a frase inteira cabe sem deslocar a mão?', 'Which position holds the whole phrase without moving the hand?'),
      answer: { kind: 'choice', visual: keyedDrawing(line, c.language), choices: holdChoices, correct: answer },
      explanation: `${text(
        `A nota mais grave é ${noteAndPlace(low)}, e a mais aguda é ${noteAndPlace(high)}.`,
        `The lowest note is ${noteAndPlace(low)}, and the highest is ${noteAndPlace(high)}.`,
      )} ${first} ${fifth} ${verdict[answer]}`,
      reveal,
      // No tab and staff of one note: the question is about the whole phrase, drawn again above with its names.
      feedbackVisual: k.namedDrawing(line),
      sound: keyedSound(line),
      timeScale: line.measures.length > 1 ? 2 : 1.5,
    };
  });

  const route = (places: readonly FretPosition[]) => routeText(c, places);
  const phrase = FIFTH_PHRASES.filter(({ pitches }) => pitches.every(fitsFifth)).flatMap(item => {
    const { key, pitches } = item;
    const places = fifthRoute(pitches);
    const line = placedLine(item, places);
    const tooHigh = byPitch(pitches).filter(p => !fitsFirst(p)).map(r.named);
    const first = tooHigh.length ? text(
      `Na primeira posição ela não cabe: ${r.list(tooHigh)} ${tooHigh.length > 1 ? 'ficam' : 'fica'} acima de ${firstHigh}, a última nota dessa posição.`,
      `It does not fit in first position: ${r.list(tooHigh)} ${tooHigh.length > 1 ? 'are' : 'is'} above ${firstHigh}, the last note there.`,
    ) : text(`Na primeira posição, a mesma frase fica assim: ${route(pitches.map(p => firstPositionOf(p)[0]))}.`,
      `In first position the same phrase is: ${route(pitches.map(p => firstPositionOf(p)[0]))}.`);
    return pitches.map((vexKey, index): Question => {
      const accepts = fifthPositionOf(vexKey);
      const lit = accepts.map(p => r.marker(p, vexKey));
      return {
        id: `phrase-${phraseId(pitches)}-${index + 1}`,
        prompt: text(`Toque a nota circulada, a ${index + 1}ª da frase, na quinta posição: ${rule}.`,
          `Tap the ringed note, note ${index + 1} of the phrase, in fifth position: ${rule}.`),
        answer: { kind: 'board', visual: keyedDrawing(line, c.language, index), board, accepts },
        explanation: `${inFifth(vexKey, written(line, index))} ${text(
          `A frase inteira na quinta posição: ${route(places)}.`,
          `The whole phrase in fifth position: ${route(places)}.`,
        )} ${first}`,
        // The ringed note's places are lit, so they win over the same place unlit; its other stretch is not in the phrase's route.
        reveal: { ...board, markers: oncePerPlace([...lit, ...phraseBoard(pitches, places, 'plain')]) },
        feedbackVisual: k.namedDrawing(line, index),
        notation: placedNote(places[index], vexKey, key),
        sound: keyedSound(line),
        timeScale: 1.5,
      };
    });
  });

  return [find, whichFinger, hold, phrase];
}
