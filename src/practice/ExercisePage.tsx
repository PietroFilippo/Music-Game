import { memo, useEffect, useRef, useState, type RefObject } from 'react';
import { Icon } from '../components/Icon';
import { ScreenTitle } from '../components/ScreenTitle';
import { focusIfLost } from '../hooks/screen';
import { useI18n } from '../hooks/useI18n';
import { closeOnBack } from '../hooks/useRoute';
import { useSettings } from '../SettingsContext';
import { practiceRecord, recordRun, saveTempo, settleRun, type PracticeRun } from '../store/practice';
import { CountedMinute } from './CountedMinute';
import { Grips } from './Grips';
import type { PracticeId } from './ids';
import { Labels } from './Labels';
import { exerciseOf, type Exercise, type Part } from './library';
import { Marks } from './Marks';
import { BAR_TICKS, patternPlan } from './pattern';
import { PatternView, type PatternCursor } from './PatternView';
import { loadPrefs, savePrefs } from './prefs';
import { afterTry, lapsFor, TEMPO, type Verdict } from './progress';
import { TempoControl } from './TempoControl';
import { useInSession, useWithin } from './in-session';
import { prose, type Text } from './text';
import { usePlayer } from './usePlayer';

/** A text of the library in the learner's language and note names. */
export function useProse() {
  const { settings } = useSettings();
  return (text: Text) => prose(text, settings.language, settings.notation);
}

const bestOf = (id: PracticeId, part: Part) => practiceRecord(id)?.parts[part.id]?.best;
const goalOf = (exercise: Exercise, part: Part) => exercise.count?.goal ?? part.tempo.goal;

interface Props {
  id: PracticeId;
  /** Back to where it was opened from. */
  onExit: () => void;
  /** To the list, to choose another. */
  onList: () => void;
  onOpen: (id: PracticeId) => void;
}

/** One exercise: what it is for, its pattern to listen to and play along with, and how to play it. */
export function ExercisePage({ id, onExit, onList, onOpen }: Props) {
  const { t } = useI18n();
  const say = useProse();
  const exercise = exerciseOf(id);

  // An exercise opens over the list, or over Stats: the browser's Back returns there, not to Home.
  const exit = useRef(onExit);
  exit.current = onExit;
  useEffect(() => closeOnBack(() => exit.current()), []);

  return (
    <div className="page practice-exercise">
      <header className="topbar" data-tauri-drag-region="deep">
        <button type="button" className="ibtn" aria-label={t('common.back')} onClick={onExit}><Icon name="back" /></button>
        <ScreenTitle id="exercise-title">{say(exercise.title)}</ScreenTitle>
      </header>
      <main className="page-main practice-main" aria-labelledby="exercise-title">
        <ExerciseBody exercise={exercise} onOpen={onOpen} after={{ label: t('practice.choose'), go: onList }} />
      </main>
    </div>
  );
}

interface BodyProps {
  exercise: Exercise;
  /** Opens an exercise that helps before this one; without it, none is offered. */
  onOpen?: (id: PracticeId) => void;
  /** Where to go on from its last part. */
  after: Onward;
}
/** A button to go on with, once a part is at its goal. */
export interface Onward { label: string; go: () => void }

