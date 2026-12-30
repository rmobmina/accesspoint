#!/usr/bin/env node
/**
 * CLI.
 *   accesspoint-audit login [--url https://tenant.sharepoint.com]   Sign in once (MFA supported) and save the browser session.
 *   accesspoint-audit audit --url <url> [--site] [--max-pages 25] [--wcag 2.0|2.1|2.2] [--level A|AA|AAA] [--no-links] [--out ./reports]
 */
import { mkdirSync, writeFileSync, chmodSync, existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { chromium } from 'playwright';
import { ENGINE_VERSION, settings } from './config.js';
import { evidenceDir, repo } from './db.js';
import { toCsvReport, toHtml, toJsonReport, toXlsx } from './report.js';
import { closeBrowser, runAudit } from './runner.js';
import { assertScannable } from './security.js';
import { DEFAULT_OPTIONS, type AuditOptions } from './types.js';

const args = process.argv.slice(2);
const flag = (name: string) => args.includes(`--${name}`);
const val = (name: string, d?: string) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 && args[i + 1] && !args[i + 1].startsWith('--') ? args[i + 1] : d;
};
const vals = (name: string) => args.flatMap((a, i) => (a === `--${name}` && args[i + 1] ? [args[i + 1]] : []));

async function login() {
  const url = val('url') ?? 'https://www.office.com';
  console.log(`Opening a browser window at ${url}.\nSign in with your work account (MFA is fine). When you can see SharePoint, come back here and press Enter.`);
  const browser = await chromium.launch({ headless: false, channel: settings.browserChannel || undefined });
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  await page.goto(url);
  await new Promise<void>((r) => process.stdin.once('data', () => r()));
  mkdirSync(dirname(settings.storageState), { recursive: true });
  await ctx.storageState({ path: settings.storageState });
  try {
    chmodSync(settings.storageState, 0o600);
  } catch {
    /* Windows */
  }
  await browser.close();
  console.log(`Saved session to ${settings.storageState}. Keep this file private: it grants access as you. Delete it when you are done (or run login again when it expires).`);
}

async function audit() {
  const urls = vals('url');
  if (!urls.length) {
    console.error('Usage: accesspoint-audit audit --url <url> [--url <url2>] [--site] [--max-pages 25] [--depth 3] [--wcag 2.0] [--level AA] [--no-links] [--external-links] [--no-keyboard] [--reflow] [--out ./reports]');
    process.exit(2);
  }
  for (const u of urls) await assertScannable(u);
  if (!existsSync(settings.storageState)) console.warn('Note: no saved sign-in session. Private SharePoint pages will be reported as "not tested". Run `login` first.');
  const opts: AuditOptions = {
    ...DEFAULT_OPTIONS,
    startUrls: urls,
    scope: flag('site') ? 'site' : 'page',
    maxPages: Number(val('max-pages', String(DEFAULT_OPTIONS.maxPages))),
    maxDepth: Number(val('depth', String(DEFAULT_OPTIONS.maxDepth))),
    wcagVersion: val('wcag', '2.0') as AuditOptions['wcagVersion'],
    level: val('level', 'AA') as AuditOptions['level'],
    checkLinks: !flag('no-links'),
    checkExternalLinks: flag('external-links'),
    keyboard: !flag('no-keyboard'),
    textResize: !flag('no-resize'),
    reflow: flag('reflow'),
    screenshots: !flag('no-screenshots'),
    incremental: flag('incremental'),
    aoda: !flag('no-aoda'),
  };
  const a = repo.createAudit(opts, process.env.USER ?? process.env.USERNAME ?? 'cli', ENGINE_VERSION);
  console.log(`Audit ${a.id} started.`);
  await runAudit(a.id, (m) => console.log(m));
  await closeBrowser();
  const done = repo.getAudit(a.id)!;
  if (done.status !== 'completed') {
    console.error(`Audit ${done.status}: ${done.error ?? ''}`);
    process.exit(1);
  }
  const out = resolve(val('out', './reports')!, `${done.createdAt.slice(0, 19).replace(/[:T]/g, '-')}`);
  mkdirSync(join(out, 'evidence'), { recursive: true });
  const pages = repo.pages(a.id);
  const links = repo.links(a.id);
  writeFileSync(join(out, 'report-technical.html'), toHtml(done, pages, links, { embed: true, audience: 'technical' }));
  writeFileSync(join(out, 'report-remediation.html'), toHtml(done, pages, links, { embed: false, audience: 'remediation' }));
  writeFileSync(join(out, 'report-executive.html'), toHtml(done, pages, links, { embed: false, audience: 'executive' }));
  writeFileSync(join(out, 'findings.csv'), toCsvReport(pages));
  writeFileSync(join(out, 'audit.json'), toJsonReport(done, pages, links));
  writeFileSync(join(out, 'audit.xlsx'), await toXlsx(done, pages, links));
  const { cpSync } = await import('node:fs');
  cpSync(evidenceDir(a.id), join(out, 'evidence'), { recursive: true });
  const s = done.summary as Record<string, number>;
  console.log(`\nReports written to ${out}\n  Pages scanned: ${s.pagesScanned}  Failed: ${s.failed}  Manual review: ${s.manualReview}  Broken links: ${s.brokenLinks}`);
}

const cmd = args[0];
(cmd === 'login' ? login() : cmd === 'audit' ? audit() : Promise.reject(new Error('Commands: login | audit'))).catch((e) => {
  console.error((e as Error).message);
  process.exit(1);
});
