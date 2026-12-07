// Colour maths for the theme derivation: sRGB hex, OKLab/OKLCH (Björn
// Ottosson's perceptual space, the one CSS `oklch()` uses) and WCAG 2.x
// contrast. Pure functions, no DOM.

export interface Rgb { r: number; g: number; b: number }
export interface Oklch { l: number; c: number; h: number }
interface Oklab { l: number; a: number; b: number }

export const HEX = /^#[0-9a-f]{6}$/i;

const clamp01 = (n: number) => Math.min(1, Math.max(0, n));

export function parseHex(hex: string): Rgb {
  if (!HEX.test(hex)) throw new Error(`not a #rrggbb colour: ${hex}`);
  const n = parseInt(hex.slice(1), 16);
  return { r: ((n >> 16) & 255) / 255, g: ((n >> 8) & 255) / 255, b: (n & 255) / 255 };
}

export function toHex({ r, g, b }: Rgb): string {
  const part = (v: number) => Math.round(clamp01(v) * 255).toString(16).padStart(2, '0');
  return `#${part(r)}${part(g)}${part(b)}`;
}

const toLinear = (v: number) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const toGamma = (v: number) => (v <= 0.0031308 ? v * 12.92 : 1.055 * Math.sign(v) * Math.abs(v) ** (1 / 2.4) - 0.055);

function rgbToOklab({ r, g, b }: Rgb): Oklab {
  const [lr, lg, lb] = [toLinear(r), toLinear(g), toLinear(b)];
  const l = Math.cbrt(0.4122214708 * lr + 0.5363325363 * lg + 0.0514459929 * lb);
  const m = Math.cbrt(0.2119034982 * lr + 0.6806995451 * lg + 0.1073969566 * lb);
  const s = Math.cbrt(0.0883024619 * lr + 0.2817188376 * lg + 0.6299787005 * lb);
  return {
    l: 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    a: 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    b: 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  };
}

function oklabToRgb({ l: L, a, b }: Oklab): Rgb {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return {
    r: toGamma(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s),
    g: toGamma(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s),
    b: toGamma(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s),
  };
}

export function toOklch(hex: string): Oklch {
  const { l, a, b } = rgbToOklab(parseHex(hex));
  const c = Math.hypot(a, b);
  const h = c < 1e-4 ? 0 : (Math.atan2(b, a) * 180 / Math.PI + 360) % 360;
  return { l, c, h };
}

const lchToRgb = ({ l, c, h }: Oklch): Rgb => {
  const rad = h * Math.PI / 180;
  return oklabToRgb({ l, a: c * Math.cos(rad), b: c * Math.sin(rad) });
};
const inGamut = ({ r, g, b }: Rgb) => [r, g, b].every(v => v >= -1e-4 && v <= 1 + 1e-4);

/** An OKLCH colour as hex; out-of-gamut colours keep their lightness and hue and lose chroma. */
export function fromOklch(lch: Oklch): string {
  const l = clamp01(lch.l);
  const c = Math.max(0, lch.c);
  if (inGamut(lchToRgb({ l, c, h: lch.h }))) return toHex(lchToRgb({ l, c, h: lch.h }));
  let lo = 0;
  let hi = c;
  for (let i = 0; i < 24; i++) {
    const mid = (lo + hi) / 2;
    if (inGamut(lchToRgb({ l, c: mid, h: lch.h }))) lo = mid; else hi = mid;
  }
  return toHex(lchToRgb({ l, c: lo, h: lch.h }));
}

/** WCAG 2.x relative luminance. */
export function luminance(hex: string): number {
  const { r, g, b } = parseHex(hex);
  return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
}

/** WCAG 2.x contrast ratio, 1 to 21. */
export function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

/** Smallest angle between two hues, 0 to 180 degrees. */
export function hueDistance(a: number, b: number): number {
  const d = Math.abs(a - b) % 360;
  return d > 180 ? 360 - d : d;
}

/** Euclidean distance in OKLab (ΔE_OK); about 0.02 is a just-noticeable difference. */
export function deltaE(a: string, b: string): number {
  const x = rgbToOklab(parseHex(a));
  const y = rgbToOklab(parseHex(b));
  return Math.hypot(x.l - y.l, x.a - y.a, x.b - y.b);
}

/** `a` blended towards `b` by `t` (0 to 1), in sRGB like CSS `color-mix(in srgb, …)`. */
export function mix(a: string, b: string, t: number): string {
  const x = parseHex(a);
  const y = parseHex(b);
  return toHex({ r: x.r + (y.r - x.r) * t, g: x.g + (y.g - x.g) * t, b: x.b + (y.b - x.b) * t });
}

/** A hex colour with transparency, as `rgba()`. */
export function withAlpha(hex: string, alpha: number): string {
  const { r, g, b } = parseHex(hex);
  return `rgba(${Math.round(r * 255)}, ${Math.round(g * 255)}, ${Math.round(b * 255)}, ${alpha})`;
}
