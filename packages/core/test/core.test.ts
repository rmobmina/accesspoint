import { describe, expect, it } from 'vitest';
import {
  aspectRatio,
  axeTagsFor,
  buildCard,
  buildTable,
  classifyLink,
  cleanUrl,
  contrastMatrix,
  contrastRatio,
  convertUnit,
  criteriaFor,
  criterionFromAxeTag,
  deltaE,
  describeColor,
  detectRatio,
  evaluateContrast,
  findAccessibleReplacements,
  fluidClamp,
  formatRatio,
  generatePalette,
  generateThemes,
  hostAllowed,
  inGamut,
  isLargeText,
  isPrivateHostname,
  lintMarkdown,
  normalizeUrl,
  objectFitBox,
  oklchToRgb,
  parseColor,
  plainLanguageCheck,
  readability,
  rgbToOklch,
  safeHref,
  siteRootFromUrl,
  textTransforms,
  toHex,
  typeScale,
} from '../src/index.js';

const C = (s: string) => parseColor(s)!;

describe('colour parsing', () => {
  it('parses hex, rgb, hsl and names', () => {
    expect(C('#fff')).toEqual({ r: 255, g: 255, b: 255, a: 1 });
    expect(C('145B43')).toEqual({ r: 20, g: 91, b: 67, a: 1 });
    expect(C('rgb(0 128 255 / 50%)')).toEqual({ r: 0, g: 128, b: 255, a: 0.5 });
    expect(C('rgba(10, 20, 30, 0.25)')).toEqual({ r: 10, g: 20, b: 30, a: 0.25 });
    expect(toHex(C('hsl(120, 100%, 25%)'))).toBe('#008000');
    expect(C('white')).toEqual({ r: 255, g: 255, b: 255, a: 1 });
    expect(parseColor('nope')).toBeNull();
    expect(parseColor('#12')).toBeNull();
  });
  it('round-trips OKLCH', () => {
    for (const hex of ['#145B43', '#FF0000', '#0000FF', '#808080', '#FFFFFF', '#000000']) {
      expect(toHex(oklchToRgb(rgbToOklch(C(hex))).rgb)).toBe(hex);
    }
  });
  it('maps out-of-gamut OKLCH explicitly', () => {
    const wild = { L: 0.7, C: 0.4, H: 150 };
    expect(inGamut(wild)).toBe(false);
    const r = oklchToRgb(wild);
    expect(r.mapped).toBe(true);
  });
  it('describes in all formats', () => {
    const d = describeColor('#145B43')!;
    expect(d.hex).toBe('#145B43');
    expect(d.rgb).toBe('rgb(20, 91, 67)');
    expect(d.cmyk).toMatch(/approximation/);
  });
  it('ΔE is 0 for identical colours and large for black/white', () => {
    expect(deltaE(C('#123456'), C('#123456'))).toBe(0);
    expect(deltaE(C('#000'), C('#fff'))).toBeGreaterThan(99);
  });
});

