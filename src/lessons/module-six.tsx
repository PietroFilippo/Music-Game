import type { ModuleSixId } from '../games/module-six/questions';
import type { LessonProps } from './index';
import { ChartLesson, type ChartLessonId } from './module-six-charts';
import { MarkLesson, type MarkLessonId } from './module-six-marks';
import { FineRhythmLesson, type FineRhythmLessonId } from './module-six-rhythm';

/** Module 6's lessons, in three files: finer rhythms, how a note is played, and what a chart says to play. */
export function ModuleSixLesson({ id, ...props }: LessonProps & { id: ModuleSixId }) {
  switch (id) {
    case 'articulacoes':
    case 'ligados-bends': return <MarkLesson {...props} id={id satisfies MarkLessonId} />;
    case 'cifras-ritmo':
    case 'repeticoes':
    case 'partitura-inteira': return <ChartLesson {...props} id={id satisfies ChartLessonId} />;
    default: return <FineRhythmLesson {...props} id={id satisfies FineRhythmLessonId} />;
  }
}
