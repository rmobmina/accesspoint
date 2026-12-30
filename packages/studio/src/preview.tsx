/** Sandboxed preview iframe + rendered-output checks (computed-style contrast, clipping, axe-core). */
import { evaluateContrastRgb, parseColor, composite, isLargeText, pxToPt, criterionFromAxeTag, axeTagsFor, type ContrastEvidence, type Finding, type RGB, type WcagVersion, type Conformance } from '@accesspoint/core';
import { useEffect, useRef, useState } from 'react';
import type { AxeResults } from 'axe-core';
import { buildPreviewDoc } from './sanitize';
import { useApp } from './config';

export interface PreviewProps {
  /** Already-sanitised body HTML. */
  html: string;
  css?: string;
  extraCss?: string;
  title: string;
  width?: number | '100%';
  /** CSS filter applied to the frame (simulations). */
  filter?: string;
  zoom?: number;
  minHeight?: number;
  onLoad?: (doc: Document) => void;
}

export function Preview(p: PreviewProps) {
  const ref = useRef<HTMLIFrameElement>(null);
  const { config } = useApp();
  const [h, setH] = useState(p.minHeight ?? 200);
  const doc = buildPreviewDoc(p.html, { css: p.css, extraCss: p.extraCss, allowedImageHosts: config.preview.allowedImageHosts });
  useEffect(() => {
    const f = ref.current;
    if (!f) return;
    const onLoad = () => {
      const d = f.contentDocument;
      if (!d) return;
      if (p.zoom && p.zoom !== 1) (d.documentElement.style as unknown as Record<string, string>).zoom = String(p.zoom);
      setH(Math.max(p.minHeight ?? 120, Math.min(2400, d.documentElement.scrollHeight + 4)));
      p.onLoad?.(d);
    };
    f.addEventListener('load', onLoad);
    return () => f.removeEventListener('load', onLoad);
  });
  return (
    <div style={{ overflowX: 'auto' }} tabIndex={0} role="region" aria-label={`${p.title} (scrollable)`}>
      <iframe
        ref={ref}
        className="ap-preview-frame"
        title={p.title}
        sandbox="allow-same-origin"
        referrerPolicy="no-referrer"
        srcDoc={doc}
        style={{ width: p.width === '100%' || !p.width ? '100%' : p.width, height: h, filter: p.filter }}
      />
    </div>
  );
}

// ---------------- Rendered checks ----------------

export interface ElementContrast {
  selector: string;
  tag: string;
  text: string;
  fontSizePx: number;
  fontWeight: number;
  evidence: ContrastEvidence | null;
  status: 'passed' | 'failed' | 'manual-review' | 'not-applicable';
  reason?: string;
}

const describe = (el: Element): string => {
  const parts: string[] = [];
  let cur: Element | null = el;
  while (cur && cur.tagName !== 'BODY' && parts.length < 4) {
    const parent: Element | null = cur.parentElement;
    const idx = parent ? Array.from(parent.children).filter((c) => c.tagName === cur!.tagName).indexOf(cur) + 1 : 1;
    parts.unshift(`${cur.tagName.toLowerCase()}${cur.id ? `#${cur.id}` : ''}:nth-of-type(${idx})`);
    cur = parent;
  }
  return parts.join(' > ');
};

/** Walk ancestors, compositing background colours. Returns null + reason when it can't be determined. */
function effectiveBackground(el: Element, win: Window): { bg: RGB | null; reason?: string } {
  const layers: { r: number; g: number; b: number; a: number }[] = [];
  let cur: Element | null = el;
  while (cur) {
    const cs = win.getComputedStyle(cur);
    if (cs.backgroundImage && cs.backgroundImage !== 'none') return { bg: null, reason: 'Background image or gradient behind the text: contrast cannot be calculated reliably.' };
    if (parseFloat(cs.opacity) < 1) return { bg: null, reason: `An ancestor has opacity ${cs.opacity}; the rendered colours differ from the declared ones.` };
    const c = parseColor(cs.backgroundColor);
    if (c && c.a > 0) {
      layers.push(c);
      if (c.a >= 1) break;
    }
    cur = cur.parentElement;
  }
  let bg: RGB = { r: 255, g: 255, b: 255 }; // iframe canvas is white
  for (let i = layers.length - 1; i >= 0; i--) bg = composite(layers[i], bg);
  return { bg };
}

export function checkRenderedContrast(doc: Document, version: WcagVersion, level: Conformance): ElementContrast[] {
  const win = doc.defaultView!;
  const out: ElementContrast[] = [];
  const all = doc.body.querySelectorAll('*');
  for (const el of Array.from(all)) {
    const ownText = Array.from(el.childNodes)
      .filter((n) => n.nodeType === 3)
      .map((n) => n.textContent ?? '')
      .join('')
      .trim();
    if (!ownText) continue;
    const cs = win.getComputedStyle(el);
    if (cs.display === 'none' || cs.visibility === 'hidden') continue;
    const rect = el.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) continue;
    const fontSizePx = parseFloat(cs.fontSize);
    const fontWeight = parseInt(cs.fontWeight, 10) || 400;
    const fg = parseColor(cs.color);
    const base = { selector: describe(el), tag: el.tagName.toLowerCase(), text: ownText.slice(0, 80), fontSizePx, fontWeight };
    if (!fg) {
      out.push({ ...base, evidence: null, status: 'manual-review', reason: `Unrecognised colour "${cs.color}".` });
      continue;
    }
    const { bg, reason } = effectiveBackground(el, win);
    if (!bg) {
      out.push({ ...base, evidence: null, status: 'manual-review', reason });
      continue;
    }
    const ev = evaluateContrastRgb(fg, bg, { fontSizePx, fontWeight, version, level });
    out.push({ ...base, evidence: ev, status: ev.status });
  }
  return out;
}

