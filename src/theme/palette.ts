// Derives every colour token of the app from two seeds, a canvas (the page
// background) and an accent, for one appearance. Pure and deterministic: the
// same seeds always give the same palette. See docs/design/REDESIGN.md,
// section 11 (Themes).
import { contrast, deltaE, fromOklch, hueDistance, mix, toOklch, withAlpha, type Oklch } from './color';

export const APPEARANCES = ['light', 'dark'] as const;
export type Appearance = typeof APPEARANCES[number];

/** Every token a palette sets, written as `--<role>` on the document. */
export const ROLES = [
  // Neutrals, from the canvas
  'bg', 'bg-sunken', 'surface', 'surface-hover', 'elevated', 'elevated-hover',
  'fg', 'fg-2', 'muted',
  'line', 'line-strong', 'outline', 'fret', 'staff-line',
  // Accent: selection, correct, the highlighted note
  'accent', 'accent-strong', 'accent-hover', 'accent-soft', 'on-accent', 'focus',
  'hero', 'hero-line',
  // Fixed meanings
  'danger', 'danger-soft', 'danger-line', 'root', 'warn',
  // The keyboard picture
  'key-white', 'key-black', 'key-ink', 'key-edge',
  // Overlays
  'scrim', 'shadow',
] as const;
export type Role = typeof ROLES[number];
export type Palette = Record<Role, string>;

export interface Seeds {
  /** The page background, #rrggbb. */
  canvas: string;
  /** Selection, correct answers and highlighted notes, #rrggbb. */
  accent: string;
}

// Contrast targets (WCAG 2.x ratios), enforced by palette.test.ts.
export const CONTRAST = {
  /** `--fg` on bg, surface and elevated. */
  text: 7,
  /** `--fg-2`, `--muted`, `--danger`, `--warn` and `--accent` used as text. */
  small: 4.5,
  /** Lines and marks that carry meaning: strings, frets, staff lines, focus. */
  graphic: 3,
} as const;

// Accent, root and wrong must never be confused: in OKLCH their hues stay at
// least MIN_HUE_GAP degrees apart (when both are clearly coloured) and every
// pair is at least MIN_DELTA_E apart in OKLab. The derivation aims for
// HUE_TARGET to keep a margin.
export const MIN_HUE_GAP = 30;
export const MIN_DELTA_E = 0.1;
/** Below this chroma a colour reads as grey, so its hue is not compared. */
export const CHROMATIC = 0.05;
const HUE_TARGET = 45;
const DELTA_E_TARGET = 0.13;

// Preferred hues, in order: wrong stays a red (from rose to red-orange), the
// root stays an amber when it can.
const DANGER_HUES = [27.6, 18, 8, 358, 348, 38, 338, 328, 45, 318];
const ROOT_HUES = [80, 92, 68, 104, 116, 128, 200, 220, 300];

/** Lightness range of the canvas for each appearance. */
const CANVAS_L: Record<Appearance, [number, number]> = { dark: [0.13, 0.32], light: [0.9, 0.99] };
const CANVAS_MAX_C: Record<Appearance, number> = { dark: 0.08, light: 0.05 };

const lch = (l: number, c: number, h: number): Oklch => ({ l, c, h });
const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));

/**
 * Moves a colour's lightness away from the page (lighter on dark palettes,
 * darker on light ones) until it reaches contrast `min` against every colour
 * in `against`, or lightness runs out.
 */
function reach(color: Oklch, against: string[], min: number, appearance: Appearance): Oklch {
  const step = appearance === 'dark' ? 0.005 : -0.005;
  let c = { ...color };
  for (let i = 0; i < 200; i++) {
    const hex = fromOklch(c);
    if (against.every(b => contrast(hex, b) >= min)) return c;
    const l = c.l + step;
    if (l < 0 || l > 1) break;
    c = { ...c, l };
  }
  return c;
}

/**
 * A fixed-meaning colour (wrong, root) as hex, moved in lightness when needed
 * so it stays DELTA_E_TARGET away from colours it must not be confused with.
 * `fit` applies its contrast limits, which win over the distance.
 */
function separate(base: Oklch, others: string[], fit: (c: Oklch) => Oklch): string {
  const score = (hex: string) => Math.min(...others.map(o => deltaE(hex, o)));
  let best = fromOklch(fit(base));
  let bestScore = score(best);
  for (let k = 1; k <= 10 && bestScore < DELTA_E_TARGET; k++) {
    for (const sign of [1, -1]) {
      const hex = fromOklch(fit({ ...base, l: clamp(base.l + sign * k * 0.02, 0, 1) }));
      const s = score(hex);
      if (s > bestScore) {
        best = hex;
        bestScore = s;
      }
    }
  }
  return best;
}

