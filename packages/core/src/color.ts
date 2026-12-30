/**
 * Colour parsing, conversion and perceptual distance. Pure functions, no dependencies.
 *
 * Colour spaces:
 *  - sRGB (0–255 integer channels) is the canonical storage format.
 *  - OKLab / OKLCH (Björn Ottosson, 2020) for perceptual operations (palette generation,
 *    closest-colour search, ΔE).
 */

export interface RGB {
  r: number; // 0–255
  g: number;
  b: number;
}
export interface RGBA extends RGB {
  a: number; // 0–1
}
export interface HSL {
  h: number; // 0–360
  s: number; // 0–100
  l: number; // 0–100
}
export interface HSV {
  h: number;
  s: number;
  v: number;
}
export interface OKLab {
  L: number;
  a: number;
  b: number;
}
export interface OKLCH {
  L: number; // 0–1
  C: number; // 0–~0.37
  H: number; // 0–360
}
export interface CMYK {
  c: number;
  m: number;
  y: number;
  k: number;
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

const NAMED: Record<string, string> = {
  black: '#000000',
  white: '#ffffff',
  red: '#ff0000',
  green: '#008000',
  blue: '#0000ff',
  yellow: '#ffff00',
  gray: '#808080',
  grey: '#808080',
  silver: '#c0c0c0',
  navy: '#000080',
  maroon: '#800000',
  purple: '#800080',
  teal: '#008080',
  orange: '#ffa500',
  transparent: '#00000000',
};

/** Parse #rgb, #rgba, #rrggbb, #rrggbbaa, rgb(), rgba(), hsl(), hsla() and a few CSS names. */
export function parseColor(input: string): RGBA | null {
  if (typeof input !== 'string') return null;
  let s = input.trim().toLowerCase();
  if (NAMED[s]) s = NAMED[s];
  if (/^[0-9a-f]{3,8}$/.test(s) && [3, 4, 6, 8].includes(s.length)) s = '#' + s;

  if (s.startsWith('#')) {
    let hex = s.slice(1);
    if (!/^[0-9a-f]+$/.test(hex)) return null;
    if (hex.length === 3 || hex.length === 4) hex = [...hex].map((c) => c + c).join('');
    if (hex.length !== 6 && hex.length !== 8) return null;
    const n = (i: number) => parseInt(hex.slice(i, i + 2), 16);
    return { r: n(0), g: n(2), b: n(4), a: hex.length === 8 ? Math.round((n(6) / 255) * 1000) / 1000 : 1 };
  }

  const fn = s.match(/^(rgba?|hsla?)\((.*)\)$/);
  if (!fn) return null;
  const parts = fn[2]
    .replace(/\s*\/\s*/, ',')
    .split(/[\s,]+/)
    .filter(Boolean);
  if (parts.length < 3) return null;
  const alpha = parts[3] !== undefined ? parseAlpha(parts[3]) : 1;
  if (alpha === null) return null;

  if (fn[1].startsWith('rgb')) {
    const ch = parts.slice(0, 3).map((p) => (p.endsWith('%') ? (parseFloat(p) / 100) * 255 : parseFloat(p)));
    if (ch.some((v) => !Number.isFinite(v))) return null;
    return { r: clamp(Math.round(ch[0]), 0, 255), g: clamp(Math.round(ch[1]), 0, 255), b: clamp(Math.round(ch[2]), 0, 255), a: alpha };
  }
  const h = parseFloat(parts[0]);
  const sat = parseFloat(parts[1]);
  const l = parseFloat(parts[2]);
  if (![h, sat, l].every(Number.isFinite)) return null;
  return { ...hslToRgb({ h, s: sat, l }), a: alpha };
}

function parseAlpha(p: string): number | null {
  const v = p.endsWith('%') ? parseFloat(p) / 100 : parseFloat(p);
  return Number.isFinite(v) ? clamp(v, 0, 1) : null;
}

/** Parse or throw. Use when input has already been validated. */
export function rgb(input: string): RGBA {
  const c = parseColor(input);
  if (!c) throw new Error(`Invalid colour: "${input}"`);
  return c;
}

export function isValidColor(input: string): boolean {
  return parseColor(input) !== null;
}

export function toHex(c: RGB | RGBA, includeAlpha = false): string {
  const h = (n: number) => clamp(Math.round(n), 0, 255).toString(16).padStart(2, '0');
  const base = `#${h(c.r)}${h(c.g)}${h(c.b)}`.toUpperCase();
  if (includeAlpha && 'a' in c && c.a < 1) return base + h(c.a * 255).toUpperCase();
  return base;
}

export function toRgbString(c: RGB | RGBA): string {
  return 'a' in c && c.a < 1 ? `rgba(${c.r}, ${c.g}, ${c.b}, ${c.a})` : `rgb(${c.r}, ${c.g}, ${c.b})`;
}

/** Alpha-composite a (possibly translucent) foreground over an opaque background. */
export function composite(fg: RGBA, bg: RGB): RGB {
  const a = fg.a ?? 1;
  return {
    r: Math.round(fg.r * a + bg.r * (1 - a)),
    g: Math.round(fg.g * a + bg.g * (1 - a)),
    b: Math.round(fg.b * a + bg.b * (1 - a)),
  };
}

// ---------- HSL / HSV / CMYK ----------

export function rgbToHsl({ r, g, b }: RGB): HSL {
  const rn = r / 255,
    gn = g / 255,
    bn = b / 255;
  const max = Math.max(rn, gn, bn),
    min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  let h = 0,
    s = 0;
  const d = max - min;
  if (d !== 0) {
    s = d / (1 - Math.abs(2 * l - 1));
    if (max === rn) h = 60 * (((gn - bn) / d) % 6);
    else if (max === gn) h = 60 * ((bn - rn) / d + 2);
    else h = 60 * ((rn - gn) / d + 4);
  }
  if (h < 0) h += 360;
  return { h, s: s * 100, l: l * 100 };
}

export function hslToRgb({ h, s, l }: HSL): RGB {
  const sn = clamp(s, 0, 100) / 100,
    ln = clamp(l, 0, 100) / 100;
  const hh = (((h % 360) + 360) % 360) / 60;
  const c = (1 - Math.abs(2 * ln - 1)) * sn;
  const x = c * (1 - Math.abs((hh % 2) - 1));
  const m = ln - c / 2;
  const [r1, g1, b1] =
    hh < 1 ? [c, x, 0] : hh < 2 ? [x, c, 0] : hh < 3 ? [0, c, x] : hh < 4 ? [0, x, c] : hh < 5 ? [x, 0, c] : [c, 0, x];
  return { r: Math.round((r1 + m) * 255), g: Math.round((g1 + m) * 255), b: Math.round((b1 + m) * 255) };
}

export function rgbToHsv({ r, g, b }: RGB): HSV {
  const rn = r / 255,
    gn = g / 255,
    bn = b / 255;
  const max = Math.max(rn, gn, bn),
    min = Math.min(rn, gn, bn);
  const d = max - min;
  const { h } = rgbToHsl({ r, g, b });
  return { h, s: max === 0 ? 0 : (d / max) * 100, v: max * 100 };
}

/** Naive device-independent CMYK approximation. Not colour-managed: label it as an approximation in UI. */
export function rgbToCmyk({ r, g, b }: RGB): CMYK {
  const rn = r / 255,
    gn = g / 255,
    bn = b / 255;
  const k = 1 - Math.max(rn, gn, bn);
  if (k >= 1) return { c: 0, m: 0, y: 0, k: 100 };
  return {
    c: ((1 - rn - k) / (1 - k)) * 100,
    m: ((1 - gn - k) / (1 - k)) * 100,
    y: ((1 - bn - k) / (1 - k)) * 100,
    k: k * 100,
  };
}

// ---------- sRGB linearisation ----------

/**
 * sRGB → linear. Uses the 0.04045 breakpoint from IEC 61966-2-1 (WCAG 2.0 printed 0.03928;
 * the difference never changes the result for 8-bit colour values).
 */
export function srgbToLinear(channel255: number): number {
  const c = channel255 / 255;
  return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}

export function linearToSrgb(lin: number): number {
  const c = lin <= 0.0031308 ? lin * 12.92 : 1.055 * Math.pow(lin, 1 / 2.4) - 0.055;
  return c * 255;
}

// ---------- OKLab / OKLCH ----------

export function rgbToOklab({ r, g, b }: RGB): OKLab {
  const lr = srgbToLinear(r),
    lg = srgbToLinear(g),
    lb = srgbToLinear(b);
  const l = Math.cbrt(0.4122214708 * lr + 0.5363325363 * lg + 0.0514459929 * lb);
  const m = Math.cbrt(0.2119034982 * lr + 0.6806995451 * lg + 0.1073969566 * lb);
  const s = Math.cbrt(0.0883024619 * lr + 0.2817188376 * lg + 0.6299787005 * lb);
  return {
    L: 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    a: 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    b: 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  };
}

/** Returns unclamped linear-light channels; use `inGamut` / `oklchToRgb` for safe output. */
export function oklabToLinearRgb({ L, a, b }: OKLab): [number, number, number] {
  const l = Math.pow(L + 0.3963377774 * a + 0.2158037573 * b, 3);
  const m = Math.pow(L - 0.1055613458 * a - 0.0638541728 * b, 3);
  const s = Math.pow(L - 0.0894841775 * a - 1.291485548 * b, 3);
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ];
}

