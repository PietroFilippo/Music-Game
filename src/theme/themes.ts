// Built-in themes and the player's custom one. A theme is a pair of seeds per
// appearance; derivePalette turns seeds into every token, and a theme may
// override single roles where it wants a value the derivation would not give.
import { appearanceOf, derivePalette, mirrorCanvas, type Appearance, type Palette, type Seeds } from './palette';

export const THEME_IDS = ['mint', 'ocean', 'ember', 'iris', 'graphite', 'custom'] as const;
export type ThemeId = typeof THEME_IDS[number];
export type BuiltInThemeId = Exclude<ThemeId, 'custom'>;

export const APPEARANCE_PREFERENCES = ['system', 'light', 'dark'] as const;
export type AppearancePreference = typeof APPEARANCE_PREFERENCES[number];

interface Variant extends Seeds {
  overrides?: Partial<Palette>;
}
interface ThemeDefinition {
  light: Variant;
  dark: Variant;
}

export const BUILT_IN_THEMES: Record<BuiltInThemeId, ThemeDefinition> = {
  // The stock look. Its dark variant is the palette of REDESIGN.md section 4,
  // to the digit: the overrides are where the derivation lands a step away.
  mint: {
    dark: {
      canvas: '#151816', accent: '#7fe0b4',
      overrides: {
        'bg-sunken': '#101312', 'elevated-hover': '#2e342f',
        fg: '#f2f4f0', 'fg-2': '#c9cec8', muted: '#9aa39b',
        line: '#2d332e', 'line-strong': '#3a423b', outline: '#5a655d', 'staff-line': '#7c867e',
        'accent-strong': '#3ccf95', 'accent-hover': '#4fdaa3', 'on-accent': '#0c1711', focus: '#9cf0cc',
        hero: '#1f3a2f', 'hero-line': '#2f5c4c', 'danger-line': '#6a3d37', 'key-edge': '#3a423b',
      },
    },
    light: { canvas: '#f3f6f4', accent: '#1f9a6c' },
  },
  ocean: {
    dark: { canvas: '#11161d', accent: '#7cc4ff' },
    light: { canvas: '#f2f5f9', accent: '#1f6fd1' },
  },
  // An orange-red accent sits where wrong (red) and the root (amber) usually
  // are; the derivation moves wrong to a rose and the root to a yellow.
  ember: {
    dark: { canvas: '#1b1614', accent: '#ff8f5e' },
    light: { canvas: '#faf5f1', accent: '#bb4f00' },
  },
  iris: {
    dark: { canvas: '#16141d', accent: '#b7a4ff' },
    light: { canvas: '#f6f4fb', accent: '#6b4fd6' },
  },
  // Near-neutral greys; the accent is a quiet steel blue.
  graphite: {
    dark: { canvas: '#161718', accent: '#9db3c9' },
    light: { canvas: '#f4f4f5', accent: '#4b6278' },
  },
};

/** Custom starts from Mint's dark seeds. */
export const DEFAULT_CUSTOM: Seeds = { canvas: '#151816', accent: '#7fe0b4' };

/**
 * The custom palette for an appearance. The picked canvas serves the
 * appearance its own lightness belongs to; the other appearance mirrors it.
 */
export function customPalette(seeds: Seeds, appearance: Appearance): Palette {
  if (appearanceOf(seeds.canvas) === appearance) return derivePalette(seeds, appearance);
  return derivePalette({ canvas: mirrorCanvas(seeds.canvas).canvas, accent: seeds.accent }, appearance);
}

const cache = new Map<string, Palette>();

/** Every token of a theme in one appearance. */
export function themePalette(theme: ThemeId, appearance: Appearance, custom: Seeds = DEFAULT_CUSTOM): Palette {
  const key = theme === 'custom' ? `custom:${custom.canvas}:${custom.accent}:${appearance}` : `${theme}:${appearance}`;
  let palette = cache.get(key);
  if (!palette) {
    if (theme === 'custom') {
      palette = customPalette(custom, appearance);
    } else {
      const { overrides, ...seeds } = BUILT_IN_THEMES[theme][appearance];
      palette = { ...derivePalette(seeds, appearance), ...overrides };
    }
    if (cache.size > 64) cache.clear();
    cache.set(key, palette);
  }
  return palette;
}

/** The appearance to show: the player's choice, or the system's under System. */
export function resolveAppearance(preference: AppearancePreference, systemLight: boolean): Appearance {
  if (preference === 'system') return systemLight ? 'light' : 'dark';
  return preference;
}
