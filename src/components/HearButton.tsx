import { useEffect, useId, useRef } from 'react';
import { playNotes, playTimed, type StopPlayback } from '../audio/sound';
import { useI18n } from '../hooks/useI18n';
import { timingInSeconds, type RhythmTiming } from '../music/timing';
import { Icon } from './Icon';

interface Props {
  /** Sounding pitches (MIDI numbers), in order. */
  notes?: number[];
  /** Seconds between notes when there is no rhythm. */
  spacing?: number;
  /** Plays a measure in its rhythm instead, with its clicks. */
  rhythm?: RhythmTiming;
  label?: string;
  /** Let the playback finish when the button goes away (a new round still stops it). */
  keepPlaying?: boolean;
  /** Said by screen readers after the label, which stays the button's name: e.g. "cut time" for a label with ¢. */
  description?: string;
}

// Plays sounding pitches one after another, e.g. the two notes of an interval,
// or a measure in its rhythm. A new playback anywhere stops the one before, and
// leaving the screen (a lesson step, a quiz round) stops this button's playback,
// unless `keepPlaying` lets it finish (the quiz stops it when the round changes).
export function HearButton({ notes = [], spacing = 0.6, rhythm, label, keepPlaying = false, description }: Props) {
  const { t } = useI18n();
  const describedBy = useId();
  const stop = useRef<StopPlayback | null>(null);
  const keep = useRef(keepPlaying);
  keep.current = keepPlaying;
  useEffect(() => () => { if (!keep.current) stop.current?.(); }, []);
  const play = () => {
    if (rhythm) {
      const timed = timingInSeconds(rhythm);
      stop.current = playTimed(timed.notes, timed.clicks);
    } else {
      stop.current = playNotes(notes, { spacing });
    }
  };
  const button = (
    <button type="button" className="hear-button" onClick={play} aria-describedby={description ? describedBy : undefined}>
      <Icon name="sound" size={18} /> {label ?? t('lesson.listen')}
    </button>
  );
  if (!description) return button;
  return <>{button}<span id={describedBy} hidden>{description}</span></>;
}
