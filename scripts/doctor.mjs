#!/usr/bin/env node
/**
 * AccessPoint doctor: checks this machine and repo for everything needed, and lists every
 * remaining TODO placeholder. Safe to run any time; it changes nothing.
 *   npm run doctor
 */
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { execSync } from 'node:child_process';
import { join, relative } from 'node:path';
import { homedir } from 'node:os';

const root = join(import.meta.dirname, '..');
let problems = 0;
const ok = (m) => console.log(`  ✓ ${m}`);
const bad = (m, fix) => (problems++, console.log(`  ✕ ${m}${fix ? `\n      → ${fix}` : ''}`));
const info = (m) => console.log(`  • ${m}`);
const sh = (c) => { try { return execSync(c, { cwd: root, stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim(); } catch { return null; } };

console.log('\n1. Tools');
const [maj, min] = process.versions.node.split('.').map(Number);
maj === 22 && min >= 14 ? ok(`Node ${process.versions.node}`) : bad(`Node ${process.versions.node} (need 22.14 or newer 22.x; SPFx 1.24 supports 22 LTS)`, 'Install Node 22 LTS (nvm install 22 / nvm-windows / company software centre).');
const npmV = sh('npm --version'); npmV ? ok(`npm ${npmV}`) : bad('npm not found');
const gitV = sh('git --version'); gitV ? ok(gitV) : info('git not found (optional)');

console.log('\n2. Dependencies and builds');
existsSync(join(root, 'node_modules')) ? ok('root node_modules installed') : bad('dependencies not installed', 'npm install');
existsSync(join(root, 'packages/core/lib/index.js')) ? ok('core built') : bad('core not built', 'npm run build');
existsSync(join(root, 'packages/studio/bundle/accesspoint-studio.js')) ? ok('studio bundle built (used by SPFx)') : bad('studio bundle not built', 'npm run build');
const pwCache = [process.env.PLAYWRIGHT_BROWSERS_PATH, join(homedir(), 'Library/Caches/ms-playwright'), join(homedir(), '.cache/ms-playwright'), join(process.env.LOCALAPPDATA ?? '', 'ms-playwright')].filter(Boolean).find((p) => existsSync(p) && readdirSync(p).some((d) => d.startsWith('chromium')));
pwCache ? ok(`Playwright Chromium installed (${pwCache})`) : bad('Playwright Chromium not installed (needed only for the Site Auditor)', 'npx playwright install chromium   (behind a proxy: set HTTPS_PROXY first; see docs/DEPLOYMENT.md)');
existsSync(join(root, 'spfx/node_modules')) ? ok('spfx dependencies installed') : info('spfx dependencies not installed yet (needed to build the .sppkg): npm run build:spfx');
const sppkg = join(root, 'spfx/sharepoint/solution/accesspoint.sppkg');
existsSync(sppkg) ? ok(`SharePoint package built: spfx/sharepoint/solution/accesspoint.sppkg (${Math.round(statSync(sppkg).size / 1024)} KB, ${statSync(sppkg).mtime.toISOString().slice(0, 16)})`) : info('No .sppkg yet: npm run build:spfx');

console.log('\n3. Configuration');
const cfgPath = join(root, 'config/accesspoint.config.json');
if (existsSync(cfgPath)) {
  try {
    const cfg = JSON.parse(readFileSync(cfgPath, 'utf8'));
    ok('config/accesspoint.config.json is valid JSON');
    const { contrastRatio, parseColor } = await import(join(root, 'packages/core/lib/index.js')).catch(() => ({}));
    if (contrastRatio) {
      const byName = Object.fromEntries((cfg.designSystem?.colors ?? []).map((c) => [c.name, c.hex]));
      for (const c of cfg.designSystem?.colors ?? []) if (!parseColor(c.hex)) bad(`colour "${c.name}" has an invalid hex "${c.hex}"`);
      for (const p of cfg.designSystem?.approvedPairs ?? []) {
        const fg = parseColor(byName[p.foreground] ?? p.foreground), bg = parseColor(byName[p.background] ?? p.background);
        if (!fg || !bg) { bad(`approved pair ${p.foreground} on ${p.background}: unknown colour`); continue; }
        const r = contrastRatio(fg, bg);
        r >= 4.5 ? ok(`approved pair ${p.foreground} on ${p.background}: ${(Math.floor(r * 100) / 100).toFixed(2)}:1`) : bad(`approved pair ${p.foreground} on ${p.background} is only ${(Math.floor(r * 100) / 100).toFixed(2)}:1 (needs 4.5:1 for normal text)`, 'Remove it or change the colours.');
      }
    }
    if (cfg.auditor?.apiUrl && !cfg.auditor?.apiAppIdUri) info('auditor.apiUrl is set but apiAppIdUri is empty: the API must then run with AUTH_MODE=none on localhost.');
  } catch (e) { bad(`config/accesspoint.config.json is not valid JSON: ${e.message}`); }
} else info('config/accesspoint.config.json not created yet: cp config/accesspoint.config.example.json config/accesspoint.config.json');
const envPath = join(root, 'packages/auditor/.env');
existsSync(envPath) ? ok('packages/auditor/.env exists') : info('packages/auditor/.env not created (only needed for the auditor): cp packages/auditor/.env.example packages/auditor/.env');
existsSync(join(root, 'packages/auditor/.auth/storageState.json')) ? info('auditor SharePoint session exists (packages/auditor/.auth/). Keep private; delete when done.') : info('auditor has no SharePoint session yet: npm run login -- --url https://<tenant>.sharepoint.com');

console.log('\n4. Remaining TODO placeholders in real (non-template) files. See docs/CONFIGURATION.md');
const skip = /\.example|studio\/public\/|node_modules|\/lib\/|\/dist|\/bundle\/accesspoint-studio\.js|\/release\/|\/temp\/|\/sharepoint\/|\.git\/|\/data\/|SPEC\.md|doctor\.mjs|\.md$/;
const files = [];
const walk = (d) => { for (const f of readdirSync(d)) { const p = join(d, f); if (skip.test(p + (statSync(p).isDirectory() ? '/' : ''))) continue; statSync(p).isDirectory() ? walk(p) : /\.(json|ts|tsx|env|example|mjs|js)$|\.env$/.test(f) && files.push(p); } };
walk(root);
let todos = 0;
for (const f of files) readFileSync(f, 'utf8').split('\n').forEach((line, i) => { if (/TODO/.test(line) && !/\$comment/.test(line)) { todos++; console.log(`  ☐ ${relative(root, f)}:${i + 1}  ${line.trim().slice(0, 110)}`); } });
if (!todos) ok('none');

console.log(problems ? `\n${problems} problem(s) found. Fix the ✕ items above.\n` : '\nNo blocking problems. TODO items above are configuration you still need to fill in.\n');
process.exit(problems ? 1 : 0);
