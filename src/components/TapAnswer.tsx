import { useEffect, useMemo, useRef, useState } from 'react';
import { startLoop, type LoopEnd, type LoopHandle, type LoopPlan } from '../audio/loop';
import { useI18n } from '../hooks/useI18n';
import { usePageHidden } from '../hooks/usePageHidden';
import { attackTicks, judgeTaps, tapPlan, tapScore, tickSeconds, type TapResult } from '../music/tapping';
import { METERS, type RhythmLine } from '../music/timing';
import { keyIsTaken, ownsKey } from './AnswerBank';
import { Icon } from './Icon';

interface Props {
  line: RhythmLine;
  /** In the meter's beats a minute. */
  tempo: number;
  /** The rhythm it is easily taken for: a try that taps that one is told so. */
  rival?: { line: RhythmLine; say: string };
  /** The round is over: the pad keeps showing how the last try went. */
  disabled: boolean;
  /** Something covers the quiz: a try being played stops, and does not count. */
  paused: boolean;
  /** Holds the round's timer from the first try that counts to the end of the round, and while any other is played. */
  onHold: (held: boolean) => void;
  /** The end of a good try, or of the last one: its score (see tapScore) and whether it was right. */
  onAnswer: (score: string, ok: boolean) => void;
}

/** Tries a round gives: one good one is enough. */
export const TAP_TRIES = 2;
/** Taps before this many seconds ahead of the first note belong to the count-in. */
const EARLY = 0.16;
/** A finger still tapping when a try ends must not press Continue: keys and clicks are ignored for this long, in milliseconds. */
const SETTLE = 700;

type Clock = Pick<LoopHandle, 'stop' | 'position'>;

/** The clock of a try where there is no sound: the lights show the beats. */
function quietClock(plan: LoopPlan, tempo: number, onEnd: (end: Pick<LoopEnd, 'finished'>) => void): Clock {
  const rate = 60 / (tempo * plan.beat);
  const start = performance.now() + 100;
  const tick = () => (performance.now() - start) / 1000 / rate - plan.countIn.length;
  let ended = false;
  const end = (finished: boolean) => {
    if (ended) return;
    ended = true;
    window.clearTimeout(timer);
    onEnd({ finished });
  };
  const timer = window.setTimeout(() => end(true), (plan.countIn.length + plan.length) * rate * 1000 + 100);
  return { stop: () => end(false), position: () => (ended || tick() >= plan.length ? null : { tick: tick(), lap: 0 }) };
}

/**
 * Answers a rhythm by tapping it: a measure of clicks, then a tap where each
 * note starts, on the pad or with the space bar. After a try it shows where
 * the taps fell. Two tries; a try without a tap, or cut short, is not one.
 */
