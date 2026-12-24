import { useSettings } from '../../SettingsContext';
import { FretboardQuiz } from '../fretboard/FretboardQuiz';
import { createQuestionDeck, type ModuleSixId } from './questions';

export function ModuleSixGame({ id, onExit }: { id: ModuleSixId; onExit: () => void }) {
  const { settings } = useSettings();
  return <FretboardQuiz gameId={id} onExit={onExit}
    createDeck={() => createQuestionDeck(id, settings.language, settings.notation)} />;
}
