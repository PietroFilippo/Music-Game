import { LessonShell } from '../components/LessonShell';
import { useI18n } from '../hooks/useI18n';
import type { LessonProps } from './index';

export type FineRhythmLessonId = 'semicolcheias' | 'colcheia-pontuada' | 'tercinas' | 'swing';

export function FineRhythmLesson({ id, onExit, onPractice }: LessonProps & { id: FineRhythmLessonId }) {
  const { t } = useI18n();
  return <LessonShell title={t(`games.${id}`)} steps={[{ title: '…', body: null }]} onExit={onExit} onPractice={onPractice} />;
}
