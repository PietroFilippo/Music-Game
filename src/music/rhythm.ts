import type { Language } from '../types';
import type { Duration, RhythmEvent } from './timing';

export const RHYTHM_VALUES = [
  { id: 'whole', beats: 4, flags: 0, hollow: true, stem: false, pt: 'Semibreve', en: 'Whole note' },
  { id: 'half', beats: 2, flags: 0, hollow: true, stem: true, pt: 'Mínima', en: 'Half note' },
  { id: 'quarter', beats: 1, flags: 0, hollow: false, stem: true, pt: 'Semínima', en: 'Quarter note' },
  { id: 'eighth', beats: 0.5, flags: 1, hollow: false, stem: true, pt: 'Colcheia', en: 'Eighth note' },
  { id: 'sixteenth', beats: 0.25, flags: 2, hollow: false, stem: true, pt: 'Semicolcheia', en: 'Sixteenth note' },
  { id: 'thirty-second', beats: 0.125, flags: 3, hollow: false, stem: true, pt: 'Fusa', en: 'Thirty-second note' },
  { id: 'sixty-fourth', beats: 0.0625, flags: 4, hollow: false, stem: true, pt: 'Semifusa', en: 'Sixty-fourth note' },
] as const;

export type RhythmId = typeof RHYTHM_VALUES[number]['id'];

export function beatLabel(beats: number, language: Language): string {
  if (beats === 0.5) return language === 'pt' ? 'meio tempo' : 'half a beat';
  const amount = beats < 1 ? `1/${1 / beats}` : String(beats);
  if (language === 'pt') return beats < 1 ? `${amount} de tempo` : `${amount} ${beats === 1 ? 'tempo' : 'tempos'}`;
  return `${amount} ${beats > 1 ? 'beats' : beats < 1 ? 'of a beat' : 'beat'}`;
}

const VALUE_NAMES: Record<Duration, { pt: string; en: string }> = {
  w: { pt: 'semibreve', en: 'whole' },
  h: { pt: 'mínima', en: 'half' },
  q: { pt: 'semínima', en: 'quarter' },
  '8': { pt: 'colcheia', en: 'eighth' },
  '16': { pt: 'semicolcheia', en: 'sixteenth' },
};

/**
 * A note or rest by name, in lower case: "semínima", "pausa de mínima", "dotted quarter note", "eighth rest".
 * With a `count` above 1, the plural: "semínimas", "pausas de mínima", "quarter notes".
 */
export function valueName(event: Pick<RhythmEvent, 'duration' | 'dot' | 'rest'>, language: Language, count = 1): string {
  const value = VALUE_NAMES[event.duration][language];
  const s = count > 1 ? 's' : '';
  if (language === 'pt') {
    const name = event.rest ? `pausa${s} de ${value}` : `${value}${s}`;
    return event.dot ? `${name} pontuada${s}` : name;
  }
  const name = `${value} ${event.rest ? 'rest' : 'note'}${s}`;
  return event.dot ? `dotted ${name}` : name;
}

/** A length in beats, in words: "half a beat", "1 beat", "3½ beats"; "meio tempo", "1 tempo", "3 tempos e meio". */
export function beatsText(beats: number, language: Language): string {
  const whole = Math.floor(beats);
  const half = beats - whole === 0.5;
  if (language === 'pt') {
    if (whole === 0) return 'meio tempo';
    const count = `${whole} ${whole === 1 ? 'tempo' : 'tempos'}`;
    return half ? `${count} e meio` : count;
  }
  if (whole === 0) return 'half a beat';
  return `${whole}${half ? '½' : ''} ${beats === 1 ? 'beat' : 'beats'}`;
}
