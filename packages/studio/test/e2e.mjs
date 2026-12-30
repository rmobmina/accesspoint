/**
 * Real-browser smoke test of the built Studio (npm run test:e2e -w @accesspoint/studio).
 * Loads every tool, fails on uncaught errors, runs axe-core on each tool's UI,
 * and confirms the sandboxed preview's rendered checks (contrast + axe-in-iframe) work.
 */
import { chromium } from 'playwright';
import { AxeBuilder } from '@axe-core/playwright';
import { createServer } from 'node:http';
import { readFileSync, existsSync } from 'node:fs';
import { join, extname } from 'node:path';

const root = join(import.meta.dirname, '..', 'dist-site');
if (!existsSync(join(root, 'index.html'))) { console.error('Run `npm run build:site` first.'); process.exit(2); }
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml' };
const server = createServer((req, res) => {
  let p = join(root, decodeURIComponent((req.url ?? '/').split('?')[0]));
  if (!p.startsWith(root) || !existsSync(p) || p === root + '/') p = join(root, 'index.html');
  res.writeHead(200, { 'Content-Type': types[extname(p)] ?? 'application/octet-stream' }).end(readFileSync(p));
}).listen(0, '127.0.0.1');
await new Promise((r) => server.once('listening', r));
const url = `http://127.0.0.1:${server.address().port}/`;

const tools = ['home', 'auditor', 'checklist', 'colour', 'typography', 'layout', 'images', 'icons', 'builder', 'markdown', 'devtools', 'simulator', 'designsystem', 'help', 'settings'];
const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || undefined });
const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
const page = await context.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
// CSP blocking an external image inside the preview is the intended behaviour, not an error.
page.on('console', (m) => m.type() === 'error' && !/violates the following Content Security Policy/.test(m.text()) && errors.push(`console: ${m.text()}`));
// Any request that actually leaves the machine is a privacy failure.
page.on('requestfinished', (r) => { if (!r.url().startsWith(url) && !/^(data|blob|about):/.test(r.url())) errors.push(`external request: ${r.url()}`); });

let failures = 0;
for (const id of tools) {
  await page.goto(url);
  await page.evaluate((t) => localStorage.setItem('accesspoint:lastTool', JSON.stringify(t)), id);
  await page.reload();
  await page.waitForSelector('[data-tool-heading]', { timeout: 15000 });
  await page.waitForTimeout(600);
  const heading = await page.textContent('[data-tool-heading]');
  const axe = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).exclude('iframe').analyze();
  const v = axe.violations.map((x) => `${x.id} (${x.nodes.length}): ${x.nodes[0].target.join(' ')}`);
  const errs = errors.splice(0);
  const ok = !v.length && !errs.length;
  if (!ok) failures++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${id.padEnd(13)} "${heading}"${v.length ? '\n      axe: ' + v.join('\n      axe: ') : ''}${errs.length ? '\n      ' + errs.join('\n      ') : ''}`);
}

// Sandboxed preview: rendered checks must actually run.
await page.evaluate(() => localStorage.setItem('accesspoint:lastTool', JSON.stringify('markdown')));
await page.reload();
await page.waitForSelector('[data-tool-heading]');
await page.getByLabel('Markdown / HTML').fill('## Report\n\n<p style="color:#777777">Low contrast text</p>\n\n<img src="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7">');
await page.waitForTimeout(2500);
const status = await page.locator('[role=status]').filter({ hasText: 'contrast-checked' }).first().textContent().catch(() => '');
const sandbox = await page.locator('iframe').first().getAttribute('sandbox');
const body = await page.textContent('body');
const axeRan = !/axe-core could not run/.test(body);
const contrastFound = /4\.47:1/.test(body);
const scriptsBlocked = sandbox !== null && !sandbox.includes('allow-scripts');
console.log(`${contrastFound ? 'PASS' : 'FAIL'}  preview contrast check found #777777 at 4.47:1   [${status?.trim()}]`);
console.log(`${axeRan ? 'PASS' : 'FAIL'}  axe-core ran inside the sandboxed preview`);
console.log(`${scriptsBlocked ? 'PASS' : 'FAIL'}  preview iframe sandbox="${sandbox}" (no allow-scripts)`);
if (!contrastFound || !axeRan || !scriptsBlocked) failures++;

await browser.close();
server.close();
console.log(failures ? `\n${failures} check(s) failed` : '\nAll studio browser checks passed');
process.exit(failures ? 1 : 0);
