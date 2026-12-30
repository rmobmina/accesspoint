/** Environment configuration. Every value has a safe local default; see .env.example. */
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

// Minimal .env loader (no dependency). Real environment variables take precedence.
const envFile = resolve(process.cwd(), '.env');
if (existsSync(envFile)) {
  for (const line of readFileSync(envFile, 'utf8').split('\n')) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (m && process.env[m[1]] === undefined) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }
}

const str = (k: string, d: string) => process.env[k]?.trim() || d;
const num = (k: string, d: number) => {
  const v = Number(process.env[k]);
  return Number.isFinite(v) && process.env[k] !== '' && process.env[k] !== undefined ? v : d;
};
const bool = (k: string, d: boolean) => (process.env[k] === undefined || process.env[k] === '' ? d : /^(1|true|yes)$/i.test(process.env[k]!));
const list = (k: string, d: string[]) => (process.env[k] ? process.env[k]!.split(',').map((s) => s.trim()).filter(Boolean) : d);

export const settings = {
  port: num('PORT', 4310),
  host: str('HOST', '127.0.0.1'),
  allowedHosts: list('ALLOWED_HOSTS', ['*.sharepoint.com']),
  allowPrivateHosts: bool('ALLOW_PRIVATE_HOSTS', false),
  dataDir: resolve(str('DATA_DIR', './data')),
  retentionDays: num('RETENTION_DAYS', 180),
  storageState: resolve(str('STORAGE_STATE', './.auth/storageState.json')),
  authMode: str('AUTH_MODE', 'none') as 'none' | 'entra',
  entraTenantId: str('ENTRA_TENANT_ID', ''),
  entraAudience: str('ENTRA_AUDIENCE', ''),
  entraRequiredRole: str('ENTRA_REQUIRED_ROLE', ''),
  corsOrigins: list('CORS_ORIGINS', []),
  maxPagesLimit: num('MAX_PAGES_LIMIT', 500),
  pageTimeoutMs: num('PAGE_TIMEOUT_MS', 45000),
  politeDelayMs: num('POLITE_DELAY_MS', 500),
  /** '' = Playwright's bundled Chromium; 'msedge' or 'chrome' = use the browser already installed on the machine. */
  browserChannel: str('BROWSER_CHANNEL', ''),
};

export const ENGINE_VERSION = 'accesspoint-auditor/0.1.0';
