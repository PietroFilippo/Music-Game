import { lazy, memo, Suspense, useCallback, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState, type ReactNode, type Ref } from 'react';
import { useStringNames } from '../components/useStringNames';
import { useI18n } from '../hooks/useI18n';
import { KEY_SIGNATURES } from '../music/keys';
import { countSyllable, TICKS_PER_QUARTER } from '../music/timing';
import { describeBars, describeStaff } from './describe';
import { fitScale, GAP, keyRoom, layoutPattern, middleOf, NAMES_ROOM, placeOf, SECOND_SIGN, staffBeat, STEM, STRINGS, tabRows, type Chunk } from './layout';
import {
  BAR_TICKS, BEATS, beamed, beatOf, covered, degreeOf, isPlayed, noteBefore, placeBars, slurred, triplets, type Bar, type PatternEvent, type PatternNote,
} from './pattern';
import { neededSigns, staffHeight } from './staff-room';
import { chordText } from './text';

// The staff is drawn with VexFlow, which is large: it loads only when it is shown.
const PatternStaff = lazy(() => import('./PatternStaff').then(m => ({ default: m.PatternStaff })));

export interface PatternCursor {
  /** Moves the play-along's line to a tick of the pattern, or hides it. */
  move: (tick: number | null) => void;
  /** Brings the line that holds a tick into view, before the play-along gets there. */
  show: (tick: number) => void;
}

/** How a chart writes a bend of two frets: tabs differ. */
export type WholeBend = 'full' | '1';

/** What a drawing in the way of printed charts may show or leave out. */
export interface ChartOptions {
  /** The letters h and p over a slur: many tabs print the slur alone, and a question may ask to tell them apart. */
  letters?: boolean;
  whole?: WholeBend;
  /** Events to ring in the accent, by their place in the pattern, rests included. */
  highlight?: readonly number[];
}

interface Props extends ChartOptions {
  bars: readonly Bar[];
  /** What it is, for screen readers. */
  label: string;
  /** The written notes above the tab. */
  staff?: boolean;
  /** The tab, and with it the count: left out of a line to read from the staff. */
  tab?: boolean;
  /** A line to read: played once, not around and around, and with its notes closer together. */
  once?: boolean;
  /** Marks how many notes each click holds. */
  groups?: boolean;
  /** The notes go on sounding over each other, marked "let ring". */
  ring?: boolean;
  /** The one measure being repeated, from 0. */
  only?: number | null;
  /**
   * Written as printed charts do, instead of in the short form of the exercises: a bend as an arrow with "½" or
   * "full", one slur over all that one stroke sounds (a slide without one is picked again), a slide's line on the
   * staff too, and a final bar line. Screen readers hear how the signs look, not what they are called.
   */
  chart?: boolean;
  cursor?: Ref<PatternCursor>;
}

const BEAM = 4.5;

const fretText = (event: PatternEvent, note: PatternNote, chart: boolean) => {
  if (note.dead) return 'x';
  if (event.reach === '=' || (chart && event.reach === 'r')) return `(${note.fret})`;
  if (chart) return String(note.fret);
  if (event.reach === 'v') return '~';
  if (event.reach === 'r') return `r${note.fret}`;
  return note.bend === undefined ? String(note.fret) : `${note.fret}b${note.bend}`;
};

/** Rests drawn like the printed ones, around their middle. */
const RESTS: Partial<Record<PatternEvent['duration'], ReactNode>> = {
  w: <rect x={-7} y={0} width={14} height={6} />,
  h: <rect x={-7} y={-6} width={14} height={6} />,
  q: <path d="M-4,-13 L4,-4 C0,0 0,3 5,9 C-1,6 -4,9 1,15 C-8,9 -6,3 0,5 L-5,-2 C-1,-6 -1,-9 -4,-13 Z" />,
  '8': <><circle cx={-3} cy={-6} r={2.6} /><path d="M-4,-5 C-1,-2 3,-3 5,-8 L0,10" fill="none" stroke="currentColor" strokeWidth={1.6} /></>,
  '16': (
    <>
      <circle cx={-3} cy={-6} r={2.6} /><circle cx={-5} cy={2} r={2.6} />
      <path d="M-4,-5 C-1,-2 3,-3 5,-8 L-1,14 M-6,3 C-3,6 1,5 2,1" fill="none" stroke="currentColor" strokeWidth={1.6} />
    </>
  ),
};