export function contrastToFindings(rows: ElementContrast[]): Finding[] {
  return rows
    .filter((r) => r.status !== 'passed')
    .map((r) => ({
      ruleId: 'rendered-contrast',
      status: r.status === 'failed' ? 'failed' : r.status === 'manual-review' ? 'manual-review' : 'not-applicable',
      category: 'wcag',
      level: 'requirement',
      certainty: r.status === 'failed' ? 'confirmed' : 'suspected',
      severity: 'serious',
      wcag: ['1.4.3'],
      message: r.evidence
        ? `"${r.text}" (${r.tag}, ${r.fontSizePx}px / ${pxToPt(r.fontSizePx).toFixed(1)}pt, weight ${r.fontWeight}${isLargeText(r.fontSizePx, r.fontWeight) ? ', large text' : ''}): ${r.evidence.explanation}`
        : `"${r.text}" (${r.tag}): ${r.reason}`,
      snippet: r.selector,
      evidence: r.evidence ? { foreground: r.evidence.foreground.hex, background: r.evidence.background.hex, ratio: r.evidence.ratioDisplay, formula: r.evidence.formula } : undefined,
    }));
}

/** Text that overflows a clipping container (suspected loss of content, WCAG 1.4.4). */
export function checkClipping(doc: Document): Finding[] {
  const win = doc.defaultView!;
  const out: Finding[] = [];
  for (const el of Array.from(doc.body.querySelectorAll('*'))) {
    const cs = win.getComputedStyle(el);
    const clipsY = ['hidden', 'clip'].includes(cs.overflowY);
    const clipsX = ['hidden', 'clip'].includes(cs.overflowX);
    if ((clipsY && el.scrollHeight > el.clientHeight + 1) || (clipsX && el.scrollWidth > el.clientWidth + 1 && cs.textOverflow !== 'ellipsis')) {
      out.push({
        ruleId: 'rendered-clipping',
        status: 'failed',
        category: 'wcag',
        level: 'requirement',
        certainty: 'suspected',
        severity: 'serious',
        wcag: ['1.4.4'],
        message: `Content is cut off: <${el.tagName.toLowerCase()}> is ${el.clientWidth}×${el.clientHeight}px but its content needs ${el.scrollWidth}×${el.scrollHeight}px, and overflow is hidden.`,
        snippet: describe(el),
        suggestion: 'Use min-height instead of height, or remove overflow: hidden.',
      });
    }
  }
  if (doc.documentElement.scrollWidth > (win.innerWidth || doc.documentElement.clientWidth) + 1)
    out.push({
      ruleId: 'rendered-horizontal-scroll',
      status: 'failed',
      category: 'wcag',
      level: 'requirement',
      certainty: 'suspected',
      severity: 'moderate',
      wcag: ['1.4.10'],
      message: `The content is ${doc.documentElement.scrollWidth}px wide in a ${win.innerWidth}px viewport and causes horizontal scrolling (relevant to WCAG 2.1 Reflow at 320px).`,
    });
  return out;
}

