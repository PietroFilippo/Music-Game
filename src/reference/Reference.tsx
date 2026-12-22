import { useState } from 'react';
import { Icon } from '../components/Icon';
import { ScreenTitle } from '../components/ScreenTitle';
import { noteKey } from '../games/fretboard/model';
import { useI18n } from '../hooks/useI18n';
import { HANDOUT_ROOTS } from '../music/handouts';
import { readStored, writeStored } from '../store/storage';
import { NeckMap, type NoteFilter, type Spelling } from './NeckMap';
import { LABEL_MODES, ShapeSheet, type LabelMode } from './ShapeSheet';

const VIEWS = ['notes', 'triads', 'sevenths'] as const;
type View = typeof VIEWS[number];

interface Prefs {
  view: View;
  /** A key of HANDOUT_ROOTS, e.g. "C" or "Eb". */
  root: string;
  labels: LabelMode;
  filter: NoteFilter;
  spelling: Spelling;
}

const PREFS_KEY = 'musicgame.reference';
const DEFAULTS: Prefs = { view: 'notes', root: 'C', labels: 'degrees', filter: 'all', spelling: '#' };

// What the learner last looked at, so the screen reopens where it was left.
function loadPrefs(): Prefs {
  const saved = readStored(PREFS_KEY);
  if (!saved || typeof saved !== 'object') return DEFAULTS;
  const s = saved as Partial<Record<keyof Prefs, unknown>>;
  const pick = <T,>(value: unknown, allowed: readonly T[], fallback: T) => (allowed.includes(value as T) ? value as T : fallback);
  return {
    view: pick(s.view, VIEWS, DEFAULTS.view),
    root: pick(s.root, HANDOUT_ROOTS.map(noteKey), DEFAULTS.root),
    labels: pick(s.labels, LABEL_MODES, DEFAULTS.labels),
    filter: pick(s.filter, ['all', 'naturals'] as const, DEFAULTS.filter),
    spelling: pick(s.spelling, ['#', 'b'] as const, DEFAULTS.spelling),
  };
}

/** A quick reference: every note on the neck, and the teacher's arpeggio and chord handouts in any key. */
export function Reference({ onBack }: { onBack: () => void }) {
  const { t } = useI18n();
  const [prefs, setPrefs] = useState(loadPrefs);
  const update = (patch: Partial<Prefs>) => setPrefs(current => {
    const next = { ...current, ...patch };
    writeStored(PREFS_KEY, next);
    return next;
  });
  const root = HANDOUT_ROOTS.find(r => noteKey(r) === prefs.root)!;

  return (
    <div className="page reference">
      <header className="topbar" data-tauri-drag-region="deep">
        <button type="button" className="ibtn" aria-label={t('common.back')} onClick={onBack}><Icon name="back" /></button>
        <ScreenTitle id="reference-title">{t('reference.title')}</ScreenTitle>
      </header>
      <main className="page-main reference-main" aria-labelledby="reference-title">
        <div className="segmented ref-views" role="group" aria-label={t('reference.views')}>
          {VIEWS.map(view => (
            <button key={view} type="button" aria-pressed={prefs.view === view} onClick={() => update({ view })}>
              {t(`reference.view.${view}`)}
            </button>
          ))}
        </div>
        {prefs.view === 'notes' ? (
          <NeckMap filter={prefs.filter} spelling={prefs.spelling}
            onFilter={filter => update({ filter })} onSpelling={spelling => update({ spelling })} />
        ) : (
          <ShapeSheet key={prefs.view} kind={prefs.view} root={root} labels={prefs.labels}
            onRoot={r => update({ root: noteKey(r) })} onLabels={labels => update({ labels })} />
        )}
      </main>
    </div>
  );
}
