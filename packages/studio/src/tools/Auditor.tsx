/** Site Auditor UI: talks to the AccessPoint auditing service (packages/auditor). */
import { STATUS_LABEL, type Finding } from '@accesspoint/core';
import { useCallback, useEffect, useState } from 'react';
import { useApp } from '../config';
import { download } from '../storage';
import { Checkbox, FindingList, Notice, NumberField, RadioGroup, Select, StatusBadge, Tabs, TextArea, ToolHeader } from '../ui';

interface AuditSummaryRow {
  id: string;
  createdAt: string;
  status: string;
  startUrl: string;
  requestedBy: string;
  progress: { discovered: number; scanned: number; current?: string; phase?: string } | null;
  summary: Record<string, any> | null; // eslint-disable-line @typescript-eslint/no-explicit-any
  error: string | null;
  pages?: { id: string; url: string; title: string; status: string; error?: string; failed: number; manual: number }[];
}

type PageDetail = {
  id: string;
  url: string;
  title: string;
  status: string;
  error?: string;
  findings: (Finding & { selector?: string; html?: string; webPart?: string; marker?: number })[];
  shots: Record<string, string | undefined>;
  outline: { level: number; text: string }[];
  focusOrder: { index: number; tag: string; name: string; visibleIndicator: boolean | null }[];
  coverage: Record<string, string | number>;
  contrastPasses: { text: string; fg: string; bg: string; ratio: string }[];
  scannedAt: string;
};

function useApi() {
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
  return { base, call };
}

export default function Auditor() {
  const { config } = useApp();
  if (!config.auditor.apiUrl)
    return (
      <>
        <ToolHeader title="Site Auditor" what="Scan published SharePoint pages with a real browser and get evidence for every result: screenshots, measurements, contrast calculations and keyboard focus order." />
        <Notice kind="warn" title="The auditing service is not configured.">
          The Site Auditor needs the AccessPoint auditing service (packages/auditor), which your administrator runs on approved infrastructure. Until then:
        </Notice>
        <ul>
          <li>
            Any employee with Node.js can run audits locally: <code>npm run audit -- --url https://…/SitePages/Page.aspx</code> (see docs/USER-GUIDE.md, "Running an audit from your computer").
          </li>
          <li>Administrators: set auditor.apiUrl in the configuration file once the service is deployed (docs/DEPLOYMENT.md).</li>
          <li>The design tools and the Checklist work now, without the service.</li>
        </ul>
      </>
    );
  return <AuditorConnected />;
}

