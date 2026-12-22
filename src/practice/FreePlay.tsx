import { useEffect, useState } from 'react';
import { Icon } from '../components/Icon';
import { useI18n } from '../hooks/useI18n';
import { useWakeLock } from '../hooks/useWakeLock';
import { addFreePlay, allPractice, MAX_NOTE, removeFreePlay } from '../store/practice';
import { Past } from './Past';
import { clock, elapsed, finishFailed, loadSession, LONGEST, NEW_SESSION, saveSession, SESSION_KEY, sessionFailed, type Session } from './session';
import { pauseTimed } from './timed';

/** Playing with no exercise: a clock and a place for notes, kept with the sessions before. */
export function FreePlay() {
  const { t } = useI18n();
  const [session, setSession] = useState(loadSession);
  const [now, setNow] = useState(Date.now);
  const [failed, setFailed] = useState(sessionFailed);
  const time = elapsed(session, now);
  const running = session.since !== null && time < LONGEST;
  useWakeLock(running);
  useEffect(() => {
    if (!running) return;
    const timer = window.setInterval(() => setNow(Date.now()), 250);
    return () => window.clearInterval(timer);
  }, [running]);
  // Another tab started, finished or wrote in the same session.
  useEffect(() => {
    const onStorage = (event: StorageEvent) => { if (event.key === null || event.key === SESSION_KEY) setSession(loadSession()); };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const change = (to: Session) => { setSession(to); setFailed(!saveSession(to)); };
  const toggle = () => {
    const at = Date.now();
    setNow(at);
    if (!running) pauseTimed();
    change({ ...session, before: elapsed(session, at), since: running ? null : at });
  };
  const finish = () => {
    if (addFreePlay({ at: new Date().toISOString(), seconds: Math.round(elapsed(session) / 1000), note: session.note.trim() })) change(NEW_SESSION);
    else {
      finishFailed();
      setFailed(true);
    }
  };

  return (
    <div className="practice-free">
      <section className="card practice-session" aria-label={t('practice.view.free')}>
        <p className="practice-free-intro">{t('practice.free.intro')}</p>
        <p className="practice-big readout" role="timer" aria-label={t('practice.free.time')}>{clock(time)}</p>
        <div className="practice-buttons">
          <button type="button" className={`btn ${running || time >= LONGEST ? 'btn-secondary' : 'btn-primary'}`} disabled={time >= LONGEST} onClick={toggle}>
            <Icon name={running ? 'pause' : 'play'} size={18} /> {t(running ? 'practice.free.pause' : time > 0 ? 'practice.free.resume' : 'practice.free.start')}
          </button>
          <button type="button" className={`btn ${time >= LONGEST ? 'btn-primary' : 'btn-secondary'}`} disabled={time < 1000} onClick={finish}>{t('practice.free.finish')}</button>
        </div>
        {running && <p className="label">{t('practice.free.keeps')}</p>}
        <p role="status" className="practice-said">{failed && t('practice.saveFailed')}</p>
        <label className="practice-note">
          <span className="label">{t('practice.free.note')}</span>
          <textarea rows={5} maxLength={MAX_NOTE} value={session.note} placeholder={t('practice.free.notePlaceholder')}
            onChange={e => change({ ...session, note: e.target.value })} />
        </label>
      </section>
      <Past entries={allPractice().freePlay} onRemove={removeFreePlay} />
    </div>
  );
}
