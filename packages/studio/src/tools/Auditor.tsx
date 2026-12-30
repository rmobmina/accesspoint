/**
 * Site Auditor UI: talks to the AccessPoint auditing service (packages/auditor, docs/API.md).
 * Views: guided setup → progress → results dashboard; plus audit history.
 * Never shows a criterion as "Passed": automated tools cannot prove conformance.
 */
import { criteriaFor } from '@accesspoint/core';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useApi } from '../api';
import { useApp } from '../config';
import { Icon } from '../icons';
import { download } from '../storage';
import { Checkbox, Disclosure, EmptyState, HBars, KeyValue, Menu, Metrics, Notice, NumberField, ProgressBar, RadioGroup, Section, Select, StackedBar, StatusBadge, Tabs, TextArea, ToolHeader } from '../ui';
import { Inspector } from './audit/Inspector';
import { IssuesExplorer } from './audit/Issues';
import { PRINCIPLES, SEVERITIES, criterionLabel, elapsed, fmtDate, hostPath, principleOf, siteName, useEvidence, type Audit, type AuditFinding, type AuditOptions, type LinkRow } from './audit/shared';

const TITLE = 'Site Auditor';
const WHAT = 'Scan published SharePoint pages with a real browser and get evidence for every result: screenshots, measurements, contrast calculations and keyboard focus order.';
const LIMITS = 'Automated testing finds some, not all, barriers. Results marked “Manual review required” must be checked by a person. Nothing here certifies AODA or WCAG compliance.';
const running = (a: Audit) => a.status === 'queued' || a.status === 'running';

export default function Auditor() {
  const { config } = useApp();
  if (!config.auditor.apiUrl)
    return (
      <>
        <ToolHeader title={TITLE} what={WHAT} limits={LIMITS} />
        <div className="ap-panel">
          <EmptyState icon="scan" title="The auditing service is not connected">
            The Site Auditor needs the AccessPoint auditing service, which your administrator runs on approved infrastructure. The design tools and the Compliance Checklist work without it.
          </EmptyState>
          <Disclosure summary="Details for administrators and technical users">
            <ul style={{ margin: 0 }}>
              <li>
                Anyone with Node.js can audit from their own computer: <code>npm run audit -- --url https://…/SitePages/Page.aspx</code> (docs/USER-GUIDE.md, “Running an audit from your computer”).
              </li>
              <li>
                To connect this screen, set <code>auditor.apiUrl</code> in the configuration file once the service is deployed (docs/DEPLOYMENT.md, Part B).
              </li>
            </ul>
          </Disclosure>
        </div>
      </>
    );
  return <AuditorConnected />;
}

