/**
 * Storage. Uses Node's built-in SQLite (no native build step). All SQL lives here, so moving to
 * PostgreSQL later means re-implementing this one module.
 */
import { mkdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { randomUUID } from 'node:crypto';
import { settings } from './config.js';
import type { AuditOptions, AuditStatus, LinkResult, PageResult } from './types.js';

mkdirSync(settings.dataDir, { recursive: true });
const db = new DatabaseSync(join(settings.dataDir, 'accesspoint.sqlite'));
db.exec(`
PRAGMA journal_mode = WAL;
CREATE TABLE IF NOT EXISTS audits (
  id TEXT PRIMARY KEY, created_at TEXT NOT NULL, started_at TEXT, finished_at TEXT, status TEXT NOT NULL,
  requested_by TEXT, options TEXT NOT NULL, start_url TEXT NOT NULL, progress TEXT, summary TEXT, error TEXT, engine TEXT
);
CREATE TABLE IF NOT EXISTS pages (
  id TEXT PRIMARY KEY, audit_id TEXT NOT NULL REFERENCES audits(id) ON DELETE CASCADE, url TEXT NOT NULL, status TEXT NOT NULL,
  fingerprint TEXT, data TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS pages_audit ON pages(audit_id);
CREATE TABLE IF NOT EXISTS links (
  audit_id TEXT NOT NULL REFERENCES audits(id) ON DELETE CASCADE, url TEXT NOT NULL, data TEXT NOT NULL, PRIMARY KEY (audit_id, url)
);
CREATE TABLE IF NOT EXISTS audit_log (ts TEXT NOT NULL, user_name TEXT, action TEXT NOT NULL, detail TEXT);
`);

export interface AuditRow {
  id: string;
  createdAt: string;
  startedAt: string | null;
  finishedAt: string | null;
  status: AuditStatus;
  requestedBy: string | null;
  options: AuditOptions;
  startUrl: string;
  progress: { discovered: number; scanned: number; current?: string; phase?: string } | null;
  summary: Record<string, unknown> | null;
  error: string | null;
  engine: string | null;
}

const toAudit = (r: Record<string, unknown>): AuditRow => ({
  id: r.id as string,
  createdAt: r.created_at as string,
  startedAt: (r.started_at as string) ?? null,
  finishedAt: (r.finished_at as string) ?? null,
  status: r.status as AuditStatus,
  requestedBy: (r.requested_by as string) ?? null,
  options: JSON.parse(r.options as string),
  startUrl: r.start_url as string,
  progress: r.progress ? JSON.parse(r.progress as string) : null,
  summary: r.summary ? JSON.parse(r.summary as string) : null,
  error: (r.error as string) ?? null,
  engine: (r.engine as string) ?? null,
});

export const repo = {
  createAudit(options: AuditOptions, user: string, engine: string): AuditRow {
    const id = randomUUID();
    db.prepare('INSERT INTO audits (id, created_at, status, requested_by, options, start_url, engine) VALUES (?, ?, ?, ?, ?, ?, ?)').run(id, new Date().toISOString(), 'queued', user, JSON.stringify(options), options.startUrls[0], engine);
    return this.getAudit(id)!;
  },
  getAudit(id: string): AuditRow | null {
    const r = db.prepare('SELECT * FROM audits WHERE id = ?').get(id) as Record<string, unknown> | undefined;
    return r ? toAudit(r) : null;
  },
  listAudits(limit = 50): AuditRow[] {
    return (db.prepare('SELECT * FROM audits ORDER BY created_at DESC LIMIT ?').all(limit) as Record<string, unknown>[]).map(toAudit);
  },
  previousCompleted(startUrl: string, beforeId: string): AuditRow | null {
    const cur = this.getAudit(beforeId);
    const r = db.prepare("SELECT * FROM audits WHERE start_url = ? AND status = 'completed' AND id != ? AND created_at < ? ORDER BY created_at DESC LIMIT 1").get(startUrl, beforeId, cur?.createdAt ?? '9999') as Record<string, unknown> | undefined;
    return r ? toAudit(r) : null;
  },
  update(id: string, patch: Partial<{ status: AuditStatus; startedAt: string; finishedAt: string; progress: unknown; summary: unknown; error: string }>) {
    const map: Record<string, string> = { status: 'status', startedAt: 'started_at', finishedAt: 'finished_at', progress: 'progress', summary: 'summary', error: 'error' };
    for (const [k, v] of Object.entries(patch)) {
      const val = typeof v === 'object' && v !== null ? JSON.stringify(v) : (v as string);
      db.prepare(`UPDATE audits SET ${map[k]} = ? WHERE id = ?`).run(val, id);
    }
  },
  savePage(auditId: string, p: PageResult): string {
    const id = randomUUID();
    db.prepare('INSERT INTO pages (id, audit_id, url, status, fingerprint, data) VALUES (?, ?, ?, ?, ?, ?)').run(id, auditId, p.url, p.status, p.fingerprint, JSON.stringify(p));
    return id;
  },
  pages(auditId: string): (PageResult & { id: string })[] {
    return (db.prepare('SELECT id, data FROM pages WHERE audit_id = ? ORDER BY rowid').all(auditId) as { id: string; data: string }[]).map((r) => ({ id: r.id, ...JSON.parse(r.data) }));
  },
  page(auditId: string, pageId: string): (PageResult & { id: string }) | null {
    const r = db.prepare('SELECT id, data FROM pages WHERE audit_id = ? AND id = ?').get(auditId, pageId) as { id: string; data: string } | undefined;
    return r ? { id: r.id, ...JSON.parse(r.data) } : null;
  },
  saveLinks(auditId: string, links: LinkResult[]) {
    const st = db.prepare('INSERT OR REPLACE INTO links (audit_id, url, data) VALUES (?, ?, ?)');
    for (const l of links) st.run(auditId, l.url, JSON.stringify(l));
  },
  links(auditId: string): LinkResult[] {
    return (db.prepare('SELECT data FROM links WHERE audit_id = ?').all(auditId) as { data: string }[]).map((r) => JSON.parse(r.data));
  },
  deleteAudit(id: string) {
    db.prepare('DELETE FROM links WHERE audit_id = ?').run(id);
    db.prepare('DELETE FROM pages WHERE audit_id = ?').run(id);
    db.prepare('DELETE FROM audits WHERE id = ?').run(id);
    rmSync(join(settings.dataDir, 'evidence', id), { recursive: true, force: true });
  },
  log(user: string, action: string, detail: unknown) {
    db.prepare('INSERT INTO audit_log (ts, user_name, action, detail) VALUES (?, ?, ?, ?)').run(new Date().toISOString(), user, action, JSON.stringify(detail));
  },
  /** Records-retention: delete audits older than RETENTION_DAYS. */
  applyRetention(): number {
    if (!settings.retentionDays) return 0;
    const cutoff = new Date(Date.now() - settings.retentionDays * 86400_000).toISOString();
    const old = db.prepare('SELECT id FROM audits WHERE created_at < ?').all(cutoff) as { id: string }[];
    for (const o of old) this.deleteAudit(o.id);
    return old.length;
  },
  /** Mark audits that were running when the process stopped. */
  recoverInterrupted() {
    db.prepare("UPDATE audits SET status = 'failed', error = 'Interrupted: the auditing service restarted during this audit. Start it again.' WHERE status IN ('running', 'queued')").run();
  },
};

export function evidenceDir(auditId: string): string {
  const d = join(settings.dataDir, 'evidence', auditId);
  mkdirSync(d, { recursive: true });
  return d;
}
