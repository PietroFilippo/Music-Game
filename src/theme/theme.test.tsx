import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, onTestFinished, vi } from 'vitest';
import { GuitarTab } from '../components/GuitarTab';
import { SettingsSheet } from '../components/SettingsSheet';
import { loadSettings, SettingsProvider } from '../SettingsContext';
import { applyPalette, PALETTE_KEY, readPaletteCache, writePaletteCache } from './apply';
import { ROLES, type Palette } from './palette';
import { DEFAULT_CUSTOM, themePalette } from './themes';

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

  it('caches both appearances whenever the theme is applied', () => {
    systemScheme(false);
    openSettings({ theme: 'ember', appearance: 'system' });
    expect(readPaletteCache()).toEqual({
      v: 1, appearance: 'system', theme: 'ember',
      light: themePalette('ember', 'light'), dark: themePalette('ember', 'dark'),
    });
  });

  it('applies the cached palette for the saved appearance before the app loads', () => {
    writePaletteCache({ appearance: 'light', theme: 'iris', light: themePalette('iris', 'light'), dark: themePalette('iris', 'dark') });
    runFirstPaint();
    expect(appliedPalette()).toEqual(themePalette('iris', 'light'));
    expect(root.dataset.appearance).toBe('light');
    expect(root.dataset.theme).toBe('iris');
    expect(root.style.colorScheme).toBe('light');
    expect(document.querySelector('meta[name="theme-color"]')!.getAttribute('content')).toBe(themePalette('iris', 'light').bg);
  });

  it("uses the system's appearance under System", () => {
    systemScheme(true);
    writePaletteCache({ appearance: 'system', theme: 'ocean', light: themePalette('ocean', 'light'), dark: themePalette('ocean', 'dark') });
    runFirstPaint();
    expect(appliedPalette()).toEqual(themePalette('ocean', 'light'));
    reset();
    systemScheme(false);
    runFirstPaint();
    expect(appliedPalette()).toEqual(themePalette('ocean', 'dark'));
  });

  it('leaves the page to base.css without a usable cache', () => {
    runFirstPaint();
    expect(root.getAttribute('style')).toBeNull();
    localStorage.setItem(PALETTE_KEY, '{"v": 99}');
    runFirstPaint();
    expect(root.getAttribute('style')).toBeNull();
    localStorage.setItem(PALETTE_KEY, 'not json');
    expect(() => runFirstPaint()).not.toThrow();
    expect(readPaletteCache()).toBeNull();
  });
});
