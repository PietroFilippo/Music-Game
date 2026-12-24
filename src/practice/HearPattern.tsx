import { useEffect, useRef } from 'react';
import { startLoop, type LoopHandle } from '../audio/loop';
import { Icon } from '../components/Icon';
import { useI18n } from '../hooks/useI18n';
import { patternPlan, type PatternSound } from './pattern';

interface Props {
  sound: PatternSound;
  label?: string;
  /** Let the playback finish when the button goes away (a new round still stops it). */
  keepPlaying?: boolean;
}

/**
 * Listen for a pattern, in questions and lessons: a measure of clicks, then
 * the pattern once, with its accents, bends and slurs. HearButton plays single
 * plucks; this needs the loop player. Like it, a new playback anywhere stops
 * the one before, and so does leaving the screen, unless `keepPlaying`.
 */
export function HearPattern({ sound: { bars, tempo, ring }, label, keepPlaying = false }: Props) {
  const { t } = useI18n();
  const playing = useRef<LoopHandle | null>(null);
  const keep = useRef(keepPlaying);
  keep.current = keepPlaying;
  useEffect(() => () => { if (!keep.current) playing.current?.stop(); }, []);
  const play = () => {
    // The clicks as soft as Listen's, or they would cover the accents.
    playing.current = startLoop(patternPlan(bars, { ring, legato: true }), { tempo, laps: 1, clickGain: 1 });
  };
  return (
    <button type="button" className="hear-button" onClick={play}>
      <Icon name="sound" size={18} /> {label ?? t('lesson.listen')}
    </button>
  );
}
