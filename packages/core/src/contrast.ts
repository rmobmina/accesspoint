/**
 * WCAG contrast evaluation with full, reproducible evidence.
 *
 * Relative luminance (WCAG 2.x): L = 0.2126 R + 0.7152 G + 0.0722 B on linearised sRGB.
 * Contrast ratio: (L_lighter + 0.05) / (L_darker + 0.05).
 *
 * Rule: the pass/fail decision always uses the exact ratio. Displayed ratios are truncated
 * (never rounded up), so a failing 4.4999:1 shows as 4.49:1, never 4.50:1.
 */
import { RGB, RGBA, composite, parseColor, srgbToLinear, toHex } from './color.js';

export type WcagVersion = '2.0' | '2.1' | '2.2';
export type Conformance = 'A' | 'AA' | 'AAA';
export type ContrastKind = 'normal-text' | 'large-text' | 'non-text';

export interface LuminanceSteps {
  hex: string;
  rgb: RGB;
  normalized: [number, number, number];
  linear: [number, number, number];
  luminance: number;
}

export function luminanceSteps(c: RGB): LuminanceSteps {
  const normalized: [number, number, number] = [c.r / 255, c.g / 255, c.b / 255];
  const linear: [number, number, number] = [srgbToLinear(c.r), srgbToLinear(c.g), srgbToLinear(c.b)];
  return {
    hex: toHex(c),
    rgb: { r: c.r, g: c.g, b: c.b },
    normalized,
    linear,
    luminance: 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2],
  };
}

export function relativeLuminance(c: RGB): number {
  return luminanceSteps(c).luminance;
}

