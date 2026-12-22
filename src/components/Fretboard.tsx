import { useId, useRef, useState, type KeyboardEvent } from 'react';
import { useElementWidth } from '../hooks/useElementWidth';
import { useI18n } from '../hooks/useI18n';
import { useMediaQuery } from '../hooks/useMediaQuery';
import { OPEN_STRING_LETTERS, STRING_COUNT, parsePositionKey, positionKey, type FretPosition } from '../music/guitar';
import { shortNoteLabel } from '../music/notes';
import { useSettings } from '../SettingsContext';
import { ALPHA } from '../theme/palette';

export type MarkerTone = 'accent' | 'plain' | 'quiet' | 'root' | 'rootRing' | 'solid' | 'wrong';
export type StringLabelMode = 'name' | 'number' | 'both' | 'none';

// A highlighted position. Labels can be note names, fret numbers, roots ("R")
// or interval degrees, so later chord and arpeggio lessons can reuse the board.
export interface FretMarker extends FretPosition {
  label?: string;
  tone?: MarkerTone;
}

interface Props {
  /** Positions labeled with their fret numbers; the first is highlighted by default. */
  positions?: FretPosition[];
  highlightFirst?: boolean;
  markers?: FretMarker[];
  /** Frets to draw. Defaults to 12, or more if a marker needs it. */
  frets?: number;
  /** Shows all of them where there is little room too, in two halves, instead of the ones around the marks. */
  whole?: boolean;
  stringLabels?: StringLabelMode;
  highlightStrings?: number[];
  showFretNumbers?: boolean;
  /** Frets tinted as a hand position, first to last; 0 includes the open strings. */
  zone?: [number, number];
  /** One finger across several strings: drawn as a bar under the markers. Strings run from low to high. */
  barres?: { fret: number; strings: [number, number] }[];
  /** Makes every string/fret position a button. */
  onSelect?: (position: FretPosition) => void;
  /** Words added to a position button's name, such as the note it shows. */
  describeCell?: (position: FretPosition) => string | undefined;
  disabled?: boolean;
  label?: string;
}

const TONES: Record<MarkerTone, { fill: string; stroke: string; text: string }> = {
  accent: { fill: 'var(--accent)', stroke: 'var(--accent)', text: 'var(--on-accent)' },
  plain: { fill: 'var(--surface)', stroke: 'var(--fg)', text: 'var(--fg)' },
  // Present but in the background, e.g. sharps and flats on a map of natural notes.
  quiet: { fill: 'var(--bg-sunken)', stroke: 'var(--outline)', text: 'var(--muted)' },
  root: { fill: 'var(--root)', stroke: 'var(--root)', text: 'var(--on-accent)' },
  // Unlabeled shapes drawn like a printed chart: the root hollow, the other notes filled.
  rootRing: { fill: 'var(--surface)', stroke: 'var(--root)', text: 'var(--root)' },
  solid: { fill: 'var(--fg)', stroke: 'var(--fg)', text: 'var(--bg)' },
  wrong: { fill: 'var(--danger)', stroke: 'var(--danger)', text: 'var(--on-accent)' },
};

const SINGLE_INLAYS = [3, 5, 7, 9, 15, 17, 19, 21];
const DOUBLE_INLAYS = [12, 24];
const KEY_MOVES: Record<string, [number, number]> = {
  ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1],
};

const WIDTH = 560;
// On phones a selectable board is drawn at about actual size, so every cell is
// a comfortable touch target, and one of more than seven frets splits into
// frets 0–6 and 7–12.
const SPLIT_WIDTH = 360;
const SPLIT_AT = 6;
// A board to look at, narrower than this (phones, cards side by side), shows
// only the frets around its markers, with their numbers and at about actual
// size: a whole neck would draw its labels at 6 px. Markers further apart than
// SPAN frets take both halves.
const COMPACT_BELOW = 500;
const SPAN = 7;
const LEAST_FRETS = 5;
const LEAST_FRET_GAP = 38;
// More marks than this (a map of the neck) are counted for screen readers, not listed.
const MARKS_READ = 14;
const OPEN_W = 34;
const PAD_R = 12;
const PAD_T = 18;

const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));

/** The frets a compact board shows, first to last: one range around the marked ones, or two halves of the neck. */
export function compactRanges(marked: number[], frets: number): [number, number][] {
  if (frets <= SPAN) return [[0, frets]];
  if (!marked.length) return [[0, SPLIT_AT]];
  const lowest = Math.min(...marked);
  const highest = Math.max(...marked);
  if (highest - lowest > SPAN) return [[0, SPLIT_AT], [SPLIT_AT + 1, frets]];
  // Near the nut the board starts there, as chord diagrams do.
  if (lowest <= 2 && highest <= SPAN) return [[0, Math.max(highest, LEAST_FRETS)]];
  // One fret before the lowest mark, so shapes that start at the same fret line up side by side.
  const last = Math.min(frets, Math.max(highest, lowest + LEAST_FRETS - 2));
  return [[Math.min(lowest - 1, last - LEAST_FRETS + 1), last]];
}

