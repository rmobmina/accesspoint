/** Rate-limited link checker. Distinguishes confirmed broken links from sign-in, permission, throttling and network problems. */
import { classifyLink } from '@accesspoint/core';
import type { APIRequestContext } from 'playwright';
import type { LinkResult } from './types.js';

export async function checkLinks(
  request: APIRequestContext,
  links: Map<string, { sources: Set<string>; text: string }>,
  opts: { concurrency?: number; timeoutMs?: number; onProgress?: (done: number, total: number) => void; isCancelled?: () => boolean } = {},
): Promise<LinkResult[]> {
  const entries = [...links.entries()];
  const results: LinkResult[] = [];
  let idx = 0;
  let done = 0;
  const lastHit = new Map<string, number>();
  const worker = async () => {
    while (idx < entries.length && !opts.isCancelled?.()) {
      const [url, meta] = entries[idx++];
      // Per-host politeness: at most ~4 requests/second to the same host.
      const host = (() => {
        try {
          return new URL(url).host;
        } catch {
          return '';
        }
      })();
      const wait = (lastHit.get(host) ?? 0) + 250 - Date.now();
      if (wait > 0) await new Promise((r) => setTimeout(r, wait));
      lastHit.set(host, Date.now());
      results.push(await checkOne(request, url, meta, opts.timeoutMs ?? 15000));
      opts.onProgress?.(++done, entries.length);
    }
  };
  await Promise.all(Array.from({ length: opts.concurrency ?? 4 }, worker));
  return results;
}

async function checkOne(request: APIRequestContext, url: string, meta: { sources: Set<string>; text: string }, timeout: number): Promise<LinkResult> {
  const base = { url, sourcePages: [...meta.sources].slice(0, 50), text: meta.text, checkedAt: new Date().toISOString() };
  const start = Date.now();
  let current = url;
  const visited = new Set<string>();
  let redirects = 0;
  try {
    new URL(url);
  } catch {
    return { ...base, finalUrl: null, status: null, ...classifyLink(null, 'invalid url'), responseMs: null, redirects: 0 };
  }
  for (;;) {
    if (visited.has(current)) return { ...base, finalUrl: current, status: null, ...classifyLink(null, 'redirect loop'), responseMs: Date.now() - start, redirects };
    visited.add(current);
    let res;
    try {
      res = await request.fetch(current, { method: 'HEAD', maxRedirects: 0, timeout, failOnStatusCode: false });
      if ([400, 403, 405, 501].includes(res.status())) res = await request.fetch(current, { method: 'GET', maxRedirects: 0, timeout, failOnStatusCode: false });
    } catch (e) {
      return { ...base, finalUrl: current, status: null, ...classifyLink(null, (e as Error).message.split('\n')[0]), responseMs: Date.now() - start, redirects };
    }
    const s = res.status();
    const loc = res.headers()['location'];
    if (s >= 300 && s < 400 && loc) {
      if (++redirects > 10) return { ...base, finalUrl: current, status: s, ...classifyLink(null, 'too many redirects'), responseMs: Date.now() - start, redirects };
      const next = new URL(loc, current).toString();
      // Redirect to Microsoft sign-in = authentication required, not broken.
      if (/login\.microsoftonline\.com|login\.live\.com/i.test(next)) return { ...base, finalUrl: next, status: 401, ...classifyLink(401), responseMs: Date.now() - start, redirects };
      current = next;
      continue;
    }
    const cls = classifyLink(s);
    return { ...base, finalUrl: current, status: s, ...cls, label: redirects && cls.outcome === 'ok' ? `OK after ${redirects} redirect${redirects > 1 ? 's' : ''}${redirects > 3 ? ' (long chain: update the link)' : ''}` : cls.label, responseMs: Date.now() - start, redirects };
  }
}
