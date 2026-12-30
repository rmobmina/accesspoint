import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { DEFAULT_CONFIG, mergeConfig, type OrgConfig } from '../src/config';
import { buildPreviewDoc, sanitizeCss, sanitizeHtml, sanitizeSvg } from '../src/sanitize';

describe('sanitiser', () => {
  it('removes scripts, handlers and javascript: URLs', () => {
    const r = sanitizeHtml('<p onclick="x()">Hi</p><script>alert(1)</script><a href="javascript:alert(1)">x</a><img src=x onerror="alert(1)"><iframe src="https://e.com"></iframe>');
    expect(r.html).not.toMatch(/script|onclick|onerror|javascript:|iframe/i);
    expect(r.html).toContain('<p>Hi</p>');
  });
  it('keeps accessible markup (ARIA, tables, details)', () => {
    const r = sanitizeHtml('<table><caption>C</caption><tr><th scope="col">H</th></tr></table><details><summary>S</summary>D</details><span aria-label="x" role="img">★</span>');
    expect(r.html).toContain('scope="col"');
    expect(r.html).toContain('<summary>');
    expect(r.html).toContain('aria-label="x"');
  });
  it('drops <style> unless allowed', () => {
    expect(sanitizeHtml('<style>p{}</style><p>a</p>').html).not.toContain('<style');
  });
  it('cleans SVG and CSS', () => {
    expect(sanitizeSvg('<svg xmlns="http://www.w3.org/2000/svg"><script>1</script><circle onload="x" r="2"/></svg>').svg).not.toMatch(/script|onload/);
    const css = sanitizeCss('@import url(https://evil.com/x.css); p{background:url(https://tracker.example/p.gif)} </style><script>');
    expect(css.css).not.toMatch(/@import url|tracker|<\/style/i);
  });
  it('preview document has a strict CSP and no script permission', () => {
    const d = buildPreviewDoc('<p>x</p>', { allowedImageHosts: ['https://contoso.sharepoint.com', 'javascript:evil'] });
    expect(d).toContain("default-src 'none'");
    expect(d).toContain('https://contoso.sharepoint.com');
    expect(d).not.toContain('javascript:evil');
    expect(d).not.toMatch(/script-src/);
  });
});

describe('organization configuration', () => {
  it('example config merges over defaults with the same shape', () => {
    const example = JSON.parse(readFileSync(join(import.meta.dirname, '../../../config/accesspoint.config.example.json'), 'utf8'));
    const merged = mergeConfig<OrgConfig>(DEFAULT_CONFIG, example);
    for (const k of Object.keys(DEFAULT_CONFIG)) expect(merged).toHaveProperty(k);
    expect(merged.compliance.wcagVersion).toBe('2.0');
    expect(Array.isArray(merged.designSystem.colors)).toBe(true);
  });
  it('approved colour pairs in the example config are real WCAG passes', async () => {
    const { contrastRatio, parseColor } = await import('@accesspoint/core');
    const example = JSON.parse(readFileSync(join(import.meta.dirname, '../../../config/accesspoint.config.example.json'), 'utf8'));
    const byName = Object.fromEntries((example.designSystem.colors as { name: string; hex: string }[]).map((c) => [c.name, c.hex]));
    for (const p of (example.designSystem.approvedPairs ?? []) as { foreground: string; background: string }[]) {
      const fg = parseColor(byName[p.foreground] ?? p.foreground)!;
      const bg = parseColor(byName[p.background] ?? p.background)!;
      expect(contrastRatio(fg, bg)).toBeGreaterThanOrEqual(4.5);
    }
  });
});
