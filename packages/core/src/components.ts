/**
 * No-code component builders (SPEC Design Studio §8). Each builder returns HTML (+ optional CSS),
 * the contrast checks for every text/background pair it uses, and notes for anything that needs
 * a human (e.g. text over images).
 *
 * Output modes:
 *  - "inline": style="" attributes only (for renderers that strip <style> blocks)
 *  - "stylesheet": class names + a <style> block (hover/focus states only work in this mode)
 * Which one the team's custom Markdown/HTML web part supports is an ORGANIZATIONAL SETTING:
 * see config/accesspoint.config.json → renderer.
 */
import { parseColor, toHex } from './color.js';
import { contrastRatio, formatRatio, isLargeText } from './contrast.js';

export type OutputMode = 'inline' | 'stylesheet';

export interface Check {
  label: string;
  fg: string;
  bg: string;
  ratio: number;
  ratioDisplay: string;
  required: number;
  passed: boolean;
}

export interface BuildResult {
  html: string;
  css: string;
  checks: Check[];
  notes: string[];
}

export const escapeHtml = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');

/** Only allow safe link schemes. Returns null for javascript:, data:, etc. */
export function safeHref(href: string): string | null {
  const h = href.trim();
  if (!h) return null;
  if (/^(https?:|mailto:|tel:)/i.test(h) || h.startsWith('/') || h.startsWith('#') || h.startsWith('./') || h.startsWith('../')) return h;
  if (!/^[a-z][a-z0-9+.-]*:/i.test(h)) return h; // relative path
  return null;
}

const styleAttr = (decl: Record<string, string | number | undefined>) =>
  Object.entries(decl)
    .filter(([, v]) => v !== undefined && v !== '')
    .map(([k, v]) => `${k.replace(/[A-Z]/g, (m) => '-' + m.toLowerCase())}: ${v}`)
    .join('; ');

function check(label: string, fg: string, bg: string, fontPx: number, weight: number, out: Check[]) {
  const f = parseColor(fg),
    b = parseColor(bg);
  if (!f || !b) return;
  const r = contrastRatio(f, b);
  const req = isLargeText(fontPx, weight) ? 3 : 4.5;
  out.push({ label, fg: toHex(f), bg: toHex(b), ratio: r, ratioDisplay: formatRatio(r), required: req, passed: r >= req });
}

export interface CardConfig {
  title: string;
  description: string;
  href?: string;
  /** Visible link text when the card isn't a whole-card link. */
  linkText?: string;
  headingLevel?: 2 | 3 | 4;
  background: string;
  foreground: string;
  linkColor?: string;
  titleSizePx?: number;
  bodySizePx?: number;
  titleWeight?: number;
  radiusPx?: number;
  paddingPx?: number;
  align?: 'left' | 'center' | 'right';
  borderColor?: string;
  /** Decorative inline SVG markup (already sanitised). Hidden from assistive tech. */
  iconSvg?: string;
  imageSrc?: string;
  imageAlt?: string;
  aspectRatio?: string; // e.g. "16 / 9"
  minHeightPx?: number;
  focusColor?: string;
  mode?: OutputMode;
}

