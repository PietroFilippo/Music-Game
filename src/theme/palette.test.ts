import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { contrast, deltaE, fromOklch, HEX, hueDistance, toOklch } from './color';
import {
  ALPHA, APPEARANCES, CHROMATIC, contrastPairs, derivePalette, distinct, DISTINCT_PAIRS, MIN_DELTA_E, MIN_HUE_GAP,
  mirrorCanvas, over, ROLES, type Appearance, type Palette,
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
const CUSTOM_SEEDS = [
  ...Array.from({ length: 50 }, () => ({ canvas: randomHex(), accent: randomHex() })),
  // Found in review: a dark raspberry accent, then a pastel pink on a saturated blue,
  // made correct and wrong answers look alike.
  { canvas: '#114246', accent: '#700536' }, { canvas: '#0158c2', accent: '#f7bfd3' },
  // Accents on the reds, the amber and grey, and the extremes of the canvas.
  { canvas: '#ffffff', accent: '#ff0000' }, { canvas: '#000000', accent: '#e0245e' },
  { canvas: '#202020', accent: '#f2b84b' }, { canvas: '#f0f0f0', accent: '#808080' },
];

const BUILT_INS = Object.keys(BUILT_IN_THEMES) as BuiltInThemeId[];
const CASES: [string, Appearance, Palette][] = [
  ...BUILT_INS.flatMap(id => APPEARANCES.map(a => [id, a, themePalette(id, a)] as [string, Appearance, Palette])),
  ...CUSTOM_SEEDS.flatMap(s => APPEARANCES.map(a => [`custom ${s.canvas} ${s.accent}`, a, customPalette(s, a)] as [string, Appearance, Palette])),
];

// Every pair the app paints together (palette.ts), including tinted and hovered backgrounds.
const PAIR_NAMES = contrastPairs(themePalette('mint', 'dark'), 'dark').map(pair => pair.what);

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

  it.each(PAIR_NAMES)('keeps %s at its contrast in every theme and appearance', what => {
    const failures = CASES.flatMap(([name, appearance, p]) => {
      const pair = contrastPairs(p, appearance).find(x => x.what === what)!;
      const ratio = contrast(pair.fg, pair.bg);
      return ratio < pair.min ? [`${name} ${appearance}: ${pair.fg} on ${pair.bg} ${ratio.toFixed(2)} < ${pair.min}`] : [];
    });
    expect(failures).toEqual([]);
  });

  it('checks the composites found in review', () => {
    // Ember light: "Correct!" on its tinted verdict panel.
    const ember = themePalette('ember', 'light');
    expect(contrast(ember.accent, over(ember.bg, ember.accent, ALPHA.accentSoft.light))).toBeGreaterThanOrEqual(4.5);
    for (const [, appearance, p] of CASES) {
      // The tuner's in-tune needle on its zone; frets on a hovered chord card.
      expect(contrast(p.accent, p.zone), `zone ${appearance}`).toBeGreaterThanOrEqual(3);
      expect(contrast(p.fret, p['surface-hover']), `fret ${appearance}`).toBeGreaterThanOrEqual(3);
    }
  });

  it.each(DISTINCT_PAIRS)(`keeps %s and %s ${MIN_HUE_GAP}° and ΔE ${MIN_DELTA_E} apart`, (a, b) => {
    const failures = CASES.filter(([, , p]) => !distinct(p[a], p[b])).map(([name, appearance, p]) =>
      `${name} ${appearance}: ${a} ${p[a]} / ${b} ${p[b]} ` +
      `(${hueDistance(toOklch(p[a]).h, toOklch(p[b]).h).toFixed(0)}°, ΔE ${deltaE(p[a], p[b]).toFixed(3)})`);
    expect(failures).toEqual([]);
  });

  it('keeps correct and wrong answers apart for the seeds found in review', () => {
    const p = customPalette({ canvas: '#114246', accent: '#700536' }, 'light');
    expect(distinct(p['accent-strong'], p.danger)).toBe(true);
    expect(distinct(p.accent, p.danger)).toBe(true);
    const q = customPalette({ canvas: '#0158c2', accent: '#f7bfd3' }, 'dark');
    expect(deltaE(q['accent-strong'], q.danger)).toBeGreaterThanOrEqual(MIN_DELTA_E);
    expect(distinct(q['accent-strong'], q.danger)).toBe(true);
  });

  // A broader sweep: pastel and saturated accents all round the hue circle on
  // canvases from black to white, plus random pairs, in both appearances.
  it('holds every rendered pair to its minimum across a sweep of seeds', () => {
    const canvases = ['#000000', '#0158c2', '#114246', '#5a0d16', '#202020', '#2a1f33', '#d9d9d9', '#f5ecd7', '#ffffff'];
    const accents = Array.from({ length: 24 }, (_, i) => [
      fromOklch({ l: 0.65, c: 0.15, h: i * 15 }), fromOklch({ l: 0.88, c: 0.09, h: i * 15 }), fromOklch({ l: 0.4, c: 0.12, h: i * 15 }),
    ]).flat();
    const sweep = random(7122026);
    const hexAt = () => `#${Math.floor(sweep() * 0x1000000).toString(16).padStart(6, '0')}`;
    const seeds = [
      ...canvases.flatMap(canvas => accents.map(accent => ({ canvas, accent }))),
      ...Array.from({ length: 150 }, () => ({ canvas: hexAt(), accent: hexAt() })),
    ];
    const failures: string[] = [];
    for (const seed of seeds) {
      for (const appearance of APPEARANCES) {
        const p = customPalette(seed, appearance);
        const name = `${seed.canvas} ${seed.accent} ${appearance}`;
        for (const pair of contrastPairs(p, appearance)) {
          const ratio = contrast(pair.fg, pair.bg);
          if (ratio < pair.min) failures.push(`${name}: ${pair.what} ${ratio.toFixed(2)}`);
        }
        for (const [a, b] of DISTINCT_PAIRS) {
          if (!distinct(p[a], p[b])) failures.push(`${name}: ${a} ${p[a]} / ${b} ${p[b]} ΔE ${deltaE(p[a], p[b]).toFixed(3)}`);
        }
      }
    }
    expect(seeds.length).toBeGreaterThan(700);
    expect(failures).toEqual([]);
  }, 120_000);

  it('uses the opacities the stylesheets paint with', () => {
    const css = (file: string) => readFileSync(resolve(process.cwd(), 'src/styles', file), 'utf8');
    expect(css('notation.css')).toContain(`.fret-cell:hover { fill: color-mix(in srgb, var(--accent) ${ALPHA.cellHover * 100}%, transparent); }`);
    expect(css('quiz.css')).toMatch(new RegExp(`\\.continue-hint \\{[^}]*opacity: ${ALPHA.hint};`));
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
