/**
 * Visual inspector: full-page screenshot with zoom, pan (scroll) and toggleable overlays for issues,
 * keyboard focus order and headings. The side list is a synchronized, keyboard-accessible text
 * alternative; markers on the screenshot are buttons too.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { Icon } from '../../icons';
import { Checkbox, EmptyState, Notice } from '../../ui';
import { IssueDetail } from './Issues';
import { FindingBadge, usePromise, type AuditFinding, type Box, type PageRow, type useEvidence } from './shared';

type Evidence = ReturnType<typeof useEvidence>;
type View = 'full' | 'resize' | 'reflow' | 'focus';
interface Mark {
  key: string;
  n: number | string;
  box: Box;
  tone: 'error' | 'warn' | 'info' | 'neutral';
  label: string;
  layer: 'issues' | 'focus' | 'headings';
  finding?: AuditFinding;
  detail?: string;
}

export function Inspector({ pages, findings, evidence, pageId: initialPage, focusFingerprint }: { pages: PageRow[]; findings: AuditFinding[]; evidence: Evidence; pageId?: string; focusFingerprint?: string }) {
  const scanned = pages.filter((p) => p.status === 'scanned');
  const [pageId, setPageId] = useState(initialPage ?? scanned[0]?.id);
  const [view, setView] = useState<View>('full');
  const [layers, setLayers] = useState({ issues: true, focus: false, headings: false });
  const [zoom, setZoom] = useState<'fit' | number>('fit');
  const [selected, setSelected] = useState<string | null>(focusFingerprint ? `i-${focusFingerprint}` : null);
  const [fitScale, setFitScale] = useState(0.6);
  const [natural, setNatural] = useState<{ w: number; h: number } | null>(null);
  const viewportRef = useRef<HTMLDivElement>(null);
  const markRefs = useRef(new Map<string, HTMLButtonElement>());

  useEffect(() => {
    if (initialPage) setPageId(initialPage);
    if (focusFingerprint) setSelected(`i-${focusFingerprint}`);
  }, [initialPage, focusFingerprint]);

  const pageP = useMemo(() => (pageId ? evidence.page(pageId) : null), [evidence, pageId]);
  const page = usePromise(pageP);
  const file = page.value ? (view === 'full' ? page.value.shots.full : view === 'resize' ? page.value.shots.resize : view === 'reflow' ? page.value.shots.reflow : page.value.shots.focus) : undefined;
  const imgP = useMemo(() => (file ? evidence.image(file) : null), [evidence, file]);
  const img = usePromise(imgP);

  useEffect(() => {
    const el = viewportRef.current;
    if (!el || !natural) return;
    const ro = new ResizeObserver(() => setFitScale(Math.min(1, (el.clientWidth - 2) / natural.w)));
    ro.observe(el);
    return () => ro.disconnect();
  }, [natural]);
  useEffect(() => setNatural(null), [file]);

  const pageFindings = useMemo(() => findings.filter((f) => f.pageId === pageId), [findings, pageId]);
  const marks: Mark[] = useMemo(() => {
    if (!page.value || view !== 'full') return [];
    const out: Mark[] = [];
    if (layers.issues)
      pageFindings
        .filter((f) => f.box && f.box.width > 0 && f.box.height > 0)
        .forEach((f, i) => out.push({ key: `i-${f.fingerprint}`, n: f.marker ?? i + 1, box: f.box!, tone: f.status === 'failed' ? (f.level === 'requirement' ? 'error' : 'warn') : 'warn', label: f.message, layer: 'issues', finding: f }));
    if (layers.focus)
      page.value.focusOrder
        .filter((s) => s.box)
        .forEach((s) => out.push({ key: `f-${s.index}`, n: `T${s.index}`, box: s.box!, tone: s.visibleIndicator === false ? 'error' : 'info', label: `Focus stop ${s.index}: ${s.tag} “${s.name || 'no name'}”`, layer: 'focus', detail: s.visibleIndicator === false ? 'No visible focus indicator detected.' : s.visibleIndicator === null ? 'Focus visibility not measured.' : 'Visible focus change detected.' }));
    if (layers.headings)
      page.value.outline
        .filter((h) => h.box)
        .forEach((h, i) => out.push({ key: `h-${i}`, n: `H${h.level}`, box: h.box!, tone: 'neutral', label: `Heading level ${h.level}: ${h.text}`, layer: 'headings' }));
    return out;
  }, [page.value, view, layers, pageFindings]);

  const scale = zoom === 'fit' ? fitScale : zoom;
  const current = marks.find((m) => m.key === selected) ?? null;
  const select = (key: string, scroll = true) => {
    setSelected(key === selected ? null : key);
    if (scroll && key !== selected) setTimeout(() => markRefs.current.get(key)?.scrollIntoView({ block: 'center', inline: 'center', behavior: 'smooth' }), 30);
  };
  useEffect(() => {
    if (selected && natural) setTimeout(() => markRefs.current.get(selected)?.scrollIntoView({ block: 'center', inline: 'center' }), 60);
  }, [natural]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!scanned.length)
    return (
      <div className="ap-panel">
        <EmptyState icon="image" title="No screenshots">
          No pages were scanned successfully, so there is no screenshot evidence.
        </EmptyState>
      </div>
    );

  const views: [View, string, string | undefined][] = [
    ['full', 'Page', page.value?.shots.full],
    ['focus', 'Keyboard order (annotated)', page.value?.shots.focus],
    ['resize', '200% zoom', page.value?.shots.resize],
    ['reflow', '320px reflow', page.value?.shots.reflow],
  ];

  return (
    <div className="ap-stack">
      <div className="ap-row">
        <div className="ap-field" style={{ flex: '1 1 280px' }}>
          <label htmlFor="ap-insp-page">Page</label>
          <select id="ap-insp-page" value={pageId} onChange={(e) => (setPageId(e.target.value), setSelected(null))}>
            {scanned.map((p) => (
              <option key={p.id} value={p.id}>
                {p.title || p.url}
              </option>
            ))}
          </select>
        </div>
        <div className="ap-field">
          <label htmlFor="ap-insp-view">Screenshot</label>
          <select id="ap-insp-view" value={view} onChange={(e) => setView(e.target.value as View)}>
            {views
              .filter(([, , f]) => f)
              .map(([v, l]) => (
                <option key={v} value={v}>
                  {l}
                </option>
              ))}
          </select>
        </div>
        <fieldset className="ap-field" disabled={view !== 'full'}>
          <legend>Overlays</legend>
          <div className="ap-row center" style={{ minHeight: 'var(--ap-control-h)' }}>
            <Checkbox label="Issues" checked={layers.issues} onChange={(v) => setLayers({ ...layers, issues: v })} />
            <Checkbox label="Focus order" checked={layers.focus} onChange={(v) => setLayers({ ...layers, focus: v })} />
            <Checkbox label="Headings" checked={layers.headings} onChange={(v) => setLayers({ ...layers, headings: v })} />
          </div>
        </fieldset>
      </div>

      {page.error && <Notice kind="error">Could not load this page’s evidence: {page.error}</Notice>}

      <div className="ap-inspector">
        <div className="ap-viewer">
          <div className="ap-viewer-bar">
            <span className="ap-muted">
              {view === 'full' ? `${marks.length} marker${marks.length === 1 ? '' : 's'}` : 'Overlays are only available on the page screenshot.'}
            </span>
            <div className="ap-row tight center" role="group" aria-label="Zoom">
              <button type="button" className="ap-iconbtn" aria-label="Zoom out" onClick={() => setZoom(Math.max(0.25, Math.round((scale - 0.25) * 4) / 4))}>
                <Icon name="zoomOut" />
              </button>
              <span className="ap-num ap-muted" style={{ minWidth: 44, textAlign: 'center' }} aria-live="polite">
                {Math.round(scale * 100)}%
              </span>
              <button type="button" className="ap-iconbtn" aria-label="Zoom in" onClick={() => setZoom(Math.min(2, Math.round((scale + 0.25) * 4) / 4))}>
                <Icon name="zoomIn" />
              </button>
              <button type="button" className="ap-btn ap-ghost ap-small" aria-pressed={zoom === 'fit'} onClick={() => setZoom('fit')}>
                <Icon name="fit" size="sm" /> Fit
              </button>
            </div>
          </div>
          <div className="ap-viewport" ref={viewportRef} tabIndex={0} role="region" aria-label="Screenshot (scrollable). Use the list beside it for a text version.">
            {img.loading || page.loading ? (
              <p className="ap-muted" style={{ padding: 16 }}>
                Loading screenshot…
              </p>
            ) : img.error ? (
              <p className="ap-muted" style={{ padding: 16 }}>
                Screenshot unavailable: {img.error}
              </p>
            ) : img.value ? (
              <div className="ap-canvas" style={{ width: natural ? natural.w * scale : '100%', height: natural ? natural.h * scale : undefined }}>
                <img
                  src={img.value}
                  alt={`Full-page screenshot of ${page.value?.title || 'the page'}`}
                  style={{ width: natural ? natural.w * scale : '100%', height: 'auto' }}
                  onLoad={(e) => setNatural({ w: e.currentTarget.naturalWidth, h: e.currentTarget.naturalHeight })}
                />
                {natural &&
                  marks.map((m) => (
                    <button
                      key={m.key}
                      ref={(el) => {
                        if (el) markRefs.current.set(m.key, el);
                        else markRefs.current.delete(m.key);
                      }}
                      type="button"
                      className={`ap-mark tone-${m.tone}`}
                      aria-pressed={m.key === selected}
                      aria-label={`${m.n}: ${m.label}`}
                      title={m.label}
                      style={{ left: m.box.x * scale - 2, top: m.box.y * scale - 2, width: Math.max(8, m.box.width * scale + 4), height: Math.max(8, m.box.height * scale + 4) }}
                      onClick={() => select(m.key, false)}
                    >
                      <span aria-hidden="true">{m.n}</span>
                    </button>
                  ))}
              </div>
            ) : null}
          </div>
        </div>

        <div className="ap-stack">
          <div className="ap-sidelist" aria-label="Markers as a list">
            {marks.length === 0 ? (
              <p className="ap-muted" style={{ padding: 16, margin: 0 }}>
                {view !== 'full' ? 'Switch to the page screenshot to see markers.' : 'No located issues on this page for the selected overlays.'}
              </p>
            ) : (
              <ol>
                {marks.map((m) => (
                  <li key={m.key}>
                    <button type="button" className="ap-sideitem" aria-pressed={m.key === selected} onClick={() => select(m.key)}>
                      <span className="n" aria-hidden="true">
                        {m.n}
                      </span>
                      <span className="ap-stack tight" style={{ gap: 4 }}>
                        <span className="ap-wrap-anywhere">{m.label}</span>
                        {m.finding && (
                          <span className="ap-row tight center">
                            <FindingBadge f={m.finding} />
                            {m.finding.wcag[0] && <span className="ap-muted">WCAG {m.finding.wcag.join(', ')}</span>}
                          </span>
                        )}
                        {m.detail && <span className="ap-muted">{m.detail}</span>}
                      </span>
                    </button>
                  </li>
                ))}
              </ol>
            )}
          </div>
        </div>
      </div>
      {current?.finding && <IssueDetail finding={current.finding} all={findings} evidence={evidence} onClose={() => setSelected(null)} />}
      {pageFindings.filter((f) => !f.box || !f.box.width).length > 0 && view === 'full' && layers.issues && (
        <p className="ap-muted" style={{ margin: 0 }}>
          {pageFindings.filter((f) => !f.box || !f.box.width).length} page-level result(s) have no location on the screenshot. See the Issues tab.
        </p>
      )}
    </div>
  );
}
