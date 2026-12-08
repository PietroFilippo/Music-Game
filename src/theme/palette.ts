// Derives every colour token of the app from two seeds, a canvas (the page
// background) and an accent, for one appearance. Pure and deterministic: the
// same seeds always give the same palette. See docs/design/REDESIGN.md,
// section 11 (Themes).
import { contrast, deltaE, fromOklch, HEX, hueDistance, mix, toOklch, withAlpha, type Oklch } from './color';

export { HEX };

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
  'hero', 'hero-line', 'zone',
  // Fixed meanings
  'danger', 'danger-soft', 'danger-line', 'root', 'warn',
  // The keyboard picture
  'key-white', 'key-black', 'key-ink', 'key-edge',
  // Overlays
  'scrim', 'shadow',
] as const;
export type Role = typeof ROLES[number];
export type Palette = Record<Role, string>;

/** The roles painted with transparency, as rgba(); every other role is #rrggbb. */
export const ALPHA_ROLES: readonly Role[] = ['accent-soft', 'danger-soft', 'scrim', 'shadow'];
/** An rgba() value as the derivation writes it. */
export const RGBA_VALUE = /^rgba\(\d{1,3}, \d{1,3}, \d{1,3}, (0|1|0?\.\d+)\)$/;

/** Whether `value` is something the app would write for `role`. */
export function isColorValue(role: Role, value: unknown): value is string {
  return typeof value === 'string' && (ALPHA_ROLES.includes(role) ? RGBA_VALUE : HEX).test(value);
}

export interface Seeds {
  /** The page background, #rrggbb. */
  canvas: string;
  /** Selection, correct answers and highlighted notes, #rrggbb. */
  accent: string;
}

// Contrast targets (WCAG 2.x ratios), enforced by palette.test.ts through
// contrastPairs below.
export const CONTRAST = {
  /** Body text. */
  text: 7,
  /** Secondary text, labels, and colours used as text. */
  small: 4.5,
  /** Lines and marks that carry meaning: strings, frets, staff lines, focus, needles. */
  graphic: 3,
} as const;

// Opacities the stylesheets paint with; composites are flattened with them.
export const ALPHA = {
  /** --accent-soft: verdict panels, note halos. */
  accentSoft: { dark: 0.14, light: 0.12 },
  /** --danger-soft: the wrong verdict panel. */
  dangerSoft: { dark: 0.14, light: 0.1 },
  /** The lane behind a highlighted string (Fretboard.tsx). */
  lane: 0.06,
  /** A hand position tinted on the neck, e.g. first position (Fretboard.tsx `zone`). Frets must read on it at 3 : 1;
   *  any stronger tint would change the fret colour of the built-in themes. */
  zone: 0.06,
  /** A hovered position on the neck (.fret-cell:hover in notation.css), painted over the frets. */
  cellHover: 0.08,
  /** The key hint on Continue (.continue-hint). */
  hint: 0.75,
} as const;

// Accent, root and wrong must never be confused, and neither may the colours
// shown beside them (the correct answer button is --accent-strong, the
// off-pitch needle --warn): on the final colours, their OKLCH hues stay at
// least MIN_HUE_GAP degrees apart (when both are clearly coloured) and every
// pair is at least MIN_DELTA_E apart in OKLab. The derivation aims for the
// larger HUE_TARGET and DELTA_E_TARGET to keep a margin.
export const MIN_HUE_GAP = 30;
export const MIN_DELTA_E = 0.1;
/** Below this chroma a colour reads as grey, so its hue is not compared. */
export const CHROMATIC = 0.05;
const HUE_TARGET = 40;
const DELTA_E_TARGET = 0.13;

/** Pairs of roles the app shows side by side with different meanings. */
export const DISTINCT_PAIRS: readonly [Role, Role][] = [
  ['accent', 'danger'], ['accent', 'root'], ['root', 'danger'],
  // Answer buttons: correct is --accent-strong, wrong --danger.
  ['accent-strong', 'danger'],
  // The tuner's needle: in tune --accent, off pitch --warn.
  ['accent', 'warn'],
];

// Preferred hues, in order: wrong stays a red (from rose to red-orange), the
// root stays an amber when it can. Each is tried with these lightness moves.
const DANGER_HUES = [27.6, 18, 8, 358, 348, 38, 338, 328, 45, 318];
const ROOT_HUES = [80, 92, 68, 104, 116, 128, 200, 220, 300, 160];
const LIGHTNESS_MOVES = [0, 0.03, -0.03, 0.06, -0.06, 0.09, -0.09, 0.12, -0.12];

