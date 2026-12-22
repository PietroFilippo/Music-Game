import { RHYTHM_VALUES, type RhythmId } from '../music/rhythm';
import type { Language } from '../types';

/** How a figure is drawn, without naming it: naming it is what the quiz asks. */
export function describeRhythmFigure(value: RhythmId, language: Language): string {
  const { hollow, stem, flags } = RHYTHM_VALUES.find(v => v.id === value)!;
  if (language === 'pt') {
    const tail = !stem ? 'sem haste' : flags === 0 ? 'com haste' : `com haste e ${flags} ${flags === 1 ? 'bandeirola' : 'bandeirolas'}`;
    return `Cabeça ${hollow ? 'vazada' : 'cheia'}, ${tail}`;
  }
  const tail = !stem ? 'without a stem' : flags === 0 ? 'with a stem' : `with a stem and ${flags} ${flags === 1 ? 'flag' : 'flags'}`;
  return `A ${hollow ? 'hollow' : 'filled'} notehead ${tail}`;
}

// SVG keeps the symbols consistent across platforms without music-font fallbacks.
/** `label` names it for screen readers; without one it is decorative, as in an answer button that has its own name. */
export function RhythmFigure({ value, label }: { value: RhythmId; label?: string }) {
  const figure = RHYTHM_VALUES.find(v => v.id === value)!;
  return (
    <svg className="rhythm-figure" viewBox="0 0 120 130" {...(label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true })}>
      <ellipse cx={44} cy={103} rx={figure.stem ? 13 : 17} ry={9}
        transform={figure.stem ? 'rotate(-20 44 103)' : undefined}
        fill={figure.hollow ? 'none' : 'currentColor'} stroke="currentColor" strokeWidth={figure.hollow ? 4 : 1} />
      {figure.stem && <path d="M56 100 V15" stroke="currentColor" strokeWidth={3} />}
      {Array.from({ length: figure.flags }, (_, i) => (
        <path key={i} d={`M56 ${15 + i * 15} C59 ${28 + i * 15}, 88 ${28 + i * 15}, 70 ${53 + i * 15} C80 ${29 + i * 15}, 55 ${39 + i * 15}, 56 ${15 + i * 15}`}
          fill="currentColor" />
      ))}
    </svg>
  );
}
