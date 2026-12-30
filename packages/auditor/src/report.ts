/** Exports: accessible self-contained HTML, Excel workbook, CSV and JSON. */
import { STATUS_LABEL, toCsv } from '@accesspoint/core';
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
export function toHtml(audit: AuditRow, pages: Pages, links: LinkResult[], opts: { embed?: boolean; audience?: 'executive' | 'remediation' | 'technical' } = {}): string {
  const s = (audit.summary ?? {}) as Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
  const audience = opts.audience ?? 'technical';
  const dir = evidenceDir(audit.id);
  const img = (file: string | undefined, alt: string) => {
    if (!file) return '';
    if (!opts.embed) return `<p><a href="evidence/${esc(file)}">${esc(alt)} (screenshot)</a></p>`;
    const p = join(dir, file);
    if (!existsSync(p)) return '';
    return `<figure><img src="data:image/png;base64,${readFileSync(p).toString('base64')}" alt="${esc(alt)}" style="max-width:100%;border:1px solid #757575"><figcaption>${esc(alt)}</figcaption></figure>`;
  };
  const badge = (st: string) => `<span class="b ${st}">${{ passed: '✓', failed: '✕', 'manual-review': '⚑', 'unable-to-test': '?', 'not-applicable': '–', 'not-scanned': '○' }[st] ?? ''} ${esc(STATUS_LABEL[st as keyof typeof STATUS_LABEL] ?? st)}</span>`;
  const findingsHtml = (p: PageResult) =>
    p.findings
      .filter((f) => audience === 'technical' || f.status !== 'passed')
      .map((f) => {
        const ev = f.evidence as Record<string, any> | undefined; // eslint-disable-line @typescript-eslint/no-explicit-any
        const math = ev?.formula
          ? `<p class="math">Foreground ${esc(ev.foreground.hex)} → L = ${Number(ev.foreground.luminance).toFixed(5)}; background ${esc(ev.background.hex)} → L = ${Number(ev.background.luminance).toFixed(5)}; ${esc(ev.formula)}; required ${esc(ev.required)}:1 (${esc(ev.kind)}, ${esc(ev.fontSizePx)}px / ${Number(ev.fontSizePt).toFixed(1)}pt, weight ${esc(ev.fontWeight)})</p>`
          : '';
        return `<li>${badge(f.status)} ${f.marker ? `<strong>[${f.marker}]</strong> ` : ''}${esc(f.message)}
<br><small>${esc(f.category.toUpperCase())} · ${f.level === 'requirement' ? 'Requirement' : 'Best practice'} · ${f.certainty === 'confirmed' ? 'Confirmed' : 'Suspected'} · ${esc(f.severity)}${f.wcag.length ? ' · WCAG ' + esc(f.wcag.join(', ')) : ''}${f.webPart ? ' · Web part: ' + esc(f.webPart) : ''}</small>
${audience === 'technical' && f.selector ? `<br><code>${esc(f.selector)}</code>` : ''}${audience === 'technical' && f.html ? `<pre>${esc(f.html)}</pre>` : ''}${math}${f.suggestion ? `<p>Fix: ${/^https?:/.test(f.suggestion) ? `<a href="${esc(f.suggestion)}">guidance</a>` : esc(f.suggestion)}</p>` : ''}</li>`;
      })
      .join('\n');
  const pageSections = pages
    .map(
      (p, i) => `<section aria-labelledby="p${i}"><h3 id="p${i}">${esc(p.title || p.url)}</h3>
<p><a href="${esc(p.url)}">${esc(p.url)}</a> · ${esc(p.status)}${p.error ? ' · ' + esc(p.error) : ''} · scanned ${esc(p.scannedAt)} · viewport ${p.viewport.width}×${p.viewport.height}</p>
${audience !== 'executive' ? `<ul class="f">${findingsHtml(p)}</ul>` : ''}
${audience === 'technical' ? img(p.shots.annotated ?? p.shots.full, `Annotated screenshot of ${p.title || p.url}; numbered boxes match the findings above`) + img(p.shots.focus, `Keyboard focus order of ${p.title || p.url}`) + img(p.shots.resize, `${p.title || p.url} at 200% zoom`) : ''}
${audience === 'technical' ? `<details><summary>Coverage</summary><ul>${Object.entries(p.coverage).map(([k, v]) => `<li>${esc(k)}: ${esc(v)}</li>`).join('')}</ul></details>` : ''}
</section>`,
    )
    .join('\n');
  const rc = (s.rootCauses ?? []) as { message: string; pages: number; elements: number; likelyCause: string; recommendation: string }[];
  const cmp = s.comparison;
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>AccessPoint audit: ${esc(audit.startUrl)}</title>
<style>body{font-family:Segoe UI,Arial,sans-serif;max-width:1100px;margin:auto;padding:16px;color:#1A1A1A;line-height:1.5}a{color:#0F5BA8}.b{font-weight:700;border:1px solid currentColor;border-radius:999px;padding:0 8px;white-space:nowrap}.b.failed{color:#B10E1C}.b.passed{color:#0E700E}.b.manual-review{color:#8A5300}.b.unable-to-test{color:#4D4D4D}
table{border-collapse:collapse}th,td{border:1px solid #757575;padding:4px 8px;text-align:left}pre{white-space:pre-wrap;background:#F5F5F5;padding:6px;font-size:.85em}.math{font-family:Consolas,monospace;font-size:.9em;background:#F5F5F5;padding:6px}ul.f>li{margin-bottom:10px}:focus-visible{outline:3px solid #0F6CBD}</style></head><body>
<header><h1>Accessibility audit report</h1><p>${esc(audience === 'executive' ? 'Executive summary' : audience === 'remediation' ? 'Remediation report for content owners' : 'Detailed technical report')}</p></header>
<main>
<section aria-labelledby="scope"><h2 id="scope">Scope</h2><dl>
<dt>Start URL</dt><dd>${esc(audit.startUrl)}</dd><dt>Date</dt><dd>${esc(audit.createdAt)}</dd><dt>Standard</dt><dd>WCAG ${esc(audit.options.wcagVersion)} Level ${esc(audit.options.level)}${audit.options.aoda ? ' (AODA/IASR: 1.2.4 and 1.2.5 exempt)' : ''}</dd>
<dt>Scope</dt><dd>${audit.options.scope === 'site' ? `Site crawl, up to ${audit.options.maxPages} pages, depth ${audit.options.maxDepth}` : 'Selected pages only'}</dd><dt>Requested by</dt><dd>${esc(audit.requestedBy)}</dd><dt>Engine</dt><dd>${esc(s.engine)}</dd></dl></section>
<section aria-labelledby="sum"><h2 id="sum">Summary</h2>
<p><strong>${esc(s.disclaimer)}</strong></p>
<table><caption>Results</caption><tbody>
<tr><th scope="row">Pages scanned</th><td>${esc(s.pagesScanned)} of ${esc(s.pagesDiscovered)} discovered${s.pagesNotScannedLimit ? ` (${esc(s.pagesNotScannedLimit)} more not scanned: page limit)` : ''}</td></tr>
<tr><th scope="row">Pages not tested (sign-in or access denied)</th><td>${esc(s.pagesUnauthorized)}</td></tr>
<tr><th scope="row">Pages with errors</th><td>${esc(s.pagesErrored)}</td></tr>
<tr><th scope="row">Failed checks (requirements)</th><td>${esc(s.failed)} (critical ${esc(s.bySeverity?.critical)}, serious ${esc(s.bySeverity?.serious)}, moderate ${esc(s.bySeverity?.moderate)}, minor ${esc(s.bySeverity?.minor)})</td></tr>
<tr><th scope="row">Recommendations (best practice)</th><td>${esc(s.recommendations)}</td></tr>
<tr><th scope="row">Manual reviews required</th><td>${esc(s.manualReview)}</td></tr>
<tr><th scope="row">Could not test</th><td>${esc(s.unableToTest)}</td></tr>
<tr><th scope="row">Broken links (confirmed)</th><td>${esc(s.brokenLinks)} of ${esc(s.linksChecked)} checked; ${esc(s.linksNeedingReview)} need review (sign-in, throttled or temporary errors)</td></tr>
<tr><th scope="row">Automated rule pass rate</th><td>${s.automatedRulePassRate ?? 'n/a'}% (axe-core rules; not a compliance score)</td></tr>
</tbody></table></section>
${cmp ? `<section aria-labelledby="cmp"><h2 id="cmp">Compared with the previous audit (${esc(cmp.previousDate)})</h2><ul><li>New issues: ${cmp.newIssues.length}</li><li>Resolved issues: ${cmp.resolvedIssues.length}</li><li>Persistent issues: ${cmp.persistentIssues}</li><li>New pages: ${cmp.newPages.length}; removed pages: ${cmp.removedPages.length}; changed pages: ${cmp.changedPages.length}</li></ul></section>` : ''}
${rc.length ? `<section aria-labelledby="rc"><h2 id="rc">Likely shared causes (fix once, fix everywhere)</h2><ol>${rc.slice(0, 20).map((r) => `<li>${esc(r.message)}<br>${esc(r.pages)} pages, ${esc(r.elements)} elements. ${esc(r.likelyCause)} ${esc(r.recommendation)}</li>`).join('')}</ol></section>` : ''}
<section aria-labelledby="crit"><h2 id="crit">Success criteria</h2><table><caption>Automated outcome per criterion. Nothing is marked passed without manual review.</caption><thead><tr><th scope="col">Criterion</th><th scope="col">Level</th><th scope="col">Result</th><th scope="col">Findings</th></tr></thead><tbody>
${((s.criteria ?? []) as { id: string; name: string; level: string; status: string; findings: number }[]).map((c) => `<tr><th scope="row">${esc(c.id)} ${esc(c.name)}</th><td>${esc(c.level)}</td><td>${badge(c.status)}</td><td>${c.findings}</td></tr>`).join('')}
</tbody></table></section>
${audience !== 'executive' ? `<section aria-labelledby="pages"><h2 id="pages">Pages</h2>${pageSections}</section>` : ''}
${links.length && audience !== 'executive' ? `<section aria-labelledby="links"><h2 id="links">Links needing attention</h2><table><caption>Only links that are not OK</caption><thead><tr><th scope="col">URL</th><th scope="col">Result</th><th scope="col">Found on</th></tr></thead><tbody>${links.filter((l) => !['ok', 'redirect'].includes(l.outcome) || l.redirects > 3).map((l) => `<tr><td>${esc(l.url)}</td><td>${l.confirmedBroken ? badge('failed') : badge('manual-review')} ${esc(l.label)}</td><td>${l.sourcePages.slice(0, 5).map((x) => esc(x)).join('<br>')}</td></tr>`).join('')}</tbody></table></section>` : ''}
<section aria-labelledby="method"><h2 id="method">Method and limitations</h2><ul>
<li>Pages were loaded in Chromium (Playwright) with the auditor's signed-in session, at 1280×800, then tested with axe-core and AccessPoint's own rules. Contrast was calculated from computed styles using the WCAG relative-luminance formula; displayed ratios are truncated, never rounded up.</li>
<li>Keyboard testing pressed Tab only (no clicks, no form submissions). Visible focus was judged by comparing screenshots of each element focused and unfocused.</li>
<li>200% zoom was tested as a 640×400 CSS-pixel viewport (the equivalent of 200% browser zoom in a 1280×800 window).</li>
<li>Text over images or gradients, cross-origin embedded content, closed shadow DOM, documents (PDF/Office), media captions, and the meaning of alt text and link text cannot be fully evaluated automatically. They are marked for manual review.</li>
<li>Pages that required sign-in or were access-denied are reported as not tested, never as passing.</li></ul></section>
</main><footer><p>Generated by AccessPoint on ${esc(new Date().toISOString())}.</p></footer></body></html>`;
}
