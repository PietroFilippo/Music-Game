import type { Language } from '../types';
import { drawnSigns, KEY_SIGNATURES, signaturePlaces, splitKey, type KeyId } from './keys';
import { beamGroups, isRest, METERS, placeEvents, tripletsOf, writtenKey, type Duration, type RhythmEvent, type RhythmLine } from './timing';

// Where a written note sits on the treble staff, in words, without naming the
// note: for explanations ("on the 2nd ledger line below the staff") and for
// screen readers, who cannot see the staff a question asks them to read.

const LETTERS = 'cdefgab';
const BOTTOM_LINE = 4 * 7 + LETTERS.indexOf('e');

/** Lines and spaces from the bottom line (E4 = 0) up: even steps are lines, odd steps spaces; F5, the top line, is 8. */
export function staffStep(vexKey: string): number {
  const [name, octave] = vexKey.split('/');
  return Number(octave) * 7 + LETTERS.indexOf(name[0].toLowerCase()) - BOTTOM_LINE;
}

const ordinal = (n: number, language: Language, feminine = true) =>
  (language === 'pt' ? `${n}${feminine ? 'ª' : 'º'}` : `${n}${['st', 'nd', 'rd'][n - 1] ?? 'th'}`);

function ledgerPlace(step: number, language: Language): string {
  const pt = language === 'pt';
  const below = step < 0;
  // Steps away from the staff: 1 is the space just outside it, 2 the 1st ledger line, 3 the space beyond it...
  const distance = below ? -step : step - 8;
  const side = pt ? (below ? 'inferior' : 'superior') : (below ? 'below the staff' : 'above the staff');
  if (distance === 1) return pt ? `no espaço logo ${below ? 'abaixo' : 'acima'} da pauta` : `in the space just ${side}`;
  const line = Math.floor(distance / 2);
  if (distance % 2 === 0) {
    return pt ? `na ${ordinal(line, language)} linha suplementar ${side}` : `on the ${ordinal(line, language)} ledger line ${side}`;
  }
  if (line === 3) {
    return pt ? `no espaço ${below ? 'abaixo' : 'acima'} da 3ª linha suplementar ${side}`
      : `in the space ${below ? 'below' : 'above'} the 3rd ledger line ${side}`;
  }
  return pt
    ? `no espaço entre a ${ordinal(line, language)} e a ${ordinal(line + 1, language)} linhas suplementares ${below ? 'inferiores' : 'superiores'}`
    : `in the space between the ${ordinal(line, language)} and ${ordinal(line + 1, language)} ledger lines ${side}`;
}

/**
 * Where the note sits, e.g. "on the 2nd line", "in the space just below the
 * staff" or "on the 1st ledger line above the staff". Lines and spaces inside
 * the staff count from the bottom; `fromBottom` says so.
 */
export function staffPlace(vexKey: string, language: Language, { fromBottom = false } = {}): string {
  const step = staffStep(vexKey);
  if (step < 0 || step > 8) return ledgerPlace(step, language);
  const pt = language === 'pt';
  const count = fromBottom ? (pt ? ', contando de baixo' : ' from the bottom') : '';
  if (step % 2 === 0) {
    const n = ordinal(step / 2 + 1, language);
    return pt ? `na ${n} linha${count}` : `on the ${n} line${count}`;
  }
  const n = ordinal((step + 1) / 2, language, false);
  return pt ? `no ${n} espaço${count}` : `in the ${n} space${count}`;
}

const ACCIDENTAL_WORDS: Record<string, { pt: string; en: string }> = {
  '#': { pt: 'com sustenido', en: 'with a sharp' },
  b: { pt: 'com bemol', en: 'with a flat' },
  n: { pt: 'com bequadro', en: 'with a natural sign' },
  '##': { pt: 'com dobrado sustenido', en: 'with a double sharp' },
  bb: { pt: 'com dobrado bemol', en: 'with a double flat' },
};

