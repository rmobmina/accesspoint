/** URL validation (SSRF protection) and API authentication. */
import { hostAllowed, isPrivateHostname } from '@accesspoint/core';
import { lookup } from 'node:dns/promises';
import { isIP } from 'node:net';
import type { NextFunction, Request, Response } from 'express';
import { createRemoteJWKSet, jwtVerify, type JWTPayload } from 'jose';
import { settings } from './config.js';

const PRIVATE_V4 = [/^10\./, /^127\./, /^0\./, /^169\.254\./, /^192\.168\./, /^172\.(1[6-9]|2\d|3[01])\./, /^100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\./];
const isPrivateIp = (ip: string) => (isIP(ip) === 4 ? PRIVATE_V4.some((r) => r.test(ip)) : /^(::1|fc|fd|fe80|::ffff:(10|127|192\.168|169\.254)\.)/i.test(ip));

/** Throws with a user-readable reason if the URL may not be scanned. */
export async function assertScannable(raw: string): Promise<URL> {
  let u: URL;
  try {
    u = new URL(raw);
  } catch {
    throw new Error(`Not a valid URL: ${raw}`);
  }
  if (!/^https?:$/.test(u.protocol)) throw new Error(`Only http(s) URLs can be scanned: ${raw}`);
  if (u.username || u.password) throw new Error('URLs containing credentials are not allowed.');
  // The allowlist ALWAYS applies. ALLOW_PRIVATE_HOSTS only relaxes the private-address check (on-prem SharePoint, tests).
  if (!hostAllowed(u.hostname, settings.allowedHosts)) throw new Error(`${u.hostname} is not in ALLOWED_HOSTS (${settings.allowedHosts.join(', ')}).`);
  if (!settings.allowPrivateHosts) {
    if (isPrivateHostname(u.hostname)) throw new Error(`${u.hostname} is a private/local address.`);
    const addrs = await lookup(u.hostname, { all: true }).catch(() => []);
    if (addrs.some((a) => isPrivateIp(a.address))) throw new Error(`${u.hostname} resolves to a private address.`);
  }
  return u;
}

/** Whether a URL is in scope for crawling (no DNS; used for every discovered link). */
export function inAllowedHosts(u: URL): boolean {
  return hostAllowed(u.hostname, settings.allowedHosts) && (settings.allowPrivateHosts || !isPrivateHostname(u.hostname));
}

export interface AuthedRequest extends Request {
  user?: { id: string; name: string };
}

let jwks: ReturnType<typeof createRemoteJWKSet> | null = null;

/** Express middleware: validates an Entra ID bearer token when AUTH_MODE=entra. */
export async function authenticate(req: AuthedRequest, res: Response, next: NextFunction) {
  if (settings.authMode === 'none') {
    req.user = { id: 'local', name: 'Local user' };
    return next();
  }
  try {
    const h = req.headers.authorization ?? '';
    const token = h.startsWith('Bearer ') ? h.slice(7) : undefined; // header only: query-string tokens leak into logs
    if (!token) return res.status(401).json({ error: 'Sign-in required.' });
    jwks ??= createRemoteJWKSet(new URL(`https://login.microsoftonline.com/${settings.entraTenantId}/discovery/v2.0/keys`));
    const { payload } = await jwtVerify(token, jwks, {
      audience: settings.entraAudience.split(',').map((s) => s.trim()),
      issuer: [`https://login.microsoftonline.com/${settings.entraTenantId}/v2.0`, `https://sts.windows.net/${settings.entraTenantId}/`],
    });
    const p = payload as JWTPayload & { oid?: string; name?: string; preferred_username?: string; upn?: string; roles?: string[] };
    if (settings.entraRequiredRole && !(p.roles ?? []).includes(settings.entraRequiredRole)) return res.status(403).json({ error: `Your account needs the "${settings.entraRequiredRole}" role.` });
    req.user = { id: p.oid ?? p.sub ?? 'unknown', name: p.name ?? p.preferred_username ?? p.upn ?? 'unknown' };
    next();
  } catch (e) {
    res.status(401).json({ error: `Invalid token: ${(e as Error).message}` });
  }
}

export function validateStartupSecurity() {
  if (settings.authMode === 'none' && !['127.0.0.1', 'localhost', '::1'].includes(settings.host))
    throw new Error('AUTH_MODE=none is only allowed when HOST=127.0.0.1. Set AUTH_MODE=entra for a shared deployment (docs/ENTRA-SETUP.md).');
  if (settings.authMode === 'entra' && (!settings.entraTenantId || !settings.entraAudience)) throw new Error('AUTH_MODE=entra requires ENTRA_TENANT_ID and ENTRA_AUDIENCE.');
  if (settings.allowPrivateHosts && settings.host !== '127.0.0.1') throw new Error('ALLOW_PRIVATE_HOSTS=true is only allowed for local testing (HOST=127.0.0.1).');
}
