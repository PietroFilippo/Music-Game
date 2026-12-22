import { useEffect, useMemo, useRef, useState, type MutableRefObject } from 'react';
import { playEffect } from '../audio/sound';
import { Icon } from '../components/Icon';
import { ScreenTitle } from '../components/ScreenTitle';
import { focusIfLost, scrollPage } from '../hooks/screen';
import { useI18n } from '../hooks/useI18n';
import { useShellHidden } from '../hooks/usePageHidden';
import { closeOnBack } from '../hooks/useRoute';
import { useWakeLock } from '../hooks/useWakeLock';
import { MAX_NOTE, noteSession, practiceRecord, type PracticeSession } from '../store/practice';
import { ExerciseBody, useProse } from './ExercisePage';
import type { PracticeId } from './ids';
import { InSessionContext } from './in-session';
import { exerciseOf } from './library';
import { Metronome } from './Metronome';
import { clock, pauseFreePlay } from './session';
import { clearTimed, entryOf, keepEnded, leftInBlock, loadTimed, saveTimed, TIMED_KEY, type Timed } from './timed';

const TICK = 250;
/** With this much time between two ticks the computer was asleep: a hidden page may tick only once a minute. */
const ASLEEP = 90_000;
const SAVE_EVERY = 5000;
/** How long a try under way, or its question, can hold a block that is over. */
const WAIT = 90_000;
/** After that try, the time to read what is said of it. */
const READ = 2500;

interface Props {
  /** Opened by its button, to begin or go on; without it, as after a reload, it waits for the player. */
  going: boolean;
  onExit: () => void;
}

/** A timed session: its exercises one after another, moving on by the clock. */
export function SessionPage({ going, onExit }: Props) {
  const [timed] = useState(loadTimed);
  const [ended, setEnded] = useState<PracticeSession | null>(null);
  // It opens over the practice section, like an exercise: Back returns there, once what is running has been saved.
  const leave = useRef(onExit);
  leave.current = onExit;
  useEffect(() => closeOnBack(() => leave.current()), []);
  // Nothing is under way, as after reloading its last screen.
  useEffect(() => { if (!timed) onExit(); }, []);

  if (ended) return <Done session={ended} leave={leave} onExit={onExit} />;
  if (!timed) return null;
  const end = (last: Timed) => {
    const entry = entryOf(last);
    if (entry) return setEnded(entry);
    clearTimed(last.from);
    onExit();
  };
  return <Running first={timed} going={going} leave={leave} onExit={onExit} onEnd={end} />;
}

interface RunningProps extends Props {
  first: Timed;
  /** What Back does, for this to save before it. */
  leave: MutableRefObject<() => void>;
  onEnd: (last: Timed) => void;
}

