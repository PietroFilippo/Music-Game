import { useMemo, type ComponentProps } from 'react';
import { useI18n } from '../hooks/useI18n';
import { chartSound } from '../music/chart';
import { METERS } from '../music/timing';
import { usePlayer } from '../practice/usePlayer';
import { ChartNotation } from './ChartNotation';
import { Icon } from './Icon';

interface Props extends Omit<ComponentProps<typeof ChartNotation>, 'playing'> {
  /** Beats a minute. */
  tempo: number;
  /** Writes the order the measures are played in under the chart, the one being played lit. */
  showOrder?: boolean;
}

/**
 * A chart with a Listen button that plays it as written, repeats and jumps
 * included, after a measure of clicks, as soft as Listen's elsewhere; a light follows the measure on the
 * page. A new Listen anywhere, a new round or leaving the screen stops it.
 */
export function PlayableChart({ tempo, showOrder = false, ...chart }: Props) {
  const { t } = useI18n();
  const { playing, start, stop } = usePlayer();
  const { plan, order } = useMemo(() => chartSound(chart.chart), [chart.chart]);
  const { measure, beat } = METERS[chart.chart.meter];
  // The count-in lights nothing: the first measure lights up when it is played.
  const now = playing && !playing.countIn ? Math.min(order.length - 1, Math.floor(playing.beat / (measure / beat))) : null;
  return (
    <div className="playable-chart">
      <ChartNotation {...chart} playing={now === null ? null : order[now].index} />
      {showOrder && (
        <ol className="chart-order readout" aria-label={t('chart.order')}>
          {order.map(({ index }, i) => <li key={i} className={i === now ? 'on' : ''}>{index + 1}</li>)}
        </ol>
      )}
      <button type="button" className="hear-button" onClick={() => (playing ? stop() : start(plan, { tempo, laps: 1, clickGain: 1 }))}>
        <Icon name={playing ? 'stop' : 'sound'} size={18} /> {t(playing ? 'practice.stop' : 'lesson.listen')}
      </button>
    </div>
  );
}
