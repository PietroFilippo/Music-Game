import { useEffect, useState } from 'react';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { Icon } from '../components/Icon';
import { useI18n } from '../hooks/useI18n';
import { useWakeLock } from '../hooks/useWakeLock';
import { addFreePlay, allPractice, MAX_NOTE, removeFreePlay } from '../store/practice';
import { clock, elapsed, loadSession, LONGEST, NEW_SESSION, saveSession, type Session } from './session';

/** Playing with no exercise: a clock and a place for notes, kept with the sessions before. */
export function FreePlay() {
  const { t, lang } = useI18n();
  const [session, setSession] = useState(loadSession);
  const [now, setNow] = useState(Date.now);
  const [failed, setFailed] = useState(false);
  const [deleting, setDeleting] = useState<string | null>(null);
  const time = elapsed(session, now);
  const running = session.since !== null && time < LONGEST;
  useWakeLock(running);
  useEffect(() => {
    if (!running) return;
    const timer = window.setInterval(() => setNow(Date.now()), 250);
    return () => window.clearInterval(timer);
  }, [running]);

  const change = (to: Session) => { setSession(to); saveSession(to); };
  const toggle = () => {
    const at = Date.now();
    setNow(at);
    change({ ...session, before: elapsed(session, at), since: running ? null : at });
  };
  const finish = () => {
    const saved = addFreePlay({ at: new Date().toISOString(), seconds: Math.round(elapsed(session) / 1000), note: session.note.trim() });
    setFailed(!saved);
    if (saved) change(NEW_SESSION);
  };
  const past = [...allPractice().freePlay].reverse();
  const when = (at: string) => new Date(at).toLocaleString(lang === 'pt' ? 'pt-BR' : 'en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });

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
        {failed && <p role="status">{t('practice.saveFailed')}</p>}
        <label className="practice-note">
          <span className="label">{t('practice.free.note')}</span>
          <textarea rows={5} maxLength={MAX_NOTE} value={session.note} placeholder={t('practice.free.notePlaceholder')}
            onChange={e => change({ ...session, note: e.target.value })} />
        </label>
      </section>
      <section className="card practice-past" aria-labelledby="practice-past">
        <h2 id="practice-past">{t('practice.free.past')}</h2>
        {past.length === 0 ? <p className="muted">{t('practice.free.none')}</p> : (
          <ul>
            {past.map(entry => (
              <li key={entry.at}>
                <div>
                  <p><b className="readout">{clock(entry.seconds * 1000)}</b> <span className="label">{when(entry.at)}</span></p>
                  {entry.note && <p className="practice-past-note">{entry.note}</p>}
                </div>
                <button type="button" className="ibtn" aria-label={t('practice.free.delete', { date: when(entry.at) })} onClick={() => setDeleting(entry.at)}>
                  <Icon name="trash" size={18} />
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
      {deleting && (
        <ConfirmDialog title={t('practice.free.deleteTitle')} note={t('practice.free.deleteNote')} cancelLabel={t('practice.cancel')} confirmLabel={t('practice.delete')}
          onCancel={() => setDeleting(null)} onConfirm={() => { removeFreePlay(deleting); setDeleting(null); }} />
      )}
    </div>
  );
}
