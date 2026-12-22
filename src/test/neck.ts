import type { FretPosition } from '../music/guitar';
import type { Language } from '../types';

/** The accessible name of a neck position's button, whatever is marked on it ("String 2, fret 3: C"). */
export function cellName({ string, fret }: FretPosition, language: Language = 'en'): RegExp {
  const name = language === 'pt'
    ? `Corda ${string + 1}, ${fret === 0 ? 'solta' : `casa ${fret}`}`
    : `String ${string + 1}, ${fret === 0 ? 'open' : `fret ${fret}`}`;
  return new RegExp(`^${name}(:|$)`);
}