describe('WCAG contrast', () => {
  it('known reference ratios', () => {
    expect(contrastRatio(C('#000'), C('#fff'))).toBeCloseTo(21, 5);
    expect(contrastRatio(C('#fff'), C('#fff'))).toBeCloseTo(1, 5);
    expect(contrastRatio(C('#767676'), C('#fff'))).toBeCloseTo(4.54, 2);
    expect(contrastRatio(C('#777777'), C('#fff'))).toBeCloseTo(4.48, 2);
  });
  it('boundary: #767676 passes AA normal text, #777777 fails', () => {
    expect(evaluateContrast('#767676', '#FFFFFF').status).toBe('passed');
    expect(evaluateContrast('#777777', '#FFFFFF').status).toBe('failed');
  });
  it('never rounds a failing ratio up for display', () => {
    expect(formatRatio(4.4999)).toBe('4.49:1');
    expect(formatRatio(4.5)).toBe('4.50:1');
    expect(formatRatio(2.999999)).toBe('2.99:1');
    const e = evaluateContrast('#777777', '#FFFFFF');
    expect(parseFloat(e.ratioDisplay)).toBeLessThan(4.5);
  });
  it('large text classification at 18pt / 14pt bold', () => {
    expect(isLargeText(24, 400)).toBe(true);
    expect(isLargeText(23.99, 400)).toBe(false);
    expect(isLargeText(18.67, 700)).toBe(true);
    expect(isLargeText(18.6, 700)).toBe(false);
    expect(isLargeText(18.67, 600)).toBe(false);
    expect(isLargeText(20, 'bold')).toBe(true);
  });
  it('applies large text threshold of 3:1', () => {
    const e = evaluateContrast('#949494', '#FFFFFF', { fontSizePx: 24 });
    expect(e.kind).toBe('large-text');
    expect(e.threshold?.ratio).toBe(3);
    expect(e.status).toBe('passed');
  });
  it('AAA thresholds', () => {
    expect(evaluateContrast('#595959', '#FFFFFF', { level: 'AAA' }).status).toBe('passed'); // 7.0
    expect(evaluateContrast('#767676', '#FFFFFF', { level: 'AAA' }).status).toBe('failed');
  });
  it('non-text contrast is not applicable under WCAG 2.0', () => {
    expect(evaluateContrast('#999', '#fff', { kind: 'non-text', version: '2.0' }).status).toBe('not-applicable');
    expect(evaluateContrast('#999', '#fff', { kind: 'non-text', version: '2.1' }).status).toBe('failed');
  });
  it('produces full evidence', () => {
    const e = evaluateContrast('#145B43', '#FFFFFF');
    expect(e.foreground.normalized[0]).toBeCloseTo(20 / 255, 6);
    expect(e.background.luminance).toBe(1);
    expect(e.formula).toMatch(/^\(1\.00000 \+ 0\.05\) \/ \(0\.0\d+ \+ 0\.05\) = /);
    expect(e.ratioDisplay).toBe('8.05:1');
  });
  it('composites translucent foregrounds and rejects translucent backgrounds', () => {
    const e = evaluateContrast('rgba(0,0,0,0.5)', '#FFFFFF');
    expect(e.foreground.composited).toBe(true);
    expect(e.foreground.hex).toBe('#808080');
    expect(() => evaluateContrast('#000', 'rgba(255,255,255,0.5)')).toThrow(/translucent/);
  });
});

describe('palette generator', () => {
  it('is reproducible with a seed and validates every pairing', () => {
    const opts = { count: 5, backgrounds: ['#FFFFFF'], minContrast: 4.5, minSeparation: 8, seed: 'abc' };
    const a = generatePalette(opts);
    const b = generatePalette(opts);
    expect(a.ok).toBe(true);
    expect(a.colors.map((c) => c.hex)).toEqual(b.colors.map((c) => c.hex));
    expect(a.checks).toHaveLength(5);
    expect(a.checks.every((c) => c.passed && c.ratio >= 4.5)).toBe(true);
  });
  it('keeps locked colours and reports when they fail', () => {
    const r = generatePalette({ count: 3, backgrounds: ['#FFFFFF'], minContrast: 4.5, locked: ['#FFFF00'], seed: 1 });
    expect(r.colors[0]).toMatchObject({ hex: '#FFFF00', locked: true });
    expect(r.warnings.join(' ')).toMatch(/Locked colour #FFFF00/);
  });
  it('explains impossible contrast instead of returning colours', () => {
    const r = generatePalette({ count: 3, backgrounds: ['#808080'], minContrast: 7, seed: 1 });
    expect(r.ok).toBe(false);
    expect(r.colors).toHaveLength(0);
    expect(r.conflicts[0]).toMatch(/darker than black or lighter than white/);
  });
  it('explains incompatible multiple backgrounds', () => {
    const r = generatePalette({ count: 2, backgrounds: ['#000000', '#FFFFFF'], minContrast: 7, seed: 1 });
    expect(r.ok).toBe(false);
    expect(r.conflicts.join(' ')).toMatch(/against all of/);
  });
  it('explains lightness window conflicts (pastel text on white)', () => {
    const r = generatePalette({ count: 2, backgrounds: ['#FFFFFF'], minContrast: 4.5, lightness: { min: 0.85, max: 0.95 }, seed: 1 });
    expect(r.ok).toBe(false);
    expect(r.conflicts.join(' ')).toMatch(/lightness range/);
  });
  it('reports partial results when separation is too strict', () => {
    const r = generatePalette({ count: 12, backgrounds: ['#FFFFFF'], minContrast: 4.5, minSeparation: 60, seed: 1, maxAttempts: 3000 });
    expect(r.ok).toBe(false);
    expect(r.conflicts.join(' ')).toMatch(/Only \d+ of 12/);
  });
  it('respects brand deviation', () => {
    const r = generatePalette({ count: 3, brand: { color: '#145B43', maxDeviation: 12 }, backgrounds: ['#FFFFFF'], minContrast: 4.5, seed: 7 });
    expect(r.ok).toBe(true);
    for (const c of r.colors) expect(deltaE(C(c.hex), C('#145B43'))).toBeLessThanOrEqual(12);
  });
  it('contrast matrix is symmetric with 1:1 diagonal', () => {
    const m = contrastMatrix(['#000', '#fff', '#145B43']);
    expect(m[0][0].ratio).toBeCloseTo(1);
    expect(m[0][1].ratio).toBeCloseTo(m[1][0].ratio);
    expect(m[0][1].aaNormal).toBe(true);
  });
  it('finds the closest accessible replacement', () => {
    const reps = findAccessibleReplacements('#CCCCCC', '#FFFFFF', 4.5);
    expect(reps.length).toBeGreaterThan(0);
    expect(reps[0].ratio).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(C(reps[0].hex), C('#FFFFFF'))).toBeGreaterThanOrEqual(4.5);
  });
  it('themes pass all their pair checks', () => {
    const t = generateThemes('#145B43');
    expect(t.checks.every((c) => c.passed)).toBe(true);
  });
});

