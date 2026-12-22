import { useEffect, useRef, useState, type FormEvent } from 'react';
import type { LoopPlan } from '../audio/loop';
import { Icon } from '../components/Icon';
import { focusIfLost } from '../hooks/screen';
import { useI18n } from '../hooks/useI18n';
import { practiceRecord, recordRun, settleRun, type PracticeRun } from '../store/practice';
import type { Onward } from './ExercisePage';
import { useInSession, useWithin } from './in-session';
import type { Exercise, Part } from './library';
import { usePlayer } from './usePlayer';

const BEAT = 48;
/** A clock heard as clicks: four to get ready, one to begin, the last three seconds, and one to stop. A beat is a second. */
export const clockPlan = (seconds: number): LoopPlan => ({
  beat: BEAT,
  length: seconds * BEAT + BEAT / 2,
  voices: [],
  clicks: [{ tick: 0, level: 2 }, ...[3, 2, 1].map(left => ({ tick: (seconds - left) * BEAT, level: 1 as const })), { tick: seconds * BEAT, level: 2 }],
  countIn: { length: 4 * BEAT, clicks: [0, 1, 2, 3].map(beat => ({ tick: beat * BEAT, level: 1 as const })) },
});

/** The controls of an exercise counted against the clock: how many chord changes fit in a minute. */
export function CountedMinute({ exercise, part, onward }: { exercise: Exercise; part: Part; onward: Onward }) {
  const { t } = useI18n();
  const { id } = exercise;
  const { seconds, goal } = exercise.count!;
  const player = usePlayer();
  const { playing } = player;
  const [ended, setEnded] = useState<PracticeRun | null>(null);
  const [typed, setTyped] = useState('');
  const [told, setTold] = useState<{ n: number; best: boolean } | null>(null);
  const [silent, setSilent] = useState(false);
  const [unsaved, setUnsaved] = useState(false);
  const best = practiceRecord(id)?.parts[part.id]?.best;
  const field = useRef<HTMLInputElement>(null);
  const goOn = useRef<HTMLButtonElement>(null);
  const asked = useRef(false);
  useEffect(() => {
    if (ended) focusIfLost(field.current);
    else if (asked.current) focusIfLost(goOn.current);
    asked.current = !!ended;
  }, [ended]);
  useInSession(!!playing || !!ended, player.stop);
  const within = useWithin();

  const begin = () => {
    setTold(null);
    setEnded(null);
    setTyped('');
    setUnsaved(false);
    setSilent(!player.start(clockPlan(seconds), {
      tempo: 60, laps: 1,
      onEnd: ({ finished }) => {
        if (!finished) return;
        const run = { at: new Date().toISOString(), part: part.id, tempo: 0, clean: null, seconds, ...within() };
        setUnsaved(!recordRun(id, run));
        setEnded(run);
      },
    }));
  };
  const n = Number(typed);
  const save = (e: FormEvent) => {
    e.preventDefault();
    if (!ended || !(n >= 1)) return;
    setUnsaved(!settleRun(id, ended, { count: n }, { result: n }));
    setTold({ n, best: n > (best ?? 0) });
    setEnded(null);
  };
  const reached = !!told && told.n >= goal;

  const status = (
    <div role="status" className="practice-told">
      {silent && <p>{t('practice.noSound')}</p>}
      {told && <p>{t(reached ? 'practice.told.countGoal' : told.best ? 'practice.told.countBest' : 'practice.told.count', { n: told.n })}</p>}
      {unsaved && !ended && <p>{t('practice.saveFailed')}</p>}
    </div>
  );
  if (ended) {
    return (
      <>
        {status}
        <form className="practice-ask" onSubmit={save}>
          <label className="practice-question" htmlFor="practice-count">{t('practice.count.ask')}</label>
          <div className="actions">
            <input ref={field} id="practice-count" className="practice-number readout" type="number" inputMode="numeric" min={1} max={999}
              value={typed} onChange={e => setTyped(e.target.value)} />
            <button type="submit" className="btn btn-primary" disabled={!(n >= 1 && n <= 999)}>{t('practice.count.save')}</button>
            <button type="button" className="btn btn-ghost practice-skip" onClick={() => setEnded(null)}>{t('practice.skip')}</button>
          </div>
        </form>
      </>
    );
  }
  return (
    <>
      {status}
      {reached && (
        <button ref={goOn} type="button" className="btn btn-primary btn-block" onClick={onward.go}>
          {onward.label} <Icon name="arrowRight" size={18} />
        </button>
      )}
      <div className="practice-buttons">
        <button ref={reached ? undefined : goOn} type="button" className={`btn ${reached ? 'btn-secondary' : 'btn-primary'}`} onClick={() => (playing ? player.stop() : begin())}>
          <Icon name={playing ? 'stop' : 'clock'} size={18} /> {t(playing ? 'practice.stop' : 'practice.count.start')}
        </button>
        {playing && (
          <span className="practice-clock readout" role="timer" aria-label={t('practice.count.time')}>
            {playing.countIn > 0 ? t('practice.countIn', { n: playing.countIn }) : t('practice.count.left', { n: Math.max(0, seconds - playing.beat) })}
          </span>
        )}
      </div>
      <div className="practice-line">
        <span>{playing ? t('practice.count.running')
          : `${t('practice.count.goal', { n: goal })}${best !== undefined ? ` · ${t('practice.count.best', { n: best })}` : ''}`}</span>
      </div>
    </>
  );
}