export function oklabToOklch({ L, a, b }: OKLab): OKLCH {
  const C = Math.sqrt(a * a + b * b);
  let H = (Math.atan2(b, a) * 180) / Math.PI;
  if (H < 0) H += 360;
  return { L, C, H: C < 1e-4 ? 0 : H };
}

export function oklchToOklab({ L, C, H }: OKLCH): OKLab {
  const hr = (H * Math.PI) / 180;
  return { L, a: C * Math.cos(hr), b: C * Math.sin(hr) };
}

export function rgbToOklch(c: RGB): OKLCH {
  return oklabToOklch(rgbToOklab(c));
}

const GAMUT_EPS = 1e-6;

/** True when the OKLCH colour can be represented in sRGB without clipping. */
export function inGamut(c: OKLCH): boolean {
  return oklabToLinearRgb(oklchToOklab(c)).every((v) => v >= -GAMUT_EPS && v <= 1 + GAMUT_EPS);
}

/**
 * Convert OKLCH to sRGB. Out-of-gamut colours are mapped explicitly by reducing chroma
 * (binary search, hue and lightness preserved). `mapped` tells the caller this happened.
 */
export function oklchToRgb(c: OKLCH): { rgb: RGB; mapped: boolean } {
  let target = { ...c, L: clamp(c.L, 0, 1) };
  let mapped = target.L !== c.L;
  if (!inGamut(target)) {
    mapped = true;
    let lo = 0,
      hi = target.C;
    for (let i = 0; i < 30; i++) {
      const mid = (lo + hi) / 2;
      if (inGamut({ ...target, C: mid })) lo = mid;
      else hi = mid;
    }
    target = { ...target, C: lo };
  }
  const [r, g, b] = oklabToLinearRgb(oklchToOklab(target));
  return {
    rgb: {
      r: clamp(Math.round(linearToSrgb(clamp(r, 0, 1))), 0, 255),
      g: clamp(Math.round(linearToSrgb(clamp(g, 0, 1))), 0, 255),
      b: clamp(Math.round(linearToSrgb(clamp(b, 0, 1))), 0, 255),
    },
    mapped,
  };
}