/** The accidental written before the note, in words, or '' for none. */
export function accidentalWords(vexKey: string, language: Language): string {
  return ACCIDENTAL_WORDS[vexKey.split('/')[0].slice(1)]?.[language] ?? '';
}

/** The note's place and its accidental, e.g. "on the 1st ledger line below the staff, with a sharp". */
export function placeWithAccidental(vexKey: string, language: Language, options: { fromBottom?: boolean } = {}): string {
  const accidental = accidentalWords(vexKey, language);
  return `${staffPlace(vexKey, language, options)}${accidental ? `, ${accidental}` : ''}`;
}

export interface StaffSigns {
  /** An 8va bracket over the note. */
  ottava?: boolean;
  /** The treble clef with an 8 below it. */
  clef?: 'treble' | 'treble8';
  /** A key signature after the clef. */
  signature?: KeyId;
}

const SIGN_COUNTS = { pt: ['', 'um', 'dois', 'três', 'quatro'], en: ['', 'one', 'two', 'three', 'four'] };

/**
 * A key signature by its look: "a key signature of two sharps", and with
 * `places` where each sits, "…: on the 5th line, in the 3rd space". Neither
 * the letters nor the key are named; C is said to have none.
 */
export function describeSignature(key: KeyId, language: Language, { places = false } = {}): string {
  const pt = language === 'pt';
  const { sign, letters } = KEY_SIGNATURES[key];
  const count = letters.length;
  if (!count) return pt ? 'sem armadura de clave' : 'no key signature';
  const flat = sign === 'b';
  const name = pt ? `${flat ? 'bemol' : 'sustenido'}` : `${flat ? 'flat' : 'sharp'}`;
  const plural = count === 1 ? name : pt ? (flat ? 'bemóis' : 'sustenidos') : `${name}s`;
  const signs = `${SIGN_COUNTS[language][count]} ${plural}`;
  const where = places ? `: ${signaturePlaces(key).map(p => staffPlace(p, language)).join(', ')}` : '';
  return `${pt ? 'armadura de clave com' : 'a key signature of'} ${signs}${where}`;
}

/**
 * A screen-reader name for a staff with one note: the clef, any key signature,
 * where the note sits and its accidental, and any octave sign, without naming
 * the note.
 */
export function describeStaffNote(vexKey: string, language: Language, { ottava = false, clef = 'treble', signature }: StaffSigns = {}): string {
  const pt = language === 'pt';
  const staff = clef === 'treble8'
    ? (pt ? 'Pauta na clave de sol oitavada, com um 8 embaixo' : 'Staff with a treble clef that has an 8 below it')
    : (pt ? 'Pauta na clave de sol' : 'Treble staff');
  const sign = ottava ? (pt ? ', sob um colchete de 8va' : ', under an 8va bracket') : '';
  const key = signature ? `, ${describeSignature(signature, language)}` : '';
  return `${staff}${key}: ${pt ? 'uma nota' : 'one note'} ${placeWithAccidental(vexKey, language, { fromBottom: true })}${sign}.`;
}

/**
 * A screen-reader name for a staff with several notes, each with its place from left to right; `names` tells
 * the ones written under it ("the 1st is named G"). Lines and spaces count from the bottom.
 */
export function describeNotes(vexKeys: readonly string[], language: Language, { clef = true, names = [] }: { clef?: boolean; names?: (string | undefined)[] } = {}): string {
  const pt = language === 'pt';
  const staff = clef ? (pt ? 'Pauta na clave de sol' : 'Treble staff') : (pt ? 'Pauta sem clave' : 'Staff without a clef');
  const place = (key: string, i: number) => `${staffPlace(key, language)}${names[i] ? (pt ? `, com “${names[i]}” escrito embaixo` : `, labeled ${names[i]}`) : ''}`;
  if (vexKeys.length === 1) return `${staff}: ${pt ? 'uma nota' : 'one note'} ${place(vexKeys[0], 0)}.`;
  const count = pt ? `${vexKeys.length} notas da esquerda para a direita` : `${vexKeys.length} notes from left to right`;
  const items = vexKeys.map((key, i) => `${i + 1}) ${place(key, i)}`);
  return `${staff}, ${count}, ${pt ? 'linhas e espaços contados de baixo' : 'lines and spaces counted from the bottom'}: ${items.join('; ')}.`;
}

