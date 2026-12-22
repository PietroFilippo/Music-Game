import { STRING_COUNT, type FretPosition } from '../music/guitar';

export interface DiagramDot {
  position: FretPosition;
  /** A degree or note name; without one the dot is drawn plain, like a printed chart. */
  label?: string;
  root: boolean;
}

interface Props {
  dots: DiagramDot[];
  /** The frets the shape covers. */
  frets: { from: number; to: number };
  /** Fret columns in the frame. Diagrams side by side pass the same number so their shapes compare. */
  columns: number;
  /** A finger across several strings: from the thickest one to the thinnest. */
  barre?: { fret: number; strings: [number, number] };
  /** Strings not played, marked with an x at their end. */
  muted?: number[];
  /** Caption under the first fret column, e.g. "5fr". */
  fretLabel: (fret: number) => string;
}

// Every frame is as wide, whatever its number of frets, so dots and labels
// are one size across a sheet; frames with more frets get narrower ones.
const BOARD_W = 120;
const STRING_GAP = 16;
const DOT_R = 7.5;
const PAD_X = 7;
const PAD_T = 10;
const PAD_B = 24;

/**
 * A small chord or arpeggio box drawn like the teacher's handouts: strings
 * across (1st string on top, as in tab and on the app's neck), frets from left
 * to right, the root hollow when the dots are unlabeled. Shapes that use open
 * strings get the nut and an open-string column.
 */
export function ChordDiagram({ dots, frets, columns, barre, muted = [], fretLabel }: Props) {
  const open = frets.from === 0;
  const span = frets.to - frets.from + 1;
  const fretW = BOARD_W / columns;
  const r = Math.min(DOT_R, fretW / 2 - 1.5);
  // Fretted columns, centered on the shape when there are spare ones.
  const first = open ? 1 : Math.max(1, frets.from - Math.floor((columns - span) / 2));
  const boardX = PAD_X + (open ? fretW : 0);
  const fretted = open ? columns - 1 : columns;
  const right = PAD_X + BOARD_W;
  const width = right + PAD_X;
  const boardH = STRING_GAP * (STRING_COUNT - 1);
  const height = PAD_T + boardH + PAD_B;
  const x = (fret: number) => (fret === 0 ? PAD_X + fretW / 2 : boardX + (fret - first + 0.5) * fretW);
  const y = (string: number) => PAD_T + string * STRING_GAP;
  const plain = dots.every(d => d.label === undefined);

  return (
    <svg className="chord-diagram" viewBox={`0 0 ${width} ${height}`} aria-hidden="true" focusable="false">
      {Array.from({ length: STRING_COUNT }, (_, s) => (
        <line key={'s' + s} x1={open ? PAD_X + 3 : PAD_X - 4} x2={right + 4} y1={y(s)} y2={y(s)}
          stroke="var(--muted)" strokeWidth={0.8 + s * 0.3} />
      ))}
      {Array.from({ length: fretted + 1 }, (_, k) => (
        <line key={'f' + k} x1={boardX + k * fretW} x2={boardX + k * fretW} y1={PAD_T} y2={PAD_T + boardH}
          stroke={open && k === 0 ? 'var(--fg)' : 'var(--fret)'} strokeWidth={open && k === 0 ? 3.5 : 1.2} />
      ))}
      {!open && (
        <text x={x(first)} y={height - 6} fontSize={10} textAnchor="middle" fill="var(--muted)">{fretLabel(first)}</text>
      )}
      {muted.map(s => (
        <text key={'x' + s} x={open ? x(0) : PAD_X} y={y(s) + 4} fontSize={12} fontWeight={700} textAnchor="middle" fill="var(--fg-2)"
          stroke="var(--diagram-bg, var(--surface))" strokeWidth={4} paintOrder="stroke">×</text>
      ))}
      {barre && (
        <rect x={x(barre.fret) - 3.5} y={y(barre.strings[1])} width={7} height={y(barre.strings[0]) - y(barre.strings[1])}
          rx={3.5} fill="var(--fg-2)" />
      )}
      {dots.map(d => {
        const cx = x(d.position.fret);
        const cy = y(d.position.string);
        const key = `${d.position.string}:${d.position.fret}`;
        if (plain) {
          return d.root
            ? <circle key={key} cx={cx} cy={cy} r={r - 1} fill="var(--diagram-bg, var(--surface))" stroke="var(--root)" strokeWidth={2.5} />
            : <circle key={key} cx={cx} cy={cy} r={r - 1} fill="var(--fg)" />;
        }
        const text = d.label ?? '';
        return (
          <g key={key}>
            <circle cx={cx} cy={cy} r={r} fill={d.root ? 'var(--root)' : 'var(--diagram-bg, var(--surface))'}
              stroke={d.root ? 'var(--root)' : 'var(--fg)'} strokeWidth={1.5} />
            <text x={cx} y={cy + 3} fontSize={text.length > 3 ? 5.6 : text.length > 2 ? 7 : 9} textAnchor="middle" fontWeight={700}
              fill={d.root ? 'var(--on-accent)' : 'var(--fg)'}>{text}</text>
          </g>
        );
      })}
    </svg>
  );
}
