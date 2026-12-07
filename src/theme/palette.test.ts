import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { contrast, deltaE, HEX, hueDistance, toOklch } from './color';
import {
  APPEARANCES, CHROMATIC, CONTRAST, derivePalette, distinct, MIN_DELTA_E, MIN_HUE_GAP, mirrorCanvas, ROLES,
  type Appearance, type Palette,
} from './palette';
import { BUILT_IN_THEMES, customPalette, themePalette, type BuiltInThemeId } from './themes';

// A small deterministic generator (mulberry32), so the random seeds are the same on every run.
function random(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const next = random(20261207);
const randomHex = () => `#${Math.floor(next() * 0x1000000).toString(16).padStart(6, '0')}`;
const CUSTOM_SEEDS = Array.from({ length: 50 }, () => ({ canvas: randomHex(), accent: randomHex() }));

const BUILT_INS = Object.keys(BUILT_IN_THEMES) as BuiltInThemeId[];
const CASES: [string, Appearance, Palette][] = [
  ...BUILT_INS.flatMap(id => APPEARANCES.map(a => [id, a, themePalette(id, a)] as [string, Appearance, Palette])),
  ...CUSTOM_SEEDS.flatMap(s => APPEARANCES.map(a => [`custom ${s.canvas} ${s.accent}`, a, customPalette(s, a)] as [string, Appearance, Palette])),
];

// Each rule: the role, what it is read against, and the minimum ratio.
const RULES: [string, string[], number][] = [
  ['fg', ['bg', 'surface', 'elevated'], CONTRAST.text],
  ['fg-2', ['bg', 'surface'], CONTRAST.small],
  ['muted', ['bg', 'surface'], CONTRAST.small],
  ['on-accent', ['accent', 'accent-strong', 'accent-hover', 'root', 'danger'], CONTRAST.small],
  ['danger', ['bg', 'surface'], CONTRAST.small],
  // Used as text too: correct counts, "low" scores, the tuner's state line.
  ['accent', ['bg', 'surface', 'elevated'], CONTRAST.small],
  ['warn', ['bg', 'surface'], CONTRAST.small],
  ['accent', ['bg'], CONTRAST.graphic],
  ['focus', ['bg'], CONTRAST.graphic],
  ['fret', ['bg', 'surface'], CONTRAST.graphic],
  ['staff-line', ['bg', 'surface'], CONTRAST.graphic],
  ['root', ['bg', 'surface'], CONTRAST.graphic],
  ['key-ink', ['key-white'], CONTRAST.text],
  ['key-edge', ['key-white'], CONTRAST.graphic],
];

// Today's palette, docs/design/REDESIGN.md section 4 (`--amber` is now `--root`).
const MINT_DARK_BEFORE_THEMES: Partial<Palette> = {
  bg: '#151816', 'bg-sunken': '#101312', surface: '#1d211e', 'surface-hover': '#232824', elevated: '#262b27',
  fg: '#f2f4f0', 'fg-2': '#c9cec8', muted: '#9aa39b',
  accent: '#7fe0b4', 'accent-strong': '#3ccf95', 'accent-soft': 'rgba(127, 224, 180, 0.14)', 'on-accent': '#0c1711',
  danger: '#f08a7e', 'danger-soft': 'rgba(240, 138, 126, 0.14)', root: '#f2b84b',
  line: '#2d332e', 'line-strong': '#3a423b', outline: '#5a655d', focus: '#9cf0cc', 'staff-line': '#7c867e',
  // Colours that were written into the stylesheets before they became tokens.
  'accent-hover': '#4fdaa3', 'elevated-hover': '#2e342f', 'danger-line': '#6a3d37',
  hero: '#1f3a2f', 'hero-line': '#2f5c4c', 'key-white': '#e3e1d8', 'key-ink': '#1b1e1b', 'key-edge': '#3a423b',
  'key-black': '#151816',
};

/** The custom properties of the first `:root { … }` block after `after` in base.css. */
function cssBlock(css: string, after: string): Record<string, string> {
  const start = css.indexOf(':root {', css.indexOf(after));
  const body = css.slice(start, css.indexOf('}', start));
  return Object.fromEntries([...body.matchAll(/--([a-z0-9-]+):\s*([^;]+);/g)].map(m => [m[1], m[2].trim()]));
}

describe('palette derivation', () => {
  it('is deterministic', () => {
    const seeds = { canvas: '#203040', accent: '#e0a040' };
    const first = derivePalette(seeds, 'dark');
    derivePalette({ canvas: '#ffffff', accent: '#000000' }, 'light');
    expect(derivePalette(seeds, 'dark')).toEqual(first);
    expect(derivePalette({ ...seeds }, 'dark')).toStrictEqual(first);
  });

  it('sets every role, opaque roles as #rrggbb', () => {
    for (const [, , palette] of CASES) {
      expect(Object.keys(palette).sort()).toEqual([...ROLES].sort());
      for (const role of ROLES) {
        if (!['accent-soft', 'danger-soft', 'scrim', 'shadow'].includes(role)) expect(palette[role]).toMatch(HEX);
      }
    }
  });

  it("reproduces the stock palette in Mint's dark variant", () => {
    expect(themePalette('mint', 'dark')).toMatchObject(MINT_DARK_BEFORE_THEMES);
  });

  it("keeps base.css's fallback equal to Mint, dark and light", () => {
    const css = readFileSync(resolve(process.cwd(), 'src/styles/base.css'), 'utf8');
    const dark = cssBlock(css, '');
    const light = cssBlock(css, '@media (prefers-color-scheme: light)');
    for (const role of ROLES) {
      expect(dark[role], `--${role} (dark)`).toBe(themePalette('mint', 'dark')[role]);
      expect(light[role], `--${role} (light)`).toBe(themePalette('mint', 'light')[role]);
    }
  });

  it.each(RULES)('keeps %s at its contrast against %j in every theme and appearance', (role, against, min) => {
    const failures = CASES.flatMap(([name, appearance, p]) => against
      .map(b => ({ b, ratio: contrast(p[role as keyof Palette], p[b as keyof Palette]) }))
      .filter(({ ratio }) => ratio < min)
      .map(({ b, ratio }) => `${name} ${appearance}: ${role} on ${b} ${ratio.toFixed(2)}`));
    expect(failures).toEqual([]);
  });

  it(`keeps accent, root and wrong ${MIN_HUE_GAP}° and ΔE ${MIN_DELTA_E} apart`, () => {
    const failures: string[] = [];
    for (const [name, appearance, p] of CASES) {
      const pairs: [keyof Palette, keyof Palette][] = [['accent', 'root'], ['accent', 'danger'], ['root', 'danger']];
      for (const [a, b] of pairs) {
        if (!distinct(p[a], p[b])) {
          failures.push(`${name} ${appearance}: ${a} ${p[a]} / ${b} ${p[b]} ` +
            `(${hueDistance(toOklch(p[a]).h, toOklch(p[b]).h).toFixed(0)}°, ΔE ${deltaE(p[a], p[b]).toFixed(3)})`);
        }
      }
    }
    expect(failures).toEqual([]);
  });

  it('keeps the root and wrong clearly coloured, and wrong a red', () => {
    for (const [, , p] of CASES) {
      expect(toOklch(p.root).c).toBeGreaterThanOrEqual(CHROMATIC);
      expect(toOklch(p.danger).c).toBeGreaterThanOrEqual(CHROMATIC);
      const h = toOklch(p.danger).h;
      expect(h >= 310 || h <= 46, `danger hue ${h}`).toBe(true);
    }
  });

  it('moves wrong and the root away from an orange-red accent (Ember)', () => {
    for (const appearance of APPEARANCES) {
      const p = themePalette('ember', appearance);
      const accent = toOklch(p.accent).h;
      expect(hueDistance(accent, toOklch(p.danger).h)).toBeGreaterThanOrEqual(MIN_HUE_GAP);
      expect(hueDistance(accent, toOklch(p.root).h)).toBeGreaterThanOrEqual(MIN_HUE_GAP);
    }
  });

  it('uses a light text colour on dark palettes and the other way round', () => {
    for (const [, appearance, p] of CASES) {
      expect(toOklch(p.bg).l < 0.5).toBe(appearance === 'dark');
      expect(toOklch(p.fg).l > 0.5).toBe(appearance === 'dark');
    }
  });
});

describe('custom theme', () => {
  it('mirrors the canvas lightness for the other appearance, keeping hue and chroma', () => {
    const light = mirrorCanvas('#b9c6dc');
    expect(light.appearance).toBe('dark');
    const [a, b] = [toOklch('#b9c6dc'), toOklch(light.canvas)];
    expect(b.l).toBeCloseTo(1 - a.l, 2);
    expect(hueDistance(a.h, b.h)).toBeLessThan(3);
    expect(b.c).toBeCloseTo(a.c, 2);

    // Mirrored lightness is kept within the other appearance's range.
    const dark = mirrorCanvas('#1a1420');
    expect(dark.appearance).toBe('light');
    expect(toOklch(dark.canvas).l).toBeGreaterThan(0.89);
    expect(hueDistance(toOklch('#1a1420').h, toOklch(dark.canvas).h)).toBeLessThan(5);
  });

  it('uses the picked canvas in its own appearance and derives the other', () => {
    const seeds = { canvas: '#1a1420', accent: '#ff6699' };
    expect(customPalette(seeds, 'dark').bg).toBe('#1a1420');
    expect(toOklch(customPalette(seeds, 'light').bg).l).toBeGreaterThan(0.85);
    expect(customPalette(seeds, 'light')).toEqual(customPalette(seeds, 'light'));
  });

  it('gives a grey accent enough colour to mark a note', () => {
    const p = customPalette({ canvas: '#202020', accent: '#808080' }, 'dark');
    expect(toOklch(p.accent).c).toBeGreaterThanOrEqual(CHROMATIC);
  });
});