/** A screen-reader name for a staff with a key signature and no notes, sign by sign. */
export function describeSignatureStaff(signature: KeyId, language: Language): string {
  return `${language === 'pt' ? 'Pauta na clave de sol' : 'Treble staff'}, ${describeSignature(signature, language, { places: true })}.`;
}

/**
 * How a rhythm figure is drawn, without saying how long it lasts: reading the
 * figure is what the question asks. `beamed`: an eighth joined to a neighbor.
 */
export function describeFigure(duration: Duration, language: Language, beamed = false): string {
  const pt = language === 'pt';
  switch (duration) {
    case 'w': return pt ? 'cabeça vazada, sem haste' : 'a hollow notehead without a stem';
    case 'h': return pt ? 'cabeça vazada, com haste' : 'a hollow notehead with a stem';
    case 'q': return pt ? 'cabeça cheia, com haste' : 'a filled notehead with a stem';
    case '8': return beamed
      ? (pt ? 'cabeça cheia, com haste unida a uma nota vizinha por uma barra de ligação' : 'a filled notehead with a stem joined to a neighboring note by a beam')
      : (pt ? 'cabeça cheia, com haste e bandeirola' : 'a filled notehead with a stem and a flag');
    case '16': return beamed
      ? (pt ? 'cabeça cheia, com haste unida a uma nota vizinha por duas barras de ligação' : 'a filled notehead with a stem joined to a neighboring note by two beams')
      : (pt ? 'cabeça cheia, com haste e duas bandeirolas' : 'a filled notehead with a stem and two flags');
  }
}

/**
 * How a rest is drawn, without naming it: naming it can be the question.
 * The whole rest hangs from the 4th line and the half rest sits on the 3rd.
 */
export function describeRest(duration: Duration, language: Language): string {
  const pt = language === 'pt';
  switch (duration) {
    case 'w': return pt ? 'uma pausa em forma de bloco, pendurada na 4ª linha' : 'a rest shaped like a small block, hanging from the 4th line';
    case 'h': return pt ? 'uma pausa em forma de bloco, sentada sobre a 3ª linha' : 'a rest shaped like a small block, sitting on the 3rd line';
    case 'q': return pt ? 'uma pausa em zigue-zague, de pé' : 'an upright zigzag rest';
    case '8': return pt ? 'uma pausa em forma de 7, com uma bolinha no alto' : 'a rest shaped like a 7, with a dot at the top';
    case '16': return pt ? 'uma pausa em forma de 7, com duas bolinhas' : 'a rest shaped like a 7, with two dots';
  }
}

/** A note or rest as drawn: its figure, its dot, a tie to the next note. */
export function describeEvent(event: RhythmEvent, language: Language, beamed = false): string {
  const pt = language === 'pt';
  const figure = isRest(event) ? describeRest(event.duration, language) : describeFigure(event.duration, language, beamed);
  const dot = event.dot ? (pt ? ', com um ponto ao lado' : ', with a dot after it') : '';
  const tie = !isRest(event) && event.tie ? (pt ? ', ligada à nota seguinte' : ', tied to the next note') : '';
  return `${figure}${dot}${tie}`;
}

const meterWords = (line: RhythmLine, pt: boolean) => {
  if (line.meter === 'C') return pt ? 'em C, o 4/4' : 'in C, common time';
  if (line.meter === '¢') return pt ? 'em C cortado, o 2/2' : 'in cut time, 2/2';
  return pt ? `em ${line.meter}` : `in ${line.meter}`;
};

const ORDINAL_WORDS = { pt: ['primeira', 'segunda', 'terceira', 'quarta'], en: ['first', 'second', 'third', 'fourth'] };
const COUNT_WORDS = { pt: ['', '', 'duas', 'três', 'quatro'], en: ['', '', 'two', 'three', 'four'] };