export function Fretboard({
  positions = [],
  highlightFirst = true,
  markers = [],
  frets,
  whole = false,
  stringLabels = 'name',
  highlightStrings = [],
  showFretNumbers = false,
  zone,
  barres = [],
  onSelect,
  describeCell,
  disabled = false,
  label,
}: Props) {
  const { t } = useI18n();
  const { settings } = useSettings();
  const narrow = useMediaQuery('(max-width: 480px)');
  const [cursor, setCursor] = useState<FretPosition>({ string: 0, fret: 0 });
  const [focused, setFocused] = useState<string | null>(null);
  const cells = useRef(new Map<string, SVGRectElement>());

  const allMarkers: FretMarker[] = [
    ...positions.map((p, i): FretMarker => ({
      ...p, label: String(p.fret), tone: highlightFirst && i === 0 ? 'accent' : 'plain',
    })),
    ...markers,
  ];
  const numFrets = frets ?? Math.max(12, ...allMarkers.map(m => m.fret));
  const interactive = onSelect !== undefined;
  const touch = interactive && narrow;
  const split = touch && numFrets > SPLIT_AT + 1;
  const [drawing, setDrawing] = useState<Element | null>(null);
  const drawnWidth = useElementWidth(drawing, 0);
  const compact = !interactive && drawnWidth > 0 && drawnWidth < COMPACT_BELOW;
  const ranges: [number, number][] = whole && numFrets > SPLIT_AT + 1 ? [[0, SPLIT_AT], [SPLIT_AT + 1, numFrets]] : compactRanges([...allMarkers.map(m => m.fret), ...barres.map(b => b.fret), ...(zone ?? [])], numFrets);
  const numbered = showFretNumbers || compact;
  const marksId = useId();
  const labelW = stringLabels === 'none' ? 6 : stringLabels === 'both' ? 46 : 26;
  const stringGap = interactive ? (touch ? 38 : 34) : 24;
  const boardH = stringGap * (STRING_COUNT - 1);
  const active = { string: cursor.string, fret: Math.min(cursor.fret, numFrets) };

  const stringLabel = (string: number) => {
    const name = shortNoteLabel(OPEN_STRING_LETTERS[string], settings.notation, settings.language);
    if (stringLabels === 'number') return String(string + 1);
    if (stringLabels === 'both') return `${string + 1} ${name}`;
    return name;
  };

  const where = (p: FretPosition) => (p.fret === 0
    ? t('fretboard.openCell', { string: p.string + 1 })
    : t('fretboard.cell', { string: p.string + 1, fret: p.fret }));
  // What a marker shows; the pick of an answered round is drawn as a check or a cross.
  const shows = (m: FretMarker) => (m.label === '✓' || m.label === '✗' ? t('results.yourAnswer') : m.label);
  const cellLabel = (p: FretPosition) => {
    const marks = allMarkers.filter(m => m.string === p.string && m.fret === p.fret).map(shows).filter(Boolean).join(', ');
    const extra = describeCell?.(p) || marks;
    return extra ? `${where(p)}: ${extra}` : where(p);
  };
  // The marks in words, for screen readers: what the drawing shows, no more.
  const marks = [
    ...[...highlightStrings].sort().map(s => t('fretboard.lit', { n: s + 1 })),
    allMarkers.length > MARKS_READ ? t('fretboard.markedCount', { n: allMarkers.length })
      : allMarkers.length > 0 && t('fretboard.marked', {
        list: allMarkers.map(m => (shows(m) ? `${where(m)} (${shows(m)})` : where(m))).join('; '),
      }),
  ].filter(Boolean).join('. ');

  const select = (p: FretPosition) => {
    if (disabled || !onSelect) return;
    setCursor(p);
    onSelect(p);
  };

  const handleKey = (e: KeyboardEvent<SVGRectElement>, p: FretPosition) => {
    if (e.key === 'Enter' || e.key === ' ') {
      // An answered board leaves these keys to the quiz, where they continue.
      if (disabled) return;
      e.preventDefault();
      select(p);
      return;
    }
    const move = KEY_MOVES[e.key];
    let next: FretPosition | null = null;
    if (move) {
      next = { string: clamp(p.string + move[0], 0, STRING_COUNT - 1), fret: clamp(p.fret + move[1], 0, numFrets) };
    } else if (e.key === 'Home') {
      next = { ...p, fret: 0 };
    } else if (e.key === 'End') {
      next = { ...p, fret: numFrets };
    }
    if (!next) return;
    e.preventDefault();
    setCursor(next);
    cells.current.get(positionKey(next))?.focus();
  };

  // Draws frets first..last; a board starting at fret 0 has the open-string column and the nut.
  const board = (first: number, last: number, width: number, boardLabel: string, ref?: (el: Element | null) => void) => {
    const withOpen = first === 0;
    const startX = withOpen ? labelW + OPEN_W : labelW + 10;
    const offset = withOpen ? 0 : first - 1;
    const fretGap = (width - startX - PAD_R) / (last - offset);
    const height = PAD_T * 2 + boardH + (numbered ? 18 : 0);
    const y = (string: number) => PAD_T + string * stringGap;
    const x = (fret: number) => (fret === 0 ? labelW + OPEN_W / 2 : startX + (fret - offset - 0.5) * fretGap);
    const cellBox = (p: FretPosition) => ({
      x: p.fret === 0 ? labelW : startX + (p.fret - offset - 1) * fretGap,
      y: y(p.string) - stringGap / 2,
      width: p.fret === 0 ? OPEN_W : fretGap,
      height: stringGap,
    });
    const inRange = (fret: number) => fret >= first && fret <= last;
    const fretList = Array.from({ length: last - first + 1 }, (_, i) => first + i);
    const focusPosition = focused === null ? null : parsePositionKey(focused);
    const focusBox = focusPosition && inRange(focusPosition.fret) ? cellBox(focusPosition) : null;
    // The part of the zone on this board: from the first fret's cell to the last one's.
    // Its tint is ALPHA.zone, which the fret colour is derived and tested against.
    const zoneFrets = zone && [Math.max(zone[0], first), Math.min(zone[1], last)];
    const zoneBox = zoneFrets && zoneFrets[0] <= zoneFrets[1] && (() => {
      const from = cellBox({ string: 0, fret: zoneFrets[0] });
      const to = cellBox({ string: 0, fret: zoneFrets[1] });
      return { x: from.x, width: to.x + to.width - from.x };
    })();

    return (
      <svg
        ref={ref}
        viewBox={`0 0 ${width} ${height}`}
        className={interactive ? 'fretboard fretboard-interactive' : 'fretboard'}
        role={interactive ? 'group' : 'img'}
        aria-label={boardLabel}
        aria-describedby={marks ? marksId : undefined}
        aria-disabled={interactive ? disabled : undefined}
        // The geometry is drawn at 560 units; CSS sets how wide it may grow
        // (--neck-max), except on phones, where a board to tap stays at actual size.
        style={{ width: '100%', maxWidth: touch ? width : 'var(--neck-max)', height: 'auto' }}
      >
        {zoneBox && (
          // The tint is kept faint for the frets' contrast; the dashed accent edge, inset off
          // the fret wires, makes the zone plain (palette.ts tests the accent on the tint).
          <rect x={zoneBox.x + 4} y={PAD_T - stringGap / 2 + 2} width={zoneBox.width - 8} height={boardH + stringGap - 4}
            rx={6} fill="var(--accent)" fillOpacity={ALPHA.zone} pointerEvents="none"
            stroke="var(--accent)" strokeWidth={1.5} strokeDasharray="5 4" />
        )}
        {highlightStrings.map(s => (
          <rect key={'lane' + s} x={labelW} y={y(s) - stringGap * 0.42} width={width - PAD_R - labelW + 4}
            height={stringGap * 0.84} rx={stringGap / 4} fill="var(--accent)" fillOpacity={ALPHA.lane} />
        ))}
        {Array.from({ length: STRING_COUNT }, (_, s) => {
          const lit = highlightStrings.includes(s);
          return (
            <line key={'s' + s} x1={labelW + 4} x2={width - PAD_R} y1={y(s)} y2={y(s)}
              stroke={lit ? 'var(--accent)' : 'var(--muted)'} strokeWidth={lit ? 4 : 1 + s * 0.3} />
          );
        })}
        <line x1={startX} x2={startX} y1={PAD_T} y2={PAD_T + boardH}
          stroke={withOpen ? 'var(--fg)' : 'var(--fret)'} strokeWidth={withOpen ? 3 : 1} />
        {fretList.filter(f => f > 0).map(f => (
          <line key={'f' + f} x1={startX + (f - offset) * fretGap} x2={startX + (f - offset) * fretGap}
            y1={PAD_T} y2={PAD_T + boardH} stroke="var(--fret)" strokeWidth={1} />
        ))}
        {SINGLE_INLAYS.filter(inRange).map(f => (
          <circle key={'m' + f} cx={x(f)} cy={PAD_T + boardH / 2} r={5} fill="var(--line-strong)" />
        ))}
        {DOUBLE_INLAYS.filter(inRange).flatMap(f => [1.5, 3.5].map(row => (
          <circle key={`m${f}-${row}`} cx={x(f)} cy={PAD_T + stringGap * row} r={5} fill="var(--line-strong)" />
        )))}
        {stringLabels !== 'none' && Array.from({ length: STRING_COUNT }, (_, s) => (
          <text key={'l' + s} x={labelW - 4} y={y(s) + 4} fontSize={12} textAnchor="end"
            fill={highlightStrings.includes(s) ? 'var(--accent)' : 'var(--muted)'}>
            {stringLabel(s)}
          </text>
        ))}
        {numbered && fretList.map(f => (
          <text key={'n' + f} x={x(f)} y={height - 6} fontSize={11} fill="var(--muted)" textAnchor="middle">{f}</text>
        ))}
        {barres.filter(b => inRange(b.fret)).map(b => (
          <rect key={`b${b.fret}-${b.strings.join('-')}`} x={x(b.fret) - 5} y={y(b.strings[1])} width={10}
            height={y(b.strings[0]) - y(b.strings[1])} rx={5} fill="var(--fg-2)" pointerEvents="none" />
        ))}
        {allMarkers.filter(m => inRange(m.fret)).map((m, i) => {
          const tone = TONES[m.tone ?? 'plain'];
          const text = m.label ?? '';
          const wide = text.length > 2;
          return (
            <g key={'p' + i} pointerEvents="none">
              <circle cx={x(m.fret)} cy={y(m.string)} r={wide ? 14 : 11} fill={tone.fill} stroke={tone.stroke} strokeWidth={2} />
              {text && (
                <text x={x(m.fret)} y={y(m.string) + 4} fontSize={wide ? 10 : 11} textAnchor="middle" fill={tone.text}
                  fontWeight={m.tone === 'plain' || m.tone === 'quiet' || !m.tone ? 500 : 700}>
                  {text}
                </text>
              )}
            </g>
          );
        })}
        {interactive && Array.from({ length: STRING_COUNT }, (_, string) => fretList.map(fret => {
          const p = { string, fret };
          const key = positionKey(p);
          return (
            <rect
              key={'c' + key}
              ref={el => { if (el) cells.current.set(key, el); else cells.current.delete(key); }}
              className="fret-cell"
              {...cellBox(p)}
              role="button"
              aria-label={cellLabel(p)}
              aria-disabled={disabled}
              tabIndex={!disabled && string === active.string && fret === active.fret ? 0 : -1}
              onClick={() => select(p)}
              onKeyDown={e => handleKey(e, p)}
              onFocus={() => setFocused(key)}
              onBlur={() => setFocused(current => (current === key ? null : current))}
            />
          );
        }))}
        {focusBox && (
          <rect x={focusBox.x + 1} y={focusBox.y + 1} width={focusBox.width - 2} height={focusBox.height - 2}
            rx={6} fill="none" stroke="var(--focus)" strokeWidth={2} pointerEvents="none" />
        )}
      </svg>
    );
  };

  const boardLabel = label ?? t('fretboard.label');
  const words = marks && <span id={marksId} hidden>{marks}</span>;
  // A board to look at is measured, whichever way it is drawn.
  const ref = interactive ? undefined : setDrawing;
  if (compact && ranges.length === 1) {
    const [first, last] = ranges[0];
    const least = labelW + (first === 0 ? OPEN_W + last * LEAST_FRET_GAP : 10 + (last - first + 1) * LEAST_FRET_GAP) + PAD_R;
    return <>{board(first, last, Math.max(least, Math.min(SPLIT_WIDTH, drawnWidth)), boardLabel, ref)}{words}</>;
  }
  if (!split && !compact) return <>{board(0, numFrets, touch ? SPLIT_WIDTH : WIDTH, boardLabel, ref)}{words}</>;
  const range = (from: number, to: number) => t('fretboard.range', { from, to });
  return (
    <div className="fretboard-split" ref={ref}>
      <span className="fretboard-range" aria-hidden="true">{range(0, SPLIT_AT)}</span>
      {board(0, SPLIT_AT, SPLIT_WIDTH, `${boardLabel} · ${range(0, SPLIT_AT)}`)}
      <span className="fretboard-range" aria-hidden="true">{range(SPLIT_AT + 1, numFrets)}</span>
      {board(SPLIT_AT + 1, numFrets, SPLIT_WIDTH, `${boardLabel} · ${range(SPLIT_AT + 1, numFrets)}`)}
      {words}
    </div>
  );
}
