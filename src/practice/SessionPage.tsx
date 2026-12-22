import { useCallback, useEffect, useMemo, useRef, useState, type MutableRefObject } from 'react';
import { playEffect } from '../audio/sound';
import { Icon } from '../components/Icon';
import { ScreenTitle } from '../components/ScreenTitle';
import { focusIfLost, scrollPage } from '../hooks/screen';
import { useI18n } from '../hooks/useI18n';
import { closeOnBack } from '../hooks/useRoute';
import { useWakeLock } from '../hooks/useWakeLock';
import { useSettings } from '../SettingsContext';
import { keepSession, MAX_NOTE, practiceRecord, type PracticeSession } from '../store/practice';
import { ExerciseBody, useProse } from './ExercisePage';
import type { PracticeId } from './ids';
import { InSessionContext } from './in-session';
import { exerciseOf } from './library';
import { Metronome } from './Metronome';
import { clock } from './session';
import { endTimed, leftInBlock, loadTimed, saveTimed, type Timed } from './timed';

const TICK = 250;
/** With this much time between two ticks the computer was asleep: a hidden page may tick only once a minute. */
const ASLEEP = 90_000;
const SAVE_EVERY = 5000;
/** How long a try under way, or its question, can hold a block that is over. */
const WAIT = 90_000;

interface Props {
  /** Opened by its button, to begin or go on; without it, as after a reload, it waits for the player. */
  going: boolean;
  onExit: () => void;
}

/** A timed session: its exercises one after another, moving on by the clock. */
export function SessionPage({ going, onExit }: Props) {
  const [timed, setTimed] = useState(loadTimed);
  const [ended, setEnded] = useState<PracticeSession | null>(null);
  const exit = useRef(onExit);
  exit.current = onExit;
  // It opens over the practice section, like an exercise: Back returns there.
  useEffect(() => closeOnBack(() => exit.current()), []);
  // Nothing is under way, as after reloading its last screen.
  useEffect(() => { if (!timed) exit.current(); }, []);

  if (ended) return <Done session={ended} onExit={onExit} />;
  if (!timed) return null;
  const end = (last: Timed) => {
    const session = endTimed(last);
    setTimed(null);
    if (session) setEnded(session);
    else onExit();
  };
  return <Running first={timed} going={going} onExit={onExit} onEnd={end} />;
}

function Running({ first, going, onExit, onEnd }: Props & { first: Timed; onEnd: (last: Timed) => void }) {
  const { t } = useI18n();
  const say = useProse();
  const { settings } = useSettings();
  // The time runs in here, so the exercise is not drawn again at every tick.
  const timed = useRef(first);
  const [index, setIndex] = useState(first.index);
  const [paused, setPaused] = useState(!going);
  const [failed, setFailed] = useState(false);
  const busy = useRef(false);
  const over = useRef(false);
  useWakeLock(!paused);

  const { blocks, length } = first;
  const block = blocks[index];
  const next = blocks[index + 1];
  const exercise = block.id && exerciseOf(block.id);
  const nameOf = (id: PracticeId | undefined) => (id ? say(exerciseOf(id).title) : t('practice.block.music'));

  const save = useCallback(() => setFailed(!saveTimed(timed.current)), []);
  const end = () => {
    over.current = true;
    onEnd(timed.current);
  };
  const goOn = () => {
    if (!next) return end();
    timed.current = { ...timed.current, index: index + 1 };
    save();
    setIndex(index + 1);
    scrollPage(0);
  };
  const latest = useRef(goOn);
  latest.current = goOn;
  const pause = () => {
    setPaused(!paused);
    save();
  };

  // Left or closed, it is kept as it is.
  useEffect(() => {
    const keep = () => { if (!over.current) saveTimed(timed.current); };
    window.addEventListener('pagehide', keep);
    return () => {
      window.removeEventListener('pagehide', keep);
      keep();
    };
  }, []);
  // The next block takes the place of what had the focus, and is said wherever the focus is.
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => focusIfLost(heading.current), [index]);
  const said = index === first.index ? '' : `${t(`practice.block.${block.kind}`)}: ${nameOf(block.id)}`;

  const session = useMemo(() => ({ paused, setBusy: (on: boolean) => { busy.current = on; } }), [paused]);
  const after = useMemo(() => ({ label: t(next ? 'practice.session.nextBlock' : 'practice.session.finish'), go: () => latest.current() }), [index, t]);

  return (
    <div className="page practice-exercise practice-timed">
      <header className="topbar" data-tauri-drag-region="deep">
        <button type="button" className="ibtn" aria-label={t('common.back')} onClick={onExit}><Icon name="back" /></button>
        <ScreenTitle id="timed-title">{t('practice.session.title', { n: length })}</ScreenTitle>
      </header>
      <p role="status" className="visually-hidden">{said}</p>
      <section className="practice-timed-bar" aria-label={t('practice.session.now')}>
        <div className="practice-timed-what">
          <p><b>{t(`practice.block.${block.kind}`)}</b> <span className="label">{t('practice.session.blockOf', { n: index + 1, total: blocks.length })}</span></p>
          <p className="practice-timed-next">{next ? t('practice.session.then', { name: nameOf(next.id) }) : t('practice.session.last')}</p>
        </div>
        <Clock key={index} timed={timed} running={!paused} busy={busy} onSave={save} onAsleep={() => setPaused(true)}
          onOver={() => { if (settings.sound) playEffect('next'); latest.current(); }} />
        <div className="practice-timed-buttons">
          <button type="button" className={`btn sm ${paused ? 'btn-primary' : 'btn-secondary'}`} onClick={pause}>
            <Icon name={paused ? 'play' : 'pause'} size={18} /> {t(paused ? 'practice.free.resume' : 'practice.free.pause')}
          </button>
          <button type="button" className="btn sm btn-secondary" onClick={paused ? end : goOn}>
            {t(paused ? 'practice.session.end' : next ? 'practice.session.skip' : 'practice.session.finish')}
          </button>
        </div>
        <div className="practice-timed-blocks" aria-hidden="true">
          {blocks.map(({ minutes }, i) => <span key={i} style={{ flexGrow: minutes }} className={i < index ? 'done' : i === index ? 'now' : undefined} />)}
        </div>
      </section>
      <main className={`page-main practice-main${paused ? ' practice-waits' : ''}`} aria-labelledby="timed-title" {...(paused ? { inert: '' } : {})}>
        <p role="status" className="practice-said">{failed && t('practice.saveFailed')}</p>
        <InSessionContext.Provider value={session}>
          <h2 ref={heading} tabIndex={-1} className="practice-block-title">{nameOf(block.id)}</h2>
          {exercise ? <ExerciseBody key={index} exercise={exercise} after={after} />
            : <Music focus={blocks.find(b => b.kind === 'focus')?.id} rest={length === 30} />}
        </InSessionContext.Provider>
      </main>
    </div>
  );
}

