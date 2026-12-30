/**
 * AccessPoint UI stylesheet. All values come from the design tokens in @accesspoint/core
 * (design-tokens.ts), exposed as CSS custom properties. Everything is scoped under .ap-root so
 * nothing leaks into the SharePoint page. Layout responds to the web-part CONTAINER width
 * (container queries), not the browser viewport, because SharePoint columns vary.
 *
 * Do not hard-code colours or spacing here: add a token instead.
 */
import { tokensCss } from '@accesspoint/core';

export const APP_CSS = `
${tokensCss('.ap-root')}
.ap-root {
  --ap-accent-current: var(--ap-primary, var(--ap-accent));
  font-family: var(--ap-font-sans); font-size: var(--ap-fs-md); line-height: 1.5; color: var(--ap-text);
  background: var(--ap-bg); box-sizing: border-box; container-type: inline-size; container-name: ap;
  -webkit-font-smoothing: antialiased; text-rendering: optimizeLegibility;
}
.ap-root *, .ap-root *::before, .ap-root *::after { box-sizing: inherit; }
.ap-root :where(h1, h2, h3, h4, h5) { margin: 0; color: var(--ap-text); line-height: 1.3; font-weight: 600; letter-spacing: -0.005em; }
.ap-root :where(h2) { font-size: var(--ap-fs-lg); }
.ap-root :where(h3) { font-size: var(--ap-fs-lg); }
.ap-root :where(h4) { font-size: var(--ap-fs-md); }
.ap-root :where(p) { margin: 0 0 var(--ap-space-3); }
.ap-root :where(p:last-child) { margin-bottom: 0; }
.ap-root :where(ul, ol) { margin: 0 0 var(--ap-space-3); padding-left: var(--ap-space-5); }
.ap-root :where(li + li) { margin-top: var(--ap-space-1); }
.ap-root a { color: var(--ap-info); text-decoration: underline; text-underline-offset: 2px; text-decoration-thickness: 1px; }
.ap-root a:hover { text-decoration-thickness: 2px; }
.ap-root code, .ap-root kbd, .ap-root pre { font-family: var(--ap-font-mono); font-size: var(--ap-fs-sm); }
.ap-root code { background: var(--ap-code-bg); border-radius: var(--ap-radius-sm); padding: 1px 4px; overflow-wrap: anywhere; }
.ap-root :focus-visible { outline: 2px solid var(--ap-focus); outline-offset: 2px; }
.ap-root hr { border: 0; border-top: 1px solid var(--ap-border); margin: var(--ap-space-6) 0; }
.ap-root img { max-width: 100%; }
.ap-root .ap-sr { position: absolute !important; width: 1px; height: 1px; margin: -1px; padding: 0; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; border: 0; }
.ap-root .ap-skip { position: absolute; left: -9999px; z-index: 30; }
.ap-root .ap-skip:focus { left: var(--ap-space-2); top: var(--ap-space-2); background: var(--ap-surface); padding: var(--ap-space-2) var(--ap-space-3); border-radius: var(--ap-radius-md); box-shadow: var(--ap-shadow-md); }
.ap-icon { width: 16px; height: 16px; flex: none; stroke: currentColor; fill: none; stroke-width: 1.75; stroke-linecap: round; stroke-linejoin: round; }
.ap-icon.sm { width: 14px; height: 14px; } .ap-icon.lg { width: 20px; height: 20px; }

/* ───────── Shell ───────── */
.ap-shell { display: grid; grid-template-columns: var(--ap-sidebar-w) minmax(0, 1fr); min-height: 640px; background: var(--ap-bg); border: 1px solid var(--ap-border); border-radius: var(--ap-radius-lg); overflow: clip; position: relative; }
.ap-sidebar { background: var(--ap-surface); border-right: 1px solid var(--ap-border); display: flex; flex-direction: column; min-width: 0; }
.ap-brand { display: flex; align-items: center; gap: var(--ap-space-2); padding: var(--ap-space-4) var(--ap-space-4) var(--ap-space-3); font-weight: 600; font-size: var(--ap-fs-base); color: var(--ap-text); }
.ap-brand svg { flex: none; }
.ap-nav { padding: 0 var(--ap-space-2) var(--ap-space-3); overflow-y: auto; flex: 1; }
.ap-nav ul { list-style: none; margin: 0; padding: 0; }
.ap-nav li + li { margin-top: 1px; }
.ap-navitem, .ap-navgroup-btn { all: unset; box-sizing: border-box; display: flex; align-items: center; gap: var(--ap-space-2); width: 100%; min-height: 32px; padding: 6px var(--ap-space-2); border-radius: var(--ap-radius-md); cursor: pointer; color: var(--ap-text-secondary); font-size: var(--ap-fs-md); line-height: 1.3; position: relative; }
.ap-navitem:hover, .ap-navgroup-btn:hover { background: var(--ap-hover); color: var(--ap-text); }
.ap-navitem[aria-current="page"] { background: var(--ap-selected); color: var(--ap-text); font-weight: 600; }
.ap-navitem[aria-current="page"]::before { content: ""; position: absolute; left: -8px; top: 6px; bottom: 6px; width: 3px; border-radius: 0 3px 3px 0; background: var(--ap-accent-current); }
.ap-navitem[aria-current="page"] .ap-icon { color: var(--ap-accent-current); }
.ap-navitem:focus-visible, .ap-navgroup-btn:focus-visible { outline: 2px solid var(--ap-focus); outline-offset: -2px; }
.ap-navgroup { margin-top: var(--ap-space-3); }
.ap-navgroup-btn { font-size: var(--ap-fs-xs); font-weight: 600; color: var(--ap-text-muted); min-height: 28px; letter-spacing: .02em; }
.ap-navgroup-btn .ap-chev { margin-left: auto; transition: transform .15s; }
.ap-navgroup-btn[aria-expanded="false"] .ap-chev { transform: rotate(-90deg); }
.ap-navgroup ul { padding-left: 0; }
.ap-sidebar-foot { border-top: 1px solid var(--ap-border); padding: var(--ap-space-2); }
.ap-mainwrap { min-width: 0; display: flex; flex-direction: column; }
.ap-topbar { display: none; align-items: center; gap: var(--ap-space-2); padding: var(--ap-space-2) var(--ap-space-3); background: var(--ap-surface); border-bottom: 1px solid var(--ap-border); }
.ap-main { padding: var(--ap-space-6) var(--ap-space-8) var(--ap-space-10); min-width: 0; flex: 1; }
.ap-main:focus { outline: none; }
.ap-scrim { display: none; }
@container ap (max-width: 820px) {
  .ap-shell { grid-template-columns: minmax(0, 1fr); }
  .ap-sidebar { position: absolute; z-index: 20; inset: 0 auto 0 0; width: min(280px, 85%); transform: translateX(-102%); transition: transform .2s ease; box-shadow: var(--ap-shadow-lg); visibility: hidden; }
  .ap-shell.ap-nav-open .ap-sidebar { transform: none; visibility: visible; }
  .ap-shell.ap-nav-open .ap-scrim { display: block; position: absolute; inset: 0; z-index: 15; background: rgba(16, 24, 40, .32); }
  .ap-topbar { display: flex; }
  .ap-main { padding: var(--ap-space-4) var(--ap-space-4) var(--ap-space-8); }
}

/* ───────── Page header ───────── */
.ap-pagehead { display: flex; gap: var(--ap-space-4); align-items: flex-start; justify-content: space-between; flex-wrap: wrap; margin-bottom: var(--ap-space-6); }
.ap-pagehead-text { min-width: 0; flex: 1 1 320px; }
.ap-crumb { font-size: var(--ap-fs-sm); color: var(--ap-text-muted); margin-bottom: var(--ap-space-1); }
.ap-root .ap-pagetitle { font-size: var(--ap-fs-3xl); font-weight: 600; letter-spacing: -0.015em; line-height: 1.2; }
.ap-pagetitle:focus { outline: none; }
.ap-pagedesc { color: var(--ap-text-secondary); font-size: var(--ap-fs-base); margin: var(--ap-space-1) 0 0; max-width: 72ch; }
.ap-pagehead-actions { display: flex; gap: var(--ap-space-2); align-items: center; flex-wrap: wrap; }
.ap-helppanel { background: var(--ap-surface); border: 1px solid var(--ap-border); border-radius: var(--ap-radius-lg); padding: var(--ap-space-4) var(--ap-space-5); margin: calc(-1 * var(--ap-space-3)) 0 var(--ap-space-6); max-width: var(--ap-readable); font-size: var(--ap-fs-md); color: var(--ap-text-secondary); }
.ap-helppanel h3 { font-size: var(--ap-fs-md); margin-bottom: var(--ap-space-1); color: var(--ap-text); }
.ap-helppanel section + section { margin-top: var(--ap-space-3); }
.ap-lead { color: var(--ap-text-secondary); max-width: 72ch; }

/* ───────── Layout primitives ───────── */
.ap-stack { display: flex; flex-direction: column; gap: var(--ap-space-4); min-width: 0; }
.ap-stack.tight { gap: var(--ap-space-2); }
.ap-row { display: flex; flex-wrap: wrap; gap: var(--ap-space-3) var(--ap-space-4); align-items: flex-end; min-width: 0; }
.ap-row.center { align-items: center; }
.ap-row.tight { gap: var(--ap-space-2); }
.ap-root .ap-grid { display: grid; gap: var(--ap-space-4); grid-template-columns: repeat(auto-fill, minmax(min(240px, 100%), 1fr)); padding: 0; list-style: none; margin: 0; }
.ap-root .ap-grid > li { margin: 0; }
.ap-stack > .ap-section + .ap-section, .ap-two > .ap-section + .ap-section, .ap-split > .ap-section + .ap-section, .ap-grid > .ap-section + .ap-section { margin-top: 0; }
.ap-two { display: grid; gap: var(--ap-space-6); grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); align-items: start; }
.ap-split { display: grid; gap: var(--ap-space-6); grid-template-columns: minmax(280px, 360px) minmax(0, 1fr); align-items: start; }
@container ap (max-width: 1000px) { .ap-two, .ap-split { grid-template-columns: minmax(0, 1fr); } }
.ap-section + .ap-section { margin-top: var(--ap-space-8); }
.ap-section-head { display: flex; align-items: baseline; justify-content: space-between; gap: var(--ap-space-3); margin-bottom: var(--ap-space-3); flex-wrap: wrap; }
.ap-section-head h3 { font-size: var(--ap-fs-xl); }
.ap-section-head p { margin: 0; color: var(--ap-text-muted); font-size: var(--ap-fs-sm); }

/* Surfaces: one level only (no cards in cards) */
.ap-card, .ap-panel { background: var(--ap-surface); border: 1px solid var(--ap-border); border-radius: var(--ap-radius-lg); padding: var(--ap-space-5); min-width: 0; }
.ap-panel.flush { padding: 0; overflow: hidden; }
.ap-panel-head { display: flex; align-items: center; justify-content: space-between; gap: var(--ap-space-3); padding: var(--ap-space-3) var(--ap-space-4); border-bottom: 1px solid var(--ap-border); flex-wrap: wrap; }
.ap-panel-head h3, .ap-panel-head h4 { font-size: var(--ap-fs-md); }
.ap-panel-body { padding: var(--ap-space-4); }
.ap-card .ap-card, .ap-panel .ap-card, .ap-panel .ap-panel { border: 0; padding: 0; background: none; }
.ap-panel .ap-panel.ap-inset { background: var(--ap-surface-sunken); padding: var(--ap-space-4); border-radius: var(--ap-radius-md); }
.ap-muted { color: var(--ap-text-muted); font-size: var(--ap-fs-sm); }
.ap-secondary-text { color: var(--ap-text-secondary); }
.ap-big { font-size: var(--ap-fs-metric); font-weight: 600; line-height: 1.1; letter-spacing: -0.02em; font-variant-numeric: tabular-nums; }
.ap-num { font-variant-numeric: tabular-nums; }
.ap-kbd { font-family: var(--ap-font-mono); font-size: var(--ap-fs-xs); background: var(--ap-surface-sunken); border: 1px solid var(--ap-border); border-radius: var(--ap-radius-sm); padding: 0 5px; color: var(--ap-text-secondary); }
.ap-divider { border-top: 1px solid var(--ap-border); margin: var(--ap-space-4) 0; }
.ap-wrap-anywhere { overflow-wrap: anywhere; word-break: break-word; }

/* ───────── Forms ───────── */
.ap-field { display: flex; flex-direction: column; gap: 6px; min-width: 0; }
.ap-field > label, .ap-field .ap-label, .ap-root legend { font-weight: 500; font-size: var(--ap-fs-sm); color: var(--ap-text); }
.ap-field .ap-hint { font-size: var(--ap-fs-xs); color: var(--ap-text-muted); margin-top: -2px; overflow-wrap: anywhere; min-width: 0; }
.ap-field .ap-error { font-size: var(--ap-fs-xs); color: var(--ap-error); font-weight: 500; }
.ap-root input[type=text], .ap-root input[type=number], .ap-root input[type=url], .ap-root input[type=search], .ap-root input[type=email], .ap-root select, .ap-root textarea {
  font: inherit; font-size: var(--ap-fs-md); color: var(--ap-text); background: var(--ap-surface); border: 1px solid var(--ap-control); border-radius: var(--ap-radius-md);
  padding: 0 10px; height: var(--ap-control-h); max-width: 100%; min-width: 0; transition: border-color .12s, box-shadow .12s; }
.ap-root input:hover, .ap-root select:hover, .ap-root textarea:hover { border-color: var(--ap-text-secondary); }
.ap-root input:focus-visible, .ap-root select:focus-visible, .ap-root textarea:focus-visible { outline: 2px solid var(--ap-focus); outline-offset: 0; border-color: var(--ap-focus); }
.ap-root select { appearance: none; -webkit-appearance: none; padding-right: 32px; cursor: pointer;
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='16' viewBox='0 0 24 24' fill='none' stroke='%23525866' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E");
  background-repeat: no-repeat; background-position: right 10px center; }
.ap-root textarea { height: auto; padding: 8px 10px; font-family: var(--ap-font-mono); font-size: var(--ap-fs-sm); width: 100%; min-height: 140px; resize: vertical; line-height: 1.55; }
.ap-root input[type=search] { padding-left: 34px; background: var(--ap-surface) url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='16' viewBox='0 0 24 24' fill='none' stroke='%23626B7C' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Ccircle cx='11' cy='11' r='7'/%3E%3Cpath d='m20 20-3.5-3.5'/%3E%3C/svg%3E") no-repeat 10px center; }
.ap-root input[aria-invalid=true], .ap-root textarea[aria-invalid=true] { border-color: var(--ap-error); box-shadow: inset 0 0 0 1px var(--ap-error); }
.ap-root input[type=color] { width: var(--ap-control-h); height: var(--ap-control-h); padding: 3px; border: 1px solid var(--ap-control); border-radius: var(--ap-radius-md); background: var(--ap-surface); cursor: pointer; flex: none; }
.ap-root input[type=color]::-webkit-color-swatch-wrapper { padding: 0; } .ap-root input[type=color]::-webkit-color-swatch { border: 0; border-radius: 3px; }
.ap-root input[type=range] { width: 140px; accent-color: var(--ap-accent-current); height: var(--ap-control-h); }
.ap-root input[type=file] { font: inherit; font-size: var(--ap-fs-sm); max-width: 100%; }
.ap-root input[type=file]::file-selector-button { font: inherit; font-weight: 500; border: 1px solid var(--ap-control); background: var(--ap-surface); color: var(--ap-text); border-radius: var(--ap-radius-md); height: var(--ap-control-h); padding: 0 12px; margin-right: 10px; cursor: pointer; }
.ap-colorfield { display: flex; gap: 6px; align-items: center; }
.ap-colorfield input[type=text] { width: 120px; font-family: var(--ap-font-mono); font-size: var(--ap-fs-sm); }
.ap-check { display: flex; gap: var(--ap-space-2); align-items: flex-start; font-size: var(--ap-fs-md); line-height: 1.4; }
.ap-check input { width: 16px; height: 16px; margin: 2px 0 0; accent-color: var(--ap-accent-current); flex: none; }
.ap-check .ap-muted { display: block; }
.ap-root fieldset { border: 0; padding: 0; margin: 0; min-width: 0; }
.ap-root legend { padding: 0; margin-bottom: var(--ap-space-2); }
.ap-root fieldset.ap-boxed { border: 1px solid var(--ap-border); border-radius: var(--ap-radius-lg); padding: var(--ap-space-3) var(--ap-space-4) var(--ap-space-4); background: var(--ap-surface); }
.ap-root fieldset.ap-boxed > legend { padding: 0 var(--ap-space-1); margin-bottom: 0; }
.ap-checks { display: flex; flex-direction: column; gap: var(--ap-space-2); }

/* Segmented radio control */
.ap-seg { display: inline-flex; flex-wrap: wrap; background: var(--ap-surface-sunken); border: 1px solid var(--ap-border); border-radius: var(--ap-radius-md); padding: 2px; gap: 2px; }
.ap-seg label { position: relative; display: inline-flex; align-items: center; min-height: 30px; padding: 0 12px; border-radius: 4px; cursor: pointer; font-size: var(--ap-fs-md); color: var(--ap-text-secondary); }
.ap-seg input { position: absolute; opacity: 0; inset: 0; margin: 0; cursor: pointer; }
.ap-seg label:has(input:checked) { background: var(--ap-surface); color: var(--ap-text); font-weight: 600; box-shadow: var(--ap-shadow-sm), 0 0 0 1px var(--ap-border); }
.ap-seg label:has(input:focus-visible) { outline: 2px solid var(--ap-focus); outline-offset: 1px; }

/* Choice cards (radio) */
.ap-choices { display: grid; gap: var(--ap-space-2); grid-template-columns: repeat(auto-fit, minmax(min(220px, 100%), 1fr)); }
.ap-choice { position: relative; display: flex; gap: var(--ap-space-3); align-items: flex-start; padding: var(--ap-space-3) var(--ap-space-4); border: 1px solid var(--ap-border-strong); border-radius: var(--ap-radius-md); background: var(--ap-surface); cursor: pointer; }
.ap-choice:hover { background: var(--ap-hover); }
.ap-choice input { margin-top: 3px; accent-color: var(--ap-accent-current); width: 16px; height: 16px; flex: none; }
.ap-choice:has(input:checked) { border-color: var(--ap-accent-current); box-shadow: inset 0 0 0 1px var(--ap-accent-current); background: var(--ap-accent-subtle); }
.ap-choice strong { display: block; font-weight: 600; font-size: var(--ap-fs-md); }
.ap-choice span.ap-muted { display: block; }

/* ───────── Buttons ───────── */
.ap-btn { font: inherit; font-size: var(--ap-fs-md); font-weight: 500; cursor: pointer; border-radius: var(--ap-radius-md); padding: 0 14px; height: var(--ap-control-h); line-height: 1;
  border: 1px solid var(--ap-accent-current); background: var(--ap-accent-current); color: var(--ap-on-accent); display: inline-flex; align-items: center; justify-content: center; gap: 6px; white-space: nowrap; text-decoration: none; transition: background .12s, border-color .12s; }
.ap-btn:hover { background: var(--ap-accent-hover); border-color: var(--ap-accent-hover); }
.ap-btn:active { transform: translateY(0.5px); }
.ap-btn.ap-secondary { background: var(--ap-surface); color: var(--ap-text); border-color: var(--ap-border-strong); box-shadow: var(--ap-shadow-sm); }
.ap-btn.ap-secondary:hover { background: var(--ap-hover); border-color: var(--ap-control); }
.ap-btn.ap-ghost { background: transparent; color: var(--ap-text-secondary); border-color: transparent; box-shadow: none; }
.ap-btn.ap-ghost:hover { background: var(--ap-hover); color: var(--ap-text); }
.ap-btn.ap-danger { background: var(--ap-surface); color: var(--ap-error); border-color: var(--ap-border-strong); }
.ap-btn.ap-danger:hover { background: var(--ap-error-bg); border-color: var(--ap-error); }
.ap-btn[disabled], .ap-btn[aria-disabled=true] { cursor: not-allowed; opacity: .55; transform: none; }
.ap-btn.ap-small { height: var(--ap-control-h-sm); padding: 0 10px; font-size: var(--ap-fs-sm); }
.ap-btn.ap-large { height: 40px; padding: 0 18px; font-size: var(--ap-fs-base); }
.ap-iconbtn { all: unset; box-sizing: border-box; cursor: pointer; width: 30px; height: 30px; border-radius: var(--ap-radius-md); display: inline-flex; align-items: center; justify-content: center; color: var(--ap-text-muted); flex: none; }
.ap-iconbtn:hover { background: var(--ap-hover); color: var(--ap-text); }
.ap-iconbtn:focus-visible { outline: 2px solid var(--ap-focus); outline-offset: 0; }
.ap-iconbtn[aria-pressed=true] { color: var(--ap-accent-current); }
.ap-iconbtn[aria-pressed=true] .ap-icon { fill: currentColor; }
.ap-actions { display: flex; flex-wrap: wrap; gap: var(--ap-space-2); align-items: center; }

/* ───────── Tabs (single row, horizontally scrollable when it overflows) ───────── */
.ap-tabs [role=tablist] { display: flex; gap: var(--ap-space-1); border-bottom: 1px solid var(--ap-border); margin-bottom: var(--ap-space-5); overflow-x: auto; scrollbar-width: thin; }
.ap-tabs [role=tab] { font: inherit; font-size: var(--ap-fs-md); background: none; border: 0; border-bottom: 2px solid transparent; margin-bottom: -1px; padding: 10px 10px; cursor: pointer; color: var(--ap-text-secondary); white-space: nowrap; display: inline-flex; align-items: center; gap: 6px; }
.ap-tabs [role=tab]:hover { color: var(--ap-text); }
.ap-tabs [role=tab][aria-selected=true] { border-bottom-color: var(--ap-accent-current); color: var(--ap-text); font-weight: 600; }
.ap-tabs [role=tab]:focus-visible { outline: 2px solid var(--ap-focus); outline-offset: -2px; border-radius: var(--ap-radius-sm); }
.ap-tabs [role=tabpanel]:focus-visible { outline-offset: 4px; }
.ap-tabcount { font-size: var(--ap-fs-xs); font-weight: 500; background: var(--ap-neutral-bg); color: var(--ap-text-secondary); border-radius: var(--ap-radius-full); padding: 0 7px; line-height: 18px; }

/* ───────── Disclosure (details) ───────── */
.ap-root details.ap-disclosure { border: 1px solid var(--ap-border); border-radius: var(--ap-radius-md); background: var(--ap-surface); }
.ap-root details.ap-disclosure > summary { list-style: none; cursor: pointer; padding: 10px var(--ap-space-4); font-weight: 500; display: flex; align-items: center; gap: var(--ap-space-2); border-radius: var(--ap-radius-md); }
.ap-root details.ap-disclosure > summary::-webkit-details-marker { display: none; }
.ap-root details.ap-disclosure > summary::before { content: ""; width: 6px; height: 6px; border-right: 1.75px solid var(--ap-text-muted); border-bottom: 1.75px solid var(--ap-text-muted); transform: rotate(-45deg); transition: transform .15s; flex: none; margin: 0 2px; }
.ap-root details.ap-disclosure[open] > summary::before { transform: rotate(45deg); }
.ap-root details.ap-disclosure > summary:hover { background: var(--ap-hover); }
.ap-root details.ap-disclosure > .ap-disclosure-body { padding: 0 var(--ap-space-4) var(--ap-space-4); }
.ap-root details:not(.ap-disclosure) > summary { cursor: pointer; }

/* ───────── Status, notices ───────── */
.ap-badge { display: inline-flex; align-items: center; gap: 5px; font-weight: 500; font-size: var(--ap-fs-xs); padding: 1px 8px; border-radius: var(--ap-radius-full); white-space: nowrap; line-height: 20px; background: var(--ap-neutral-bg); color: var(--ap-text-secondary); }
.ap-badge .ap-dot { width: 6px; height: 6px; border-radius: 50%; background: currentColor; flex: none; }
.ap-badge.passed { color: var(--ap-success); background: var(--ap-success-bg); }
.ap-badge.failed { color: var(--ap-error); background: var(--ap-error-bg); }
.ap-badge.manual-review { color: var(--ap-warning); background: var(--ap-warning-bg); }
.ap-badge.info { color: var(--ap-info); background: var(--ap-info-bg); }
.ap-badge.not-applicable, .ap-badge.not-scanned, .ap-badge.unable-to-test { color: var(--ap-text-secondary); background: var(--ap-neutral-bg); }
.ap-sev { display: inline-flex; align-items: center; gap: 6px; font-size: var(--ap-fs-xs); color: var(--ap-text-secondary); white-space: nowrap; }
.ap-sev::before { content: ""; width: 8px; height: 8px; border-radius: 2px; background: var(--ap-control); }
.ap-sev.critical::before { background: var(--ap-error); } .ap-sev.serious::before { background: #D9480F; } .ap-sev.moderate::before { background: #C4870B; } .ap-sev.minor::before { background: var(--ap-control); }
.ap-notice { display: flex; gap: var(--ap-space-3); align-items: flex-start; border: 1px solid var(--ap-border); background: var(--ap-surface); padding: var(--ap-space-3) var(--ap-space-4); border-radius: var(--ap-radius-md); margin: 0 0 var(--ap-space-4); font-size: var(--ap-fs-md); }
.ap-notice > .ap-icon { margin-top: 2px; color: var(--ap-info); }
.ap-notice.warn { background: var(--ap-warning-bg); border-color: #F3D9A9; } .ap-notice.warn > .ap-icon { color: var(--ap-warning); }
.ap-notice.error { background: var(--ap-error-bg); border-color: #F6CBC7; } .ap-notice.error > .ap-icon { color: var(--ap-error); }
.ap-notice.ok { background: var(--ap-success-bg); border-color: #C3E3CD; } .ap-notice.ok > .ap-icon { color: var(--ap-success); }
.ap-notice.info { background: var(--ap-info-bg); border-color: #C9DCFB; }
.ap-notice-body { min-width: 0; flex: 1; }
.ap-notice-body strong:first-child { font-weight: 600; }
.ap-status { display: inline-flex; align-items: center; gap: 6px; font-size: var(--ap-fs-sm); color: var(--ap-text-secondary); }
.ap-status::before { content: ""; width: 8px; height: 8px; border-radius: 50%; background: var(--ap-control); flex: none; }
.ap-status.ok::before { background: #2E9E5B; } .ap-status.warn::before { background: #D98E04; } .ap-status.error::before { background: var(--ap-error); }
.ap-empty { text-align: center; padding: var(--ap-space-10) var(--ap-space-6); color: var(--ap-text-secondary); }
.ap-empty .ap-icon { width: 28px; height: 28px; color: var(--ap-text-muted); margin-bottom: var(--ap-space-2); }
.ap-empty h3 { font-size: var(--ap-fs-lg); margin-bottom: var(--ap-space-1); color: var(--ap-text); }
.ap-empty p { max-width: 52ch; margin: 0 auto var(--ap-space-4); }

/* ───────── Metrics & charts ───────── */
.ap-root .ap-metrics { display: grid; gap: var(--ap-space-3); grid-template-columns: repeat(auto-fit, minmax(min(150px, 100%), 1fr)); margin: 0; }
.ap-metric { background: var(--ap-surface); border: 1px solid var(--ap-border); border-radius: var(--ap-radius-lg); padding: var(--ap-space-4) var(--ap-space-5); min-width: 0; }
.ap-metric dt, .ap-metric .ap-metric-label { font-size: var(--ap-fs-sm); color: var(--ap-text-secondary); display: flex; align-items: center; gap: 6px; }
.ap-metric dd, .ap-metric .ap-metric-value { margin: var(--ap-space-1) 0 0; font-size: var(--ap-fs-metric); font-weight: 600; line-height: 1.1; letter-spacing: -0.02em; font-variant-numeric: tabular-nums; }
.ap-metric .ap-metric-of { font-size: var(--ap-fs-md); font-weight: 400; color: var(--ap-text-muted); letter-spacing: 0; }
.ap-metric .ap-metric-note { font-size: var(--ap-fs-xs); color: var(--ap-text-muted); margin-top: var(--ap-space-1); }
.ap-metric.tone-error dd, .ap-metric.tone-error .ap-metric-value { color: var(--ap-error); }
.ap-metric.tone-warn dd, .ap-metric.tone-warn .ap-metric-value { color: var(--ap-warning); }
.ap-bar { display: flex; height: 10px; border-radius: var(--ap-radius-full); overflow: hidden; background: var(--ap-neutral-bg); gap: 2px; }
.ap-bar > span { display: block; min-width: 3px; }
.ap-bar .s-ok { background: #2E9E5B; } .ap-bar .s-fail { background: var(--ap-error); } .ap-bar .s-warn { background: #D98E04; } .ap-bar .s-neutral { background: #A9B0BC; } .ap-bar .s-info { background: var(--ap-info); }
.ap-bar .s-critical { background: var(--ap-error); } .ap-bar .s-serious { background: #D9480F; } .ap-bar .s-moderate { background: #C4870B; } .ap-bar .s-minor { background: #A9B0BC; }
.ap-legend { display: flex; flex-wrap: wrap; gap: var(--ap-space-1) var(--ap-space-4); margin: var(--ap-space-2) 0 0; padding: 0; list-style: none; font-size: var(--ap-fs-sm); color: var(--ap-text-secondary); }
.ap-legend li { display: inline-flex; align-items: center; gap: 6px; margin: 0; }
.ap-legend .sw { width: 10px; height: 10px; border-radius: 2px; flex: none; }
.ap-legend strong { color: var(--ap-text); font-weight: 600; font-variant-numeric: tabular-nums; }
.ap-hbars { display: grid; grid-template-columns: minmax(0, max-content) minmax(80px, 1fr) max-content; gap: var(--ap-space-2) var(--ap-space-3); align-items: center; margin: 0; padding: 0; list-style: none; }
.ap-hbars > li { display: contents; }
.ap-hbars .lbl { font-size: var(--ap-fs-sm); color: var(--ap-text); overflow-wrap: anywhere; max-width: 32ch; }
.ap-hbars .track { height: 8px; background: var(--ap-neutral-bg); border-radius: var(--ap-radius-full); overflow: hidden; }
.ap-hbars .fill { height: 100%; background: var(--ap-text-secondary); border-radius: var(--ap-radius-full); min-width: 3px; }
.ap-hbars .fill.tone-error { background: var(--ap-error); } .ap-hbars .fill.tone-warn { background: #D98E04; } .ap-hbars .fill.tone-accent { background: var(--ap-accent-current); }
.ap-hbars .val { font-size: var(--ap-fs-sm); font-variant-numeric: tabular-nums; color: var(--ap-text); text-align: right; }
.ap-progress { width: 100%; height: 8px; border-radius: var(--ap-radius-full); background: var(--ap-neutral-bg); overflow: hidden; }
.ap-progress > span { display: block; height: 100%; background: var(--ap-accent-current); border-radius: var(--ap-radius-full); transition: width .4s; }
.ap-progress.indeterminate > span { width: 30%; animation: ap-indet 1.4s ease-in-out infinite; }
@keyframes ap-indet { 0% { transform: translateX(-100%); } 100% { transform: translateX(340%); } }

/* ───────── Tables ───────── */
.ap-table-wrap { overflow-x: auto; border: 1px solid var(--ap-border); border-radius: var(--ap-radius-lg); background: var(--ap-surface); }
.ap-table-wrap:focus-visible { outline-offset: 2px; }
.ap-root table.ap-data { border-collapse: separate; border-spacing: 0; width: 100%; font-size: var(--ap-fs-md); }
.ap-root table.ap-data caption { text-align: left; font-weight: 600; padding: var(--ap-space-3) var(--ap-space-4); font-size: var(--ap-fs-md); }
.ap-root table.ap-data th, .ap-root table.ap-data td { border-bottom: 1px solid var(--ap-border); padding: 10px var(--ap-space-4); text-align: left; vertical-align: top; }
.ap-root table.ap-data thead th { background: var(--ap-surface-sunken); font-size: var(--ap-fs-xs); font-weight: 600; color: var(--ap-text-secondary); white-space: nowrap; padding-top: 8px; padding-bottom: 8px; }
.ap-root table.ap-data tbody th { font-weight: 500; }
.ap-root table.ap-data tbody tr:last-child > * { border-bottom: 0; }
.ap-root table.ap-data tbody tr:hover > * { background: var(--ap-bg); }
.ap-root table.ap-data td.num, .ap-root table.ap-data th.num { text-align: right; font-variant-numeric: tabular-nums; }
.ap-root table.ap-data.compact th, .ap-root table.ap-data.compact td { padding: 6px var(--ap-space-3); }
.ap-root :not(.ap-table-wrap) > table.ap-data { border: 1px solid var(--ap-border); border-radius: var(--ap-radius-lg); overflow: hidden; background: var(--ap-surface); }
.ap-linkbtn { all: unset; cursor: pointer; color: var(--ap-info); text-decoration: underline; text-underline-offset: 2px; overflow-wrap: anywhere; }
.ap-linkbtn:hover { text-decoration-thickness: 2px; }
.ap-linkbtn:focus-visible { outline: 2px solid var(--ap-focus); outline-offset: 2px; border-radius: 2px; }

/* ───────── Code / evidence ───────── */
.ap-code { position: relative; min-width: 0; }
.ap-code .ap-codebar { display: flex; justify-content: space-between; align-items: center; margin-bottom: var(--ap-space-2); gap: var(--ap-space-2); flex-wrap: wrap; }
.ap-code .ap-codebar h4 { font-size: var(--ap-fs-sm); font-weight: 600; }
.ap-code pre { background: var(--ap-code-bg); color: var(--ap-text); border: 1px solid var(--ap-border); padding: var(--ap-space-3) var(--ap-space-4); border-radius: var(--ap-radius-md); overflow: auto; max-height: 360px; margin: 0; white-space: pre-wrap; word-break: break-word; line-height: 1.55; }
.ap-code pre code { background: none; padding: 0; }
.ap-math { font-size: var(--ap-fs-sm); background: var(--ap-code-bg); border: 1px solid var(--ap-border); padding: var(--ap-space-3) var(--ap-space-4); border-radius: var(--ap-radius-md); overflow-x: auto; }
.ap-eq { font-family: var(--ap-font-mono); font-size: var(--ap-fs-sm); background: var(--ap-code-bg); border-radius: var(--ap-radius-md); padding: var(--ap-space-2) var(--ap-space-3); overflow-x: auto; white-space: nowrap; }
.ap-kv { display: grid; grid-template-columns: max-content minmax(0, 1fr); gap: var(--ap-space-2) var(--ap-space-5); margin: 0; font-size: var(--ap-fs-md); }
.ap-kv dt { color: var(--ap-text-muted); font-size: var(--ap-fs-sm); padding-top: 1px; }
.ap-kv dd { margin: 0; min-width: 0; overflow-wrap: anywhere; }
@container ap (max-width: 520px) { .ap-kv { grid-template-columns: minmax(0, 1fr); gap: 2px; } .ap-kv dd { margin-bottom: var(--ap-space-2); } }
.ap-evidence { display: grid; gap: var(--ap-space-4); }
.ap-evidence h5 { font-size: var(--ap-fs-xs); font-weight: 600; color: var(--ap-text-muted); text-transform: none; margin-bottom: var(--ap-space-1); }

/* ───────── Findings list ───────── */
.ap-findings { list-style: none; padding: 0; margin: 0; border: 1px solid var(--ap-border); border-radius: var(--ap-radius-lg); background: var(--ap-surface); overflow: hidden; }
.ap-findings > li { margin: 0; border-bottom: 1px solid var(--ap-border); }
.ap-findings > li:last-child { border-bottom: 0; }
.ap-finding > summary { list-style: none; cursor: pointer; display: flex; gap: var(--ap-space-3); align-items: flex-start; padding: var(--ap-space-3) var(--ap-space-4); }
.ap-finding > summary::-webkit-details-marker { display: none; }
.ap-finding > summary:hover { background: var(--ap-bg); }
.ap-finding > summary .ap-finding-msg { flex: 1; min-width: 0; overflow-wrap: anywhere; }
.ap-finding > summary .ap-finding-meta { font-size: var(--ap-fs-xs); color: var(--ap-text-muted); margin-top: 2px; }
.ap-finding[open] > summary { background: var(--ap-bg); }
.ap-finding-body { padding: var(--ap-space-2) var(--ap-space-4) var(--ap-space-4) var(--ap-space-4); }
.ap-root :not(.ap-findings) > .ap-finding { border: 1px solid var(--ap-border); border-radius: var(--ap-radius-md); background: var(--ap-surface); margin-bottom: var(--ap-space-2); }

/* ───────── Swatches ───────── */
.ap-swatch { width: 100%; min-height: 72px; border-radius: var(--ap-radius-md); box-shadow: inset 0 0 0 1px rgba(0,0,0,.08); display: flex; align-items: flex-end; padding: 6px 8px; font-family: var(--ap-font-mono); font-weight: 600; font-size: var(--ap-fs-sm); }
.ap-swatches { display: grid; gap: var(--ap-space-3); grid-template-columns: repeat(auto-fill, minmax(140px, 1fr)); }
.ap-chip { display: inline-block; width: 14px; height: 14px; border-radius: 3px; box-shadow: inset 0 0 0 1px rgba(0,0,0,.18); vertical-align: -2px; flex: none; }

/* ───────── Tool cards (Home) ───────── */
.ap-toolcard { position: relative; display: flex; gap: var(--ap-space-3); align-items: flex-start; padding: var(--ap-space-4); background: var(--ap-surface); border: 1px solid var(--ap-border); border-radius: var(--ap-radius-lg); height: 100%; transition: border-color .12s, box-shadow .12s; }
.ap-toolcard:hover { border-color: var(--ap-border-strong); box-shadow: var(--ap-shadow-sm); }
.ap-toolcard:focus-within { border-color: var(--ap-focus); }
.ap-toolcard .ap-toolicon { width: 32px; height: 32px; border-radius: var(--ap-radius-md); background: var(--ap-accent-subtle); color: var(--ap-accent-current); display: inline-flex; align-items: center; justify-content: center; flex: none; }
.ap-toolcard .ap-toolbody { min-width: 0; flex: 1; }
.ap-toolcard a.ap-toollink { color: var(--ap-text); text-decoration: none; font-weight: 600; font-size: var(--ap-fs-md); }
.ap-toolcard a.ap-toollink::after { content: ""; position: absolute; inset: 0; border-radius: var(--ap-radius-lg); }
.ap-toolcard a.ap-toollink:focus-visible { outline: none; }
.ap-toolcard a.ap-toollink:focus-visible::after { outline: 2px solid var(--ap-focus); outline-offset: 2px; }
.ap-toolcard p { margin: 2px 0 0; font-size: var(--ap-fs-sm); color: var(--ap-text-secondary); }
.ap-toolcard .ap-iconbtn { position: relative; z-index: 1; margin: -4px -4px 0 0; }
.ap-hero { display: grid; gap: var(--ap-space-4); grid-template-columns: repeat(auto-fit, minmax(min(280px, 100%), 1fr)); }
.ap-entry { position: relative; display: flex; gap: var(--ap-space-4); align-items: flex-start; padding: var(--ap-space-5); border: 1px solid var(--ap-border); border-radius: var(--ap-radius-lg); background: var(--ap-surface); }
.ap-entry:hover { border-color: var(--ap-border-strong); box-shadow: var(--ap-shadow-sm); }
.ap-entry .ap-toolicon { width: 40px; height: 40px; border-radius: var(--ap-radius-md); background: var(--ap-accent-current); color: #fff; display: inline-flex; align-items: center; justify-content: center; flex: none; }
.ap-entry .ap-toolicon .ap-icon { width: 20px; height: 20px; }
.ap-entry a { color: var(--ap-text); text-decoration: none; font-weight: 600; font-size: var(--ap-fs-lg); }
.ap-entry a::after { content: ""; position: absolute; inset: 0; border-radius: var(--ap-radius-lg); }
.ap-entry a:focus-visible { outline: none; } .ap-entry a:focus-visible::after { outline: 2px solid var(--ap-focus); outline-offset: 2px; }
.ap-entry p { margin: 4px 0 0; color: var(--ap-text-secondary); font-size: var(--ap-fs-md); }

/* ───────── Steps (guided forms) ───────── */
.ap-steps { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 0; }
.ap-step { display: grid; grid-template-columns: 28px minmax(0, 1fr); gap: var(--ap-space-4); position: relative; padding-bottom: var(--ap-space-6); margin: 0 !important; }
.ap-step:not(:last-child)::before { content: ""; position: absolute; left: 13.5px; top: 32px; bottom: 6px; width: 1px; background: var(--ap-border); }
.ap-stepnum { width: 28px; height: 28px; border-radius: 50%; border: 1px solid var(--ap-border-strong); background: var(--ap-surface); display: inline-flex; align-items: center; justify-content: center; font-size: var(--ap-fs-sm); font-weight: 600; color: var(--ap-text-secondary); }
.ap-step h3 { font-size: var(--ap-fs-base); margin: 3px 0 var(--ap-space-3); }

/* ───────── Screenshot viewer ───────── */
.ap-inspector { display: grid; grid-template-columns: minmax(0, 1fr) minmax(260px, 340px); gap: var(--ap-space-4); align-items: start; }
@container ap (max-width: 1000px) { .ap-inspector { grid-template-columns: minmax(0, 1fr); } }
.ap-viewer { border: 1px solid var(--ap-border); border-radius: var(--ap-radius-lg); background: var(--ap-surface); overflow: hidden; min-width: 0; }
.ap-viewer-bar { display: flex; flex-wrap: wrap; gap: var(--ap-space-2) var(--ap-space-4); align-items: center; justify-content: space-between; padding: var(--ap-space-2) var(--ap-space-3); border-bottom: 1px solid var(--ap-border); }
.ap-viewport { overflow: auto; max-height: 640px; background: var(--ap-surface-sunken); position: relative; }
.ap-canvas { position: relative; transform-origin: 0 0; }
.ap-canvas img { display: block; max-width: none; }
.ap-mark { all: unset; box-sizing: border-box; position: absolute; border: 2px solid var(--ap-error); border-radius: 2px; cursor: pointer; }
.ap-mark.tone-warn { border-color: #B45309; } .ap-mark.tone-info { border-color: var(--ap-info); } .ap-mark.tone-neutral { border-color: #525866; border-style: dashed; }
.ap-mark > span { position: absolute; left: -2px; top: -20px; min-width: 18px; height: 18px; padding: 0 5px; border-radius: 3px; background: var(--ap-error); color: #fff; font: 600 11px/18px var(--ap-font-sans); text-align: center; }
.ap-mark.tone-warn > span { background: #92400E; } .ap-mark.tone-info > span { background: var(--ap-info); } .ap-mark.tone-neutral > span { background: #525866; }
.ap-mark[aria-pressed=true] { box-shadow: 0 0 0 3px rgba(23, 92, 211, .35), 0 0 0 9999px rgba(16, 24, 40, .28); z-index: 2; }
.ap-mark:focus-visible { outline: 2px solid var(--ap-focus); outline-offset: 2px; z-index: 3; }
.ap-sidelist { border: 1px solid var(--ap-border); border-radius: var(--ap-radius-lg); background: var(--ap-surface); max-height: 700px; overflow: auto; }
.ap-sidelist ol, .ap-sidelist ul { list-style: none; margin: 0; padding: 0; }
.ap-sidelist li { margin: 0; border-bottom: 1px solid var(--ap-border); }
.ap-sidelist li:last-child { border-bottom: 0; }
.ap-sideitem { all: unset; box-sizing: border-box; display: grid; grid-template-columns: 24px minmax(0, 1fr); gap: var(--ap-space-2); width: 100%; padding: var(--ap-space-3); cursor: pointer; font-size: var(--ap-fs-sm); }
.ap-sideitem:hover { background: var(--ap-bg); }
.ap-sideitem[aria-pressed=true] { background: var(--ap-info-bg); }
.ap-sideitem:focus-visible { outline: 2px solid var(--ap-focus); outline-offset: -2px; }
.ap-sideitem .n { display: inline-flex; align-items: center; justify-content: center; height: 20px; min-width: 20px; border-radius: 3px; background: var(--ap-neutral-bg); font-weight: 600; font-size: 11px; color: var(--ap-text-secondary); }
.ap-crop { border: 1px solid var(--ap-border); border-radius: var(--ap-radius-md); overflow: hidden; background: var(--ap-surface-sunken); position: relative; }

/* ───────── Issues explorer ───────── */
.ap-explorer { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1.1fr); gap: var(--ap-space-4); align-items: start; }
@container ap (max-width: 1100px) { .ap-explorer { grid-template-columns: minmax(0, 1fr); } }
.ap-filters { display: flex; flex-wrap: wrap; gap: var(--ap-space-3); align-items: flex-end; margin-bottom: var(--ap-space-4); }
.ap-filters .ap-field { flex: 0 1 180px; }
.ap-filters .ap-field.grow { flex: 1 1 240px; }
.ap-filters select, .ap-filters input { width: 100%; }
.ap-issuelist { list-style: none; margin: 0; padding: 0; border: 1px solid var(--ap-border); border-radius: var(--ap-radius-lg); background: var(--ap-surface); overflow: hidden; }
.ap-issuelist > li { margin: 0; border-bottom: 1px solid var(--ap-border); }
.ap-issuelist > li:last-child { border-bottom: 0; }
.ap-issuelist .ap-grouphead { padding: 8px var(--ap-space-4); background: var(--ap-surface-sunken); font-size: var(--ap-fs-xs); font-weight: 600; color: var(--ap-text-secondary); display: flex; justify-content: space-between; gap: var(--ap-space-2); }
.ap-issue { all: unset; box-sizing: border-box; display: flex; flex-direction: column; gap: 4px; width: 100%; padding: var(--ap-space-3) var(--ap-space-4); cursor: pointer; }
.ap-issue:hover { background: var(--ap-bg); }
.ap-issue[aria-pressed=true] { background: var(--ap-info-bg); box-shadow: inset 3px 0 0 var(--ap-info); }
.ap-issue:focus-visible { outline: 2px solid var(--ap-focus); outline-offset: -2px; }
.ap-issue .t { font-size: var(--ap-fs-md); color: var(--ap-text); overflow-wrap: anywhere; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
.ap-issue .m { display: flex; flex-wrap: wrap; gap: var(--ap-space-1) var(--ap-space-3); align-items: center; font-size: var(--ap-fs-xs); color: var(--ap-text-muted); }
.ap-detail { position: sticky; top: var(--ap-space-4); }
.ap-detail h4 { font-size: var(--ap-fs-lg); line-height: 1.35; }
.ap-measure { display: grid; grid-template-columns: repeat(auto-fit, minmax(120px, 1fr)); gap: 1px; background: var(--ap-border); border: 1px solid var(--ap-border); border-radius: var(--ap-radius-md); overflow: hidden; }
.ap-measure > div { background: var(--ap-surface); padding: var(--ap-space-2) var(--ap-space-3); }
.ap-measure .k { font-size: var(--ap-fs-xs); color: var(--ap-text-muted); }
.ap-measure .v { font-size: var(--ap-fs-lg); font-weight: 600; font-variant-numeric: tabular-nums; }

/* ───────── Misc ───────── */
.ap-imgbox { max-width: 100%; max-height: 360px; display: block; border: 1px solid var(--ap-border); border-radius: var(--ap-radius-md); background: repeating-conic-gradient(#E6E8EC 0% 25%, #fff 0% 50%) 50% / 16px 16px; }
.ap-preview-frame { width: 100%; border: 1px solid var(--ap-border); border-radius: var(--ap-radius-md); background: #fff; display: block; }
.ap-menu { position: relative; display: inline-block; }
.ap-menu-list { position: absolute; right: 0; top: calc(100% + 4px); z-index: 10; min-width: 240px; background: var(--ap-surface); border: 1px solid var(--ap-border); border-radius: var(--ap-radius-md); box-shadow: var(--ap-shadow-md); padding: 4px; list-style: none; margin: 0; }
.ap-menu-list li { margin: 0; }
.ap-menu-list button { all: unset; box-sizing: border-box; display: flex; flex-direction: column; width: 100%; padding: 8px 10px; border-radius: 4px; cursor: pointer; font-size: var(--ap-fs-md); }
.ap-menu-list button:hover, .ap-menu-list button:focus-visible { background: var(--ap-hover); outline: none; }
.ap-menu-list button:focus-visible { box-shadow: inset 0 0 0 2px var(--ap-focus); }
.ap-menu-list .ap-muted { font-size: var(--ap-fs-xs); }
.ap-pill { display: inline-flex; align-items: center; gap: 6px; padding: 4px 10px; border: 1px solid var(--ap-border); border-radius: var(--ap-radius-full); background: var(--ap-surface); font-size: var(--ap-fs-sm); color: var(--ap-text-secondary); }
.ap-statusbar { display: flex; flex-wrap: wrap; gap: var(--ap-space-2) var(--ap-space-5); align-items: center; padding: var(--ap-space-3) var(--ap-space-4); border: 1px solid var(--ap-border); border-radius: var(--ap-radius-lg); background: var(--ap-surface); margin-bottom: var(--ap-space-5); }
.ap-statusbar .ap-actions { margin-left: auto; }
.ap-statusbar { padding: var(--ap-space-2) var(--ap-space-4); font-size: var(--ap-fs-sm); }
.ap-root .ap-statusbar details.ap-disclosure { border: 0; background: none; margin-left: auto; }
.ap-root .ap-statusbar details.ap-disclosure > summary { padding: 4px 8px; font-size: var(--ap-fs-sm); color: var(--ap-text-secondary); }
.ap-root .ap-statusbar details.ap-disclosure[open] { flex-basis: 100%; margin-left: 0; }
.ap-root .ap-statusbar details.ap-disclosure > .ap-disclosure-body { padding: var(--ap-space-2) var(--ap-space-2) var(--ap-space-1); }
.ap-log { font-family: var(--ap-font-mono); font-size: var(--ap-fs-xs); max-height: 240px; overflow: auto; list-style: none; padding: var(--ap-space-3); margin: 0; background: var(--ap-code-bg); border-radius: var(--ap-radius-md); }
.ap-log li { margin: 0; padding: 2px 0; overflow-wrap: anywhere; }

@media (prefers-reduced-motion: reduce) { .ap-root *, .ap-root *::before, .ap-root *::after { transition: none !important; animation: none !important; } }
@media (forced-colors: active) {
  .ap-navitem[aria-current="page"] { outline: 2px solid CanvasText; }
  .ap-badge, .ap-btn, .ap-tabs [role=tab][aria-selected=true] { forced-color-adjust: auto; border: 1px solid CanvasText; }
  .ap-bar > span, .ap-hbars .fill, .ap-progress > span { forced-color-adjust: none; background: CanvasText; }
  .ap-mark { border-color: Highlight; }
}
`;