function AuditorConnected() {
  const { config, announce, params, navigate } = useApp();
  const { json } = useApi();
  const [health, setHealth] = useState<{ ok: boolean; signedInSession: boolean; engine?: string; authMode?: string } | null>(null);
  const [healthErr, setHealthErr] = useState('');
  const [list, setList] = useState<Audit[] | null>(null);
  const [current, setCurrent] = useState<Audit | null>(null);
  const view = params.view === 'history' ? 'history' : 'new';

  const refreshList = useCallback(() => json<Audit[]>('/api/audits').then(setList).catch(() => setList([])), [json]);
  useEffect(() => {
    json<typeof health>('/api/health')
      .then((h) => (setHealth(h), setHealthErr('')))
      .catch((e) => setHealthErr((e as Error).message));
    refreshList();
  }, [json, refreshList]);

  const open = useCallback(async (id: string) => setCurrent(await json<Audit>(`/api/audits/${id}`)), [json]);
  useEffect(() => {
    if (params.audit) open(params.audit).catch(() => undefined);
    else setCurrent(null);
  }, [params.audit, params.view, open]);

  // Poll while the open audit runs.
  useEffect(() => {
    if (!current || !running(current)) return;
    const t = setInterval(async () => {
      try {
        const a = await json<Audit>(`/api/audits/${current.id}`);
        setCurrent(a);
        if (!running(a)) {
          announce(`Audit ${a.status}.`);
          refreshList();
        }
      } catch {
        /* keep polling */
      }
    }, 2000);
    return () => clearInterval(t);
  }, [current, json, announce, refreshList]);

  const start = async (opts: Partial<AuditOptions>) => {
    const a = await json<Audit>('/api/audits', { method: 'POST', body: JSON.stringify({ aoda: config.compliance.aoda, screenshots: true, ...opts }) });
    announce('Audit started.');
    setCurrent(a);
    navigate('auditor', { view, audit: a.id });
  };

  return (
    <>
      <ToolHeader
        title={current ? (running(current) ? 'Audit in progress' : siteName(current)) : view === 'history' ? 'Audit history' : TITLE}
        what={current ? `Audit of ${hostPath(current.startUrl)}` : view === 'history' ? 'Previous audits run by this service. Open one to see its results.' : WHAT}
        how="The service only reads pages. It never edits content, clicks buttons or submits forms. It sees only what its signed-in account can see."
        limits={LIMITS}
        actions={
          current ? (
            <button type="button" className="ap-btn ap-ghost" onClick={() => navigate('auditor', { view })}>
              {view === 'history' ? 'All audits' : 'New audit'}
            </button>
          ) : undefined
        }
      />
      <div className="ap-statusbar" role="status">
        <span className={`ap-status ${healthErr ? 'error' : health ? (health.signedInSession ? 'ok' : 'warn') : 'neutral'}`}>{healthErr ? 'Service unreachable' : health ? 'Service connected' : 'Checking service…'}</span>
        {health && <span className="ap-muted">{health.signedInSession ? 'SharePoint session available' : 'No SharePoint sign-in session'}</span>}
        <Disclosure summary="Connection details">
          <KeyValue
            items={[
              ['Service URL', <code key="u">{config.auditor.apiUrl}</code>],
              ['Engine', health?.engine ?? '–'],
              ['Authentication', health?.authMode === 'entra' ? 'Microsoft Entra ID' : (health?.authMode ?? '–')],
              ['Error', healthErr || 'None'],
            ]}
          />
        </Disclosure>
      </div>
      {healthErr && (
        <Notice kind="error" title="Cannot reach the auditing service.">
          Check that the service is running and that you are on the network. Technical details are under Connection details.
        </Notice>
      )}
      {health && !health.signedInSession && !current && (
        <Notice kind="warn" title="Private pages cannot be tested yet.">
          The service has no SharePoint sign-in session, so pages that need sign-in will be reported as “Not tested: no access”. An administrator needs to run the login step (docs/DEPLOYMENT.md).
        </Notice>
      )}
      {current ? (
        running(current) ? (
          <ProgressView audit={current} onCancel={() => json(`/api/audits/${current.id}/cancel`, { method: 'POST' }).then(() => open(current.id))} />
        ) : (
          <Results audit={current} history={list ?? []} onRescan={start} />
        )
      ) : view === 'history' ? (
        <History list={list} onOpen={(id) => navigate('auditor', { view: 'history', audit: id })} onNew={() => navigate('auditor', { view: 'new' })} />
      ) : (
        <NewAudit onStart={start} />
      )}
    </>
  );
}

/* ───────────────────────── Guided setup ───────────────────────── */

