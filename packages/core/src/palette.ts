/**
 * Accessible palette tools: constrained generator, contrast matrix, closest accessible
 * replacement, shades/tints, harmonies, light/dark themes and exports.
 *
 * Every returned palette comes with a validation table for every required pairing.
 * If constraints cannot be met, the result says why instead of returning invalid colours.
 */
import {
  CvdType,
  RGB,
  deltaE,
  inGamut,
  mixOklab,
  oklchToRgb,
  parseColor,
  rgbToOklch,
  simulateCvd,
  toHex,
} from './color.js';
import { contrastRatio, formatRatio, relativeLuminance, requiredLuminanceRange } from './contrast.js';
import { createRng } from './random.js';

export type Harmony = 'any' | 'monochromatic' | 'analogous' | 'complementary' | 'split-complementary' | 'triadic' | 'tetradic';

export interface Range {
  min: number;
  max: number;
}

/** OKLCH presets for the "style" control. L is 0–1, C is chroma. */
export const PALETTE_STYLES: Record<string, { L: Range; C: Range; label: string }> = {
  any: { L: { min: 0, max: 1 }, C: { min: 0, max: 0.37 }, label: 'Any' },
  vibrant: { L: { min: 0.35, max: 0.8 }, C: { min: 0.15, max: 0.37 }, label: 'Vibrant' },
  muted: { L: { min: 0.3, max: 0.8 }, C: { min: 0.03, max: 0.09 }, label: 'Muted' },
  pastel: { L: { min: 0.82, max: 0.95 }, C: { min: 0.04, max: 0.11 }, label: 'Pastel' },
  deep: { L: { min: 0.2, max: 0.45 }, C: { min: 0.06, max: 0.2 }, label: 'Deep / dark' },
  neutral: { L: { min: 0, max: 1 }, C: { min: 0, max: 0.02 }, label: 'Neutral' },
};

export interface PaletteConstraints {
  /** Total colours wanted, including locked colours. */
  count: number;
  /** Each generated colour must reach `minContrast` against every one of these. */
  backgrounds?: string[];
  minContrast?: number;
  /** Colours that must be in the palette. They are validated and reported, never altered. */
  locked?: string[];
  /** Colours to avoid: generated colours must be ≥ `excludeDistance` ΔE away. */
  excluded?: string[];
  excludeDistance?: number;
  /** Hue window in degrees (wraps, e.g. {min: 330, max: 30}). */
  hue?: Range;
  /** OKLCH chroma range. */
  chroma?: Range;
  /** OKLCH lightness range, 0–1. */
  lightness?: Range;
  /** Minimum ΔE (×100) between any two palette colours. */
  minSeparation?: number;
  /** Stay within `maxDeviation` ΔE of this brand colour. */
  brand?: { color: string; maxDeviation: number };
  harmony?: Harmony;
  /** Base hue for harmony; defaults to brand or first locked colour hue. */
  baseHue?: number;
  /** Require every pair to remain ≥ `minSeparation` ΔE apart under these CVD simulations (chart palettes). */
  cvdSafe?: CvdType[];
  /** Warm = hues 0–90 & 300–360, cool = 150–270. */
  temperature?: 'any' | 'warm' | 'cool';
  seed?: string | number;
  maxAttempts?: number;
}

export interface PairCheck {
  color: string;
  against: string;
  ratio: number;
  ratioDisplay: string;
  required: number;
  passed: boolean;
}

export interface PaletteResult {
  ok: boolean;
  colors: { hex: string; locked: boolean; oklch: { L: number; C: number; H: number } }[];
  checks: PairCheck[];
  conflicts: string[];
  warnings: string[];
  seed: string;
  attempts: number;
}

const HARMONY_OFFSETS: Record<Harmony, number[]> = {
  any: [],
  monochromatic: [0],
  analogous: [-30, 0, 30],
  complementary: [0, 180],
  'split-complementary': [0, 150, 210],
  triadic: [0, 120, 240],
  tetradic: [0, 90, 180, 270],
};

const HARMONY_TOLERANCE: Record<Harmony, number> = {
  any: 180,
  monochromatic: 8,
  analogous: 15,
  complementary: 15,
  'split-complementary': 12,
  triadic: 12,
  tetradic: 12,
};


export function hueInRange(h: number, r: Range): boolean {
  const min = ((r.min % 360) + 360) % 360;
  const max = ((r.max % 360) + 360) % 360;
  if (r.max - r.min >= 360) return true;
  return min <= max ? h >= min && h <= max : h >= min || h <= max;
}

