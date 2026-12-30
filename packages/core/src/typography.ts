/**
 * Typography maths: unit conversion, modular scales, fluid clamp(), WCAG text spacing values.
 * Organizational recommendations are kept separate from WCAG requirements:
 * WCAG 2.0 has no minimum font size; it requires resize to 200% (SC 1.4.4).
 */

export type CssUnit = 'px' | 'rem' | 'em' | 'pt' | '%' | 'vw' | 'vh';

export interface UnitContext {
  rootPx?: number; // html font-size, default 16
  parentPx?: number; // parent font-size for em/% (default = root)
  viewportWidth?: number; // default 1280
  viewportHeight?: number; // default 800
}

export function toPx(value: number, unit: CssUnit, ctx: UnitContext = {}): number {
  const root = ctx.rootPx ?? 16;
  const parent = ctx.parentPx ?? root;
  switch (unit) {
    case 'px':
      return value;
    case 'rem':
      return value * root;
    case 'em':
      return value * parent;
    case 'pt':
      return (value * 4) / 3;
    case '%':
      return (value / 100) * parent;
    case 'vw':
      return (value / 100) * (ctx.viewportWidth ?? 1280);
    case 'vh':
      return (value / 100) * (ctx.viewportHeight ?? 800);
  }
}

export function fromPx(px: number, unit: CssUnit, ctx: UnitContext = {}): number {
  return px / toPx(1, unit, ctx);
}

export function convertUnit(value: number, from: CssUnit, to: CssUnit, ctx: UnitContext = {}): number {
  return fromPx(toPx(value, from, ctx), to, ctx);
}

export const TYPE_SCALES: Record<string, number> = {
  'Minor second': 1.067,
  'Major second': 1.125,
  'Minor third': 1.2,
  'Major third': 1.25,
  'Perfect fourth': 1.333,
  'Augmented fourth': 1.414,
  'Perfect fifth': 1.5,
  'Golden ratio': 1.618,
};

export interface ScaleStep {
  name: string;
  px: number;
  rem: number;
  lineHeight: number;
}

/** Heading/body sizes from a modular scale. Line heights tighten for larger text. */
export function typeScale(basePx = 16, ratio = 1.25, lineHeight = 1.5, rootPx = 16): ScaleStep[] {
  const names: [string, number][] = [
    ['h1', 5],
    ['h2', 4],
    ['h3', 3],
    ['h4', 2],
    ['h5', 1],
    ['h6', 0],
    ['body', 0],
    ['small', -1],
  ];
  return names.map(([name, n]) => {
    const px = Math.round(basePx * Math.pow(ratio, n) * 100) / 100;
    const lh = n <= 0 ? lineHeight : Math.max(1.15, Math.round((lineHeight - n * 0.06) * 100) / 100);
    return { name, px, rem: Math.round((px / rootPx) * 1000) / 1000, lineHeight: lh };
  });
}

export function typeScaleCss(steps: ScaleStep[], fontFamily = 'Arial, Helvetica, sans-serif'): string {
  const sel = (n: string) => (n === 'body' ? 'body' : n === 'small' ? 'small, .text-small' : n);
  return [
    `:root { --ap-font-family: ${fontFamily}; }`,
    ...steps.map((s) => `${sel(s.name)} { font-size: ${s.rem}rem; /* ${s.px}px */ line-height: ${s.lineHeight}; }`),
  ].join('\n');
}

export interface ClampResult {
  css: string;
  slopeVw: number;
  interceptRem: number;
  /** True when max/min ≤ 2.5, which keeps 200% browser zoom achievable (WCAG 1.4.4). */
  zoomSafe: boolean;
  warning?: string;
}

/**
 * Fluid size with CSS clamp(). Includes a rem term so text still responds to user zoom.
 * Values: minPx at viewport minVw px, maxPx at viewport maxVw px.
 */
export function fluidClamp(minPx: number, maxPx: number, minVw = 320, maxVw = 1280, rootPx = 16): ClampResult {
  if (maxVw <= minVw) throw new Error('Maximum viewport must be greater than minimum viewport.');
  const slope = (maxPx - minPx) / (maxVw - minVw);
  const intercept = minPx - slope * minVw;
  const r = (n: number) => Math.round(n * 10000) / 10000;
  const css = `clamp(${r(minPx / rootPx)}rem, ${r(intercept / rootPx)}rem + ${r(slope * 100)}vw, ${r(maxPx / rootPx)}rem)`;
  const zoomSafe = maxPx / minPx <= 2.5;
  return {
    css,
    slopeVw: r(slope * 100),
    interceptRem: r(intercept / rootPx),
    zoomSafe,
    warning: zoomSafe ? undefined : 'Maximum size is more than 2.5× the minimum. Viewport-based scaling may prevent text from reaching 200% when users zoom (WCAG 1.4.4). Test at 200% zoom.',
  };
}

/** WCAG 2.1 SC 1.4.12 Text Spacing test values (as CSS to inject into a preview). */
export const TEXT_SPACING_CSS = `* { line-height: 1.5 !important; letter-spacing: 0.12em !important; word-spacing: 0.16em !important; }
p { margin-bottom: 2em !important; }`;

export function textSpacingValues(fontPx: number) {
  return {
    lineHeightPx: fontPx * 1.5,
    paragraphSpacingPx: fontPx * 2,
    letterSpacingPx: fontPx * 0.12,
    wordSpacingPx: fontPx * 0.16,
  };
}

/** Recommended line length range (characters) – a readability recommendation, not a WCAG 2.0 AA requirement. */
export const LINE_LENGTH_RECOMMENDATION = { min: 45, max: 80, note: 'WCAG 1.4.8 (AAA) suggests no more than 80 characters per line.' };
