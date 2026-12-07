import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, onTestFinished, vi } from 'vitest';
import { GuitarTab } from '../components/GuitarTab';
import { SettingsSheet } from '../components/SettingsSheet';
import { loadSettings, SettingsProvider } from '../SettingsContext';
import { applyPalette, PALETTE_KEY, readPaletteCache, writePaletteCache } from './apply';
import { HEX } from './color';
import { ALPHA_ROLES, RGBA_VALUE, ROLES, type Palette } from './palette';
import {
  APPEARANCE_PREFERENCES, DEFAULT_CUSTOM, THEME_IDS, themePalette, type AppearancePreference, type ThemeId,
} from './themes';

const root = document.documentElement;
const cssVar = (role: string) => root.style.getPropertyValue(`--${role}`);
const appliedPalette = () => Object.fromEntries(ROLES.map(role => [role, cssVar(role)])) as Palette;

/** A matchMedia whose `(prefers-color-scheme: light)` answer can change, like the system's. */
function systemScheme(light: boolean) {
  const listeners = new Set<() => void>();
  const state = { light };
  vi.stubGlobal('matchMedia', (query: string) => ({
    get matches() { return query === '(prefers-color-scheme: light)' && state.light; },
    media: query,
    addEventListener: (_: string, fn: () => void) => listeners.add(fn),
    removeEventListener: (_: string, fn: () => void) => listeners.delete(fn),
  }));
  return {
    set(next: boolean) {
      state.light = next;
      act(() => listeners.forEach(fn => fn()));
    },
  };
}

function reset() {
  root.removeAttribute('style');
  root.removeAttribute('data-appearance');
  root.removeAttribute('data-theme');
  document.head.querySelectorAll('meta[name="theme-color"]').forEach(m => m.remove());
}

beforeEach(() => {
  reset();
  const meta = document.createElement('meta');
  meta.name = 'theme-color';
  meta.content = '#000000';
  document.head.append(meta);
});
afterEach(() => {
  reset();
  vi.unstubAllGlobals();
});

const openSettings = (settings: object = {}) => {
  localStorage.setItem('musicgame.settings', JSON.stringify({ language: 'en', ...settings }));
  render(<SettingsProvider><SettingsSheet onClose={() => {}} /></SettingsProvider>);
};

