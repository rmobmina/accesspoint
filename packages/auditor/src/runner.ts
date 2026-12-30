/** Runs an audit: discover pages (SharePoint REST + link crawling), audit each, check links, analyse, store. */
import { normalizeUrl, siteRootFromUrl, isSharePointHost } from '@accesspoint/core';
import { existsSync } from 'node:fs';
import { chromium, type Browser, type BrowserContext } from 'playwright';
import { compare, rootCauses, summarize } from './analysis.js';
import { ENGINE_VERSION, settings } from './config.js';
import { evidenceDir, repo } from './db.js';
import { checkLinks } from './links.js';
import { auditPage } from './page-audit.js';
import { assertScannable, inAllowedHosts } from './security.js';
import type { AuditOptions, PageResult } from './types.js';

const cancelled = new Set<string>();
export const cancelAudit = (id: string) => cancelled.add(id);

let browser: Browser | null = null;
async function getContext(): Promise<BrowserContext> {
  browser ??= await chromium.launch({ headless: true, channel: settings.browserChannel || undefined });
  return browser.newContext({
    storageState: existsSync(settings.storageState) ? settings.storageState : undefined,
    viewport: { width: 1280, height: 800 },
    locale: 'en-CA',
    userAgent: undefined,
    // The auditor never needs these:
    permissions: [],
    acceptDownloads: false,
    serviceWorkers: 'block',
  });
}
export async function closeBrowser() {
  await browser?.close();
  browser = null;
}

function inScope(u: URL, start: URL, opts: AuditOptions): boolean {
  if (u.origin !== start.origin) return false;
  if (!inAllowedHosts(u)) return false;
  const root = isSharePointHost(start.hostname) ? new URL(siteRootFromUrl(start.toString())!).pathname.toLowerCase() : start.pathname.replace(/[^/]*$/, '').toLowerCase();
  if (!u.pathname.toLowerCase().startsWith(root)) return false;
  if (/\.(pdf|docx?|xlsx?|pptx?|zip|png|jpe?g|gif|svg|webp|mp4|mp3|csv|txt|json|xml)$/i.test(u.pathname)) return false;
  return !opts.exclude.some((x) => x && u.toString().toLowerCase().includes(x.toLowerCase()));
}

/** Ask SharePoint for the Site Pages library (authorised by the browser session's cookies). */
async function sharePointPages(ctx: BrowserContext, start: URL): Promise<string[]> {
  if (!isSharePointHost(start.hostname)) return [];
  const root = siteRootFromUrl(start.toString());
  try {
    const res = await ctx.request.get(`${root}/_api/web/lists/GetByTitle('Site Pages')/items?$select=FileRef&$top=2000`, { headers: { Accept: 'application/json;odata=nometadata' }, timeout: 20000, failOnStatusCode: false });
    if (!res.ok()) return [];
    const j = (await res.json()) as { value?: { FileRef: string }[] };
    return (j.value ?? []).map((v) => new URL(v.FileRef, start.origin).toString());
  } catch {
    return [];
  }
}