export function TapAnswer({ line, tempo, rival, disabled, paused, onHold, onAnswer }: Props) {
  const { t } = useI18n();
  const hidden = usePageHidden();
  const plan = useMemo(() => tapPlan(line), [line]);
  const notes = useMemo(() => attackTicks(line), [line]);
  const seconds = tickSeconds(line, tempo);
  const { count, measure } = METERS[line.meter];

  const [beat, setBeat] = useState<{ counting: boolean; at: number } | null>(null);
  const [tries, setTries] = useState(0);
  const [result, setResult] = useState<TapResult | null>(null);
  const [mistaken, setMistaken] = useState(false);
  const [silent, setSilent] = useState(false);
  const [hits, setHits] = useState(0);
  const clock = useRef<Clock | null>(null);
  const taps = useRef<number[]>([]);
  const endedAt = useRef(-Infinity);
  const latest = useRef({ onHold, onAnswer, tries, disabled });
  latest.current = { onHold, onAnswer, tries, disabled };
  const running = beat !== null;

  const finish = ({ finished }: Pick<LoopEnd, 'finished'>) => {
    clock.current = null;
    setBeat(null);
    const counts = finished && taps.current.length > 0;
    // Once a try has counted, the time was used to read: the next one is not a race.
    if (!counts && !latest.current.tries) latest.current.onHold(false);
    if (!finished || latest.current.disabled) return;
    endedAt.current = performance.now();
    setSilent(!counts);
    if (!counts) return;
    const wanted = notes.map(tick => tick * seconds);
    const others = rival && attackTicks(rival.line).map(tick => tick * seconds);
    const judged = judgeTaps(wanted, taps.current, others);
    setResult(judged);
    setMistaken(!judged.ok && !!others && judgeTaps(others, taps.current, wanted).ok);
    const played = latest.current.tries + 1;
    setTries(played);
    if (judged.ok || played >= TAP_TRIES) latest.current.onAnswer(tapScore(judged), judged.ok);
  };

  const settling = () => performance.now() - endedAt.current < SETTLE;
  const start = () => {
    if (clock.current || disabled || paused || settling()) return;
    taps.current = [];
    setSilent(false);
    setResult(null);
    setMistaken(false);
    onHold(true);
    clock.current = startLoop(plan, { tempo, laps: 1, notes: false, onEnd: finish }) ?? quietClock(plan, tempo, finish);
    setBeat({ counting: true, at: 0 });
  };
  const tap = (at: number) => {
    const position = clock.current?.position();
    if (!position) return;
    // The event may have waited for the page to be free: it counts from when the finger came down.
    const waited = performance.now() - at;
    const time = position.tick * seconds - (waited > 0 && waited < 300 ? waited / 1000 : 0);
    if (time >= -EARLY) taps.current.push(time);
    setHits(n => n + 1);
  };

  // The lights follow the clock that is heard.
  useEffect(() => {
    if (!running) return;
    const read = window.setInterval(() => {
      const position = clock.current?.position();
      if (!position) return;
      const at = Math.floor((((position.tick % measure) + measure) % measure) / count);
      const counting = position.tick < 0;
      setBeat(was => (was && (was.at !== at || was.counting !== counting) ? { counting, at } : was));
    }, 25);
    return () => window.clearInterval(read);
  }, [running, measure, count]);

  // A try that cannot be seen, or that the round's end overtakes, stops.
  useEffect(() => { if (paused || hidden || disabled) clock.current?.stop(); }, [paused, hidden, disabled]);
  useEffect(() => () => clock.current?.stop(), []);

  const acts = useRef({ start, tap });
  acts.current = { start, tap };
  useEffect(() => {
    const isKey = (event: KeyboardEvent) => event.key === ' ' || event.key === 'Enter';
    const take = (event: Event) => { event.preventDefault(); event.stopImmediatePropagation(); };
    const onDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && clock.current) { take(event); clock.current.stop(); return; }
      if (!isKey(event)) return;
      if (settling()) { take(event); return; }
      if (clock.current) {
        // Another control that has the focus, such as Back, keeps its keys.
        const elsewhere = ownsKey(event.target) && !(event.target as HTMLElement).closest('.tap-pad');
        if (event.ctrlKey || event.metaKey || event.altKey || elsewhere) return;
        take(event);
        if (!event.repeat) acts.current.tap(event.timeStamp);
      } else if (!latest.current.disabled && event.key === ' ' && !keyIsTaken(event) && !ownsKey(event.target)) {
        take(event);
        acts.current.start();
      }
    };
    // A button is pressed by the space bar's way up.
    const onUp = (event: KeyboardEvent) => {
      const elsewhere = ownsKey(event.target) && !(event.target as HTMLElement).closest('.tap-pad');
      if (isKey(event) && ((clock.current && !elsewhere) || settling())) take(event);
    };
    const onClick = (event: MouseEvent) => { if (settling()) take(event); };
    window.addEventListener('keydown', onDown, true);
    window.addEventListener('keyup', onUp, true);
    window.addEventListener('click', onClick, true);
    return () => {
      window.removeEventListener('keydown', onDown, true);
      window.removeEventListener('keyup', onUp, true);
      window.removeEventListener('click', onClick, true);
    };
  }, []);

  const counts = Array.from({ length: measure / count }, (_, i) => i);
  const pad = running ? (beat.counting ? 'tap.ready' : 'tap.now') : result && !disabled ? 'tap.again' : 'tap.start';
  return (
    <div className="tap-answer">
      {!disabled && (
        <div className="tap-beats readout" aria-hidden="true">
          {counts.map(i => <span key={i} className={beat?.at === i ? (beat.counting ? 'on counting' : 'on') : ''}>{i + 1}</span>)}
        </div>
      )}
      {!disabled && (
        <button type="button" className={`tap-pad${running ? ' running' : ''}${beat?.counting ? ' counting' : ''}`}
          onPointerDown={event => {
            if (!running) return;
            event.preventDefault();
            tap(event.timeStamp);
          }}
          onClick={event => {
            if (!running) start();
            // A click without a pointer comes from a screen reader, or a switch, pressing the button.
            else if (event.detail === 0) tap(event.timeStamp);
          }}>
          {running && <span key={hits} className={hits ? 'tap-ripple' : ''} aria-hidden="true" />}
          <span className="tap-label">{!running && <Icon name="play" size={18} />}{t(pad)}</span>
          <span className="tap-hint">{t(running ? 'tap.howNow' : 'tap.how')}{running && <span className="key-hint"> {t('tap.escape')}</span>}</span>
        </button>
      )}
      <div role="status" className="tap-result">
        {silent && <p>{t('tap.none')}</p>}
        {result && <TapTrack line={line} notes={notes} seconds={seconds} result={result} />}
        {mistaken && <p>{rival?.say}</p>}
        {result && !result.ok && !disabled && <p>{t('tap.oneMore')}</p>}
      </div>
    </div>
  );
}