/** Lightness range of the canvas for each appearance. */
const CANVAS_L: Record<Appearance, [number, number]> = { dark: [0.13, 0.32], light: [0.9, 0.99] };
const CANVAS_MAX_C: Record<Appearance, number> = { dark: 0.08, light: 0.05 };

const lch = (l: number, c: number, h: number): Oklch => ({ l, c, h });
const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));

/** A tint painted at `alpha` over `base`, flattened (the browser blends in sRGB). */
export const over = (base: string, tint: string, alpha: number) => mix(base, tint, alpha);

/**
 * Moves a colour's lightness away from the page (lighter on dark palettes,
 * darker on light ones) until it reaches contrast `min` against every colour
 * in `against`, or lightness runs out. `against` may depend on the candidate,
 * for a tint of the colour itself.
 */
function reach(color: Oklch, against: string[] | ((hex: string) => string[]), min: number, appearance: Appearance): Oklch {
  return reachWhere(color, hex => (typeof against === 'function' ? against(hex) : against).every(b => contrast(hex, b) >= min), appearance);
}

/** Like reach, until `ok` holds for the colour as hex. */
function reachWhere(color: Oklch, ok: (hex: string) => boolean, appearance: Appearance): Oklch {
  const step = appearance === 'dark' ? 0.005 : -0.005;
  let c = { ...color };
  for (let i = 0; i < 200; i++) {
    if (ok(fromOklch(c))) return c;
    const l = c.l + step;
    if (l < 0 || l > 1) break;
    c = { ...c, l };
  }
  return c;
}

/** How well two colours are kept apart: 1 or more meets HUE_TARGET and DELTA_E_TARGET. */
function separation(a: string, b: string): number {
  const x = toOklch(a);
  const y = toOklch(b);
  const hue = Math.min(x.c, y.c) < CHROMATIC ? Infinity : hueDistance(x.h, y.h) / HUE_TARGET;
  return Math.min(hue, deltaE(a, b) / DELTA_E_TARGET);
}

/**
 * A fixed-meaning colour (wrong, root): the first preferred hue, then the
 * smallest change of chroma and lightness, whose final colour (after `fit`
 * applies its contrast limits) stays clearly coloured and scores at least 1;
 * otherwise the best one found.
 */
function choose(hues: number[], base: (hue: number) => Oklch, fit: (c: Oklch) => Oklch, score: (hex: string) => number): { hex: string; score: number } {
  let best = '';
  let bestScore = -1;
  for (const hue of hues) {
    const b = base(hue);
    for (const c of [b.c, b.c + 0.04]) {
      for (const move of LIGHTNESS_MOVES) {
        const hex = fromOklch(fit({ l: clamp(b.l + move, 0, 1), c, h: hue }));
        // Near white or black a colour loses its chroma and, with it, its meaning.
        const s = toOklch(hex).c < CHROMATIC + 0.01 ? 0 : score(hex);
        if (s >= 1) return { hex, score: s };
        if (s > bestScore) {
          best = hex;
          bestScore = s;
        }
      }
    }
  }
  return { hex: best, score: bestScore };
}

