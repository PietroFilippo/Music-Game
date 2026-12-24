import { valueName } from '../../music/rhythm';
import { buildLine, isRest, lineSound, METERS, placeEvents, rhythmId, tripletsOf, type Meter, type PlacedEvent, type RhythmLine } from '../../music/timing';
import type { Language } from '../../types';
import type { Copy, QuestionSound, QuizQuestion } from '../fretboard/model';
import { capital, firstPositionOf } from '../module-five/common';
import { countedDrawing, explainWithCounts, questionDrawing } from '../module-five/counting';

// Shared by Module 6's rhythm topics (sixteenths, dotted eighths, triplets,
// swing): lines of first-position notes, how they sound, and the question
// answered by tapping the rhythm. Every answer comes from the timing model.

/** A line of first-position notes: a rhythm (see parseRhythm) and the pitch of each attack. */
export interface RhythmItem {
  rhythm: string;
  pitches: readonly string[];
  /** 4/4 unless given; 2/4 for a line of short notes. */
  meter?: Meter;
  swing?: boolean;
}

export const rhythmLine = ({ rhythm, pitches, meter = '4/4', swing }: RhythmItem): RhythmLine =>
  buildLine(meter, rhythm, pitches, key => ({ position: firstPositionOf(key)[0] }), { swing });

/** Beats a minute these rhythms are heard and tapped at: slower than an eighth-note line, so four notes fit a beat. */
export const FINE_TEMPO = 60;
export const fineSound = (line: RhythmLine, tempo = FINE_TEMPO): QuestionSound => ({ rhythm: lineSound(line, { tempo, clicks: true }) });

const NUMBERS = {
  pt: ['', '', 'duas', 'três', 'quatro', 'cinco', 'seis', 'sete', 'oito'],
  en: ['', '', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight'],
};

/** Values next to each other in words, equal ones together: "eighth note and two sixteenth notes". */
function valuesInWords(events: readonly PlacedEvent[], language: Language): string {
  const pt = language === 'pt';
  const parts: string[] = [];
  for (let i = 0; i < events.length;) {
    const { event } = events[i];
    const tie = !isRest(event) && event.tie;
    // A tied value stands alone: the words after it say where it goes.
    let size = 1;
    while (!tie && events[i + size] && valueName(events[i + size].event, language) === valueName(event, language)
      && !(!isRest(events[i + size].event) && 'tie' in events[i + size].event)) size++;
    const name = valueName({ ...event, triplet: false }, language, size);
    parts.push(`${size > 1 ? `${NUMBERS[language][size]} ` : ''}${name}${tie ? (pt ? ' ligada à próxima' : ' tied to the next') : ''}`);
    i += size;
  }
  return parts.length === 1 ? parts[0] : `${parts.slice(0, -1).join(', ')} ${pt ? 'e' : 'and'} ${parts[parts.length - 1]}`;
}

/**
 * A line of short notes beat by beat, for explanations: "Beat 1: four
 * sixteenth notes; beat 2: quarter note; beats 3–4: half note." Values that
 * hold over a beat are told with the beats they join, so that every part
 * starts on a beat, as a reader takes them in.
 */
export function walkBeats(line: RhythmLine, language: Language): string {
  const pt = language === 'pt';
  const { beat } = METERS[line.meter];
  const { triplets } = tripletsOf(line);
  const measures = line.measures.map((_, m) => {
    const events = placeEvents(line).filter(p => p.measure === m);
    const spans: PlacedEvent[][] = [];
    for (const p of events) {
      if (p.onsetTicks % beat === 0) spans.push([p]);
      else spans[spans.length - 1].push(p);
    }
    return spans.map(span => {
      const from = span[0].onsetTicks / beat + 1;
      const last = span[span.length - 1];
      const to = Math.ceil((last.onsetTicks + last.lengthTicks) / beat);
      const beats = pt ? (to > from ? `tempos ${from} a ${to}` : `tempo ${from}`) : (to > from ? `beats ${from}–${to}` : `beat ${from}`);
      const triplet = triplets.find(({ flats }) => flats[0] === span[0].flat);
      const plain = triplet?.flats.length === 3 && span.every(p => !isRest(p.event) && !p.event.tie);
      const { duration } = span[0].event;
      const values = !triplet ? valuesInWords(span, language)
        : plain ? (pt ? `tercina de ${valueName({ duration }, language, 2)}` : `${valueName({ duration }, language).replace(' note', '-note')} triplet`)
          : `${pt ? 'tercina com' : 'triplet of'} ${valuesInWords(span, language)}`;
      return `${beats}: ${values}`;
    }).join('; ');
  });
  if (measures.length === 1) return `${capital(measures[0])}.`;
  return measures.map((text, m) => `${pt ? 'Compasso' : 'Measure'} ${m + 1}, ${text}.`).join(' ');
}

/** "Tap the rhythm": the line on the staff, tapped along to clicks; the feedback writes its counts and plays it. */
export function tapQuestion(c: Copy, item: RhythmItem, { tempo = FINE_TEMPO, after = '', rival }: {
  tempo?: number; after?: string; rival?: { line: RhythmLine; say: string };
} = {}): QuizQuestion {
  const { text, language } = c;
  const line = rhythmLine(item);
  return {
    id: `tap-${rhythmId(item.rhythm)}`,
    prompt: text('Toque este ritmo.', 'Tap this rhythm.'),
    answer: { kind: 'tap', visual: questionDrawing(line, language), line, tempo, ...(rival && { rival }) },
    ...explainWithCounts(line, language, walkBeats(line, language), after),
    feedbackVisual: countedDrawing(line, language),
    sound: fineSound(line, tempo),
    // Time to read the line; the try itself does not use it.
    timeScale: 2.5,
  };
}
