/** Exports: accessible self-contained HTML, Excel workbook, CSV and JSON. */
import { STATUS_LABEL, toCsv, tokensCss } from '@accesspoint/core';
import ExcelJS from 'exceljs';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { AuditRow } from './db.js';
import { evidenceDir } from './db.js';
import type { LinkResult, PageResult } from './types.js';

type Pages = (PageResult & { id: string })[];
const esc = (s: unknown) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export function findingRows(pages: Pages) {
  return pages.flatMap((p) =>
    p.findings.map((f) => ({
      page: p.url,
      page_title: p.title,
      status: STATUS_LABEL[f.status],
      category: f.category,
      level: f.level,
      certainty: f.certainty,
      severity: f.severity,
      wcag: f.wcag.join(' '),
      rule: f.ruleId,
      message: f.message,
      web_part: f.webPart ?? '',
      selector: f.selector ?? '',
      marker: f.marker ?? '',
      suggestion: f.suggestion ?? '',
      ratio: (f.evidence as { ratioDisplay?: string } | undefined)?.ratioDisplay ?? '',
    })),
  );
}

export function toCsvReport(pages: Pages) {
  return toCsv(findingRows(pages));
}

export function toJsonReport(audit: AuditRow, pages: Pages, links: LinkResult[]) {
  return JSON.stringify({ audit, pages, links }, null, 2);
}

export async function toXlsx(audit: AuditRow, pages: Pages, links: LinkResult[]): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'AccessPoint';
  wb.created = new Date();
  const s = (audit.summary ?? {}) as Record<string, unknown>;
  const sum = wb.addWorksheet('Summary');
  sum.columns = [
    { header: 'Item', key: 'k', width: 40 },
    { header: 'Value', key: 'v', width: 90 },
  ];
  const rows: [string, unknown][] = [
    ['Audit ID', audit.id],
    ['Start URL', audit.startUrl],
    ['Date', audit.createdAt],
    ['Standard', `WCAG ${audit.options.wcagVersion} ${audit.options.level}${audit.options.aoda ? ' (AODA exemptions applied)' : ''}`],
    ['Requested by', audit.requestedBy],
    ['Pages scanned', s.pagesScanned],
    ['Pages not tested (sign-in/access)', s.pagesUnauthorized],
    ['Pages with errors', s.pagesErrored],
    ['Failed checks (requirements)', s.failed],
    ['Recommendations', s.recommendations],
    ['Manual reviews required', s.manualReview],
    ['Broken links (confirmed)', s.brokenLinks],
    ['Engine', s.engine],
    ['Disclaimer', s.disclaimer],
  ];
  rows.forEach(([k, v]) => sum.addRow({ k, v: v ?? '' }));
  sum.getRow(1).font = { bold: true };
  const crit = wb.addWorksheet('Checklist');
  crit.columns = [
    { header: 'Criterion', key: 'id', width: 10 },
    { header: 'Name', key: 'name', width: 40 },
    { header: 'Level', key: 'level', width: 8 },
    { header: 'Automated result', key: 'statusLabel', width: 26 },
    { header: 'Findings', key: 'findings', width: 10 },
    { header: 'Manual result (Pass/Fail/N/A)', key: 'manual', width: 28 },
    { header: 'Reviewer', key: 'reviewer', width: 20 },
    { header: 'Date', key: 'date', width: 14 },
    { header: 'Notes', key: 'notes', width: 50 },
  ];
  for (const c of (s.criteria as Record<string, unknown>[]) ?? []) crit.addRow(c);
  crit.getRow(1).font = { bold: true };
  const fs = wb.addWorksheet('Findings');
  const fr = findingRows(pages);
  fs.columns = Object.keys(fr[0] ?? { page: '' }).map((k) => ({ header: k.replace(/_/g, ' '), key: k, width: k === 'message' ? 80 : k === 'page' ? 50 : 16 }));
  fr.forEach((r) => fs.addRow(r));
  fs.getRow(1).font = { bold: true };
  fs.autoFilter = { from: 'A1', to: { row: 1, column: fs.columns.length } };
  const ls = wb.addWorksheet('Links');
  ls.columns = [
    { header: 'URL', key: 'url', width: 60 },
    { header: 'Link text', key: 'text', width: 30 },
    { header: 'Result', key: 'label', width: 30 },
    { header: 'HTTP status', key: 'status', width: 12 },
    { header: 'Confirmed broken', key: 'confirmedBroken', width: 16 },
    { header: 'Final URL', key: 'finalUrl', width: 60 },
    { header: 'Redirects', key: 'redirects', width: 10 },
    { header: 'Response ms', key: 'responseMs', width: 12 },
    { header: 'Found on', key: 'sources', width: 60 },
    { header: 'Checked', key: 'checkedAt', width: 22 },
  ];
  links.forEach((l) => ls.addRow({ ...l, sources: l.sourcePages.join('\n') }));
  ls.getRow(1).font = { bold: true };
  const ps = wb.addWorksheet('Pages');
  ps.columns = [
    { header: 'URL', key: 'url', width: 60 },
    { header: 'Title', key: 'title', width: 40 },
    { header: 'Status', key: 'status', width: 14 },
    { header: 'Error', key: 'error', width: 40 },
    { header: 'Failed', key: 'failed', width: 10 },
    { header: 'Manual review', key: 'manual', width: 14 },
    { header: 'Scanned at', key: 'scannedAt', width: 22 },
  ];
  pages.forEach((p) => ps.addRow({ ...p, failed: p.findings.filter((f) => f.status === 'failed').length, manual: p.findings.filter((f) => f.status === 'manual-review').length }));
  ps.getRow(1).font = { bold: true };
  return Buffer.from(await wb.xlsx.writeBuffer());
}

