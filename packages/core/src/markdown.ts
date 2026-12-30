/**
 * Markdown accessibility linter (SPEC §23). Works on the source AST (markdown-it tokens),
 * so line numbers are real. Rendered-output checks (contrast, axe-core) run separately
 * on the sanitised preview.
 */
import MarkdownIt from 'markdown-it';
import type Token from 'markdown-it/lib/token.mjs';
import type { Finding } from './types.js';

export interface MarkdownLintOptions {
  /** On SharePoint pages the page title is the H1, so content should start at H2. */
  expectedFirstHeadingLevel?: 1 | 2;
  /** Allow raw HTML in Markdown (depends on the organization's renderer). */
  allowHtml?: boolean;
  ambiguousLinkText?: string[];
  genericAltText?: string[];
}

export const DEFAULT_AMBIGUOUS_LINK_TEXT = [
  'click here',
  'here',
  'click',
  'read more',
  'more',
  'learn more',
  'more info',
  'more information',
  'link',
  'this',
  'this link',
  'this page',
  'details',
  'go',
  'continue',
  'see more',
  'info',
  'download',
];

export const DEFAULT_GENERIC_ALT = ['image', 'picture', 'photo', 'graphic', 'img', 'icon', 'logo', 'banner', 'placeholder', 'screenshot', 'untitled', 'alt', 'spacer'];

export interface OutlineItem {
  level: number;
  text: string;
  line: number;
  slug: string;
}
export interface LinkItem {
  text: string;
  href: string;
  line: number;
}
export interface ImageItem {
  alt: string | null;
  src: string;
  line: number;
}

export interface MarkdownReport {
  html: string;
  findings: Finding[];
  outline: OutlineItem[];
  links: LinkItem[];
  images: ImageItem[];
}

export function createMarkdownRenderer(allowHtml = true): MarkdownIt {
  return new MarkdownIt({ html: allowHtml, linkify: true, typographer: false });
}

/** GitHub-style heading slug (used to validate in-page #anchors). */
export function headingSlug(text: string): string {
  return text
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s-]/gu, '')
    .replace(/\s/g, '-');
}

const EMOJI_ONLY = /^[\p{Extended_Pictographic}\p{Emoji_Component}\s\uFE0F\u200D]+$/u;

const inlineText = (t: Token | undefined) => (t?.children ?? []).filter((c) => c.type === 'text' || c.type === 'code_inline').map((c) => c.content).join('');

function finding(f: Omit<Finding, 'status' | 'certainty' | 'level'> & Partial<Pick<Finding, 'status' | 'certainty' | 'level'>>): Finding {
  return { status: 'failed', certainty: 'confirmed', level: 'requirement', ...f };
}

