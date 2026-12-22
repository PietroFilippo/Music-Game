import { useState } from 'react';
import { Icon } from '../components/Icon';
import { ScreenTitle } from '../components/ScreenTitle';
import { useI18n } from '../hooks/useI18n';
import { ExerciseList } from './ExerciseList';
import { FreePlay } from './FreePlay';
import type { PracticeId } from './ids';
import { Metronome } from './Metronome';
import { loadPrefs, savePrefs, VIEWS, type View } from './prefs';
import { SessionSetup } from './SessionSetup';

interface Props {
  /** The exercise the learner comes back from: the list goes on from its place. */
  from?: PracticeId | null;
  /** Back from a timed session. */
  session?: boolean;
  onBack: () => void;
  onOpen: (id: PracticeId) => void;
  /** Opens the timed session under way. */
  onSession: () => void;
}

/** The practice section: exercises to choose from, timed sessions, a metronome, and free play. */
export function Practice({ from = null, session = false, onBack, onOpen, onSession }: Props) {
  const { t } = useI18n();
  const [view, setView] = useState<View>(() => (from ? 'exercises' : session ? 'session' : loadPrefs().view));
  // The way back to an exercise's place is taken once, not every time the list is shown again.
  const [returned, setReturned] = useState(from);
  const show = (to: View) => { setView(to); setReturned(null); savePrefs({ view: to }); };
  return (
    <div className="page practice">
      <header className="topbar" data-tauri-drag-region="deep">
        <button type="button" className="ibtn" aria-label={t('common.back')} onClick={onBack}><Icon name="back" /></button>
        <ScreenTitle id="practice-title">{t('practice.title')}</ScreenTitle>
      </header>
      <main className="page-main practice-main" aria-labelledby="practice-title">
        <div className="segmented practice-views" role="group" aria-label={t('practice.views')}>
          {VIEWS.map(v => (
            <button key={v} type="button" aria-pressed={view === v} onClick={() => show(v)}>{t(`practice.view.${v}`)}</button>
          ))}
        </div>
        {view === 'exercises' && <ExerciseList from={returned} onOpen={onOpen} />}
        {view === 'session' && <SessionSetup onStart={onSession} />}
        {view === 'metronome' && <Metronome />}
        {view === 'free' && <FreePlay />}
      </main>
    </div>
  );
}
