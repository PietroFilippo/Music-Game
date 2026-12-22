import { useId, useRef, type CSSProperties, type KeyboardEvent } from 'react';
import { DIFFICULTY_SECONDS } from '../hooks/useAnswerTimer';
import { useI18n } from '../hooks/useI18n';
import { noteLabel } from '../music/notes';
import { AUTO_DELAY_MAX_MS, AUTO_DELAY_MIN_MS, useSettings } from '../SettingsContext';
import { ADVANCE_MODES, DIFFICULTIES, NOTATIONS, type Language } from '../types';
import { APPEARANCE_PREFERENCES, DEFAULT_CUSTOM, THEME_IDS, themePalette, type ThemeId } from '../theme/themes';
import { DesktopSettings } from '../desktop/DesktopSettings';
import { ProgressTransfer } from './ProgressTransfer';
import { Sheet } from './Sheet';

interface Option<T> {
  value: T;
  label: string;
}

// English first: it is the default language.
const LANGUAGE_OPTIONS: Option<Language>[] = [{ value: 'en', label: 'English' }, { value: 'pt', label: 'Português' }];

function Segmented<T extends string>({ label, hint, value, options, onChange }: {
  label: string;
  hint?: string;
  value: T;
  options: Option<T>[];
  onChange: (value: T) => void;
}) {
  const id = useId();
  return (
    <div className="setting">
      <div className="setting-label" id={id}>{label}</div>
      <div className="segmented" role="group" aria-labelledby={id}>
        {options.map(o => (
          <button key={o.value} type="button" aria-pressed={o.value === value} onClick={() => onChange(o.value)}>
            {o.label}
          </button>
        ))}
      </div>
      {hint && <p className="setting-hint">{hint}</p>}
    </div>
  );
}

const RADIO_KEYS: Record<string, number> = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 };

/** One theme as a radio: a small picture of it in the appearance on screen, and its name. */
function ThemeCard({ theme, checked, onSelect, cardRef }: {
  theme: ThemeId; checked: boolean; onSelect: () => void; cardRef: (el: HTMLButtonElement | null) => void;
}) {
  const { t } = useI18n();
  const { settings, appearance } = useSettings();
  const p = themePalette(theme, appearance, settings.customTheme);
  return (
    <button ref={cardRef} type="button" role="radio" aria-checked={checked} tabIndex={checked ? 0 : -1}
      className="theme-card" onClick={onSelect}>
      <span className="theme-preview" aria-hidden="true" style={{ background: p.bg, borderColor: p.line }}>
        <span className="theme-preview-card" style={{ background: p.surface, borderColor: p.line }}>
          <span className="theme-preview-text" style={{ color: p.fg }}>Aa</span>
          <span className="theme-preview-line" style={{ background: p.muted }} />
        </span>
        <span className="theme-preview-swatches">
          <span style={{ background: p.accent }} />
          <span style={{ background: p.root }} />
        </span>
      </span>
      <span className="theme-name">{t(`theme.${theme}`)}</span>
    </button>
  );
}

/** Appearance (System, Light, Dark) and the theme cards; Custom shows its two colours. */
function ThemeSettings() {
  const { t } = useI18n();
  const { settings, setAppearance, setTheme, setCustomTheme } = useSettings();
  const themeId = useId();
  const canvasId = useId();
  const accentId = useId();
  const cards = useRef<(HTMLButtonElement | null)[]>([]);
  const { canvas, accent } = settings.customTheme;

  // A radio group: the arrow keys move the choice, Home and End jump to the ends.
  const onKeyDown = (e: KeyboardEvent) => {
    const at = THEME_IDS.indexOf(settings.theme);
    const n = THEME_IDS.length;
    const next = e.key === 'Home' ? 0 : e.key === 'End' ? n - 1 : e.key in RADIO_KEYS ? (at + RADIO_KEYS[e.key] + n) % n : -1;
    if (next < 0) return;
    e.preventDefault();
    setTheme(THEME_IDS[next]);
    cards.current[next]?.focus();
  };

  return (
    <div className="setting-group">
      <Segmented label={t('settings.appearance')} value={settings.appearance} onChange={setAppearance}
        hint={t('settings.appearanceHint')}
        options={APPEARANCE_PREFERENCES.map(value => ({ value, label: t(`settings.appearance.${value}`) }))} />
      <div className="setting">
        <div className="setting-label" id={themeId}>{t('settings.theme')}</div>
        <div className="theme-grid" role="radiogroup" aria-labelledby={themeId} onKeyDown={onKeyDown}>
          {THEME_IDS.map((theme, i) => (
            <ThemeCard key={theme} theme={theme} checked={settings.theme === theme} onSelect={() => setTheme(theme)}
              cardRef={el => { cards.current[i] = el; }} />
          ))}
        </div>
      </div>
      {settings.theme === 'custom' && (
        <div className="theme-custom">
          <div className="theme-colors">
            <div className="color-field">
              <input id={canvasId} type="color" value={canvas} onChange={e => setCustomTheme({ canvas: e.target.value })} />
              <span className="color-text">
                <label htmlFor={canvasId}>{t('settings.customCanvas')}</label>
                <span className="readout">{canvas}</span>
              </span>
            </div>
            <div className="color-field">
              <input id={accentId} type="color" value={accent} onChange={e => setCustomTheme({ accent: e.target.value })} />
              <span className="color-text">
                <label htmlFor={accentId}>{t('settings.customAccent')}</label>
                <span className="readout">{accent}</span>
              </span>
            </div>
            <button type="button" className="btn btn-secondary sm" onClick={() => setCustomTheme(DEFAULT_CUSTOM)}
              disabled={canvas === DEFAULT_CUSTOM.canvas && accent === DEFAULT_CUSTOM.accent}>
              {t('settings.customReset')}
            </button>
          </div>
          <p className="setting-hint">{t('settings.customHint')}</p>
        </div>
      )}
    </div>
  );
}

