import { memo, useEffect, useMemo, useRef, useState, type RefObject } from 'react';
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
import { drawKey, keyRoot, namesIn, staysLow } from './shapes';
import { nameOf, writtenKeys } from './staff-room';
import { TempoControl } from './TempoControl';
import { useInSession, useWithin } from './in-session';
import { prose, type Text } from './text';
import { usePlayer } from './usePlayer';
import { weakNotes } from './weak';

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
  // Drawn when it opens, and kept from one part to the next.
  const [pitch, setPitch] = useState(() => (part.inKey ? drawKey(part.inKey) : 0));
  const chosen = useRef(false);
  const open = (i: number) => {
    setIndex(i);
    // Unless the player chose it, a key that would take this part too far up the neck gives way to another.
    const { inKey } = parts[i];
    if (inKey && !chosen.current && !staysLow(inKey(pitch))) setPitch(drawKey(inKey));
  };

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
              <button key={p.id} type="button" className="toggle-chip" aria-pressed={i === index} onClick={() => open(i)}>
                <span className="readout">{i + 1}</span> {say(p.name)}
                {ready && <><Icon name="check" size={14} /><span className="visually-hidden"> ({t('practice.atGoal')})</span></>}
              </button>
            );
          })}
        </div>
      )}
      <PartPlayer key={part.id} heading={heading} exercise={exercise} part={part} pitch={pitch} onPitch={(to, byHand) => { chosen.current = byHand; setPitch(to); }}
        onward={next ? { label: t('practice.nextPart', { name: say(next.name) }), go: () => open(index + 1) } : after} />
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
  /** The key, by its pitch class from C, of a part that is played in any. */
  pitch: number;
  /** `byHand` when the player chose it, not drawn. */
  onPitch: (pitch: number, byHand: boolean) => void;
  onward: Onward;
}

const newSeed = () => Math.floor(Math.random() * 2 ** 31);
/** What leads to a new line, once a try of this one has been judged. */
const MOVES_ON: readonly Verdict[] = ['faster', 'slower', 'learned'];

/** A try that went to its end, waiting for the player to say how it went. */
interface Try { run: PracticeRun; whole: boolean }
interface Told { verdict: Verdict; tempo: number; next: number }