/** All of an exercise but its title: on its own page, or as a block of a session. */
export const ExerciseBody = memo(function ExerciseBody({ exercise, onOpen, after }: BodyProps) {
  const { t } = useI18n();
  const say = useProse();
  const { id, parts } = exercise;
  // It opens at the part practiced last.
  const [index, setIndex] = useState(() => Math.max(0, parts.findIndex(p => p.id === practiceRecord(id)?.runs.at(-1)?.part)));
  const part = parts[index];

  // The next part takes the place of the button that opened it: its title has the focus then. The first one leaves
  // the focus to the title of the page, or of the session's block.
  const heading = useRef<HTMLHeadingElement>(null);
  const shown = useRef(index);
  useEffect(() => {
    if (shown.current !== index) focusIfLost(heading.current);
    shown.current = index;
  }, [index]);

  const next = parts[index + 1];
  return (
    <>
      <div className="practice-intro">
        <p className="practice-purpose">{say(exercise.purpose)}</p>
        <Labels exercise={exercise} all />
        {exercise.before && onOpen && (
          <p className="practice-before">
            {t('practice.first')}{' '}
            {exercise.before.map((other, i) => (
              <span key={other}>{i > 0 && ', '}<button type="button" className="practice-link" onClick={() => onOpen(other)}>{say(exerciseOf(other).title)}</button></span>
            ))}
          </p>
        )}
      </div>
      {parts.length > 1 && (
        <div className="practice-parts" role="group" aria-label={t('practice.parts')}>
          {parts.map((p, i) => {
            const ready = (bestOf(id, p) ?? 0) >= goalOf(exercise, p);
            return (
              <button key={p.id} type="button" className="toggle-chip" aria-pressed={i === index} onClick={() => setIndex(i)}>
                <span className="readout">{i + 1}</span> {say(p.name)}
                {ready && <><Icon name="check" size={14} /><span className="visually-hidden"> ({t('practice.atGoal')})</span></>}
              </button>
            );
          })}
        </div>
      )}
      <PartPlayer key={part.id} heading={heading} exercise={exercise} part={part}
        onward={next ? { label: t('practice.nextPart', { name: say(next.name) }), go: () => setIndex(index + 1) } : after} />
      <div className="practice-text">
        <section className="card">
          <h2>{t('practice.how')}</h2>
          <ol>{exercise.how.map(step => <li key={step.en}>{say(step)}</li>)}</ol>
        </section>
        <section className="card">
          <h2>{t('practice.faults')}</h2>
          <dl>
            {exercise.faults.map(({ fault, fix }) => <div key={fault.en}><dt>{say(fault)}</dt><dd>{say(fix)}</dd></div>)}
          </dl>
        </section>
        <section className="card">
          <h2>{t('practice.done')}</h2>
          <p>{say(exercise.done)}</p>
          <h2>{t('practice.music')}</h2>
          <p>{say(exercise.music)}</p>
        </section>
        <section className="card">
          <h2>{t('practice.marks')}</h2>
          <Marks exercise={exercise} />
        </section>
      </div>
    </>
  );
});

interface PartProps {
  heading: RefObject<HTMLHeadingElement>;
  exercise: Exercise;
  part: Part;
  onward: Onward;
}

/** A try that went to its end, waiting for the player to say how it went. */
interface Try { run: PracticeRun; whole: boolean }
interface Told { verdict: Verdict; tempo: number; next: number }

