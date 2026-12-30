/**
 * Untrusted-content handling for previews (Markdown Playground, Component Builder, Simulator).
 *
 * Defence in depth:
 *  1. DOMPurify removes scripts, event handlers, javascript: URLs, <iframe>, <object>, <form> etc.
 *  2. The preview renders in <iframe sandbox="allow-same-origin"> WITHOUT allow-scripts, so even if
 *     something slipped through, no script can run, and it cannot reach the parent page or tokens.
 *     (allow-same-origin only lets OUR code read the preview DOM to run checks.)
 *  3. A Content-Security-Policy meta tag in the preview blocks all network requests except images
 *     from approved hosts (config.preview.allowedImageHosts) and data:/blob: images.
 */
import DOMPurify from 'dompurify';

const FORBID_TAGS = ['script', 'iframe', 'frame', 'frameset', 'object', 'embed', 'form', 'input', 'button', 'textarea', 'select', 'base', 'meta', 'link', 'portal'];

export function sanitizeHtml(html: string, opts: { allowStyleTag?: boolean } = {}): { html: string; removed: string[] } {
  const removed: string[] = [];
  const purifier = DOMPurify();
  purifier.addHook('uponSanitizeElement', (_node, data) => {
    if (data.tagName && (FORBID_TAGS.includes(data.tagName) || (data.tagName === 'style' && !opts.allowStyleTag))) removed.push(`<${data.tagName}>`);
  });
  purifier.addHook('uponSanitizeAttribute', (_node, data) => {
    if (/^on/i.test(data.attrName)) removed.push(`${data.attrName}=""`);
  });
  const clean = purifier.sanitize(html, {
    FORBID_TAGS: opts.allowStyleTag ? FORBID_TAGS : [...FORBID_TAGS, 'style'],
    ADD_TAGS: opts.allowStyleTag ? ['style'] : [],
    ADD_ATTR: ['target'],
    ALLOW_DATA_ATTR: false,
    WHOLE_DOCUMENT: false,
    FORCE_BODY: true,
  }) as string;
  return { html: clean, removed: [...new Set(removed)] };
}

/** Sanitise SVG markup (icons, uploaded SVGs): strips scripts, foreignObject, event handlers, external refs. */
export function sanitizeSvg(svg: string): { svg: string; removed: string[] } {
  const removed: string[] = [];
  const purifier = DOMPurify();
  purifier.addHook('uponSanitizeElement', (_n, d) => {
    if (d.tagName && ['script', 'foreignobject', 'iframe', 'use'].includes(d.tagName.toLowerCase())) removed.push(`<${d.tagName}>`);
  });
  purifier.addHook('uponSanitizeAttribute', (_n, d) => {
    if (/^on/i.test(d.attrName)) removed.push(`${d.attrName}=""`);
    if (/href$/i.test(d.attrName) && !/^#/.test(d.attrValue)) {
      removed.push(`${d.attrName}="${d.attrValue.slice(0, 40)}"`);
      d.keepAttr = false;
    }
  });
  const clean = purifier.sanitize(svg, { USE_PROFILES: { svg: true, svgFilters: true }, FORBID_TAGS: ['use', 'foreignObject', 'script'] }) as string;
  return { svg: clean, removed: [...new Set(removed)] };
}

/** CSS sanitiser: blocks url() to non-data targets, @import, expression(), and -moz-binding. */
export function sanitizeCss(css: string): { css: string; removed: string[] } {
  const removed: string[] = [];
  let out = css.replace(/@import[^;]*;?/gi, (m) => (removed.push(m.trim()), '/* @import removed */'));
  out = out.replace(/url\(\s*(['"]?)(?!data:image\/)([^)'"]*)\1\s*\)/gi, (m) => (removed.push(m), 'none'));
  out = out.replace(/expression\s*\(|-moz-binding|behavior\s*:/gi, (m) => (removed.push(m), '/* removed */'));
  out = out.replace(/<\/style/gi, '');
  return { css: out, removed };
}

export interface PreviewDocOptions {
  css?: string;
  allowedImageHosts?: string[];
  extraCss?: string;
  lang?: string;
  dir?: 'ltr' | 'rtl';
}

/** Full srcdoc for a sandboxed preview. `bodyHtml` must already be sanitised. */
export function buildPreviewDoc(bodyHtml: string, o: PreviewDocOptions = {}): string {
  const hosts = (o.allowedImageHosts ?? []).filter((h) => /^https:\/\/[a-z0-9.*-]+$/i.test(h)).join(' ');
  const csp = `default-src 'none'; img-src data: blob: ${hosts}; style-src 'unsafe-inline'; font-src data:; media-src 'none'; frame-src 'none'; form-action 'none'; base-uri 'none'`;
  const baseCss = `html{font-family:"Segoe UI",-apple-system,Roboto,Arial,sans-serif;color:#1A1A1A;background:#fff;line-height:1.5}body{margin:16px}img{max-width:100%}`;
  return `<!DOCTYPE html><html lang="${o.lang ?? 'en'}" dir="${o.dir ?? 'ltr'}"><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="${csp}"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Preview</title><style>${baseCss}</style><style>${sanitizeCss(o.css ?? '').css}</style>${o.extraCss ? `<style>${o.extraCss}</style>` : ''}</head><body>${bodyHtml}</body></html>`;
}