function NewAudit({ onStart }: { onStart: (o: Partial<AuditOptions>) => Promise<void> }) {
  const { siteUrl, config } = useApp();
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
  const [reflow, setReflow] = useState(config.compliance.wcagVersion !== '2.0');
  const [incremental, setIncremental] = useState(false);
  const [exclude, setExclude] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const list = urls.split(/\s+/).filter(Boolean);
  const bad = list.filter((u) => !/^https?:\/\/[^\s/]+/i.test(u));
  const urlError = bad.length ? `Not a full web address: ${bad.join(', ')}. Start with https://` : undefined;
  const checks = [links && 'links', keyboard && 'keyboard', resize && '200% zoom', reflow && 'reflow'].filter(Boolean);

  const submit = async () => {
    setErr('');
    setBusy(true);
    try {
      await onStart({ startUrls: list, scope, maxPages, maxDepth: depth, wcagVersion: wcag, level, checkLinks: links, checkExternalLinks: external, keyboard, textResize: resize, reflow, incremental, exclude: exclude.split(/\s+/).filter(Boolean) });
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <form
      className="ap-stack"
      style={{ maxWidth: 'var(--ap-readable)', gap: 'var(--ap-space-4)' }}
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      <ol className="ap-steps">
        <li className="ap-step">
          <span className="ap-stepnum" aria-hidden="true">1</span>
          <div className="ap-stack">
            <h3>What do you want to scan?</h3>
            <TextArea label="Page or site address" value={urls} onChange={setUrls} rows={2} hint="One address per line, e.g. https://yourtenant.sharepoint.com/sites/Finance/SitePages/Home.aspx" error={urlError} />
          </div>
        </li>
        <li className="ap-step">
          <span className="ap-stepnum" aria-hidden="true">2</span>
          <div className="ap-stack">
            <h3>How much of the site?</h3>
            <RadioGroup
              legend="Scope"
              hideLegend
              value={scope}
              onChange={setScope}
              variant="cards"
              options={[
                { value: 'page', label: 'Only these pages', description: 'Fastest. Scans exactly the addresses above.' },
                { value: 'site', label: 'Whole site', description: 'Finds pages from the site’s page library and its links.' },
              ]}
            />
            {scope === 'site' && (
              <div className="ap-row">
                <NumberField label="Maximum pages" value={maxPages} onChange={setMaxPages} min={1} max={500} width={96} hint="Larger sites take longer" />
                <NumberField label="Link depth" value={depth} onChange={setDepth} min={0} max={10} width={96} hint="Clicks away from the start page" />
              </div>
            )}
          </div>
        </li>
        <li className="ap-step">
          <span className="ap-stepnum" aria-hidden="true">3</span>
          <div className="ap-stack">
            <h3>Which standard?</h3>
            <div className="ap-row">
              <Select label="WCAG version" value={wcag} onChange={setWcag} options={[{ value: '2.0', label: 'WCAG 2.0 (AODA requirement)' }, { value: '2.1', label: 'WCAG 2.1' }, { value: '2.2', label: 'WCAG 2.2' }]} />
              <Select label="Level" value={level} onChange={setLevel} options={[{ value: 'A', label: 'Level A' }, { value: 'AA', label: 'Level AA (recommended)' }, { value: 'AAA', label: 'Level AAA' }]} />
            </div>
            <Disclosure summary="Advanced configuration">
              <div className="ap-stack">
                <fieldset className="ap-boxed">
                  <legend>Checks</legend>
                  <Checkbox label="Check links" checked={links} onChange={setLinks} hint="Finds broken and suspicious links" />
                  {links && <Checkbox label="Include links to other websites" checked={external} onChange={setExternal} />}
                  <Checkbox label="Keyboard focus order and visibility" checked={keyboard} onChange={setKeyboard} />
                  <Checkbox label="200% zoom (text clipping)" checked={resize} onChange={setResize} />
                  <Checkbox label="Reflow at 320px wide" checked={reflow} onChange={setReflow} hint="WCAG 2.1 and later" />
                  <Checkbox label="Incremental scan" checked={incremental} onChange={setIncremental} hint="Reuse results for pages that have not changed since the last audit" />
                </fieldset>
                {scope === 'site' && <TextArea label="Exclude addresses containing" value={exclude} onChange={setExclude} rows={2} hint="One pattern per line, e.g. /Archive/" />}
              </div>
            </Disclosure>
          </div>
        </li>
        <li className="ap-step">
          <span className="ap-stepnum" aria-hidden="true">4</span>
          <div className="ap-stack">
            <h3>Review and start</h3>
            <p className="ap-secondary-text" style={{ margin: 0 }}>
              {list.length ? (scope === 'site' ? `Up to ${maxPages} pages from ${hostPath(list[0])}` : `${list.length} page${list.length === 1 ? '' : 's'}`) : 'No address yet'}, checked against WCAG {wcag} Level {level}
              {checks.length ? `, including ${checks.join(', ')}` : ''}.
            </p>
            {err && (
              <Notice kind="error" title="The audit could not start.">
                {err}
              </Notice>
            )}
            <div>
              <button type="submit" className="ap-btn ap-large" disabled={!list.length || Boolean(urlError) || busy}>
                <Icon name="play" size="sm" /> {busy ? 'Starting…' : 'Start audit'}
              </button>
            </div>
          </div>
        </li>
      </ol>
    </form>
  );
}

/* ───────────────────────── Progress ───────────────────────── */

function ProgressView({ audit, onCancel }: { audit: Audit; onCancel: () => void }) {
  const [, tick] = useState(0);
  useEffect(() => {
    const t = setInterval(() => tick((n) => n + 1), 1000);
    return () => clearInterval(t);
  }, []);
  const p = audit.progress;
  const done = audit.pages ?? [];
  const issues = done.reduce((n, x) => n + x.failed, 0);
  const manual = done.reduce((n, x) => n + x.manual, 0);
  const known = Boolean(p && p.discovered > 0 && audit.status === 'running');
  return (
    <div className="ap-stack" style={{ gap: 'var(--ap-space-5)' }}>
      <div className="ap-panel ap-stack">
        <div className="ap-row center" style={{ justifyContent: 'space-between' }}>
          <div className="ap-stack tight" style={{ minWidth: 0 }}>
            <strong>{audit.status === 'queued' ? 'Waiting to start…' : p?.phase ? p.phase[0].toUpperCase() + p.phase.slice(1) : 'Scanning'}</strong>
            <span className="ap-muted ap-wrap-anywhere">{p?.current ? `Now: ${p.current}` : hostPath(audit.startUrl)}</span>
          </div>
          <button type="button" className="ap-btn ap-danger" onClick={onCancel}>
            <Icon name="stop" size="sm" /> Cancel audit
          </button>
        </div>
        <ProgressBar label="Pages scanned" value={known ? p!.scanned : undefined} max={known ? p!.discovered : undefined} />
        <p className="ap-muted" style={{ margin: 0 }}>
          {known ? 'The total grows as new pages are found, so the bar can move backwards.' : 'The number of pages is not known yet.'}
        </p>
        <Metrics
          label="Progress so far"
          items={[
            { label: 'Pages scanned', value: p?.scanned ?? 0, of: p?.discovered ? `${p.discovered} found` : undefined },
            { label: 'Failures so far', value: issues },
            { label: 'Manual reviews so far', value: manual },
            { label: 'Elapsed', value: elapsed(audit.startedAt ?? audit.createdAt) },
          ]}
        />
      </div>
      <Section title="Activity">
        {done.length === 0 ? (
          <p className="ap-muted">No pages finished yet.</p>
        ) : (
          <ol className="ap-log">
            {[...done]
              .reverse()
              .slice(0, 30)
              .map((x) => (
                <li key={x.id}>
                  <StatusBadge status={x.status === 'scanned' ? (x.failed ? 'failed' : 'info') : 'unable-to-test'}>{x.status === 'scanned' ? (x.failed ? `${x.failed} failed` : 'Scanned') : x.status === 'unauthorized' ? 'No access' : 'Error'}</StatusBadge>
                  <span className="ap-wrap-anywhere">{x.title || x.url}</span>
                </li>
              ))}
          </ol>
        )}
      </Section>
    </div>
  );
}

/* ───────────────────────── History ───────────────────────── */

function History({ list, onOpen, onNew }: { list: Audit[] | null; onOpen: (id: string) => void; onNew: () => void }) {
  if (!list) return <p className="ap-muted">Loading…</p>;
  if (!list.length)
    return (
      <div className="ap-panel">
        <EmptyState
          icon="history"
          title="No audits yet"
          actions={
            <button type="button" className="ap-btn" onClick={onNew}>
              Start an audit
            </button>
          }
        >
          Audits you run appear here so you can compare results over time.
        </EmptyState>
      </div>
    );
  return (
    <div className="ap-table-wrap ap-panel flush">
      <table className="ap-data">
        <caption className="ap-sr">Previous audits, newest first</caption>
        <thead>
          <tr>
            <th scope="col">Site</th>
            <th scope="col">Date</th>
            <th scope="col">Status</th>
            <th scope="col" className="num">Pages</th>
            <th scope="col" className="num">Failed</th>
            <th scope="col" className="num">Manual review</th>
            <th scope="col" className="num">Broken links</th>
            <th scope="col">Requested by</th>
          </tr>
        </thead>
        <tbody>
          {list.map((a) => (
            <tr key={a.id}>
              <td className="ap-wrap-anywhere">
                <button type="button" className="ap-linkbtn" onClick={() => onOpen(a.id)}>
                  {hostPath(a.startUrl)}
                </button>
              </td>
              <td>{fmtDate(a.createdAt)}</td>
              <td>
                <StatusBadge status={a.status === 'completed' ? 'info' : a.status === 'failed' ? 'failed' : 'not-scanned'}>{a.status[0].toUpperCase() + a.status.slice(1)}</StatusBadge>
              </td>
              <td className="num">{a.summary?.pagesScanned ?? '–'}</td>
              <td className="num">{a.summary?.failed ?? '–'}</td>
              <td className="num">{a.summary?.manualReview ?? '–'}</td>
              <td className="num">{a.summary?.brokenLinks ?? '–'}</td>
              <td>{a.requestedBy ?? '–'}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/* ───────────────────────── Results dashboard ───────────────────────── */

function Results({ audit, history, onRescan }: { audit: Audit; history: Audit[]; onRescan: (o: Partial<AuditOptions>) => Promise<void> }) {
  const { call, json } = useApi();
  const { navigate, announce } = useApp();
  const evidence = useEvidence(audit.id);
  const [findings, setFindings] = useState<AuditFinding[] | null>(null);
  const [links, setLinks] = useState<LinkRow[]>([]);
  const [tab, setTab] = useState('overview');
  const [inspect, setInspect] = useState<{ pageId?: string; fingerprint?: string }>({});
  const [err, setErr] = useState('');
  const s = audit.summary;

  useEffect(() => {
    setFindings(null);
    json<AuditFinding[]>(`/api/audits/${audit.id}/findings`)
      .then(setFindings)
      .catch((e) => (setErr((e as Error).message), setFindings([])));
    json<LinkRow[]>(`/api/audits/${audit.id}/links`)
      .then(setLinks)
      .catch(() => setLinks([]));
  }, [audit.id, json]);

  const exportFile = async (fmt: string, audience?: string) => {
    try {
      const r = await call(`/api/audits/${audit.id}/report.${fmt}${audience ? `?audience=${audience}` : ''}`);
      download(`accesspoint-${audit.createdAt.slice(0, 10)}${audience ? '-' + audience : ''}.${fmt}`, await r.blob());
      announce('Download started.');
    } catch (e) {
      setErr((e as Error).message);
    }
  };
  const rescan = (url?: string) => onRescan(url ? { ...audit.options, startUrls: [url], scope: 'page' } : audit.options).catch((e) => setErr((e as Error).message));
  const openInspector = (pageId: string, fingerprint: string) => {
    setInspect({ pageId, fingerprint });
    setTab('inspector');
  };

  if (!s)
    return (
      <Notice
        kind={audit.status === 'failed' ? 'error' : 'warn'}
        title={audit.status === 'failed' ? 'The audit failed.' : audit.status === 'cancelled' ? 'The audit was cancelled.' : 'No results.'}
        actions={
          <button type="button" className="ap-btn ap-secondary ap-small" onClick={() => rescan()}>
            Run again
          </button>
        }
      >
        {audit.error ?? 'No results were saved.'}
      </Notice>
    );

  const pages = audit.pages ?? [];
  const broken = links.filter((l) => !['ok', 'redirect'].includes(l.outcome));
  const all = findings ?? [];
  const failedCount = all.filter((f) => f.status === 'failed').length;
  const manualCount = all.filter((f) => f.status === 'manual-review').length;
  const loading = <p className="ap-muted">Loading…</p>;

  return (
    <div className="ap-stack" style={{ gap: 'var(--ap-space-5)' }}>
      <div className="ap-row center" style={{ justifyContent: 'space-between' }}>
        <span className="ap-muted ap-wrap-anywhere">
          {fmtDate(audit.finishedAt ?? audit.createdAt)} · WCAG {audit.options.wcagVersion} {audit.options.level}
          {audit.options.aoda ? ' (AODA)' : ''} · {audit.options.scope === 'site' ? 'Whole site' : 'Selected pages'}
          {audit.requestedBy ? ` · ${audit.requestedBy}` : ''}
        </span>
        <div className="ap-actions">
          <button type="button" className="ap-btn ap-secondary" onClick={() => rescan()}>
            <Icon name="refresh" size="sm" /> Rescan
          </button>
          <Menu
            label="Export"
            icon="download"
            primary
            items={[
              { label: 'Executive summary', description: 'HTML, for managers', onSelect: () => exportFile('html', 'executive') },
              { label: 'Remediation report', description: 'HTML, for content owners', onSelect: () => exportFile('html', 'remediation') },
              { label: 'Technical report', description: 'HTML with screenshots and calculations', onSelect: () => exportFile('html', 'technical') },
              { label: 'Excel checklist', description: 'XLSX with manual-review columns', onSelect: () => exportFile('xlsx') },
              { label: 'CSV', description: 'One row per finding', onSelect: () => exportFile('csv') },
              { label: 'JSON', description: 'Complete machine-readable data', onSelect: () => exportFile('json') },
            ]}
          />
        </div>
      </div>
      {audit.status === 'cancelled' && <Notice kind="warn">This audit was cancelled. Results cover only the pages scanned before cancelling.</Notice>}
      {err && <Notice kind="error">{err}</Notice>}

      <Tabs
        label="Audit results"
        active={tab}
        onChange={setTab}
        tabs={[
          { id: 'overview', label: 'Overview', content: () => <Overview audit={audit} findings={findings} history={history} onTab={setTab} /> },
          { id: 'checklist', label: 'Checklist', content: () => <CriteriaChecklist audit={audit} findings={all} /> },
          { id: 'issues', label: 'Issues', count: findings ? failedCount : undefined, content: () => (findings ? <IssuesExplorer findings={all} evidence={evidence} initialStatus="actionable" onOpenInspector={openInspector} onRescanPage={rescan} /> : loading) },
          { id: 'manual', label: 'Manual reviews', count: findings ? manualCount : undefined, content: () => (findings ? <IssuesExplorer findings={all} evidence={evidence} initialStatus="manual-review" onOpenInspector={openInspector} onRescanPage={rescan} /> : loading) },
          { id: 'pages', label: 'Pages', count: pages.length, content: () => <Pages audit={audit} onInspect={(id) => (setInspect({ pageId: id }), setTab('inspector'))} onRescan={rescan} /> },
          { id: 'inspector', label: 'Visual Inspector', content: () => <Inspector pages={pages} findings={all} evidence={evidence} pageId={inspect.pageId} focusFingerprint={inspect.fingerprint} /> },
          { id: 'links', label: 'Broken links', count: broken.length, content: () => <Links links={links} checked={audit.options.checkLinks} /> },
          {
            id: 'details',
            label: 'Details',
            content: () => (
              <div className="ap-stack">
                <Notice kind="warn">{s.disclaimer}</Notice>
                <KeyValue
                  items={[
                    ['Audit ID', <code key="i">{audit.id}</code>],
                    ['Start address', <span key="u" className="ap-wrap-anywhere">{audit.startUrl}</span>],
                    ['Started', fmtDate(audit.startedAt)],
                    ['Finished', fmtDate(audit.finishedAt)],
                    ['Duration', elapsed(audit.startedAt, audit.finishedAt)],
                    ['Engine', s.engine],
                    ['Standard', `WCAG ${audit.options.wcagVersion} Level ${audit.options.level}${audit.options.aoda ? ', AODA' : ''}`],
                    ['Pages', `${s.pagesScanned} scanned of ${s.pagesDiscovered} discovered; ${s.pagesUnauthorized} without access; ${s.pagesErrored} errors${s.pagesNotScannedLimit ? `; ${s.pagesNotScannedLimit} over the page limit` : ''}`],
                    ['Checks', [audit.options.checkLinks && 'links', audit.options.checkExternalLinks && 'external links', audit.options.keyboard && 'keyboard', audit.options.textResize && '200% zoom', audit.options.reflow && '320px reflow', audit.options.incremental && 'incremental'].filter(Boolean).join(', ') || 'Rules only'],
                    ['Documents linked', `${s.documentsFound} (PDF and Office files need their own check)`],
                  ]}
                />
                <div>
                  <button type="button" className="ap-btn ap-secondary" onClick={() => navigate('checklist')}>
                    Record manual results in the Compliance Checklist
                  </button>
                </div>
              </div>
            ),
          },
        ]}
      />
    </div>
  );
}

function Overview({ audit, findings, history, onTab }: { audit: Audit; findings: AuditFinding[] | null; history: Audit[]; onTab: (t: string) => void }) {
  const s = audit.summary!;
  const pages = audit.pages ?? [];
  const failed = (findings ?? []).filter((f) => f.status === 'failed' && f.level === 'requirement');
  const passedRules = s.automatedRulesPassed;
  const failedRules = s.automatedRulesFailed;
  const byPrinciple = PRINCIPLES.map((p) => ({ key: p, label: p, value: failed.filter((f) => principleOf(f) === p).length }));
  const topCriteria = s.criteria
    .filter((c) => c.status === 'failed')
    .sort((a, b) => b.findings - a.findings)
    .slice(0, 6);
  const worstPages = [...pages]
    .filter((p) => p.failed > 0)
    .sort((a, b) => b.failed - a.failed)
    .slice(0, 6);
  const trend = history
    .filter((h) => h.startUrl === audit.startUrl && h.summary && h.status === 'completed')
    .slice(0, 6)
    .reverse();
  const more = (tab: string, label: string) => (
    <button type="button" className="ap-btn ap-ghost ap-small" onClick={() => onTab(tab)}>
      {label} <Icon name="arrowRight" size="sm" />
    </button>
  );

  return (
    <div className="ap-stack" style={{ gap: 'var(--ap-space-6)' }}>
      <Metrics
        label="Audit summary"
        items={[
          { label: 'Pages scanned', value: s.pagesScanned, of: s.pagesDiscovered, note: s.pagesUnauthorized ? `${s.pagesUnauthorized} without access` : 'of pages discovered' },
          { label: 'Failed checks', value: s.failed, tone: s.failed ? 'error' : undefined, note: `${s.recommendations} recommendation${s.recommendations === 1 ? '' : 's'}` },
          { label: 'Manual reviews', value: s.manualReview, tone: s.manualReview ? 'warn' : undefined, note: 'Need a person to check' },
          { label: 'Broken links', value: s.brokenLinks, of: s.linksChecked || undefined, note: s.linksNeedingReview ? `${s.linksNeedingReview} to verify` : 'of links checked' },
          {
            label: 'Automated rules passed',
            value: s.automatedRulePassRate === null ? 'n/a' : `${s.automatedRulePassRate}%`,
            note: passedRules !== undefined && failedRules !== undefined ? `${passedRules} of ${passedRules + failedRules} rule checks. Not a compliance score.` : 'Not a compliance score',
          },
        ]}
      />

      <div className="ap-two">
        <Section title="Test coverage" description="What happened to each discovered page.">
          <StackedBar
            label="Pages by outcome"
            segments={[
              { label: 'Scanned', value: s.pagesScanned, tone: 'ok' },
              { label: 'No access', value: s.pagesUnauthorized, tone: 'warn' },
              { label: 'Error', value: s.pagesErrored, tone: 'fail' },
              { label: 'Over the page limit', value: s.pagesNotScannedLimit ?? 0, tone: 'neutral' },
            ]}
          />
        </Section>
        <Section title="Failures by severity" description="Requirement failures only.">
          <StackedBar label="Failures by severity" segments={SEVERITIES.map((k) => ({ label: k[0].toUpperCase() + k.slice(1), value: s.bySeverity[k] ?? 0, tone: k }))} />
        </Section>
      </div>

      <div className="ap-two">
        <Section title="Most frequent failed criteria" actions={more('checklist', 'Checklist')}>
          {topCriteria.length ? <HBars label="Failures per success criterion" tone="error" rows={topCriteria.map((c) => ({ key: c.id, label: `${c.id} ${c.name}`, value: c.findings }))} /> : <p className="ap-muted">No automated failures against a success criterion.</p>}
        </Section>
        <Section title="Pages with the most failures" actions={more('pages', 'All pages')}>
          {worstPages.length ? <HBars label="Failures per page" tone="error" rows={worstPages.map((p) => ({ key: p.id, label: p.title || hostPath(p.url), value: p.failed }))} /> : <p className="ap-muted">No page has automated failures.</p>}
        </Section>
      </div>

      <div className="ap-two">
        <Section title="Failures by WCAG principle">{findings ? <HBars label="Requirement failures per WCAG principle" tone="error" rows={byPrinciple} /> : <p className="ap-muted">Loading…</p>}</Section>
        <Section title="Change over time" description={trend.length > 1 ? 'Completed audits of the same start address.' : undefined}>
          {s.comparison && (
            <p style={{ margin: '0 0 var(--ap-space-3)' }}>
              Since {new Date(s.comparison.previousDate).toLocaleDateString()}: <strong>{s.comparison.newIssues.length}</strong> new, <strong>{s.comparison.resolvedIssues.length}</strong> resolved, {s.comparison.persistentIssues} unchanged. {s.comparison.changedPages.length} page(s) changed.
            </p>
          )}
          {trend.length > 1 ? <HBars label="Failed checks per audit" tone="accent" rows={trend.map((h) => ({ key: h.id, label: fmtDate(h.createdAt), value: h.summary!.failed }))} /> : <p className="ap-muted">Run this audit again later to see a trend.</p>}
        </Section>
      </div>

      {s.rootCauses?.length > 0 && (
        <Section title="Likely shared causes" description="Fix once, fix everywhere: the same rule failing in the same place on several pages.">
          <ul className="ap-findings">
            {s.rootCauses.slice(0, 8).map((r) => (
              <li key={r.key} className="ap-finding">
                <div className="ap-stack tight" style={{ padding: 'var(--ap-space-3) var(--ap-space-4)' }}>
                  <strong className="ap-wrap-anywhere">{r.message}</strong>
                  <span className="ap-muted">
                    {r.pages} page{r.pages === 1 ? '' : 's'}, {r.elements} element{r.elements === 1 ? '' : 's'}
                    {r.webPart ? ` · ${r.webPart}` : ''}
                    {r.wcag.length ? ` · ${r.wcag.map(criterionLabel).join(', ')}` : ''}
                  </span>
                  <span>
                    {r.likelyCause} {r.recommendation}
                  </span>
                </div>
              </li>
            ))}
          </ul>
        </Section>
      )}
    </div>
  );
}

function CriteriaChecklist({ audit, findings }: { audit: Audit; findings: AuditFinding[] }) {
  const s = audit.summary!;
  const list = useMemo(() => criteriaFor(audit.options.wcagVersion, audit.options.level, { aoda: audit.options.aoda }), [audit.options]);
  const byId = new Map(s.criteria.map((c) => [c.id, c]));
  const manualCount = (id: string) => findings.filter((f) => f.status === 'manual-review' && f.wcag.includes(id)).length;
  return (
    <div className="ap-stack" style={{ gap: 'var(--ap-space-5)' }}>
      <p className="ap-secondary-text" style={{ margin: 0 }}>
        Every WCAG {audit.options.wcagVersion} Level {audit.options.level} success criterion. “No automated issues” means the automated checks found nothing, not that the criterion passes. Only a person can confirm that.
      </p>
      {PRINCIPLES.map((p) => {
        const rows = list.filter((c) => c.principle === p);
        return (
          <Section key={p} title={p} description={`${rows.filter((c) => byId.get(c.id)?.status === 'failed').length} failed · ${rows.length} criteria`}>
            <div className="ap-table-wrap ap-panel flush">
              <table className="ap-data">
                <caption className="ap-sr">{p}: success criteria and automated outcome</caption>
                <thead>
                  <tr>
                    <th scope="col">Criterion</th>
                    <th scope="col">Level</th>
                    <th scope="col">Automated outcome</th>
                    <th scope="col" className="num">Findings</th>
                    <th scope="col">Automatable</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((c) => {
                    const r = byId.get(c.id);
                    const m = manualCount(c.id);
                    return (
                      <tr key={c.id}>
                        <th scope="row">
                          <a href={c.url} target="_blank" rel="noreferrer noopener">
                            {c.id} {c.name}
                            <span className="ap-sr"> (opens in a new tab)</span>
                          </a>
                          {c.aoda && <div className="ap-muted" style={{ fontWeight: 400 }}>{c.aoda}</div>}
                        </th>
                        <td>{c.level}</td>
                        <td>
                          {r?.status === 'failed' ? <StatusBadge status="failed" /> : r?.status === 'manual-review' || m || c.automation === 'manual' ? <StatusBadge status="manual-review" /> : <StatusBadge status="info">No automated issues</StatusBadge>}
                        </td>
                        <td className="num">{r?.findings ?? (m || '–')}</td>
                        <td>{c.automation === 'full' ? 'Mostly' : c.automation === 'partial' ? 'Partly' : 'No, manual only'}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </Section>
        );
      })}
    </div>
  );
}

function Pages({ audit, onInspect, onRescan }: { audit: Audit; onInspect: (id: string) => void; onRescan: (url: string) => void }) {
  const pages = audit.pages ?? [];
  if (!pages.length) return <p className="ap-muted">No pages.</p>;
  return (
    <div className="ap-table-wrap ap-panel flush">
      <table className="ap-data">
        <caption className="ap-sr">Pages in this audit</caption>
        <thead>
          <tr>
            <th scope="col">Page</th>
            <th scope="col">Outcome</th>
            <th scope="col" className="num">Failed</th>
            <th scope="col" className="num">Manual review</th>
            <th scope="col">
              <span className="ap-sr">Actions</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {pages.map((p) => (
            <tr key={p.id}>
              <td>
                <div style={{ fontWeight: 500 }}>{p.title || 'Untitled page'}</div>
                <a className="ap-muted ap-wrap-anywhere" href={p.url} target="_blank" rel="noreferrer noopener">
                  {hostPath(p.url)}
                  <span className="ap-sr"> (opens in a new tab)</span>
                </a>
              </td>
              <td>
                {p.status === 'scanned' ? (
                  <StatusBadge status="info">Scanned</StatusBadge>
                ) : (
                  <StatusBadge status={p.status === 'unauthorized' ? 'not-scanned' : 'unable-to-test'}>{p.status === 'unauthorized' ? 'Not tested: no access' : `Error${p.error ? `: ${p.error}` : ''}`}</StatusBadge>
                )}
              </td>
              <td className="num">{p.status === 'scanned' ? p.failed : '–'}</td>
              <td className="num">{p.status === 'scanned' ? p.manual : '–'}</td>
              <td>
                <div className="ap-row tight" style={{ flexWrap: 'nowrap', justifyContent: 'flex-end' }}>
                  {p.status === 'scanned' && (
                    <button type="button" className="ap-btn ap-ghost ap-small" onClick={() => onInspect(p.id)}>
                      <Icon name="eye" size="sm" /> Inspect<span className="ap-sr"> {p.title || p.url}</span>
                    </button>
                  )}
                  <button type="button" className="ap-btn ap-ghost ap-small" onClick={() => onRescan(p.url)}>
                    <Icon name="refresh" size="sm" /> Rescan<span className="ap-sr"> {p.title || p.url}</span>
                  </button>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Links({ links, checked }: { links: LinkRow[]; checked: boolean }) {
  const [all, setAll] = useState(false);
  if (!checked) return <p className="ap-muted">Link checking was turned off for this audit.</p>;
  const problem = (l: LinkRow) => !['ok', 'redirect'].includes(l.outcome);
  const rows = all ? links : links.filter(problem);
  return (
    <div className="ap-stack">
      <div className="ap-row center" style={{ justifyContent: 'space-between' }}>
        <span className="ap-muted">
          {links.filter((l) => l.confirmedBroken).length} confirmed broken · {links.filter((l) => !l.confirmedBroken && problem(l)).length} to verify · {links.length} checked
        </span>
        <Checkbox label="Show working links too" checked={all} onChange={setAll} />
      </div>
      {rows.length === 0 ? (
        <div className="ap-panel">
          <EmptyState icon="check" title="No link problems found">
            Every checked link responded. Links behind sign-in or on other sites may still need a manual check.
          </EmptyState>
        </div>
      ) : (
        <div className="ap-table-wrap ap-panel flush">
          <table className="ap-data">
            <caption className="ap-sr">Checked links</caption>
            <thead>
              <tr>
                <th scope="col">Link</th>
                <th scope="col">Result</th>
                <th scope="col" className="num">HTTP</th>
                <th scope="col">Found on</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((l) => (
                <tr key={l.url}>
                  <td className="ap-wrap-anywhere">
                    <div>{l.text || <span className="ap-muted">No link text</span>}</div>
                    <code>{l.url}</code>
                  </td>
                  <td>
                    <StatusBadge status={l.confirmedBroken ? 'failed' : problem(l) ? 'manual-review' : 'info'}>{l.label}</StatusBadge>
                  </td>
                  <td className="num">{l.status ?? '–'}</td>
                  <td>
                    {l.sourcePages.length} page{l.sourcePages.length === 1 ? '' : 's'}
                    <div className="ap-muted ap-wrap-anywhere">{hostPath(l.sourcePages[0] ?? '')}</div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
