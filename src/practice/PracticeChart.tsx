import { useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { useElementWidth } from '../hooks/useElementWidth';
import { useI18n } from '../hooks/useI18n';
import { chartRange, type PracticeDay } from './history';

const HEIGHT = 132;
const PAD = { left: 34, right: 14, top: 14, bottom: 22 };

/** How a part's tempo went from one day to the next, with its goal: a filled point is a clean try, a hollow one not yet. */
export function PracticeChart({ days, goal, counted }: { days: readonly PracticeDay[]; goal: number; counted: boolean }) {
  const { t, lang } = useI18n();
  const box = useRef<HTMLDivElement>(null);
  const width = useElementWidth(box, 320);
  const [pointed, setPointed] = useState<number | null>(null);
  const dates = new Intl.DateTimeFormat(lang === 'pt' ? 'pt-BR' : 'en-GB', { day: 'numeric', month: 'short' });
  const date = (day: PracticeDay) => dates.format(new Date(day.at)).replace('.', '');
  const value = (n: number) => t(!counted ? 'practice.bpmValue' : n === 1 ? 'practice.history.change' : 'practice.history.changes', { n });
  const say = (day: PracticeDay) => `${date(day)}: ${value(day.value)}${day.clean === false ? `, ${t('practice.history.notClean')}` : ''}`;

  const [low, high] = chartRange([goal, ...days.map(day => day.value)]);
  const x = (i: number) => (days.length === 1 ? (PAD.left + width - PAD.right) / 2 : PAD.left + (i * (width - PAD.left - PAD.right)) / (days.length - 1));
  const y = (n: number) => PAD.top + ((high - n) * (HEIGHT - PAD.top - PAD.bottom)) / (high - low);
  // The nearest point is read out, so a finger does not have to hit it.
  const point = (e: PointerEvent<SVGSVGElement>) => {
    const at = e.clientX - e.currentTarget.getBoundingClientRect().left;
    setPointed(days.reduce((near, _, i) => (Math.abs(x(i) - at) < Math.abs(x(near) - at) ? i : near), 0));
  };
  const shown = pointed === null || pointed >= days.length ? days.length - 1 : pointed;
  const walk = (e: KeyboardEvent) => {
    const to = { ArrowLeft: shown - 1, ArrowRight: shown + 1, Home: 0, End: days.length - 1 }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    setPointed(Math.min(days.length - 1, Math.max(0, to)));
  };
  const goalName = counted ? t('practice.count.goal', { n: goal }) : t('practice.goal', { n: goal });
  // Under its line where the top of the chart is too close.
  const goalText = y(goal) - PAD.top < 18 ? y(goal) + 14 : y(goal) - 5;

  return (
    // The arrow keys go from day to day, as a finger does; a screen reader has them all in the list.
    <div ref={box} className="practice-chart" tabIndex={days.length > 1 ? 0 : undefined} role="group" aria-label={goalName} onKeyDown={walk}>
      <p className="practice-chart-said" aria-hidden="true">{say(days[shown])}</p>
      <svg width={width} height={HEIGHT} viewBox={`0 0 ${width} ${HEIGHT}`} aria-hidden="true" onPointerMove={point} onPointerDown={point} onPointerLeave={() => setPointed(null)}>
        {[low, high].map(n => (
          <g key={n}>
            <line className="practice-chart-grid" x1={PAD.left} x2={width - PAD.right} y1={y(n)} y2={y(n)} />
            <text x={PAD.left - 8} y={y(n) + 4} textAnchor="end">{n}</text>
          </g>
        ))}
        <line className="practice-chart-goal" x1={PAD.left} x2={width - PAD.right} y1={y(goal)} y2={y(goal)} />
        <text x={PAD.left + 4} y={goalText}>{goalName}</text>
        {days.length > 1 && <polyline className="practice-chart-line" points={days.map((day, i) => `${x(i)},${y(day.value)}`).join(' ')} />}
        {days.map((day, i) => (
          <circle key={day.at} className={day.clean ? 'clean' : undefined} cx={x(i)} cy={y(day.value)} r={i === shown ? 6 : days.length > 30 ? 3 : 4.5} />
        ))}
        <text x={x(0)} y={HEIGHT - 5} textAnchor={days.length > 1 ? 'start' : 'middle'}>{date(days[0])}</text>
        {days.length > 1 && <text x={x(days.length - 1)} y={HEIGHT - 5} textAnchor="end">{date(days[days.length - 1])}</text>}
      </svg>
      <ul className="visually-hidden">{days.map(day => <li key={day.at}>{say(day)}</li>)}</ul>
    </div>
  );
}
