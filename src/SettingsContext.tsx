import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { readStored, writeStored } from './store/storage';
import { HEX } from './theme/color';
import { APPEARANCE_PREFERENCES, DEFAULT_CUSTOM, THEME_IDS, type AppearancePreference, type ThemeId } from './theme/themes';
import { useTheme } from './theme/useTheme';
import type { Appearance } from './theme/palette';
import {
  ADVANCE_MODES, DIFFICULTIES, LANGUAGES, NOTATIONS,
  type AdvanceMode, type Difficulty, type Settings, type Language, type Notation,
} from './types';

export const AUTO_DELAY_MIN_MS = 500;
export const AUTO_DELAY_MAX_MS = 2000;

const DEFAULTS: Settings = {
  language: 'en',
  notation: 'both',
  advanceMode: 'auto',
  autoAdvanceDelayMs: 900,
  difficulty: 'none',
  sound: true,
  appearance: 'system',
  theme: 'mint',
  customTheme: DEFAULT_CUSTOM,
};
const KEY = 'musicgame.settings';

interface Ctx {
  settings: Settings;
  /** The appearance on screen: the choice, or the system's under System. */
  appearance: Appearance;
  setLanguage: (l: Language) => void;
  setNotation: (n: Notation) => void;
  setAdvanceMode: (m: AdvanceMode) => void;
  setAutoAdvanceDelayMs: (ms: number) => void;
  setDifficulty: (d: Difficulty) => void;
  setSound: (on: boolean) => void;
  setAppearance: (a: AppearancePreference) => void;
  setTheme: (t: ThemeId) => void;
  setCustomTheme: (colors: Partial<Settings['customTheme']>) => void;
}

const SettingsContext = createContext<Ctx | null>(null);

/** The first of the browser's languages the app speaks: what a first visit starts in. It is saved with the other settings. */
function browserLanguage(): Language {
  const tags = navigator.languages?.length ? navigator.languages : [navigator.language ?? ''];
  const wanted = tags.map(tag => tag.toLowerCase().split('-')[0]);
  return wanted.find((l): l is Language => (LANGUAGES as readonly string[]).includes(l)) ?? DEFAULTS.language;
}

function oneOf<T extends string>(value: unknown, allowed: readonly T[], fallback: T): T {
  return allowed.includes(value as T) ? value as T : fallback;
}

const hexOr = (value: unknown, fallback: string) => (typeof value === 'string' && HEX.test(value) ? value.toLowerCase() : fallback);

// Saved values come from an earlier version or a hand-edited browser entry, so
// keep only values the app can use.
export function loadSettings(): Settings {
  const saved = readStored(KEY);
  const s = (saved && typeof saved === 'object' ? saved : {}) as Partial<Record<keyof Settings, unknown>>;
  const delay = s.autoAdvanceDelayMs;
  const custom = (s.customTheme && typeof s.customTheme === 'object' ? s.customTheme : {}) as Record<string, unknown>;
  return {
    language: oneOf(s.language, LANGUAGES, browserLanguage()),
    notation: oneOf(s.notation, NOTATIONS, DEFAULTS.notation),
    advanceMode: oneOf(s.advanceMode, ADVANCE_MODES, DEFAULTS.advanceMode),
    autoAdvanceDelayMs: typeof delay === 'number' && delay >= AUTO_DELAY_MIN_MS && delay <= AUTO_DELAY_MAX_MS
      ? delay : DEFAULTS.autoAdvanceDelayMs,
    difficulty: oneOf(s.difficulty, DIFFICULTIES, DEFAULTS.difficulty),
    sound: typeof s.sound === 'boolean' ? s.sound : DEFAULTS.sound,
    appearance: oneOf(s.appearance, APPEARANCE_PREFERENCES, DEFAULTS.appearance),
    theme: oneOf(s.theme, THEME_IDS, DEFAULTS.theme),
    customTheme: {
      canvas: hexOr(custom.canvas, DEFAULT_CUSTOM.canvas),
      accent: hexOr(custom.accent, DEFAULT_CUSTOM.accent),
    },
  };
}

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<Settings>(loadSettings);
  useEffect(() => {
    writeStored(KEY, settings);
  }, [settings]);
  // Screen readers pick their voice, and browsers offer to translate, by the page's language.
  useEffect(() => {
    document.documentElement.lang = settings.language === 'pt' ? 'pt-BR' : 'en';
  }, [settings.language]);
  const appearance = useTheme(settings);
  const value: Ctx = {
    settings,
    appearance,
    setLanguage: l => setSettings(s => ({ ...s, language: l })),
    setNotation: n => setSettings(s => ({ ...s, notation: n })),
    setAdvanceMode: m => setSettings(s => ({ ...s, advanceMode: m })),
    setAutoAdvanceDelayMs: ms => setSettings(s => ({ ...s, autoAdvanceDelayMs: ms })),
    setDifficulty: d => setSettings(s => ({ ...s, difficulty: d })),
    setSound: on => setSettings(s => ({ ...s, sound: on })),
    setAppearance: a => setSettings(s => ({ ...s, appearance: a })),
    setTheme: t => setSettings(s => ({ ...s, theme: t })),
    setCustomTheme: colors => setSettings(s => ({
      ...s,
      customTheme: {
        canvas: hexOr(colors.canvas, s.customTheme.canvas),
        accent: hexOr(colors.accent, s.customTheme.accent),
      },
    })),
  };
  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>;
}

export function useSettings() {
  const ctx = useContext(SettingsContext);
  if (!ctx) throw new Error('useSettings outside provider');
  return ctx;
}