function AuditorConnected() {
  const { siteUrl, config, announce } = useApp();
  const { call } = useApi();
  const [health, setHealth] = useState<{ ok: boolean; signedInSession: boolean } | null>(null);
  const [healthErr, setHealthErr] = useState('');
  const [urls, setUrls] = useState(siteUrl ?? '');
  const [scope, setScope] = useState<'page' | 'site'>('page');
  const [maxPages, setMaxPages] = useState(25);
  const [depth, setDepth] = useState(3);
  const [wcag, setWcag] = useState(config.compliance.wcagVersion);
  const [level, setLevel] = useState(config.compliance.level);
  const [links, setLinks] = useState(true);
  const [external, setExternal] = useState(false);
  const [keyboard, setKeyboard] = useState(true);
  const [resize, setResize] = useState(true);
  const [reflow, setReflow] = useState(false);
  const [incremental, setIncremental] = useState(false);
  const [err, setErr] = useState('');
  const [list, setList] = useState<AuditSummaryRow[]>([]);
  const [current, setCurrent] = useState<AuditSummaryRow | null>(null);

  useEffect(() => {
    call('/api/health')
      .then((r) => r.json())
      .then(setHealth)
      .catch((e) => setHealthErr((e as Error).message));
    call('/api/audits')
      .then((r) => r.json())
      .then(setList)
      .catch(() => undefined);
  }, [call]);

  // Poll the open audit while it runs.
  useEffect(() => {
    if (!current || !['queued', 'running'].includes(current.status)) return;
    const t = setInterval(async () => {
      try {
        const a = (await (await call(`/api/audits/${current.id}`)).json()) as AuditSummaryRow;
        setCurrent(a);
        if (!['queued', 'running'].includes(a.status)) announce(`Audit ${a.status}.`);
      } catch {
        /* keep polling */
      }
    }, 2500);
    return () => clearInterval(t);
  }, [current, call, announce]);

  const start = async () => {
    setErr('');
    try {
      const startUrls = urls.split(/\s+/).filter(Boolean);
      const res = await call('/api/audits', {
        method: 'POST',
        body: JSON.stringify({ startUrls, scope, maxPages, maxDepth: depth, wcagVersion: wcag, level, aoda: config.compliance.aoda, checkLinks: links, checkExternalLinks: external, keyboard, textResize: resize, reflow, incremental, screenshots: true }),
      });
      const a = await res.json();
      setCurrent(a);
      announce('Audit started.');
    } catch (e) {
      setErr((e as Error).message);
    }
  };

  const open = async (id: string) => setCurrent((await (await call(`/api/audits/${id}`)).json()) as AuditSummaryRow);

  return (
    <>
      <ToolHeader
        title="Site Auditor"
        what="Scan published SharePoint pages with a real browser and get evidence for every result: screenshots, measurements, contrast calculations and keyboard focus order."
        how="Enter one or more page URLs (one per line) or a site URL with 'Whole site'. The service only reads pages; it never edits, clicks buttons or submits forms."
        limits="Automated testing finds some, not all, barriers. Results marked 'Manual review required' must be checked by a person, and nothing here certifies AODA or WCAG compliance."
      />
      {healthErr && <Notice kind="error">Cannot reach the auditing service at {config.auditor.apiUrl}: {healthErr}</Notice>}
      {health && !health.signedInSession && <Notice kind="warn">The auditing service has no SharePoint sign-in session, so private pages will be reported as "not tested". An administrator needs to run the login step (docs/DEPLOYMENT.md).</Notice>}
      <Tabs
        label="Auditor sections"
        tabs={[
          {
            id: 'new',
            label: 'New audit',
            content: () => (
              <div className="ap-stack" style={{ maxWidth: 900 }}>
                <TextArea label="Page or site URLs (one per line)" value={urls} onChange={setUrls} rows={3} hint="https://yourtenant.sharepoint.com/sites/Finance/SitePages/Home.aspx" />
                <RadioGroup legend="Scope" value={scope} onChange={setScope} options={[{ value: 'page', label: 'Only these pages' }, { value: 'site', label: 'Whole site (crawl)' }]} />
                {scope === 'site' && (
                  <div className="ap-row">
                    <NumberField label="Maximum pages" value={maxPages} onChange={setMaxPages} min={1} max={500} />
                    <NumberField label="Link depth" value={depth} onChange={setDepth} min={0} max={10} />
                  </div>
                )}
                <div className="ap-row">
                  <Select label="WCAG version" value={wcag} onChange={setWcag} options={[{ value: '2.0', label: '2.0 (AODA)' }, { value: '2.1', label: '2.1' }, { value: '2.2', label: '2.2' }]} />
                  <Select label="Level" value={level} onChange={setLevel} options={[{ value: 'A', label: 'A' }, { value: 'AA', label: 'AA' }, { value: 'AAA', label: 'AAA' }]} />
                </div>
                <fieldset>
                  <legend>Checks</legend>
                  <Checkbox label="Check links" checked={links} onChange={setLinks} />
                  {links && <Checkbox label="Include external links" checked={external} onChange={setExternal} />}
                  <Checkbox label="Keyboard focus order and visibility" checked={keyboard} onChange={setKeyboard} />
                  <Checkbox label="200% zoom (text clipping)" checked={resize} onChange={setResize} />
                  <Checkbox label="Reflow at 320px (WCAG 2.1+)" checked={reflow} onChange={setReflow} />
                  <Checkbox label="Incremental: reuse results for unchanged pages" checked={incremental} onChange={setIncremental} />
                </fieldset>
                {err && <Notice kind="error">{err}</Notice>}
                <div>
                  <button type="button" className="ap-btn" onClick={start} disabled={!urls.trim()}>
                    Run accessibility audit
                  </button>
                </div>
              </div>
            ),
          },
          {
            id: 'history',
            label: `Audit history (${list.length})`,
            content: () => (
              <div className="ap-table-wrap">
                <table className="ap-data">
                  <caption className="ap-sr">Previous audits</caption>
                  <thead>
                    <tr>
                      <th scope="col">Date</th>
                      <th scope="col">Start URL</th>
                      <th scope="col">Status</th>
                      <th scope="col">Pages</th>
                      <th scope="col">Failed</th>
                      <th scope="col">Manual</th>
                      <th scope="col">Broken links</th>
                      <th scope="col">By</th>
                    </tr>
                  </thead>
                  <tbody>
                    {list.map((a) => (
                      <tr key={a.id}>
                        <td>
                          <button type="button" className="ap-btn ap-secondary ap-small" onClick={() => open(a.id)}>
                            {new Date(a.createdAt).toLocaleString()}
                          </button>
                        </td>
                        <td style={{ wordBreak: 'break-all' }}>{a.startUrl}</td>
                        <td>{a.status}</td>
                        <td>{a.summary?.pagesScanned ?? '–'}</td>
                        <td>{a.summary?.failed ?? '–'}</td>
                        <td>{a.summary?.manualReview ?? '–'}</td>
                        <td>{a.summary?.brokenLinks ?? '–'}</td>
                        <td>{a.requestedBy}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ),
          },
        ]}
      />
      {current && <AuditView audit={current} onRefresh={() => open(current.id)} />}
    </>
  );
}

function AuditView({ audit, onRefresh }: { audit: AuditSummaryRow; onRefresh: () => void }) {
  const { call } = useApi();
  const { navigate } = useApp();
  const [page, setPage] = useState<PageDetail | null>(null);
  const [img, setImg] = useState<Record<string, string>>({});
  const [linkRows, setLinkRows] = useState<{ url: string; label: string; confirmedBroken: boolean; outcome: string; sourcePages: string[] }[]>([]);
  const s = audit.summary;
  const running = ['queued', 'running'].includes(audit.status);

  const openPage = async (id: string) => {
    const p = (await (await call(`/api/audits/${audit.id}/pages/${id}`)).json()) as PageDetail;
    setPage(p);
    const urls: Record<string, string> = {};
    for (const [k, f] of Object.entries(p.shots)) if (f) urls[k] = URL.createObjectURL(await (await call(`/api/audits/${audit.id}/evidence/${f}`)).blob());
    setImg(urls);
  };
  useEffect(() => {
    if (!running && s?.linksChecked)
      call(`/api/audits/${audit.id}/links`)
        .then((r) => r.json())
        .then(setLinkRows)
        .catch(() => undefined);
  }, [audit.id, running, s?.linksChecked, call]);

  const exportFile = async (fmt: string, audience?: string) => {
    const r = await call(`/api/audits/${audit.id}/report.${fmt}${audience ? `?audience=${audience}` : ''}`);
    download(`accesspoint-${audit.createdAt.slice(0, 10)}${audience ? '-' + audience : ''}.${fmt}`, await r.blob());
  };

  return (
    <section aria-labelledby="ap-audit-h" style={{ marginTop: 24 }}>
      <h3 id="ap-audit-h">Audit of {audit.startUrl}</h3>
      <p role="status" aria-live="polite">
        Status: <strong>{audit.status}</strong>
        {audit.progress && running && ` · ${audit.progress.phase ?? ''} · ${audit.progress.scanned} of ${audit.progress.discovered} pages`}
        {audit.error && ` · ${audit.error}`}
      </p>
      {running && (
        <div className="ap-row">
          <progress max={Math.max(1, audit.progress?.discovered ?? 1)} value={audit.progress?.scanned ?? 0} aria-label="Pages scanned" />
          <button type="button" className="ap-btn ap-danger ap-small" onClick={() => call(`/api/audits/${audit.id}/cancel`, { method: 'POST' }).then(onRefresh)}>
            Cancel audit
          </button>
        </div>
      )}
      {s && (
        <>
          <Notice kind="warn">{s.disclaimer}</Notice>
          <dl className="ap-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))' }}>
            {[
              ['Pages scanned', s.pagesScanned],
              ['Not tested (access)', s.pagesUnauthorized],
              ['Failed checks', s.failed],
              ['Manual reviews', s.manualReview],
              ['Recommendations', s.recommendations],
              ['Broken links', s.brokenLinks],
              ['Automated rule pass rate', s.automatedRulePassRate === null ? 'n/a' : `${s.automatedRulePassRate}%`],
            ].map(([k, v]) => (
              <div className="ap-card" key={k}>
                <dt className="ap-muted">{k}</dt>
                <dd style={{ margin: 0 }} className="ap-big">
                  {v}
                </dd>
              </div>
            ))}
          </dl>
          <div className="ap-row" style={{ margin: '12px 0' }}>
            <button type="button" className="ap-btn ap-secondary" onClick={() => exportFile('html', 'executive')}>
              Executive summary (HTML)
            </button>
            <button type="button" className="ap-btn ap-secondary" onClick={() => exportFile('html', 'remediation')}>
              Remediation report (HTML)
            </button>
            <button type="button" className="ap-btn ap-secondary" onClick={() => exportFile('html', 'technical')}>
              Technical report (HTML)
            </button>
            <button type="button" className="ap-btn ap-secondary" onClick={() => exportFile('xlsx')}>
              Excel checklist
            </button>
            <button type="button" className="ap-btn ap-secondary" onClick={() => exportFile('csv')}>
              CSV
            </button>
            <button type="button" className="ap-btn ap-secondary" onClick={() => exportFile('json')}>
              JSON
            </button>
          </div>
          {s.comparison && (
            <Notice>
              Compared with the audit on {new Date(s.comparison.previousDate).toLocaleDateString()}: {s.comparison.newIssues.length} new issues, {s.comparison.resolvedIssues.length} resolved, {s.comparison.persistentIssues} persistent; {s.comparison.changedPages.length} pages changed.
            </Notice>
          )}
          {s.rootCauses?.length > 0 && (
            <details className="ap-finding">
              <summary>
                <strong>Likely shared causes ({s.rootCauses.length})</strong>: fix once, fix everywhere
              </summary>
              <ol>
                {s.rootCauses.slice(0, 15).map((r: { key: string; message: string; pages: number; elements: number; likelyCause: string; recommendation: string }) => (
                  <li key={r.key}>
                    {r.message} <br />
                    <span className="ap-muted">
                      {r.pages} pages, {r.elements} elements. {r.likelyCause} {r.recommendation}
                    </span>
                  </li>
                ))}
              </ol>
            </details>
          )}
          <details className="ap-finding">
            <summary>
              <strong>Success criteria</strong>
            </summary>
            <table className="ap-data">
              <caption className="ap-sr">Automated outcome per criterion</caption>
              <tbody>
                {s.criteria.map((c: { id: string; name: string; status: 'failed' | 'manual-review'; findings: number }) => (
                  <tr key={c.id}>
                    <th scope="row">
                      {c.id} {c.name}
                    </th>
                    <td>
                      <StatusBadge status={c.status} />
                    </td>
                    <td>{c.findings} findings</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <button type="button" className="ap-btn ap-secondary ap-small" onClick={() => navigate('checklist')}>
              Record manual results in the Checklist
            </button>
          </details>
        </>
      )}
      {audit.pages && audit.pages.length > 0 && (
        <div className="ap-table-wrap">
          <table className="ap-data">
            <caption>Pages</caption>
            <thead>
              <tr>
                <th scope="col">Page</th>
                <th scope="col">Status</th>
                <th scope="col">Failed</th>
                <th scope="col">Manual</th>
              </tr>
            </thead>
            <tbody>
              {audit.pages.map((p) => (
                <tr key={p.id}>
                  <td>
                    <button type="button" className="ap-btn ap-secondary ap-small" onClick={() => openPage(p.id)} disabled={p.status !== 'scanned'}>
                      {p.title || p.url}
                    </button>
                    <div className="ap-muted" style={{ wordBreak: 'break-all' }}>
                      {p.url}
                    </div>
                  </td>
                  <td>{p.status === 'scanned' ? 'Scanned' : <StatusBadge status={p.status === 'unauthorized' ? 'not-scanned' : 'unable-to-test'}>{p.status === 'unauthorized' ? 'Not tested: access' : `Error: ${p.error ?? ''}`}</StatusBadge>}</td>
                  <td>{p.failed}</td>
                  <td>{p.manual}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {page && (
        <section aria-labelledby="ap-page-h" className="ap-card" style={{ marginTop: 16 }}>
          <h3 id="ap-page-h">{page.title || page.url}</h3>
          <p className="ap-muted">
            <a href={page.url}>{page.url}</a> · scanned {new Date(page.scannedAt).toLocaleString()}
          </p>
          <Tabs
            label="Page evidence"
            tabs={[
              {
                id: 'findings',
                label: `Findings (${page.findings.length})`,
                content: () => (
                  <>
                    <p className="ap-muted">Numbers in [brackets] match the markers on the annotated screenshot.</p>
                    <FindingList findings={page.findings.map((f) => ({ ...f, message: `${f.marker ? `[${f.marker}] ` : ''}${f.message}${f.webPart ? ` (web part: ${f.webPart})` : ''}`, snippet: f.selector }))} />
                  </>
                ),
              },
              {
                id: 'shot',
                label: 'Annotated screenshot',
                content: () => (img.annotated || img.full ? <img src={img.annotated ?? img.full} alt={`Screenshot of ${page.title} with numbered markers on each finding. The findings list describes each marker in text.`} style={{ maxWidth: '100%', border: '1px solid #757575' }} /> : <p>No screenshot.</p>),
              },
              {
                id: 'focus',
                label: `Keyboard order (${page.focusOrder.length})`,
                content: () => (
                  <>
                    {img.focus && <img src={img.focus} alt="Screenshot with numbered keyboard focus stops. The list below gives the same order in text." style={{ maxWidth: '100%', border: '1px solid #757575' }} />}
                    <ol>
                      {page.focusOrder.map((f) => (
                        <li key={f.index}>
                          {f.tag} "{f.name || '(no name)'}" {f.visibleIndicator === false ? <StatusBadge status="failed">No visible focus</StatusBadge> : f.visibleIndicator === null ? <span className="ap-muted">(focus visibility not measured)</span> : null}
                        </li>
                      ))}
                    </ol>
                  </>
                ),
              },
              { id: 'zoom', label: '200% zoom', content: () => (img.resize ? <img src={img.resize} alt="The page at 200% zoom" style={{ maxWidth: '100%', border: '1px solid #757575' }} /> : <p>Not tested.</p>) },
              {
                id: 'outline',
                label: 'Headings',
                content: () => (
                  <ul style={{ listStyle: 'none', paddingLeft: 0 }}>
                    {page.outline.map((h, i) => (
                      <li key={i} style={{ paddingLeft: (h.level - 1) * 16 }}>
                        <span className="ap-kbd">H{h.level}</span> {h.text}
                      </li>
                    ))}
                  </ul>
                ),
              },
              {
                id: 'passes',
                label: `Contrast passes (${page.contrastPasses.length})`,
                content: () => (
                  <ul>
                    {page.contrastPasses.slice(0, 200).map((c, i) => (
                      <li key={i}>
                        <StatusBadge status="passed" /> "{c.text}" {c.fg} on {c.bg}: {c.ratio}
                      </li>
                    ))}
                  </ul>
                ),
              },
              {
                id: 'coverage',
                label: 'Coverage',
                content: () => (
                  <table className="ap-data">
                    <caption className="ap-sr">What was inspected</caption>
                    <tbody>
                      {Object.entries(page.coverage).map(([k, v]) => (
                        <tr key={k}>
                          <th scope="row">{k.replace(/([A-Z])/g, ' $1').toLowerCase()}</th>
                          <td>{String(v)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                ),
              },
            ]}
          />
        </section>
      )}
      {linkRows.length > 0 && (
        <details className="ap-finding" style={{ marginTop: 16 }}>
          <summary>
            <strong>Links needing attention ({linkRows.filter((l) => !['ok', 'redirect'].includes(l.outcome)).length})</strong>
          </summary>
          <ul>
            {linkRows
              .filter((l) => !['ok', 'redirect'].includes(l.outcome))
              .map((l) => (
                <li key={l.url}>
                  <StatusBadge status={l.confirmedBroken ? 'failed' : 'manual-review'}>{l.confirmedBroken ? STATUS_LABEL.failed : 'Check'}</StatusBadge> {l.url}: {l.label}. Found on {l.sourcePages.length} page(s).
                </li>
              ))}
          </ul>
        </details>
      )}
    </section>
  );
}
