/**
 * Audit one page in a real browser and collect evidence for every result.
 * Never clicks, submits or types into the page; only Tab is pressed for the keyboard test.
 */
import AxeBuilder from '@axe-core/playwright';
import {
  DEFAULT_AMBIGUOUS_LINK_TEXT,
  DEFAULT_GENERIC_ALT,
  axeTagsFor,
  composite,
  criterionFromAxeTag,
  evaluateContrastRgb,
  isLargeText,
  parseColor,
  pxToPt,
  type RGB,
} from '@accesspoint/core';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import type { BrowserContext, Page } from 'playwright';
import { ANNOTATE, CLIPPED, COLLECT, FOCUS_INFO, REMOVE_ANNOTATIONS } from './browser-scripts.js';
import { settings } from './config.js';
import type { AuditOptions, Box, FocusStop, PageFinding, PageResult } from './types.js';

const VIEWPORT = { width: 1280, height: 800 };
const DOC_EXT = /\.(pdf|docx?|xlsx?|pptx?|odt|ods|odp|rtf|csv)(\?|#|$)/i;

const sha = (s: string) => createHash('sha256').update(s).digest('hex').slice(0, 16);
const run = <T>(page: Page, script: string, arg?: unknown): Promise<T> => page.evaluate(`(${script})(${JSON.stringify(arg ?? null)})`) as Promise<T>;

interface Collected {
  title: string;
  lang: string;
  texts: { selector: string; tag: string; text: string; color: string; textShadow: string; layers: string[]; reason: string | null; fontSize: number; fontWeight: number; box: Box; webPart: string | null }[];
  outline: { level: number; text: string; selector: string; box: Box; webPart: string | null }[];
  images: { src: string; alt: string | null; ariaLabel: string | null; decorative: boolean; selector: string; box: Box; webPart: string | null; naturalWidth: number; naturalHeight: number; broken: boolean }[];
  links: { href: string; raw: string; text: string; selector: string; box: Box | null; webPart: string | null; visible: boolean }[];
  missingAnchors: { href: string; text: string; selector: string; box: Box }[];
  iframes: { src: string; title: string; sameOrigin: boolean; selector: string; box: Box }[];
  webParts: { tag: string; count: number }[];
  counts: { elements: number; visible: number; interactive: number; shadowHosts: number };
  mainText: string;
  pageHeight: number;
}

export async function auditPage(ctx: BrowserContext, url: string, depth: number, opts: AuditOptions, evidenceDir: string): Promise<PageResult> {
  const page = await ctx.newPage();
  await page.setViewportSize(VIEWPORT);
  const base: PageResult = {
    url,
    finalUrl: url,
    title: '',
    lang: '',
    httpStatus: null,
    status: 'error',
    depth,
    fingerprint: '',
    findings: [],
    passes: [],
    contrastPasses: [],
    outline: [],
    images: [],
    links: [],
    documents: [],
    focusOrder: [],
    webParts: [],
    coverage: {},
    shots: {},
    viewport: VIEWPORT,
    scannedAt: new Date().toISOString(),
  };
  const pageKey = sha(url);
  const findings: PageFinding[] = [];
  const add = (f: Omit<PageFinding, 'fingerprint'>, extra = '') => findings.push({ ...f, fingerprint: sha(`${f.ruleId}|${url}|${f.selector ?? ''}|${extra}`) });

  try {
    const resp = await page.goto(url, { waitUntil: 'domcontentloaded', timeout: settings.pageTimeoutMs });
    base.httpStatus = resp?.status() ?? null;
    await page.waitForLoadState('networkidle', { timeout: 15000 }).catch(() => undefined);
    await page.waitForTimeout(800); // let SharePoint web parts finish rendering
    base.finalUrl = page.url();
    if (/login\.microsoftonline\.com|login\.live\.com|\/_forms\/default\.aspx|accessdenied\.aspx/i.test(base.finalUrl) || base.httpStatus === 401 || base.httpStatus === 403) {
      return { ...base, status: 'unauthorized', error: 'Sign-in required or access denied. The page was NOT tested and is not counted as passing. Run `npm run login` (auditor) with an account that can read it.' };
    }
    if (base.httpStatus && base.httpStatus >= 400) return { ...base, status: 'error', error: `The page returned HTTP ${base.httpStatus}.` };

    // Lazy-loaded web parts: scroll through the page once.
    await page.evaluate(`(async () => { const h = document.documentElement.scrollHeight; for (let y = 0; y < Math.min(h, 30000); y += 700) { window.scrollTo(0, y); await new Promise(r => setTimeout(r, 60)); } window.scrollTo(0, 0); })()`);
    await page.waitForTimeout(300);

    const c = await run<Collected>(page, COLLECT, { maxText: 3000 });
    base.title = c.title;
    base.lang = c.lang;
    base.fingerprint = sha(c.mainText + JSON.stringify(c.outline.map((o) => [o.level, o.text])));
    base.outline = c.outline.map((o) => ({ level: o.level, text: o.text, box: o.box }));
    base.images = c.images.map((i) => ({ src: i.src, alt: i.alt, decorative: i.decorative }));
    base.links = c.links.filter((l) => /^https?:/i.test(l.href)).map((l) => ({ href: l.href, text: l.text }));
    base.documents = c.links.filter((l) => DOC_EXT.test(l.href)).map((l) => ({ href: l.href, text: l.text, type: (l.href.match(DOC_EXT)?.[1] ?? '').toLowerCase() }));
    base.webParts = c.webParts;

    // ---------- axe-core ----------
    const axe = await new AxeBuilder({ page })
      .withTags([...axeTagsFor(opts.wcagVersion, opts.level), 'best-practice'])
      // color-contrast is replaced by the evidence-producing contrast engine below.
      // (Set inside options(): options() overrides disableRules().)
      .options({ resultTypes: ['violations', 'incomplete'], rules: { 'color-contrast': { enabled: false }, 'color-contrast-enhanced': { enabled: false } } })
      .analyze();
    base.passes = axe.passes.map((p) => ({ rule: p.id, count: p.nodes.length }));
    const boxesFor = async (selectors: string[]) =>
      run<(Box & { webPart: string | null })[] | null[]>(
        page,
        `(sels) => sels.map((s) => { try { const el = document.querySelector(s); if (!el) return null; const r = el.getBoundingClientRect(); const wp = el.closest('[data-sp-feature-tag]'); return { x: Math.round(r.left + scrollX), y: Math.round(r.top + scrollY), width: Math.round(r.width), height: Math.round(r.height), webPart: wp ? wp.getAttribute('data-sp-feature-tag') : null }; } catch (e) { return null; } })`,
        selectors,
      );
    for (const [list, status] of [
      [axe.violations, 'failed'],
      [axe.incomplete, 'manual-review'],
    ] as const) {
      for (const r of list) {
        const wcag = r.tags.map(criterionFromAxeTag).filter(Boolean) as string[];
        const sels = r.nodes.map((n) => (typeof n.target[0] === 'string' ? n.target[0] : String(n.target[0])));
        const boxes = await boxesFor(sels);
        r.nodes.forEach((n, i) => {
          const b = boxes[i];
          add(
            {
              ruleId: `axe:${r.id}`,
              status,
              category: wcag.length ? 'wcag' : 'quality',
              level: wcag.length ? 'requirement' : 'best-practice',
              certainty: status === 'failed' ? 'confirmed' : 'suspected',
              severity: (r.impact as PageFinding['severity']) ?? 'moderate',
              wcag,
              message: `${r.help}.${n.failureSummary ? ' ' + n.failureSummary.replace(/\n+/g, ' ').replace(/^Fix (any|all) of the following:\s*/i, '') : ''}`,
              selector: sels[i],
              html: n.html.slice(0, 600),
              webPart: b?.webPart ?? undefined,
              box: b ? { x: b.x, y: b.y, width: b.width, height: b.height } : undefined,
              suggestion: r.helpUrl,
              evidence: { axeRule: r.id, axeVersion: axe.testEngine.version, target: n.target },
            },
            sels[i],
          );
        });
      }
    }

    // ---------- Contrast with full calculations ----------
    let contrastChecked = 0;
    for (const t of c.texts) {
      const fg = parseColor(t.color);
      if (!fg) continue;
      const kindLabel = `${t.fontSize}px (${pxToPt(t.fontSize).toFixed(1)}pt), weight ${t.fontWeight}${isLargeText(t.fontSize, t.fontWeight) ? ' = large text' : ''}`;
      if (t.reason) {
        add({ ruleId: 'contrast', status: 'manual-review', category: 'wcag', level: 'requirement', certainty: 'suspected', severity: 'serious', wcag: ['1.4.3'], message: `"${t.text}": ${t.reason}`, selector: t.selector, box: t.box, webPart: t.webPart ?? undefined, evidence: { color: t.color, font: kindLabel } }, t.selector);
        continue;
      }
      let bg: RGB = { r: 255, g: 255, b: 255 };
      for (let i = t.layers.length - 1; i >= 0; i--) {
        const l = parseColor(t.layers[i]);
        if (l) bg = composite(l, bg);
      }
      const ev = evaluateContrastRgb(fg, bg, { fontSizePx: t.fontSize, fontWeight: t.fontWeight, version: opts.wcagVersion, level: opts.level === 'A' ? 'AA' : opts.level });
      contrastChecked++;
      if (ev.status === 'passed') {
        if (base.contrastPasses.length < 400) base.contrastPasses.push({ selector: t.selector, text: t.text, fg: ev.foreground.hex, bg: ev.background.hex, ratio: ev.ratioDisplay });
        continue;
      }
      if (opts.level === 'A') continue; // 1.4.3 is AA
      add(
        {
          ruleId: 'contrast',
          status: 'failed',
          category: 'wcag',
          level: 'requirement',
          certainty: t.textShadow && t.textShadow !== 'none' ? 'suspected' : 'confirmed',
          severity: 'serious',
          wcag: [ev.threshold!.criterion],
          message: `"${t.text}" has contrast ${ev.ratioDisplay}; ${ev.kind.replace('-', ' ')} needs ${ev.threshold!.ratio}:1. Text ${ev.foreground.hex} on ${ev.background.hex}, ${kindLabel}.${t.textShadow && t.textShadow !== 'none' ? ' A text-shadow is present and may improve legibility: verify visually.' : ''}`,
          selector: t.selector,
          box: t.box,
          webPart: t.webPart ?? undefined,
          suggestion: `Open the Colour Lab replacement finder with ${ev.foreground.hex} on ${ev.background.hex}.`,
          evidence: {
            foreground: { hex: ev.foreground.hex, rgb: ev.foreground.rgb, normalized: ev.foreground.normalized, linear: ev.foreground.linear, luminance: ev.foreground.luminance, composited: ev.foreground.composited },
            background: { hex: ev.background.hex, rgb: ev.background.rgb, normalized: ev.background.normalized, linear: ev.background.linear, luminance: ev.background.luminance, layers: t.layers },
            ratio: ev.ratio,
            ratioDisplay: ev.ratioDisplay,
            formula: ev.formula,
            required: ev.threshold!.ratio,
            fontSizePx: t.fontSize,
            fontSizePt: pxToPt(t.fontSize),
            fontWeight: t.fontWeight,
            kind: ev.kind,
          },
        },
        `${ev.foreground.hex}/${ev.background.hex}`,
      );
    }

    // ---------- Custom content checks (alt text quality, link text, headings, anchors, iframes) ----------
    const generic = new Set(DEFAULT_GENERIC_ALT);
    for (const im of c.images) {
      const alt = (im.alt ?? im.ariaLabel ?? '').trim().toLowerCase();
      if (im.broken) add({ ruleId: 'image-broken', status: 'failed', category: 'quality', level: 'best-practice', certainty: 'confirmed', severity: 'moderate', wcag: [], message: `Image failed to load: ${im.src.slice(0, 200)}`, selector: im.selector, box: im.box, webPart: im.webPart ?? undefined }, im.src);
      if (alt && (generic.has(alt) || /\.(png|jpe?g|gif|svg|webp)$/.test(alt) || /^(img|dsc|image)[-_ ]?\d+/.test(alt)))
        add({ ruleId: 'image-alt-generic', status: 'failed', category: 'wcag', level: 'requirement', certainty: 'confirmed', severity: 'serious', wcag: ['1.1.1'], message: `Image alternative text "${im.alt ?? im.ariaLabel}" is generic or a filename.`, selector: im.selector, box: im.box, webPart: im.webPart ?? undefined, suggestion: im.webPart ? `Edit the ${im.webPart} → Alternative text.` : 'Describe the purpose of the image.' }, im.src);
      if (im.naturalWidth > 0 && im.box.width > 0 && im.naturalWidth > im.box.width * 3 && im.naturalWidth > 1600)
        add({ ruleId: 'image-oversized', status: 'failed', category: 'quality', level: 'best-practice', certainty: 'confirmed', severity: 'minor', wcag: [], message: `Image is ${im.naturalWidth}px wide but shown at ${im.box.width}px. Resize it to speed up the page (Image Workshop).`, selector: im.selector, box: im.box, webPart: im.webPart ?? undefined }, im.src);
    }
    const ambiguous = new Set(DEFAULT_AMBIGUOUS_LINK_TEXT);
    for (const l of c.links) {
      if (!l.visible) continue;
      const t = l.text.toLowerCase().replace(/[.:!…]+$/, '').trim();
      if (ambiguous.has(t))
        add({ ruleId: 'link-ambiguous', status: 'manual-review', category: 'wcag', level: 'requirement', certainty: 'suspected', severity: 'moderate', wcag: ['2.4.4'], message: `Link text "${l.text}" may not describe its destination (${l.href.slice(0, 120)}). It passes if the surrounding sentence makes the purpose clear.`, selector: l.selector, box: l.box ?? undefined, webPart: l.webPart ?? undefined, suggestion: l.webPart === 'Quick links' ? 'Edit the Quick Links web part → select the link → change its Title.' : 'Rewrite the link text to say where it goes.' }, l.href);
    }
    for (const a of c.missingAnchors)
      add({ ruleId: 'anchor-missing', status: 'failed', category: 'quality', level: 'best-practice', certainty: 'confirmed', severity: 'moderate', wcag: [], message: `In-page link "${a.text}" points to ${a.href}, which does not exist on this page.`, selector: a.selector, box: a.box }, a.href);
    for (const f of c.iframes.filter((x) => !x.sameOrigin))
      add({ ruleId: 'iframe-not-inspected', status: 'unable-to-test', category: 'wcag', level: 'requirement', certainty: 'suspected', severity: 'moderate', wcag: [], message: `Embedded content from ${(() => { try { return new URL(f.src).host; } catch { return 'another site'; } })()} could not be inspected (cross-origin). Test it manually.${f.title ? '' : ' The iframe also has no title.'}`, selector: f.selector, box: f.box }, f.src);
    if (base.documents.length)
      add({ ruleId: 'documents-linked', status: 'manual-review', category: 'wcag', level: 'requirement', certainty: 'suspected', severity: 'moderate', wcag: ['1.1.1', '1.3.1', '2.4.2'], message: `${base.documents.length} linked document(s) (${[...new Set(base.documents.map((d) => d.type))].join(', ')}). Check each with the Office Accessibility Checker or a PDF accessibility tool.` });

    // ---------- Keyboard (before the annotated screenshot so its findings get markers) ----------
    if (opts.keyboard) base.focusOrder = await keyboardTest(page, add, opts, evidenceDir, pageKey, base);
    await page.evaluate(`(() => { if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); window.scrollTo(0, 0); })()`);

    // ---------- Screenshots ----------
    if (opts.screenshots) {
      base.shots.full = `${pageKey}-full.png`;
      await page.screenshot({ path: join(evidenceDir, base.shots.full), fullPage: true });
      const marked = findings.filter((f) => f.box && f.box.width > 0 && f.status !== 'passed').slice(0, 150);
      marked.forEach((f, i) => (f.marker = i + 1));
      if (marked.length) {
        await run(page, ANNOTATE, marked.map((f) => ({ n: f.marker, box: f.box, color: f.status === 'failed' ? '#B10E1C' : '#8A5300' })));
        base.shots.annotated = `${pageKey}-annotated.png`;
        await page.screenshot({ path: join(evidenceDir, base.shots.annotated), fullPage: true });
        await run(page, REMOVE_ANNOTATIONS);
      }
    }


    // ---------- 200% zoom (1280px window at 200% = 640 CSS px viewport) ----------
    const before = await run<{ clipped: { selector: string; box: Box; webPart: string | null; text: string }[] }>(page, CLIPPED);
    for (const cl of before.clipped.slice(0, 30))
      add({ ruleId: 'content-clipped', status: 'manual-review', category: 'quality', level: 'best-practice', certainty: 'suspected', severity: 'moderate', wcag: ['1.4.4'], message: `Text is cut off at normal size: "${cl.text}". It may be intentional (a teaser) or hide content; check, and avoid fixed heights.`, selector: cl.selector, box: cl.box, webPart: cl.webPart ?? undefined }, '100');
    if (opts.textResize) {
      await page.setViewportSize({ width: 640, height: 400 });
      await page.waitForTimeout(500);
      const after = await run<{ clipped: { selector: string; box: Box; client: number[]; scroll: number[]; webPart: string | null; text: string }[] }>(page, CLIPPED);
      const old = new Set(before.clipped.map((x) => x.selector));
      for (const cl of after.clipped.filter((x) => !old.has(x.selector)).slice(0, 30))
        add({ ruleId: 'resize-clipping', status: 'failed', category: 'wcag', level: 'requirement', certainty: 'suspected', severity: 'serious', wcag: ['1.4.4'], message: `At 200% zoom, text is cut off: "${cl.text}" needs ${cl.scroll[0]}×${cl.scroll[1]}px but has ${cl.client[0]}×${cl.client[1]}px.`, selector: cl.selector, webPart: cl.webPart ?? undefined, suggestion: 'Replace fixed height with min-height, or remove overflow: hidden.', evidence: { viewport: '640×400 CSS px (equivalent to 200% zoom of a 1280×800 window)' } }, '200');
      if (opts.screenshots) {
        base.shots.resize = `${pageKey}-zoom200.png`;
        await page.screenshot({ path: join(evidenceDir, base.shots.resize), fullPage: true });
      }
    }
    // ---------- Reflow at 320 CSS px (WCAG 2.1+) ----------
    if (opts.reflow && opts.wcagVersion !== '2.0') {
      await page.setViewportSize({ width: 320, height: 256 });
      await page.waitForTimeout(500);
      const r = await run<{ scrollWidth: number; clientWidth: number }>(page, CLIPPED);
      if (r.scrollWidth > r.clientWidth + 2)
        add({ ruleId: 'reflow', status: 'failed', category: 'wcag', level: 'requirement', certainty: 'suspected', severity: 'serious', wcag: ['1.4.10'], message: `At 320 CSS px wide (400% zoom), the page is ${r.scrollWidth}px wide and scrolls horizontally. Data tables, maps and diagrams are exempt; check what overflows.` });
      if (opts.screenshots) {
        base.shots.reflow = `${pageKey}-reflow320.png`;
        await page.screenshot({ path: join(evidenceDir, base.shots.reflow), fullPage: true });
      }
    }
    await page.setViewportSize(VIEWPORT);

    base.coverage = {
      domElements: c.counts.elements,
      visibleElements: c.counts.visible,
      textElementsContrastChecked: contrastChecked,
      textElementsNeedingManualContrast: findings.filter((f) => f.ruleId === 'contrast' && f.status === 'manual-review').length,
      images: c.images.length,
      links: c.links.length,
      interactiveElements: c.counts.interactive,
      keyboardStopsRecorded: base.focusOrder.length,
      iframes: c.iframes.length,
      crossOriginIframesNotInspected: c.iframes.filter((f) => !f.sameOrigin).length,
      shadowRootHosts: c.counts.shadowHosts,
      sharePointWebParts: c.webParts.reduce((n, w) => n + w.count, 0),
      axeRulesPassed: axe.passes.length,
      axeRulesFailed: axe.violations.length,
      axeRulesNeedingReview: axe.incomplete.length,
      viewportsTested: [VIEWPORT.width, opts.textResize ? 640 : null, opts.reflow && opts.wcagVersion !== '2.0' ? 320 : null].filter(Boolean).join(', '),
      axeVersion: axe.testEngine.version,
      browser: `Chromium ${ctx.browser()?.version() ?? ''}`,
    };
    return { ...base, status: 'scanned', findings };
  } catch (e) {
    return { ...base, status: 'error', error: (e as Error).message.split('\n')[0], findings };
  } finally {
    await page.close().catch(() => undefined);
  }
}

async function keyboardTest(page: Page, add: (f: Omit<PageFinding, 'fingerprint'>, extra?: string) => void, _opts: AuditOptions, evidenceDir: string, pageKey: string, base: PageResult): Promise<FocusStop[]> {
  const stops: FocusStop[] = [];
  await page.evaluate(`(() => { window.scrollTo(0, 0); if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); })()`);
  const seen = new Map<string, number>();
  let same = 0;
  let prev = '';
  const MAX = 80;
  for (let i = 0; i < MAX; i++) {
    await page.keyboard.press('Tab');
    const info = await run<{ isBody: boolean; selector: string; tag: string; name: string; box: Box; viewportBox: Box; inIframe: boolean }>(page, FOCUS_INFO);
    if (info.isBody) break; // left the page: full cycle completed
    if (info.selector === prev) {
      if (++same >= 3) {
        add({ ruleId: 'keyboard-trap', status: 'failed', category: 'wcag', level: 'requirement', certainty: 'suspected', severity: 'critical', wcag: ['2.1.2'], message: `Keyboard focus stayed on ${info.tag} "${info.name}" after pressing Tab ${same + 1} times. Possible keyboard trap: check manually.`, selector: info.selector, box: info.box });
        break;
      }
      continue;
    }
    same = 0;
    prev = info.selector;
    if (seen.has(info.selector)) break; // cycled back to the start
    seen.set(info.selector, i);
    let visibleIndicator: boolean | null = null;
    if (!info.inIframe && info.viewportBox.width > 0 && info.viewportBox.height > 0 && info.viewportBox.y >= 0 && info.viewportBox.y + info.viewportBox.height <= 800) {
      const clip = { x: Math.max(0, info.viewportBox.x - 6), y: Math.max(0, info.viewportBox.y - 6), width: Math.min(1280, info.viewportBox.width + 12), height: Math.min(800, info.viewportBox.height + 12) };
      try {
        const focused = await page.screenshot({ clip });
        await page.evaluate(`document.activeElement && document.activeElement.blur()`);
        await page.mouse.move(0, 0);
        const blurred = await page.screenshot({ clip });
        visibleIndicator = !focused.equals(blurred);
        await page.evaluate(`(() => { const el = document.querySelector(${JSON.stringify(info.selector)}); if (el) el.focus({ preventScroll: true }); })()`);
      } catch {
        visibleIndicator = null;
      }
    }
    stops.push({ index: stops.length + 1, selector: info.selector, tag: info.tag, name: info.name, box: info.box, visibleIndicator });
    if (visibleIndicator === false)
      add({ ruleId: 'focus-not-visible', status: 'failed', category: 'wcag', level: 'requirement', certainty: 'suspected', severity: 'serious', wcag: ['2.4.7'], message: `No visible change when ${info.tag} "${info.name || '(no name)'}" receives keyboard focus (pixel comparison of focused vs unfocused). Verify manually.`, selector: info.selector, box: info.box });
  }
  if (stops.length && _opts.screenshots && evidenceDir) {
    await run(page, ANNOTATE, stops.filter((s) => s.box).map((s) => ({ n: s.index, box: s.box, color: s.visibleIndicator === false ? '#B10E1C' : '#0F5BA8' })));
    base.shots.focus = `${pageKey}-focus-order.png`;
    await page.screenshot({ path: join(evidenceDir, base.shots.focus), fullPage: true });
    await run(page, REMOVE_ANNOTATIONS);
  }
  if (stops.length === MAX) add({ ruleId: 'keyboard-partial', status: 'manual-review', category: 'wcag', level: 'requirement', certainty: 'suspected', severity: 'minor', wcag: ['2.1.1', '2.4.3'], message: `Only the first ${MAX} keyboard stops were recorded. Check the rest of the page manually.` });
  add({ ruleId: 'keyboard-manual', status: 'manual-review', category: 'wcag', level: 'requirement', certainty: 'suspected', severity: 'minor', wcag: ['2.1.1', '2.4.3'], message: `Recorded ${stops.length} keyboard focus stops (see the focus-order screenshot). A person must confirm the order is logical and that every control can be operated (menus, tabs, dialogs).` });
  return stops;
}