export function buildCard(c: CardConfig): BuildResult {
  const checks: Check[] = [];
  const notes: string[] = [];
  const h = `h${c.headingLevel ?? 2}`;
  const titlePx = c.titleSizePx ?? 20;
  const bodyPx = c.bodySizePx ?? 16;
  const titleWeight = c.titleWeight ?? 700;
  const href = c.href ? safeHref(c.href) : null;
  if (c.href && !href) notes.push('The link was removed because it uses an unsafe scheme (only http, https, mailto, tel and relative links are allowed).');
  check('Title text', c.foreground, c.background, titlePx, titleWeight, checks);
  check('Description text', c.foreground, c.background, bodyPx, 400, checks);
  if (href && c.linkText) check('Link text', c.linkColor ?? c.foreground, c.background, bodyPx, 400, checks);
  if (c.imageSrc && c.imageAlt === undefined) notes.push('Add alternative text for the image, or mark it decorative (empty alt) if it adds no information.');
  if (c.minHeightPx === undefined) notes.push('Using min-height (not height) so text is never clipped when enlarged to 200% (WCAG 1.4.4).');

  const mode = c.mode ?? 'inline';
  const title = escapeHtml(c.title);
  const desc = escapeHtml(c.description);
  const icon = c.iconSvg ? `<span aria-hidden="true" class="ap-card__icon">${c.iconSvg}</span>` : '';
  const img = c.imageSrc
    ? `<img src="${escapeHtml(c.imageSrc)}" alt="${escapeHtml(c.imageAlt ?? '')}" ${mode === 'inline' ? `style="${styleAttr({ width: '100%', height: 'auto', aspectRatio: c.aspectRatio, objectFit: 'cover', display: 'block', borderRadius: `${c.radiusPx ?? 8}px ${c.radiusPx ?? 8}px 0 0` })}"` : 'class="ap-card__img"'}>`
    : '';
  // Whole-card link pattern: link wraps the heading text only (short accessible name).
  const titleInner = href && !c.linkText ? `<a href="${escapeHtml(href)}" ${mode === 'inline' ? `style="${styleAttr({ color: 'inherit', textDecoration: 'underline' })}"` : 'class="ap-card__link"'}>${title}</a>` : title;
  const linkLine =
    href && c.linkText
      ? `\n  <p${mode === 'inline' ? ` style="${styleAttr({ margin: '12px 0 0' })}"` : ''}><a href="${escapeHtml(href)}"${mode === 'inline' ? ` style="${styleAttr({ color: c.linkColor ?? c.foreground, textDecoration: 'underline', fontWeight: 600 })}"` : ' class="ap-card__cta"'}>${escapeHtml(c.linkText)}</a></p>`
      : '';

  if (mode === 'inline') {
    const box = styleAttr({
      backgroundColor: c.background,
      color: c.foreground,
      borderRadius: `${c.radiusPx ?? 8}px`,
      padding: img ? undefined : `${c.paddingPx ?? 20}px`,
      textAlign: c.align ?? 'left',
      border: c.borderColor ? `1px solid ${c.borderColor}` : undefined,
      minHeight: c.minHeightPx ? `${c.minHeightPx}px` : undefined,
      overflowWrap: 'anywhere',
    });
    const inner = `${icon}<${h} style="${styleAttr({ color: 'inherit', fontSize: `${titlePx / 16}rem`, fontWeight: titleWeight, margin: '0 0 8px', lineHeight: 1.3 })}">${titleInner}</${h}>
  <p style="${styleAttr({ color: 'inherit', fontSize: `${bodyPx / 16}rem`, margin: 0, lineHeight: 1.5 })}">${desc}</p>${linkLine}`;
    const html = img
      ? `<section style="${box}">\n  ${img}\n  <div style="${styleAttr({ padding: `${c.paddingPx ?? 20}px` })}">\n  ${inner}\n  </div>\n</section>`
      : `<section style="${box}">\n  ${inner}\n</section>`;
    if (c.focusColor) notes.push('Custom focus styles need stylesheet mode; inline styles cannot target :focus-visible.');
    return { html, css: '', checks, notes };
  }

  const css = `.ap-card { background-color: ${c.background}; color: ${c.foreground}; border-radius: ${c.radiusPx ?? 8}px; text-align: ${c.align ?? 'left'};${c.borderColor ? ` border: 1px solid ${c.borderColor};` : ''}${c.minHeightPx ? ` min-height: ${c.minHeightPx}px;` : ''} overflow-wrap: anywhere; position: relative; }
.ap-card__body { padding: ${c.paddingPx ?? 20}px; }
.ap-card__img { display: block; width: 100%; height: auto;${c.aspectRatio ? ` aspect-ratio: ${c.aspectRatio};` : ''} object-fit: cover; border-radius: ${c.radiusPx ?? 8}px ${c.radiusPx ?? 8}px 0 0; }
.ap-card__icon svg { width: 32px; height: 32px; display: inline-block; margin-bottom: 8px; }
.ap-card__title { color: inherit; font-size: ${titlePx / 16}rem; font-weight: ${titleWeight}; margin: 0 0 8px; line-height: 1.3; }
.ap-card__desc { color: inherit; font-size: ${bodyPx / 16}rem; margin: 0; line-height: 1.5; }
.ap-card__link { color: inherit; text-decoration: underline; }
.ap-card__link::after { content: ""; position: absolute; inset: 0; } /* whole card clickable */
.ap-card__cta { color: ${c.linkColor ?? c.foreground}; font-weight: 600; text-decoration: underline; }
.ap-card a:focus-visible { outline: 3px solid ${c.focusColor ?? c.foreground}; outline-offset: 2px; }
.ap-card:focus-within { outline: 3px solid ${c.focusColor ?? c.foreground}; outline-offset: 2px; }`;
  if (c.focusColor) {
    const f = parseColor(c.focusColor),
      b = parseColor(c.background);
    if (f && b) {
      const r = contrastRatio(f, b);
      checks.push({ label: 'Focus indicator vs card (non-text, WCAG 2.1 1.4.11)', fg: toHex(f), bg: toHex(b), ratio: r, ratioDisplay: formatRatio(r), required: 3, passed: r >= 3 });
    }
  }
  const html = `<section class="ap-card">\n  ${img}\n  <div class="ap-card__body">\n    ${icon}<${h} class="ap-card__title">${titleInner}</${h}>\n    <p class="ap-card__desc">${desc}</p>${linkLine}\n  </div>\n</section>`;
  return { html, css, checks, notes };
}