describe('theme settings', () => {
  it('applies the chosen appearance and theme to the document', () => {
    systemScheme(false);
    openSettings();
    expect(root.dataset.appearance).toBe('dark');
    expect(root.dataset.theme).toBe('mint');
    expect(appliedPalette()).toEqual(themePalette('mint', 'dark'));

    fireEvent.click(screen.getByRole('button', { name: 'Light' }));
    expect(root.dataset.appearance).toBe('light');
    expect(root.style.colorScheme).toBe('light');
    expect(cssVar('bg')).toBe(themePalette('mint', 'light').bg);

    const themes = within(screen.getByRole('radiogroup', { name: 'Theme' }));
    fireEvent.click(themes.getByRole('radio', { name: 'Ocean' }));
    expect(root.dataset.theme).toBe('ocean');
    expect(appliedPalette()).toEqual(themePalette('ocean', 'light'));
    expect(themes.getByRole('radio', { name: 'Ocean' }).getAttribute('aria-checked')).toBe('true');
    expect(document.querySelector('meta[name="theme-color"]')!.getAttribute('content')).toBe(themePalette('ocean', 'light').bg);
    expect(loadSettings()).toMatchObject({ appearance: 'light', theme: 'ocean' });
  });

  it('shows each theme in the appearance on screen', () => {
    systemScheme(false);
    openSettings({ appearance: 'light' });
    const card = within(screen.getByRole('radio', { name: 'Ember' }));
    const preview = card.getByText('Aa').closest('.theme-preview') as HTMLElement;
    expect(preview.style.background).not.toBe('');
    expect(screen.getAllByRole('radio')).toHaveLength(6);
  });

  it('moves between themes with the arrow keys, like a radio group', () => {
    systemScheme(false);
    openSettings();
    const mint = screen.getByRole('radio', { name: 'Mint' });
    expect(mint.tabIndex).toBe(0);
    expect(screen.getByRole('radio', { name: 'Ocean' }).tabIndex).toBe(-1);
    fireEvent.keyDown(mint, { key: 'ArrowRight' });
    expect(document.activeElement).toBe(screen.getByRole('radio', { name: 'Ocean' }));
    expect(root.dataset.theme).toBe('ocean');
    fireEvent.keyDown(document.activeElement!, { key: 'End' });
    expect(root.dataset.theme).toBe('custom');
    fireEvent.keyDown(document.activeElement!, { key: 'ArrowDown' });
    expect(root.dataset.theme).toBe('mint');
  });

  it('derives the custom theme from the two picked colours, live, with a reset', () => {
    systemScheme(false);
    openSettings({ appearance: 'dark' });
    expect(screen.queryByLabelText('Background')).toBeNull();
    fireEvent.click(screen.getByRole('radio', { name: 'Custom' }));
    fireEvent.change(screen.getByLabelText('Background'), { target: { value: '#202a40' } });
    fireEvent.change(screen.getByLabelText('Accent'), { target: { value: '#ff6699' } });
    const seeds = { canvas: '#202a40', accent: '#ff6699' };
    expect(appliedPalette()).toEqual(themePalette('custom', 'dark', seeds));
    expect(cssVar('bg')).toBe('#202a40');
    expect(loadSettings().customTheme).toEqual(seeds);

    fireEvent.click(screen.getByRole('button', { name: 'Reset colors' }));
    expect(loadSettings().customTheme).toEqual(DEFAULT_CUSTOM);
    expect(appliedPalette()).toEqual(themePalette('custom', 'dark', DEFAULT_CUSTOM));
  });

  it('follows the system under System, also when it changes', () => {
    const system = systemScheme(true);
    openSettings({ theme: 'iris' });
    expect(root.dataset.appearance).toBe('light');
    expect(appliedPalette()).toEqual(themePalette('iris', 'light'));
    system.set(false);
    expect(root.dataset.appearance).toBe('dark');
    expect(appliedPalette()).toEqual(themePalette('iris', 'dark'));
    // A fixed choice stops following.
    fireEvent.click(screen.getByRole('button', { name: 'Light' }));
    system.set(false);
    expect(root.dataset.appearance).toBe('light');
  });

  it('treats a missing matchMedia as dark', () => {
    openSettings();
    expect(root.dataset.appearance).toBe('dark');
  });
});

describe('drawings that copy a colour', () => {
  it('draws notation again after a theme change, with the new colour behind the tab numbers', () => {
    // jsdom does not lay out SVG text; VexFlow only needs a size.
    const proto = SVGElement.prototype as unknown as { getBBox?: () => DOMRect };
    proto.getBBox = () => ({ x: 0, y: 0, width: 8, height: 10 }) as DOMRect;
    onTestFinished(() => { delete proto.getBBox; });
    const { container } = render(
      <SettingsProvider>
        <div data-testid="pane" style={{ background: 'rgb(21, 24, 22)' }}><GuitarTab positions={[{ string: 0, fret: 3 }]} /></div>
      </SettingsProvider>,
    );
    const boxes = () => [...container.querySelectorAll('rect')].map(r => r.getAttribute('fill'));
    expect(boxes()).toContain('rgb(21, 24, 22)');
    // A theme change repaints the pane behind the drawing.
    screen.getByTestId('pane').style.background = 'rgb(243, 246, 244)';
    act(() => applyPalette(themePalette('mint', 'light'), 'light', 'mint'));
    expect(boxes()).toContain('rgb(243, 246, 244)');
    expect(boxes()).not.toContain('rgb(21, 24, 22)');
  });
});

describe('saved theme settings', () => {
  it('keeps known values and drops the rest', () => {
    localStorage.setItem('musicgame.settings', JSON.stringify({
      appearance: 'light', theme: 'graphite', customTheme: { canvas: '#ABCDEF', accent: '#123456' },
    }));
    expect(loadSettings()).toMatchObject({
      appearance: 'light', theme: 'graphite', customTheme: { canvas: '#abcdef', accent: '#123456' },
    });
    localStorage.setItem('musicgame.settings', JSON.stringify({
      appearance: 'sepia', theme: 'neon', customTheme: { canvas: 'red', accent: '#12345' },
    }));
    expect(loadSettings()).toMatchObject({ appearance: 'system', theme: 'mint', customTheme: DEFAULT_CUSTOM });
    localStorage.setItem('musicgame.settings', JSON.stringify({ customTheme: 'blue' }));
    expect(loadSettings().customTheme).toEqual(DEFAULT_CUSTOM);
  });
});