/** One part's pattern with its controls: listen, play along, and what to do after each try. */
function PartPlayer({ heading, exercise, part, pitch, onPitch, onward }: PartProps) {
  const { t } = useI18n();
  const say = useProse();
  const { id, count, reads = false } = exercise;
  const { deal, inKey, tempo: { start, goal } } = part;
  const [seed, setSeed] = useState(newSeed);
  const [weak] = useState(() => (exercise.technique === 'melody-reading' ? weakNotes() : []));
  const bars = useMemo(() => (deal ? deal(seed, weak) : inKey ? inKey(pitch) : part.bars), [part, seed, weak, pitch]);
  // A line to read: whether its tab is there to compare, and whether it was played, heard or looked up before. A play-along
  // asks at its end, since the tab can be opened in the middle of it.
  const [shown, setShown] = useState(!reads);
  const [known, setKnown] = useState(false);
  const seen = useRef(known);
  const see = (to: boolean) => { seen.current = to; setKnown(to); };
  const [tempo, setTempo] = useState(() => practiceRecord(id)?.parts[part.id]?.tempo ?? start);
  // The tempo to read new lines at. One that was seen can be practiced at any other, and leaves this one alone.
  const sight = useRef(tempo);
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
  const again = () => {
    player.stop();
    setAsk(null);
    setTold(null);
  };
  const newLine = () => {
    if (seen.current) setTempo(sight.current);
    again();
    setOnly(null);
    setSeed(newSeed());
    setShown(false);
    see(false);
  };
  const showTab = (to: boolean) => {
    setShown(to);
    see(true);
    // The buttons that repeat one measure go with the tab; a question about that measure can still be answered.
    if (!to && only !== null) {
      player.stop();
      setOnly(null);
    }
  };
  const changeKey = (to: number, byHand: boolean) => { again(); onPitch(to, byHand); };
  // The button of the line before is gone: the keyboard goes on from the one that plays the new line.
  const drawn = useRef(seed);
  useEffect(() => {
    if (drawn.current === seed) return;
    drawn.current = seed;
    focusIfLost(goOn.current);
    cursor.current?.show(0);
  }, [seed]);
  const begin = (kind: 'listen' | 'play') => {
    const listening = kind === 'listen';
    setUnsaved(false);
    // The try under way ends first, with its own tempo, and may say that it was not saved.
    player.stop();
    setMode(kind);
    // A line that was read is listened to before saying how it went.
    if (!(reads && listening)) {
      setAsk(null);
      setTold(null);
    }
    firstTick.current = (only ?? 0) * BAR_TICKS;
    const whole = only === null;
    laps.current = listening ? (played.length > 1 ? 1 : 2) : reads && whole ? 1 : lapsFor(played.length, tempo);
    if (!listening && !seen.current) {
      sight.current = tempo;
      saveTempo(id, part.id, tempo);
    }
    const ok = player.start(patternPlan(played, { ring: part.ring, clicks: part.clicks }), {
      tempo, laps: laps.current, notes: listening || (prefs.notes && !reads), countIn: !listening,
      onEnd: end => {
        // Stopped while counting in, a line has not been read yet.
        const before = seen.current;
        if (reads && end.seconds > 0) see(true);
        if (listening || end.laps === 0) return;
        // A try counts at the slowest tempo it was played at.
        const run = { at: new Date().toISOString(), part: part.id, tempo: end.tempo, clean: null, seconds: Math.round(end.seconds), ...(only !== null && { measure: only + 1 }), ...(before && { seen: true as const }), ...within() };
        setUnsaved(!recordRun(id, run));
        if (!end.finished) return;
        setShown(true);
        setAsk({ run, whole });
      },
    });
    setSilent(!ok);
    if (reads && listening && ok) see(true);
    // Back to where it begins during the count-in, not when its first note is due.
    if (ok) cursor.current?.show(firstTick.current);
  };
  const answer = (clean: boolean) => {
    if (!ask) return;
    // The line may still be playing, to compare.
    player.stop();
    const { run, whole } = ask;
    const { verdict, tempo: to } = afterTry({ tempo: run.tempo, goal, whole, clean, misses, seen: run.seen });
    // A line seen before says nothing of how fast a new one can be read, or how many were missed.
    setUnsaved(!settleRun(id, run, { clean }, run.seen ? {} : { tempo: to, ...(clean && whole && { result: run.tempo }) }));
    if (!run.seen) {
      setMisses(clean || verdict === 'slower' ? 0 : misses + 1);
      setTempo(to);
      sight.current = to;
    }
    if (verdict === 'whole') setOnly(null);
    setTold({ verdict, tempo: run.tempo, next: verdict === 'learned' ? sight.current : run.seen ? tempo : to });
    setAsk(null);
  };
  const loop = (measure: number | null) => {
    player.stop();
    setAsk(null);
    setOnly(measure);
  };

  const name = say(part.name);
  const sayNotes = (names: string) => say({ pt: named(names), en: named(names) });
  const notes = inKey ? namesIn(bars) : part.notes;
  const missed = weak.length ? [...new Set(bars.flatMap(b => b.events.flatMap(e => writtenKeys({ ...e, bar: 0 }, [b]))).filter(key => weak.includes(key)).map(nameOf))] : [];
  // What the player goes on with when a try is over: another part, or another line.
  const next = told?.verdict === 'goal' ? { ...onward, icon: 'arrowRight' as const }
    : reads && told && MOVES_ON.includes(told.verdict) ? { label: t('practice.read.new'), go: newLine, icon: 'dice' as const } : null;
  return (
    <>
      <section className="card practice-pattern" aria-label={name}>
        <div className="practice-pattern-head">
          <div>
            <h2 ref={heading} tabIndex={-1}>{name}</h2>
            {part.note && <p>{say(part.note)}</p>}
            {notes && <p>{t('practice.notes', { notes: sayNotes(notes) })}</p>}
            {missed.length > 0 && (
              // Their names would read part of the line for the player.
              <p className="practice-missed">{shown ? t('practice.read.missedNotes', { notes: missed.map(sayNotes).join(', ') }) : t('practice.read.missed')}</p>
            )}
          </div>
          <div className="practice-tools">
            {part.keyNames && inKey && (
              <>
                <select className="practice-key" value={pitch} aria-label={t('practice.key')} onChange={e => changeKey(Number(e.target.value), true)}>
                  {Array.from({ length: 12 }, (_, p) => <option key={p} value={p}>{sayNotes(keyRoot(p, part.keyNames!))}{part.keyNames !== 'root' && ` ${t(`practice.key.${part.keyNames}`)}`}</option>)}
                </select>
                <button type="button" className="toggle-chip" onClick={() => changeKey(drawKey(inKey, pitch), false)}><Icon name="dice" size={16} /> {t('practice.key.another')}</button>
              </>
            )}
            {reads ? (
              <>
                <button type="button" className="toggle-chip" onClick={newLine}><Icon name="dice" size={16} /> {t('practice.read.new')}</button>
                <button type="button" className="toggle-chip" aria-pressed={shown} onClick={() => showTab(!shown)}>{t('practice.read.tab')}</button>
              </>
            ) : <button type="button" className="toggle-chip" aria-pressed={prefs.staff} onClick={() => update({ staff: !prefs.staff })}>{t('practice.staff')}</button>}
          </div>
        </div>
        <PatternView bars={bars} label={t(shown ? 'practice.tab' : 'practice.read.staff', { name })} staff={prefs.staff || reads} tab={shown} once={reads}
          groups={part.groups} ring={part.ring} only={only} cursor={cursor} />
        {/* Not while a line waits for its answer, which is about all of it. */}
        {bars.length > 1 && !count && shown && !(reads && ask) && (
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
              {reads && !told && !ask && !playing && <p>{t(shown ? 'practice.read.compare' : known ? 'practice.read.known' : 'practice.read.before')}</p>}
              {told && (
                <p>
                  {t(`practice.${reads && told.verdict !== 'whole' ? 'read.' : ''}told.${told.verdict}`, { n: told.tempo, next: told.next })}
                  {told.verdict === 'slower' && !reads && bars.length > 1 && only === null && ` ${t('practice.told.oneMeasure')}`}
                </p>
              )}
              {unsaved && !ask && <p>{t('practice.saveFailed')}</p>}
            </div>
            {ask ? (
              <div className="practice-ask">
                <div>
                  <p ref={question} className="practice-question" tabIndex={-1}>{t(reads && !ask.run.seen ? 'practice.read.ask' : 'practice.ask')}</p>
                  <p className="label">{t(reads ? 'practice.read.askHint' : 'practice.askHint')}</p>
                </div>
                <div className="actions">
                  <button type="button" className="btn btn-primary" onClick={() => answer(true)}><Icon name="check" size={18} /> {t(reads && !ask.run.seen ? 'practice.read.right' : 'practice.clean')}</button>
                  <button type="button" className="btn btn-secondary" onClick={() => answer(false)}>{t('practice.notYet')}</button>
                  {reads && (
                    <button type="button" className="btn btn-secondary" onClick={() => (playing ? player.stop() : begin('listen'))}>
                      <Icon name={playing ? 'stop' : 'sound'} size={18} /> {t(playing ? 'practice.stop' : 'practice.listen')}
                    </button>
                  )}
                  <button type="button" className="btn btn-ghost practice-skip" onClick={() => { player.stop(); setAsk(null); }}>{t('practice.skip')}</button>
                </div>
              </div>
            ) : (
              <>
                {next && (
                  <button ref={goOn} type="button" className="btn btn-primary btn-block" onClick={next.go}>
                    {next.label} <Icon name={next.icon} size={18} />
                  </button>
                )}
                <div className="practice-buttons">
                  {(['listen', 'play'] as const).map(kind => {
                    const on = !!playing && mode === kind;
                    // The first time, listening comes first, but for a line that is to be read.
                    const lead = next ? null : reads ? 'play' : best === undefined && !practiceRecord(id)?.runs.length ? 'listen' : 'play';
                    return (
                      <button key={kind} ref={kind === 'play' && !next ? goOn : undefined} type="button" className={`btn ${on || (!playing && kind === lead) ? 'btn-primary' : 'btn-secondary'}`}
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
                        : mode === 'listen' ? t('practice.listening') : laps.current === 1 ? t('practice.read.goOn') : t('practice.lap', { n: playing.lap, total: laps.current })}
                    </span>
                  ) : (
                    <span>{t('practice.goal', { n: goal })}{best !== undefined && ` · ${t('practice.best', { n: best })}`}</span>
                  )}
                  {/* Hearing a line would read it for the player. */}
                  {!reads && (
                    <button type="button" className="toggle-chip" aria-pressed={prefs.notes}
                      onClick={() => { update({ notes: !prefs.notes }); if (mode === 'play') player.setNotes(!prefs.notes); }}>
                      {t('practice.hearNotes')}
                    </button>
                  )}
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
