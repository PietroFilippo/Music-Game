import { playNotes, playTimed } from '../audio/sound';
import { useI18n } from '../hooks/useI18n';
import { timingInSeconds, type RhythmTiming } from '../music/timing';

interface Props {
  /** Sounding pitches (MIDI numbers), in order. */
  notes: number[];
  /** Seconds between notes when there is no rhythm. */
  spacing?: number;
  /** Plays the notes in this rhythm instead, with its clicks. */
  rhythm?: RhythmTiming;
  label?: string;
}

// Plays sounding pitches one after another, e.g. the two notes of an interval, or in a measure's rhythm.
export function HearButton({ notes, spacing = 0.6, rhythm, label }: Props) {
  const { t } = useI18n();
  const play = () => {
    if (!rhythm) return playNotes(notes, { spacing });
    const timed = timingInSeconds(notes, rhythm);
    playTimed(timed.notes, timed.clicks);
  };
  return (
    <button type="button" className="hear-button" onClick={play}>
      <span aria-hidden="true">▶</span> {label ?? t('lesson.listen')}
    </button>
  );
}
