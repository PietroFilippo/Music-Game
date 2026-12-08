import { useSettings } from '../../SettingsContext';
import { FretboardQuiz } from '../fretboard/FretboardQuiz';
import { createQuestionDeck, type ModuleFiveId } from './questions';

export function ModuleFiveGame({ id, onExit }: { id: ModuleFiveId; onExit: () => void }) {
  const { settings } = useSettings();
  return <FretboardQuiz gameId={id} onExit={onExit}
    createDeck={() => createQuestionDeck(id, settings.language, settings.notation)} />;
}