/** A downstroke's bracket or an upstroke's V, as printed music writes them. */
export function StrokeMark({ x, y, up }: { x: number; y: number; up: boolean }) {
  return up
    ? <path d={`M${x - 4},${y - 5} L${x},${y + 5} L${x + 4},${y - 5}`} fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinejoin="round" />
    : <path d={`M${x - 5},${y + 5} V${y - 5} H${x + 5} V${y + 5}`} fill="none" stroke="currentColor" strokeWidth={1.4} />;
}

/** A container's width and the sizes its stylesheet allows the drawing; undefined until measured, and in tests. */
function useRoom(box: React.RefObject<HTMLElement | null>): { pixels: number; least: number; most: number } | undefined {
  const [room, setRoom] = useState<{ pixels: number; least: number; most: number }>();
  // Before the first paint, so the pattern is not drawn at one size and then at another.
  useLayoutEffect(() => {
    const el = box.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const measure = () => {
      const style = getComputedStyle(el);
      const least = parseFloat(style.getPropertyValue('--pattern-scale')) || 1;
      const most = parseFloat(style.getPropertyValue('--pattern-scale-max')) || least;
      // Rounded, so dragging a window's edge does not lay the pattern out again at every step.
      const pixels = Math.floor(el.clientWidth / 10) * 10;
      if (pixels > 0) setRoom(was => (was?.pixels === pixels && was.least === least && was.most === most ? was : { pixels, least, most }));
    };
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    measure();
    return () => observer.disconnect();
  }, [box]);
  return room;
}

/**
 * A pattern to practice: tab with its rhythm, the counts, and the fingers and
 * strokes to use, with the staff above it. It wraps by bars, or by beats on a
 * phone. A play-along moves a line over it through `cursor`, without rendering:
 * the page around it renders at every beat, the pattern does not.
 */
