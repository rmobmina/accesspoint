/** HTTP API used by the SharePoint web part. See docs/API.md. */
import express, { type NextFunction, type Request, type Response } from 'express';
import { existsSync } from 'node:fs';
import { basename, join } from 'node:path';
import { ENGINE_VERSION, settings } from './config.js';
import { evidenceDir, repo } from './db.js';
import { toCsvReport, toHtml, toJsonReport, toXlsx } from './report.js';
import { cancelAudit, enqueueAudit } from './runner.js';
import { assertScannable, authenticate, validateStartupSecurity, type AuthedRequest } from './security.js';
import { DEFAULT_OPTIONS, type AuditOptions } from './types.js';

export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '64kb' }));

  // Security headers + CORS limited to the configured SharePoint origins.
  app.use((req: Request, res: Response, next: NextFunction) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
    res.setHeader('Cache-Control', 'no-store');
    const origin = req.headers.origin;
    if (origin && (settings.corsOrigins.includes(origin) || (settings.authMode === 'none' && /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)))) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Vary', 'Origin');
      res.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type');
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, DELETE, OPTIONS');
    }
    if (req.method === 'OPTIONS') return res.sendStatus(204);
    next();
  });

  // Simple per-user rate limit for starting audits.
  const starts = new Map<string, number[]>();
  const rateLimited = (user: string) => {
    const now = Date.now();
    const list = (starts.get(user) ?? []).filter((t) => now - t < 3600_000);
    starts.set(user, [...list, now]);
    return list.length >= 20;
  };

  app.get('/api/health', (_req, res) => res.json({ ok: true, engine: ENGINE_VERSION, authMode: settings.authMode, signedInSession: existsSync(settings.storageState) }));

  app.use('/api', authenticate as express.RequestHandler);

  app.post('/api/audits', async (req: AuthedRequest, res) => {
    try {
      const body = req.body as Partial<AuditOptions>;
      const startUrls = (Array.isArray(body.startUrls) ? body.startUrls : []).map(String).slice(0, 50);
      if (!startUrls.length) return res.status(400).json({ error: 'Provide at least one URL in startUrls.' });
      for (const u of startUrls) await assertScannable(u);
      if (rateLimited(req.user!.id)) return res.status(429).json({ error: 'Too many audits started in the last hour. Try again later.' });
      const opts: AuditOptions = {
        ...DEFAULT_OPTIONS,
        ...Object.fromEntries(Object.entries(body).filter(([k]) => k in DEFAULT_OPTIONS)),
        startUrls,
        maxPages: Math.max(1, Math.min(Number(body.maxPages ?? DEFAULT_OPTIONS.maxPages), settings.maxPagesLimit)),
        maxDepth: Math.max(0, Math.min(Number(body.maxDepth ?? DEFAULT_OPTIONS.maxDepth), 10)),
        exclude: Array.isArray(body.exclude) ? body.exclude.map(String).slice(0, 50) : DEFAULT_OPTIONS.exclude,
      } as AuditOptions;
      if (!['2.0', '2.1', '2.2'].includes(opts.wcagVersion) || !['A', 'AA', 'AAA'].includes(opts.level)) return res.status(400).json({ error: 'Invalid WCAG version or level.' });
      const audit = repo.createAudit(opts, req.user!.name, ENGINE_VERSION);
      repo.log(req.user!.name, 'audit.create', { id: audit.id, startUrls });
      enqueueAudit(audit.id);
      res.status(202).json(audit);
    } catch (e) {
      res.status(400).json({ error: (e as Error).message });
    }
  });

  app.get('/api/audits', (_req, res) => res.json(repo.listAudits(100).map(({ summary, ...a }) => ({ ...a, summary: summary ? { failed: summary.failed, manualReview: summary.manualReview, pagesScanned: summary.pagesScanned, brokenLinks: summary.brokenLinks } : null }))));

  app.get('/api/audits/:id', (req, res) => {
    const a = repo.getAudit(String(req.params.id));
    if (!a) return res.status(404).json({ error: 'Not found' });
    res.json({ ...a, pages: repo.pages(a.id).map((p) => ({ id: p.id, url: p.url, title: p.title, status: p.status, error: p.error, failed: p.findings.filter((f) => f.status === 'failed' && f.level === 'requirement').length, manual: p.findings.filter((f) => f.status === 'manual-review').length })) });
  });

  app.get('/api/audits/:id/pages/:pageId', (req, res) => {
    const p = repo.page(String(req.params.id), String(req.params.pageId));
    return p ? res.json(p) : res.status(404).json({ error: 'Not found' });
  });

  /** All findings across pages, flattened (Issues explorer). Passed results are omitted. */
  app.get('/api/audits/:id/findings', (req, res) => {
    const a = repo.getAudit(String(req.params.id));
    if (!a) return res.status(404).json({ error: 'Not found' });
    res.json(
      repo.pages(a.id).flatMap((p) =>
        p.findings.filter((f) => f.status !== 'passed').map((f) => ({ ...f, pageId: p.id, pageUrl: p.url, pageTitle: p.title })),
      ),
    );
  });

  app.get('/api/audits/:id/links', (req, res) => res.json(repo.links(String(req.params.id))));

  app.get('/api/audits/:id/evidence/:file', (req, res) => {
    const file = basename(String(req.params.file));
    if (!/^[a-f0-9]{16}-[a-z0-9-]+\.png$/.test(file)) return res.status(400).end();
    const p = join(evidenceDir(String(req.params.id)), file);
    if (!existsSync(p)) return res.status(404).end();
    res.setHeader('Content-Type', 'image/png');
    res.sendFile(p);
  });

  app.post('/api/audits/:id/cancel', (req: AuthedRequest, res) => {
    cancelAudit(String(req.params.id));
    repo.log(req.user!.name, 'audit.cancel', { id: String(req.params.id) });
    res.json({ ok: true });
  });

  app.delete('/api/audits/:id', (req: AuthedRequest, res) => {
    repo.deleteAudit(String(req.params.id));
    repo.log(req.user!.name, 'audit.delete', { id: String(req.params.id) });
    res.json({ ok: true });
  });

  app.get('/api/audits/:id/report.:fmt', async (req: AuthedRequest, res) => {
    const a = repo.getAudit(String(req.params.id));
    if (!a) return res.status(404).json({ error: 'Not found' });
    const pages = repo.pages(a.id);
    const links = repo.links(a.id);
    const name = `accesspoint-audit-${a.createdAt.slice(0, 10)}`;
    repo.log(req.user!.name, 'report.export', { id: a.id, fmt: req.params.fmt });
    switch (req.params.fmt) {
      case 'html': {
        const audience = (['executive', 'remediation', 'technical'].includes(String(req.query.audience)) ? req.query.audience : 'technical') as 'executive' | 'remediation' | 'technical';
        res.setHeader('Content-Disposition', `attachment; filename="${name}-${audience}.html"`);
        return res.type('html').send(toHtml(a, pages, links, { embed: true, audience }));
      }
      case 'csv':
        res.setHeader('Content-Disposition', `attachment; filename="${name}-findings.csv"`);
        return res.type('text/csv').send(toCsvReport(pages));
      case 'json':
        res.setHeader('Content-Disposition', `attachment; filename="${name}.json"`);
        return res.type('json').send(toJsonReport(a, pages, links));
      case 'xlsx':
        res.setHeader('Content-Disposition', `attachment; filename="${name}.xlsx"`);
        return res.type('application/vnd.openxmlformats-officedocument.spreadsheetml.sheet').send(await toXlsx(a, pages, links));
      default:
        return res.status(400).json({ error: 'Format must be html, csv, json or xlsx.' });
    }
  });

  return app;
}

// Start when run directly (not when imported by tests).
if (process.argv[1] && /server\.(ts|js)$/.test(process.argv[1])) {
  validateStartupSecurity();
  repo.recoverInterrupted();
  const removed = repo.applyRetention();
  if (removed) console.log(`Retention: removed ${removed} audit(s) older than ${settings.retentionDays} days.`);
  createApp().listen(settings.port, settings.host, () => {
    console.log(`AccessPoint auditor listening on http://${settings.host}:${settings.port} (auth: ${settings.authMode})`);
    if (!existsSync(settings.storageState)) console.log('No SharePoint browser session found. Run `npm run login -w @accesspoint/auditor` to sign in (needed for private SharePoint pages).');
  });
}