export function SettingsSheet({ onClose }: { onClose: () => void }) {
  const { t, lang } = useI18n();
  const { settings, setLanguage, setNotation, setAdvanceMode, setAutoAdvanceDelayMs, setDifficulty, setSound } = useSettings();
  const delayId = useId();
  const soundId = useId();
  const delayFill = ((settings.autoAdvanceDelayMs - AUTO_DELAY_MIN_MS) / (AUTO_DELAY_MAX_MS - AUTO_DELAY_MIN_MS)) * 100;
  const delay = `${(settings.autoAdvanceDelayMs / 1000).toLocaleString(lang === 'pt' ? 'pt-BR' : 'en', { minimumFractionDigits: 1 })} s`;

  return (
    <Sheet title={t('settings.title')} onClose={onClose}>
      <Segmented label={t('settings.language')} value={settings.language} onChange={setLanguage} options={LANGUAGE_OPTIONS} />
      <Segmented label={t('settings.notation')} value={settings.notation} onChange={setNotation}
        hint={t('settings.notationHint', { example: ['C', 'D', 'E'].map(l => noteLabel(l as 'C', settings.notation, lang)).join(' · ') })}
        options={NOTATIONS.map(value => ({ value, label: t(`settings.notation.${value}`) }))} />
      <Segmented label={t('settings.advance')} value={settings.advanceMode} onChange={setAdvanceMode}
        hint={settings.advanceMode === 'auto' ? t('settings.advanceHint') : undefined}
        options={ADVANCE_MODES.map(value => ({ value, label: t(`settings.advance.${value}`) }))} />
      {settings.advanceMode === 'auto' && (
        <div className="setting">
          <label className="setting-label" htmlFor={delayId}>{t('settings.autoDelay')}</label>
          <div className="setting-slider">
            <input id={delayId} type="range" min={AUTO_DELAY_MIN_MS} max={AUTO_DELAY_MAX_MS} step={100}
              value={settings.autoAdvanceDelayMs} aria-valuetext={delay} onChange={e => setAutoAdvanceDelayMs(Number(e.target.value))}
              style={{ '--fill': `${delayFill}%` } as CSSProperties} />
            <output htmlFor={delayId} className="readout">{delay}</output>
          </div>
        </div>
      )}
      <Segmented label={t('settings.difficulty')} value={settings.difficulty} onChange={setDifficulty}
        hint={t('settings.difficultyHint')}
        options={DIFFICULTIES.map(value => {
          const seconds = DIFFICULTY_SECONDS[value];
          return { value, label: seconds === null ? t('difficulty.none') : `${seconds} s` };
        })} />
      <div className="setting setting-row">
        <div>
          <div className="setting-label" id={soundId}>{t('settings.sound')}</div>
          <p className="setting-hint">{t('settings.soundHint')}</p>
        </div>
        <button type="button" role="switch" aria-checked={settings.sound} aria-labelledby={soundId}
          className="switch" onClick={() => setSound(!settings.sound)}>
          <span aria-hidden="true" />
        </button>
      </div>
      <ThemeSettings />
      <DesktopSettings />
      <div className="setting-group"><ProgressTransfer /></div>
      <p className="setting-hint">{t('settings.saved')}</p>
    </Sheet>
  );
}