describe('typography and layout', () => {
  it('converts units', () => {
    expect(convertUnit(24, 'px', 'rem')).toBe(1.5);
    expect(convertUnit(18, 'pt', 'px')).toBe(24);
    expect(convertUnit(1, 'rem', 'pt')).toBe(12);
    expect(convertUnit(50, 'vw', 'px', { viewportWidth: 1000 })).toBe(500);
  });
  it('type scale', () => {
    const s = typeScale(16, 1.25);
    expect(s.find((x) => x.name === 'body')!.px).toBe(16);
    expect(s.find((x) => x.name === 'h1')!.px).toBeCloseTo(48.83, 1);
  });
  it('clamp generator hits both ends and warns on big ranges', () => {
    const r = fluidClamp(16, 24, 320, 1280);
    expect(r.css).toBe('clamp(1rem, 0.8333rem + 0.8333vw, 1.5rem)');
    expect(r.zoomSafe).toBe(true);
    expect(fluidClamp(16, 64).zoomSafe).toBe(false);
  });
  it('aspect ratio calculator (19:2 banner at 1200px)', () => {
    const r = aspectRatio({ ratioW: 19, ratioH: 2, width: 1200, fit: 'contain' });
    expect(r.height).toBe(126.32);
    expect(r.css).toContain('aspect-ratio: 19 / 2;');
    expect(detectRatio(1920, 1080).simplified).toBe('16:9');
  });
  it('object-fit cover crops and fill distorts', () => {
    expect(objectFitBox({ w: 1600, h: 900 }, { w: 400, h: 400 }, 'cover').croppedPct).toBeGreaterThan(40);
    expect(objectFitBox({ w: 1600, h: 900 }, { w: 400, h: 400 }, 'fill').distorted).toBe(true);
    expect(objectFitBox({ w: 1600, h: 900 }, { w: 400, h: 400 }, 'contain').croppedPct).toBe(0);
  });
});

describe('readability', () => {
  it('scores simple text as easy', () => {
    const r = readability('The cat sat on the mat. It was a sunny day.');
    expect(r.sentences).toBe(2);
    expect(r.fleschReadingEase).toBeGreaterThan(90);
  });
  it('flags wordy phrases and long sentences', () => {
    const issues = plainLanguageCheck('In order to utilize the system, staff must commence the process. ' + 'word '.repeat(30) + '.');
    expect(issues.map((i) => i.type)).toEqual(expect.arrayContaining(['wordy-phrase', 'long-sentence']));
  });
  it('title case keeps minor words lower', () => {
    expect(textTransforms.title('a guide to the financial policies of ontario')).toBe('A Guide to the Financial Policies of Ontario');
  });
});

