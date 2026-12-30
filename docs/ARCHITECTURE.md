# Architecture

```
                SharePoint Online page
 ┌──────────────────────────────────────────────────────────┐
 │  AccessPoint web part (spfx/, ~8 KB)                     │
 │   └─ lazy-loads accesspoint-studio chunk (React inside)  │
 │       Design Studio · Help Centre · Checklist · Auditor  │
 │       ├─ reads accesspoint.config.json (doc library)     │
 │       └─ Site Auditor ──HTTPS + Entra token──┐ (optional)│
 └──────────────────────────────────────────────┼───────────┘
                                                ▼
                         packages/auditor (Node 22, Express 5)
                         ├─ Playwright Chromium/Edge (read-only)
                         │    └─ signed-in session (storageState)
                         ├─ axe-core + AccessPoint rules
                         ├─ SQLite (node:sqlite) + evidence PNGs
                         └─ reports: HTML · XLSX · CSV · JSON
                         (also usable directly as a CLI)
```

## Packages

**`packages/core`** contains pure functions with no DOM or Node dependencies (except `URL`). Everything that needs to be correct lives here, with tests:

| Area | Contents |
|---|---|
| Contrast | `contrast.ts`: sRGB linearisation (0.04045 breakpoint), relative luminance, `(L1+0.05)/(L2+0.05)`, **truncated** display, large-text rules, thresholds per WCAG version and level, full evidence objects |
| Colour | `color.ts`: parsing, conversions, OKLab/OKLCH with gamut mapping, ΔE_OK, colour-vision deficiency simulation |
| Palettes | `palette.ts`: constrained, seeded palette generation that explains its conflicts; replacement finder; themes; token exports |
| WCAG data | `wcag.ts`: success criteria for 2.0/2.1/2.2, with AODA exemptions and axe tag mapping |
| Markdown | `markdown.ts`: markdown-it AST linter with line numbers |
| Components | `components.ts`: accessible HTML builders with escaping and safe URL handling |
| URLs | `url.ts`: Safe Links unwrapping, tracking-parameter removal, SharePoint site-root detection, link classification |

**`packages/studio`** is React 18 plus Vite.

- `vite build --mode bundle` produces one ES module with React inlined, together with the `accesspoint-studio.d.ts` API: `mount(el, options) → { update, unmount }`.
- CSS is injected and scoped to `.ap-root`.
- Tools are lazy components registered in `App.tsx`.
- `config.ts` loads and merges the org config.
- `preview.tsx` provides sandboxed previews:
  - The HTML is sanitised with DOMPurify.
  - It is shown in `<iframe sandbox="allow-same-origin">`, with no scripts.
  - A CSP meta tag (`default-src 'none'`, images only from data:, blob: and approved hosts) is applied.
  - The parent measures the result: computed-style contrast, clipping, and axe evaluated with the frame's realm bound.

**`spfx/`** is the SharePoint Framework 1.24.2 project.

- The web part dynamically imports `@accesspoint/studio-bundle` (a `file:` dependency on `packages/studio/bundle`). It passes the user, site URL, theme colour, config URL and `getAuditorToken(resource)` (backed by `AadTokenProvider`).
- `includeClientSideAssets: true`: assets are served from the app catalog, with no CDN.

**`packages/auditor`** is Node 22.

| Module | Responsibility |
|---|---|
| `security.ts` | URL allowlist plus private-IP rejection (SSRF), Entra JWT validation, startup safety checks |
| `runner.ts` | Queue (one audit at a time); discovery via SharePoint REST (`Site Pages`) plus BFS within the site path; incremental reuse by content fingerprint |
| `page-audit.ts` + `browser-scripts.ts` | Per-page checks: axe (with its colour-contrast rule replaced by the evidence engine), contrast, images, links, anchors, iframes, documents, keyboard, 200%, reflow, screenshots with numbered markers, coverage |
| `links.ts` | HEAD, then GET, with manual redirects. Sign-in redirects count as "needs sign-in", never "broken". Polite per host. |
| `analysis.ts` | Summary, root-cause grouping, comparison with the previous audit |
| `report.ts` | Accessible HTML (three audiences), XLSX, CSV, JSON |
| `db.ts` | `node:sqlite` tables `audits`, `pages`, `links`, `audit_log`; retention |
| `server.ts` / `cli.ts` | HTTP API and command line |

## Design decisions

- **React is bundled inside the studio.** SPFx ships its own React. Bundling ours and mounting it into a DOM node avoids version clashes and keeps the web part independent of the SPFx React version.
- **The config file lives in a document library**, so owners can change the design system without a developer or a redeploy, with version history built in.
- **One design system, two outputs.** Colour, type, spacing and radius tokens live in `packages/core/src/design-tokens.ts`. `tokensCss()` emits them as `--ap-*` CSS variables for both the studio (`styles.ts`) and the exported HTML reports (`report.ts`), so they look the same. Base element styles use `:where()` (zero specificity), so component classes always win.
- **No icon library feature.** The UI uses a fixed set of tree-shaken Lucide outline icons (`packages/studio/src/icons.tsx`). They are decorative (`aria-hidden`) unless they are given a label.
- **The auditor is separate and optional.** Browser automation can't run inside SharePoint. Keeping it optional means the Studio delivers value with zero infrastructure.
- **Results are evidence-first.** Every finding carries a selector, a box, an optional HTML snippet, measurements, and a stable fingerprint (used for regression diffs).
- **Honest statuses.** Unknowns are never passes. axe's "incomplete" results become manual review. Unauthorised pages are "not tested".
