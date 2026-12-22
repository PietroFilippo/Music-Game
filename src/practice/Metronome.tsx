import { useRef, useState, type ReactNode } from 'react';
import type { LoopPlan } from '../audio/loop';
import { Icon } from '../components/Icon';
import { useI18n } from '../hooks/useI18n';
import { useInSession } from './in-session';
import { CLICK_MODES, CLICKED } from './pattern';
import { BEATS_IN_BAR, loadPrefs, savePrefs, SUBDIVISIONS, type MetronomePrefs } from './prefs';
import { clampTempo } from './progress';
import { TempoControl } from './TempoControl';
import { usePlayer } from './usePlayer';

const BEAT = 48;
/** Taps further apart than this, in milliseconds, begin a new tempo. */
const TAP_GAP = 2000;
const TAPS = 6;

/** The beats of a bar that are clicked, from 0. Clicking on some of them only exists in bars of four. */
export const clickedBeats = ({ beats, on }: Pick<MetronomePrefs, 'beats' | 'on'>): readonly number[] =>
  (beats === 4 ? CLICKED[on] : Array.from({ length: beats }, (_, i) => i));

export function metronomePlan({ beats, subdivision, on, accent }: Omit<MetronomePrefs, 'tempo'>): LoopPlan {
  return {
    beat: BEAT, length: beats * BEAT, voices: [], countIn: { length: 0, clicks: [] },
    clicks: clickedBeats({ beats, on }).flatMap(beat => Array.from({ length: subdivision }, (_, i) => ({
      tick: beat * BEAT + (i * BEAT) / subdivision,
      level: i > 0 ? 0 as const : beat === 0 && accent ? 2 as const : 1 as const,
    }))),
  };
}

/** The tempo of the last taps, or null while there is only one. */
export function tappedTempo(taps: readonly number[]): number | null {
  if (taps.length < 2) return null;
  return clampTempo(60_000 / ((taps[taps.length - 1] - taps[0]) / (taps.length - 1)));
}

/** A metronome that remembers how it was set. */
export function Metronome() {
  const { t } = useI18n();
  const [prefs, setPrefs] = useState(() => loadPrefs().metronome);
  const [silent, setSilent] = useState(false);
  const player = usePlayer();
  const { playing } = player;
  const taps = useRef<number[]>([]);
  useInSession(false, player.stop);

  const begin = (set: MetronomePrefs) => setSilent(!player.start(metronomePlan(set), { tempo: set.tempo, countIn: false }));
  const change = (patch: Partial<MetronomePrefs>) => {
    const to = { ...prefs, ...patch };
    setPrefs(to);
    savePrefs({ metronome: to });
    if (!playing) return;
    // A new tempo is taken up while it plays; another bar starts it again.
    if (patch.tempo !== undefined) player.setTempo(patch.tempo);
    else begin(to);
  };
  const tap = (now: number) => {
    const { current } = taps;
    taps.current = [...(now - (current.at(-1) ?? -Infinity) > TAP_GAP ? [] : current), now].slice(-TAPS);
    const tempo = tappedTempo(taps.current);
    if (tempo !== null) change({ tempo });
  };
  const clicked = clickedBeats(prefs);

  return (
    <section className="card practice-metronome" aria-label={t('practice.view.metronome')}>
      <p className="practice-big readout" aria-hidden="true">{prefs.tempo}<small>{t('practice.bpm')}</small></p>
      <div className="practice-beats" aria-hidden="true">
        {Array.from({ length: prefs.beats }, (_, i) => (
          <span key={i} className={`${playing?.beat === i ? 'now' : ''}${i === 0 && prefs.accent ? ' first' : ''}${clicked.includes(i) ? '' : ' quiet'}`}>{i + 1}</span>
        ))}
      </div>
      <TempoControl tempo={prefs.tempo} min={40} max={208} onChange={tempo => change({ tempo })} />
      <div className="practice-buttons">
        <button type="button" className={`btn ${playing ? 'btn-secondary' : 'btn-primary'}`} onClick={() => (playing ? player.stop() : begin(prefs))}>
          <Icon name={playing ? 'stop' : 'play'} size={18} /> {t(playing ? 'practice.stop' : 'practice.metronome.start')}
        </button>
        <button type="button" className="btn btn-secondary" title={t('practice.metronome.tapHint')}
          // Taken when the finger lands, not when it leaves; a key press has no pointer.
          onPointerDown={e => { if (e.button === 0) tap(e.timeStamp); }} onClick={e => { if (e.detail === 0) tap(e.timeStamp); }}>
          {t('practice.metronome.tap')}
        </button>
      </div>
      <p role="status" className="practice-said">{silent && t('practice.noSound')}</p>
      <Options label={t('practice.metronome.beats')} values={BEATS_IN_BAR} value={prefs.beats} onChange={beats => change({ beats })} />
      <Options label={t('practice.metronome.subdivision')} values={SUBDIVISIONS} value={prefs.subdivision} onChange={subdivision => change({ subdivision })} />
      {prefs.beats === 4 && (
        <Options label={t('practice.metronome.on')} values={CLICK_MODES} value={prefs.on} text={on => t(`practice.metronome.on.${on}`)} onChange={on => change({ on })} />
      )}
      <div className="setting setting-row">
        <span className="setting-name" id="practice-accent">{t('practice.metronome.accent')}</span>
        <button type="button" className="switch" role="switch" aria-checked={prefs.accent} aria-labelledby="practice-accent" onClick={() => change({ accent: !prefs.accent })}><span /></button>
      </div>
    </section>
  );
}

function Options<T extends string | number>({ label, values, value, text = String, onChange }: {
  label: string; values: readonly T[]; value: T; text?: (value: T) => ReactNode; onChange: (value: T) => void;
}) {
  return (
    <div className="setting">
      <div className="setting-label" aria-hidden="true">{label}</div>
      <div className="segmented" role="group" aria-label={label}>
        {values.map(v => <button key={v} type="button" aria-pressed={v === value} onClick={() => onChange(v)}>{text(v)}</button>)}
      </div>
    </div>
  );
}