export interface AlertConfig {
  kind: 'info' | 'success' | 'warning' | 'error';
  title: string;
  message: string;
  background: string;
  foreground: string;
  borderColor?: string;
}

/** Static notice. Uses a visible text label so meaning never relies on colour alone (WCAG 1.4.1). */
export function buildAlert(c: AlertConfig): BuildResult {
  const checks: Check[] = [];
  check('Alert text', c.foreground, c.background, 16, 400, checks);
  const label = { info: 'Information', success: 'Success', warning: 'Warning', error: 'Error' }[c.kind];
  const html = `<aside aria-label="${label}" style="${styleAttr({ backgroundColor: c.background, color: c.foreground, borderLeft: `6px solid ${c.borderColor ?? c.foreground}`, padding: '16px 20px', borderRadius: '4px' })}">
  <p style="margin: 0 0 4px; font-weight: 700; color: inherit;">${label}: ${escapeHtml(c.title)}</p>
  <p style="margin: 0; color: inherit;">${escapeHtml(c.message)}</p>
</aside>`;
  return {
    html,
    css: '',
    checks,
    notes: ['Static banners use <aside>, not role="alert". role="alert" is only for messages that appear dynamically.'],
  };
}

export interface ButtonConfig {
  text: string;
  href: string;
  background: string;
  foreground: string;
  sizePx?: number;
  radiusPx?: number;
  focusColor?: string;
  pageBackground?: string;
}

export function buildButtonLink(c: ButtonConfig): BuildResult {
  const checks: Check[] = [];
  const notes: string[] = [];
  const size = c.sizePx ?? 16;
  check('Button text', c.foreground, c.background, size, 600, checks);
  if (c.pageBackground) {
    const a = parseColor(c.background),
      b = parseColor(c.pageBackground);
    if (a && b) {
      const r = contrastRatio(a, b);
      checks.push({ label: 'Button boundary vs page (non-text, WCAG 2.1)', fg: toHex(a), bg: toHex(b), ratio: r, ratioDisplay: formatRatio(r), required: 3, passed: r >= 3 });
      if (r < 3) notes.push('Under WCAG 2.1+, add a border with ≥3:1 contrast if the button shape is needed to identify it.');
    }
  }
  const href = safeHref(c.href);
  if (!href) notes.push('Unsafe link scheme removed.');
  if (/^(click here|here|read more|more)$/i.test(c.text.trim())) notes.push('Button text is vague. Describe the action, e.g. "Download the 2025 budget (PDF)".');
  const html = `<a class="ap-btn" href="${escapeHtml(href ?? '#')}">${escapeHtml(c.text)}</a>`;
  const css = `.ap-btn { display: inline-block; background-color: ${c.background}; color: ${c.foreground}; font-size: ${size / 16}rem; font-weight: 600; padding: 0.625em 1.25em; min-height: 44px; box-sizing: border-box; border-radius: ${c.radiusPx ?? 6}px; text-decoration: none; border: 2px solid transparent; }
.ap-btn:hover { text-decoration: underline; }
.ap-btn:focus-visible { outline: 3px solid ${c.focusColor ?? c.background}; outline-offset: 3px; }`;
  return { html, css, checks, notes };
}

export interface TableConfig {
  caption: string;
  headers: string[];
  rows: string[][];
  firstColumnIsHeader?: boolean;
}

