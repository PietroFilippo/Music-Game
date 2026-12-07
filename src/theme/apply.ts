// Puts a palette on the page: one custom property per role on <html>, plus
// `color-scheme`, `data-appearance`, `data-theme` and <meta name="theme-color">.
// It also caches both appearances of the current theme, which the inline
// script in index.html applies before the app loads, so the page never shows
// the wrong theme first.
import { readStored, writeStored } from '../store/storage';
import { HEX } from './color';
import { ROLES, type Appearance, type Palette } from './palette';
import type { AppearancePreference, ThemeId } from './themes';

export const PALETTE_KEY = 'musicgame.palette';
export const PALETTE_CACHE_VERSION = 1;

/** What index.html reads: the preference and the palette for either appearance. */
export interface PaletteCache {
  v: typeof PALETTE_CACHE_VERSION;
  appearance: AppearancePreference;
  theme: ThemeId;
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

export function applyPalette(palette: Palette, appearance: Appearance, theme: ThemeId, root = document.documentElement) {
  for (const role of ROLES) root.style.setProperty(`--${role}`, palette[role]);
  root.style.colorScheme = appearance;
  root.dataset.appearance = appearance;
  root.dataset.theme = theme;
  document.querySelectorAll('meta[name="theme-color"]').forEach(meta => meta.setAttribute('content', palette.bg));
  version += 1;
  listeners.forEach(listener => listener());
}

export function writePaletteCache(cache: Omit<PaletteCache, 'v'>) {
  writeStored(PALETTE_KEY, { v: PALETTE_CACHE_VERSION, ...cache });
}

const validPalette = (p: unknown): p is Palette => !!p && typeof p === 'object'
  && ROLES.every(role => typeof (p as Record<string, unknown>)[role] === 'string');

/** The cached palettes, or null when there are none or they are from another version. */
export function readPaletteCache(): PaletteCache | null {
  const c = readStored(PALETTE_KEY) as Partial<PaletteCache> | undefined;
  if (!c || c.v !== PALETTE_CACHE_VERSION || !validPalette(c.light) || !validPalette(c.dark)) return null;
  if (!HEX.test(c.light.bg) || !HEX.test(c.dark.bg)) return null;
  return c as PaletteCache;
}