/** Lightness moves tried on the correct-answer button when no wrong colour keeps clear of it. */
const STRONG_MOVES = [-0.02, 0.02, -0.04, 0.04, -0.06, 0.06, -0.08, 0.08, -0.1, 0.1];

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
  const fits = (c: Oklch, against: string[] | ((hex: string) => string[]), min: number) => reach(c, against, min, appearance);

  // Neutrals
  const bg = hex(grey(L, 1, CANVAS_MAX_C[appearance]));
  const bgSunken = hex(grey(at(-0.022, -0.03), 0.9));
  const surface = hex(grey(dark ? at(0.0375, 0) : clamp(L + 0.03, 0, 0.997), dark ? 1.33 : 0.5));
  const surfaceHover = hex(grey(at(0.065, -0.012), 1.6));
  const elevated = hex(grey(at(0.0776, -0.022), 1.66));
  const elevatedHover = hex(grey(at(0.1125, -0.045), 2));
  const line = hex(grey(at(0.1085, -0.07), 2));
  const lineStrong = hex(grey(at(0.164, -0.115), 2.6));
  const panes = [bg, surface];
  const textOn = [bg, bgSunken, surface, elevated, surfaceHover];
  const muted = hex(fits(grey(dark ? 0.706 : 0.5, 2.5), textOn, CONTRAST.small + 0.3));
  const fg2 = hex(fits(grey(dark ? 0.846 : 0.37, 1.6), textOn, CONTRAST.small + 2));
  const fg = hex(fits(grey(dark ? 0.9645 : 0.2, 0.93), [...textOn, elevatedHover], CONTRAST.text));
  const outline = hex(fits(grey(at(0.29, -0.27), 3, 0.04), panes, 2.6));
  const staffLine = hex(fits(grey(dark ? 0.609 : 0.56, 2.7, 0.04), panes, 3.6));

  // Accent. A seed with almost no colour cannot mark a note against the text,
  // so it gets a minimum chroma (in the canvas hue, or mint when that is grey too).
  const seed = toOklch(seeds.accent);
  const aH = seed.c >= 0.02 ? seed.h : tint >= 0.01 ? H : 163;
  const aC = clamp(seed.c, CHROMATIC + 0.01, 0.17);
  const onAccent = hex(dark ? lch(0.19, 0.02, aH) : lch(0.995, 0.004, aH));
  const softA = ALPHA.accentSoft[appearance];
  // Used as text on the page, on cards and buttons (also hovered) and on its own
  // tint (verdicts, halos); as a needle and a progress fill on the tracks.
  const accentLch = fits(fits(fits(lch(dark ? clamp(seed.l, 0.72, 0.9) : clamp(seed.l, 0.42, 0.6), aC, aH),
    h => [...textOn, elevatedHover, over(bg, h, softA), over(surface, h, softA)], CONTRAST.small + 0.2),
  [line, lineStrong], CONTRAST.graphic + 0.2), [onAccent], CONTRAST.small + 0.2);
  const accent = hex(accentLch);
  // Primary buttons: on-accent text and the key hint at ALPHA.hint; as a
  // switch or a slider thumb it also reads on a panel.
  const strongBase = dark ? lch(accentLch.l - 0.071, Math.min(aC + 0.037, 0.19), aH) : lch(accentLch.l - 0.05, Math.min(aC + 0.02, 0.19), aH);
  const fitStrong = (c: Oklch) => hex(fits(fits(c, h => [onAccent, over(h, onAccent, ALPHA.hint)], CONTRAST.small + 0.2), [surface], CONTRAST.graphic + 0.2));

  // Wrong keeps its own hue, chosen on the final colours so it stays apart
  // from the accent and from the correct-answer button. If no wrong colour
  // can, the button moves instead, within its own contrast limits.
  const softD = ALPHA.dangerSoft[appearance];
  const dangerFor = (strong: string) => choose(DANGER_HUES, h => (dark ? lch(0.74, 0.1265, h) : lch(0.54, 0.17, h)),
    c => fits(fits(c, h => [...textOn, over(bg, h, softD)], CONTRAST.small + 0.2), [onAccent], CONTRAST.small + 0.2),
    h => Math.min(separation(h, accent), separation(h, strong)));
  let accentStrong = fitStrong(strongBase);
  let wrong = dangerFor(accentStrong);
  for (const move of STRONG_MOVES) {
    if (wrong.score >= 1) break;
    const strong = fitStrong({ ...strongBase, l: clamp(strongBase.l + move, 0, 1) });
    const pick = dangerFor(strong);
    if (pick.score > wrong.score) {
      accentStrong = strong;
      wrong = pick;
    }
  }
  const danger = wrong.hex;
  const strongLch = toOklch(accentStrong);
  const accentHover = hex(fits(
    dark ? lch((accentLch.l + strongLch.l) / 2, (aC + strongLch.c) / 2, aH) : lch(strongLch.l - 0.05, strongLch.c, aH),
    [onAccent], CONTRAST.small + 0.2));
  const focus = hex(fits(
    dark ? lch(Math.min(accentLch.l + 0.057, 0.95), Math.max(aC - 0.016, CHROMATIC), aH) : lch(accentLch.l - 0.03, aC, aH),
    panes, CONTRAST.graphic + 1));

  // The root likewise, apart from the accent and wrong; the off-pitch needle
  // (warn, derived from the root) apart from the in-tune accent.
  const warnFor = (root: string) => hex(fits(fits(toOklch(root), textOn, CONTRAST.small + 0.2), [lineStrong], CONTRAST.graphic + 0.2));
  const root = choose(ROOT_HUES, h => (dark ? lch(0.8165, 0.14, h) : lch(0.6, 0.13, h)),
    c => fits(fits(c, [...panes, surfaceHover], CONTRAST.graphic + 0.5), [onAccent], CONTRAST.small + 0.2),
    h => Math.min(separation(h, accent), separation(h, danger), separation(warnFor(h), accent))).hex;
  const warn = warnFor(root);

  // Frets read on the page, on cards (also hovered), across a lit string's
  // lane or a tinted hand position, and under the tint of a hovered position,
  // which covers them too.
  const lanes = [ALPHA.lane, ALPHA.zone].flatMap(alpha => [over(bg, accent, alpha), over(surface, accent, alpha)]);
  const hovered = (c: string) => over(c, accent, ALPHA.cellHover);
  const fret = hex(reachWhere(grey(at(0.32, -0.32), 3, 0.04), f =>
    [...panes, surfaceHover, ...lanes].every(b => contrast(f, b) >= CONTRAST.graphic + 0.05)
    && [...panes, ...lanes].every(b => contrast(hovered(f), hovered(b)) >= CONTRAST.graphic + 0.05), appearance));
  // The tuner's in-tune zone: as much accent as keeps the needle (accent) readable on it.
  const zoneBase = dark ? lineStrong : surface;
  const zone = [0.35, 0.3, 0.25, 0.2, 0.15, 0.1, 0.05].map(t => over(zoneBase, accent, t))
    .find(z => contrast(accent, z) >= CONTRAST.graphic + 0.2) ?? zoneBase;
  // The Up next band: its label and caption must stay readable on the tint.
  let heroLch = dark ? lch(L + 0.118, Math.min(aC * 0.35, 0.045), aH) : lch(L - 0.03, Math.min(aC * 0.3, 0.04), aH);
  for (let i = 0; i < 40 && (contrast(muted, hex(heroLch)) < CONTRAST.small + 0.2 || contrast(fg, hex(heroLch)) < CONTRAST.text); i++) {
    heroLch = { ...heroLch, l: heroLch.l + (L - heroLch.l) * 0.15 };
  }

  return {
    bg, 'bg-sunken': bgSunken, surface, 'surface-hover': surfaceHover, elevated, 'elevated-hover': elevatedHover,
    fg, 'fg-2': fg2, muted,
    line, 'line-strong': lineStrong, outline, fret, 'staff-line': staffLine,
    accent, 'accent-strong': accentStrong, 'accent-hover': accentHover,
    'accent-soft': withAlpha(accent, softA), 'on-accent': onAccent, focus,
    hero: hex(heroLch),
    'hero-line': hex(dark ? lch(L + 0.232, Math.min(aC * 0.5, 0.06), aH) : lch(L - 0.17, Math.min(aC * 0.5, 0.06), aH)),
    zone,
    danger, 'danger-soft': withAlpha(danger, softD),
    'danger-line': dark ? mix(danger, bg, 0.62) : mix(danger, bg, 0.5),
    root, warn,
    // A real keyboard: white keys stay light, outlined so they read on a light page.
    'key-white': dark ? '#e3e1d8' : '#fdfcf9',
    'key-black': dark ? bg : hex(grey(0.24, 2)),
    'key-ink': '#1b1e1b',
    'key-edge': dark ? lineStrong : hex(fits(grey(0.66, 2), ['#fdfcf9'], CONTRAST.graphic)),
    scrim: dark ? 'rgba(0, 0, 0, 0.55)' : withAlpha(hex(grey(0.25, 2)), 0.32),
    shadow: dark ? 'rgba(0, 0, 0, 0.45)' : withAlpha(hex(grey(0.3, 2)), 0.16),
  };
}

