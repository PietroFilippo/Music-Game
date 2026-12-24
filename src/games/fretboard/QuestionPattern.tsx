import type { CSSProperties } from 'react';
import { STAGE_NECK_MAX, useStage } from '../../components/Stage';
import { useI18n } from '../../hooks/useI18n';
import { tabRows } from '../../practice/layout';
import { placeBars } from '../../practice/pattern';
import { PatternView } from '../../practice/PatternView';
import { staffHeight } from '../../practice/staff-room';
import type { PatternDrawing } from './model';

/** The largest the stage draws a pattern, and the height a neck to answer on takes there for its width. */
const LARGEST = 2;
const NECK = 224 / 560;
/** Air around the drawing, and between it and the neck. */
const MARGIN = 32;

/**
 * A pattern in a question: as a printed chart, sized by the width stacked,
 * and in the two-pane stage as large as the pane allows, with the room of a
 * neck to answer on kept under it.
 */
export function QuestionPattern({ pattern, neck }: { pattern: PatternDrawing; neck: boolean }) {
  const { t } = useI18n();
  const { wide, width, height } = useStage();
  const { bars, staff = true, ring, ...chart } = pattern;
  const events = placeBars(bars);
  const units = tabRows(events, bars, { ring }).height + (staff ? staffHeight(events, bars, true).height : 0);
  const free = height - MARGIN - (neck ? Math.min(width, STAGE_NECK_MAX) * NECK : 0);
  const most = wide && width ? Math.min(LARGEST, Math.max(1, free / units)).toFixed(2) : undefined;
  return (
    <div className="question-pattern" style={most ? { '--pattern-most': most } as CSSProperties : undefined}>
      {/* The drawing reads its largest size when it is measured, so another size is another drawing. */}
      <PatternView key={most} bars={bars} label={t(staff ? 'practice.look.chart' : 'practice.look.tab')} staff={staff} ring={ring} chart {...chart} />
    </div>
  );
}
