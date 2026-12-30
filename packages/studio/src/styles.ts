/**
 * All app CSS, scoped under .ap-root so it cannot leak into the SharePoint page.
 * Colours: every text/background pair below meets WCAG AA (checked in test/styles.test.ts).
 * --ap-primary can be overridden from the SharePoint theme (see mount.tsx); it is forced to a
 * value with ≥4.5:1 against white before use.
 */
export const APP_CSS = `
.ap-root { --ap-primary: #0F6CBD; --ap-primary-dark: #0C3B5E; --ap-text: #1A1A1A; --ap-muted: #4D4D4D; --ap-bg: #FFFFFF; --ap-surface: #F5F5F5;
  --ap-border: #757575; --ap-border-soft: #D1D1D1; --ap-focus: #0F6CBD; --ap-pass: #0E700E; --ap-fail: #B10E1C; --ap-warn: #8A5300; --ap-info: #0F5BA8;
  font-family: "Segoe UI", "Segoe UI Web (West European)", -apple-system, BlinkMacSystemFont, Roboto, "Helvetica Neue", Arial, sans-serif;
  font-size: 1rem; line-height: 1.5; color: var(--ap-text); background: var(--ap-bg); box-sizing: border-box; container-type: inline-size; }
.ap-root *, .ap-root *::before, .ap-root *::after { box-sizing: inherit; }
.ap-root h1, .ap-root h2, .ap-root h3, .ap-root h4 { line-height: 1.25; margin: 0 0 .5rem; color: var(--ap-text); }
.ap-root h1 { font-size: 1.75rem; } .ap-root h2 { font-size: 1.375rem; } .ap-root h3 { font-size: 1.125rem; } .ap-root h4 { font-size: 1rem; }
.ap-root p { margin: 0 0 .75rem; }
.ap-root a { color: var(--ap-info); text-decoration: underline; }
.ap-root :focus-visible { outline: 3px solid var(--ap-focus); outline-offset: 2px; }
.ap-root .ap-sr { position: absolute !important; width: 1px; height: 1px; margin: -1px; padding: 0; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; border: 0; }
.ap-root .ap-skip { position: absolute; left: -9999px; } .ap-root .ap-skip:focus { left: 8px; top: 8px; z-index: 10; background: #fff; padding: 8px; }

.ap-shell { display: grid; grid-template-columns: 240px minmax(0, 1fr); min-height: 600px; border: 1px solid var(--ap-border-soft); border-radius: 8px; overflow: hidden; }
@container (max-width: 760px) { .ap-shell { grid-template-columns: 1fr; } .ap-nav { border-right: 0 !important; border-bottom: 1px solid var(--ap-border-soft); } }
.ap-nav { background: var(--ap-surface); border-right: 1px solid var(--ap-border-soft); padding: 12px; }
.ap-nav h2 { font-size: .8125rem; text-transform: uppercase; letter-spacing: .04em; color: var(--ap-muted); margin: 16px 8px 4px; }
.ap-nav ul { list-style: none; margin: 0; padding: 0; }
.ap-nav button { all: unset; box-sizing: border-box; display: flex; gap: 8px; align-items: center; width: 100%; padding: 8px 10px; border-radius: 6px; cursor: pointer; color: var(--ap-text); }
.ap-nav button:hover { background: #E6E6E6; }
.ap-nav button[aria-current="page"] { background: var(--ap-primary); color: #fff; font-weight: 600; }
.ap-nav button:focus-visible { outline: 3px solid var(--ap-focus); outline-offset: 1px; }
.ap-brand { display: flex; align-items: center; gap: 8px; padding: 4px 8px 8px; font-weight: 700; font-size: 1.125rem; }
.ap-main { padding: 20px 24px 32px; min-width: 0; }
.ap-lead { color: var(--ap-muted); max-width: 75ch; }

.ap-grid { display: grid; gap: 16px; grid-template-columns: repeat(auto-fit, minmax(min(260px, 100%), 1fr)); }
.ap-two { display: grid; gap: 20px; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); }
@container (max-width: 900px) { .ap-two { grid-template-columns: 1fr; } }
.ap-card { border: 1px solid var(--ap-border-soft); border-radius: 8px; padding: 16px; background: var(--ap-bg); min-width: 0; }
.ap-card.ap-tool { display: flex; flex-direction: column; gap: 4px; }
.ap-card.ap-tool h3 { margin: 0; }
.ap-row { display: flex; flex-wrap: wrap; gap: 12px; align-items: flex-end; }
.ap-stack { display: flex; flex-direction: column; gap: 12px; }

.ap-field { display: flex; flex-direction: column; gap: 4px; min-width: 0; }
.ap-field label, .ap-field .ap-label { font-weight: 600; font-size: .9375rem; }
.ap-field .ap-hint { font-size: .875rem; color: var(--ap-muted); }
.ap-field .ap-error { font-size: .875rem; color: var(--ap-fail); font-weight: 600; }
.ap-root input[type=text], .ap-root input[type=number], .ap-root input[type=url], .ap-root input[type=search], .ap-root select, .ap-root textarea {
  font: inherit; color: var(--ap-text); background: #fff; border: 1px solid var(--ap-border); border-radius: 4px; padding: 6px 8px; min-height: 36px; max-width: 100%; }
.ap-root textarea { font-family: Consolas, "Courier New", monospace; font-size: .875rem; width: 100%; min-height: 160px; resize: vertical; }
.ap-root input[aria-invalid=true] { border-color: var(--ap-fail); border-width: 2px; }
.ap-root input[type=color] { width: 44px; height: 36px; padding: 2px; border: 1px solid var(--ap-border); border-radius: 4px; background: #fff; }
.ap-root input[type=range] { width: 160px; accent-color: var(--ap-primary); }
.ap-colorfield { display: flex; gap: 6px; align-items: center; }
.ap-colorfield input[type=text] { width: 110px; font-family: Consolas, monospace; }
.ap-check { display: flex; gap: 8px; align-items: center; }
.ap-check input { width: 18px; height: 18px; accent-color: var(--ap-primary); }
.ap-root fieldset { border: 1px solid var(--ap-border-soft); border-radius: 6px; padding: 8px 12px 12px; margin: 0; min-width: 0; }
.ap-root legend { font-weight: 600; padding: 0 4px; }

.ap-btn { font: inherit; font-weight: 600; cursor: pointer; border-radius: 4px; padding: 6px 14px; min-height: 36px; border: 1px solid var(--ap-primary); background: var(--ap-primary); color: #fff; display: inline-flex; align-items: center; gap: 6px; }
.ap-btn:hover { background: var(--ap-primary-dark); border-color: var(--ap-primary-dark); }
.ap-btn.ap-secondary { background: #fff; color: var(--ap-primary-dark); border-color: var(--ap-border); }
.ap-btn.ap-secondary:hover { background: var(--ap-surface); }
.ap-btn.ap-danger { background: #fff; color: var(--ap-fail); border-color: var(--ap-fail); }
.ap-btn[disabled] { cursor: not-allowed; opacity: .6; }
.ap-btn.ap-small { padding: 2px 8px; min-height: 28px; font-size: .875rem; }
.ap-iconbtn { all: unset; cursor: pointer; padding: 4px; border-radius: 4px; display: inline-flex; color: var(--ap-muted); }
.ap-iconbtn:focus-visible { outline: 3px solid var(--ap-focus); }
.ap-iconbtn[aria-pressed=true] { color: var(--ap-warn); }

.ap-tabs [role=tablist] { display: flex; flex-wrap: wrap; gap: 4px; border-bottom: 1px solid var(--ap-border-soft); margin-bottom: 16px; }
.ap-tabs [role=tab] { font: inherit; background: none; border: 0; border-bottom: 3px solid transparent; padding: 8px 12px; cursor: pointer; color: var(--ap-text); }
.ap-tabs [role=tab][aria-selected=true] { border-bottom-color: var(--ap-primary); font-weight: 700; color: var(--ap-primary-dark); }
.ap-tabs [role=tab]:focus-visible { outline: 3px solid var(--ap-focus); outline-offset: -3px; }

.ap-badge { display: inline-flex; align-items: center; gap: 4px; font-weight: 700; font-size: .875rem; padding: 1px 8px; border-radius: 999px; border: 1px solid currentColor; white-space: nowrap; }
.ap-badge.passed { color: var(--ap-pass); background: #F1FAF1; } .ap-badge.failed { color: var(--ap-fail); background: #FDF3F4; }
.ap-badge.manual-review { color: var(--ap-warn); background: #FFF9F0; } .ap-badge.not-applicable, .ap-badge.not-scanned, .ap-badge.unable-to-test { color: var(--ap-muted); background: #fff; }
.ap-notice { border-left: 5px solid var(--ap-info); background: #F0F6FC; padding: 10px 14px; border-radius: 4px; margin: 0 0 12px; }
.ap-notice.warn { border-color: var(--ap-warn); background: #FFF9F0; } .ap-notice.error { border-color: var(--ap-fail); background: #FDF3F4; } .ap-notice.ok { border-color: var(--ap-pass); background: #F1FAF1; }
.ap-code { position: relative; }
.ap-code pre { background: #1E1E1E; color: #F3F3F3; padding: 12px; border-radius: 6px; overflow: auto; max-height: 360px; font-size: .8125rem; margin: 0; white-space: pre-wrap; word-break: break-word; }
.ap-code .ap-codebar { display: flex; justify-content: space-between; align-items: center; margin-bottom: 4px; gap: 8px; }
.ap-math { font-family: Consolas, monospace; font-size: .875rem; background: var(--ap-surface); padding: 10px; border-radius: 6px; overflow-x: auto; }
.ap-table-wrap { overflow-x: auto; }
.ap-root table.ap-data { border-collapse: collapse; width: 100%; font-size: .9375rem; }
.ap-root table.ap-data th, .ap-root table.ap-data td { border: 1px solid var(--ap-border-soft); padding: 6px 8px; text-align: left; vertical-align: top; }
.ap-root table.ap-data th { background: var(--ap-surface); }
.ap-swatch { width: 100%; min-height: 72px; border-radius: 6px; border: 1px solid var(--ap-border-soft); display: flex; align-items: flex-end; padding: 6px 8px; font-family: Consolas, monospace; font-weight: 700; }
.ap-swatches { display: grid; gap: 8px; grid-template-columns: repeat(auto-fill, minmax(120px, 1fr)); }
.ap-big { font-size: 2rem; font-weight: 700; line-height: 1.1; }
.ap-preview-frame { width: 100%; border: 1px solid var(--ap-border); border-radius: 6px; background: #fff; display: block; }
.ap-finding { border: 1px solid var(--ap-border-soft); border-radius: 6px; padding: 8px 12px; margin-bottom: 8px; }
.ap-finding summary { cursor: pointer; display: flex; gap: 8px; align-items: baseline; flex-wrap: wrap; }
.ap-muted { color: var(--ap-muted); font-size: .9375rem; }
.ap-kbd { font-family: Consolas, monospace; background: var(--ap-surface); border: 1px solid var(--ap-border-soft); border-radius: 3px; padding: 0 4px; }
.ap-imgbox { max-width: 100%; max-height: 360px; display: block; border: 1px solid var(--ap-border-soft); background: repeating-conic-gradient(#ddd 0% 25%, #fff 0% 50%) 50% / 16px 16px; }
.ap-iconcell { display: flex; flex-direction: column; align-items: center; gap: 4px; padding: 8px; border: 1px solid var(--ap-border-soft); border-radius: 6px; background: #fff; cursor: pointer; font: inherit; font-size: .8125rem; color: var(--ap-text); }
.ap-iconcell[aria-pressed=true] { border: 2px solid var(--ap-primary); }
@media (prefers-reduced-motion: reduce) { .ap-root * { transition: none !important; animation: none !important; } }
@media (forced-colors: active) { .ap-nav button[aria-current="page"] { outline: 2px solid CanvasText; } .ap-badge { forced-color-adjust: auto; } }
`;
