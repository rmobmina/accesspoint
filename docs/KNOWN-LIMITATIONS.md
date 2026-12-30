# Known limitations

These are stated plainly so that nobody over-relies on the tool.

## Compliance

- Automated checks detect a subset of WCAG failures, roughly a third to a half of success criteria with any automation at all. **AccessPoint never declares a page or site compliant.**
- In the success-criteria summary, a criterion is shown as **Failed** when evidence exists. Otherwise it shows **Manual review required**, never Passed.

## Site Auditor

| Area | Limitation |
|---|---|
| Identity | A shared service reads SharePoint as **one account**, from the `npm run login` session. Users may see results for pages they can't open themselves. Use the CLI for per-user audits. |
| Sign-in sessions | Sessions expire. Expired pages are reported as "Not tested: access", never as passed. |
| Text over images or gradients | Contrast can't be computed. Marked manual review. |
| Text shadows, opacity, filters | Shadows are flagged "suspected". Ancestors with opacity or filters are marked manual review. |
| Cross-origin iframes (Forms, Stream, Power BI, YouTube) | Not inspected. Marked "Unable to test". |
| Closed shadow DOM | Not inspected. Open shadow roots are counted in coverage. |
| Keyboard test | Presses **Tab** only. It doesn't open menus, dialogs or tabs, and doesn't test arrow-key widgets. "No visible focus" uses a pixel comparison of focused vs unfocused, which is suspected, not confirmed. Focus order logic needs a human. Up to 80 stops are recorded. |
| 200% zoom | Simulated as a 640×400 CSS-pixel viewport. That matches browser zoom on a 1280×800 window, but not "text-only" zoom. |
| Reflow | Tested only at 320 CSS px. Exempt content (data tables, maps) is not distinguished automatically. |
| Documents | PDF and Office files are listed for manual review. Their contents are not tested. |
| Printed reports | The HTML reports have print styles. A PDF made with the browser's “Save as PDF” is **not tagged**, so it is not an accessible document. Share the HTML file when an accessible version is needed. |
| Media | Captions and audio description are not tested |
| Root causes | Grouping across pages is heuristic and labelled "Suspected" |
| Crawling | Crawling follows links and the Site Pages library, within the site path. Pages reachable only through search, or that load content only after user interaction, may be missed. |
| Concurrency | One audit runs at a time on a service instance. A polite delay between pages avoids throttling. |
| Storage | `node:sqlite` is built into Node 22 but marked experimental. It prints a warning and is stable in practice. For large multi-team use, moving to PostgreSQL would need a new `db.ts`. |
| SharePoint Lists | Audit results are stored in the service's database and exported as files. Writing results to SharePoint Lists is not implemented. |

## Design Studio

| Area | Limitation |
|---|---|
| Preview fidelity | Previews use your browser's rendering with SharePoint-like defaults, not the actual SharePoint page chrome or theme |
| Markdown dialect | Markdown is parsed with markdown-it (CommonMark plus tables). Your SharePoint Markdown web part may differ. |
| axe in previews | axe-core runs against the sandboxed preview by evaluating its bundled source with `new Function`. If a host page's Content-Security-Policy forbids eval, the result says "axe-core could not run … unable to test". Contrast and clipping checks still run. |
| Colour-vision simulation | Uses Machado et al. (2009) matrices. It is an approximation, and individual vision varies. |
| Readability formulas | Flesch scores apply to English only. They are guidance, not a WCAG requirement. |
| Image Workshop | Compression results depend on the browser's encoder. Browser canvas export removes EXIF metadata, including location. |
| Icons | There is no icon download tool. The interface uses a small set of Lucide outline icons (ISC licence), bundled, not loaded from a CDN. |

## Platform

- SPFx 1.24 requires Node 22.14+ (not 23). Builds may need a proxy, a CA or an internal registry on government networks (see AGENTS.md).
- The studio chunk is about 1.6 MB (about 500 KB gzipped). It loads once per page view and is then cached.
