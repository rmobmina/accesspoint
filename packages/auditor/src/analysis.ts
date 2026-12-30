/** Summaries, root-cause grouping and regression comparison. Inferred root causes are labelled as suspected. */
import { STATUS_LABEL, criteriaFor } from '@accesspoint/core';
import type { AuditOptions, LinkResult, PageFinding, PageResult } from './types.js';

export interface RootCauseGroup {
  key: string;
  ruleId: string;
  message: string;
  wcag: string[];
  pages: number;
  elements: number;
  webPart: string | null;
  sampleSelector: string | null;
  likelyCause: string;
  recommendation: string;
}

/** Key that ignores the page, so the same component on many pages groups together. */
function groupKey(f: PageFinding): string {
  const ev = f.evidence as { foreground?: { hex: string }; background?: { hex: string } } | undefined;
  const colours = ev?.foreground ? `${ev.foreground.hex}/${ev.background?.hex}` : '';
  const html = (f.html ?? '').replace(/\s(id|class|data-[\w-]+|href|src|aria-labelledby|aria-describedby|aria-controls)="[^"]*"/g, '').replace(/>[^<]{0,200}</g, '><').slice(0, 160);
  const selTail = (f.selector ?? '').split('>').slice(-2).join('>').replace(/:nth-of-type\(\d+\)/g, '').trim();
  return [f.ruleId, colours, html || selTail, f.webPart ?? ''].join('|');
}

export function rootCauses(pages: PageResult[], minPages = 3): RootCauseGroup[] {
  const groups = new Map<string, { f: PageFinding; pages: Set<string>; elements: number }>();
  for (const p of pages)
    for (const f of p.findings) {
      if (f.status !== 'failed' && f.status !== 'manual-review') continue;
      const k = groupKey(f);
      const g = groups.get(k) ?? { f, pages: new Set(), elements: 0 };
      g.pages.add(p.url);
      g.elements++;
      groups.set(k, g);
    }
  const total = pages.filter((p) => p.status === 'scanned').length;
  return [...groups.entries()]
    .filter(([, g]) => g.pages.size >= Math.min(minPages, Math.max(2, total)))
    .map(([key, g]) => {
      const share = g.pages.size / Math.max(1, total);
      const where = g.f.webPart ?? (/header|nav|footer|banner/i.test(g.f.selector ?? '') ? 'a shared header, navigation or footer' : null);
      return {
        key,
        ruleId: g.f.ruleId,
        message: g.f.message,
        wcag: g.f.wcag,
        pages: g.pages.size,
        elements: g.elements,
        webPart: g.f.webPart ?? null,
        sampleSelector: g.f.selector ?? null,
        likelyCause:
          share >= 0.8
            ? `Suspected: appears on ${Math.round(share * 100)}% of scanned pages, so it likely comes from the site theme, template${where ? ` or ${where}` : ''}.`
            : `Suspected: the same issue repeats on ${g.pages.size} pages${where ? ` in ${where}` : ''}, so it may come from a reused component.`,
        recommendation: share >= 0.8 ? 'Fix it once in the shared theme/template/navigation (site owner or SharePoint admin), then rescan.' : 'Check whether these pages reuse the same component or snippet; fix the source once, then rescan.',
      };
    })
    .sort((a, b) => b.pages * b.elements - a.pages * a.elements);
}