function Running({ first, going, leave, onExit, onEnd }: RunningProps) {
  const { t } = useI18n();
  const say = useProse();
  // The time runs in here, so the exercise is not drawn again at every tick.
  const timed = useRef(first);
  const [index, setIndex] = useState(first.index);
  const [paused, setPaused] = useState(!going);
  const [failed, setFailed] = useState(false);
  const busy = useRef(false);
  // Over: nothing more is written from here.
  const over = useRef(false);
  // The name under which this tab writes the session, from when it takes it.
  const me = useRef<string | null>(null);
  // Counts what came from another tab, for the clock to start over from it.
  const [news, setNews] = useState(0);
  // Counts the times it came back from another tab: the exercise reads again what was practiced there.
  const [returns, setReturns] = useState(0);
  const hidden = useShellHidden();
  useWakeLock(!paused);

  const { blocks, length } = first;
  const block = blocks[index];
  const next = blocks[index + 1];
  const exercise = block.id && exerciseOf(block.id);
  const nameOf = (id: PracticeId | undefined) => (id ? say(exerciseOf(id).title) : t('practice.block.music'));

  /** Another tab went on with this session, or ended it: this one stops, and leaves what is saved alone. */
  const follow = (theirs: Timed | null) => {
    if (theirs?.from !== first.from) {
      over.current = true;
      onExit();
      return;
    }
    timed.current = theirs;
    setPaused(true);
    setIndex(theirs.index);
    setNews(n => n + 1);
  };
  const mine = () => !over.current && !!me.current && timed.current.owner === me.current;
  /** False when the session is not this tab's to write. */
  const save = (): boolean => {
    if (!mine()) return false;
    const stored = loadTimed();
    // Taken by another tab a moment ago, with its news still on the way.
    if (stored?.owner !== me.current) {
      follow(stored);
      return false;
    }
    setFailed(!saveTimed(timed.current));
    return true;
  };
  /** Takes the session as it is by now, whoever wrote it last, to go on with it or to end it. False when it is over. */
  const take = (toGoOn: boolean, opening = false): boolean => {
    const stored = loadTimed();
    if (stored?.from !== first.from) {
      follow(stored);
      return false;
    }
    // Another tab may have practiced since the exercise was read, also when this one was only reloaded and waits.
    if (!opening && stored.owner !== me.current) setReturns(n => n + 1);
    me.current = `${Date.now()} ${Math.random()}`;
    timed.current = { ...stored, owner: me.current };
    setIndex(stored.index);
    setFailed(!saveTimed(timed.current));
    // One clock at a time.
    if (toGoOn) pauseFreePlay();
    return true;
  };
  useEffect(() => { if (going) take(true, true); }, []);
  const exit = () => {
    save();
    onExit();
  };
  leave.current = exit;
  const finish = () => {
    over.current = true;
    onEnd(timed.current);
  };
  /** The button of a paused session, which another tab may have written last. */
  const end = () => { if (mine() ? save() : take(false)) finish(); };
  /** On to the next block, by itself with the time that has already gone by in it. */
  const goOn = (by?: number) => {
    // Another tab has just taken it: that one goes on.
    if (!save()) return;
    // Heard whatever the quiz's sounds are set to, like the clicks: the eyes are on the guitar.
    if (by !== undefined) playEffect('next');
    if (!next) return finish();
    timed.current = { ...timed.current, index: index + 1, spent: timed.current.spent.map((ms, i) => (i === index + 1 ? ms + (by ?? 0) : ms)) };
    save();
    setIndex(index + 1);
    scrollPage(0);
  };
  const latest = useRef(goOn);
  latest.current = goOn;
  const pause = (to: boolean) => {
    if (to) save();
    else if (!take(true)) return;
    setPaused(to);
  };
  // The window has gone to the tray: nobody is practicing with it.
  useEffect(() => { if (hidden && !paused) pause(true); }, [hidden]);

  const calls = useRef({ follow, save });
  calls.current = { follow, save };
  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (!over.current && (event.key === null || event.key === TIMED_KEY)) calls.current.follow(loadTimed());
    };
    // A page can be closed without warning.
    const keep = () => calls.current.save();
    window.addEventListener('storage', onStorage);
    window.addEventListener('pagehide', keep);
    return () => {
      window.removeEventListener('storage', onStorage);
      window.removeEventListener('pagehide', keep);
      // Left by another way than Back, such as the tray's menu.
      keep();
    };
  }, []);

  // The next block takes the place of what had the focus, and is said wherever the focus is.
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => focusIfLost(heading.current), [index]);
  const said = index === first.index ? '' : `${t(`practice.block.${block.kind}`)}${block.id ? `: ${nameOf(block.id)}` : ''}`;

  const session = useMemo(() => ({ within: first.from, paused, setBusy: (on: boolean) => { busy.current = on; } }), [paused]);
  const after = useMemo(() => ({ label: t(next ? 'practice.session.nextBlock' : 'practice.session.finish'), go: () => latest.current() }), [index, t]);
  const skip = t(paused ? 'practice.session.end' : next ? 'practice.session.skip' : 'practice.session.finish');

  return (
    <div className="page practice-exercise practice-timed">
      <header className="topbar" data-tauri-drag-region="deep">
        <button type="button" className="ibtn" aria-label={t('common.back')} onClick={exit}><Icon name="back" /></button>
        <ScreenTitle id="timed-title">{t('practice.session.title', { n: length })}</ScreenTitle>
      </header>
      <section className={`practice-timed-bar${paused ? ' paused' : ''}`} aria-label={t('practice.session.now')}>
        <div className="practice-timed-inner">
          <div className="practice-timed-what">
            <p className="label">
              <b>{t(`practice.block.${block.kind}`)}</b> {t('practice.session.blockOf', { n: index + 1, total: blocks.length })}
              {' · '}{next ? t('practice.session.then', { name: nameOf(next.id) }) : t('practice.session.last')}
            </p>
            <h2 ref={heading} tabIndex={-1}>{nameOf(block.id)}</h2>
          </div>
          <Clock key={`${index} ${news}`} timed={timed} running={!paused} busy={busy} onSave={save} onAsleep={() => pause(true)}
            onOver={by => latest.current(by)} />
          <div className="practice-timed-buttons">
            <button type="button" className={`btn sm ${paused ? 'btn-primary' : 'btn-secondary'}`} aria-label={paused ? undefined : t('practice.free.pause')} onClick={() => pause(!paused)}>
              <Icon name={paused ? 'play' : 'pause'} size={18} /> <span>{t(paused ? 'practice.free.resume' : 'practice.free.pause')}</span>
            </button>
            <button type="button" className="btn sm btn-secondary" aria-label={paused ? undefined : skip} onClick={paused ? end : () => goOn()}>
              <span>{skip}</span> {!paused && <Icon name={next ? 'arrowRight' : 'check'} size={18} />}
            </button>
          </div>
          <div className="practice-timed-blocks" aria-hidden="true">
            {blocks.map(({ minutes }, i) => <span key={i} style={{ flexGrow: minutes }} className={i < index ? 'done' : i === index ? 'now' : undefined} />)}
          </div>
          <p role="status" className="practice-timed-said">{failed && t('practice.saveFailed')}</p>
          <p role="status" className="visually-hidden">{said}</p>
        </div>
      </section>
      <main className={`page-main practice-main${paused ? ' practice-waits' : ''}`} aria-labelledby="timed-title" {...(paused ? { inert: '' } : {})}>
        <InSessionContext.Provider value={session}>
          {exercise ? <ExerciseBody key={`${index} ${returns}`} exercise={exercise} after={after} />
            : <Music focus={blocks.find(b => b.kind === 'focus')?.id} rest={length === 30} />}
        </InSessionContext.Provider>
      </main>
    </div>
  );
}