export function lintMarkdown(source: string, opts: MarkdownLintOptions = {}): MarkdownReport {
  const md = createMarkdownRenderer(opts.allowHtml ?? true);
  const tokens = md.parse(source, {});
  const html = md.renderer.render(tokens, md.options, {});
  const findings: Finding[] = [];
  const outline: OutlineItem[] = [];
  const links: LinkItem[] = [];
  const images: ImageItem[] = [];
  const ambiguous = new Set((opts.ambiguousLinkText ?? DEFAULT_AMBIGUOUS_LINK_TEXT).map((s) => s.toLowerCase()));
  const generic = new Set((opts.genericAltText ?? DEFAULT_GENERIC_ALT).map((s) => s.toLowerCase()));
  const lines = source.split('\n');
  const snippet = (line: number) => lines[line - 1]?.trim().slice(0, 200);
  const explicitIds = new Set<string>();

  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i];
    const line = (t.map?.[0] ?? tokens[i - 1]?.map?.[0] ?? 0) + 1;

    if (t.type === 'heading_open') {
      const level = parseInt(t.tag.slice(1), 10);
      const text = inlineText(tokens[i + 1]).trim();
      outline.push({ level, text, line, slug: headingSlug(text) });
      if (!text)
        findings.push(finding({ ruleId: 'md-heading-empty', category: 'wcag', severity: 'serious', wcag: ['1.3.1', '2.4.6'], message: `Empty H${level} heading.`, line, snippet: snippet(line), suggestion: 'Add descriptive heading text or remove the heading.' }));
    }

    if (t.type === 'paragraph_open') {
      const inl = tokens[i + 1];
      const kids = (inl?.children ?? []).filter((k) => !(k.type === 'text' && !k.content.trim()));
      // Paragraph that is only bold text, short, and followed by content: likely a fake heading.
      if (kids.length >= 3 && kids[0].type === 'strong_open' && kids[kids.length - 1].type === 'strong_close') {
        const text = inlineText(inl).trim();
        if (text && text.length <= 80 && !/[.!?:]$/.test(text))
          findings.push(
            finding({
              ruleId: 'md-bold-as-heading',
              category: 'wcag',
              level: 'best-practice',
              certainty: 'suspected',
              severity: 'moderate',
              wcag: ['1.3.1'],
              message: `"${text}" is bold text on its own line and may be used as a heading. Screen reader users navigating by headings will not find it.`,
              line,
              snippet: snippet(line),
              suggestion: `## ${text}`,
            }),
          );
      }
    }

    if (t.type === 'inline' && t.children) {
      const kids = t.children;
      for (let k = 0; k < kids.length; k++) {
        const c = kids[k];
        if (c.type === 'image') {
          const alt = c.content;
          const src = c.attrGet('src') ?? '';
          images.push({ alt, src, line });
          const altNorm = alt.trim().toLowerCase();
          if (!alt.trim()) {
            findings.push(
              finding({
                ruleId: 'md-img-alt-empty',
                category: 'wcag',
                status: 'manual-review',
                certainty: 'suspected',
                severity: 'serious',
                wcag: ['1.1.1'],
                message: `Image "${src}" has empty alternative text. This is only correct if the image is purely decorative.`,
                line,
                snippet: snippet(line),
                suggestion: `![Describe what the image shows or does](${src})`,
              }),
            );
          } else if (generic.has(altNorm) || /\.(png|jpe?g|gif|svg|webp|bmp|tiff?)$/i.test(altNorm) || /^(img|dsc|image|screenshot)[-_ ]?\d+/i.test(altNorm)) {
            findings.push(
              finding({
                ruleId: 'md-img-alt-generic',
                category: 'wcag',
                severity: 'serious',
                wcag: ['1.1.1'],
                message: `Image alternative text "${alt}" is generic or a filename and does not describe the image.`,
                line,
                snippet: snippet(line),
                suggestion: `![Describe what the image shows or does](${src})`,
              }),
            );
          } else if (alt.length > 150) {
            findings.push(
              finding({
                ruleId: 'md-img-alt-long',
                category: 'quality',
                level: 'best-practice',
                certainty: 'suspected',
                severity: 'minor',
                wcag: ['1.1.1'],
                message: `Alternative text is ${alt.length} characters. Long descriptions are better placed in surrounding text or a linked description.`,
                line,
                snippet: snippet(line),
              }),
            );
          } else if (/^(image|picture|photo|graphic) of\b/i.test(alt)) {
            findings.push(
              finding({
                ruleId: 'md-img-alt-redundant',
                category: 'quality',
                level: 'best-practice',
                certainty: 'confirmed',
                severity: 'minor',
                wcag: ['1.1.1'],
                message: `Alternative text starts with "${alt.split(' ').slice(0, 2).join(' ')}". Screen readers already announce it as an image.`,
                line,
                snippet: snippet(line),
                suggestion: alt.replace(/^(image|picture|photo|graphic) of\s*/i, '').replace(/^./, (m) => m.toUpperCase()),
              }),
            );
          }
        }

        if (c.type === 'link_open') {
          const href = c.attrGet('href') ?? '';
          let text = '';
          let hasImg = false;
          let imgAlt = '';
          let k2 = k + 1;
          for (; k2 < kids.length && kids[k2].type !== 'link_close'; k2++) {
            if (kids[k2].type === 'text' || kids[k2].type === 'code_inline') text += kids[k2].content;
            if (kids[k2].type === 'image') {
              hasImg = true;
              imgAlt += kids[k2].content;
            }
          }
          const name = (text + ' ' + imgAlt).trim();
          links.push({ text: name, href, line });
          const norm = name.toLowerCase().replace(/[.:!…]+$/, '').trim();
          const autolink = c.markup === 'linkify' || c.markup === 'autolink';
          if (!name)
            findings.push(
              finding({
                ruleId: 'md-link-no-name',
                category: 'wcag',
                severity: 'critical',
                wcag: ['2.4.4', '4.1.2'],
                message: hasImg ? `Image link to "${href}" has no alternative text, so the link has no accessible name.` : `Link to "${href}" has no text.`,
                line,
                snippet: snippet(line),
                suggestion: hasImg ? `[![Describe the destination](image.png)](${href})` : `[Describe the destination](${href})`,
              }),
            );
          else if (EMOJI_ONLY.test(name))
            findings.push(finding({ ruleId: 'md-link-emoji-only', category: 'wcag', severity: 'serious', wcag: ['2.4.4'], message: `Link text "${name}" is only emoji/symbols; its purpose is unclear.`, line, snippet: snippet(line) }));
          else if (ambiguous.has(norm))
            findings.push(
              finding({
                ruleId: 'md-link-ambiguous',
                category: 'wcag',
                status: 'manual-review',
                certainty: 'suspected',
                severity: 'moderate',
                wcag: ['2.4.4'],
                message: `Link text "${name}" does not describe its destination on its own. It may pass 2.4.4 if the surrounding sentence makes the purpose clear; review in context.`,
                line,
                snippet: snippet(line),
                suggestion: `[Describe where "${href}" goes](${href})`,
              }),
            );
          else if (/^(https?:\/\/|www\.)/i.test(name) && name.length > 30 && !autolink)
            findings.push(
              finding({
                ruleId: 'md-link-raw-url',
                category: 'quality',
                level: 'best-practice',
                certainty: 'confirmed',
                severity: 'minor',
                wcag: ['2.4.4'],
                message: `A raw URL is used as link text. Screen readers read URLs character by character.`,
                line,
                snippet: snippet(line),
                suggestion: `[Descriptive name of the page](${href})`,
              }),
            );
          else if (autolink && name.length > 30)
            findings.push(
              finding({
                ruleId: 'md-link-raw-url',
                category: 'quality',
                level: 'best-practice',
                certainty: 'confirmed',
                severity: 'minor',
                wcag: ['2.4.4'],
                message: `A bare URL becomes a link with the URL as its text.`,
                line,
                snippet: snippet(line),
                suggestion: `[Descriptive name of the page](${href})`,
              }),
            );
          if (/^javascript:/i.test(href))
            findings.push(finding({ ruleId: 'md-link-javascript', category: 'syntax', severity: 'serious', wcag: [], message: 'javascript: links are blocked by the sanitiser and by most SharePoint renderers.', line, snippet: snippet(line) }));
          k = k2;
        }

        if (c.type === 'html_inline') scanHtml(c.content, line);
      }
    }

    if (t.type === 'html_block') scanHtml(t.content, line);

    if (t.type === 'th_open') {
      const text = inlineText(tokens[i + 1]).trim();
      if (!text)
        findings.push(
          finding({ ruleId: 'md-table-empty-header', category: 'wcag', severity: 'serious', wcag: ['1.3.1'], message: 'Table has an empty header cell. Each column needs a header that describes it.', line, snippet: snippet(line) }),
        );
    }
  }

  function scanHtml(htmlSrc: string, line: number) {
    for (const m of htmlSrc.matchAll(/\sid=["']([^"']+)["']/gi)) explicitIds.add(m[1]);
    if (opts.allowHtml === false) {
      findings.push(finding({ ruleId: 'md-html-not-allowed', category: 'syntax', severity: 'moderate', wcag: [], message: 'Embedded HTML is not supported by the selected renderer and will be shown as text or removed.', line, snippet: snippet(line) }));
      return;
    }
    for (const m of htmlSrc.matchAll(/<img\b[^>]*>/gi)) {
      if (!/\balt\s*=/i.test(m[0]))
        findings.push(finding({ ruleId: 'html-img-no-alt', category: 'wcag', severity: 'critical', wcag: ['1.1.1'], message: 'Embedded <img> has no alt attribute.', line, snippet: m[0].slice(0, 200), suggestion: m[0].replace(/<img/i, '<img alt="Describe the image"') }));
    }
    for (const m of htmlSrc.matchAll(/<(div|span|p|li|td|img)\b[^>]*\bonclick\s*=[^>]*>/gi)) {
      findings.push(
        finding({ ruleId: 'html-click-non-semantic', category: 'wcag', severity: 'serious', wcag: ['2.1.1', '4.1.2'], message: `A <${m[1]}> has an onclick handler. It cannot be reached or activated by keyboard. Use a <button> or <a href>. (Scripts are also removed by the sanitiser.)`, line, snippet: m[0].slice(0, 200) }),
      );
    }
    for (const m of htmlSrc.matchAll(/<[a-z]+\b[^>]*\brole=["']button["'][^>]*>/gi)) {
      if (!/tabindex/i.test(m[0]) && !/^<button/i.test(m[0]))
        findings.push(finding({ ruleId: 'html-role-button-no-tabindex', category: 'wcag', severity: 'serious', wcag: ['2.1.1'], message: 'Element with role="button" has no tabindex, so keyboard users cannot focus it. Prefer a real <button>.', line, snippet: m[0].slice(0, 200) }));
    }
    for (const m of htmlSrc.matchAll(/<a\b[^>]*target=["']_blank["'][^>]*>/gi)) {
      findings.push(
        finding({ ruleId: 'html-new-window', category: 'quality', level: 'best-practice', certainty: 'confirmed', severity: 'minor', wcag: ['3.2.5'], message: 'Link opens in a new window/tab. Tell users in the link text, e.g. "(opens in new tab)".', line, snippet: m[0].slice(0, 200) }),
      );
    }
    if (/<script\b/i.test(htmlSrc))
      findings.push(finding({ ruleId: 'html-script', category: 'syntax', severity: 'serious', wcag: [], message: '<script> is not allowed and will be removed by the sanitiser and by SharePoint.', line }));
    if (/<font\b|<center\b|<marquee\b|<blink\b/i.test(htmlSrc))
      findings.push(finding({ ruleId: 'html-deprecated', category: 'syntax', severity: 'moderate', wcag: [], message: 'Deprecated presentational HTML element (font/center/marquee/blink). Use CSS instead.', line }));
    if (/\b(height|max-height)\s*:\s*\d+px[^;"]*;[^"]*overflow\s*:\s*hidden/i.test(htmlSrc) || /overflow\s*:\s*hidden[^"]*\b(height|max-height)\s*:\s*\d+px/i.test(htmlSrc))
      findings.push(
        finding({
          ruleId: 'html-fixed-height-clip',
          category: 'wcag',
          certainty: 'suspected',
          status: 'manual-review',
          severity: 'moderate',
          wcag: ['1.4.4'],
          message: 'Fixed pixel height combined with overflow: hidden. Text may be cut off when users enlarge it to 200%. Use min-height instead.',
          line,
          suggestion: 'Replace height with min-height, or remove overflow: hidden.',
        }),
      );
    if (/\b(width)\s*:\s*\d{3,}px/i.test(htmlSrc))
      findings.push(
        finding({ ruleId: 'html-fixed-width', category: 'quality', level: 'best-practice', certainty: 'suspected', severity: 'minor', wcag: ['1.4.10'], message: 'Fixed pixel width may cause horizontal scrolling on small screens or at 400% zoom. Prefer max-width or percentages.', line }),
      );
  }

  // Heading structure (best-practice; WCAG does not forbid skipped levels outright).
  if (outline.length) {
    const first = outline[0];
    const expected = opts.expectedFirstHeadingLevel ?? 2;
    if (first.level > expected)
      findings.push(
        finding({ ruleId: 'md-heading-first-level', category: 'wcag', level: 'best-practice', certainty: 'confirmed', severity: 'moderate', wcag: ['1.3.1'], message: `Content starts at H${first.level}. Expected H${expected}${expected === 2 ? ' (the SharePoint page title is the H1)' : ''}.`, line: first.line, suggestion: `${'#'.repeat(expected)} ${first.text}` }),
      );
    if (expected === 2)
      for (const h of outline.filter((o) => o.level === 1))
        findings.push(
          finding({ ruleId: 'md-heading-extra-h1', category: 'wcag', level: 'best-practice', certainty: 'confirmed', severity: 'minor', wcag: ['1.3.1'], message: `H1 "${h.text}" inside page content. SharePoint already uses H1 for the page title; use H2.`, line: h.line, suggestion: `## ${h.text}` }),
        );
    for (let i = 1; i < outline.length; i++) {
      if (outline[i].level > outline[i - 1].level + 1)
        findings.push(
          finding({
            ruleId: 'md-heading-skip',
            category: 'wcag',
            level: 'best-practice',
            certainty: 'confirmed',
            severity: 'moderate',
            wcag: ['1.3.1'],
            message: `Heading level jumps from H${outline[i - 1].level} to H${outline[i].level} ("${outline[i].text}").`,
            line: outline[i].line,
            suggestion: `${'#'.repeat(outline[i - 1].level + 1)} ${outline[i].text}`,
          }),
        );
    }
  }

  // In-page anchors must exist.
  const anchors = new Set([...outline.map((o) => o.slug), ...explicitIds]);
  for (const l of links)
    if (l.href.startsWith('#') && l.href.length > 1 && !anchors.has(decodeURIComponent(l.href.slice(1))))
      findings.push(finding({ ruleId: 'md-anchor-missing', category: 'quality', severity: 'moderate', wcag: [], message: `In-page link "${l.href}" does not match any heading or id in this content.`, line: l.line, snippet: snippet(l.line) }));

  // Same text, different destinations.
  const byText = new Map<string, Set<string>>();
  for (const l of links) {
    const k = l.text.toLowerCase();
    if (!k) continue;
    if (!byText.has(k)) byText.set(k, new Set());
    byText.get(k)!.add(l.href);
  }
  for (const [text, hrefs] of byText)
    if (hrefs.size > 1)
      findings.push(
        finding({ ruleId: 'md-link-duplicate-text', category: 'wcag', status: 'manual-review', certainty: 'suspected', severity: 'moderate', wcag: ['2.4.4'], message: `${hrefs.size} links share the text "${text}" but go to different places: ${[...hrefs].join(', ')}.` }),
      );

  // Every meaningful image needs a human check of alt quality.
  const described = images.filter((im) => im.alt && im.alt.trim());
  if (described.length)
    findings.push(
      finding({
        ruleId: 'md-img-alt-quality',
        category: 'wcag',
        status: 'manual-review',
        certainty: 'suspected',
        severity: 'minor',
        wcag: ['1.1.1'],
        message: `${described.length} image(s) have alternative text. Automated tools cannot judge whether it is accurate and meaningful; review each one. Also check whether any image contains text (SC 1.4.5).`,
      }),
    );

  return { html, findings, outline, links, images };
}
