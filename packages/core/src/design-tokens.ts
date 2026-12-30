/**
 * AccessPoint design tokens: the single source of truth for the app UI, the dev harness and
 * exported HTML reports. Every text/background pair listed in TOKEN_CONTRAST_PAIRS is verified
 * (≥ 4.5:1) by the core test suite.
 *
 * The accent can be overridden at runtime (SharePoint theme / org config); mount.tsx only accepts
 * an override that still reaches 4.5:1 against white.
 */
export const TOKENS = {
  color: {
    bg: '#F8F9FB',
    surface: '#FFFFFF',
    surfaceSunken: '#F4F5F7',
    hover: '#F1F3F5',
    selected: '#EAF2EE',
    text: '#171717',
    textSecondary: '#525866',
    textMuted: '#626B7C',
    border: '#E2E5E9',
    borderStrong: '#C9CED6',
    control: '#8A919E',
    accent: '#145B43',
    accentHover: '#0F4A36',
    accentSubtle: '#EAF2EE',
    onAccent: '#FFFFFF',
    success: '#166534',
    successBg: '#EDF7F0',
    warning: '#92400E',
    warningBg: '#FFF7E8',
    error: '#B42318',
    errorBg: '#FEF2F1',
    info: '#175CD3',
    infoBg: '#EFF5FF',
    neutralBg: '#F1F3F5',
    codeBg: '#F6F7F9',
    focus: '#175CD3',
  },
  font: {
    sans: '"Segoe UI", "Segoe UI Web (West European)", -apple-system, BlinkMacSystemFont, Roboto, "Helvetica Neue", Arial, sans-serif',
    mono: '"Cascadia Mono", Consolas, "SF Mono", Menlo, "Courier New", monospace',
  },
  /** px */
  fontSize: { xs: 12, sm: 13, md: 14, base: 15, lg: 16, xl: 18, '2xl': 20, '3xl': 26, metric: 30 },
  fontWeight: { regular: 400, medium: 500, semibold: 600 },
  lineHeight: { tight: 1.25, normal: 1.5 },
  /** 4px scale */
  space: { 1: 4, 2: 8, 3: 12, 4: 16, 5: 20, 6: 24, 8: 32, 10: 40, 12: 48 },
  radius: { sm: 4, md: 6, lg: 8, full: 999 },
  shadow: { sm: '0 1px 2px rgba(16, 24, 40, .06)', md: '0 4px 12px rgba(16, 24, 40, .08)', lg: '0 12px 32px rgba(16, 24, 40, .16)' },
  control: { height: 36, heightSm: 30 },
  icon: { sm: 14, md: 16, lg: 20 },
  layout: { sidebar: 232, readable: 760, content: 1200 },
  breakpoint: { sm: 480, md: 768, lg: 1024, xl: 1280 },
} as const;

/** Foreground/background pairs that the UI uses for text. Verified in tests. */
export const TOKEN_CONTRAST_PAIRS: [keyof typeof TOKENS.color, keyof typeof TOKENS.color][] = [
  ['text', 'bg'],
  ['text', 'surface'],
  ['textSecondary', 'surface'],
  ['textSecondary', 'bg'],
  ['textMuted', 'surface'],
  ['textMuted', 'bg'],
  ['textMuted', 'surfaceSunken'],
  ['accent', 'surface'],
  ['accent', 'selected'],
  ['onAccent', 'accent'],
  ['onAccent', 'accentHover'],
  ['success', 'successBg'],
  ['warning', 'warningBg'],
  ['error', 'errorBg'],
  ['info', 'infoBg'],
  ['info', 'surface'],
  ['text', 'hover'],
  ['text', 'codeBg'],
];

const kebab = (s: string) => s.replace(/[A-Z]/g, (m) => `-${m.toLowerCase()}`);

/** CSS custom properties for the tokens, e.g. `--ap-color-text`, `--ap-space-4`. */
export function tokensCss(selector = ':root'): string {
  const v: string[] = [];
  for (const [k, val] of Object.entries(TOKENS.color)) v.push(`--ap-${kebab(k)}: ${val};`);
  v.push(`--ap-font-sans: ${TOKENS.font.sans};`, `--ap-font-mono: ${TOKENS.font.mono};`);
  for (const [k, val] of Object.entries(TOKENS.fontSize)) v.push(`--ap-fs-${k}: ${val / 16}rem;`);
  for (const [k, val] of Object.entries(TOKENS.space)) v.push(`--ap-space-${k}: ${val}px;`);
  for (const [k, val] of Object.entries(TOKENS.radius)) v.push(`--ap-radius-${k}: ${val}px;`);
  for (const [k, val] of Object.entries(TOKENS.shadow)) v.push(`--ap-shadow-${k}: ${val};`);
  v.push(`--ap-control-h: ${TOKENS.control.height}px;`, `--ap-control-h-sm: ${TOKENS.control.heightSm}px;`);
  v.push(`--ap-sidebar-w: ${TOKENS.layout.sidebar}px;`, `--ap-readable: ${TOKENS.layout.readable}px;`, `--ap-content: ${TOKENS.layout.content}px;`);
  return `${selector} { ${v.join(' ')} }`;
}
