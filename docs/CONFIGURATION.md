# Configuration reference

AccessPoint has three configuration files. None of them contain secrets except `packages/auditor/.env`, which is never committed.

| File | Who edits it | Where it lives in production |
|---|---|---|
| `config/accesspoint.config.json` (copied from the `.example`) | Site owner or accessibility lead | A SharePoint document library. Its URL goes in the web part's **Configuration file URL** setting. Edit it any time: users get changes on their next page load, with no redeploy. |
| `spfx/config/package-solution.json` | Developer | Packaged into the `.sppkg` |
| `packages/auditor/.env` (copied from `.env.example`) | Whoever runs the auditor | The laptop or server that runs the auditor |

Run `npm run doctor` at any time to see which placeholders are still `TODO`, and to check that approved colour pairs really meet contrast.

---

## 1. `accesspoint.config.json` (organization config)

Every key is optional. Omitted keys fall back to built-in defaults. Keys that start with `$` are comments.

### `organization`

| Key | Type | Meaning |
|---|---|---|
| `name` | string | Shown on the Home screen ("AccessPoint for …") |
| `accessibilityContact` | string | Shown in the Help Centre as the person or mailbox to contact |
| `standardsUrl` | string (URL) | Link to the organization's own standards page (optional) |

### `compliance`

| Key | Values | Default | Meaning |
|---|---|---|---|
| `wcagVersion` | `"2.0"`, `"2.1"`, `"2.2"` | `"2.0"` | Default target for checkers and the checklist. AODA/IASR requires 2.0. |
| `level` | `"A"`, `"AA"`, `"AAA"` | `"AA"` | Default conformance level |
| `aoda` | boolean | `true` | Applies the IASR exemptions: SC 1.2.4 (live captions) and 1.2.5 (pre-recorded audio description) |

### `renderer`: your Markdown/HTML web part

Component Builder output and Markdown Playground checks adapt to these settings.

| Key | Default | Meaning |
|---|---|---|
| `allowHtml` | `true` | The web part renders raw HTML inside Markdown |
| `allowInlineStyles` | `true` | `style="…"` attributes survive |
| `allowStyleTag` | `false` | `<style>` blocks survive. If `false`, builders output inline styles only. |
| `expectedFirstHeadingLevel` | `2` | SharePoint pages already have an H1 (the page title), so content should start at H2 |

To find out what your web part keeps, paste this into it, publish, and inspect the result:

```
<p style="color:red">inline</p><style>.t{color:blue}</style><p class="t">style tag</p>
```

### `preview`

| Key | Meaning |
|---|---|
| `allowedImageHosts` | HTTPS origins that preview frames may load images from, e.g. `["https://contoso.sharepoint.com"]`. Everything else is blocked by the preview's Content-Security-Policy. Origins only: no paths, no wildcards other than a leading `*.` |

### `designSystem`

| Key | Meaning |
|---|---|
| `strictMode` | `true` = builders only offer approved colours and fonts |
| `colors[]` | `{ "name", "hex", "role" }`. Role is one of `primary`, `secondary`, `accent`, `text`, `background`, `link`, `success`, `warning`, `error`, `neutral`. |
| `approvedPairs[]` | `{ "foreground": "<colour name or hex>", "background": "<colour name or hex>", "usage": "optional note" }`. `npm run doctor` fails if a pair is below 4.5:1. |
| `fonts[]` | CSS font stacks, in order of preference. Use system fonts only: no external web fonts. |
| `typeScale` | `{ "basePx": 16, "ratio": 1.25, "lineHeight": 1.5 }` |
| `spacingBasePx` | Spacing unit (multiples are offered in the builders) |
| `radiiPx[]`, `iconSizesPx[]`, `breakpointsPx[]` | Allowed values |
| `image` | `bannerRatio`, `cardRatio` (e.g. `"16:9"`), `maxUploadKb`, `preferredFormat` (`image/webp`, `image/jpeg`, `image/png`). Used by the Image Workshop presets. |

### `plainLanguage`

| Key | Meaning |
|---|---|
| `maxSentenceWords` | Sentences longer than this are flagged |
| `phrases` | `{ "utilize": "use", … }`: extra phrase replacements, on top of the built-ins |