export async function runAudit(id: string, log: (msg: string) => void = () => undefined): Promise<void> {
  const audit = repo.getAudit(id);
  if (!audit) throw new Error('Audit not found');
  const opts = audit.options;
  repo.update(id, { status: 'running', startedAt: new Date().toISOString(), progress: { discovered: opts.startUrls.length, scanned: 0, phase: 'Starting browser' } });
  const dir = evidenceDir(id);
  let ctx: BrowserContext | null = null;
  try {
    const starts = await Promise.all(opts.startUrls.map(assertScannable));
    ctx = await getContext();
    const queue: { url: string; depth: number }[] = [];
    const seen = new Set<string>();
    const enqueue = (raw: string, depth: number) => {
      const n = normalizeUrl(raw);
      if (!n || seen.has(n)) return;
      seen.add(n);
      queue.push({ url: raw.split('#')[0], depth });
    };
    for (const s of starts) enqueue(s.toString(), 0);
    if (opts.scope === 'site') for (const s of starts) for (const p of await sharePointPages(ctx, s)) if (inScope(new URL(p), s, opts)) enqueue(p, 1);

    const prev = repo.previousCompleted(audit.startUrl, id);
    const prevPages = prev ? new Map(repo.pages(prev.id).map((p) => [p.url, p])) : new Map<string, PageResult>();
    const pages: PageResult[] = [];
    const linkMap = new Map<string, { sources: Set<string>; text: string }>();
    const max = Math.min(opts.maxPages, settings.maxPagesLimit);

    while (queue.length && pages.length < max) {
      if (cancelled.has(id)) break;
      const { url, depth } = queue.shift()!;
      repo.update(id, { progress: { discovered: seen.size, scanned: pages.length, current: url, phase: 'Scanning pages' } });
      log(`[${pages.length + 1}/${Math.min(max, seen.size)}] ${url}`);
      let result = await auditPage(ctx, url, depth, opts, dir);
      // Incremental: reuse previous results when content fingerprint is unchanged.
      if (opts.incremental && result.status === 'scanned' && prevPages.get(url)?.fingerprint === result.fingerprint) {
        const old = prevPages.get(url)!;
        result = { ...old, scannedAt: old.scannedAt, coverage: { ...old.coverage, reusedFromAudit: prev!.id } };
      }
      pages.push(result);
      repo.savePage(id, result);
      for (const l of result.links) {
        const meta = linkMap.get(l.href) ?? { sources: new Set<string>(), text: l.text };
        meta.sources.add(url);
        linkMap.set(l.href, meta);
        if (opts.scope === 'site' && depth < opts.maxDepth) {
          try {
            const u = new URL(l.href);
            if (starts.some((s) => inScope(u, s, opts))) enqueue(u.toString(), depth + 1);
          } catch {
            /* ignore */
          }
        }
      }
      if (settings.politeDelayMs) await new Promise((r) => setTimeout(r, settings.politeDelayMs));
    }
    const notScanned = queue.length;

    let links: Awaited<ReturnType<typeof checkLinks>> = [];
    if (opts.checkLinks && !cancelled.has(id)) {
      const toCheck = new Map([...linkMap].filter(([u]) => {
        try {
          const x = new URL(u);
          return opts.checkExternalLinks || starts.some((s) => s.origin === x.origin);
        } catch {
          return true;
        }
      }));
      repo.update(id, { progress: { discovered: seen.size, scanned: pages.length, phase: `Checking ${toCheck.size} links` } });
      log(`Checking ${toCheck.size} links…`);
      links = await checkLinks(ctx.request, toCheck, { isCancelled: () => cancelled.has(id), onProgress: (d, t) => d % 10 === 0 && repo.update(id, { progress: { discovered: seen.size, scanned: pages.length, phase: `Checking links ${d}/${t}` } }) });
      repo.saveLinks(id, links);
    }

    const summary = {
      ...summarize(pages, links, opts),
      pagesNotScannedLimit: notScanned,
      rootCauses: rootCauses(pages),
      comparison: prev ? { previousAuditId: prev.id, previousDate: prev.createdAt, ...compare(pages, repo.pages(prev.id)) } : null,
      engine: ENGINE_VERSION,
    };
    repo.update(id, { status: cancelled.has(id) ? 'cancelled' : 'completed', finishedAt: new Date().toISOString(), summary, progress: { discovered: seen.size, scanned: pages.length, phase: 'Done' } });
    log(`Done: ${pages.length} pages, ${summary.failed} failed checks, ${summary.manualReview} manual reviews, ${summary.brokenLinks} broken links.`);
  } catch (e) {
    repo.update(id, { status: 'failed', finishedAt: new Date().toISOString(), error: (e as Error).message });
    log(`Failed: ${(e as Error).message}`);
  } finally {
    cancelled.delete(id);
    await ctx?.close().catch(() => undefined);
  }
}

/** One audit at a time (simple, predictable load on SharePoint). */
const pending: string[] = [];
let running = false;
export function enqueueAudit(id: string) {
  pending.push(id);
  void drain();
}
async function drain() {
  if (running) return;
  running = true;
  while (pending.length) await runAudit(pending.shift()!, (m) => console.log(`[audit] ${m}`));
  running = false;
}
