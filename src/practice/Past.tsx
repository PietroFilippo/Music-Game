import { memo, useState } from 'react';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { Icon } from '../components/Icon';
import { useI18n } from '../hooks/useI18n';
import { clock } from './session';

export interface PastEntry {
  /** What it is known by, when that is not its date. */
  from?: string;
  at: string;
  seconds: number;
  note: string;
  /** What was practiced. */
  about?: string;
}

const idOf = ({ from, at }: PastEntry) => from ?? at;

/** What was kept before, the newest first. Apart from the clock above it, which draws its part of the screen four times a second. */
export const Past = memo(function Past({ entries, onRemove }: { entries: readonly PastEntry[]; onRemove: (id: string) => boolean }) {
  const { t, lang } = useI18n();
  const [deleting, setDeleting] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const dates = new Intl.DateTimeFormat(lang === 'pt' ? 'pt-BR' : 'en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  return (
    <section className="card practice-past" aria-labelledby="practice-past">
      <h2 id="practice-past">{t('practice.free.past')}</h2>
      <p role="status">{failed && t('practice.saveFailed')}</p>
      {entries.length === 0 ? <p className="muted">{t('practice.free.none')}</p> : (
        <ul>
          {[...entries].reverse().map(entry => {
            const date = dates.format(new Date(entry.at));
            return (
              <li key={idOf(entry)}>
                <div>
                  <p><b className="readout">{clock(entry.seconds * 1000)}</b> <span className="label">{date}</span></p>
                  {entry.about && <p className="practice-row-purpose">{entry.about}</p>}
                  {entry.note && <p className="practice-past-note">{entry.note}</p>}
                </div>
                <button type="button" className="ibtn" aria-label={t('practice.free.delete', { date })} onClick={() => setDeleting(idOf(entry))}>
                  <Icon name="trash" size={18} />
                </button>
              </li>
            );
          })}
        </ul>
      )}
      {deleting && (
        <ConfirmDialog title={t('practice.free.deleteTitle')} note={t('practice.free.deleteNote')} cancelLabel={t('practice.cancel')} confirmLabel={t('practice.delete')}
          onCancel={() => setDeleting(null)} onConfirm={() => { setFailed(!onRemove(deleting)); setDeleting(null); }} />
      )}
    </section>
  );
});
