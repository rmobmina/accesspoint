# Auditor HTTP API

Base URL: `auditor.apiUrl`.

| Setting | Behaviour |
|---|---|
| `AUTH_MODE=entra` | Every `/api/*` route except `/api/health` requires `Authorization: Bearer <Entra access token>` |
| `AUTH_MODE=none` | No auth. Only allowed when the service is bound to 127.0.0.1. |

Errors are JSON: `{ "error": "message" }`.

## Endpoints

| Method | Path | Description |
|---|---|---|
| GET | `/api/health` | `{ ok, engine, authMode, signedInSession }` |
| POST | `/api/audits` | Start an audit (body below). Returns `202` with the audit record. Limit: 20 starts per user per hour. |
| GET | `/api/audits` | The 100 most recent audits, with summary counts |
| GET | `/api/audits/:id` | Audit record: `status`, `progress`, full `summary`, and `pages[]` (id, url, title, status, failed, manual) |
| GET | `/api/audits/:id/pages/:pageId` | Full page result: findings (with evidence), outline, images, links, focus order, coverage, screenshot file names |
| GET | `/api/audits/:id/findings` | Every non-passed finding across all pages, flattened, each with `pageId`, `pageUrl` and `pageTitle` (feeds the Issues explorer) |
| GET | `/api/audits/:id/links` | Link check results |
| GET | `/api/audits/:id/evidence/:file` | Screenshot PNG. File names are validated, so path traversal is impossible. |
| POST | `/api/audits/:id/cancel` | Cancel a running audit |
| DELETE | `/api/audits/:id` | Delete an audit and its evidence |
| GET | `/api/audits/:id/report.html?audience=executive\|remediation\|technical` | HTML report, screenshots embedded |
| GET | `/api/audits/:id/report.xlsx` | Excel workbook: Summary, Checklist, Findings, Links, Pages |
| GET | `/api/audits/:id/report.csv` | Findings CSV |
| GET | `/api/audits/:id/report.json` | Everything, as JSON |

## POST `/api/audits` body

All fields except `startUrls` are optional. Defaults are shown.

```json
{
  "startUrls": ["https://contoso.sharepoint.com/sites/Finance/SitePages/Home.aspx"],
  "scope": "page",               // or "site" (crawl)
  "maxPages": 25,                // capped by MAX_PAGES_LIMIT
  "maxDepth": 3,
  "wcagVersion": "2.0",          // "2.1" | "2.2"
  "level": "AA",                 // "A" | "AAA"
  "aoda": true,
  "checkLinks": true,
  "checkExternalLinks": false,
  "screenshots": true,
  "keyboard": true,
  "textResize": true,
  "reflow": false,
  "incremental": false,
  "exclude": ["/_layouts/", "/_vti_bin/", "/_api/", "/Forms/", "?Source=", "action=edit"]
}
```

Every start URL is validated:

- The scheme must be http(s).
- No credentials may appear in the URL.
- The host must be in `ALLOWED_HOSTS`.
- The host must not resolve to a private address (unless `ALLOW_PRIVATE_HOSTS` is set, which is test only).

## Finding object

```json
{
  "ruleId": "contrast",
  "status": "failed",                 // passed | failed | manual-review | unable-to-test | not-applicable | not-scanned
  "category": "wcag",                 // aoda | wcag | organizational | quality | syntax
  "level": "requirement",             // or best-practice
  "certainty": "confirmed",           // or suspected
  "severity": "serious",              // critical | serious | moderate | minor
  "wcag": ["1.4.3"],
  "message": "…",
  "selector": "main > p:nth-of-type(2)",
  "html": "<p …>",
  "webPart": "Text",                  // SharePoint data-sp-feature-tag, when known
  "box": { "x": 0, "y": 0, "width": 0, "height": 0 },
  "marker": 3,                        // number drawn on the annotated screenshot
  "suggestion": "…",
  "evidence": { "foreground": {…}, "background": {…}, "ratio": 4.478, "ratioDisplay": "4.47:1", "formula": "…", "required": 4.5 },
  "fingerprint": "16 hex chars, stable across audits"
}
```
