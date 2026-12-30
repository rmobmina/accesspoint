# AccessPoint

**A SharePoint accessibility auditor, design studio and help centre**, built for AODA/IASR and WCAG 2.0 AA, with optional WCAG 2.1/2.2 and AAA.

- **Design Studio and Help Centre.** A SharePoint web part with 15 tools:
  - Colour Laboratory (contrast with full maths, palette generator, accessible replacements)
  - Typography, Layout/CSS, and Image Workshop
  - Icons, Component Builder, and the Markdown Playground (sandboxed preview plus accessibility report)
  - Developer Toolbox, Accessibility Simulator, Design System, Checklist, and Help Centre

  **Everything runs in the browser. Nothing is sent anywhere.**
- **Site Auditor.** Audits live SharePoint pages with a real browser and gives **evidence** for every result:
  - contrast calculations
  - annotated screenshots
  - keyboard focus order
  - 200% zoom and reflow tests
  - broken links
  - SharePoint web-part attribution
  - root-cause grouping and regression comparison
  - HTML, Excel, CSV and JSON reports

  Use it from the web part, through an optional service, or as a CLI.

> Automated testing finds some, not all, accessibility barriers. AccessPoint never certifies compliance. Anything it can't verify is marked *Manual review required* or *Unable to test*.

## Start here

| You are… | Read |
|---|---|
| An AI assistant setting this up | [AGENTS.md](AGENTS.md) |
| The person handing it over | [HANDOVER.md](HANDOVER.md) |
| Deploying to SharePoint | [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) |
| Configuring colours, fonts, rules | [docs/CONFIGURATION.md](docs/CONFIGURATION.md) · [docs/ADMIN-GUIDE.md](docs/ADMIN-GUIDE.md) |
| Using it | [docs/USER-GUIDE.md](docs/USER-GUIDE.md) |
| Developing | [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) · [docs/API.md](docs/API.md) |
| Reviewing security or limits | [docs/SECURITY.md](docs/SECURITY.md) · [docs/KNOWN-LIMITATIONS.md](docs/KNOWN-LIMITATIONS.md) |

## Quick start (Node 22.14+)

```
npm install
npx playwright install chromium   # only for the auditor; or set BROWSER_CHANNEL=msedge
npm run build
npm run verify                    # typecheck + tests + real-browser checks
npm run dev:studio                # UI at http://localhost:5173
npm run build:spfx                # → spfx/sharepoint/solution/accesspoint.sppkg
npm run doctor                    # what's missing / still TODO
```

Audit a page from your laptop:

```
npm run login -- --url https://<tenant>.sharepoint.com/sites/<site>
npm run audit -- --url "https://<tenant>.sharepoint.com/sites/<site>/SitePages/Home.aspx"
```

## Repository layout

```
packages/core      contrast/colour maths, WCAG data, Markdown linter, component builders (tested)
packages/studio    React UI → one self-contained bundle consumed by the web part
packages/auditor   Playwright + axe-core audit service and CLI, reports
spfx/              SharePoint Framework 1.24.2 web part (.sppkg)
config/            organization config template (upload to a document library)
docs/              guides; docs/SPEC.md has the original requirements
scripts/doctor.mjs environment and configuration checker
```

## References

- [Ontario: How to make websites accessible](https://www.ontario.ca/page/how-make-websites-accessible)
- [O. Reg. 191/11: Integrated Accessibility Standards](https://www.ontario.ca/laws/regulation/110191)
- [WCAG 2.0](https://www.w3.org/TR/WCAG20/) · [WCAG 2.2](https://www.w3.org/TR/WCAG22/)
- [axe-core](https://github.com/dequelabs/axe-core) · [Playwright](https://playwright.dev) · [SharePoint Framework](https://learn.microsoft.com/sharepoint/dev/spfx/sharepoint-framework-overview)