/** "4 of 5 notes in time · 1 tap too many". */
export function tapText(t: ReturnType<typeof useI18n>['t'], { met, notes, extra }: { met: number; notes: number; extra: number }) {
  const text = t(notes === 1 ? 'tap.scoreOne' : 'tap.score', { n: met, total: notes });
  return extra ? `${text} · ${t(extra === 1 ? 'tap.extraOne' : 'tap.extra', { n: extra })}` : text;
}

/** Where the taps of a try fell: the notes as marks along the line's time, the taps as dots on or between them. */
function TapTrack({ line, notes, seconds, result }: { line: RhythmLine; notes: number[]; seconds: number; result: TapResult }) {
  const { t } = useI18n();
  const { beat, measure } = METERS[line.meter];
  const length = tapPlan(line).length;
  const left = (tick: number) => `${(Math.min(length, Math.max(0, tick)) / length) * 100}%`;
  const met = result.offsets.filter(offset => offset !== null).length;
  return (
    <>
      <div className="tap-track" aria-hidden="true">
        {Array.from({ length: length / beat + 1 }, (_, i) => (
          <span key={`b${i}`} className={`tap-line${(i * beat) % measure === 0 ? ' bar' : ''}`} style={{ left: left(i * beat) }} />
        ))}
        {notes.map((tick, i) => <span key={`n${tick}`} className={`tap-note${result.offsets[i] === null ? ' missed' : ''}`} style={{ left: left(tick) }} />)}
        {notes.map((tick, i) => {
          const offset = result.offsets[i];
          return offset !== null && <span key={`t${tick}`} className="tap-dot" style={{ left: left(tick + offset / seconds) }} />;
        })}
        {result.extra.map(time => <span key={`x${time}`} className="tap-dot extra" style={{ left: left(time / seconds) }} />)}
      </div>
      <p className="tap-score">{tapText(t, { met, notes: notes.length, extra: result.extra.length })}</p>
      <p className="tap-legend" aria-hidden="true">{t('tap.legend')}</p>
    </>
  );
}