### `linting`

| Key | Meaning |
|---|---|
| `ambiguousLinkText[]` | Extra link texts to flag, on top of "click here", "read more", etc. |
| `genericAltText[]` | Extra alt texts to flag, on top of "image", "photo", etc. |

### `help.links[]`

`{ "title", "url" }` entries shown in the Help Centre. Add internal pages: the accessibility policy, intake form, training, and so on.

### `auditor`

| Key | Meaning |
|---|---|
| `apiUrl` | Base URL of the auditor service, e.g. `https://accesspoint-audit.<internal domain>`. Leave **empty** if it isn't deployed: the Site Auditor screen then explains how to use the CLI. |
| `apiAppIdUri` | Entra Application ID URI of the auditor API, e.g. `api://<client-id>`. When it's set, the web part sends an Entra token. Leave it empty for an unauthenticated localhost service. See ENTRA-SETUP.md. |

---

## 2. Web part properties (set per page, in the property pane)

| Property | Meaning |
|---|---|
| Configuration file URL | Absolute or server-relative URL of `accesspoint.config.json`, e.g. `/sites/AccessPoint/Shared Documents/accesspoint.config.json` |
| Tool to open first | Home, Colour Laboratory, Markdown Playground, and so on. Lets you place one tool on a dedicated page. |
| Auditor API URL / Auditor app ID URI | Optional per-page overrides of `auditor.apiUrl` / `auditor.apiAppIdUri` |

---

## 3. `spfx/config/package-solution.json`

| Key | Fill in |
|---|---|
| `solution.developer.name` | Ministry or branch |
| `solution.developer.websiteUrl` / `privacyUrl` / `termsOfUseUrl` | The AccessPoint SharePoint site URL (or the ministry privacy page) |
| `solution.version` | Bump the third number for each release: `1.0.0.0` → `1.0.1.0`. Also bump `version` in `spfx/package.json`. |
| `solution.webApiPermissionRequests` | Only if the shared auditor service is used. See ENTRA-SETUP.md, step 4. |

**Never change `solution.id` or `features[0].id` after the first deployment.**

---

## 4. `packages/auditor/.env`

| Variable | Default | Meaning |
|---|---|---|
| `PORT` / `HOST` | `4310` / `127.0.0.1` | Listen address. Keep `127.0.0.1` unless it sits behind an approved reverse proxy. |
| `ALLOWED_HOSTS` | `*.sharepoint.com` | The only hosts that can be scanned. Tighten it to your tenant: `contoso.sharepoint.com`. |
| `ALLOW_PRIVATE_HOSTS` | `false` | Only for local test fixtures. Refused unless `HOST=127.0.0.1`. |
| `DATA_DIR` | `./data` | SQLite database and screenshots. **Confidential**: screenshots show internal pages. |
| `RETENTION_DAYS` | `180` | Audits older than this are deleted at startup (0 = keep). Follow your records-retention schedule. |
| `STORAGE_STATE` | `./.auth/storageState.json` | The browser sign-in session created by `npm run login`. **Secret**: it grants access as that user. |
| `BROWSER_CHANNEL` | empty | Empty = Playwright Chromium. `msedge` or `chrome` = the browser already installed (use this if the Playwright download is blocked). |
| `AUTH_MODE` | `none` | `none` (localhost only) or `entra` |
| `ENTRA_TENANT_ID` | – | Directory (tenant) ID GUID |
| `ENTRA_AUDIENCE` | – | Comma-separated accepted audiences: put **both** `api://<client-id>` and `<client-id>` |
| `ENTRA_REQUIRED_ROLE` | empty | App role required to use the API, e.g. `Auditor.Use`. Empty = any user in the tenant. |
| `CORS_ORIGINS` | – | `https://<tenant>.sharepoint.com` |
| `MAX_PAGES_LIMIT` | `500` | Upper bound on pages per audit |
| `PAGE_TIMEOUT_MS` | `45000` | Per-page load timeout |
| `POLITE_DELAY_MS` | `500` | Pause between pages (avoids SharePoint throttling) |