/** Self-contained, accessible HTML report. Screenshots embedded when `embed` is true. */
const REPORT_CSS = `${tokensCss(':root')}
*{box-sizing:border-box}
body{margin:0;background:var(--ap-bg);color:var(--ap-text);font:400 15px/1.55 var(--ap-font-sans);-webkit-text-size-adjust:100%}
a{color:var(--ap-info)}a:focus-visible,summary:focus-visible{outline:2px solid var(--ap-focus);outline-offset:2px;border-radius:2px}
.wrap{max-width:1080px;margin:0 auto;padding:32px 24px 64px}
header.top{border-bottom:1px solid var(--ap-border);padding-bottom:20px;margin-bottom:24px}
.eyebrow{font-size:13px;color:var(--ap-text-secondary);font-weight:600;text-transform:uppercase;letter-spacing:.04em;margin:0 0 6px}
h1{font-size:28px;line-height:1.25;font-weight:600;margin:0 0 6px;letter-spacing:-.01em}
h2{font-size:20px;font-weight:600;margin:40px 0 12px;padding-top:8px}
h3{font-size:16px;font-weight:600;margin:24px 0 8px}
h4{font-size:15px;font-weight:600;margin:0 0 4px}
p{margin:0 0 10px}.muted{color:var(--ap-text-secondary)}.small{font-size:13px}
.meta{display:flex;flex-wrap:wrap;gap:6px 20px;font-size:14px;color:var(--ap-text-secondary);margin:10px 0 0;padding:0;list-style:none}
.meta strong{color:var(--ap-text);font-weight:600}
.note{border:1px solid var(--ap-border);border-left:3px solid var(--ap-warning);background:var(--ap-warning-bg);border-radius:var(--ap-radius-md);padding:12px 14px;margin:16px 0}
nav.toc{background:var(--ap-surface);border:1px solid var(--ap-border);border-radius:var(--ap-radius-lg);padding:14px 18px;margin:20px 0}
nav.toc h2{font-size:14px;margin:0 0 6px;padding:0}nav.toc ol{margin:0;padding-left:20px;columns:2;column-gap:32px}nav.toc li{margin:0 0 4px;break-inside:avoid}
.metrics{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:12px;margin:0;padding:0}
.metric{background:var(--ap-surface);border:1px solid var(--ap-border);border-radius:var(--ap-radius-lg);padding:14px 16px}
.metric dt{font-size:13px;color:var(--ap-text-secondary);font-weight:500}.metric dd{margin:4px 0 0;font-size:30px;font-weight:600;line-height:1.15;font-variant-numeric:tabular-nums}
.metric dd span{font-size:14px;color:var(--ap-text-secondary);font-weight:400}.metric.err dd{color:var(--ap-error)}.metric.warn dd{color:var(--ap-warning)}
.bar{display:flex;height:12px;border-radius:999px;overflow:hidden;background:var(--ap-neutral-bg);margin:8px 0}.bar span{display:block}
.legend{display:flex;flex-wrap:wrap;gap:4px 18px;list-style:none;padding:0;margin:0;font-size:14px}.legend i{display:inline-block;width:10px;height:10px;border-radius:2px;margin-right:6px}
.card{background:var(--ap-surface);border:1px solid var(--ap-border);border-radius:var(--ap-radius-lg);padding:16px 18px;margin:12px 0}
table{border-collapse:collapse;width:100%;background:var(--ap-surface);font-size:14px}
.tw{overflow-x:auto;border:1px solid var(--ap-border);border-radius:var(--ap-radius-lg);margin:8px 0}
th,td{text-align:left;padding:8px 12px;border-bottom:1px solid var(--ap-border);vertical-align:top}thead th{background:var(--ap-surface-sunken);font-weight:600;font-size:13px;color:var(--ap-text-secondary)}
tbody tr:last-child>*{border-bottom:0}td.n,th.n{text-align:right;font-variant-numeric:tabular-nums}caption{text-align:left;padding:10px 12px;font-weight:600}
.b{display:inline-flex;align-items:center;gap:5px;font-size:12px;font-weight:600;border-radius:999px;padding:1px 9px;white-space:nowrap;border:1px solid transparent}
.b.failed{color:var(--ap-error);background:var(--ap-error-bg);border-color:#F5C2BD}.b.passed{color:var(--ap-success);background:var(--ap-success-bg)}
.b.manual-review{color:var(--ap-warning);background:var(--ap-warning-bg);border-color:#F1D9A8}.b.unable-to-test,.b.not-scanned,.b.not-applicable,.b.info{color:var(--ap-text-secondary);background:var(--ap-neutral-bg)}
.sev{font-size:12px;font-weight:600;text-transform:capitalize;color:var(--ap-text-secondary)}
.findings{list-style:none;padding:0;margin:0}
.finding{background:var(--ap-surface);border:1px solid var(--ap-border);border-radius:var(--ap-radius-lg);padding:14px 16px;margin:10px 0;break-inside:avoid;page-break-inside:avoid}
.finding .row{display:flex;flex-wrap:wrap;gap:6px 12px;align-items:center;margin-bottom:6px}
.ev{display:grid;grid-template-columns:150px 1fr;gap:4px 16px;margin:10px 0 0;font-size:14px}.ev dt{color:var(--ap-text-secondary);font-weight:600}.ev dd{margin:0}
code{font-family:var(--ap-font-mono);font-size:13px;background:var(--ap-code-bg);border-radius:4px;padding:1px 5px;word-break:break-word}
pre{white-space:pre-wrap;word-break:break-word;font-family:var(--ap-font-mono);font-size:12.5px;background:var(--ap-code-bg);border:1px solid var(--ap-border);border-radius:var(--ap-radius-md);padding:10px 12px;margin:8px 0}
.math td,.math th{font-family:var(--ap-font-mono);font-size:13px}
.chip{display:inline-block;width:14px;height:14px;border-radius:3px;vertical-align:-2px;margin-right:6px;box-shadow:inset 0 0 0 1px rgba(0,0,0,.18)}
figure{margin:14px 0;break-inside:avoid}figure img{max-width:100%;border:1px solid var(--ap-border-strong);border-radius:var(--ap-radius-md);display:block}figcaption{font-size:13px;color:var(--ap-text-secondary);margin-top:6px}
details{margin:10px 0}summary{cursor:pointer;font-weight:600}
.page-h{display:flex;flex-wrap:wrap;justify-content:space-between;gap:8px;align-items:baseline;border-top:1px solid var(--ap-border);padding-top:20px;margin-top:32px}
footer{margin-top:48px;padding-top:16px;border-top:1px solid var(--ap-border);font-size:13px;color:var(--ap-text-secondary)}
@media (max-width:640px){.wrap{padding:20px 16px 48px}nav.toc ol{columns:1}.ev{grid-template-columns:1fr}.ev dt{margin-top:6px}h1{font-size:24px}}
@media print{body{background:#fff;font-size:11pt}.wrap{max-width:none;padding:0}nav.toc{break-after:page}h2{break-after:avoid}.finding,.metric,figure,tr{break-inside:avoid}a{color:inherit}a[href^="http"]::after{content:" (" attr(href) ")";font-size:9pt;color:#555;word-break:break-all}details{display:block}details>summary{list-style:none}.tw{overflow:visible;border:0}}
@media (forced-colors:active){.b,.metric,.finding,.card{border:1px solid CanvasText}.bar span{forced-color-adjust:none}}`;

