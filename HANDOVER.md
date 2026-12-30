# Handover: moving AccessPoint to the work laptop

## The 5-minute version

1. Copy the repo to the work laptop. Either push it to an approved internal Git host (Azure DevOps or GitHub Enterprise) and clone it, or zip it up **without** `node_modules`, `spfx/node_modules`, `packages/auditor/data`, `packages/auditor/.auth` and `packages/auditor/reports`.
2. Open the folder in your editor with your AI assistant (Copilot, Claude, etc.).
3. Tell it:

   > Read AGENTS.md and set this project up on this laptop. Ask me for the values you need.

4. It will ask you for about eight values: the tenant URL, the team name, brand colours, and a few others. Have them ready (list below).
5. Hand the resulting `spfx/sharepoint/solution/accesspoint.sppkg`, plus `docs/DEPLOYMENT.md`, Part A, to whoever administers your SharePoint app catalog.

## Values to have ready

| # | Value | Example |
|---|---|---|
| 1 | SharePoint tenant | `https://contoso.sharepoint.com` |
| 2 | Site that will host AccessPoint and its config file | `/sites/DigitalAccessibility` |
| 3 | Team or branch name | "Digital Services Branch" |
| 4 | Accessibility contact | a name or a team mailbox |
| 5 | Brand colours and fonts | from the brand guide, or "use defaults" |
| 6 | Does your Markdown/HTML web part keep `<style>` tags? Inline styles? | test it once (see docs/CONFIGURATION.md) |
| 7 | Proxy, internal npm registry, corporate certificate | only if `npm install` fails; ask IT |
| 8 | Site Auditor: laptop CLI only, or a shared service? | a shared service needs IT approval plus an Entra app registration |

## What's done (and tested)

| Component | Status |
|---|---|
| Core library (contrast maths, colour science, palettes, WCAG data, Markdown linter, component builders, URL tools) | Done. 48 unit tests. |
| Design Studio + Help Centre (15 tools) | Done. 7 unit tests, plus a real-browser test of every tool: zero axe violations, no errors, no external requests. |
| SharePoint web part (SPFx 1.24.2) | Done. `.sppkg` builds. **Not yet installed in a real tenant.** |
| Site Auditor service + CLI | Done. 7 integration tests against known-pass and known-fail pages in a real browser. An end-to-end run through the UI was verified. **Not yet run against real SharePoint.** |
| Docs | AGENTS.md (AI playbook), docs/* (configuration, deployment, Entra, user, admin, API, architecture, security, limitations) |

## What to check first in the real environment

1. **Upload the `.sppkg`** to a site-collection app catalog on a test site, add the web part, and open each tool. Expected: it works, and shows "Using defaults" until the config URL is set.
2. **Config file.** Upload it, paste its URL into the web part, then reload. The Home screen should show your team name.
3. **Markdown Playground's axe check.** If it says "axe-core could not run … unable to test", SharePoint's CSP blocks `new Function` on your tenant. Everything else still works. Tell your AI assistant, which can switch to a fallback. See docs/KNOWN-LIMITATIONS.md.
4. **CLI audit.** Run `npm run login`, then `npm run audit -- --url <one of your pages>`. Compare a couple of findings with what you see on the page.

## Not built, and possible next steps

- Writing audit results into SharePoint Lists. Results currently live in the auditor database and in exported files.
- Power Automate and Teams notifications, and Power BI dashboards. These could be fed from the JSON or CSV exports.
- Visual regression (screenshot diffs between audits). Content fingerprints and issue diffs already exist.
- A PostgreSQL backend for large multi-team use.

The original requirements are in `docs/SPEC.md`.
