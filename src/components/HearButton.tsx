import { useEffect, useRef } from 'react';
import { playNotes, playTimed, type StopPlayback } from '../audio/sound';
import { useI18n } from '../hooks/useI18n';
import { timingInSeconds, type RhythmTiming } from '../music/timing';

interface Props {
  /** Sounding pitches (MIDI numbers), in order. */
  notes?: number[];
  /** Seconds between notes when there is no rhythm. */
  spacing?: number;
  /** Plays a measure in its rhythm instead, with its clicks. */
  rhythm?: RhythmTiming;
  label?: string;
}

// Plays sounding pitches one after another, e.g. the two notes of an interval,
// or a measure in its rhythm. A new playback anywhere stops the one before, and
// leaving the screen (a lesson step, a quiz round) stops this button's playback.
export function HearButton({ notes = [], spacing = 0.6, rhythm, label }: Props) {
  const { t } = useI18n();
  const stop = useRef<StopPlayback | null>(null);
  useEffect(() => () => stop.current?.(), []);
  const play = () => {
    if (rhythm) {
      const timed = timingInSeconds(rhythm);
      stop.current = playTimed(timed.notes, timed.clicks);
    } else {
      stop.current = playNotes(notes, { spacing });
    }
  };
  return (
    <button type="button" className="hear-button" onClick={play}>
      <span aria-hidden="true">▶</span> {label ?? t('lesson.listen')}
    </button>
  );
}
