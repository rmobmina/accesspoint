/** Client for the AccessPoint auditing service (packages/auditor). See docs/API.md. */
import { useCallback } from 'react';
import { useApp } from './config';

export interface AuditListRow {
  id: string;
  createdAt: string;
  startedAt?: string | null;
  finishedAt?: string | null;
  status: string;
  startUrl: string;
  requestedBy: string;
  summary: { failed: number; manualReview: number; pagesScanned: number; brokenLinks: number } | null;
}

export function useApi() {
  const { config, getAuditorToken } = useApp();
  const base = config.auditor.apiUrl.replace(/\/$/, '');
  const call = useCallback(
    async (path: string, init: RequestInit = {}) => {
      const headers: Record<string, string> = { Accept: 'application/json', ...(init.body ? { 'Content-Type': 'application/json' } : {}) };
      // Entra ID: only when an app ID URI is configured. Without it the service must run with AUTH_MODE=none on localhost.
      if (getAuditorToken && config.auditor.apiAppIdUri) headers.Authorization = `Bearer ${await getAuditorToken(config.auditor.apiAppIdUri)}`;
      const res = await fetch(`${base}${path}`, { ...init, headers: { ...headers, ...(init.headers as Record<string, string>) } });
      if (!res.ok) {
        const j = await res.json().catch(() => ({}));
        throw new Error(j.error ?? `HTTP ${res.status}`);
      }
      return res;
    },
    [base, getAuditorToken, config.auditor.apiAppIdUri],
  );
  const json = useCallback(async <T,>(path: string, init?: RequestInit) => (await (await call(path, init)).json()) as T, [call]);
  return { base, configured: Boolean(base), call, json };
}
