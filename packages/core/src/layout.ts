/** Layout and CSS generators: aspect ratio, grid, flex, spacing, shadows, gradients, media queries. */

export const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b));

export const COMMON_RATIOS: [string, number][] = [
  ['1:1', 1],
  ['4:3', 4 / 3],
  ['3:2', 3 / 2],
  ['16:10', 16 / 10],
  ['16:9', 16 / 9],
  ['2:1', 2],
  ['21:9', 21 / 9],
  ['3:1', 3],
  ['4:1', 4],
  ['19:2', 19 / 2],
  ['9:16', 9 / 16],
  ['2:3', 2 / 3],
  ['3:4', 3 / 4],
];

export interface AspectResult {
  width: number;
  height: number;
  ratio: number;
  simplified: string;
  nearestCommon: string;
  css: string;
}

export type ObjectFit = 'contain' | 'cover' | 'fill' | 'none' | 'scale-down';

/** Give ratio and one dimension; returns the other with CSS. */
export function aspectRatio(opts: { ratioW: number; ratioH: number; width?: number; height?: number; fit?: ObjectFit }): AspectResult {
  const { ratioW, ratioH } = opts;
  if (!(ratioW > 0 && ratioH > 0)) throw new Error('Ratio values must be greater than zero.');
  const ratio = ratioW / ratioH;
  let width: number, height: number;
  if (opts.width !== undefined) {
    width = opts.width;
    height = opts.width / ratio;
  } else if (opts.height !== undefined) {
    height = opts.height;
    width = opts.height * ratio;
  } else throw new Error('Provide a width or a height.');
  const r2 = (n: number) => Math.round(n * 100) / 100;
  let simplified = `${ratioW}:${ratioH}`;
  if (Number.isInteger(ratioW) && Number.isInteger(ratioH)) {
    const g = gcd(ratioW, ratioH);
    simplified = `${ratioW / g}:${ratioH / g}`;
  }
  const [a, b] = simplified.split(':');
  return {
    width: r2(width),
    height: r2(height),
    ratio,
    simplified,
    nearestCommon: nearestRatio(ratio),
    css: `aspect-ratio: ${a} / ${b};\nwidth: 100%;\nheight: auto;\nobject-fit: ${opts.fit ?? 'cover'};`,
  };
}

export function nearestRatio(ratio: number): string {
  return COMMON_RATIOS.reduce((best, cur) => (Math.abs(cur[1] - ratio) < Math.abs(best[1] - ratio) ? cur : best))[0];
}

/** Detect the ratio of an existing image/box. */
export function detectRatio(width: number, height: number): { simplified: string; decimal: number; nearestCommon: string } {
  const w = Math.round(width),
    h = Math.round(height);
  const g = gcd(w, h) || 1;
  return { simplified: `${w / g}:${h / g}`, decimal: width / height, nearestCommon: nearestRatio(width / height) };
}

/** How an image of natural size renders in a box under each object-fit mode. */
export function objectFitBox(natural: { w: number; h: number }, box: { w: number; h: number }, fit: ObjectFit) {
  const sx = box.w / natural.w,
    sy = box.h / natural.h;
  let w = natural.w,
    h = natural.h;
  if (fit === 'fill') {
    w = box.w;
    h = box.h;
  } else if (fit === 'contain' || (fit === 'scale-down' && Math.min(sx, sy) < 1)) {
    const s = Math.min(sx, sy);
    w = natural.w * s;
    h = natural.h * s;
  } else if (fit === 'cover') {
    const s = Math.max(sx, sy);
    w = natural.w * s;
    h = natural.h * s;
  }
  const croppedPct = Math.max(0, 1 - (box.w * box.h) / (w * h)) * 100;
  const distorted = fit === 'fill' && Math.abs(sx - sy) > 0.01;
  const letterboxPct = Math.max(0, 1 - Math.min(w, box.w) * Math.min(h, box.h) / (box.w * box.h)) * 100;
  return { renderedW: w, renderedH: h, croppedPct, letterboxPct, distorted };
}

export function gridCss(o: { minColumnPx: number; gapPx: number; maxColumns?: number }): string {
  const lines = [
    'display: grid;',
    `grid-template-columns: repeat(auto-fit, minmax(min(${o.minColumnPx}px, 100%), 1fr));`,
    `gap: ${o.gapPx}px;`,
  ];
  if (o.maxColumns) lines.push(`/* Caps at ${o.maxColumns} columns via max-width */`, `max-width: ${o.maxColumns * o.minColumnPx + (o.maxColumns - 1) * o.gapPx + o.maxColumns * 200}px;`);
  return lines.join('\n');
}

export function flexCss(o: { direction: 'row' | 'column'; justify: string; align: string; wrap: boolean; gapPx: number }): string {
  return [`display: flex;`, `flex-direction: ${o.direction};`, `justify-content: ${o.justify};`, `align-items: ${o.align};`, `flex-wrap: ${o.wrap ? 'wrap' : 'nowrap'};`, `gap: ${o.gapPx}px;`].join('\n');
}

export function spacingScale(basePx = 4, steps = [0, 1, 2, 3, 4, 6, 8, 12, 16, 24]): { token: string; px: number; rem: number }[] {
  return steps.map((s) => ({ token: `space-${s}`, px: s * basePx, rem: (s * basePx) / 16 }));
}

export interface Shadow {
  x: number;
  y: number;
  blur: number;
  spread: number;
  color: string;
  inset?: boolean;
}
export const boxShadowCss = (layers: Shadow[]) =>
  `box-shadow: ${layers.map((s) => `${s.inset ? 'inset ' : ''}${s.x}px ${s.y}px ${s.blur}px ${s.spread}px ${s.color}`).join(', ')};`;

export const borderRadiusCss = (tl: number, tr = tl, br = tl, bl = tl) =>
  tl === tr && tr === br && br === bl ? `border-radius: ${tl}px;` : `border-radius: ${tl}px ${tr}px ${br}px ${bl}px;`;

export function gradientCss(o: { type: 'linear' | 'radial' | 'conic'; angle?: number; stops: { color: string; pos: number }[] }): string {
  const stops = o.stops.map((s) => `${s.color} ${s.pos}%`).join(', ');
  if (o.type === 'linear') return `background-image: linear-gradient(${o.angle ?? 180}deg, ${stops});`;
  if (o.type === 'radial') return `background-image: radial-gradient(circle, ${stops});`;
  return `background-image: conic-gradient(from ${o.angle ?? 0}deg, ${stops});`;
}

export function mediaQuery(minPx?: number, maxPx?: number): string {
  const parts: string[] = [];
  if (minPx !== undefined) parts.push(`(min-width: ${minPx / 16}em)`);
  if (maxPx !== undefined) parts.push(`(max-width: ${maxPx / 16 - 0.01}em)`);
  return `@media ${parts.join(' and ') || 'all'} {\n  /* styles */\n}`;
}

/** Viewports the spec requires for responsive tests (SPEC §25). */
export const STANDARD_VIEWPORTS = [
  { name: 'Mobile S', width: 320, height: 640 },
  { name: 'Mobile M', width: 375, height: 667 },
  { name: 'Mobile L', width: 390, height: 844 },
  { name: 'Tablet', width: 768, height: 1024 },
  { name: 'Small desktop', width: 1024, height: 768 },
  { name: 'Desktop', width: 1280, height: 800 },
  { name: 'Desktop L', width: 1440, height: 900 },
  { name: 'Full HD', width: 1920, height: 1080 },
];