/** The time left in the block. It keeps the session's time, and says when the block is over and by how much. */
function Clock({ timed, running, busy, onSave, onAsleep, onOver }: {
  timed: MutableRefObject<Timed>; running: boolean; busy: MutableRefObject<boolean>;
  /** False when the session has gone to another tab. */
  onSave: () => boolean;
  onAsleep: () => void;
  onOver: (by: number) => void;
}) {
  const { t } = useI18n();
  const [left, setLeft] = useState(() => Math.ceil(leftInBlock(timed.current) / 1000));
  const [waiting, setWaiting] = useState(false);
  // How long a try has held the block, and how long ago it let go of it; a pause does not start them over.
  const held = useRef(0);
  const freed = useRef<number | null>(null);
  const calls = useRef({ onSave, onAsleep, onOver });
  calls.current = { onSave, onAsleep, onOver };
  useEffect(() => {
    if (!running) {
      setWaiting(false);
      setLeft(Math.ceil(leftInBlock(timed.current) / 1000));
      return;
    }
    let last = Date.now();
    let saved = last;
    const timer = window.setInterval(() => {
      const now = Date.now();
      const passed = Math.max(0, now - last);
      last = now;
      if (passed > ASLEEP) return calls.current.onAsleep();
      // With nothing being played, what goes past the end belongs to the next block: a hidden page ticks seldom.
      const waits = busy.current || held.current > 0;
      const before = leftInBlock(timed.current);
      const here = waits ? passed : Math.min(passed, before);
      const at = timed.current;
      timed.current = { ...at, spent: at.spent.map((ms, i) => (i === at.index ? ms + here : ms)), last: new Date(Math.max(now, Date.parse(at.last))).toISOString() };
      const rest = leftInBlock(timed.current);
      setLeft(Math.ceil(rest / 1000));
      // The computer's own clock can be set back.
      if (now - saved >= SAVE_EVERY || now < saved) {
        saved = now;
        if (!calls.current.onSave()) return window.clearInterval(timer);
      }
      if (rest > 0) return;
      // The hands are playing: the try goes to its end, and its question is answered, before the session moves on.
      setWaiting(busy.current);
      if (busy.current) {
        held.current += Math.max(1, passed - before);
        freed.current = null;
        if (held.current < WAIT) return;
      } else if (held.current > 0) {
        freed.current = freed.current === null ? 0 : freed.current + passed;
        if (freed.current < READ) return;
      }
      window.clearInterval(timer);
      calls.current.onOver(passed - here);
    }, TICK);
    return () => window.clearInterval(timer);
  }, [running]);
  return (
    <p className="practice-timed-clock">
      <span className="readout" role="timer" aria-label={t('practice.session.left')}>{clock(left * 1000)}</span>
      <span className="label" role="status">{waiting && t('practice.session.waiting')}</span>
    </p>
  );
}

