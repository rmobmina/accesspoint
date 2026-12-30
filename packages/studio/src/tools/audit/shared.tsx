/** Types and helpers shared by the Site Auditor views. Data shapes mirror packages/auditor (docs/API.md). */
import { getCriterion, type Finding, type Principle } from '@accesspoint/core';
import { useCallback, useEffect, useRef, useState } from 'react';
import { StatusBadge } from '../../ui';
import { useApi } from '../../api';

export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface AuditOptions {
  startUrls: string[];
  scope: 'page' | 'site';
  maxPages: number;
  maxDepth: number;
  wcagVersion: '2.0' | '2.1' | '2.2';
  level: 'A' | 'AA' | 'AAA';
  aoda: boolean;
  checkLinks: boolean;
  checkExternalLinks: boolean;
  screenshots: boolean;
  keyboard: boolean;
  textResize: boolean;
  reflow: boolean;
  exclude: string[];
  incremental: boolean;
}

export interface CriterionSummary {
  id: string;
  name: string;
  level: string;
  automation: string;
  status: 'failed' | 'manual-review';
  hasAutomatedSignals?: boolean;
  findings: number;
}

export interface RootCause {
  key: string;
  ruleId: string;
  message: string;
  wcag: string[];
  pages: number;
  elements: number;
  webPart: string | null;
  likelyCause: string;
  recommendation: string;
}

export interface AuditSummary {
  pagesDiscovered: number;
  pagesScanned: number;
  pagesUnauthorized: number;
  pagesErrored: number;
  pagesNotScannedLimit?: number;
  failed: number;
  recommendations: number;
  manualReview: number;
  unableToTest: number;
  bySeverity: Record<string, number>;
  automatedRulesPassed?: number;
  automatedRulesFailed?: number;
  automatedRulePassRate: number | null;
  brokenLinks: number;
  linksNeedingReview: number;
  linksChecked: number;
  documentsFound: number;
  criteria: CriterionSummary[];
  disclaimer: string;
  rootCauses: RootCause[];
  comparison: null | { previousAuditId: string; previousDate: string; newIssues: unknown[]; resolvedIssues: unknown[]; persistentIssues: number; newPages: string[]; removedPages: string[]; changedPages: string[] };
  engine: string;
}

export interface PageRow {
  id: string;
  url: string;
  title: string;
  status: 'scanned' | 'unauthorized' | 'error';
  error?: string;
  failed: number;
  manual: number;
}

export interface Audit {
  id: string;
  createdAt: string;
  startedAt: string | null;
  finishedAt: string | null;
  status: 'queued' | 'running' | 'completed' | 'failed' | 'cancelled';
  startUrl: string;
  requestedBy: string | null;
  options: AuditOptions;
  progress: { discovered: number; scanned: number; current?: string; phase?: string } | null;
  summary: AuditSummary | null;
  error: string | null;
  engine: string | null;
  pages?: PageRow[];
}

export type AuditFinding = Finding & {
  selector?: string;
  html?: string;
  webPart?: string;
  box?: Box;
  marker?: number;
  fingerprint: string;
  evidence?: Record<string, unknown>;
  pageId: string;
  pageUrl: string;
  pageTitle: string;
};

export interface PageDetail {
  id: string;
  url: string;
  finalUrl: string;
  title: string;
  status: string;
  error?: string;
  httpStatus: number | null;
  findings: (Omit<AuditFinding, 'pageId' | 'pageUrl' | 'pageTitle'>)[];
  shots: { full?: string; annotated?: string; focus?: string; resize?: string; reflow?: string };
  outline: { level: number; text: string; box?: Box }[];
  focusOrder: { index: number; tag: string; name: string; selector: string; box: Box | null; visibleIndicator: boolean | null }[];
  coverage: Record<string, string | number>;
  contrastPasses: { text: string; fg: string; bg: string; ratio: string }[];
  documents: { href: string; text: string; type: string }[];
  viewport: { width: number; height: number };
  scannedAt: string;
}

