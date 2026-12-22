import { LETTERS, noteLabel, type LetterNote } from '../music/notes';
import type { Language, Notation } from '../types';

// Where each white key lies among the black ones: how a player finds it, and what
// a screen reader says of the highlighted key, without naming it.
const PLACES: Record<Language, Record<LetterNote, string>> = {
  pt: {
    C: 'logo à esquerda do grupo de duas teclas pretas', D: 'entre as duas teclas pretas do grupo de duas',
    E: 'logo à direita do grupo de duas teclas pretas', F: 'logo à esquerda do grupo de três teclas pretas',
    G: 'entre a primeira e a segunda do grupo de três teclas pretas', A: 'entre a segunda e a terceira do grupo de três teclas pretas',
    B: 'logo à direita do grupo de três teclas pretas',
  },
  en: {
    C: 'just left of the group of two black keys', D: 'between the two black keys of the group of two',
    E: 'just right of the group of two black keys', F: 'just left of the group of three black keys',
    G: 'between the first and second of the group of three black keys', A: 'between the second and third of the group of three black keys',
    B: 'just right of the group of three black keys',
  },
};

/** Where a white key is among the black ones, without its name. */
export const describeKey = (note: LetterNote, language: Language): string => {
  const place = PLACES[language][note];
  return place[0].toUpperCase() + place.slice(1);
};

interface Props {
  highlighted?: LetterNote;
  showLabels?: boolean;
  language: Language;
  notation: Notation;
}

// A picture of a real keyboard, so the white keys stay light in every theme: a
// warm off-white that does not glare on a dark page, outlined so the keys read
// on a light one (--key-* tokens).
export function Keyboard({ highlighted, showLabels = false, language, notation }: Props) {
  const place = highlighted && PLACES[language][highlighted];
  const label = language === 'pt'
    ? `Teclado: grupos de duas e três teclas pretas${place ? `. Tecla branca destacada ${place}` : ''}`
    : `Keyboard: groups of two and three black keys${place ? `. The highlighted white key is ${place}` : ''}`;
  return (
    <svg viewBox="0 0 420 190" role="img" aria-label={label} style={{ width: '100%', maxWidth: 480 }}>
      {LETTERS.map((letter, i) => (
        <g key={letter}>
          <rect x={i * 60 + 1} y={1} width={58} height={180} rx={4}
            fill={highlighted === letter ? 'var(--accent)' : 'var(--key-white)'} stroke="var(--key-edge)" />
          {highlighted === letter && <circle cx={i * 60 + 30} cy={130} r={8} fill="var(--on-accent)" />}
          {showLabels && <text x={i * 60 + 30} y={164} textAnchor="middle"
            fill={highlighted === letter ? 'var(--on-accent)' : 'var(--key-ink)'} fontSize={notation === 'both' ? 11 : 16}
            fontWeight={highlighted === letter ? 700 : 500}>
            {noteLabel(letter, notation, language)}
          </text>}
        </g>
      ))}
      {[1, 2, 4, 5, 6].map(boundary => (
        <rect key={boundary} x={boundary * 60 - 18} y={1} width={36} height={106} rx={3} fill="var(--key-black)" stroke="var(--key-edge)" />
      ))}
    </svg>
  );
}