/** One part's pattern with its controls: listen, play along, and what to do after each try. */
function PartPlayer({ heading, exercise, part, onward }: PartProps) {
  const { t } = useI18n();
  const say = useProse();
  const { id, count } = exercise;
  const { bars, tempo: { start, goal } } = part;
  const [tempo, setTempo] = useState(() => practiceRecord(id)?.parts[part.id]?.tempo ?? start);
  const [prefs, setPrefs] = useState(loadPrefs);
  const [only, setOnly] = useState<number | null>(null);
  const [mode, setMode] = useState<'listen' | 'play'>('play');
  const [ask, setAsk] = useState<Try | null>(null);
  const [told, setTold] = useState<Told | null>(null);
  const [misses, setMisses] = useState(0);
  const [silent, setSilent] = useState(false);
  const [unsaved, setUnsaved] = useState(false);

  const cursor = useRef<PatternCursor>(null);
  const firstTick = useRef(0);
  const player = usePlayer(tick => cursor.current?.move(tick === null ? null : tick + firstTick.current));
  const { playing } = player;
  const laps = useRef(0);
  const best = bestOf(id, part);
  useInSession(!!playing || !!ask, player.stop);
  const within = useWithin();

  // What had the focus gives way to the question, and the question to what comes next.
  const question = useRef<HTMLParagraphElement>(null);
  const goOn = useRef<HTMLButtonElement>(null);
  const asked = useRef(false);
  useEffect(() => {
    if (ask) focusIfLost(question.current);
    else if (asked.current) focusIfLost(goOn.current);
    asked.current = !!ask;
  }, [ask]);

  const update = (patch: Partial<typeof prefs>) => { setPrefs({ ...prefs, ...patch }); savePrefs(patch); };
  const changeTempo = (to: number) => {
    setTempo(to);
    player.setTempo(to);
  };
  const played = only === null ? bars : [bars[only]];
  const begin = (kind: 'listen' | 'play') => {
    const listening = kind === 'listen';
    setUnsaved(false);
    // The try under way ends first, with its own tempo, and may say that it was not saved.
    player.stop();
    setMode(kind);
    setAsk(null);
    setTold(null);
    firstTick.current = (only ?? 0) * BAR_TICKS;
    laps.current = listening ? (played.length > 1 ? 1 : 2) : lapsFor(played.length, tempo);
    if (!listening) saveTempo(id, part.id, tempo);
    const whole = only === null;
    const ok = player.start(patternPlan(played, { ring: part.ring, clicks: part.clicks }), {
      tempo, laps: laps.current, notes: listening || prefs.notes, countIn: !listening,
      onEnd: end => {
        if (listening || end.laps === 0) return;
        // A try counts at the slowest tempo it was played at.
        const run = { at: new Date().toISOString(), part: part.id, tempo: end.tempo, clean: null, seconds: Math.round(end.seconds), ...(only !== null && { measure: only + 1 }), ...within() };
        setUnsaved(!recordRun(id, run));
        if (end.finished) setAsk({ run, whole });
      },
    });
    setSilent(!ok);
    // Back to where it begins during the count-in, not when its first note is due.
    if (ok) cursor.current?.show(firstTick.current);
  };
  const answer = (clean: boolean) => {
    if (!ask) return;
    const { run, whole } = ask;
    const { verdict, tempo: to } = afterTry({ tempo: run.tempo, goal, whole, clean, misses });
    setUnsaved(!settleRun(id, run, { clean }, { tempo: to, ...(clean && whole && { result: run.tempo }) }));
    setMisses(clean || verdict === 'slower' ? 0 : misses + 1);
    if (verdict === 'whole') setOnly(null);
    setTempo(to);
    setTold({ verdict, tempo: run.tempo, next: to });
    setAsk(null);
  };
  const loop = (measure: number | null) => {
    player.stop();
    setAsk(null);
    setOnly(measure);
  };

  const name = say(part.name);
  return (
    <>
      <section className="card practice-pattern" aria-label={name}>
        <div className="practice-pattern-head">
          <div>
            <h2 ref={heading} tabIndex={-1}>{name}</h2>
            {part.note && <p>{say(part.note)}</p>}
            {part.notes && <p>{t('practice.notes', { notes: say({ pt: named(part.notes), en: named(part.notes) }) })}</p>}
          </div>
          <button type="button" className="toggle-chip" aria-pressed={prefs.staff} onClick={() => update({ staff: !prefs.staff })}>{t('practice.staff')}</button>
        </div>
        <PatternView bars={bars} label={t('practice.tab', { name })} staff={prefs.staff} groups={part.groups} ring={part.ring} only={only} cursor={cursor} />
        {bars.length > 1 && !count && (
          <div className="practice-loop" role="group" aria-label={t('practice.loop')}>
            <span className="label" aria-hidden="true">{t('practice.loop')}</span>
            {[null, ...bars.keys()].map(measure => (
              <button key={measure} type="button" className="toggle-chip" aria-pressed={only === measure}
                aria-label={measure === null ? undefined : t('practice.loop.measure', { n: measure + 1 })} onClick={() => loop(measure)}>
                {measure === null ? t('practice.loop.all') : measure + 1}
              </button>
            ))}
          </div>
        )}
        {part.grips && <Grips grips={part.grips} />}
      </section>

      <div className="practice-transport">
        {count ? <CountedMinute exercise={exercise} part={part} onward={onward} /> : (
          <>
            <div role="status" className="practice-told">
              {silent && <p>{t('practice.noSound')}</p>}
              {told && (
                <p>
                  {t(`practice.told.${told.verdict}`, { n: told.tempo, next: told.next })}
                  {told.verdict === 'slower' && bars.length > 1 && only === null && ` ${t('practice.told.oneMeasure')}`}
                </p>
              )}
              {unsaved && !ask && <p>{t('practice.saveFailed')}</p>}
            </div>
            {ask ? (
              <div className="practice-ask">
                <div>
                  <p ref={question} className="practice-question" tabIndex={-1}>{t('practice.ask')}</p>
                  <p className="label">{t('practice.askHint')}</p>
                </div>
                <div className="actions">
                  <button type="button" className="btn btn-primary" onClick={() => answer(true)}><Icon name="check" size={18} /> {t('practice.clean')}</button>
                  <button type="button" className="btn btn-secondary" onClick={() => answer(false)}>{t('practice.notYet')}</button>
                  <button type="button" className="btn btn-ghost practice-skip" onClick={() => setAsk(null)}>{t('practice.skip')}</button>
                </div>
              </div>
            ) : (
              <>
                {told?.verdict === 'goal' && (
                  <button ref={goOn} type="button" className="btn btn-primary btn-block" onClick={onward.go}>
                    {onward.label} <Icon name="arrowRight" size={18} />
                  </button>
                )}
                <div className="practice-buttons">
                  {(['listen', 'play'] as const).map(kind => {
                    const on = !!playing && mode === kind;
                    // The first time, listening comes first.
                    const lead = told?.verdict === 'goal' ? null : best === undefined && !practiceRecord(id)?.runs.length ? 'listen' : 'play';
                    return (
                      <button key={kind} ref={kind === 'play' && told?.verdict !== 'goal' ? goOn : undefined} type="button" className={`btn ${on || (!playing && kind === lead) ? 'btn-primary' : 'btn-secondary'}`}
                        onClick={() => (on ? player.stop() : begin(kind))}>
                        <Icon name={on ? 'stop' : kind === 'listen' ? 'sound' : 'play'} size={18} /> {t(on ? 'practice.stop' : `practice.${kind}`)}
                      </button>
                    );
                  })}
                </div>
                <div className="practice-line">
                  {playing ? (
                    <span className={playing.countIn > 0 ? 'practice-count-in' : undefined}>
                      {playing.countIn > 0 ? t('practice.countIn', { n: playing.countIn })
                        : mode === 'listen' ? t('practice.listening') : t('practice.lap', { n: playing.lap, total: laps.current })}
                    </span>
                  ) : (
                    <span>{t('practice.goal', { n: goal })}{best !== undefined && ` · ${t('practice.best', { n: best })}`}</span>
                  )}
                  <button type="button" className="toggle-chip" aria-pressed={prefs.notes}
                    onClick={() => { update({ notes: !prefs.notes }); if (mode === 'play') player.setNotes(!prefs.notes); }}>
                    {t('practice.hearNotes')}
                  </button>
                </div>
              </>
            )}
            {!ask && <TempoControl tempo={tempo} min={Math.min(40, start)} max={Math.min(TEMPO.max, Math.round((goal * 1.25) / 10) * 10)} onChange={changeTempo} />}
          </>
        )}
      </div>
    </>
  );
}

/** "A C#" as marked notes, to be written in the learner's note names. */
const named = (notes: string) => notes.split(' ').map(note => `{${note}}`).join(' ');
