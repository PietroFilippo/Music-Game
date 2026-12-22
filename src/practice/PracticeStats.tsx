import { Icon } from '../components/Icon';
import { useI18n } from '../hooks/useI18n';
import { allPractice, practicedSince, type ExerciseRecord } from '../store/practice';
import { daysAgo } from './ExerciseList';
import { useProse } from './ExercisePage';
import { practiceDays } from './history';
import type { PracticeId } from './ids';
import { EXERCISE_COUNT, exerciseOf } from './library';
import { PracticeChart } from './PracticeChart';

const DAY = 24 * 60 * 60 * 1000;

/** What was practiced on the guitar: the time lately, and how the tempo of each exercise went. */
export function PracticeStats({ onOpen }: { onOpen: (id: PracticeId) => void }) {
  const { t, lang } = useI18n();
  const say = useProse();
  const log = allPractice();
  const practiced = (Object.entries(log.exercises) as [PracticeId, ExerciseRecord][]).filter(([, record]) => record.runs.length > 0)
    .sort(([, a], [, b]) => b.runs.at(-1)!.at.localeCompare(a.runs.at(-1)!.at));
  const time = (days: number) => {
    const minutes = Math.round(practicedSince(new Date(Date.now() - days * DAY)) / 60);
    return minutes < 60 ? t('practice.minutes', { n: minutes }) : t('practice.history.hours', { h: Math.floor(minutes / 60), m: String(minutes % 60).padStart(2, '0') });
  };

  return (
    <section className="stats-practice" aria-labelledby="stats-practice">
      <h2 id="stats-practice">{t('practice.history.title')}</h2>
      <div className="stats-tiles">
        <div className="stats-tile"><b className="readout">{time(7)}</b><span>{t('practice.history.week')}</span></div>
        <div className="stats-tile"><b className="readout">{time(30)}</b><span>{t('practice.history.month')}</span></div>
        <div className="stats-tile"><b className="readout">{practiced.length}/{EXERCISE_COUNT}</b><span>{t('practice.history.exercises')}</span></div>
      </div>
      <div className="practice-histories">
        {practiced.map(([id, record]) => {
          const { title, parts, count } = exerciseOf(id);
          const goalOf = (part: typeof parts[number]) => count?.goal ?? part.tempo.goal;
          const played = parts.map(part => ({ part, days: practiceDays(record.runs, part.id, !!count) })).filter(({ days }) => days.length > 0);
          const done = parts.filter(part => (record.parts[part.id]?.best ?? 0) >= goalOf(part)).length;
          return (
            <details key={id} className="card practice-history">
              <summary>
                <span className="practice-row-title">{say(title)}</span>
                <span className="practice-row-purpose">{daysAgo(record.runs.at(-1)!.at, lang)} · {t('practice.partsDone', { done, total: parts.length })}</span>
                <Icon name="chevronDown" size={18} />
              </summary>
              {played.map(({ part, days }) => (
                <div key={part.id} className="practice-history-part">
                  <h3>{say(part.name)}</h3>
                  <PracticeChart days={days} goal={goalOf(part)} counted={!!count} />
                </div>
              ))}
              {played.length === 0 && <p className="muted">{t('practice.history.nothing')}</p>}
              <button type="button" className="btn btn-secondary sm" onClick={() => onOpen(id)}>{t('practice.pick.open')} <Icon name="arrowRight" size={18} /></button>
            </details>
          );
        })}
      </div>
    </section>
  );
}