export const PatternView = memo(function PatternView({ bars, label, staff = false, tab = true, once = false, groups = false, ring = false, only = null, cursor, chart = false, letters = true, whole = 'full', highlight }: Props) {
  const { t, lang } = useI18n();
  const box = useRef<HTMLDivElement>(null);
  const space = useRoom(box);
  const events = useMemo(() => placeBars(bars), [bars]);
  const keySigns = staff ? KEY_SIGNATURES[bars[0].key ?? 'C'].letters.length : 0;
  const { scale, width, beatWidth, lines } = useMemo(() => {
    const written = staff ? neededSigns(events, bars) : [];
    const signs = written.some((needed, i) => events[i].onset === 0 && needed.some(Boolean));
    const options = { signs, keySigns, reads: once, chart, ...(staff && { beat: staffBeat(events, written) }) };
    const scale = space ? fitScale(events, bars.length, { ...space, ...options }) : 1;
    return { scale, ...layoutPattern(events, bars.length, { ...options, available: space && space.pixels / scale }) };
  }, [events, bars, space, staff, keySigns, once, chart]);
  const room = useMemo(() => (staff ? staffHeight(events, bars, chart) : null), [staff, events, bars, chart]);

  const lineRefs = useRef<(HTMLDivElement | null)[]>([]);
  const cursorRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const shownLine = useRef(-1);
  // Clear of the top bar and the controls: the line's scroll margins.
  const reveal = useCallback((i: number) => {
    const el = lineRefs.current[i];
    if (!el) return;
    const { top, bottom } = el.getBoundingClientRect();
    const margin = getComputedStyle(el);
    if (top >= (parseFloat(margin.scrollMarginTop) || 0) && bottom <= window.innerHeight - (parseFloat(margin.scrollMarginBottom) || 0)) return;
    const still = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    el.scrollIntoView?.({ block: 'center', behavior: still ? 'auto' : 'smooth' });
  }, []);
  const show = useCallback((tick: number) => reveal(lines.findIndex(line => placeOf(line, tick, beatWidth) !== null)), [lines, beatWidth]);
  const move = useCallback((tick: number | null) => {
    let on = -1;
    lines.forEach((line, i) => {
      const x = tick === null ? null : placeOf(line, tick, beatWidth);
      if (x !== null) on = i;
      const mark = cursorRefs.current[i];
      if (!mark) return;
      mark.style.opacity = x === null ? '0' : '1';
      if (x !== null) mark.style.transform = `translateX(${(x / width) * 100}%)`;
    });
    // The page follows the line being played.
    if (on !== shownLine.current && on >= 0) reveal(on);
    shownLine.current = on;
  }, [lines, beatWidth, width]);
  useImperativeHandle(cursor, () => ({ move, show }), [move, show]);

  return (
    <>
      <div className="pattern" ref={box} role="img" aria-label={label}>
        {lines.map((line, i) => (
          <div key={line[0].from} className="pattern-line" ref={el => { lineRefs.current[i] = el; }}
            style={{ width: width * scale }}>
            {room && (
              <div className="pattern-staff" style={{ aspectRatio: `${width} / ${room.height}` }}>
                <Suspense fallback={null}>
                  <PatternStaff events={events} bars={bars} line={line} width={width} beatWidth={beatWidth} room={room} first={i === 0} once={once || chart} chart={chart} highlight={highlight} />
                </Suspense>
              </div>
            )}
            {tab && (
              <TabLine events={events} bars={bars} line={line} width={width} beatWidth={beatWidth} first={i === 0} once={once || chart} keySigns={keySigns}
                groups={groups} ring={ring} only={only} chart={chart} letters={letters} whole={whole} highlight={highlight} />
            )}
            <span className="pattern-cursor" aria-hidden="true" ref={el => { cursorRefs.current[i] = el; }} />
          </div>
        ))}
      </div>
      <div className="visually-hidden">{(tab ? describeBars(bars, t, lang, chart ? { letters, whole, highlight, ring } : undefined) : describeStaff(bars, t, lang)).map((text, i) => <p key={i}>{text}</p>)}</div>
    </>
  );
});

interface TabLineProps extends ChartOptions {
  events: readonly PatternEvent[];
  bars: readonly Bar[];
  line: Chunk[];
  width: number;
  beatWidth: number;
  first: boolean;
  once: boolean;
  /** Sharps or flats of the key signature on the staff above. */
  keySigns: number;
  groups: boolean;
  ring: boolean;
  only: number | null;
  chart: boolean;
}

/** The end of an arrow, pointing up or down. */
const Tip = ({ x, y, up }: { x: number; y: number; up: boolean }) => (
  <path d={`M${x - 3.4},${y + (up ? 7 : -7)} L${x},${y} L${x + 3.4},${y + (up ? 7 : -7)} Z`} className="pattern-tip" />
);

/** What a chart writes over a bend's arrow: how far the pitch goes up. */
export const bendLabel = (note: PatternNote, whole: WholeBend = 'full') => (note.bend! - note.fret === 1 ? '½' : whole);