export interface LinkRow {
  url: string;
  sourcePages: string[];
  text: string;
  finalUrl: string | null;
  status: number | null;
  outcome: string;
  confirmedBroken: boolean;
  label: string;
  responseMs: number | null;
  redirects: number;
}

export const SEVERITIES = ['critical', 'serious', 'moderate', 'minor'] as const;
export const PRINCIPLES: Principle[] = ['Perceivable', 'Operable', 'Understandable', 'Robust'];

export const principleOf = (f: { wcag: string[] }): Principle | 'Other' => {
  const c = f.wcag[0] ? getCriterion(f.wcag[0]) : undefined;
  return c?.principle ?? 'Other';
};

export const criterionLabel = (id: string) => {
  const c = getCriterion(id);
  return c ? `${id} ${c.name}` : id;
};

export const hostPath = (u: string) => {
  try {
    const x = new URL(u);
    return `${x.host}${x.pathname === '/' ? '' : x.pathname}`;
  } catch {
    return u;
  }
};

export const siteName = (a: Audit) => {
  const first = a.pages?.find((p) => p.status === 'scanned' && p.title)?.title;
  if (first) return first.split(/\s[|–-]\s/).pop()?.trim() || first;
  return hostPath(a.startUrl);
};

export const fmtDate = (s: string | null | undefined) => (s ? new Date(s).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' }) : '–');

export const elapsed = (from: string | null, to?: string | null) => {
  if (!from) return '–';
  const s = Math.max(0, Math.round(((to ? new Date(to).getTime() : Date.now()) - new Date(from).getTime()) / 1000));
  const m = Math.floor(s / 60);
  return m ? `${m} min ${s % 60} s` : `${s} s`;
};

/** Plain-language "why this matters" for common criteria and rules. Falls back to the criterion name. */
const WHY: Record<string, string> = {
  '1.1.1': 'People who use screen readers hear the alternative text instead of seeing the image. Without it, or with a filename, they miss the information.',
  '1.3.1': 'Headings, lists and tables let screen-reader users understand the structure and jump between sections. Visual formatting alone is not announced.',
  '1.4.1': 'Information shown only by colour is lost for people with colour-vision deficiencies.',
  '1.4.3': 'Low-contrast text is hard or impossible to read for people with low vision, older users, and anyone on a bright screen or in sunlight.',
  '1.4.4': 'People with low vision enlarge text. If content is cut off at 200% zoom, they cannot read it.',
  '1.4.10': 'At high zoom or on narrow screens, content that needs horizontal scrolling is very hard to read line by line.',
  '1.4.11': 'Controls and meaningful graphics need enough contrast so people with low vision can find and use them.',
  '2.1.1': 'Many people cannot use a mouse. Everything must work with the keyboard alone.',
  '2.1.2': 'If keyboard focus gets stuck, a keyboard user cannot leave that part of the page.',
  '2.4.1': 'A way to skip repeated navigation saves keyboard and screen-reader users from tabbing through it on every page.',
  '2.4.2': 'The page title is the first thing announced and is how people find the tab they need.',
  '2.4.3': 'Focus order that does not follow the visual order confuses keyboard and screen-reader users.',
  '2.4.4': 'Screen-reader users often browse a list of links. “Click here” or “Read more” on its own does not say where the link goes.',
  '2.4.6': 'Clear headings and labels help everyone scan the page and find what they need.',
  '2.4.7': 'Keyboard users need to see where they are on the page. Without a visible focus indicator they are lost.',
  '3.1.1': 'The page language tells screen readers how to pronounce the text.',
  '3.3.2': 'Form fields need labels or instructions so people know what to enter.',
  '4.1.2': 'Assistive technology needs each control’s name, role and state to describe it and let people operate it.',
};
const RULE_WHY: Record<string, string> = {
  'anchor-missing': 'The in-page link goes nowhere, so the person clicking it is left on the same spot without explanation.',
  'image-broken': 'A broken image shows an empty box and may hide information.',
  'image-oversized': 'Oversized images slow the page down, especially on mobile and remote connections.',
  'content-clipped': 'Text that is cut off may hide information from everyone, and gets worse when people zoom.',
  'documents-linked': 'Linked PDF and Office documents must be accessible too. They are not covered by the page scan.',
  'iframe-not-inspected': 'Embedded content from another site could not be inspected and needs its own check.',
};
export const whyItMatters = (f: { ruleId: string; wcag: string[] }) => {
  const base = f.ruleId.replace(/^axe:/, '');
  return RULE_WHY[base] ?? (f.wcag.map((w) => WHY[w]).find(Boolean) || (f.wcag[0] ? `This relates to WCAG ${criterionLabel(f.wcag[0])}.` : 'This affects the quality and usability of the page.'));
};

/** Load (and cache) page details and evidence images as object URLs. */
export function useEvidence(auditId: string) {
  const { call, json } = useApi();
  const pages = useRef(new Map<string, Promise<PageDetail>>());
  const images = useRef(new Map<string, Promise<string>>());
  useEffect(
    () => () => {
      for (const p of images.current.values()) p.then((u) => URL.revokeObjectURL(u)).catch(() => undefined);
    },
    [],
  );
  const page = useCallback(
    (pageId: string) => {
      if (!pages.current.has(pageId)) pages.current.set(pageId, json<PageDetail>(`/api/audits/${auditId}/pages/${pageId}`));
      return pages.current.get(pageId)!;
    },
    [auditId, json],
  );
  const image = useCallback(
    (file: string) => {
      if (!images.current.has(file)) images.current.set(file, call(`/api/audits/${auditId}/evidence/${file}`).then(async (r) => URL.createObjectURL(await r.blob())));
      return images.current.get(file)!;
    },
    [auditId, call],
  );
  return { page, image };
}

export function usePromise<T>(p: Promise<T> | null | undefined) {
  const [state, setState] = useState<{ value?: T; error?: string; loading: boolean }>({ loading: Boolean(p) });
  useEffect(() => {
    if (!p) return setState({ loading: false });
    let live = true;
    setState({ loading: true });
    p.then((value) => live && setState({ value, loading: false })).catch((e) => live && setState({ error: (e as Error).message, loading: false }));
    return () => {
      live = false;
    };
  }, [p]);
  return state;
}

/** Crop of a full-page screenshot around a box, with the box outlined. Scales to its container. */
export function ScreenshotCrop({ src, box, pageWidth, label, pad = 48 }: { src: string; box: Box; pageWidth: number; label: string; pad?: number }) {
  const x = Math.max(0, box.x - pad);
  const y = Math.max(0, box.y - pad);
  const w = Math.min(pageWidth - x, Math.max(box.width + pad * 2, 320));
  const h = Math.max(box.height + pad * 2, 120);
  return (
    <div className="ap-crop">
      <svg viewBox={`${x} ${y} ${w} ${h}`} width="100%" style={{ display: 'block', maxHeight: 280 }} role="img" aria-label={label} preserveAspectRatio="xMinYMin meet">
        <image href={src} x={0} y={0} width={pageWidth} height={100000} preserveAspectRatio="xMinYMin meet" />
        <rect x={box.x - 3} y={box.y - 3} width={box.width + 6} height={box.height + 6} fill="none" stroke="#B42318" strokeWidth={3} rx={2} />
      </svg>
    </div>
  );
}

/** Status badge for a finding. Best-practice failures are recommendations, visually distinct from requirement failures. */
export function FindingBadge({ f }: { f: { status: AuditFinding['status']; level: AuditFinding['level'] } }) {
  if (f.status === 'failed' && f.level === 'best-practice') return <StatusBadge status="info">Recommendation</StatusBadge>;
  return <StatusBadge status={f.status} />;
}