describe('WCAG registry', () => {
  it('has 38 criteria at 2.0 AA and drops AODA exemptions', () => {
    expect(criteriaFor('2.0', 'AA')).toHaveLength(38);
    const aoda = criteriaFor('2.0', 'AA', { aoda: true }).map((c) => c.id);
    expect(aoda).not.toContain('1.2.4');
    expect(aoda).not.toContain('1.2.5');
    expect(aoda).toHaveLength(36);
  });
  it('2.2 AA removes 4.1.1 and adds new criteria', () => {
    const ids = criteriaFor('2.2', 'AA').map((c) => c.id);
    expect(ids).not.toContain('4.1.1');
    expect(ids).toContain('2.5.8');
    expect(ids).toHaveLength(55);
  });
  it('maps axe tags', () => {
    expect(criterionFromAxeTag('wcag143')).toBe('1.4.3');
    expect(criterionFromAxeTag('wcag1410')).toBe('1.4.10');
    expect(criterionFromAxeTag('best-practice')).toBeNull();
    expect(axeTagsFor('2.1', 'AA')).toEqual(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']);
  });
});

describe('URLs', () => {
  it('strips tracking but keeps SharePoint sharing tokens', () => {
    const r = cleanUrl('https://org.sharepoint.com/:w:/s/Finance/abc?e=XyZ&utm_source=chatgpt.com&xsdata=1&sdata=2');
    expect(r.url).toBe('https://org.sharepoint.com/:w:/s/Finance/abc?e=XyZ');
    expect(r.removed).toEqual(['utm_source', 'xsdata', 'sdata']);
  });
  it('unwraps Outlook Safe Links', () => {
    const r = cleanUrl('https://nam02.safelinks.protection.outlook.com/?url=https%3A%2F%2Fexample.com%2Fa%3Futm_medium%3Dx&data=1');
    expect(r.url).toBe('https://example.com/a');
    expect(r.unwrapped).toMatch(/safelinks/);
  });
  it('normalises for dedupe', () => {
    expect(normalizeUrl('HTTPS://Org.SharePoint.com:443/sites/A/SitePages/Home.aspx/#top')).toBe('https://org.sharepoint.com/sites/a/sitepages/home.aspx');
    expect(normalizeUrl('/b?z=1&a=2', 'https://x.com/a/')).toBe('https://x.com/b?a=2&z=1');
    expect(normalizeUrl('mailto:a@b.c')).toBeNull();
  });
  it('site roots, allowlists, SSRF guard', () => {
    expect(siteRootFromUrl('https://org.sharepoint.com/sites/Finance/SitePages/x.aspx')).toBe('https://org.sharepoint.com/sites/Finance');
    expect(hostAllowed('org.sharepoint.com', ['*.sharepoint.com'])).toBe(true);
    expect(hostAllowed('evil.com', ['*.sharepoint.com'])).toBe(false);
    expect(isPrivateHostname('127.0.0.1')).toBe(true);
    expect(isPrivateHostname('192.168.1.10')).toBe(true);
    expect(isPrivateHostname('org.sharepoint.com')).toBe(false);
  });
  it('classifies link outcomes without over-reporting broken links', () => {
    expect(classifyLink(404).confirmedBroken).toBe(true);
    expect(classifyLink(401).confirmedBroken).toBe(false);
    expect(classifyLink(403).outcome).toBe('forbidden');
    expect(classifyLink(429).outcome).toBe('throttled');
    expect(classifyLink(null, 'Timeout after 10000ms').outcome).toBe('timeout');
  });
});

describe('Markdown linter', () => {
  const md = `# Page title

### Skipped level

**Looks like a heading**

Some text with [click here](https://example.com) and [](https://x.com).

![image](a.png)
![](decorative.png)
![Chart of 2024 spending by ministry](chart.png)

[Jump](#missing-section)

| Name |  |
| --- | --- |
| a | b |

<img src="x.png">
<div onclick="go()">Go</div>
`;
  const r = lintMarkdown(md);
  const ids = r.findings.map((f) => f.ruleId);
  it('finds the expected problems with real line numbers', () => {
    expect(ids).toEqual(
      expect.arrayContaining([
        'md-heading-extra-h1',
        'md-heading-skip',
        'md-bold-as-heading',
        'md-link-ambiguous',
        'md-link-no-name',
        'md-img-alt-generic',
        'md-img-alt-empty',
        'md-anchor-missing',
        'md-table-empty-header',
        'html-img-no-alt',
        'html-click-non-semantic',
        'md-img-alt-quality',
      ]),
    );
    expect(r.findings.find((f) => f.ruleId === 'md-heading-skip')!.line).toBe(3);
    expect(r.findings.find((f) => f.ruleId === 'md-img-alt-generic')!.line).toBe(9);
  });
  it('treats ambiguous links and empty alt as manual review, not confirmed failures', () => {
    expect(r.findings.find((f) => f.ruleId === 'md-link-ambiguous')!.status).toBe('manual-review');
    expect(r.findings.find((f) => f.ruleId === 'md-img-alt-empty')!.status).toBe('manual-review');
  });
  it('builds outline, link and image inventories', () => {
    expect(r.outline.map((o) => o.level)).toEqual([1, 3]);
    expect(r.images).toHaveLength(3);
    expect(r.links.length).toBeGreaterThanOrEqual(3);
  });
  it('clean Markdown has no failures', () => {
    const ok = lintMarkdown('## Budget\n\nRead the [2025 budget summary](https://example.com/budget).\n\n### Details\n\nText.');
    expect(ok.findings.filter((f) => f.status === 'failed')).toHaveLength(0);
  });
});

describe('component builders', () => {
  it('card escapes HTML and reports contrast', () => {
    const r = buildCard({ title: '<script>x</script>Finance', description: 'Policies & tools', background: '#145B43', foreground: '#FFFFFF', href: 'javascript:alert(1)' });
    expect(r.html).not.toContain('<script>');
    expect(r.html).toContain('&lt;script&gt;');
    expect(r.html).not.toContain('javascript:');
    expect(r.notes.join(' ')).toMatch(/unsafe scheme/);
    expect(r.checks.every((c) => c.passed)).toBe(true);
  });
  it('card flags failing colours', () => {
    const r = buildCard({ title: 'Banking', description: 'x', background: '#CCCCCC', foreground: '#FFFFFF' });
    expect(r.checks.some((c) => !c.passed)).toBe(true);
    expect(r.checks[0].ratioDisplay).toBe('1.60:1');
  });
  it('table uses scope and caption', () => {
    const r = buildTable({ caption: 'Budget', headers: ['Year', 'Amount'], rows: [['2025', '$1']], firstColumnIsHeader: true });
    expect(r.html).toContain('<th scope="col">Year</th>');
    expect(r.html).toContain('<th scope="row">2025</th>');
    expect(r.html).toContain('<caption>Budget</caption>');
  });
  it('safeHref', () => {
    expect(safeHref('https://a.b')).toBe('https://a.b');
    expect(safeHref('/sites/x')).toBe('/sites/x');
    expect(safeHref('JavaScript:alert(1)')).toBeNull();
    expect(safeHref('data:text/html,hi')).toBeNull();
  });
});

import { TOKENS, TOKEN_CONTRAST_PAIRS, tokensCss } from '../src/design-tokens';
describe('design tokens', () => {
  it('every text/background token pair meets 4.5:1', () => {
    for (const [fg, bg] of TOKEN_CONTRAST_PAIRS) {
      const r = contrastRatio(parseColor(TOKENS.color[fg])!, parseColor(TOKENS.color[bg])!);
      expect(r, `${fg} on ${bg}`).toBeGreaterThanOrEqual(4.5);
    }
  });
  it('non-text tokens (focus, control border) meet 3:1 on surfaces', () => {
    for (const k of ['focus', 'control', 'accent'] as const) for (const bg of ['surface', 'bg'] as const) expect(contrastRatio(parseColor(TOKENS.color[k])!, parseColor(TOKENS.color[bg])!)).toBeGreaterThanOrEqual(3);
  });
  it('emits CSS custom properties', () => {
    expect(tokensCss('.x')).toContain('--ap-text: #171717;');
    expect(tokensCss('.x')).toContain('--ap-space-4: 16px;');
  });
});