/** The hue among `candidates` that keeps HUE_TARGET from every hue in `avoid`. */
function pickHue(candidates: number[], avoid: number[]): number {
  return candidates.find(h => avoid.every(a => hueDistance(h, a) >= HUE_TARGET)) ?? candidates[0];
}

/** The canvas the seed gives for an appearance: lightness and chroma kept within range. */
export function fitCanvas(canvas: string, appearance: Appearance): Oklch {
  const c = toOklch(canvas);
  const [lo, hi] = CANVAS_L[appearance];
  return lch(clamp(c.l, lo, hi), Math.min(c.c, CANVAS_MAX_C[appearance]), c.h);
}

/**
 * The canvas for the other appearance: lightness mirrored in OKLCH (1 − L,
 * then fitted to that appearance's range), hue and chroma kept.
 */
export function mirrorCanvas(canvas: string): { appearance: Appearance; canvas: string } {
  const c = toOklch(canvas);
  const appearance: Appearance = c.l >= 0.5 ? 'dark' : 'light';
  const [lo, hi] = CANVAS_L[appearance];
  return { appearance, canvas: fromOklch(lch(clamp(1 - c.l, lo, hi), Math.min(c.c, CANVAS_MAX_C[appearance]), c.h)) };
}

/** The appearance a canvas colour belongs to, by its OKLCH lightness. */
export const appearanceOf = (canvas: string): Appearance => (toOklch(canvas).l >= 0.5 ? 'light' : 'dark');