function feasibleLuminance(backgrounds: RGB[], ratio: number): { min: number; max: number }[] {
  // Intersect, across all backgrounds, the union of the darker/lighter allowed luminance intervals.
  let sets: { min: number; max: number }[] = [{ min: 0, max: 1 }];
  for (const bg of backgrounds) {
    const r = requiredLuminanceRange(relativeLuminance(bg), ratio);
    const allowed = [r.darker, r.lighter].filter(Boolean) as { min: number; max: number }[];
    const next: { min: number; max: number }[] = [];
    for (const s of sets)
      for (const a of allowed) {
        const lo = Math.max(s.min, a.min),
          hi = Math.min(s.max, a.max);
        if (lo <= hi) next.push({ min: lo, max: hi });
      }
    sets = next;
  }
  return sets;
}

export function generatePalette(c: PaletteConstraints): PaletteResult {
  const seed = String(c.seed ?? Math.floor(Math.random() * 1e9));
  const rng = createRng(seed);
  const conflicts: string[] = [];
  const warnings: string[] = [];
  const ratio = c.minContrast ?? 0;
  const sep = c.minSeparation ?? 0;
  const maxAttempts = c.maxAttempts ?? 40000;

  const parse = (list: string[] | undefined, label: string) =>
    (list ?? []).map((s) => {
      const p = parseColor(s);
      if (!p) conflicts.push(`${label} colour "${s}" is not a valid colour.`);
      return p;
    });
  const backgrounds = parse(c.backgrounds, 'Background').filter(Boolean) as RGB[];
  const locked = parse(c.locked, 'Locked').filter(Boolean) as RGB[];
  const excluded = parse(c.excluded, 'Excluded').filter(Boolean) as RGB[];
  const brand = c.brand ? parseColor(c.brand.color) : null;
  if (c.brand && !brand) conflicts.push(`Brand colour "${c.brand.color}" is not a valid colour.`);

  if (!Number.isInteger(c.count) || c.count < 1 || c.count > 32) conflicts.push('Number of colours must be a whole number from 1 to 32.');
  if (locked.length > c.count) conflicts.push(`You locked ${locked.length} colours but asked for ${c.count} in total.`);

  // ---- Analytical feasibility checks (explain conflicts up front) ----
  if (ratio > 21) conflicts.push(`A contrast ratio of ${ratio}:1 is impossible; the maximum (black on white) is 21:1.`);
  if (ratio > 1 && backgrounds.length) {
    for (const bg of backgrounds) {
      const r = requiredLuminanceRange(relativeLuminance(bg), ratio);
      if (!r.darker && !r.lighter)
        conflicts.push(`No colour can reach ${ratio}:1 against ${toHex(bg)}: it would need to be darker than black or lighter than white.`);
    }
    if (backgrounds.length > 1 && feasibleLuminance(backgrounds, ratio).length === 0)
      conflicts.push(
        `No single colour can reach ${ratio}:1 against all of ${backgrounds.map((b) => toHex(b)).join(', ')} at once. These backgrounds need different text colours; generate them separately.`,
      );
  }

  const L = c.lightness ?? { min: 0, max: 1 };
  const C = c.chroma ?? { min: 0, max: 0.37 };
  if (L.min > L.max) conflicts.push('Lightness minimum is greater than its maximum.');
  if (C.min > C.max) conflicts.push('Chroma minimum is greater than its maximum.');

  if (ratio > 1 && backgrounds.length && conflicts.length === 0) {
    // Lightness window vs contrast: test the window edges (luminance is monotonic in OKLCH L at fixed C≈0).
    const lumAt = (l: number) => relativeLuminance(oklchToRgb({ L: l, C: 0, H: 0 }).rgb);
    const windowLum = { min: lumAt(L.min), max: lumAt(L.max) };
    const feasible = feasibleLuminance(backgrounds, ratio);
    const overlaps = feasible.some((f) => f.max >= windowLum.min - 0.02 && f.min <= windowLum.max + 0.02);
    if (!overlaps)
      conflicts.push(
        `The lightness range ${Math.round(L.min * 100)}–${Math.round(L.max * 100)}% cannot reach ${ratio}:1 against the chosen background(s). Widen the lightness range or choose a different style.`,
      );
  }

  // Locked colours are validated, never changed.
  const checks: PairCheck[] = [];
  const pairCheck = (col: RGB, bg: RGB): PairCheck => {
    const r = contrastRatio(col, bg);
    return { color: toHex(col), against: toHex(bg), ratio: r, ratioDisplay: formatRatio(r), required: ratio, passed: ratio <= 1 || r >= ratio };
  };
  for (const l of locked)
    for (const bg of backgrounds) {
      const pc = pairCheck(l, bg);
      if (!pc.passed) warnings.push(`Locked colour ${pc.color} only reaches ${pc.ratioDisplay} against ${pc.against} (needs ${ratio}:1). It is kept because it is locked.`);
    }
  for (let i = 0; i < locked.length; i++)
    for (let j = i + 1; j < locked.length; j++)
      if (sep && deltaE(locked[i], locked[j]) < sep) warnings.push(`Locked colours ${toHex(locked[i])} and ${toHex(locked[j])} are closer than the minimum separation.`);

  const result = (ok: boolean, picked: RGB[], attempts: number): PaletteResult => {
    const all = [...locked.map((x) => ({ x, locked: true })), ...picked.map((x) => ({ x, locked: false }))];
    for (const { x } of all) for (const bg of backgrounds) checks.push(pairCheck(x, bg));
    return {
      ok,
      colors: all.map(({ x, locked: lk }) => ({ hex: toHex(x), locked: lk, oklch: rgbToOklch(x) })),
      checks,
      conflicts,
      warnings,
      seed,
      attempts,
    };
  };

  if (conflicts.length) return result(false, [], 0);

  // ---- Hue targets from harmony ----
  const harmony = c.harmony ?? 'any';
  const base = c.baseHue ?? (brand ? rgbToOklch(brand).H : locked[0] ? rgbToOklch(locked[0]).H : rng() * 360);
  const targets = HARMONY_OFFSETS[harmony].map((o) => (((base + o) % 360) + 360) % 360);
  const tol = HARMONY_TOLERANCE[harmony];

  const accept = (cand: RGB, chosen: RGB[]): boolean => {
    for (const bg of backgrounds) if (ratio > 1 && contrastRatio(cand, bg) < ratio) return false;
    for (const ex of excluded) if (deltaE(cand, ex) < (c.excludeDistance ?? 10)) return false;
    if (brand && c.brand && deltaE(cand, brand) > c.brand.maxDeviation) return false;
    for (const o of chosen) {
      if (sep && deltaE(cand, o) < sep) return false;
      if (sep && c.cvdSafe) for (const t of c.cvdSafe) if (deltaE(simulateCvd(cand, t), simulateCvd(o, t)) < sep) return false;
      if (toHex(cand) === toHex(o)) return false;
    }
    return true;
  };

  const picked: RGB[] = [];
  const need = c.count - locked.length;
  let attempts = 0;
  while (picked.length < need && attempts < maxAttempts) {
    attempts++;
    let H: number;
    if (targets.length) {
      const t = targets[(picked.length + locked.length) % targets.length];
      H = (t + (rng() * 2 - 1) * tol + 360) % 360;
    } else H = rng() * 360;
    if (c.hue && !hueInRange(H, c.hue)) {
      // resample inside the hue window directly
      const span = (((c.hue.max - c.hue.min) % 360) + 360) % 360 || 360;
      H = (c.hue.min + rng() * span) % 360;
    }
    if (c.temperature === 'warm' && !(H <= 90 || H >= 300)) continue;
    if (c.temperature === 'cool' && !(H >= 150 && H <= 270)) continue;
    const cand = { L: L.min + rng() * (L.max - L.min), C: C.min + rng() * (C.max - C.min), H };
    if (!inGamut(cand)) continue; // never silently clip: only accept in-gamut samples
    const rgbc = oklchToRgb(cand).rgb;
    if (accept(rgbc, [...locked, ...picked])) picked.push(rgbc);
  }

  if (picked.length < need) {
    conflicts.push(
      `Only ${picked.length + locked.length} of ${c.count} colours satisfy every constraint after ${attempts.toLocaleString()} attempts. Try fewer colours, a smaller minimum separation, wider hue/chroma/lightness ranges, a larger brand deviation, or a lower contrast target.`,
    );
    return result(false, picked, attempts);
  }
  return result(true, picked, attempts);
}