/**
 * Perceptual distance ΔE_OK, scaled ×100 so ~2 is a just-noticeable difference
 * and ~10+ is clearly different.
 */
export function deltaE(a: RGB, b: RGB): number {
  const x = rgbToOklab(a),
    y = rgbToOklab(b);
  return Math.sqrt((x.L - y.L) ** 2 + (x.a - y.a) ** 2 + (x.b - y.b) ** 2) * 100;
}

/** Mix two colours in OKLab. t=0 → a, t=1 → b. */
export function mixOklab(a: RGB, b: RGB, t: number): RGB {
  const x = rgbToOklab(a),
    y = rgbToOklab(b);
  const L = x.L + (y.L - x.L) * t;
  return oklchToRgb(oklabToOklch({ L, a: x.a + (y.a - x.a) * t, b: x.b + (y.b - x.b) * t })).rgb;
}

/** All supported representations for the colour converter tool. */
export function describeColor(input: string) {
  const c = parseColor(input);
  if (!c) return null;
  const hsl = rgbToHsl(c);
  const hsv = rgbToHsv(c);
  const lch = rgbToOklch(c);
  const cmyk = rgbToCmyk(c);
  const r1 = (n: number, d = 1) => Math.round(n * 10 ** d) / 10 ** d;
  return {
    hex: toHex(c),
    hex8: toHex(c, true),
    rgb: toRgbString(c),
    hsl: `hsl(${r1(hsl.h)} ${r1(hsl.s)}% ${r1(hsl.l)}%)`,
    hsv: `hsv(${r1(hsv.h)}, ${r1(hsv.s)}%, ${r1(hsv.v)}%)`,
    oklch: `oklch(${r1(lch.L * 100, 2)}% ${r1(lch.C, 4)} ${r1(lch.H, 2)})`,
    cmyk: `cmyk(${r1(cmyk.c)}%, ${r1(cmyk.m)}%, ${r1(cmyk.y)}%, ${r1(cmyk.k)}%) (approximation)`,
    alpha: c.a,
  };
}