describe('first paint (index.html)', () => {
  const html = readFileSync(resolve(process.cwd(), 'index.html'), 'utf8');
  const script = html.match(/<script>([\s\S]*?)<\/script>/)![1];
  const runFirstPaint = () => new Function(script)();
  const meta = () => document.querySelector('meta[name="theme-color"]')!.getAttribute('content');
  /** Saves settings, and the cache the app would write for them. */
  const save = (theme: ThemeId, appearance: AppearancePreference, custom = DEFAULT_CUSTOM) => {
    localStorage.setItem('musicgame.settings', JSON.stringify({ theme, appearance, customTheme: custom }));
    writePaletteCache({
      theme, appearance, custom,
      light: themePalette(theme, 'light', custom), dark: themePalette(theme, 'dark', custom),
    });
  };

  it("keeps its lists equal to the app's", () => {
    // Either line ending: Git on Windows may check index.html out with CRLF.
    const list = (name: string) => script.match(new RegExp(`var ${name} = ([^\\r\\n]+);\\r?\\n`))![1];
    expect(new Function(`return ${list('ROLES')}`)()).toEqual([...ROLES]);
    expect(new Function(`return ${list('THEMES')}`)()).toEqual([...THEME_IDS]);
    expect(new Function(`return ${list('PREFERENCES')}`)()).toEqual([...APPEARANCE_PREFERENCES]);
    expect(new Function(`return ${list('CUSTOM')}`)()).toEqual(DEFAULT_CUSTOM);
    expect(new Function(`return ${list('ALPHA_ROLES')}`)()).toEqual([...ALPHA_ROLES]);
    expect(list('RGBA')).toBe(`/${RGBA_VALUE.source}/`);
    expect(list('HEX')).toBe(`/${HEX.source}/i`);
  });

  it('caches both appearances, with the settings they belong to, whenever the theme is applied', () => {
    systemScheme(false);
    openSettings({ theme: 'ember', appearance: 'system' });
    expect(readPaletteCache()).toEqual({
      v: 2, appearance: 'system', theme: 'ember', custom: DEFAULT_CUSTOM,
      light: themePalette('ember', 'light'), dark: themePalette('ember', 'dark'),
    });
  });

  it('applies the cached palette for the saved appearance before the app loads', () => {
    save('iris', 'light');
    runFirstPaint();
    expect(appliedPalette()).toEqual(themePalette('iris', 'light'));
    expect(root.dataset.appearance).toBe('light');
    expect(root.dataset.theme).toBe('iris');
    expect(root.style.colorScheme).toBe('light');
    expect(meta()).toBe(themePalette('iris', 'light').bg);
  });

  it("uses the system's appearance under System", () => {
    systemScheme(true);
    save('ocean', 'system');
    runFirstPaint();
    expect(appliedPalette()).toEqual(themePalette('ocean', 'light'));
    reset();
    systemScheme(false);
    runFirstPaint();
    expect(appliedPalette()).toEqual(themePalette('ocean', 'dark'));
  });

  it('applies a custom palette only for the saved seeds, read like the settings loader reads them', () => {
    const seeds = { canvas: '#202a40', accent: '#ff6699' };
    save('custom', 'dark', seeds);
    localStorage.setItem('musicgame.settings', JSON.stringify({ theme: 'custom', appearance: 'dark', customTheme: { canvas: '#202A40', accent: '#FF6699' } }));
    runFirstPaint();
    expect(appliedPalette()).toEqual(themePalette('custom', 'dark', seeds));
    reset();
    localStorage.setItem('musicgame.settings', JSON.stringify({ theme: 'custom', appearance: 'dark', customTheme: { ...seeds, accent: '#00ff00' } }));
    runFirstPaint();
    expect(root.getAttribute('style')).toBeNull();
    // Missing seeds are the defaults, as in loadSettings.
    save('custom', 'dark');
    localStorage.setItem('musicgame.settings', JSON.stringify({ theme: 'custom', appearance: 'dark' }));
    runFirstPaint();
    expect(appliedPalette()).toEqual(themePalette('custom', 'dark', loadSettings().customTheme));
  });

  it('leaves the page to base.css when the cache does not match the saved settings', () => {
    // The palette write failed and the settings write did not: Ember is saved, Mint cached.
    save('mint', 'dark');
    localStorage.setItem('musicgame.settings', JSON.stringify({ theme: 'ember', appearance: 'dark' }));
    runFirstPaint();
    expect(root.getAttribute('style')).toBeNull();
    expect(meta()).toBe('#000000');
    localStorage.setItem('musicgame.settings', JSON.stringify({ theme: 'mint', appearance: 'light' }));
    runFirstPaint();
    expect(root.getAttribute('style')).toBeNull();
    // Without saved settings, the cache must be for the defaults (Mint, System).
    localStorage.removeItem('musicgame.settings');
    runFirstPaint();
    expect(root.getAttribute('style')).toBeNull();
    save('mint', 'system');
    localStorage.removeItem('musicgame.settings');
    runFirstPaint();
    expect(appliedPalette()).toEqual(themePalette('mint', 'dark'));
  });

  it('writes nothing from a malformed cache', () => {
    save('ocean', 'dark');
    const good = JSON.parse(localStorage.getItem(PALETTE_KEY)!);
    const tries: unknown[] = [
      { ...good, v: 1 },
      { ...good, dark: { bg: '#000000', gutter: '123px' } },
      { ...good, dark: { ...good.dark, gutter: '123px', bg: undefined } },
      { ...good, dark: { ...good.dark, fg: 'red; display: none' } },
      { ...good, dark: { ...good.dark, bg: 'rgba(0, 0, 0, 0.5)' } },
      // Transparency only where the app paints with it.
      { ...good, dark: { ...good.dark, fg: 'rgba(0, 0, 0, 0)' } },
      { ...good, light: { ...good.light, 'accent-soft': '#000000' } },
      // Both palettes are checked, not only the one on screen.
      { ...good, light: undefined },
      { ...good, light: { ...good.light, muted: 'red' } },
      { ...good, custom: { canvas: ['#151816'], accent: '#7fe0b4' } },
      { ...good, dark: 'nope' },
      { ...good, theme: 'neon' },
      'not an object',
    ];
    for (const cache of tries) {
      localStorage.setItem(PALETTE_KEY, JSON.stringify(cache));
      runFirstPaint();
      const label = JSON.stringify(cache).slice(0, 60);
      expect(root.getAttribute('style'), label).toBeNull();
      expect(meta(), label).toBe('#000000');
      expect(root.hasAttribute('data-theme'), label).toBe(false);
      expect(readPaletteCache(), label).toBeNull();
    }
    localStorage.setItem(PALETTE_KEY, 'not json');
    expect(() => runFirstPaint()).not.toThrow();
    expect(root.getAttribute('style')).toBeNull();
    // A good cache with an extra entry applies the colour roles only.
    localStorage.setItem(PALETTE_KEY, JSON.stringify({ ...good, dark: { ...good.dark, gutter: '123px' } }));
    runFirstPaint();
    expect(cssVar('bg')).toBe(themePalette('ocean', 'dark').bg);
    expect(cssVar('gutter')).toBe('');
  });

  it('reads saved seeds by type before matching them, as loadSettings does', () => {
    save('custom', 'dark');
    localStorage.setItem('musicgame.settings', JSON.stringify({
      theme: 'custom', appearance: 'dark', customTheme: { canvas: ['#151816'], accent: '#7fe0b4' },
    }));
    expect(loadSettings().customTheme).toEqual(DEFAULT_CUSTOM);
    expect(() => runFirstPaint()).not.toThrow();
    expect(appliedPalette()).toEqual(themePalette('custom', 'dark', DEFAULT_CUSTOM));
  });

  it('never writes an invalid palette from the app either', () => {
    expect(applyPalette({ ...themePalette('mint', 'dark'), fg: 'url(x)' }, 'dark', 'mint')).toBe(false);
    expect(root.getAttribute('style')).toBeNull();
    expect(applyPalette(themePalette('mint', 'dark'), 'sepia' as 'dark', 'mint')).toBe(false);
    expect(applyPalette({ ...themePalette('mint', 'dark'), gutter: '1px' } as Palette, 'dark', 'mint')).toBe(true);
    expect(cssVar('gutter')).toBe('');
  });
});