// ---------- Contrast matrix ----------

export interface MatrixCell {
  fg: string;
  bg: string;
  ratio: number;
  ratioDisplay: string;
  aaNormal: boolean;
  aaLarge: boolean;
  aaaNormal: boolean;
  nonText: boolean;
}

export function contrastMatrix(colors: string[]): MatrixCell[][] {
  const parsed = colors.map((s) => {
    const p = parseColor(s);
    if (!p) throw new Error(`Invalid colour: "${s}"`);
    return p;
  });
  return parsed.map((fg) =>
    parsed.map((bg) => {
      const r = contrastRatio(fg, bg);
      return { fg: toHex(fg), bg: toHex(bg), ratio: r, ratioDisplay: formatRatio(r), aaNormal: r >= 4.5, aaLarge: r >= 3, aaaNormal: r >= 7, nonText: r >= 3 };
    }),
  );
}

// ---------- Closest accessible replacement ----------

export interface Replacement {
  hex: string;
  changed: 'foreground' | 'background';
  direction: 'darker' | 'lighter';
  ratio: number;
  ratioDisplay: string;
  deltaE: number;
  gamutMapped: boolean;
}

/**
 * Find the closest colours (smallest ΔE) that reach `target` by moving OKLCH lightness of the
 * foreground (and optionally the background), keeping hue. Returns candidates sorted by ΔE.
 */
