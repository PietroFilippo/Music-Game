import { beatLabel, RHYTHM_VALUES, type RhythmId } from '../../music/rhythm';
import { describeRhythmFigure } from '../../components/RhythmFigure';
import { shuffle } from '../../music/theory';
import type { Choice, Copy, FretboardQuestion, QuestionVisual } from '../fretboard/model';

// How Long Notes Last: the five figures, their names and beats, and how many of one fit in another.

/** How many of the shorter value last as long as the longer one. */
export const FITS: readonly [short: RhythmId, long: RhythmId][] = [
  ['half', 'whole'], ['quarter', 'whole'], ['eighth', 'whole'],
  ['quarter', 'half'], ['eighth', 'half'], ['sixteenth', 'half'],
  ['eighth', 'quarter'], ['sixteenth', 'quarter'], ['sixteenth', 'eighth'],
];

const valueOf = (id: RhythmId) => RHYTHM_VALUES.find(v => v.id === id)!;

export function valueQuestions(c: Copy): FretboardQuestion[][] {
  const { text, language } = c;
  const lower = (s: string) => s.toLowerCase();
  const called = (id: RhythmId) => lower(valueOf(id)[language]);
  const PLURALS: Record<RhythmId, string> = {
    whole: text('semibreves', 'whole notes'), half: text('mínimas', 'half notes'), quarter: text('semínimas', 'quarter notes'),
    eighth: text('colcheias', 'eighth notes'), sixteenth: text('semicolcheias', 'sixteenth notes'),
  };
  const drawn = (id: RhythmId): QuestionVisual => ({ kind: 'figure', value: id, label: describeRhythmFigure(id, language) });
  /** "A half note: a hollow notehead with a stem. It lasts 2 beats when the quarter note is 1." */
  const facts = (id: RhythmId) => {
    const { beats } = valueOf(id);
    const look = lower(describeRhythmFigure(id, language));
    return `${valueOf(id)[language]}: ${look}. ${id === 'quarter'
      ? text('Aqui ela vale 1 tempo.', 'Here it lasts 1 beat.')
      : text(`Com a semínima valendo 1 tempo, dura ${beatLabel(beats, 'pt')}.`, `With the quarter note as 1 beat, it lasts ${beatLabel(beats, 'en')}.`)}`;
  };
  /** The answer and the three values nearest to it. */
  const nearest = (id: RhythmId) => {
    const at = RHYTHM_VALUES.indexOf(valueOf(id));
    const far = (v: typeof RHYTHM_VALUES[number]) => Math.abs(RHYTHM_VALUES.indexOf(v) - at);
    return [...RHYTHM_VALUES].sort((a, b) => far(a) - far(b)).slice(0, 4);
  };

  const nameIt = RHYTHM_VALUES.map((v): FretboardQuestion => ({
    id: v.id,
    prompt: text('Qual é o nome desta figura?', 'What is this note value called?'),
    answer: {
      kind: 'choice', visual: drawn(v.id),
      choices: shuffle(nearest(v.id)).map((o): Choice => ({ value: o.id, label: o[language] })), correct: v.id,
    },
    explanation: facts(v.id),
  }));

  const beats = RHYTHM_VALUES.map((v): FretboardQuestion => ({
    id: `beats-${v.id}`,
    prompt: text('Quanto dura esta figura, com a semínima valendo 1 tempo?', 'How long does this note last, with the quarter note as 1 beat?'),
    answer: {
      kind: 'choice', visual: drawn(v.id),
      choices: [...nearest(v.id)].sort((a, b) => b.beats - a.beats).map((o): Choice => ({ value: String(o.beats), label: beatLabel(o.beats, language) })),
      correct: String(v.beats),
    },
    explanation: facts(v.id),
  }));

  const pick = RHYTHM_VALUES.map((v): FretboardQuestion => ({
    id: `pick-${v.id}`,
    prompt: text(`Qual figura dura ${beatLabel(v.beats, 'pt')}, com a semínima valendo 1 tempo?`, `Which note lasts ${beatLabel(v.beats, 'en')}, with the quarter note as 1 beat?`),
    answer: {
      kind: 'choice', visual: { kind: 'text', text: beatLabel(v.beats, language) },
      choices: shuffle(nearest(v.id)).map((o): Choice => ({ value: o.id, label: describeRhythmFigure(o.id, language), figure: o.id })), correct: v.id,
    },
    explanation: facts(v.id),
  }));

  const fits = FITS.map(([short, long]): FretboardQuestion => {
    const count = valueOf(long).beats / valueOf(short).beats;
    return {
      id: `fit-${short}-${long}`,
      prompt: text(`Quantas ${PLURALS[short]} duram o mesmo que uma ${called(long)}?`, `How many ${PLURALS[short]} last as long as one ${called(long)}?`),
      answer: {
        kind: 'choice', visual: drawn(long),
        choices: [2, 4, 8, 16].map(n => ({ value: String(n), label: String(n) })), correct: String(count),
      },
      explanation: text(
        `Uma ${called(long)} dura ${beatLabel(valueOf(long).beats, 'pt')}, e uma ${called(short)}, ${beatLabel(valueOf(short).beats, 'pt')}: são ${count}. Cada figura da lista dura metade da anterior: ${RHYTHM_VALUES.map(v => lower(v.pt)).join(', ')}.`,
        `A ${called(long)} lasts ${beatLabel(valueOf(long).beats, 'en')} and ${/^e/.test(called(short)) ? 'an' : 'a'} ${called(short)} ${beatLabel(valueOf(short).beats, 'en')}: that makes ${count}. Each value lasts half as long as the one before: ${RHYTHM_VALUES.map(v => lower(v.en)).join(', ')}.`,
      ).replace(/^A eighth/, 'An eighth'),
    };
  });

  return [nameIt, beats, pick, fits];
}