/** An eighth note under a beam, by its place in the group: "a filled notehead with a stem, the second of three notes joined by a beam". */
function groupedEighth(k: number, size: number, language: Language): string {
  const ordinal = ORDINAL_WORDS[language][k];
  const count = COUNT_WORDS[language][size];
  return language === 'pt'
    ? `cabeça cheia, com haste, a ${ordinal} de ${count} notas unidas por uma barra de ligação`
    : `a filled notehead with a stem, the ${ordinal} of ${count} notes joined by a beam`;
}

export interface LineDescription {
  /** The ringed note or rest, by its place in the line. */
  highlight?: number;
  /** A value drawn as a dashed box with a question mark. */
  placeholder?: number;
  /** False says a box with a question mark stands where the time signature goes: naming the meter is the question. */
  meter?: boolean;
  /** False describes the values as one run with no bar lines before the final one: where they go is the question. */
  bars?: boolean;
  /** Each beamed eighth says its place in its beam ("the second of three notes"), so pairs and threes can be told apart. */
  groups?: boolean;
}

/**
 * A screen-reader name for a line on the staff alone: the meter, then each
 * note and rest in order as it is drawn, numbered across the line, with the
 * ringed one and a placeholder box marked. Nothing is named by value or pitch.
 * Where the question asks for the meter or the bar lines, they are left out.
 */
export function describeLine(line: RhythmLine, language: Language, options: LineDescription = {}): string {
  const { highlight, placeholder, meter = true, bars = true, groups = false } = options;
  const pt = language === 'pt';
  const placed = placeEvents(line);
  const count = line.measures.length;
  const signature = meter ? meterWords(line, pt)
    : (pt ? 'com um quadro e um ponto de interrogação no lugar da fórmula de compasso' : 'with a box and a question mark where the time signature goes');
  const length = !bars
    ? (pt ? 'sem barras de compasso antes da barra final' : 'with no bar lines before the final one')
    : pt ? `${count === 1 ? 'um compasso' : `${count} compassos`}${line.pickup ? ', o primeiro incompleto' : ''}`
      : `${count === 1 ? 'one measure' : `${count} measures`}${line.pickup ? ', the first one partial' : ''}`;
  const swing = line.swing ? (pt ? ', com a indicação de swing no começo' : ', marked swing at the start') : '';
  const head = `${pt ? 'Pauta sem tablatura' : 'Staff alone'}, ${signature}, ${length}${swing}`;
  const short = (e: RhythmEvent) => !isRest(e) && (e.duration === '8' || e.duration === '16');
  // An eighth shares a beam with a neighbor in the same beat.
  const beamed = (i: number) => {
    const { event, measure, onsetTicks } = placed[i];
    const beat = (o: number) => Math.floor(o / METERS[line.meter].beat);
    // The value behind a box is not drawn, so it shares no beam.
    return short(event) && i !== placeholder && [placed[i - 1], placed[i + 1]]
      .some(p => p && p.flat !== placeholder && p.measure === measure && short(p.event) && beat(p.onsetTicks) === beat(onsetTicks));
  };
  // A triplet says which of its values this is; the 3 over it is what a reader sees.
  const inTriplet = new Map(tripletsOf(line).triplets.flatMap(({ flats }) => flats.map((flat, k): [number, [number, number]] => [flat, [k, flats.length]])));
  const inBeam = new Map<number, [number, number]>();
  if (groups) for (const group of beamGroups(line)) group.forEach((flat, k) => inBeam.set(flat, [k, group.length]));
  const item = (i: number) => {
    if (i === placeholder) return `${i + 1}) ${pt ? 'um quadro tracejado com um ponto de interrogação' : 'a dashed box with a question mark'}`;
    const ringed = i === highlight ? (pt ? ', circulada' : ', ringed') : '';
    const place = inBeam.get(i);
    const drawn = place ? groupedEighth(place[0], place[1], language) : describeEvent(placed[i].event, language, beamed(i));
    const three = inTriplet.get(i);
    const marked = three ? (pt ? `, ${three[0] + 1}ª de ${three[1]} figuras marcadas com um 3` : `, ${ordinal(three[0] + 1, language)} of ${three[1]} values marked with a 3`) : '';
    return `${i + 1}) ${drawn}${marked}${ringed}`;
  };
  if (!bars) return `${head}: ${placed.map(p => item(p.flat)).join('; ')}.`;
  const measures = line.measures.map((_, m) => placed.filter(p => p.measure === m).map(p => item(p.flat)).join('; '));
  if (count === 1) return `${head}: ${measures[0]}.`;
  return `${head}. ${measures.map((text, m) => `${pt ? 'Compasso' : 'Measure'} ${m + 1}: ${text}.`).join(' ')}`;
}

