import { COURSE_MODULES } from '../curriculum';
import { DeckQuiz } from '../games/DeckQuiz';
import { fretboardRound } from '../games/fretboard/FretboardQuiz';
import { useI18n } from '../hooks/useI18n';
import { useSettings } from '../SettingsContext';
import { buildReviewDeck } from './session';

/** Up to ten due questions from one module's topics, unscored. */
export function ReviewSession({ moduleId, onExit }: { moduleId: string; onExit: () => void }) {
  const { t } = useI18n();
  const { settings } = useSettings();
  const module = COURSE_MODULES.find(m => m.id === moduleId);
  return (
    <DeckQuiz title={t('review.title', { n: module?.number ?? '' })} scoreAs={null} render={fretboardRound} showTopic onExit={onExit}
      createDeck={() => buildReviewDeck(module?.games ?? [], settings.language, settings.notation)} />
  );
}
