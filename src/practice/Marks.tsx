import { useI18n } from '../hooks/useI18n';
import type { Exercise } from './library';

/** The marks an exercise uses, in the order they are explained. */
export function marksOf({ parts }: Exercise): string[] {
  const events = parts.flatMap(p => p.bars.flatMap(b => b.events));
  const strokes = new Set(events.map(e => e.stroke));
  const reached = new Set(events.map(e => e.reach));
  const fingers = events.map(e => e.finger).filter(Boolean);
  const has = (used: boolean, mark: string) => (used ? [mark] : []);
  return [
    'number',
    parts.some(p => p.clicks && p.clicks !== 'every') ? 'countSome' : 'count',
    ...has(parts.some(p => p.groups), 'groups'),
    'rhythm',
    ...has(strokes.has('D'), 'down'), ...has(strokes.has('U'), 'up'),
    ...has(['t', 'i', 'm', 'a'].some(f => strokes.has(f as 't')), 'plucked'), ...has(strokes.has('T'), 'tap'),
    ...has(fingers.length > 0, 'fingers'),
    ...has(parts.some(p => p.bars.some(b => b.root)), 'degrees'),
    ...has(reached.has('h'), 'h'), ...has(reached.has('p'), 'p'), ...has(reached.has('s'), 's'),
    ...has(events.some(e => e.notes.some(n => n.bend !== undefined)), 'bend'), ...has(reached.has('r'), 'release'),
    ...has(events.some(e => e.vibrato || e.reach === 'v'), 'vibrato'),
    ...has(reached.has('='), 'held'),
    ...has(events.some(e => e.notes.some(n => n.dead)), 'dead'),
    ...has(events.some(e => e.short), 'short'),
    ...has(events.some(e => e.palm), 'palm'),
    ...has(parts.some(p => p.ring), 'ring'),
  ];
}

/** What the marks on this exercise's tabs mean. */
export function Marks({ exercise }: { exercise: Exercise }) {
  const { t } = useI18n();
  return (
    <ul className="practice-marks">
      {marksOf(exercise).map(mark => <li key={mark}>{t(`practice.mark.${mark}`)}</li>)}
    </ul>
  );
}
