import { Icon } from '../components/Icon';
import { useI18n } from '../hooks/useI18n';
import { LEVELS, type Exercise } from './library';

/** What an exercise is, at a glance: its technique, level, time and styles, and what plays it when that is not a pick. */
export function Labels({ exercise: { technique, level, minutes, styles, hands, warmup }, all = false }: {
  exercise: Exercise;
  /** On the exercise's own page: what plays it is always said. */
  all?: boolean;
}) {
  const { t } = useI18n();
  const rank = LEVELS.indexOf(level);
  return (
    <span className="practice-labels">
      <span className="chip practice-technique">{t(`practice.technique.${technique}`)}</span>
      <span className="chip">
        <svg className="practice-level" viewBox="0 0 13 10" width={13} height={10} aria-hidden="true">
          {LEVELS.map((l, i) => <rect key={l} x={i * 5} y={7 - i * 3.5} width={3} height={3 + i * 3.5} className={i <= rank ? 'on' : undefined} />)}
        </svg>
        {t(`practice.level.${level}`)}
      </span>
      <span className="chip"><Icon name="clock" size={12} />{t('practice.minutes', { n: minutes })}</span>
      {warmup && <span className="chip">{t('practice.warmup')}</span>}
      {(all || hands === 'fingers' || hands === 'hybrid') && <span className="chip">{t(`practice.hands.${hands}`)}</span>}
      {styles.map(style => <span key={style} className="chip">{t(`practice.style.${style}`)}</span>)}
    </span>
  );
}