/** The last block: the skill of the session in music, or anything the player likes, with a metronome at hand. */
function Music({ focus, rest }: { focus?: PracticeId; rest: boolean }) {
  const { t } = useI18n();
  const say = useProse();
  const exercise = focus && exerciseOf(focus);
  return (
    <div className="practice-free">
      <section className="card practice-music">
        {rest && <p>{t('practice.music.rest')}</p>}
        {exercise && (
          <div>
            <h3>{t('practice.music.use', { name: say(exercise.title) })}</h3>
            <p>{say(exercise.music)}</p>
          </div>
        )}
        <div>
          <h3>{t('practice.music.own')}</h3>
          <p>{t('practice.music.ownText')}</p>
        </div>
      </section>
      <Metronome />
    </div>
  );
}

/** What was practiced, and a note for the next time. The session is kept as soon as this opens. */
function Done({ session, leave, onExit }: { session: PracticeSession; leave: MutableRefObject<() => void>; onExit: () => void }) {
  const { t } = useI18n();
  const say = useProse();
  const [note, setNote] = useState('');
  // Why the note is not kept: no room for it, or another tab has gone further with the session, which is that one's from then on.
  const [problem, setProblem] = useState<'full' | 'elsewhere' | null>(null);
  const elsewhere = useRef(false);
  const draft = useRef(note);
  draft.current = note.trim();
  // The note as it was kept; null while the session itself is not. Until then it stays under way, and can be ended again.
  const kept = useRef<string | null>(null);
  const keep = (): typeof problem => {
    const text = draft.current;
    if (elsewhere.current) return 'elsewhere';
    if (text === kept.current) return null;
    const done = kept.current === null ? keepEnded({ ...session, note: text }) : noteSession(session.from, text);
    elsewhere.current = done === 'elsewhere';
    if (done) kept.current = text;
    const now = elsewhere.current ? 'elsewhere' : done ? null : 'full';
    setProblem(now);
    return now;
  };
  // What the screen has not said yet is said before it is left.
  const exit = () => {
    const now = keep();
    if (!now || now === problem) onExit();
  };
  leave.current = exit;
  useEffect(() => {
    keep();
    window.addEventListener('pagehide', keep);
    return () => {
      window.removeEventListener('pagehide', keep);
      keep();
    };
  }, []);
  // The note is kept as it is written, a moment after the last key.
  useEffect(() => {
    const timer = window.setTimeout(keep, 600);
    return () => window.clearTimeout(timer);
  }, [note]);
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    focusIfLost(heading.current);
    scrollPage(0);
  }, []);

  // How each exercise went: its tries in this session, and the tempo to go on from.
  const about = (id: PracticeId) => {
    const record = practiceRecord(id);
    const tries = (record?.runs ?? []).filter(run => run.within === session.from);
    const last = tries.at(-1);
    if (!last) return t('practice.session.noTries');
    const count = Math.max(...tries.map(run => run.count ?? 0));
    const tempo = record!.parts[last.part]?.tempo;
    const said = t(tries.length === 1 ? 'practice.session.try' : 'practice.session.tries', { n: tries.length });
    if (count > 0) return `${said} · ${t(count === 1 ? 'practice.history.change' : 'practice.history.changes', { n: count })}`;
    return tempo ? `${said} · ${t('practice.session.goOnAt', { n: tempo })}` : said;
  };

  return (
    <div className="page practice">
      <header className="topbar" data-tauri-drag-region="deep">
        <button type="button" className="ibtn" aria-label={t('common.back')} onClick={exit}><Icon name="back" /></button>
        <ScreenTitle id="timed-title">{t('practice.view.session')}</ScreenTitle>
      </header>
      <main className="page-main practice-main" aria-labelledby="timed-title">
        <section className="card hero practice-session practice-over">
          <div>
            <h2 ref={heading} tabIndex={-1}>{t('practice.session.over')}</h2>
            <p>{t('practice.session.practiced', { time: clock(session.seconds * 1000) })}</p>
          </div>
          {session.exercises.length > 0 && (
            <ul className="practice-over-list">
              {session.exercises.map(id => <li key={id}><b>{say(exerciseOf(id).title)}</b><span>{about(id)}</span></li>)}
            </ul>
          )}
          <label className="practice-note">
            <span className="label">{t('practice.session.note')}</span>
            <textarea rows={3} maxLength={MAX_NOTE} value={note} readOnly={problem === 'elsewhere'} placeholder={t('practice.session.notePlaceholder')} onChange={e => setNote(e.target.value)} />
          </label>
          <p role="status" className="practice-said">{problem && t(problem === 'full' ? 'practice.saveFailed' : 'practice.session.elsewhere')}</p>
          <button type="button" className="btn btn-primary btn-block" onClick={exit}>{t('practice.session.done')}</button>
        </section>
      </main>
    </div>
  );
}
