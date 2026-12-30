/**
 * Code that runs INSIDE the audited page. Kept as plain-JS strings (not TS functions) so bundlers
 * can't inject helpers into them, and so it's obvious this code crosses into the page.
 * These scripts only READ the page (plus a temporary overlay for screenshots, which is removed).
 */

const HELPERS = `
const __sel = (el) => {
  if (el.id && /^[A-Za-z][\\w-]*$/.test(el.id) && document.querySelectorAll('#' + el.id).length === 1) return '#' + el.id;
  const parts = [];
  let cur = el;
  while (cur && cur.nodeType === 1 && cur.tagName !== 'BODY' && cur.tagName !== 'HTML') {
    if (cur.id && /^[A-Za-z][\\w-]*$/.test(cur.id) && document.querySelectorAll('#' + cur.id).length === 1) { parts.unshift('#' + cur.id); break; }
    const p = cur.parentElement;
    const same = p ? Array.from(p.children).filter((c) => c.tagName === cur.tagName) : [cur];
    parts.unshift(cur.tagName.toLowerCase() + (same.length > 1 ? ':nth-of-type(' + (same.indexOf(cur) + 1) + ')' : ''));
    cur = p;
  }
  return parts.join(' > ') || el.tagName.toLowerCase();
};
const __box = (el) => { const r = el.getBoundingClientRect(); return { x: Math.round(r.left + scrollX), y: Math.round(r.top + scrollY), width: Math.round(r.width), height: Math.round(r.height) }; };
const __visible = (el) => { const cs = getComputedStyle(el); if (cs.display === 'none' || cs.visibility === 'hidden' || parseFloat(cs.opacity) === 0) return false; const r = el.getBoundingClientRect(); return r.width > 1 && r.height > 1; };
const __webPart = (el) => {
  const wp = el.closest('[data-sp-feature-tag]');
  if (wp) return wp.getAttribute('data-sp-feature-tag');
  const c = el.closest('[data-sp-web-part-id], [data-sp-webpart], .ControlZone');
  if (c) return c.getAttribute('data-sp-web-part-id') ? 'SharePoint web part ' + c.getAttribute('data-sp-web-part-id') : 'SharePoint web part';
  if (el.closest('header, [role=banner], #SuiteNavWrapper, [data-automationid="SiteHeader"]')) return 'Site header';
  if (el.closest('nav, [role=navigation]')) return 'Navigation';
  if (el.closest('footer, [role=contentinfo]')) return 'Footer';
  return null;
};
const __name = (el) => (el.getAttribute('aria-label') || (el.getAttribute('aria-labelledby') || '').split(/\\s+/).map((id) => (document.getElementById(id) || {}).textContent || '').join(' ') || el.innerText || Array.from(el.querySelectorAll('img[alt]')).map((i) => i.alt).join(' ') || el.getAttribute('title') || '').replace(/\\s+/g, ' ').trim().slice(0, 160);
`;

/** Collect everything the Node side needs: text colours, outline, images, links, documents, counts. */
export const COLLECT = `(opts) => {
  ${HELPERS}
  const texts = [];
  const all = document.body ? document.body.querySelectorAll('*') : [];
  let visibleCount = 0, interactive = 0;
  for (const el of all) {
    if (['SCRIPT','STYLE','NOSCRIPT','TEMPLATE'].includes(el.tagName)) continue;
    const vis = __visible(el);
    if (vis) visibleCount++;
    if (vis && el.matches('a[href], button, input, select, textarea, summary, [tabindex]:not([tabindex="-1"]), [role=button], [role=link], [role=tab], [role=menuitem]')) interactive++;
    if (texts.length >= opts.maxText || !vis) continue;
    let own = '';
    for (const n of el.childNodes) if (n.nodeType === 3) own += n.textContent;
    own = own.replace(/\\s+/g, ' ').trim();
    if (!own || el.closest('svg')) continue;
    const r = el.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) continue; // visually-hidden text
    const layers = []; let reason = null; let cur = el;
    while (cur && cur.nodeType === 1) {
      const cs = getComputedStyle(cur);
      if (cs.backgroundImage && cs.backgroundImage !== 'none') { reason = 'Text is over a background image or gradient (' + cs.backgroundImage.slice(0, 60) + '). Contrast cannot be calculated reliably.'; break; }
      if (parseFloat(cs.opacity) < 1) { reason = 'An ancestor has opacity ' + cs.opacity + ', so rendered colours differ from declared colours.'; break; }
      if (cs.filter && cs.filter !== 'none') { reason = 'A CSS filter (' + cs.filter + ') changes the rendered colours.'; break; }
      const bg = cs.backgroundColor;
      if (bg && bg !== 'transparent' && !/rgba\\([^)]*,\\s*0\\)$/.test(bg)) { layers.push(bg); if (!/rgba/.test(bg)) break; }
      cur = cur.parentElement;
    }
    const cs = getComputedStyle(el);
    texts.push({ selector: __sel(el), tag: el.tagName.toLowerCase(), text: own.slice(0, 100), color: cs.color, textShadow: cs.textShadow, layers, reason, fontSize: parseFloat(cs.fontSize), fontWeight: parseInt(cs.fontWeight, 10) || 400, box: __box(el), webPart: __webPart(el) });
  }
  const outline = Array.from(document.querySelectorAll('h1,h2,h3,h4,h5,h6,[role=heading]')).filter(__visible).map((h) => ({ level: Number(h.getAttribute('aria-level')) || Number(h.tagName[1]) || 2, text: h.innerText.replace(/\\s+/g, ' ').trim().slice(0, 160), selector: __sel(h), box: __box(h), webPart: __webPart(h) }));
  const images = Array.from(document.querySelectorAll('img, [role=img]')).filter(__visible).slice(0, 500).map((i) => ({ src: i.currentSrc || i.getAttribute('src') || '', alt: i.getAttribute('alt'), ariaLabel: i.getAttribute('aria-label'), decorative: i.getAttribute('alt') === '' || i.getAttribute('role') === 'presentation' || i.getAttribute('aria-hidden') === 'true', selector: __sel(i), box: __box(i), webPart: __webPart(i), naturalWidth: i.naturalWidth || 0, naturalHeight: i.naturalHeight || 0, broken: i.tagName === 'IMG' && i.complete && i.naturalWidth === 0 }));
  const anchors = Array.from(document.querySelectorAll('a[href]'));
  const links = anchors.slice(0, 2000).map((a) => ({ href: a.href, raw: a.getAttribute('href'), text: __name(a), selector: __sel(a), box: __visible(a) ? __box(a) : null, webPart: __webPart(a), visible: __visible(a) }));
  const missingAnchors = anchors.filter((a) => { const h = a.getAttribute('href') || ''; if (!h.startsWith('#') || h.length < 2 || h === '#top') return false; let id = h.slice(1); try { id = decodeURIComponent(id); } catch (e) {} return !document.getElementById(id) && !document.getElementsByName(id).length; }).map((a) => ({ href: a.getAttribute('href'), text: __name(a), selector: __sel(a), box: __box(a) }));
  const iframes = Array.from(document.querySelectorAll('iframe')).map((f) => { let same = false; try { same = !!f.contentDocument; } catch (e) {} return { src: f.src, title: f.title, sameOrigin: same, selector: __sel(f), box: __box(f) }; });
  const wp = {};
  document.querySelectorAll('[data-sp-feature-tag]').forEach((e) => { const t = e.getAttribute('data-sp-feature-tag'); wp[t] = (wp[t] || 0) + 1; });
  const main = document.querySelector('main, [role=main], [data-automation-id="contentScrollRegion"]') || document.body;
  return {
    title: document.title, lang: document.documentElement.getAttribute('lang') || '',
    texts, outline, images, links, missingAnchors, iframes, webParts: Object.entries(wp).map(([tag, count]) => ({ tag, count })),
    counts: { elements: all.length, visible: visibleCount, interactive, shadowHosts: Array.from(all).filter((e) => e.shadowRoot).length },
    mainText: (main.innerText || '').replace(/\\s+/g, ' ').slice(0, 200000),
    pageHeight: document.documentElement.scrollHeight,
  };
}`;

