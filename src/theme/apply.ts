// Puts a palette on the page: one custom property per role on <html>, plus
// `color-scheme`, `data-appearance`, `data-theme` and <meta name="theme-color">.
// It also caches both appearances of the current theme, with the settings
// they were derived from; the inline script in index.html applies the cache
// before the app loads only when those settings are still the saved ones.
import { readStored, writeStored } from '../store/storage';
import { HEX } from './color';
import { APPEARANCES, isPalette, ROLES, type Appearance, type Palette, type Seeds } from './palette';
import { APPEARANCE_PREFERENCES, THEME_IDS, type AppearancePreference, type ThemeId } from './themes';

export const PALETTE_KEY = 'musicgame.palette';
export const PALETTE_CACHE_VERSION = 2;

/** What index.html reads: the settings it belongs to and the palette for either appearance. */
export interface PaletteCache {
  v: typeof PALETTE_CACHE_VERSION;
  appearance: AppearancePreference;
  theme: ThemeId;
  /** The custom seeds when the cache was written; compared only for the Custom theme. */
  custom: Seeds;
  light: Palette;
  dark: Palette;
}

// Code that snapshots a colour (notation reads the background behind it)
// listens here and draws again after each change.
let version = 0;
const listeners = new Set<() => void>();

export function subscribePalette(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
export const paletteVersion = () => version;

/**
 * Writes a palette on the page. Only the palette roles are written, and only
 * when every one holds a colour value; anything else leaves the page as it was.
 */
export function applyPalette(palette: Palette, appearance: Appearance, theme: ThemeId, root = document.documentElement): boolean {
  if (!isPalette(palette) || !APPEARANCES.includes(appearance) || !THEME_IDS.includes(theme)) return false;
  for (const role of ROLES) root.style.setProperty(`--${role}`, palette[role]);
  root.style.colorScheme = appearance;
  root.dataset.appearance = appearance;
  root.dataset.theme = theme;
  document.querySelectorAll('meta[name="theme-color"]').forEach(meta => meta.setAttribute('content', palette.bg));
  version += 1;
  listeners.forEach(listener => listener());
  return true;
}

export function writePaletteCache(cache: Omit<PaletteCache, 'v'>) {
  writeStored(PALETTE_KEY, { v: PALETTE_CACHE_VERSION, ...cache });
}

const isHex = (value: unknown): value is string => typeof value === 'string' && HEX.test(value);

/** The cached palettes, or null unless every field is one the app writes. */
export function readPaletteCache(): PaletteCache | null {
  const c = readStored(PALETTE_KEY) as Partial<PaletteCache> | undefined;
  if (!c || typeof c !== 'object' || c.v !== PALETTE_CACHE_VERSION) return null;
  if (!THEME_IDS.includes(c.theme as ThemeId) || !APPEARANCE_PREFERENCES.includes(c.appearance as AppearancePreference)) return null;
  const custom = c.custom as Partial<Record<keyof Seeds, unknown>> | undefined;
  // Typed first: a regex would coerce an array such as ['#151816'] to its text.
  if (!custom || typeof custom !== 'object' || !isHex(custom.canvas) || !isHex(custom.accent)) return null;
  if (!isPalette(c.light) || !isPalette(c.dark)) return null;
  return c as PaletteCache;
}
