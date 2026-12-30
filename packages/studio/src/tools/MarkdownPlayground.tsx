import { lintMarkdown, STANDARD_VIEWPORTS, TEXT_SPACING_CSS, type Finding } from '@accesspoint/core';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useApp } from '../config';
import { Preview, checkClipping, checkRenderedContrast, contrastToFindings, runAxe } from '../preview';
import { sanitizeHtml } from '../sanitize';
import { getLocal, setLocal } from '../storage';
import { Checkbox, CodeBlock, FindingList, Notice, Select, Tabs, TextArea, ToolHeader } from '../ui';

const SAMPLE = `# Finance resources

### Banking

**Quick links**

Find forms and policies. [Click here](https://example.com/forms) for forms.

![image](https://example.com/banner.png)

| Service | |
| --- | --- |
| Banking | Accounts and statements |

<div style="background:#CCCCCC;color:#FFFFFF;padding:16px;height:40px;overflow:hidden">Banking card with low contrast and a fixed height that will clip this longer description text.</div>
`;

export default function MarkdownPlayground() {
  const { config, params } = useApp();
  const [md, setMd] = useState<string>(params.markdown ?? getLocal('playground:md', SAMPLE));
  const [css, setCss] = useState<string>(getLocal('playground:css', ''));
  const [width, setWidth] = useState(768);
  const [spacing, setSpacing] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [rendered, setRendered] = useState<{ contrast: Finding[]; clipping: Finding[]; axe: Finding[]; axeError?: string; checked: number } | null>(null);
  useEffect(() => {
    const t = setTimeout(() => (setLocal('playground:md', md), setLocal('playground:css', css)), 400);
    return () => clearTimeout(t);
  }, [md, css]);

  const report = useMemo(
    () =>
      lintMarkdown(md, {
        allowHtml: config.renderer.allowHtml,
        expectedFirstHeadingLevel: config.renderer.expectedFirstHeadingLevel,
        ambiguousLinkText: config.linting.ambiguousLinkText.length ? config.linting.ambiguousLinkText : undefined,
        genericAltText: config.linting.genericAltText.length ? config.linting.genericAltText : undefined,
      }),
    [md, config],
  );
  const clean = useMemo(() => sanitizeHtml(report.html, { allowStyleTag: config.renderer.allowStyleTag }), [report.html, config.renderer.allowStyleTag]);

  const onLoad = useCallback(
    async (doc: Document) => {
      const v = config.compliance.wcagVersion;
      const l = config.compliance.level;
      const rows = checkRenderedContrast(doc, v, l);
      const clipping = checkClipping(doc);
      setRendered({ contrast: contrastToFindings(rows), clipping, axe: [], checked: rows.length });
      const ax = await runAxe(doc, v, l);
      setRendered({ contrast: contrastToFindings(rows), clipping, axe: ax.findings, axeError: ax.error, checked: rows.length });
    },
    [config.compliance.wcagVersion, config.compliance.level],
  );

  const all = [...report.findings, ...(rendered?.contrast ?? []), ...(rendered?.clipping ?? []), ...(rendered?.axe ?? [])];
  const failed = all.filter((f) => f.status === 'failed' && f.level === 'requirement').length;
  const recs = all.filter((f) => f.status === 'failed' && f.level === 'best-practice').length;
  const manual = all.filter((f) => f.status === 'manual-review').length;

  return (
    <>
      <ToolHeader
        title="Markdown Playground"
        what="Write or paste Markdown, HTML and CSS. See a safe preview and an accessibility report, with line numbers and suggested fixes."
        how="Edit on the left. Source checks run as you type. Rendered checks (contrast, clipping, axe-core) run on the preview."
        limits="The preview cannot run scripts and blocks external resources except images from approved hosts. Your SharePoint renderer may support different Markdown syntax. Automated checks cannot judge whether alt text or link text is meaningful; those are marked for manual review."
      />
      <div className="ap-two">
        <div className="ap-stack">
          <TextArea label="Markdown / HTML" value={md} onChange={setMd} rows={18} />
          <TextArea label="CSS (optional)" value={css} onChange={setCss} rows={5} hint="url() and @import are blocked in the preview." />
          <div className="ap-row">
            <button type="button" className="ap-btn ap-secondary" onClick={() => setMd(SAMPLE)}>
              Load example with issues
            </button>
            <button type="button" className="ap-btn ap-secondary" onClick={() => (setMd(''), setCss(''))}>
              Clear
            </button>
          </div>
          {clean.removed.length > 0 && <Notice kind="warn">Removed from the preview for safety: {clean.removed.join(', ')}</Notice>}
          <section aria-labelledby="ap-outline">
            <h3 id="ap-outline">Heading outline</h3>
            {report.outline.length ? (
              <ul style={{ listStyle: 'none', paddingLeft: 0 }}>
                {report.outline.map((h, i) => (
                  <li key={i} style={{ paddingLeft: (h.level - 1) * 16 }}>
                    <span className="ap-kbd">H{h.level}</span> {h.text || <em>(empty)</em>} <span className="ap-muted">line {h.line}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="ap-muted">No headings.</p>
            )}
          </section>
        </div>
        <div className="ap-stack">
          <div className="ap-row">
            <Select label="Preview width" value={String(width)} onChange={(v) => setWidth(Number(v))} options={STANDARD_VIEWPORTS.slice(0, 6).map((v) => ({ value: String(v.width), label: `${v.width}px (${v.name})` }))} />
            <Select label="Zoom" value={String(zoom)} onChange={(v) => setZoom(Number(v))} options={[{ value: '1', label: '100%' }, { value: '2', label: '200%' }]} />
            <Checkbox label="WCAG text-spacing test" checked={spacing} onChange={setSpacing} />
          </div>
          <Preview title="Rendered Markdown preview" html={clean.html} css={css} extraCss={spacing ? TEXT_SPACING_CSS : undefined} width={width} zoom={zoom} onLoad={onLoad} />
          <div role="status" aria-live="polite">
            <p>
              <strong>{failed}</strong> failed requirement{failed === 1 ? '' : 's'} · <strong>{recs}</strong> recommendation{recs === 1 ? '' : 's'} · <strong>{manual}</strong> manual review{manual === 1 ? '' : 's'}
              {rendered && ` · ${rendered.checked} text elements contrast-checked`}
            </p>
          </div>
          {rendered?.axeError && <Notice kind="warn">{rendered.axeError}</Notice>}
          <Tabs
            label="Report sections"
            tabs={[
              { id: 'all', label: `All (${all.length})`, content: () => <FindingList findings={all} /> },
              { id: 'source', label: `Source (${report.findings.length})`, content: () => <FindingList findings={report.findings} /> },
              { id: 'rendered', label: `Rendered (${(rendered?.contrast.length ?? 0) + (rendered?.clipping.length ?? 0) + (rendered?.axe.length ?? 0)})`, content: () => <FindingList findings={[...(rendered?.contrast ?? []), ...(rendered?.clipping ?? []), ...(rendered?.axe ?? [])]} /> },
              {
                id: 'links',
                label: `Links & images (${report.links.length + report.images.length})`,
                content: () => (
                  <>
                    <h4>Links</h4>
                    <ul>
                      {report.links.map((l, i) => (
                        <li key={i}>
                          "{l.text || '(no text)'}" → <code>{l.href}</code> (line {l.line})
                        </li>
                      ))}
                    </ul>
                    <h4>Images</h4>
                    <ul>
                      {report.images.map((im, i) => (
                        <li key={i}>
                          <code>{im.src}</code>: alt "{im.alt ?? ''}" (line {im.line})
                        </li>
                      ))}
                    </ul>
                  </>
                ),
              },
              { id: 'html', label: 'HTML output', content: () => <CodeBlock label="Rendered HTML" code={report.html} /> },
            ]}
          />
        </div>
      </div>
    </>
  );
}