export function findAccessibleReplacements(fgInput: string, bgInput: string, target: number, opts: { adjust?: 'foreground' | 'background' | 'both' } = {}): Replacement[] {
  const fg = parseColor(fgInput),
    bg = parseColor(bgInput);
  if (!fg || !bg) throw new Error('Invalid colour');
  const adjust = opts.adjust ?? 'foreground';
  const out: Replacement[] = [];
  const search = (moving: RGB, fixed: RGB, which: 'foreground' | 'background') => {
    const start = rgbToOklch(moving);
    for (const direction of ['darker', 'lighter'] as const) {
      for (let step = 0; step <= 1000; step++) {
        const Lv = start.L + (direction === 'darker' ? -1 : 1) * step * 0.001;
        if (Lv < 0 || Lv > 1) break;
        const { rgb: cand, mapped } = oklchToRgb({ ...start, L: Lv });
        const r = contrastRatio(cand, fixed);
        if (r >= target) {
          out.push({ hex: toHex(cand), changed: which, direction, ratio: r, ratioDisplay: formatRatio(r), deltaE: deltaE(moving, cand), gamutMapped: mapped });
          break;
        }
      }
    }
  };
  if (adjust !== 'background') search(fg, bg, 'foreground');
  if (adjust !== 'foreground') search(bg, fg, 'background');
  return out.sort((a, b) => a.deltaE - b.deltaE);
}

// ---------- Shades, tints, harmonies ----------

export function shadesAndTints(input: string, steps = 5): { tints: string[]; shades: string[] } {
  const c = parseColor(input);
  if (!c) throw new Error('Invalid colour');
  const white = { r: 255, g: 255, b: 255 },
    black = { r: 0, g: 0, b: 0 };
  const range = (to: RGB) => Array.from({ length: steps }, (_, i) => toHex(mixOklab(c, to, (i + 1) / (steps + 1))));
  return { tints: range(white), shades: range(black) };
}

/** A 50–950 lightness scale in OKLCH, keeping hue, for design tokens. */
export function tonalScale(input: string): { step: number; hex: string }[] {
  const c = parseColor(input);
  if (!c) throw new Error('Invalid colour');
  const lch = rgbToOklch(c);
  const stops = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950];
  return stops.map((step) => ({ step, hex: toHex(oklchToRgb({ L: 0.97 - (step / 1000) * 0.82, C: lch.C, H: lch.H }).rgb) }));
}

export function harmonyColors(input: string, harmony: Exclude<Harmony, 'any'>): string[] {
  const c = parseColor(input);
  if (!c) throw new Error('Invalid colour');
  const lch = rgbToOklch(c);
  if (harmony === 'monochromatic') return [-0.2, -0.1, 0, 0.1, 0.2].map((d) => toHex(oklchToRgb({ ...lch, L: Math.min(0.98, Math.max(0.05, lch.L + d)) }).rgb));
  return HARMONY_OFFSETS[harmony].map((o) => toHex(oklchToRgb({ ...lch, H: (lch.H + o + 360) % 360 }).rgb));
}

export function nearestDistance(a: string, b: string): number {
  const x = parseColor(a),
    y = parseColor(b);
  if (!x || !y) throw new Error('Invalid colour');
  return deltaE(x, y);
}

// ---------- Theme generator ----------

export interface ThemeTokens {
  background: string;
  surface: string;
  text: string;
  mutedText: string;
  primary: string;
  onPrimary: string;
  link: string;
  border: string;
  focus: string;
}