export function buildTable(c: TableConfig): BuildResult {
  const notes: string[] = [];
  if (!c.caption.trim()) notes.push('Add a caption so screen reader users know what the table contains.');
  if (c.headers.some((h) => !h.trim())) notes.push('Every column needs header text (WCAG 1.3.1).');
  const head = c.headers.map((h) => `      <th scope="col">${escapeHtml(h)}</th>`).join('\n');
  const body = c.rows
    .map(
      (r) =>
        `    <tr>\n${r.map((cell, i) => (i === 0 && c.firstColumnIsHeader ? `      <th scope="row">${escapeHtml(cell)}</th>` : `      <td>${escapeHtml(cell)}</td>`)).join('\n')}\n    </tr>`,
    )
    .join('\n');
  const html = `<table class="ap-table">\n  <caption>${escapeHtml(c.caption)}</caption>\n  <thead>\n    <tr>\n${head}\n    </tr>\n  </thead>\n  <tbody>\n${body}\n  </tbody>\n</table>`;
  const css = `.ap-table { border-collapse: collapse; width: 100%; }
.ap-table caption { text-align: left; font-weight: 700; padding: 8px 0; }
.ap-table th, .ap-table td { border: 1px solid #767676; padding: 8px 12px; text-align: left; vertical-align: top; }
.ap-table thead th { background: #F3F2F1; }
@media (max-width: 40em) { .ap-table { display: block; overflow-x: auto; } }`;
  return { html, css, checks: [], notes };
}

/** Markdown equivalent for renderers that only accept Markdown tables. */
export function tableToMarkdown(c: TableConfig): string {
  const esc = (s: string) => s.replace(/\|/g, '\\|');
  return [`| ${c.headers.map(esc).join(' | ')} |`, `| ${c.headers.map(() => '---').join(' | ')} |`, ...c.rows.map((r) => `| ${r.map(esc).join(' | ')} |`)].join('\n');
}

export interface FaqConfig {
  items: { question: string; answer: string }[];
  headingLevel?: 2 | 3 | 4;
  title?: string;
}

/** Accordion/FAQ using native <details>/<summary>: keyboard and screen-reader support built in, no script. */
export function buildFaq(c: FaqConfig): BuildResult {
  const h = `h${c.headingLevel ?? 2}`;
  const items = c.items
    .map((it) => `  <details class="ap-faq__item">\n    <summary>${escapeHtml(it.question)}</summary>\n    <p>${escapeHtml(it.answer)}</p>\n  </details>`)
    .join('\n');
  const html = `<section class="ap-faq">\n${c.title ? `  <${h}>${escapeHtml(c.title)}</${h}>\n` : ''}${items}\n</section>`;
  const css = `.ap-faq__item { border: 1px solid #767676; border-radius: 4px; margin-bottom: 8px; }
.ap-faq__item summary { cursor: pointer; padding: 12px 16px; font-weight: 600; }
.ap-faq__item summary:focus-visible { outline: 3px solid #0F6CBD; outline-offset: 2px; }
.ap-faq__item p { margin: 0; padding: 0 16px 16px; }`;
  return { html, css, checks: [], notes: [] };
}

export interface StatConfig {
  value: string;
  label: string;
  background: string;
  foreground: string;
  valueSizePx?: number;
}

export function buildStat(c: StatConfig): BuildResult {
  const checks: Check[] = [];
  check('Value', c.foreground, c.background, c.valueSizePx ?? 36, 700, checks);
  check('Label', c.foreground, c.background, 16, 400, checks);
  const html = `<div style="${styleAttr({ backgroundColor: c.background, color: c.foreground, padding: '20px', borderRadius: '8px', textAlign: 'center' })}">
  <p style="margin: 0; color: inherit;"><span style="display: block; font-size: ${(c.valueSizePx ?? 36) / 16}rem; font-weight: 700; line-height: 1.2;">${escapeHtml(c.value)}</span> <span style="display: block; font-size: 1rem;">${escapeHtml(c.label)}</span></p>
</div>`;
  return { html, css: '', checks, notes: ['Value and label are in one paragraph so screen readers read them together.'] };
}

export interface QuickLinksConfig {
  label: string;
  links: { text: string; href: string }[];
  color: string;
  background: string;
}

export function buildQuickLinks(c: QuickLinksConfig): BuildResult {
  const checks: Check[] = [];
  const notes: string[] = [];
  check('Link text', c.color, c.background, 16, 400, checks);
  const items = c.links
    .map((l) => {
      const h = safeHref(l.href);
      if (!h) notes.push(`Removed unsafe link: ${l.href}`);
      return `    <li><a href="${escapeHtml(h ?? '#')}" style="color: ${c.color}; text-decoration: underline;">${escapeHtml(l.text)}</a></li>`;
    })
    .join('\n');
  const html = `<nav aria-label="${escapeHtml(c.label)}" style="background-color: ${c.background}; padding: 16px; border-radius: 8px;">\n  <ul style="margin: 0; padding-left: 1.25em; line-height: 2;">\n${items}\n  </ul>\n</nav>`;
  return { html, css: '', checks, notes };
}

export interface ContactConfig {
  name: string;
  role?: string;
  email?: string;
  phone?: string;
  background: string;
  foreground: string;
}