// ---------- Colour vision deficiency simulation ----------

/**
 * Machado, Oliveira & Fernandes (2009) matrices at severity 1.0, applied to linear RGB.
 * These are approximations for education, not a substitute for testing with people.
 */
export const CVD_MATRICES = {
  protanopia: [0.152286, 1.052583, -0.204868, 0.114503, 0.786281, 0.099216, -0.003882, -0.048116, 1.051998],
  deuteranopia: [0.367322, 0.860646, -0.227968, 0.280085, 0.672501, 0.047413, -0.01182, 0.04294, 0.968881],
  tritanopia: [1.255528, -0.076749, -0.178779, -0.078411, 0.930809, 0.147602, 0.004733, 0.691367, 0.3039],
  achromatopsia: [0.2126, 0.7152, 0.0722, 0.2126, 0.7152, 0.0722, 0.2126, 0.7152, 0.0722],
} as const;
export type CvdType = keyof typeof CVD_MATRICES;

export function simulateCvd(c: RGB, type: CvdType): RGB {
  const m = CVD_MATRICES[type];
  const v = [srgbToLinear(c.r), srgbToLinear(c.g), srgbToLinear(c.b)];
  const out = [0, 1, 2].map((row) => clamp(m[row * 3] * v[0] + m[row * 3 + 1] * v[1] + m[row * 3 + 2] * v[2], 0, 1));
  return { r: Math.round(linearToSrgb(out[0])), g: Math.round(linearToSrgb(out[1])), b: Math.round(linearToSrgb(out[2])) };
}

/** SVG feColorMatrix `values` string for a CVD type (feColorMatrix works in linearRGB by default). */
export function cvdFeColorMatrix(type: CvdType): string {
  const m = CVD_MATRICES[type];
  return [m.slice(0, 3), m.slice(3, 6), m.slice(6, 9)].map((r) => [...r, 0, 0].join(' ')).join(' ') + ' 0 0 0 1 0';
}
