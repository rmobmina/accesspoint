import { createServer, type Server } from 'node:http';
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { chromium, type Browser } from 'playwright';
import { auditPage } from '../src/page-audit.js';
import { compare, rootCauses, summarize } from '../src/analysis.js';
import { toCsvReport, toHtml, toXlsx } from '../src/report.js';
import { createApp } from '../src/server.js';
import { assertScannable } from '../src/security.js';
import { DEFAULT_OPTIONS, type PageResult } from '../src/types.js';
import { evidenceDir, repo } from '../src/db.js';

const FIX = join(import.meta.dirname, 'fixtures');
let server: Server;
let base = '';
let browser: Browser;

beforeAll(async () => {
  server = createServer((req, res) => {
    const f = join(FIX, (req.url ?? '/').split('?')[0].replace(/^\/+/, '') || 'index.html');
    if (!f.startsWith(FIX) || !existsSync(f)) return res.writeHead(404).end('Not found');
    res.writeHead(200, { 'Content-Type': 'text/html' }).end(readFileSync(f));
  });
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || undefined });
});
afterAll(async () => {
  await browser?.close();
  server?.close();
});

const opts = { ...DEFAULT_OPTIONS, startUrls: [], keyboard: true, textResize: true, screenshots: true };

describe('page audit (real browser)', () => {
  let failing: PageResult;
  let passing: PageResult;
  beforeAll(async () => {
    const ctx = await browser.newContext();
    const audit = repo.createAudit({ ...opts, startUrls: [`${base}/failing.html`] }, 'test', 'test');
    failing = await auditPage(ctx, `${base}/failing.html`, 0, opts, evidenceDir(audit.id));
    passing = await auditPage(ctx, `${base}/passing.html`, 0, opts, evidenceDir(audit.id));
    await ctx.close();
  });
  const rules = (p: PageResult, status = 'failed') => p.findings.filter((f) => f.status === status).map((f) => f.ruleId);

  it('detects every planted failure', () => {
    const r = rules(failing);
    expect(r).toContain('contrast');
    expect(r).toContain('axe:image-alt');
    expect(r).toContain('image-alt-generic');
    expect(r).toContain('axe:heading-order');
    expect(r).toContain('anchor-missing');
    expect(r).toContain('focus-not-visible');
    expect(rules(failing, 'manual-review')).toContain('link-ambiguous');
    expect(rules(failing, 'manual-review')).toContain('content-clipped');
  });
  it('uses AccessPoint contrast (with evidence) instead of axe color-contrast', () => {
    expect(rules(failing)).not.toContain('axe:color-contrast');
    const c = failing.findings.filter((f) => f.ruleId === 'contrast');
    expect(c).toHaveLength(1); // #777777 fails, #767676 passes
    const ev = c[0].evidence as { ratioDisplay: string; foreground: { hex: string }; formula: string };
    expect(ev.ratioDisplay).toBe('4.47:1');
    expect(ev.foreground.hex).toBe('#777777');
    expect(ev.formula).toMatch(/0\.05/);
    expect(failing.contrastPasses.some((p) => p.fg === '#767676' && p.ratio === '4.54:1')).toBe(true);
  });
  it('produces no failed requirements on the accessible fixture', () => {
    expect(passing.findings.filter((f) => f.status === 'failed' && f.level === 'requirement')).toEqual([]);
  });
  it('records keyboard order, screenshots and coverage', () => {
    expect(failing.focusOrder.map((f) => f.name)).toEqual(['Home', 'click here', 'Jump', 'No focus style']);
    expect(failing.shots.annotated).toBeTruthy();
    expect(failing.coverage.textElementsContrastChecked).toBeGreaterThan(2);
    expect(failing.findings.every((f) => f.fingerprint.length === 16)).toBe(true);
  });
  it('analysis, comparison and reports', async () => {
    const pages = [failing, passing];
    const s = summarize(pages, [], { ...opts, startUrls: [] });
    expect(s.failed).toBeGreaterThan(3);
    expect(s.criteria.every((c) => c.status !== ('passed' as string))).toBe(true); // never auto-pass
    const cmp = compare([passing], [failing, passing]);
    expect(cmp.removedPages).toEqual([failing.url]);
    expect(rootCauses([failing, { ...failing, url: failing.url + '?2' }, { ...failing, url: failing.url + '?3' }]).length).toBeGreaterThan(0);
    const auditRow = repo.createAudit({ ...opts, startUrls: [failing.url] }, 'test', 'test');
    repo.savePage(auditRow.id, failing);
    repo.update(auditRow.id, { status: 'completed', summary: { ...s, rootCauses: [], comparison: null } });
    const a = repo.getAudit(auditRow.id)!;
    const p = repo.pages(a.id);
    const html = toHtml(a, p, [], { embed: false });
    expect(html).toContain('<html lang="en">');
    expect(html).toContain('4.47:1');
    expect(toCsvReport(p).split('\n')[0]).toContain('page');
    expect((await toXlsx(a, p, [])).length).toBeGreaterThan(1000);
  });
});

describe('security', () => {
  it('rejects non-http, credentials and hosts outside ALLOWED_HOSTS', async () => {
    await expect(assertScannable('file:///etc/passwd')).rejects.toThrow();
    await expect(assertScannable('http://user:pw@127.0.0.1/')).rejects.toThrow();
    await expect(assertScannable('https://evil.example.com/')).rejects.toThrow(/ALLOWED_HOSTS/);
    await expect(assertScannable(`${base}/x`)).resolves.toBeTruthy();
  });
  it('API validates input and exposes health', async () => {
    const srv = createApp().listen(0, '127.0.0.1');
    await new Promise((r) => srv.once('listening', r));
    const api = `http://127.0.0.1:${(srv.address() as AddressInfo).port}/api`;
    expect((await (await fetch(`${api}/health`)).json()).ok).toBe(true);
    const bad = await fetch(`${api}/audits`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ startUrls: ['https://evil.example.com'] }) });
    expect(bad.status).toBe(400);
    expect((await fetch(`${api}/audits/x/evidence/..%2f..%2fetc%2fpasswd`)).status).toBe(400);
    srv.close();
  });
});