/** One line of tab, with everything written around it. */
function TabLine({ events, bars, line, width, beatWidth, first, once, keySigns, groups, ring, only, chart, letters, whole, highlight }: TabLineProps) {
  const { lang } = useI18n();
  const names = useStringNames();
  const {
    chords: chordsY, groups: groupsY, counts: countsY, triplets: tripletsY, stems: stemTop, strings: top,
    strokes: strokesY, fingers: fingersY, degrees: degreesY, marks: marksY, height,
  } = tabRows(events, bars, { groups, ring });
  const stringY = (s: number) => top + s * GAP;
  const stemBase = stemTop + STEM;

  const at = (tick: number) => placeOf(line, tick, beatWidth)!;
  const inLine = events.filter(e => placeOf(line, e.start, beatWidth) !== null);
  const played = inLine.filter(isPlayed);
  const attacks = played.filter(e => e.reach !== '=');
  const beats = line.flatMap(c => Array.from({ length: (c.to - c.from) / TICKS_PER_QUARTER }, (_, i) => c.from + i * TICKS_PER_QUARTER));
  const beams = beamed(inLine);
  const syllableAt = (tick: number) => {
    const syllable = countSyllable(tick % BAR_TICKS, '4/4', lang);
    const halfway = tick % TICKS_PER_QUARTER === TICKS_PER_QUARTER / 2;
    // "trip" and "let" need more room than the "e" and "a" of sixteenths.
    return syllable && (halfway || (chart && (syllable.length === 1 || beatWidth >= 72))) ? syllable : '·';
  };
  // What is written under a stretch of notes, with a dashed line to its end.
  const end = line[line.length - 1].end;
  const marks: { text: string; from: number; to: number; several: boolean }[] = ring ? [{ text: 'let ring', from: line[0].start, to: end - 12, several: true }] : [];
  for (const [mark, text] of [['palm', 'P.M.'], ['rings', 'let ring']] as const) {
    for (const group of covered(inLine, mark)) marks.push({ text, from: at(group[0].start), to: at(group[group.length - 1].start) + 6, several: group.length > 1 });
  }
  const lit = new Set(highlight?.map(i => events[i]));
  /** Where a slur, a slide or a release comes from; from the line before, it starts at the edge. */
  const cameFrom = (e: PatternEvent) => {
    const from = noteBefore(events, e);
    return { from, x: from && inLine.includes(from) ? at(from.start) : at(e.start) - 28 };
  };

  return (
    <svg className="pattern-tab" viewBox={`0 0 ${width} ${height}`} aria-hidden="true" focusable="false">
      {line.filter(c => c.bar === only).map(c => (
        <rect key={c.from} x={c.x} y={stringY(0) - 8} width={c.end - c.x} height={STRINGS + 16} rx={6} className="pattern-only" />
      ))}
      {names.map((name, s) => (
        <g key={s}>
          <line x1={NAMES_ROOM} x2={end} y1={stringY(s)} y2={stringY(s)} className="pattern-string" strokeWidth={0.8 + s * 0.22} />
          <text x={NAMES_ROOM - 7} y={stringY(s) + 4} textAnchor="end" className="pattern-name">{name}</text>
        </g>
      ))}
      <line x1={NAMES_ROOM} x2={NAMES_ROOM} y1={stringY(0)} y2={stringY(5)} className="pattern-barline" />
      {[...'TAB'].map((letter, i) => (
        <text key={letter} x={NAMES_ROOM + 13} y={stringY(1) + 6 + i * 16} textAnchor="middle" className="pattern-clef">{letter}</text>
      ))}
      {first && [0, 1].map(i => (
        <text key={i} x={NAMES_ROOM + 42 + keyRoom(keySigns)} y={stringY(1) + 12 + i * 23} textAnchor="middle" className="pattern-meter">{BEATS}</text>
      ))}
      {line.filter(c => c.closes).map(c => (c.to === bars.length * BAR_TICKS ? (
        // A repeat sign: the pattern goes round. Without its dots, the end of a line played once.
        <g key={c.to} className="pattern-repeat">
          <rect x={c.end - 3} y={stringY(0)} width={3} height={STRINGS} />
          <rect x={c.end - 6.5} y={stringY(0)} width={1} height={STRINGS} />
          {!once && <><circle cx={c.end - 11} cy={stringY(2)} r={2} /><circle cx={c.end - 11} cy={stringY(3)} r={2} /></>}
        </g>
      ) : <line key={c.to} x1={c.end} x2={c.end} y1={stringY(0)} y2={stringY(5)} className="pattern-barline" />))}

      {inLine.filter(e => e.chord).map(e => <text key={e.start} x={at(e.start) - 5} y={chordsY} className="pattern-chord">{chordText(e.chord!, lang)}</text>)}

      {/* How many notes each click holds. */}
      {groups && beats.map(tick => {
        const inside = attacks.filter(e => beatOf(e) === tick / TICKS_PER_QUARTER);
        if (!inside.length) return null;
        const [x1, x2] = [at(tick) - 6, at(tick) + beatWidth - 14];
        const middle = (x1 + x2) / 2;
        return (
          <g key={tick} className="pattern-group">
            <path d={`M${x1},${groupsY + 3} V${groupsY - 5} H${middle - 9} M${middle + 9},${groupsY - 5} H${x2} V${groupsY + 3}`} />
            <text x={middle} y={groupsY} textAnchor="middle">{inside.length}</text>
          </g>
        );
      })}

      {/* The count: each beat's number, "e" or "&" halfway, and between them a dot, or in a chart the syllable the lessons count. */}
      {beats.map(tick => {
        const beat = (tick / TICKS_PER_QUARTER) % BEATS + 1;
        const here = events.find(e => e.start <= tick && tick < e.start + e.length);
        const rest = !!here && !isPlayed(here);
        const attack = here?.start === tick && !rest && here.reach !== '=';
        return (
          <text key={tick} x={at(tick)} y={countsY} textAnchor="middle" className={`pattern-count${attack ? ' on' : ''}`}>
            {rest ? `(${beat})` : beat}
          </text>
        );
      })}
      {attacks.filter(e => e.start % TICKS_PER_QUARTER !== 0).map(e => (
        <text key={e.start} x={at(e.start)} y={countsY} textAnchor="middle" className="pattern-count">
          {syllableAt(e.start)}
        </text>
      ))}

      {/* The rhythm: stems, flags and beams over the strings. */}
      <g className="pattern-rhythm">
        {played.filter(e => e.duration !== 'w').map(e => {
          const x = at(e.start);
          const alone = beams.some(group => group.length === 1 && group[0] === e);
          return (
            <g key={e.start}>
              {/* A half note's stem is half as long, since a tab has no hollow heads. */}
              <line x1={x} x2={x} y1={stemBase} y2={e.duration === 'h' ? stemTop + STEM / 2 : stemTop} strokeWidth={1.3} />
              {e.dot && <circle cx={x + 5} cy={stemBase - 4} r={1.8} className="solid" />}
              {alone && Array.from({ length: e.duration === '16' ? 2 : 1 }, (_, i) => (
                <path key={i} d={`M${x},${stemTop + i * 8} c1,6 9,8 6,17`} fill="none" strokeWidth={1.8} />
              ))}
            </g>
          );
        })}
        {beams.filter(group => group.length > 1).map(group => {
          const x1 = at(group[0].start) - 0.6;
          const x2 = at(group[group.length - 1].start) + 0.6;
          // The second beam joins sixteenths next to each other; one alone gets a stub towards its neighbor.
          const second = group.flatMap((e, i): [number, number][] => {
            if (e.duration !== '16') return [];
            const x = at(e.start);
            if (group[i + 1]?.duration === '16') return [[x - 0.6, at(group[i + 1].start) + 0.6]];
            if (group[i - 1]?.duration === '16') return [];
            return [i > 0 ? [x - 9, x + 0.6] : [x - 0.6, x + 9]];
          });
          return (
            <g key={group[0].start} className="solid">
              <rect x={x1} y={stemTop} width={x2 - x1} height={BEAM} />
              {second.map(([a, b]) => <rect key={a} x={a} y={stemTop + 7.5} width={b - a} height={BEAM} />)}
            </g>
          );
        })}
        {triplets(inLine).map(({ events: group, count, joined }) => {
          const x1 = at(beatOf(group[0]) * TICKS_PER_QUARTER);
          const x2 = x1 + (beatWidth * (count - 1)) / count;
          const middle = (x1 + x2) / 2;
          return (
            <g key={group[0].start}>
              {!joined && <path d={`M${x1},${tripletsY + 1} v-5 H${middle - 7} M${middle + 7},${tripletsY - 4} H${x2} v5`} fill="none" strokeWidth={1} />}
              <text x={middle} y={tripletsY} textAnchor="middle" className="pattern-triplet">{count}</text>
            </g>
          );
        })}
      </g>

      {/* A slur for a hammer-on or pull-off, a slanted line for a slide. */}
      {played.filter(e => e.reach === 'h' || e.reach === 'p' || e.reach === 's' || e.reach === 'S').map(e => {
        const [note] = e.notes;
        const x2 = at(e.start);
        const { from: origin, x: x1 } = cameFrom(e);
        const from = origin?.notes.find(n => n.string === note.string)?.fret ?? 0;
        const sy = stringY(note.string);
        if (e.reach === 's' || e.reach === 'S') {
          const slant = from < note.fret ? 4 : -4;
          return <line key={e.start} x1={x1 + 9} x2={x2 - 9} y1={sy + slant} y2={sy - slant} className="pattern-slur" strokeWidth={1.6} />;
        }
        return chart ? null : (
          <g key={e.start}>
            <path d={`M${x1 + 3},${sy - 6} Q${(x1 + x2) / 2},${sy - 13} ${x2 - 3},${sy - 6}`} className="pattern-slur" strokeWidth={1.3} />
            <text x={(x1 + x2) / 2} y={sy - 11} textAnchor="middle" className="pattern-reach">{e.reach}</text>
          </g>
        );
      })}

      {/* In a chart, one slur over everything a stroke of the pick sounds. */}
      {chart && slurred(events, ['h', 'p', 's']).map(group => {
        const inside = group.slice(1).filter(e => inLine.includes(e));
        if (!inside.length) return null;
        const x1 = cameFrom(inside[0]).x + 3;
        const x2 = at(inside[inside.length - 1].start) - 3;
        const y = stringY(group[0].notes[0].string) - 6;
        const rise = 7 + Math.min(9, Math.max(0, x2 - x1 - 40) / 9);
        // Each letter sits on the curve, between its two notes.
        const onCurve = (x: number) => { const part = (x - x1) / (x2 - x1); return y - 2 * part * (1 - part) * rise; };
        return (
          <g key={group[0].start}>
            <path d={`M${x1},${y} Q${(x1 + x2) / 2},${y - rise} ${x2},${y}`} className="pattern-slur" strokeWidth={1.3} />
            {letters && inside.filter(e => e.reach !== 's').map(e => {
              const middle = (cameFrom(e).x + at(e.start)) / 2;
              return <text key={e.start} x={middle} y={onCurve(middle) - 1.5} textAnchor="middle" className="pattern-reach">{e.reach}</text>;
            })}
          </g>
        );
      })}
      {/* A chart's bend: an arrow up from the number to how far it goes, and one down to where it is let go. */}
      {chart && inLine.flatMap(e => e.notes.filter(n => n.bend !== undefined).map(note => {
        // Clear of a number with two digits.
        const x = at(e.start) + (note.fret > 9 ? 18 : 15);
        // The arrow goes over the strings; from the 1st string it needs more of the stems' room to be one.
        const y = stringY(0) - (note.string === 0 ? 17 : 7);
        const sy = stringY(note.string);
        const back = inLine.find(r => r.reach === 'r' && noteBefore(events, r) === e);
        const x2 = back && at(back.start);
        return (
          <g key={`${e.start}/${note.string}`} className="pattern-bend">
            <path d={`M${x - 7},${sy - 1} Q${x},${sy - 2} ${x},${sy - 10} V${y + 5}`} className="pattern-slur" strokeWidth={1.4} />
            <Tip x={x} y={y - 1} up />
            <text x={x} y={y - 5} textAnchor="middle">{bendLabel(note, whole)}</text>
            {x2 !== undefined && (
              <>
                <path d={`M${x + 5},${y + 3} H${x2 - 8} Q${x2},${y + 3} ${x2},${y + 11} V${sy - 15}`} className="pattern-slur" strokeWidth={1.4} />
                <Tip x={x2} y={sy - 9} up={false} />
              </>
            )}
          </g>
        );
      }))}

      {inLine.filter(e => lit.has(e)).flatMap(e => e.notes.map(note => (
        <circle key={`${e.start}/${note.string}`} cx={at(e.start)} cy={stringY(note.string)} r={11} className="pattern-ring" />
      )))}
      {inLine.map(e => {
        const x = at(e.start);
        if (!isPlayed(e)) {
          const restY = e.duration === 'w' ? stringY(1) : e.duration === 'h' ? stringY(3) : stringY(2) + GAP / 2;
          return <g key={e.start} className="pattern-rest" transform={`translate(${middleOf(line, e, beatWidth)} ${restY})`}>{RESTS[e.duration]}</g>;
        }
        const mark = lit.has(e) ? ' lit' : '';
        return (
          <g key={e.start}>
            {e.notes.map(note => (
              <text key={note.string} x={x} y={stringY(note.string) + 5} textAnchor="middle"
                className={`pattern-fret${e.reach === '=' || e.reach === 'v' || note.dead || (chart && e.reach === 'r') ? ' quiet' : ''}${mark}`}>
                {fretText(e, note, chart)}
              </text>
            ))}
            {e.vibrato && <path d={`M${x + 9},${stringY(e.notes[0].string)} q2,-5 4,0 t4,0 t4,0 t4,0`} className="pattern-slur" strokeWidth={1.5} />}
            {/* A staccato dot, or the dash of a tenuto; under it, or in its place, an accent. */}
            {e.short && <circle cx={x} cy={stringY(5) + 9} r={1.8} className={`pattern-dot${mark}`} />}
            {e.tenuto && <rect x={x - 4.5} y={stringY(5) + 8} width={9} height={2} className={`pattern-dot${mark}`} />}
            {e.accent && (
              <path transform={`translate(${x} ${stringY(5) + 10 + (e.short || e.tenuto ? SECOND_SIGN : 0)})`} d="M-5,-3.4 L5,0 L-5,3.4" className={`pattern-slur${mark}`} strokeWidth={1.6} />
            )}
          </g>
        );
      })}

      {inLine.filter(e => e.stroke).map(e => (e.stroke === 'D' || e.stroke === 'U' ? (
        <g key={e.start} className="pattern-stroke"><StrokeMark x={at(e.start)} y={strokesY} up={e.stroke === 'U'} /></g>
      ) : (
        <text key={e.start} x={at(e.start)} y={strokesY + 5} textAnchor="middle" className="pattern-stroke-letter">{e.stroke}</text>
      )))}
      {inLine.filter(e => e.finger).map(e => (
        <text key={e.start} x={at(e.start)} y={fingersY} textAnchor="middle" className="pattern-finger">{e.finger}</text>
      ))}
      {/* What each note is in its chord. */}
      {attacks.map(e => {
        const { root } = bars[e.bar];
        if (!root || e.notes.length > 1 || e.notes[0].dead) return null;
        const degree = degreeOf(e.notes[0], root);
        return (
          <text key={e.start} x={at(e.start)} y={degreesY} textAnchor="middle" className={`pattern-degree${degree === '1' ? ' root' : ''}`}>{degree}</text>
        );
      })}
      {marks.map(({ text, from, to, several }) => (chart ? (
        // Where the line ends is what a chart's reader goes by: over two close notes it is short, but there.
        <g key={from} className="pattern-mark">
          <text x={from - 6} y={marksY}>{text}</text>
          {several && <path d={`M${from + text.length * 5},${marksY - 4} H${Math.max(to, from + text.length * 5 + 6)}`} strokeDasharray="4 3" />}
          {several && <path d={`M${Math.max(to, from + text.length * 5 + 6)},${marksY - 8} v8`} />}
        </g>
      ) : (
        <g key={from} className="pattern-mark">
          <text x={from - 6} y={marksY}>{text}</text>
          {to - from > text.length * 6 + 10 && <path d={`M${from + text.length * 6},${marksY - 4} H${to} v4`} strokeDasharray="4 4" />}
        </g>
      )))}
    </svg>
  );
}