export function summarize(pages: PageResult[], links: LinkResult[], opts: AuditOptions) {
  const all = pages.flatMap((p) => p.findings);
  const req = all.filter((f) => f.level === 'requirement');
  const count = (pred: (f: PageFinding) => boolean) => all.filter(pred).length;
  const criteria = criteriaFor(opts.wcagVersion, opts.level, { aoda: opts.aoda });
  const failedSc = new Set(req.filter((f) => f.status === 'failed').flatMap((f) => f.wcag));
  const reviewSc = new Set(req.filter((f) => f.status === 'manual-review' || f.status === 'unable-to-test').flatMap((f) => f.wcag));
  const scanned = pages.filter((p) => p.status === 'scanned');
  const passRules = scanned.reduce((n, p) => n + p.passes.length, 0);
  const failRules = scanned.reduce((n, p) => n + new Set(p.findings.filter((f) => f.status === 'failed' && f.ruleId.startsWith('axe:')).map((f) => f.ruleId)).size, 0);
  return {
    pagesDiscovered: pages.length,
    pagesScanned: scanned.length,
    pagesUnauthorized: pages.filter((p) => p.status === 'unauthorized').length,
    pagesErrored: pages.filter((p) => p.status === 'error').length,
    failed: count((f) => f.status === 'failed' && f.level === 'requirement'),
    recommendations: count((f) => f.status === 'failed' && f.level === 'best-practice'),
    manualReview: count((f) => f.status === 'manual-review'),
    unableToTest: count((f) => f.status === 'unable-to-test'),
    bySeverity: Object.fromEntries(['critical', 'serious', 'moderate', 'minor'].map((s) => [s, count((f) => f.status === 'failed' && f.severity === s)])),
    /** axe rule-level pass rate across pages; explicitly NOT a compliance score. */
    /** axe rule × page combinations that passed / failed (denominators for the dashboard). */
    automatedRulesPassed: passRules,
    automatedRulesFailed: failRules,
    automatedRulePassRate: passRules + failRules ? Math.round((passRules / (passRules + failRules)) * 1000) / 10 : null,
    brokenLinks: links.filter((l) => l.confirmedBroken).length,
    linksNeedingReview: links.filter((l) => !l.confirmedBroken && !['ok', 'redirect'].includes(l.outcome)).length,
    linksChecked: links.length,
    documentsFound: new Set(pages.flatMap((p) => p.documents.map((d) => d.href))).size,
    criteria: criteria.map((c) => ({
      id: c.id,
      name: c.name,
      level: c.level,
      automation: c.automation,
      // Only "failed" can be concluded automatically. Nothing is "passed" without a person.
      status: failedSc.has(c.id) ? 'failed' : 'manual-review',
      hasAutomatedSignals: reviewSc.has(c.id),
      statusLabel: failedSc.has(c.id) ? STATUS_LABEL.failed : STATUS_LABEL['manual-review'],
      findings: req.filter((f) => f.wcag.includes(c.id)).length,
    })),
    disclaimer: 'Automated testing finds some, not all, accessibility barriers. This audit does not certify WCAG or AODA compliance. Criteria marked "Manual review required" must be checked by a person.',
  };
}

export function compare(current: PageResult[], previous: PageResult[]) {
  const fp = (ps: PageResult[]) => new Map(ps.flatMap((p) => p.findings.filter((f) => f.status === 'failed' || f.status === 'manual-review').map((f) => [f.fingerprint, { f, url: p.url }] as const)));
  const cur = fp(current),
    prev = fp(previous);
  const curUrls = new Set(current.map((p) => p.url)),
    prevUrls = new Set(previous.map((p) => p.url));
  const prevPages = new Map(previous.map((p) => [p.url, p]));
  return {
    newIssues: [...cur.entries()].filter(([k]) => !prev.has(k)).map(([, v]) => ({ url: v.url, ruleId: v.f.ruleId, message: v.f.message })),
    resolvedIssues: [...prev.entries()].filter(([k, v]) => !cur.has(k) && curUrls.has(v.url)).map(([, v]) => ({ url: v.url, ruleId: v.f.ruleId, message: v.f.message })),
    persistentIssues: [...cur.keys()].filter((k) => prev.has(k)).length,
    newPages: [...curUrls].filter((u) => !prevUrls.has(u)),
    removedPages: [...prevUrls].filter((u) => !curUrls.has(u)),
    changedPages: current.filter((p) => prevPages.has(p.url) && prevPages.get(p.url)!.fingerprint !== p.fingerprint).map((p) => p.url),
  };
}
