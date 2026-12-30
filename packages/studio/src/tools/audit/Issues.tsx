/** Issues explorer: searchable, filterable, groupable list with a detail panel (no navigation away). */
import { useEffect, useMemo, useRef, useState } from 'react';
import { useApp } from '../../config';
import { Icon } from '../../icons';
import { CodeBlock, Disclosure, EmptyState, KeyValue } from '../../ui';
import { FindingBadge, SEVERITIES, ScreenshotCrop, criterionLabel, principleOf, usePromise, whyItMatters, type AuditFinding, type useEvidence } from './shared';

type GroupBy = 'none' | 'page' | 'criterion' | 'severity' | 'component' | 'rule';
type Evidence = ReturnType<typeof useEvidence>;

export function IssuesExplorer({
  findings,
  evidence,
  initialStatus = 'actionable',
  onOpenInspector,
  onRescanPage,
}: {
  findings: AuditFinding[];
  evidence: Evidence;
  initialStatus?: 'actionable' | 'failed' | 'manual-review' | 'all';
  onOpenInspector: (pageId: string, fingerprint: string) => void;
  onRescanPage: (url: string) => void;
}) {
  const [q, setQ] = useState('');
  const [status, setStatus] = useState(initialStatus);
  const [severity, setSeverity] = useState('all');
  const [criterion, setCriterion] = useState('all');
  const [page, setPage] = useState('all');
  const [groupBy, setGroupBy] = useState<GroupBy>('none');
  const [selected, setSelected] = useState<string | null>(null);

  const criteria = useMemo(() => [...new Set(findings.flatMap((f) => f.wcag))].sort((a, b) => a.localeCompare(b, undefined, { numeric: true })), [findings]);
  const pages = useMemo(() => [...new Map(findings.map((f) => [f.pageId, f.pageTitle || f.pageUrl])).entries()], [findings]);

  const filtered = useMemo(() => {
    const terms = q.toLowerCase().split(/\s+/).filter(Boolean);
    const sevRank: Record<string, number> = { critical: 0, serious: 1, moderate: 2, minor: 3 };
    const stRank: Record<string, number> = { failed: 0, 'manual-review': 1, 'unable-to-test': 2 };
    return findings
      .filter((f) => (status === 'all' ? true : status === 'actionable' ? f.status === 'failed' : f.status === status))
      .filter((f) => severity === 'all' || f.severity === severity)
      .filter((f) => criterion === 'all' || f.wcag.includes(criterion))
      .filter((f) => page === 'all' || f.pageId === page)
      .filter((f) => !terms.length || terms.every((t) => `${f.message} ${f.ruleId} ${f.wcag.join(' ')} ${f.webPart ?? ''} ${f.pageTitle} ${f.selector ?? ''}`.toLowerCase().includes(t)))
      .sort((a, b) => (stRank[a.status] ?? 3) - (stRank[b.status] ?? 3) || (a.level === b.level ? 0 : a.level === 'requirement' ? -1 : 1) || sevRank[a.severity] - sevRank[b.severity]);
  }, [findings, q, status, severity, criterion, page]);

  const groups = useMemo(() => {
    if (groupBy === 'none') return [{ key: 'all', label: '', items: filtered }];
    const keyOf = (f: AuditFinding): string =>
      groupBy === 'page' ? f.pageTitle || f.pageUrl : groupBy === 'criterion' ? (f.wcag[0] ? criterionLabel(f.wcag[0]) : 'Not mapped to WCAG') : groupBy === 'severity' ? f.severity : groupBy === 'component' ? f.webPart || 'Page content' : f.ruleId.replace(/^axe:/, '');
    const m = new Map<string, AuditFinding[]>();
    for (const f of filtered) m.set(keyOf(f), [...(m.get(keyOf(f)) ?? []), f]);
    return [...m.entries()].sort((a, b) => b[1].length - a[1].length).map(([key, items]) => ({ key, label: key, items }));
  }, [filtered, groupBy]);

  useEffect(() => {
    if (selected && !filtered.some((f) => f.fingerprint === selected)) setSelected(null);
  }, [filtered, selected]);
  const current = filtered.find((f) => f.fingerprint === selected) ?? null;
  const detailRef = useRef<HTMLDivElement>(null);
  // In the stacked (narrow) layout the detail sits below the list: bring it into view and move focus to it.
  useEffect(() => {
    const el = detailRef.current;
    if (!selected || !el) return;
    const r = el.getBoundingClientRect();
    if (r.top > window.innerHeight - 80 || r.bottom < 0) {
      el.scrollIntoView({ block: 'start', behavior: 'smooth' });
      el.querySelector<HTMLElement>('#ap-issue-title')?.focus({ preventScroll: true });
    }
  }, [selected]);

  return (
    <div>
      <div className="ap-filters" role="search" aria-label="Filter issues">
        <div className="ap-field grow">
          <label htmlFor="ap-issue-q">Search</label>
          <input id="ap-issue-q" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Text, rule, selector or web part" />
        </div>
        <Filter label="Status" value={status} onChange={(v) => setStatus(v as typeof status)} options={[['actionable', 'Failed'], ['manual-review', 'Manual review'], ['unable-to-test', 'Unable to test'], ['all', 'All results']]} />
        <Filter label="Severity" value={severity} onChange={setSeverity} options={[['all', 'All severities'], ...SEVERITIES.map((s) => [s, s[0].toUpperCase() + s.slice(1)] as [string, string])]} />
        <Filter label="WCAG criterion" value={criterion} onChange={setCriterion} options={[['all', 'All criteria'], ...criteria.map((c) => [c, criterionLabel(c)] as [string, string])]} />
        {pages.length > 1 && <Filter label="Page" value={page} onChange={setPage} options={[['all', 'All pages'], ...pages.map(([id, t]) => [id, t] as [string, string])]} />}
        <Filter label="Group by" value={groupBy} onChange={(v) => setGroupBy(v as GroupBy)} options={[['none', 'No grouping'], ['page', 'Page'], ['criterion', 'Success criterion'], ['severity', 'Severity'], ['component', 'Component'], ['rule', 'Rule (root cause)']]} />
      </div>
      <p className="ap-muted" role="status" style={{ marginBottom: 'var(--ap-space-3)' }}>
        {filtered.length} result{filtered.length === 1 ? '' : 's'}
      </p>
      {filtered.length === 0 ? (
        <div className="ap-panel">
          <EmptyState icon="check" title="Nothing matches these filters">
            Change the filters above. An empty list is not proof of accessibility. Manual review is still required.
          </EmptyState>
        </div>
      ) : (
        <div className="ap-explorer">
          <ul className="ap-issuelist" aria-label="Issues">
            {groups.map((g) => (
              <li key={g.key}>
                {g.label && (
                  <div className="ap-grouphead">
                    <span style={{ textTransform: groupBy === 'severity' ? 'capitalize' : undefined }}>{g.label}</span>
                    <span>{g.items.length}</span>
                  </div>
                )}
                <ul style={{ listStyle: 'none', padding: 0, margin: 0 }}>
                  {g.items.slice(0, 300).map((f) => (
                    <li key={f.fingerprint + f.pageId} style={{ borderTop: '1px solid var(--ap-border)', margin: 0 }}>
                      <button type="button" className="ap-issue" aria-pressed={f.fingerprint === selected} onClick={() => setSelected(f.fingerprint === selected ? null : f.fingerprint)}>
                        <span className="t">{f.message}</span>
                        <span className="m">
                          <FindingBadge f={f} />
                          <span className={`ap-sev ${f.severity}`}>{f.severity}</span>
                          {f.wcag[0] && <span>WCAG {f.wcag.join(', ')}</span>}
                          {groupBy !== 'page' && pages.length > 1 && <span>{f.pageTitle || f.pageUrl}</span>}
                          {f.webPart && <span>{f.webPart}</span>}
                        </span>
                      </button>
                    </li>
                  ))}
                  {g.items.length > 300 && <li className="ap-muted" style={{ padding: 12 }}>Showing the first 300. Narrow the filters to see more.</li>}
                </ul>
              </li>
            ))}
          </ul>
          <div className="ap-detail" ref={detailRef}>
            {current ? (
              <IssueDetail finding={current} all={findings} evidence={evidence} onOpenInspector={onOpenInspector} onRescanPage={onRescanPage} onClose={() => setSelected(null)} />
            ) : (
              <div className="ap-panel">
                <EmptyState icon="search" title="Select an issue">
                  Choose an issue from the list to see the evidence, why it matters and how to fix it.
                </EmptyState>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function Filter({ label, value, onChange, options }: { label: string; value: string; onChange: (v: string) => void; options: [string, string][] }) {
  const id = `ap-f-${label.replace(/\W+/g, '-').toLowerCase()}`;
  return (
    <div className="ap-field">
      <label htmlFor={id}>{label}</label>
      <select id={id} value={value} onChange={(e) => onChange(e.target.value)}>
        {options.map(([v, l]) => (
          <option key={v} value={v}>
            {l}
          </option>
        ))}
      </select>
    </div>
  );
}

type ContrastEv = {
  foreground: { hex: string; luminance: number };
  background: { hex: string; luminance: number };
  ratioDisplay: string;
  required: number;
  fontSizePx: number;
  fontSizePt: number;
  fontWeight: number;
  kind: string;
  formula: string;
};

export function IssueDetail({
  finding: f,
  all,
  evidence,
  onOpenInspector,
  onRescanPage,
  onClose,
}: {
  finding: AuditFinding;
  all: AuditFinding[];
  evidence: Evidence;
  onOpenInspector?: (pageId: string, fingerprint: string) => void;
  onRescanPage?: (url: string) => void;
  onClose?: () => void;
}) {
  const { navigate } = useApp();
  const pageP = useMemo(() => evidence.page(f.pageId), [evidence, f.pageId]);
  const page = usePromise(pageP);
  const shot = page.value?.shots.full;
  const imgP = useMemo(() => (shot ? evidence.image(shot) : null), [evidence, shot]);
  const img = usePromise(imgP);
  const sameRule = all.filter((x) => x.ruleId === f.ruleId && x.status === f.status);
  const pagesWithRule = new Set(sameRule.map((x) => x.pageId)).size;
  const ev = f.ruleId === 'contrast' && f.evidence && 'foreground' in f.evidence ? (f.evidence as unknown as ContrastEv) : null;
  const tested = f.ruleId === 'contrast' ? 'Text colour contrast, calculated from the rendered page (AccessPoint contrast engine).' : f.ruleId.startsWith('axe:') ? `Automated rule “${f.ruleId.slice(4)}” (axe-core).` : `AccessPoint check “${f.ruleId}”.`;
  const helpUrl = f.suggestion && /^https?:/.test(f.suggestion) ? f.suggestion : null;

  return (
    <article className="ap-panel ap-stack" aria-labelledby="ap-issue-title" style={{ gap: 'var(--ap-space-5)' }}>
      <div className="ap-stack tight">
        <div className="ap-row center" style={{ justifyContent: 'space-between', flexWrap: 'nowrap', alignItems: 'flex-start' }}>
          <div className="ap-row tight center">
            <FindingBadge f={f} />
            <span className={`ap-sev ${f.severity}`}>{f.severity}</span>
            <span className="ap-muted">{f.certainty === 'confirmed' ? 'Confirmed' : 'Suspected, verify manually'}</span>
          </div>
          {onClose && (
            <button type="button" className="ap-iconbtn" aria-label="Close details" onClick={onClose}>
              <Icon name="close" />
            </button>
          )}
        </div>
        <h4 id="ap-issue-title" className="ap-wrap-anywhere" tabIndex={-1}>
          {f.message}
        </h4>
        <span className="ap-muted ap-wrap-anywhere">
          {f.pageTitle || f.pageUrl}
          {f.webPart ? ` · ${f.webPart}` : ''} · {f.wcag.length ? f.wcag.map(criterionLabel).join(', ') : 'Not mapped to a WCAG criterion'} · {principleOf(f)}
        </span>
      </div>

      <div className="ap-evidence">
        <section>
          <h5>1. What was tested</h5>
          <p style={{ margin: 0 }}>{tested}</p>
        </section>
        <section className="ap-stack tight">
          <h5>2. What was observed</h5>
          {ev ? (
            <>
              <div className="ap-measure">
                <div>
                  <div className="k">Measured</div>
                  <div className="v" style={{ color: 'var(--ap-error)' }}>
                    {ev.ratioDisplay}
                  </div>
                </div>
                <div>
                  <div className="k">Required</div>
                  <div className="v">{ev.required}:1</div>
                </div>
                <div>
                  <div className="k">Text</div>
                  <div className="v" style={{ fontSize: 'var(--ap-fs-md)' }}>
                    <span className="ap-chip" style={{ background: ev.foreground.hex }} aria-hidden="true" /> {ev.foreground.hex}
                  </div>
                </div>
                <div>
                  <div className="k">Background</div>
                  <div className="v" style={{ fontSize: 'var(--ap-fs-md)' }}>
                    <span className="ap-chip" style={{ background: ev.background.hex }} aria-hidden="true" /> {ev.background.hex}
                  </div>
                </div>
              </div>
              <p className="ap-muted" style={{ margin: 0 }}>
                {ev.fontSizePx}px ({Number(ev.fontSizePt).toFixed(1)}pt), weight {ev.fontWeight}: {ev.kind.replace('-', ' ')}.
              </p>
            </>
          ) : f.html || f.selector ? (
            <div className="ap-stack tight">
              <span className="ap-muted">Affected element{f.webPart ? ` in ${f.webPart}` : ''}:</span>
              <code className="ap-wrap-anywhere" style={{ display: 'block', padding: '6px 8px' }}>
                {(f.html ?? f.selector ?? '').slice(0, 300)}
                {(f.html ?? '').length > 300 ? '…' : ''}
              </code>
            </div>
          ) : (
            <p style={{ margin: 0 }}>Applies to the page as a whole.</p>
          )}
          {f.box && f.box.width > 0 && img.value && page.value ? (
            <ScreenshotCrop src={img.value} box={f.box} pageWidth={page.value.viewport.width} label={`Screenshot of the affected area on ${f.pageTitle || 'the page'}, outlined in red.`} />
          ) : f.box && (page.loading || img.loading) ? (
            <p className="ap-muted">Loading screenshot…</p>
          ) : null}
          <p className="ap-muted" style={{ margin: 0 }}>
            This rule {f.status === 'failed' ? 'fails' : 'is flagged'} {sameRule.length} time{sameRule.length === 1 ? '' : 's'} across {pagesWithRule} page{pagesWithRule === 1 ? '' : 's'}.
          </p>
        </section>
        <section>
          <h5>3. Why it matters</h5>
          <p style={{ margin: 0 }}>{whyItMatters(f)}</p>
        </section>
        <section className="ap-stack tight">
          <h5>4. How to fix it</h5>
          {f.suggestion && !helpUrl && <p style={{ margin: 0 }}>{f.suggestion}</p>}
          {ev && (
            <div>
              <button type="button" className="ap-btn ap-secondary ap-small" onClick={() => navigate('colour', { tab: 'contrast', fg: ev.foreground.hex, bg: ev.background.hex })}>
                <Icon name="palette" size="sm" /> Find a passing colour
              </button>
            </div>
          )}
          {f.status === 'manual-review' && <p style={{ margin: 0 }}>A person needs to check this. Record the decision in the Checklist tab or the Excel export.</p>}
          {helpUrl && (
            <p style={{ margin: 0 }}>
              <a href={helpUrl} target="_blank" rel="noreferrer noopener">
                Guidance for this rule <Icon name="external" size="sm" />
                <span className="ap-sr"> (opens in a new tab)</span>
              </a>
            </p>
          )}
          {!f.suggestion && !ev && f.status !== 'manual-review' && <p style={{ margin: 0 }}>See the WCAG guidance for {f.wcag[0] ? criterionLabel(f.wcag[0]) : 'this rule'}.</p>}
        </section>
      </div>

      <Disclosure summary="Technical evidence">
        <div className="ap-stack">
          <KeyValue
            items={[
              ['Rule', <code key="r">{f.ruleId}</code>],
              ['Selector', f.selector ? <code key="s">{f.selector}</code> : '–'],
              ['Page', <a key="p" href={f.pageUrl} target="_blank" rel="noreferrer noopener" className="ap-wrap-anywhere">{f.pageUrl}</a>],
              ['Fingerprint', <code key="f">{f.fingerprint}</code>],
            ]}
          />
          {ev && <div className="ap-eq">{ev.formula}</div>}
          {f.html && <CodeBlock label="HTML" code={f.html} />}
          {f.evidence && <CodeBlock label="Raw evidence (JSON)" code={JSON.stringify(f.evidence, null, 2)} />}
        </div>
      </Disclosure>

      <div className="ap-actions">
        {onOpenInspector && f.box && (
          <button type="button" className="ap-btn ap-secondary" onClick={() => onOpenInspector(f.pageId, f.fingerprint)}>
            <Icon name="eye" size="sm" /> Show on screenshot
          </button>
        )}
        {onRescanPage && (
          <button type="button" className="ap-btn ap-secondary" onClick={() => onRescanPage(f.pageUrl)}>
            <Icon name="refresh" size="sm" /> Rescan this page
          </button>
        )}
      </div>
    </article>
  );
}