/** A line of melody for a screen reader: `describeLine`, then where each note sits. It takes both to read it. */
export function describeMelody(line: RhythmLine, language: Language, options: LineDescription = {}): string {
  const places = placeEvents(line).map(({ event }, i) => `${i + 1}) ${isRest(event) ? describeRest(event.duration, language) : staffPlace(writtenKey(event), language)}`);
  return `${describeLine(line, language, options)} ${language === 'pt' ? 'Lugar de cada nota' : 'Where each note sits'}: ${places.join('; ')}.`;
}

/**
 * A screen-reader name for a line with a key, on the staff alone unless `tab`,
 * for reading its pitches: the meter, the key signature, then where each note sits and the
 * sign drawn on it, measure by measure, with the ringed one marked. No note is
 * named, and nothing says what a sign does to the notes after it.
 */
export function describeKeyedLine(line: RhythmLine, language: Language, { highlight, tab = false }: { highlight?: number; tab?: boolean } = {}): string {
  const pt = language === 'pt';
  const placed = placeEvents(line);
  const signs = drawnSigns(line);
  const item = (i: number) => {
    const { event } = placed[i];
    if (isRest(event)) return `${i + 1}) ${describeRest(event.duration, language)}`;
    const { place } = splitKey(writtenKey(event));
    const { sign, courtesy } = signs[i];
    const words = sign ? `, ${accidentalWords(place.replace('/', `${sign}/`), language)}${courtesy ? (pt ? ' entre parênteses' : ' in parentheses') : ''}` : '';
    const tie = event.tie ? (pt ? ', ligada à nota seguinte' : ', tied to the next note') : '';
    return `${i + 1}) ${staffPlace(place, language)}${words}${tie}${i === highlight ? (pt ? ', circulada' : ', ringed') : ''}`;
  };
  const measures = line.measures.map((_, m) => placed.filter(p => p.measure === m).map(p => item(p.flat)).join('; '));
  const staff = tab ? (pt ? 'Pauta com tablatura embaixo' : 'Staff with tab below') : pt ? 'Pauta sem tablatura' : 'Staff alone';
  const head = `${staff}, ${meterWords(line, pt)}, ${describeSignature(line.key ?? 'C', language)}, ${pt ? 'linhas e espaços contados de baixo' : 'lines and spaces counted from the bottom'}`;
  if (measures.length === 1) return `${head}: ${measures[0]}.`;
  return `${head}. ${measures.map((text, m) => `${pt ? 'Compasso' : 'Measure'} ${m + 1}: ${text}.`).join(' ')}`;
}

/** The ringed note of a measure: which one it is, where it sits and its accidental. */
export function describeRingedNote(vexKey: string, index: number, language: Language, figure?: string): string {
  const place = placeWithAccidental(vexKey, language, { fromBottom: true });
  if (figure) {
    return language === 'pt' ? `a nota ${index + 1} está circulada: ${figure}, ${place}` : `note ${index + 1} is ringed: ${figure}, ${place}`;
  }
  return language === 'pt' ? `a nota ${index + 1} está circulada, ${place}` : `note ${index + 1} is ringed, ${place}`;
}