/** Whether two colours are far enough apart (MIN_HUE_GAP, MIN_DELTA_E). */
export function distinct(a: string, b: string): boolean {
  const x = toOklch(a);
  const y = toOklch(b);
  const hueOk = Math.min(x.c, y.c) < CHROMATIC || hueDistance(x.h, y.h) >= MIN_HUE_GAP;
  return hueOk && deltaE(a, b) >= MIN_DELTA_E;
}

export interface ContrastPair {
  /** Where the app paints it, for test messages. */
  what: string;
  fg: string;
  bg: string;
  min: number;
}

/**
 * Every foreground and background the app paints together, with the ratio
 * each needs. Tinted backgrounds (verdict panels, halos, the string lane, the
 * tuner zone) and the faded key hint are flattened first.
 */
export function contrastPairs(p: Palette, appearance: Appearance): ContrastPair[] {
  const { text, small, graphic } = CONTRAST;
  const pairs: ContrastPair[] = [];
  const on = (fg: Role, backs: Partial<Record<string, string>>, min: number) => {
    for (const [name, bg] of Object.entries(backs)) pairs.push({ what: `${fg} on ${name}`, fg: p[fg], bg: bg!, min });
  };
  const roles = (...names: Role[]) => Object.fromEntries(names.map(n => [n, p[n]]));
  const accentTint = (base: Role) => over(p[base], p.accent, ALPHA.accentSoft[appearance]);
  const lane = (base: Role) => over(p[base], p.accent, ALPHA.lane);
  const zone = (base: Role) => over(p[base], p.accent, ALPHA.zone);
  const hovered = (c: string) => over(c, p.accent, ALPHA.cellHover);

  // Segmented controls sit on --bg-sunken; secondary buttons and theme cards hover to --elevated-hover.
  on('fg', roles('bg', 'bg-sunken', 'surface', 'elevated', 'surface-hover', 'elevated-hover', 'hero'), text);
  // --fg-2 is also the barre of a chord diagram on a hovered card.
  on('fg-2', roles('bg', 'surface', 'surface-hover'), small);
  on('muted', roles('bg', 'bg-sunken', 'surface', 'elevated', 'surface-hover', 'hero'), small);
  on('on-accent', roles('accent', 'accent-strong', 'accent-hover', 'root', 'danger'), small);
  pairs.push({ what: 'key hint on accent-strong', fg: over(p['accent-strong'], p['on-accent'], ALPHA.hint), bg: p['accent-strong'], min: small });
  // The chosen theme card names itself in the accent on --elevated, or --elevated-hover under the pointer.
  on('accent', {
    ...roles('bg', 'surface', 'elevated', 'surface-hover', 'elevated-hover'),
    'accent-soft over bg': accentTint('bg'), 'accent-soft over surface': accentTint('surface'),
  }, small);
  on('danger', { ...roles('bg', 'surface', 'elevated'), 'danger-soft over bg': over(p.bg, p.danger, ALPHA.dangerSoft[appearance]) }, small);
  on('warn', roles('bg', 'surface'), small);
  on('focus', roles('bg', 'surface'), graphic);
  on('fret', {
    ...roles('bg', 'surface', 'surface-hover'), 'lane over bg': lane('bg'), 'lane over surface': lane('surface'),
    'zone over bg': zone('bg'), 'zone over surface': zone('surface'),
  }, graphic);
  // Strings cross the tinted hand position, and its dashed edge is drawn in the accent.
  on('muted', { 'zone over bg': zone('bg'), 'zone over surface': zone('surface') }, graphic);
  on('accent', { 'zone over bg': zone('bg'), 'zone over surface': zone('surface') }, graphic);
  // A hovered position tints everything under it, the fret included.
  for (const [name, bg] of Object.entries({
    bg: p.bg, surface: p.surface, 'lane over bg': lane('bg'), 'lane over surface': lane('surface'),
    'zone over bg': zone('bg'), 'zone over surface': zone('surface'),
  })) {
    pairs.push({ what: `hovered fret on hovered ${name}`, fg: hovered(p.fret), bg: hovered(bg), min: graphic });
  }
  on('staff-line', roles('bg', 'surface'), graphic);
  on('root', roles('bg', 'surface', 'surface-hover'), graphic);
  // The tuner: the needle is the accent in tune, the warning colour off pitch;
  // the edge of the zone is the accent too, so the zone reads against the track.
  pairs.push({ what: 'needle (accent) on zone', fg: p.accent, bg: p.zone, min: graphic });
  pairs.push({ what: 'needle and zone edge (accent) on the track (line-strong)', fg: p.accent, bg: p['line-strong'], min: graphic });
  on('warn', roles('line-strong'), graphic);
  // Progress fills on their tracks, the switch knob, and switches and thumbs on a panel.
  on('accent', roles('line'), graphic);
  on('fg', roles('outline'), graphic);
  on('accent-strong', roles('surface'), graphic);
  on('key-ink', roles('key-white'), text);
  on('key-edge', roles('key-white'), graphic);
  return pairs;
}

/** True for a palette with every role set to the kind of value the app writes for it. */
export function isPalette(value: unknown): value is Palette {
  if (!value || typeof value !== 'object') return false;
  const p = value as Record<string, unknown>;
  return ROLES.every(role => isColorValue(role, p[role]));
}
