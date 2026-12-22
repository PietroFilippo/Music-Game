import { useI18n } from '../hooks/useI18n';
import { clampTempo, TEMPO } from './progress';

/** A tempo to set with a slider, or one beat a minute at a time. */
export function TempoControl({ tempo, onChange, min = TEMPO.min, max = TEMPO.max }: {
  tempo: number;
  onChange: (tempo: number) => void;
  /** The slider's ends; the buttons go past them. */
  min?: number;
  max?: number;
}) {
  const { t } = useI18n();
  const [low, high] = [Math.min(min, tempo), Math.max(max, tempo)];
  const step = (by: number) => onChange(clampTempo(tempo + by));
  return (
    <div className="practice-tempo">
      <button type="button" className="practice-step" aria-label={t('practice.slower')} disabled={tempo <= TEMPO.min} onClick={() => step(-1)}>−</button>
      <span className="setting-slider">
        <input type="range" min={low} max={high} value={tempo} aria-label={t('practice.tempo')} aria-valuetext={t('practice.bpmValue', { n: tempo })}
          style={{ '--fill': `${((tempo - low) / (high - low)) * 100}%` } as React.CSSProperties}
          onChange={e => onChange(clampTempo(Number(e.target.value)))} />
      </span>
      <button type="button" className="practice-step" aria-label={t('practice.faster')} disabled={tempo >= TEMPO.max} onClick={() => step(1)}>+</button>
      <span className="practice-bpm" aria-hidden="true"><b className="readout">{tempo}</b> {t('practice.bpm')}</span>
    </div>
  );
}