/** Generate light and dark themes from a brand colour; every text pairing is forced to ≥4.5:1, UI pairings ≥3:1. */
export function generateThemes(brandInput: string): { light: ThemeTokens; dark: ThemeTokens; checks: PairCheck[] } {
  const brand = parseColor(brandInput);
  if (!brand) throw new Error('Invalid brand colour');
  const lch = rgbToOklch(brand);
  const tone = (L: number, C = Math.min(lch.C, 0.03)) => toHex(oklchToRgb({ L, C, H: lch.H }).rgb);
  const fix = (fg: string, bg: string, target: number) => {
    if (contrastRatio(parseColor(fg)!, parseColor(bg)!) >= target) return fg;
    return findAccessibleReplacements(fg, bg, target)[0]?.hex ?? (relativeLuminance(parseColor(bg)!) > 0.18 ? '#000000' : '#FFFFFF');
  };
  const make = (mode: 'light' | 'dark'): ThemeTokens => {
    const background = mode === 'light' ? '#FFFFFF' : tone(0.18, 0.01);
    const surface = mode === 'light' ? tone(0.97, 0.01) : tone(0.24, 0.015);
    const text = mode === 'light' ? tone(0.22, 0.02) : tone(0.95, 0.01);
    const primary = mode === 'light' ? fix(toHex(brand), background, 4.5) : fix(toHex(oklchToRgb({ ...lch, L: Math.max(lch.L, 0.75) }).rgb), background, 4.5);
    const onPrimary = fix(mode === 'light' ? '#FFFFFF' : '#000000', primary, 4.5);
    return {
      background,
      surface,
      text: fix(text, surface, 4.5),
      mutedText: fix(mode === 'light' ? tone(0.45) : tone(0.75), surface, 4.5),
      primary,
      onPrimary,
      link: fix(primary, surface, 4.5),
      border: fix(mode === 'light' ? tone(0.6) : tone(0.55), background, 3),
      focus: fix(toHex(oklchToRgb({ ...lch, C: Math.max(lch.C, 0.15) }).rgb), background, 3),
    };
  };
  const light = make('light'),
    dark = make('dark');
  const checks: PairCheck[] = [];
  for (const t of [light, dark]) {
    const pc = (a: string, b: string, req: number) => {
      const r = contrastRatio(parseColor(a)!, parseColor(b)!);
      checks.push({ color: a, against: b, ratio: r, ratioDisplay: formatRatio(r), required: req, passed: r >= req });
    };
    pc(t.text, t.background, 4.5);
    pc(t.text, t.surface, 4.5);
    pc(t.mutedText, t.surface, 4.5);
    pc(t.onPrimary, t.primary, 4.5);
    pc(t.primary, t.background, 4.5);
    pc(t.link, t.surface, 4.5);
    pc(t.border, t.background, 3);
    pc(t.focus, t.background, 3);
  }
  return { light, dark, checks };
}

// ---------- Exports ----------

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'color';

export function toCssVariables(tokens: Record<string, string>, prefix = 'ap'): string {
  return `:root {\n${Object.entries(tokens)
    .map(([k, v]) => `  --${prefix}-${slug(k)}: ${v};`)
    .join('\n')}\n}`;
}

export function toJsonTokens(tokens: Record<string, string>): string {
  return JSON.stringify(Object.fromEntries(Object.entries(tokens).map(([k, v]) => [k, { $type: 'color', $value: v }])), null, 2);
}

export function toCsv(rows: Record<string, string | number | boolean>[]): string {
  if (!rows.length) return '';
  const keys = Object.keys(rows[0]);
  const esc = (v: unknown) => {
    const s = String(v ?? '');
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return [keys.join(','), ...rows.map((r) => keys.map((k) => esc(r[k])).join(','))].join('\n');
}

export function toSvgSwatches(colors: string[], size = 80): string {
  const w = colors.length * size;
  const rects = colors
    .map((c, i) => {
      const hex = toHex(parseColor(c)!);
      const textCol = contrastRatio(parseColor(c)!, { r: 0, g: 0, b: 0 }) >= 4.5 ? '#000000' : '#FFFFFF';
      return `<rect x="${i * size}" y="0" width="${size}" height="${size}" fill="${hex}"/><text x="${i * size + size / 2}" y="${size / 2 + 4}" font-family="Arial, sans-serif" font-size="12" text-anchor="middle" fill="${textCol}">${hex}</text>`;
    })
    .join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${size}" viewBox="0 0 ${w} ${size}" role="img"><title>Colour palette: ${colors.map((c) => toHex(parseColor(c)!)).join(', ')}</title>${rects}</svg>`;
}
