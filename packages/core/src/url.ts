/** URL normalisation, cleaning, SharePoint helpers, allowlists and link-status classification. */

/** Query params that only track clicks. Removing them never changes the destination. */
export const TRACKING_PARAMS = [
  /^utm_/i,
  /^fbclid$/i,
  /^gclid$/i,
  /^dclid$/i,
  /^msclkid$/i,
  /^mc_cid$/i,
  /^mc_eid$/i,
  /^_hsenc$/i,
  /^_hsmi$/i,
  /^igshid$/i,
  /^yclid$/i,
  // Microsoft 365 / Teams / Outlook click-tracking on SharePoint links
  /^xsdata$/i,
  /^sdata$/i,
  /^ovuser$/i,
  /^clickparams$/i,
];

/**
 * Params that LOOK like noise but change behaviour on SharePoint. Never strip these.
 * e = sharing-link token, web = open-in-browser, csf/cid on sharing links, etc.
 */
export const SHAREPOINT_PRESERVE = ['e', 'web', 'csf', 'id', 'viewid', 'sourcedoc', 'file', 'action', 'p', 'd', 'cid'];

export interface CleanResult {
  url: string;
  removed: string[];
  unwrapped: string | null;
}

/** Unwrap Outlook Safe Links and strip known tracking parameters. */
export function cleanUrl(input: string): CleanResult {
  let u: URL;
  try {
    u = new URL(input.trim());
  } catch {
    throw new Error('Not a valid absolute URL.');
  }
  let unwrapped: string | null = null;
  if (/\.safelinks\.protection\.outlook\.com$/i.test(u.hostname) && u.searchParams.get('url')) {
    unwrapped = u.hostname;
    u = new URL(u.searchParams.get('url')!);
  }
  const isSp = isSharePointHost(u.hostname);
  const removed: string[] = [];
  for (const key of [...u.searchParams.keys()]) {
    if (isSp && SHAREPOINT_PRESERVE.includes(key.toLowerCase())) continue;
    if (TRACKING_PARAMS.some((re) => re.test(key))) {
      removed.push(key);
      u.searchParams.delete(key);
    }
  }
  return { url: u.toString(), removed, unwrapped };
}

export function isSharePointHost(host: string): boolean {
  return /(^|\.)sharepoint\.com$/i.test(host) || /(^|\.)sharepoint\.(us|de|cn)$/i.test(host) || /(^|\.)sharepoint-mil\.us$/i.test(host);
}

/** https://tenant.sharepoint.com/sites/Finance/SitePages/Home.aspx → https://tenant.sharepoint.com/sites/Finance */
export function siteRootFromUrl(input: string): string | null {
  try {
    const u = new URL(input);
    const m = u.pathname.match(/^\/(sites|teams)\/[^/]+/i);
    return `${u.origin}${m ? m[0] : ''}`;
  } catch {
    return null;
  }
}

/** Canonical form for de-duplication during crawling. */
export function normalizeUrl(input: string, base?: string, opts: { keepHash?: boolean } = {}): string | null {
  let u: URL;
  try {
    u = base ? new URL(input, base) : new URL(input);
  } catch {
    return null;
  }
  if (!/^https?:$/.test(u.protocol)) return null;
  u.hostname = u.hostname.toLowerCase();
  if ((u.protocol === 'https:' && u.port === '443') || (u.protocol === 'http:' && u.port === '80')) u.port = '';
  if (!opts.keepHash) u.hash = '';
  for (const key of [...u.searchParams.keys()]) if (TRACKING_PARAMS.some((re) => re.test(key)) && !isSharePointHost(u.hostname)) u.searchParams.delete(key);
  u.searchParams.sort();
  // SharePoint paths are case-insensitive; lowercase for dedupe only.
  if (isSharePointHost(u.hostname)) u.pathname = decodeURIComponent(u.pathname).toLowerCase();
  if (u.pathname.length > 1 && u.pathname.endsWith('/')) u.pathname = u.pathname.slice(0, -1);
  return u.toString();
}

/** Host allowlist with wildcard support: "*.sharepoint.com", "intranet.example.ca". */
export function hostAllowed(host: string, allowlist: string[]): boolean {
  const h = host.toLowerCase();
  return allowlist.some((pattern) => {
    const p = pattern.toLowerCase().trim();
    if (p.startsWith('*.')) return h === p.slice(2) || h.endsWith(p.slice(1));
    return h === p;
  });
}

/** Reject private/loopback targets (SSRF guard) for user-supplied scan URLs. Hostname-level only; the
 *  auditor also checks resolved IPs. */
export function isPrivateHostname(host: string): boolean {
  const h = host.toLowerCase().replace(/^\[|\]$/g, '');
  if (h === 'localhost' || h.endsWith('.localhost') || h.endsWith('.internal') || h.endsWith('.local')) return true;
  if (/^(127\.|10\.|0\.|169\.254\.|192\.168\.)/.test(h)) return true;
  if (/^172\.(1[6-9]|2\d|3[01])\./.test(h)) return true;
  if (h === '::1' || h.startsWith('fc') || h.startsWith('fd') || h.startsWith('fe80')) return true;
  return false;
}

export type LinkOutcome =
  | 'ok'
  | 'redirect'
  | 'broken'
  | 'gone'
  | 'auth-required'
  | 'forbidden'
  | 'throttled'
  | 'server-error'
  | 'timeout'
  | 'network-error'
  | 'invalid-url'
  | 'redirect-loop'
  | 'too-many-redirects';

/** Only `broken` and `gone` are confirmed broken links; others must not be reported as broken. */
export function classifyLink(status: number | null, error?: string): { outcome: LinkOutcome; confirmedBroken: boolean; label: string } {
  const r = (outcome: LinkOutcome, label: string) => ({ outcome, confirmedBroken: outcome === 'broken' || outcome === 'gone', label });
  if (error) {
    if (/timeout|timed out/i.test(error)) return r('timeout', 'Timed out: retry later');
    if (/loop/i.test(error)) return r('redirect-loop', 'Redirect loop');
    if (/too many redirects/i.test(error)) return r('too-many-redirects', 'Excessive redirect chain');
    if (/invalid url/i.test(error)) return r('invalid-url', 'Invalid URL');
    return r('network-error', `Network error: ${error}`);
  }
  if (status === null) return r('network-error', 'No response');
  if (status >= 200 && status < 300) return r('ok', 'OK');
  if (status >= 300 && status < 400) return r('redirect', `Redirect (${status})`);
  if (status === 401) return r('auth-required', 'Sign-in required (not necessarily broken)');
  if (status === 403) return r('forbidden', 'Permission denied (not necessarily broken)');
  if (status === 404) return r('broken', 'Not found (404)');
  if (status === 410) return r('gone', 'Gone (410)');
  if (status === 429) return r('throttled', 'Throttled (429): retry later');
  if (status >= 500) return r('server-error', `Server error (${status}): may be temporary`);
  return r('broken', `HTTP ${status}`);
}

export function buildUrl(base: string, params: [string, string][]): string {
  const u = new URL(base);
  for (const [k, v] of params) if (k) u.searchParams.append(k, v);
  return u.toString();
}