export function buildContactCard(c: ContactConfig): BuildResult {
  const checks: Check[] = [];
  check('Contact text', c.foreground, c.background, 16, 400, checks);
  const lines = [
    `  <h3 style="margin: 0 0 4px; color: inherit;">${escapeHtml(c.name)}</h3>`,
    c.role ? `  <p style="margin: 0 0 8px; color: inherit;">${escapeHtml(c.role)}</p>` : '',
    c.email ? `  <p style="margin: 0; color: inherit;">Email: <a href="mailto:${escapeHtml(c.email)}" style="color: inherit;">${escapeHtml(c.email)}</a></p>` : '',
    c.phone ? `  <p style="margin: 0; color: inherit;">Phone: <a href="tel:${escapeHtml(c.phone.replace(/[^\d+]/g, ''))}" style="color: inherit;">${escapeHtml(c.phone)}</a></p>` : '',
  ].filter(Boolean);
  return {
    html: `<section style="background-color: ${c.background}; color: ${c.foreground}; padding: 20px; border-radius: 8px;">\n${lines.join('\n')}\n</section>`,
    css: '',
    checks,
    notes: [],
  };
}

export interface HeroConfig {
  title: string;
  text: string;
  ctaText?: string;
  ctaHref?: string;
  background: string;
  foreground: string;
  imageSrc?: string;
  /** Opacity 0–1 of a solid scrim over the image, in `background` colour. */
  overlayOpacity?: number;
  minHeightPx?: number;
}

export function buildHero(c: HeroConfig): BuildResult {
  const checks: Check[] = [];
  const notes: string[] = [];
  check('Hero heading', c.foreground, c.background, 32, 700, checks);
  check('Hero text', c.foreground, c.background, 18, 400, checks);
  if (c.imageSrc) {
    notes.push(
      (c.overlayOpacity ?? 0) >= 0.85
        ? 'Text sits on a near-opaque scrim, so the checks above are reliable.'
        : 'Text over a background image: contrast depends on the image and cannot be fully calculated. Manual review required. Raise the overlay opacity to ≥ 0.85 for a reliable result.',
    );
  }
  const bgImg = c.imageSrc ? `background-image: linear-gradient(${hexA(c.background, c.overlayOpacity ?? 0.7)}, ${hexA(c.background, c.overlayOpacity ?? 0.7)}), url('${escapeHtml(c.imageSrc)}'); background-size: cover; background-position: center;` : '';
  const href = c.ctaHref ? safeHref(c.ctaHref) : null;
  const html = `<section style="background-color: ${c.background}; ${bgImg} color: ${c.foreground}; padding: 48px 32px; min-height: ${c.minHeightPx ?? 240}px; box-sizing: border-box; display: flex; flex-direction: column; justify-content: center;">
  <h2 style="color: inherit; font-size: 2rem; margin: 0 0 12px; line-height: 1.2;">${escapeHtml(c.title)}</h2>
  <p style="color: inherit; font-size: 1.125rem; margin: 0; max-width: 60ch;">${escapeHtml(c.text)}</p>${
    href && c.ctaText
      ? `\n  <p style="margin: 20px 0 0;"><a href="${escapeHtml(href)}" style="display: inline-block; background-color: ${c.foreground}; color: ${c.background}; padding: 10px 20px; border-radius: 6px; font-weight: 600; text-decoration: none;">${escapeHtml(c.ctaText)}</a></p>`
      : ''
  }
</section>`;
  if (href && c.ctaText) check('Call-to-action', c.background, c.foreground, 16, 600, checks);
  return { html, css: '', checks, notes };
}

function hexA(color: string, a: number): string {
  const c = parseColor(color);
  return c ? `rgba(${c.r}, ${c.g}, ${c.b}, ${a})` : color;
}

/** Responsive grid of cards (list semantics so screen readers announce the count). */
export function buildCardGrid(cards: CardConfig[], minColumnPx = 260, gapPx = 16): BuildResult {
  const built = cards.map((c) => buildCard({ ...c, mode: 'inline' }));
  const html = `<ul style="list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(auto-fit, minmax(min(${minColumnPx}px, 100%), 1fr)); gap: ${gapPx}px;">\n${built
    .map((b) => `  <li style="display: flex;">${b.html.replace('<section style="', '<section style="flex: 1; ')}</li>`)
    .join('\n')}\n</ul>`;
  return { html, css: '', checks: built.flatMap((b, i) => b.checks.map((ch) => ({ ...ch, label: `Card ${i + 1}: ${ch.label}` }))), notes: [...new Set(built.flatMap((b) => b.notes))] };
}