const SEV_COLOR: Record<string, string> = { critical: '#B42318', serious: '#D9480F', moderate: '#C4870B', minor: '#A9B0BC' };

export function toHtml(audit: AuditRow, pages: Pages, links: LinkResult[], opts: { embed?: boolean; audience?: 'executive' | 'remediation' | 'technical' } = {}): string {
  const s = (audit.summary ?? {}) as Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
  const audience = opts.audience ?? 'technical';
  const tech = audience === 'technical';
  const dir = evidenceDir(audit.id);
  const img = (file: string | undefined, alt: string) => {
    if (!file) return '';
    if (!opts.embed) return `<p><a href="evidence/${esc(file)}">${esc(alt)} (screenshot)</a></p>`;
    const p = join(dir, file);
    if (!existsSync(p)) return '';
    return `<figure><img src="data:image/png;base64,${readFileSync(p).toString('base64')}" alt="${esc(alt)}"><figcaption>${esc(alt)}</figcaption></figure>`;
  };
  const badge = (st: string, label?: string) => `<span class="b ${st}"><span aria-hidden="true">${{ passed: '✓', failed: '✕', 'manual-review': '⚑', 'unable-to-test': '?', 'not-applicable': '–', 'not-scanned': '○' }[st] ?? ''}</span> ${esc(label ?? STATUS_LABEL[st as keyof typeof STATUS_LABEL] ?? st)}</span>`;
  const n = (v: unknown) => esc(v ?? 0);

  const findingHtml = (f: PageResult['findings'][number], page?: PageResult) => {
    const ev = f.evidence as Record<string, any> | undefined; // eslint-disable-line @typescript-eslint/no-explicit-any
    const contrast = ev?.formula
      ? `<div class="tw"><table class="math"><caption class="small">Contrast calculation (WCAG relative luminance)</caption><thead><tr><th scope="col">Colour</th><th scope="col">Value</th><th scope="col" class="n">Relative luminance</th></tr></thead><tbody>
<tr><th scope="row">Text</th><td><span class="chip" style="background:${esc(ev.foreground.hex)}"></span>${esc(ev.foreground.hex)}</td><td class="n">${Number(ev.foreground.luminance).toFixed(5)}</td></tr>
<tr><th scope="row">Background</th><td><span class="chip" style="background:${esc(ev.background.hex)}"></span>${esc(ev.background.hex)}</td><td class="n">${Number(ev.background.luminance).toFixed(5)}</td></tr>
<tr><th scope="row">Ratio</th><td colspan="2">${esc(ev.formula)}; required ${esc(ev.required)}:1 for ${esc(String(ev.kind).replace('-', ' '))} (${esc(ev.fontSizePx)}px / ${Number(ev.fontSizePt).toFixed(1)}pt, weight ${esc(ev.fontWeight)})</td></tr></tbody></table></div>`
      : '';
    const fix = f.suggestion ? (/^https?:/.test(f.suggestion) ? `<a href="${esc(f.suggestion)}">Guidance for this rule</a>` : esc(f.suggestion)) : f.status === 'manual-review' ? 'A person must check this and record the decision.' : '';
    return `<li class="finding"><div class="row">${badge(f.status, f.status === 'failed' && f.level === 'best-practice' ? 'Recommendation' : undefined)}<span class="sev">${esc(f.severity)}</span>${f.wcag.length ? `<span class="small muted">WCAG ${esc(f.wcag.join(', '))}</span>` : ''}${f.marker ? `<span class="small muted">Marker ${f.marker}</span>` : ''}</div>
<h4>${esc(f.message)}</h4>
<dl class="ev">${page ? `<dt>Page</dt><dd>${esc(page.title || page.url)}</dd>` : ''}${f.webPart ? `<dt>Component</dt><dd>${esc(f.webPart)}</dd>` : ''}<dt>What was tested</dt><dd>${f.ruleId === 'contrast' ? 'Text colour contrast from the rendered page' : f.ruleId.startsWith('axe:') ? `Automated rule ${esc(f.ruleId.slice(4))} (axe-core)` : `AccessPoint check ${esc(f.ruleId)}`}; ${f.certainty === 'confirmed' ? 'confirmed' : 'suspected, verify manually'}.</dd>${fix ? `<dt>How to fix</dt><dd>${fix}</dd>` : ''}${tech && f.selector ? `<dt>Selector</dt><dd><code>${esc(f.selector)}</code></dd>` : ''}</dl>
${contrast}${tech && f.html ? `<pre>${esc(f.html)}</pre>` : ''}</li>`;
  };
  const relevant = (p: PageResult) => p.findings.filter((f) => (tech ? true : f.status !== 'passed'));
  const rank: Record<string, number> = { critical: 0, serious: 1, moderate: 2, minor: 3 };
  const priority = pages
    .flatMap((p) => p.findings.filter((f) => f.status === 'failed' && f.level === 'requirement').map((f) => ({ f, p })))
    .sort((a, b) => rank[a.f.severity] - rank[b.f.severity]);

  const pageSections = pages
    .map(
      (p, i) => `<section aria-labelledby="p${i}"><div class="page-h"><h3 id="p${i}">${esc(p.title || 'Untitled page')}</h3><span class="small muted">${p.status === 'scanned' ? `${p.findings.filter((f) => f.status === 'failed').length} failed · ${p.findings.filter((f) => f.status === 'manual-review').length} manual review` : badge(p.status === 'unauthorized' ? 'not-scanned' : 'unable-to-test', p.status === 'unauthorized' ? 'Not tested: no access' : 'Error')}</span></div>
<p class="small muted"><a href="${esc(p.url)}">${esc(p.url)}</a> · scanned ${esc(p.scannedAt)} · viewport ${p.viewport.width}×${p.viewport.height}${p.error ? ' · ' + esc(p.error) : ''}</p>
${relevant(p).length ? `<ul class="findings">${relevant(p).map((f) => findingHtml(f)).join('\n')}</ul>` : p.status === 'scanned' ? '<p class="muted">No automated issues found on this page. Manual review is still required.</p>' : ''}
${tech ? img(p.shots.annotated ?? p.shots.full, `Annotated screenshot of ${p.title || p.url}. Numbered boxes match the marker numbers above.`) + img(p.shots.focus, `Keyboard focus order of ${p.title || p.url}`) + img(p.shots.resize, `${p.title || p.url} at 200% zoom`) + img(p.shots.reflow, `${p.title || p.url} at 320px wide`) : ''}
${tech ? `<details><summary>Test coverage for this page</summary><div class="tw"><table><tbody>${Object.entries(p.coverage).map(([k, v]) => `<tr><th scope="row">${esc(k.replace(/([A-Z])/g, ' $1').toLowerCase())}</th><td>${esc(v)}</td></tr>`).join('')}</tbody></table></div></details>` : ''}
</section>`,
    )
    .join('\n');
  const rc = (s.rootCauses ?? []) as { message: string; pages: number; elements: number; likelyCause: string; recommendation: string; webPart: string | null }[];
  const cmp = s.comparison;
  const crit = (s.criteria ?? []) as { id: string; name: string; level: string; status: string; findings: number }[];
  const badLinks = links.filter((l) => !['ok', 'redirect'].includes(l.outcome) || l.redirects > 3);
  const covSeg = [
    ['Scanned', s.pagesScanned, '#2E9E5B'],
    ['No access', s.pagesUnauthorized, '#D98E04'],
    ['Error', s.pagesErrored, '#B42318'],
    ['Over page limit', s.pagesNotScannedLimit ?? 0, '#A9B0BC'],
  ] as [string, number, string][];
  const sevSeg = ['critical', 'serious', 'moderate', 'minor'].map((k) => [k[0].toUpperCase() + k.slice(1), s.bySeverity?.[k] ?? 0, SEV_COLOR[k]] as [string, number, string]);
  const bar = (label: string, seg: [string, number, string][]) => {
    const total = seg.reduce((a, x) => a + Number(x[1] || 0), 0);
    return `<figure><div class="bar" role="img" aria-label="${esc(label)}: ${seg.map(([l, v]) => `${l} ${v}`).join(', ')}">${total ? seg.filter(([, v]) => v).map(([, v, c]) => `<span style="width:${(Number(v) / total) * 100}%;background:${c}"></span>`).join('') : ''}</div><figcaption><ul class="legend">${seg.map(([l, v, c]) => `<li><i style="background:${c}" aria-hidden="true"></i>${esc(l)} <strong>${esc(v)}</strong></li>`).join('')}</ul></figcaption></figure>`;
  };
  const toc: [string, string][] = [
    ['summary', 'Summary'],
    ...(priority.length ? ([['priority', 'Priority issues']] as [string, string][]) : []),
    ...(cmp ? ([['cmp', 'Change since last audit']] as [string, string][]) : []),
    ...(rc.length ? ([['rc', 'Likely shared causes']] as [string, string][]) : []),
    ['crit', 'Success criteria'],
    ...(audience !== 'executive' ? ([['pages', 'Findings by page']] as [string, string][]) : []),
    ...(badLinks.length && audience !== 'executive' ? ([['links', 'Links needing attention']] as [string, string][]) : []),
    ['scope', 'Scope'],
    ['method', 'Method and limitations'],
  ];

  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>AccessPoint audit: ${esc(audit.startUrl)}</title>
<style>${REPORT_CSS}</style></head><body><div class="wrap">
<header class="top"><p class="eyebrow">${esc(audience === 'executive' ? 'Executive summary' : audience === 'remediation' ? 'Remediation report' : 'Technical audit report')}</p><h1>Accessibility audit: ${esc(audit.startUrl.replace(/^https?:\/\//, ''))}</h1>
<ul class="meta"><li><strong>Date</strong> ${esc(new Date(audit.finishedAt ?? audit.createdAt).toLocaleString('en-CA'))}</li><li><strong>Standard</strong> WCAG ${esc(audit.options.wcagVersion)} Level ${esc(audit.options.level)}${audit.options.aoda ? ' (AODA)' : ''}</li><li><strong>Scope</strong> ${audit.options.scope === 'site' ? 'Whole site' : 'Selected pages'}</li>${audit.requestedBy ? `<li><strong>Requested by</strong> ${esc(audit.requestedBy)}</li>` : ''}</ul></header>
<nav class="toc" aria-labelledby="toc-h"><h2 id="toc-h">Contents</h2><ol>${toc.map(([id, l]) => `<li><a href="#${id}">${esc(l)}</a></li>`).join('')}</ol></nav>
<main>
<section aria-labelledby="summary"><h2 id="summary">Summary</h2>
<p class="note"><strong>Important:</strong> ${esc(s.disclaimer)}</p>
<dl class="metrics">
<div class="metric"><dt>Pages scanned</dt><dd>${n(s.pagesScanned)} <span>/ ${n(s.pagesDiscovered)} discovered</span></dd></div>
<div class="metric${s.failed ? ' err' : ''}"><dt>Failed checks</dt><dd>${n(s.failed)} <span>+ ${n(s.recommendations)} recommendations</span></dd></div>
<div class="metric${s.manualReview ? ' warn' : ''}"><dt>Manual reviews required</dt><dd>${n(s.manualReview)}</dd></div>
<div class="metric"><dt>Broken links</dt><dd>${n(s.brokenLinks)} <span>/ ${n(s.linksChecked)} checked</span></dd></div>
<div class="metric"><dt>Automated rules passed</dt><dd>${s.automatedRulePassRate ?? 'n/a'}${s.automatedRulePassRate === null || s.automatedRulePassRate === undefined ? '' : '%'} <span>${s.automatedRulesPassed !== undefined ? `${n(s.automatedRulesPassed)} of ${Number(s.automatedRulesPassed) + Number(s.automatedRulesFailed ?? 0)}` : ''}</span></dd></div>
</dl>
<div class="card"><h3 style="margin-top:0">Test coverage</h3>${bar('Pages by outcome', covSeg)}<p class="small muted">${n(s.unableToTest)} check(s) could not run. ${n(s.linksNeedingReview)} link(s) need a manual check (sign-in, throttling or temporary errors). ${n(s.documentsFound)} linked document(s) need their own accessibility check.</p></div>
<div class="card"><h3 style="margin-top:0">Failures by severity</h3>${bar('Failures by severity', sevSeg)}</div>
</section>
${priority.length ? `<section aria-labelledby="priority"><h2 id="priority">Priority issues</h2><p class="muted">Requirement failures, most severe first${priority.length > 10 ? ' (top 10)' : ''}.</p><ul class="findings">${priority.slice(0, 10).map(({ f, p }) => findingHtml(f, p)).join('\n')}</ul></section>` : ''}
${cmp ? `<section aria-labelledby="cmp"><h2 id="cmp">Change since the last audit</h2><p class="muted">Compared with ${esc(cmp.previousDate)}.</p><div class="tw"><table><tbody><tr><th scope="row">New issues</th><td class="n">${cmp.newIssues.length}</td></tr><tr><th scope="row">Resolved issues</th><td class="n">${cmp.resolvedIssues.length}</td></tr><tr><th scope="row">Unchanged issues</th><td class="n">${cmp.persistentIssues}</td></tr><tr><th scope="row">New / removed / changed pages</th><td class="n">${cmp.newPages.length} / ${cmp.removedPages.length} / ${cmp.changedPages.length}</td></tr></tbody></table></div></section>` : ''}
${rc.length ? `<section aria-labelledby="rc"><h2 id="rc">Likely shared causes</h2><p class="muted">Fix once, fix everywhere: the same rule failing in the same place on several pages.</p><ol class="findings">${rc.slice(0, 20).map((r) => `<li class="finding"><h4>${esc(r.message)}</h4><p class="small muted">${esc(r.pages)} pages · ${esc(r.elements)} elements${r.webPart ? ' · ' + esc(r.webPart) : ''}</p><p style="margin:0">${esc(r.likelyCause)} ${esc(r.recommendation)}</p></li>`).join('')}</ol></section>` : ''}
<section aria-labelledby="crit"><h2 id="crit">Success criteria</h2><p class="muted">Criteria with automated failures or that need manual review. A criterion is never marked as passed without manual review.</p><div class="tw"><table><caption class="small">Automated outcome per criterion</caption><thead><tr><th scope="col">Criterion</th><th scope="col">Level</th><th scope="col">Result</th><th scope="col" class="n">Findings</th></tr></thead><tbody>
${crit.map((c) => `<tr><th scope="row">${esc(c.id)} ${esc(c.name)}</th><td>${esc(c.level)}</td><td>${badge(c.status)}</td><td class="n">${c.findings}</td></tr>`).join('')}
</tbody></table></div></section>
${audience !== 'executive' ? `<section aria-labelledby="pages"><h2 id="pages">Findings by page</h2>${pageSections}</section>` : ''}
${badLinks.length && audience !== 'executive' ? `<section aria-labelledby="links"><h2 id="links">Links needing attention</h2><div class="tw"><table><caption class="small">Links that are broken or need a manual check</caption><thead><tr><th scope="col">Link</th><th scope="col">Result</th><th scope="col">Found on</th></tr></thead><tbody>${badLinks.map((l) => `<tr><td><code>${esc(l.url)}</code></td><td>${l.confirmedBroken ? badge('failed', l.label) : badge('manual-review', l.label)}</td><td class="small">${l.sourcePages.slice(0, 5).map((x) => esc(x)).join('<br>')}</td></tr>`).join('')}</tbody></table></div></section>` : ''}
<section aria-labelledby="scope"><h2 id="scope">Scope</h2><dl class="ev">
<dt>Start address</dt><dd>${esc(audit.startUrl)}</dd><dt>Date</dt><dd>${esc(audit.createdAt)}</dd><dt>Standard</dt><dd>WCAG ${esc(audit.options.wcagVersion)} Level ${esc(audit.options.level)}${audit.options.aoda ? ' (AODA/IASR: 1.2.4 and 1.2.5 exempt)' : ''}</dd>
<dt>Scope</dt><dd>${audit.options.scope === 'site' ? `Site crawl, up to ${audit.options.maxPages} pages, depth ${audit.options.maxDepth}` : 'Selected pages only'}</dd><dt>Requested by</dt><dd>${esc(audit.requestedBy)}</dd><dt>Engine</dt><dd>${esc(s.engine)}</dd></dl></section>
<section aria-labelledby="method"><h2 id="method">Method and limitations</h2><ul>
<li>Pages were loaded in Chromium (Playwright) with the auditor's signed-in session, at 1280×800, then tested with axe-core and AccessPoint's own rules. Contrast was calculated from computed styles using the WCAG relative-luminance formula; displayed ratios are truncated, never rounded up.</li>
<li>Keyboard testing pressed Tab only (no clicks, no form submissions). Visible focus was judged by comparing screenshots of each element focused and unfocused.</li>
<li>200% zoom was tested as a 640×400 CSS-pixel viewport (the equivalent of 200% browser zoom in a 1280×800 window).</li>
<li>Text over images or gradients, cross-origin embedded content, closed shadow DOM, documents (PDF/Office), media captions, and the meaning of alt text and link text cannot be fully evaluated automatically. They are marked for manual review.</li>
<li>Pages that required sign-in or were access-denied are reported as not tested, never as passing.</li>
<li>If you print this report or save it as PDF, the PDF is not tagged for accessibility. Share the HTML file when an accessible version is needed.</li></ul></section>
</main><footer><p>Generated by AccessPoint on ${esc(new Date().toISOString())}.</p></footer></div></body></html>`;
}