export function contrastRatio(a: RGB, b: RGB): number {
  const la = relativeLuminance(a),
    lb = relativeLuminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

/** Truncate (never round up) to `digits` decimals for display. */
export function formatRatio(ratio: number, digits = 2): string {
  const f = 10 ** digits;
  // small epsilon guards against binary artefacts like 4.4999999999 for an exact 4.5
  const truncated = Math.floor(ratio * f + 1e-9) / f;
  return `${truncated.toFixed(digits)}:1`;
}

/** 14pt in CSS px (1pt = 4/3 px). */
export const BOLD_LARGE_PX = (14 * 4) / 3; // 18.666…
/** 18pt in CSS px. */
export const LARGE_PX = 24;

export const pxToPt = (px: number) => (px * 3) / 4;

/** WCAG "large scale" text: ≥18pt regular or ≥14pt bold (font-weight ≥ 700). */
export function isLargeText(fontSizePx: number, fontWeight: number | string = 400): boolean {
  const w = typeof fontWeight === 'string' ? (fontWeight === 'bold' ? 700 : parseInt(fontWeight, 10) || 400) : fontWeight;
  if (fontSizePx >= LARGE_PX) return true;
  return w >= 700 && fontSizePx >= BOLD_LARGE_PX;
}

export interface Threshold {
  ratio: number;
  criterion: string;
  name: string;
  level: Conformance;
  /** null when no requirement applies for this kind/version/level combination. */
}

/**
 * Required contrast for the selected standard. Returns null when the criterion does not apply
 * (e.g. non-text contrast under WCAG 2.0, or anything under level A only).
 */
export function requiredContrast(kind: ContrastKind, version: WcagVersion = '2.0', level: Conformance = 'AA'): Threshold | null {
  if (level === 'A') return null;
  if (kind === 'non-text') {
    if (version === '2.0') return null; // 1.4.11 introduced in WCAG 2.1
    return { ratio: 3, criterion: '1.4.11', name: 'Non-text Contrast', level: 'AA' };
  }
  if (level === 'AAA') {
    return kind === 'large-text'
      ? { ratio: 4.5, criterion: '1.4.6', name: 'Contrast (Enhanced)', level: 'AAA' }
      : { ratio: 7, criterion: '1.4.6', name: 'Contrast (Enhanced)', level: 'AAA' };
  }
  return kind === 'large-text'
    ? { ratio: 3, criterion: '1.4.3', name: 'Contrast (Minimum)', level: 'AA' }
    : { ratio: 4.5, criterion: '1.4.3', name: 'Contrast (Minimum)', level: 'AA' };
}

export interface ContrastEvidence {
  foreground: LuminanceSteps & { input: string; alpha: number; composited: boolean };
  background: LuminanceSteps & { input: string };
  lighter: 'foreground' | 'background';
  ratio: number;
  ratioDisplay: string;
  formula: string;
  kind: ContrastKind;
  threshold: Threshold | null;
  status: 'passed' | 'failed' | 'not-applicable';
  explanation: string;
}

export interface EvaluateOptions {
  kind?: ContrastKind;
  fontSizePx?: number;
  fontWeight?: number | string;
  version?: WcagVersion;
  level?: Conformance;
}

/**
 * Evaluate a foreground/background pair and return the full calculation.
 * A translucent foreground is composited over the background first (and that fact recorded).
 * A translucent background cannot be resolved without knowing what is behind it: throws.
 */
export function evaluateContrast(fgInput: string, bgInput: string, opts: EvaluateOptions = {}): ContrastEvidence {
  const fgRaw = parseColor(fgInput);
  const bgRaw = parseColor(bgInput);
  if (!fgRaw) throw new Error(`Invalid foreground colour: "${fgInput}"`);
  if (!bgRaw) throw new Error(`Invalid background colour: "${bgInput}"`);
  if (bgRaw.a < 1) {
    throw new Error('Background colour is translucent; the effective background depends on what is behind it. Resolve it first (manual review).');
  }
  return evaluateContrastRgb(fgRaw, bgRaw, opts, fgInput, bgInput);
}

export function evaluateContrastRgb(fgRaw: RGBA, bg: RGB, opts: EvaluateOptions = {}, fgInput = toHex(fgRaw, true), bgInput = toHex(bg)): ContrastEvidence {
  const version = opts.version ?? '2.0';
  const level = opts.level ?? 'AA';
  const kind: ContrastKind =
    opts.kind ?? (opts.fontSizePx !== undefined && isLargeText(opts.fontSizePx, opts.fontWeight) ? 'large-text' : 'normal-text');

  const fg = fgRaw.a < 1 ? composite(fgRaw, bg) : fgRaw;
  const f = luminanceSteps(fg);
  const b = luminanceSteps(bg);
  const lighter = f.luminance >= b.luminance ? 'foreground' : 'background';
  const L1 = Math.max(f.luminance, b.luminance);
  const L2 = Math.min(f.luminance, b.luminance);
  const ratio = (L1 + 0.05) / (L2 + 0.05);
  const threshold = requiredContrast(kind, version, level);
  const status = threshold === null ? 'not-applicable' : ratio >= threshold.ratio ? 'passed' : 'failed';
  const disp = formatRatio(ratio);

  let explanation: string;
  if (threshold === null) {
    explanation =
      kind === 'non-text' && version === '2.0'
        ? 'Non-text contrast (SC 1.4.11) is not part of WCAG 2.0. It applies from WCAG 2.1 AA.'
        : 'No contrast requirement applies at the selected conformance level.';
  } else if (status === 'passed') {
    explanation = `Contrast ${disp} meets the ${threshold.ratio}:1 minimum for ${kind.replace('-', ' ')} (WCAG ${version} SC ${threshold.criterion}, ${threshold.level}).`;
  } else {
    explanation = `Contrast ${disp} is below the ${threshold.ratio}:1 minimum for ${kind.replace('-', ' ')} (WCAG ${version} SC ${threshold.criterion}, ${threshold.level}).`;
  }

  return {
    foreground: { ...f, input: fgInput, alpha: fgRaw.a, composited: fgRaw.a < 1 },
    background: { ...b, input: bgInput },
    lighter,
    ratio,
    ratioDisplay: disp,
    formula: `(${L1.toFixed(5)} + 0.05) / (${L2.toFixed(5)} + 0.05) = ${(Math.floor(ratio * 1000) / 1000).toFixed(3)}`,
    kind,
    threshold,
    status,
    explanation,
  };
}

/** Luminance range a colour must fall in to reach `ratio` against background luminance `lbg`. */
export function requiredLuminanceRange(lbg: number, ratio: number) {
  const darkerMax = (lbg + 0.05) / ratio - 0.05; // fg darker than bg
  const lighterMin = ratio * (lbg + 0.05) - 0.05; // fg lighter than bg
  return {
    darker: darkerMax >= 0 ? { min: 0, max: darkerMax } : null,
    lighter: lighterMin <= 1 ? { min: lighterMin, max: 1 } : null,
  };
}