/** The time left in the block. It keeps the session's time, and says when the block is over. */
function Clock({ timed, running, busy, onSave, onAsleep, onOver }: {
  timed: MutableRefObject<Timed>; running: boolean; busy: MutableRefObject<boolean>; onSave: () => void; onAsleep: () => void; onOver: () => void;
}) {
  const { t } = useI18n();
  const [left, setLeft] = useState(() => Math.ceil(leftInBlock(timed.current) / 1000));
  const [waiting, setWaiting] = useState(false);
  const over = useRef(onOver);
  over.current = onOver;
  useEffect(() => {
    if (!running) return;
    let last = Date.now();
    let saved = last;
    let since: number | null = null;
    const timer = window.setInterval(() => {
      const now = Date.now();
      const passed = now - last;
      last = now;
      if (passed > ASLEEP) return onAsleep();
      const at = timed.current;
      timed.current = { ...at, spent: at.spent.map((ms, i) => (i === at.index ? ms + Math.max(0, passed) : ms)) };
      const rest = leftInBlock(timed.current);
      setLeft(Math.ceil(rest / 1000));
      if (now - saved >= SAVE_EVERY) {
        saved = now;
        onSave();
      }
      if (rest > 0) return;
      // The hands are playing: the try goes to its end, and its question is answered, before the session moves on.
      since ??= now;
      setWaiting(busy.current);
      if (busy.current && now - since < WAIT) return;
      window.clearInterval(timer);
      over.current();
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
function Done({ session, onExit }: { session: PracticeSession; onExit: () => void }) {
  const { t } = useI18n();
  const say = useProse();
  const [note, setNote] = useState('');
  const [failed, setFailed] = useState(false);
  const keep = (text: string) => setFailed(!keepSession({ ...session, note: text.trim() }));
  useEffect(() => keep(''), []);
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    focusIfLost(heading.current);
    scrollPage(0);
  }, []);

  // How each exercise went: its tries in this session, and the tempo to go on from.
  const about = (id: PracticeId) => {
    const record = practiceRecord(id);
    const tries = (record?.runs ?? []).filter(run => run.at >= session.from && run.at <= session.at);
    const last = tries.at(-1);
    if (!last) return t('practice.session.noTries');
    const count = Math.max(...tries.map(run => run.count ?? 0));
    const tempo = record!.parts[last.part]?.tempo;
    const text = t(tries.length === 1 ? 'practice.session.try' : 'practice.session.tries', { n: tries.length });
    if (count > 0) return `${text} · ${t('practice.count.best', { n: count })}`;
    return tempo ? `${text} · ${t('practice.session.goOnAt', { n: tempo })}` : text;
  };

  return (
    <div className="page practice">
      <header className="topbar" data-tauri-drag-region="deep">
        <button type="button" className="ibtn" aria-label={t('common.back')} onClick={onExit}><Icon name="back" /></button>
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
            <textarea rows={3} maxLength={MAX_NOTE} value={note} placeholder={t('practice.session.notePlaceholder')}
              onChange={e => { setNote(e.target.value); keep(e.target.value); }} />
          </label>
          <p role="status" className="practice-said">{failed && t('practice.saveFailed')}</p>
          <button type="button" className="btn btn-primary btn-block" onClick={onExit}>{t('practice.session.done')}</button>
        </section>
      </main>
    </div>
  );
}
