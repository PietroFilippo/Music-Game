import { useLayoutEffect, useSyncExternalStore } from 'react';
import { useMediaQuery } from '../hooks/useMediaQuery';
import type { Settings } from '../types';
import { applyPalette, paletteVersion, subscribePalette, writePaletteCache } from './apply';
import { resolveAppearance, themePalette } from './themes';

/** Matches when the system asks for light colours; anything else counts as dark, the app's own default. */
export const SYSTEM_LIGHT = '(prefers-color-scheme: light)';

/**
 * Applies the theme in the settings to the page, follows the system's light
 * or dark mode live under System, and caches the result for index.html with
 * the settings it was derived from.
 */
export function useTheme({ appearance, theme, customTheme }: Pick<Settings, 'appearance' | 'theme' | 'customTheme'>) {
  const systemLight = useMediaQuery(SYSTEM_LIGHT);
  const effective = resolveAppearance(appearance, systemLight);
  const { canvas, accent } = customTheme;

  useLayoutEffect(() => {
    const custom = { canvas, accent };
    applyPalette(themePalette(theme, effective, custom), effective, theme);
    writePaletteCache({
      appearance, theme, custom,
      light: themePalette(theme, 'light', custom),
      dark: themePalette(theme, 'dark', custom),
    });
  }, [appearance, effective, theme, canvas, accent]);

  return effective;
}

/** Changes whenever a palette is applied, so drawings that copy a colour can draw again. */
export function usePaletteVersion(): number {
  return useSyncExternalStore(subscribePalette, paletteVersion, paletteVersion);
}