const AXE_IMPACT: Record<string, Finding['severity']> = { critical: 'critical', serious: 'serious', moderate: 'moderate', minor: 'minor' };

let axeSource: Promise<string> | null = null;

/**
 * Create an axe-core instance bound to the preview frame's window/document.
 * The sandbox blocks scripts inside the frame, so axe cannot be injected there. Instead axe's
 * source (bundled, never from a CDN) is evaluated in the parent with the frame's window and document
 * as its globals, so its DOM and instanceof checks resolve in the frame's realm. Timers come from
 * the parent because a script-less frame does not run them.
 */
async function axeForFrame(doc: Document): Promise<typeof import('axe-core')> {
  axeSource ??= import('axe-core/axe.min.js?raw').then((m) => m.default);
  const src = await axeSource;
  const fw = doc.defaultView as (Window & Record<string, unknown>) | null;
  if (!fw) throw new Error('preview frame has no window');
  const own: Record<string, unknown> = {
    setTimeout: window.setTimeout.bind(window),
    clearTimeout: window.clearTimeout.bind(window),
    setInterval: window.setInterval.bind(window),
    clearInterval: window.clearInterval.bind(window),
    requestAnimationFrame: window.requestAnimationFrame.bind(window),
    Promise: window.Promise,
    performance: window.performance,
  };
  const proxy = new Proxy(fw, {
    get: (t, k) => {
      if (typeof k === 'string' && k in own) return own[k];
      const v = (t as Record<string | symbol, unknown>)[k];
      return typeof v === 'function' && typeof k === 'string' && !/^[A-Z]/.test(k) ? (v as (...a: unknown[]) => unknown).bind(t) : v;
    },
    set: (t, k, v) => {
      (t as Record<string | symbol, unknown>)[k] = v;
      return true;
    },
  });
  // May throw EvalError if a host page's Content Security Policy forbids eval; reported as "unable to test".
  return new Function('window', 'document', `${src}\n;return window.axe || axe;`)(proxy, doc);
}

/**
 * Run axe-core against the preview document.
 * If axe cannot run, we say so ("unable to test") rather than reporting a pass.
 */
export async function runAxe(doc: Document, version: WcagVersion, level: Conformance): Promise<{ findings: Finding[]; passes: number; error?: string }> {
  try {
    const axe = await axeForFrame(doc);
    const res = (await axe.run(doc as unknown as Element, {
      runOnly: { type: 'tag', values: [...axeTagsFor(version, level), 'best-practice'] },
      resultTypes: ['violations', 'incomplete'],
      rules: { 'color-contrast': { enabled: false }, 'page-has-heading-one': { enabled: false }, region: { enabled: false }, 'landmark-one-main': { enabled: false } },
    } as never)) as unknown as AxeResults;
    const map = (r: (typeof res.violations)[number], status: Finding['status']): Finding[] =>
      r.nodes.map((n) => {
        const wcag = r.tags.map(criterionFromAxeTag).filter(Boolean) as string[];
        return {
          ruleId: `axe:${r.id}`,
          status,
          category: wcag.length ? 'wcag' : 'quality',
          level: wcag.length ? 'requirement' : 'best-practice',
          certainty: status === 'failed' ? 'confirmed' : 'suspected',
          severity: AXE_IMPACT[r.impact ?? 'moderate'] ?? 'moderate',
          wcag,
          message: `${r.help}. ${n.failureSummary?.split('\n').slice(1).join(' ') ?? ''}`.trim(),
          snippet: n.html.slice(0, 240),
          suggestion: r.helpUrl,
        } as Finding;
      });
    return { findings: [...res.violations.flatMap((r) => map(r, 'failed')), ...res.incomplete.flatMap((r) => map(r, 'manual-review'))], passes: res.passes?.length ?? 0 };
  } catch (e) {
    return { findings: [], passes: 0, error: `axe-core could not run in this preview (${(e as Error).message}). Status: unable to test. Contrast and clipping checks above still apply.` };
  }
}