export function derivePalette(seeds: Seeds, appearance: Appearance): Palette {
  const dark = appearance === 'dark';
  const canvas = fitCanvas(seeds.canvas, appearance);
  const { l: L, h: H } = canvas;
  const tint = canvas.c;
  // A neutral at lightness `l`, tinted with the canvas hue.
  const grey = (l: number, k: number, cap = 0.03) => lch(l, Math.min(tint * k, cap), H);
  const hex = fromOklch;
  // Offsets from the canvas: lighter layers on dark palettes; on light ones
  // cards are whiter than the page and controls a little greyer.
  const at = (darkOffset: number, lightOffset: number) => clamp(L + (dark ? darkOffset : lightOffset), 0, 1);

  const bg = hex(grey(L, 1, CANVAS_MAX_C[appearance]));
  const bgSunken = hex(grey(at(-0.022, -0.03), 0.9));
  const surface = hex(grey(dark ? at(0.0375, 0) : clamp(L + 0.03, 0, 0.997), dark ? 1.33 : 0.5));
  const surfaceHover = hex(grey(at(0.065, -0.012), 1.6));
  const elevated = hex(grey(at(0.0776, -0.022), 1.66));
  const elevatedHover = hex(grey(at(0.1125, -0.045), 2));
  const line = hex(grey(at(0.1085, -0.07), 2));
  const lineStrong = hex(grey(at(0.164, -0.115), 2.6));
  const panes = [bg, surface];

  const outline = hex(reach(grey(at(0.29, -0.27), 3, 0.04), panes, 2.6, appearance));
  const fret = hex(reach(grey(at(0.32, -0.32), 3, 0.04), panes, CONTRAST.graphic, appearance));
  const staffLine = hex(reach(grey(dark ? 0.609 : 0.56, 2.7, 0.04), panes, 3.6, appearance));
  const textOn = [bg, bgSunken, surface, elevated];
  const muted = hex(reach(grey(dark ? 0.706 : 0.5, 2.5), textOn, CONTRAST.small + 0.3, appearance));
  const fg2 = hex(reach(grey(dark ? 0.846 : 0.37, 1.6), textOn, CONTRAST.small + 2, appearance));
  const fg = hex(reach(grey(dark ? 0.9645 : 0.2, 0.93), [...textOn, surfaceHover, elevatedHover], CONTRAST.text, appearance));

  // Accent. A seed with almost no colour cannot mark a note against the text,
  // so it gets a minimum chroma (in the canvas hue, or mint when that is grey too).
  const seed = toOklch(seeds.accent);
  const aH = seed.c >= 0.02 ? seed.h : tint >= 0.01 ? H : 163;
  const aC = clamp(seed.c, CHROMATIC + 0.01, 0.17);
  const onAccent = hex(dark ? lch(0.19, 0.02, aH) : lch(0.995, 0.004, aH));
  const fills = [onAccent];
  const accentL = dark ? clamp(seed.l, 0.72, 0.9) : clamp(seed.l, 0.42, 0.6);
  const accentLch = reach(reach(lch(accentL, aC, aH), textOn, CONTRAST.small + 0.2, appearance), fills, CONTRAST.small + 0.2, appearance);
  const accent = hex(accentLch);
  const strongLch = reach(
    dark ? lch(accentLch.l - 0.071, Math.min(aC + 0.037, 0.19), aH) : lch(accentLch.l - 0.05, Math.min(aC + 0.02, 0.19), aH),
    fills, CONTRAST.small + 0.2, appearance);
  const accentStrong = hex(strongLch);
  const accentHover = hex(reach(
    dark ? lch((accentLch.l + strongLch.l) / 2, (aC + strongLch.c) / 2, aH) : lch(strongLch.l - 0.05, strongLch.c, aH),
    fills, CONTRAST.small + 0.2, appearance));
  const focus = hex(reach(
    dark ? lch(Math.min(accentLch.l + 0.057, 0.95), Math.max(aC - 0.016, CHROMATIC), aH) : lch(accentLch.l - 0.03, aC, aH),
    panes, CONTRAST.graphic + 1, appearance));

  // Wrong and root keep their own hues, moved away from the accent's.
  const dangerH = pickHue(DANGER_HUES, [aH]);
  const rootH = pickHue(ROOT_HUES, [aH, dangerH]);
  const danger = separate(dark ? lch(0.74, 0.1265, dangerH) : lch(0.54, 0.17, dangerH), [accent],
    c => reach(reach(c, textOn, CONTRAST.small + 0.2, appearance), fills, CONTRAST.small + 0.2, appearance));
  const root = separate(dark ? lch(0.8165, 0.14, rootH) : lch(0.6, 0.13, rootH), [accent, danger],
    c => reach(reach(c, panes, CONTRAST.graphic + 0.5, appearance), fills, CONTRAST.small + 0.2, appearance));
  const warn = hex(reach(toOklch(root), textOn, CONTRAST.small + 0.2, appearance));

  return {
    bg, 'bg-sunken': bgSunken, surface, 'surface-hover': surfaceHover, elevated, 'elevated-hover': elevatedHover,
    fg, 'fg-2': fg2, muted,
    line, 'line-strong': lineStrong, outline, fret, 'staff-line': staffLine,
    accent, 'accent-strong': accentStrong, 'accent-hover': accentHover,
    'accent-soft': withAlpha(accent, dark ? 0.14 : 0.12), 'on-accent': onAccent, focus,
    hero: hex(dark ? lch(L + 0.118, Math.min(aC * 0.35, 0.045), aH) : lch(L - 0.03, Math.min(aC * 0.3, 0.04), aH)),
    'hero-line': hex(dark ? lch(L + 0.232, Math.min(aC * 0.5, 0.06), aH) : lch(L - 0.17, Math.min(aC * 0.5, 0.06), aH)),
    danger, 'danger-soft': withAlpha(danger, dark ? 0.14 : 0.1),
    'danger-line': dark ? mix(danger, bg, 0.62) : mix(danger, bg, 0.5),
    root, warn,
    // A real keyboard: white keys stay light, outlined so they read on a light page.
    'key-white': dark ? '#e3e1d8' : '#fdfcf9',
    'key-black': dark ? bg : hex(grey(0.24, 2)),
    'key-ink': '#1b1e1b',
    'key-edge': dark ? lineStrong : hex(reach(grey(0.66, 2), ['#fdfcf9'], CONTRAST.graphic, appearance)),
    scrim: dark ? 'rgba(0, 0, 0, 0.55)' : withAlpha(hex(grey(0.25, 2)), 0.32),
    shadow: dark ? 'rgba(0, 0, 0, 0.45)' : withAlpha(hex(grey(0.3, 2)), 0.16),
  };
}

/** Whether accent, root and wrong are far enough apart (MIN_HUE_GAP, MIN_DELTA_E). */
export function distinct(a: string, b: string): boolean {
  const x = toOklch(a);
  const y = toOklch(b);
  const hueOk = Math.min(x.c, y.c) < CHROMATIC || hueDistance(x.h, y.h) >= MIN_HUE_GAP;
  return hueOk && deltaE(a, b) >= MIN_DELTA_E;
}