/** Describe the currently focused element (keyboard test). */
export const FOCUS_INFO = `() => {
  ${HELPERS}
  const el = document.activeElement;
  if (!el || el === document.body || el === document.documentElement) return { isBody: true };
  const r = el.getBoundingClientRect();
  return { isBody: false, selector: __sel(el), tag: el.tagName.toLowerCase(), name: __name(el), box: __box(el), viewportBox: { x: r.left, y: r.top, width: r.width, height: r.height }, inIframe: el.tagName === 'IFRAME' };
}`;

/** Elements whose text content is cut off by overflow:hidden/clip. */
export const CLIPPED = `() => {
  ${HELPERS}
  const out = [];
  for (const el of document.body.querySelectorAll('*')) {
    if (!__visible(el) || !el.innerText || !el.innerText.trim()) continue;
    const cs = getComputedStyle(el);
    const y = (cs.overflowY === 'hidden' || cs.overflowY === 'clip') && el.scrollHeight > el.clientHeight + 2;
    const x = (cs.overflowX === 'hidden' || cs.overflowX === 'clip') && el.scrollWidth > el.clientWidth + 2 && cs.textOverflow !== 'ellipsis';
    if (y || x) out.push({ selector: __sel(el), box: __box(el), client: [el.clientWidth, el.clientHeight], scroll: [el.scrollWidth, el.scrollHeight], webPart: __webPart(el), text: el.innerText.replace(/\\s+/g, ' ').trim().slice(0, 80) });
    if (out.length > 200) break;
  }
  return { clipped: out, scrollWidth: document.documentElement.scrollWidth, clientWidth: document.documentElement.clientWidth };
}`;

/** Draw numbered markers over the page for an annotated screenshot. */
export const ANNOTATE = `(markers) => {
  const old = document.getElementById('__ap_overlay'); if (old) old.remove();
  const root = document.createElement('div');
  root.id = '__ap_overlay';
  root.style.cssText = 'position:absolute;left:0;top:0;width:0;height:0;z-index:2147483647;pointer-events:none';
  for (const m of markers) {
    const b = document.createElement('div');
    b.style.cssText = 'position:absolute;box-sizing:border-box;border:3px solid ' + m.color + ';outline:2px solid #fff;left:' + (m.box.x - 3) + 'px;top:' + (m.box.y - 3) + 'px;width:' + (m.box.width + 6) + 'px;height:' + (m.box.height + 6) + 'px';
    const n = document.createElement('div');
    n.textContent = String(m.n);
    n.style.cssText = 'position:absolute;left:' + Math.max(0, m.box.x - 14) + 'px;top:' + Math.max(0, m.box.y - 14) + 'px;min-width:22px;height:22px;padding:0 4px;border-radius:11px;background:' + m.color + ';color:#fff;font:bold 13px/22px Arial,sans-serif;text-align:center;border:2px solid #fff';
    root.appendChild(b); root.appendChild(n);
  }
  document.body.appendChild(root);
}`;

export const REMOVE_ANNOTATIONS = `() => { const o = document.getElementById('__ap_overlay'); if (o) o.remove(); }`;
