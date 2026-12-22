import { useEffect, useState } from 'react';
import { Icon } from '../components/Icon';
import { useI18n } from '../hooks/useI18n';
import { allPractice, lastPracticed, removeSession } from '../store/practice';
import { useProse } from './ExercisePage';
import type { PracticeId } from './ids';
import { exerciseOf, LEVELS, SECTION_IDS } from './library';
import { Past } from './Past';
import { PLAYED_WITH } from './pick';
import { canSwap, LENGTHS, planSession, readsIn, swapBlock, type Block } from './plan';
import { loadPrefs, savePrefs, type SessionPrefs } from './prefs';
import { clearTimed, closeTimed, loadTimed, minutesLeft, saveTimed, startTimed, TIMED_KEY } from './timed';
import { needsWork } from './weak';

const picking = { last: lastPracticed, needsWork };
const plan = (choices: SessionPrefs) => planSession(choices.length, choices, picking);

/** Chooses how long to practice and what, and shows the session before it starts. */
export function SessionSetup({ onStart }: { onStart: () => void }) {
  const { t } = useI18n();
  const say = useProse();
  const [choices, setChoices] = useState(() => loadPrefs().session);
  const [blocks, setBlocks] = useState(() => plan(choices));
  // What was offered in each block before the exercise it has now.
  const [skipped, setSkipped] = useState<Record<number, PracticeId[]>>({});
  const [paused, setPaused] = useState(loadTimed);
  const [failed, setFailed] = useState(false);
  const { sessions } = allPractice();
  const titleOf = (id: PracticeId) => say(exerciseOf(id).title);
  const note = sessions.at(-1)?.note;

  const change = (patch: Partial<SessionPrefs>) => {
    const to = { ...choices, ...patch };
    setChoices(to);
    savePrefs({ session: to });
    setBlocks(plan(to));
    setSkipped({});
  };
  const swap = (index: number) => {
    const before = [...(skipped[index] ?? []), blocks[index].id!];
    const to = swapBlock(blocks, index, choices.length, choices, before, picking);
    const alone = to.length === blocks.length && to.every((block, i) => i === index || block.id === blocks[i].id);
    // With another skill the rest was planned again: nothing was offered in those blocks yet.
    setSkipped(alone ? { ...skipped, [index]: before } : { [index]: before });
    setBlocks(to);
  };
  // Begun, left or ended in another tab.
  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key !== null && event.key !== TIMED_KEY) return;
      setPaused(loadTimed());
      setFailed(false);
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);
  const start = () => {
    const under = loadTimed();
    // One is under way that this screen has not heard of.
    if (under) return setPaused(under);
    saveTimed(startTimed(choices.length, blocks));
    onStart();
  };
  const end = () => {
    const timed = loadTimed();
    const kept = !timed || closeTimed(timed);
    setFailed(!kept);
    if (!kept) return;
    over();
  };
  const over = () => {
    setPaused(null);
    setFailed(false);
    // The exercises just practiced give way to others.
    setBlocks(plan(choices));
  };

  return (
    <div className="practice-free">
      {paused ? (
        <section className="card hero practice-session" aria-labelledby="practice-paused">
          <div>
            <h2 id="practice-paused">{t('practice.session.paused')}</h2>
            <p>{t('practice.session.pausedLeft', { block: t(`practice.block.${paused.blocks[paused.index].kind}`), n: minutesLeft(paused) })}</p>
          </div>
          <div className="practice-buttons">
            <button type="button" className="btn btn-primary" onClick={onStart}><Icon name="play" size={18} /> {t('practice.free.resume')}</button>
            <button type="button" className="btn btn-secondary" onClick={end}>{t('practice.session.end')}</button>
          </div>
          {/* The way on where nothing can be saved. */}
          {failed && <button type="button" className="btn btn-ghost sm" onClick={() => { clearTimed(paused.from); over(); }}>{t('practice.session.drop')}</button>}
        </section>
      ) : (
        <section className="card practice-session" aria-label={t('practice.view.session')}>
          <p className="practice-free-intro">{t('practice.session.intro')}</p>
          {note && (
            <div className="practice-last-note">
              <p className="label">{t('practice.session.lastNote')}</p>
              <p className="practice-past-note">{note}</p>
            </div>
          )}
          <div className="setting">
            <div className="setting-label" aria-hidden="true">{t('practice.session.length')}</div>
            <div className="segmented" role="group" aria-label={t('practice.session.length')}>
              {LENGTHS.map(n => (
                <button key={n} type="button" aria-pressed={n === choices.length} onClick={() => change({ length: n })}>{t('practice.minutes', { n })}</button>
              ))}
            </div>
          </div>
          <div className="practice-filters">
            <Choice label={t('practice.session.focus')} value={choices.section ?? ''}
              options={[['', t('practice.session.anySkill')], ...SECTION_IDS.map(id => [id, t(`practice.section.${id}`)] as const)]}
              onChange={v => change({ section: SECTION_IDS.find(id => id === v) ?? null })} />
            <Choice label={t('practice.filter.level')} value={choices.level} options={LEVELS.map(l => [l, t(`practice.level.${l}`)] as const)}
              onChange={v => change({ level: LEVELS.find(l => l === v)! })} />
            <Choice label={t('practice.filter.hands')} value={choices.hands ?? ''}
              options={[['', t('practice.filter.any')], ...PLAYED_WITH.map(h => [h, t(`practice.with.${h}`)] as const)]}
              onChange={v => change({ hands: PLAYED_WITH.find(h => h === v) ?? null })} />
            {/* Reading as the skill of the session needs no block of its own. */}
            {readsIn(choices.length) && choices.section !== 'reading' && (
              <button type="button" className="toggle-chip practice-warmups" aria-pressed={choices.reading} onClick={() => change({ reading: !choices.reading })}>
                {t('practice.session.reading')}
              </button>
            )}
          </div>
          <ol className="practice-plan" aria-label={t('practice.session.plan')}>
            {blocks.map((block, i) => (
              <PlanRow key={i} block={block} title={block.id ? titleOf(block.id) : t('practice.block.music')}
                about={block.id ? say(exerciseOf(block.id).purpose) : t('practice.music.about')} onSwap={canSwap(blocks, i, choices.length, choices) ? () => swap(i) : undefined} />
            ))}
          </ol>
          <button type="button" className="btn btn-primary btn-block" onClick={start}><Icon name="play" size={18} /> {t('practice.session.start')}</button>
        </section>
      )}
      <div className="practice-before-this">
        <p role="status" className="practice-said">{failed && t('practice.saveFailed')}</p>
        <Past entries={sessions.map(s => ({ ...s, about: s.exercises.map(titleOf).join(' · ') }))} onRemove={removeSession} />
      </div>
    </div>
  );
}

function PlanRow({ block, title, about, onSwap }: { block: Block; title: string; about: string; onSwap?: () => void }) {
  const { t } = useI18n();
  return (
    <li>
      <span className="practice-plan-time readout">{t('practice.minutes', { n: block.minutes })}</span>
      <span className="practice-plan-what">
        {block.id && <span className="label">{t(`practice.block.${block.kind}`)}</span>}
        <b>{title}</b>
        <span className="practice-row-purpose">{about}</span>
      </span>
      {onSwap && (
        <button type="button" className="ibtn" aria-label={t('practice.session.swap', { name: title })} title={t('practice.session.swapHint')} onClick={onSwap}>
          <Icon name="dice" size={18} />
        </button>
      )}
    </li>
  );
}

function Choice({ label, value, options, onChange }: {
  label: string; value: string; options: readonly (readonly [value: string, text: string])[]; onChange: (value: string) => void;
}) {
  return (
    <label className="practice-choice">
      <span className="label">{label}</span>
      <select value={value} onChange={e => onChange(e.target.value)}>
        {options.map(([v, text]) => <option key={v} value={v}>{text}</option>)}
      </select>
    </label>
  );
}
