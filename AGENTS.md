# AGENTS.md: instructions for AI coding assistants

You are helping an employee set up, configure and deploy **AccessPoint** on their **work laptop**
(an Ontario government Microsoft 365 / SharePoint Online environment). The code is complete and tested.
Your job is mostly **configuration, building and deployment**, not writing new features.

Read this whole file before doing anything. Follow the steps in order. Ask the user only for the values
marked **ASK**; everything else is decided here.

---

## 0. Ground rules (do not break these)

1. **Never send internal content anywhere.** No external AI/APIs, telemetry, CDNs, web fonts, pastebins or URL shorteners. The design tools run entirely in the browser by design. Do not add analytics, external scripts or network calls.
2. **Never store or ask for passwords.** Sign-in is interactive (Microsoft login page, MFA included) or Entra ID tokens. Never disable MFA or Conditional Access, and never work around them.
3. **Never commit secrets:** `.env`, `packages/auditor/.auth/` (the browser session), `packages/auditor/data/` (audit results and screenshots of internal pages). These are in `.gitignore`. Keep it that way.
4. **Read-only toward SharePoint.** The auditor only reads pages. Do not add code that edits, publishes, clicks buttons or submits forms on SharePoint.
5. **Never fabricate results.** If a check can't run, the status is "Unable to test" or "Manual review required", never "Passed". Contrast ratios are truncated, never rounded up (4.499 shows as 4.49:1 and fails).
6. **Don't weaken security to make something work:** no `ALLOW_PRIVATE_HOSTS=true` in production, no `AUTH_MODE=none` on a non-localhost host (the server refuses), no `allow-scripts` on preview iframes, no `requiresCustomScript: true`.
7. Before you change any code, run `npm run verify`. Run it again afterwards. Both runs must pass.

---

## 1. What this repo is (60-second version)

| Folder | What it is | Runs where |
|---|---|---|
| `packages/core` | Pure TypeScript library: WCAG contrast maths, colour science, palette generator, Markdown accessibility linter, component HTML builders, WCAG criteria data. | Everywhere |
| `packages/studio` | The React UI: Design Studio, Help Centre, Checklist and the Site Auditor screen. Builds to **one self-contained file**, `packages/studio/bundle/accesspoint-studio.js`, with React included. | In the browser, inside SharePoint |
| `spfx/` | The SharePoint Framework web part (SPFx 1.24.2). A thin wrapper that loads the studio bundle. Produces `spfx/sharepoint/solution/accesspoint.sppkg`. | SharePoint Online |
| `packages/auditor` | Optional Node service and CLI that audits live pages with a real browser (Playwright + axe-core): screenshots, keyboard test, link checking, reports (HTML/Excel/CSV/JSON). | A laptop (CLI) or an approved server |
| `config/` | `accesspoint.config.example.json`: the organization config (design system colours, fonts, renderer rules, help links, auditor URL). | Uploaded to a SharePoint document library |

Everything except the Site Auditor works with **no server at all**: deploy the `.sppkg`, add the web part to a page, and you're done.

---

## 2. Step-by-step setup on the work laptop

### Step 1: Check prerequisites

Run:

```
node --version
npm --version
```

- You need **Node 22.x, version 22.14 or newer** (SPFx 1.24 requires it). Node 23/24 will not work for the SPFx build.
- If Node is missing or the wrong version, the options are, in order:
  1. The company software centre (Windows: "Company Portal" / "Software Center").
  2. `nvm-windows` (`nvm install 22` then `nvm use 22`).
  3. The Node 22 LTS installer from nodejs.org, if IT allows it.
- **If the user has no admin rights,** the nodejs.org **.zip** build of Node 22 can be unzipped into a user folder and added to the user PATH.

### Step 2: Install dependencies

From the repo root:

```
npm install
```

**If `npm install` fails:**

- **Behind a corporate proxy:** set `npm config set proxy http://PROXY:PORT` and `npm config set https-proxy http://PROXY:PORT`. **ASK** the user for the proxy address, or find it in the system proxy settings or a PAC file.
- **Internal npm registry:** some organizations require one. **ASK** whether one exists. If so, run `npm config set registry <url>`.
- **SSL errors** (`SELF_SIGNED_CERT_IN_CHAIN`): the network inspects TLS. Get the corporate root CA as a `.pem` file and set `npm config set cafile C:\path\corp-ca.pem`. Do **not** use `strict-ssl=false` except as a last resort, and only with the user's explicit agreement.

### Step 3: Run the doctor

```
npm run doctor
```

It lists anything missing and every remaining `TODO` placeholder. Re-run it after each step.

### Step 4: Build and test

```
npm run build
npm test
```

All tests must pass: core 51, studio 7, auditor 7. The auditor tests need a browser (Step 8). If you are only deploying the web part, skip the auditor tests with:

```
npm test -w @accesspoint/core && npm test -w @accesspoint/studio
```

### Step 5: Fill in the organization config

```
cp config/accesspoint.config.example.json config/accesspoint.config.json
```

(PowerShell: `Copy-Item config\accesspoint.config.example.json config\accesspoint.config.json`)

Fill in these values. **ASK** the user for any you can't find:

| Key | What to put | Where to find it |
|---|---|---|
| `organization.name` | Team or branch name shown in the app | ASK |
| `organization.accessibilityContact` | Accessibility lead or team mailbox | ASK |
| `preview.allowedImageHosts` | `["https://<tenant>.sharepoint.com"]` | The tenant is the part before `.sharepoint.com` in any SharePoint URL the user opens |
| `designSystem.colors` | The organization's brand colours (name, hex, role) | ASK for the brand guide. Otherwise keep the defaults. |
| `designSystem.approvedPairs` | Text/background pairs that are allowed, e.g. `{ "foreground": "Text", "background": "Background" }` | Built from the colours. `npm run doctor` verifies each pair meets 4.5:1. |
| `designSystem.fonts` | Approved font stacks | Brand guide; the defaults are fine |
| `renderer.*` | What the team's Markdown/HTML web part accepts | ASK: "Does your Markdown/HTML web part strip `<style>` tags? Inline `style=""`?" |
| `help.links` | Internal links (accessibility policy, intake form, etc.) | ASK (optional) |
| `auditor.apiUrl` / `auditor.apiAppIdUri` | Leave **empty** unless the auditor service is deployed (Section 4) | – |

Full reference: [docs/CONFIGURATION.md](docs/CONFIGURATION.md).

Then try the UI locally:

```
npm run dev:studio
```

This opens http://localhost:5173. To make the dev server use the new config, copy `config/accesspoint.config.json` over `packages/studio/public/accesspoint.config.json`.

### Step 6: Fill in the SharePoint package metadata

Edit `spfx/config/package-solution.json`:

- `developer.name`: ministry or branch name (ASK).
- `developer.websiteUrl`, `privacyUrl`, `termsOfUseUrl`: the URL of the SharePoint site that will host AccessPoint documentation, e.g. `https://<tenant>.sharepoint.com/sites/<site>`. ASK which site.
- **Do not change** `solution.id` or the feature `id` after the first deployment. Changing them creates a different app.
- For each new release, bump `solution.version`, e.g. `1.0.0.0` → `1.0.1.0`, **and** `version` in `spfx/package.json`, e.g. `0.0.1` → `0.0.2`.

### Step 7: Build the SharePoint package

```
npm run build:spfx
```

This builds core, then the studio bundle, then installs SPFx dependencies, then runs `heft` to package. Output: `spfx/sharepoint/solution/accesspoint.sppkg`.

**If the build fails:**

- `Unsupported engine` or a Node error: you need Node 22.14+ (not 23 or 24).
- `Cannot find module '@accesspoint/studio-bundle'`: run `npm run build` at the root first, then `npm --prefix spfx install`.
- Category or schema errors in package-solution.json: only use the categories listed in the schema error message.

Deploying the `.sppkg` needs a **SharePoint admin**, or a site-collection app catalog owner. Follow [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md), Part A. The short version:

1. Upload `accesspoint.sppkg` to the tenant App Catalog, or to a site collection app catalog.
2. Choose "Enable app" and make it available to the sites that need it.
3. Upload `config/accesspoint.config.json` to a document library on the AccessPoint site. Everyone who uses the web part needs Read access to it.
4. On a page, choose Edit, then **+**, then "AccessPoint", then the web-part settings. Paste the config file URL into "Configuration file URL".

### Step 8 (optional): the Site Auditor

The Site Auditor drives a real browser. There are two ways to use it.

**A. On the user's own laptop (CLI). Simplest, and no server approval is needed.**

```
npx playwright install chromium
```

If that download is blocked, use the Edge that's already installed: `cp packages/auditor/.env.example packages/auditor/.env`, then set `BROWSER_CHANNEL=msedge` in it.

Then sign in once (MFA is fine). This saves a session to `packages/auditor/.auth/`:

```
npm run login -- --url https://<tenant>.sharepoint.com/sites/<site>
```

Audit one page:

```
npm run audit -- --url "https://<tenant>.sharepoint.com/sites/<site>/SitePages/Home.aspx"
```

Audit a whole site, up to 50 pages:

```
npm run audit -- --url "https://<tenant>.sharepoint.com/sites/<site>" --site --max-pages 50
```

Reports go to `packages/auditor/reports/<date>/`:

- `report-technical.html` (screenshots embedded)
- `report-remediation.html`
- `report-executive.html`
- `audit.xlsx` (checklist with manual-review columns)
- `findings.csv`
- `audit.json`
- `evidence/*.png`

The audit runs as the signed-in user, so it only sees what they can see.

**B. As a shared service that the web part calls.** This needs IT approval, a server or VM, and an Entra app registration. Follow [docs/ENTRA-SETUP.md](docs/ENTRA-SETUP.md), then [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md), Part B. Don't attempt it without the user confirming that IT has approved hosting.

### Step 9: Verify

```
npm run verify
```

This runs typecheck, then the unit and integration tests, then a real-browser test of every Studio tool with axe-core.

---

## 3. Values to ask the user for (one place)

Collect these, then fill in everything in one pass:

1. Tenant name: `https://<TENANT>.sharepoint.com`
2. The SharePoint site that will host AccessPoint, and its config file
3. Team or branch name (`organization.name`, `developer.name`)
4. Accessibility contact
5. Brand colours and fonts (or "use defaults")
6. Whether their Markdown/HTML web part strips `<style>` tags or inline styles
7. Proxy, npm registry, corporate CA (only if installs fail)
8. Whether the Site Auditor will be used (A: laptop CLI; B: shared service, which needs IT approval)

---

## 4. Where things are (for edits)

| Task | Where |
|---|---|
| Add or change a tool in the UI | `packages/studio/src/tools/*.tsx` plus the `TOOLS` list in `packages/studio/src/App.tsx` |
| Change contrast or WCAG logic | `packages/core/src/contrast.ts`, `wcag.ts` (add a test in `packages/core/test/core.test.ts`) |
| Markdown lint rules | `packages/core/src/markdown.ts` |
| Component templates (cards, alerts…) | `packages/core/src/components.ts` |
| Auditor page checks | `packages/auditor/src/page-audit.ts` (in-page scripts in `browser-scripts.ts`) |
| Report formats | `packages/auditor/src/report.ts` |
| API endpoints | `packages/auditor/src/server.ts` (documented in docs/API.md) |
| Web part properties | `spfx/src/webparts/accessPoint/AccessPointWebPart.ts` and `loc/` |
| Styles of the UI | Design tokens (colours, type, spacing) live in `packages/core/src/design-tokens.ts` and are shared by the UI and the exported HTML reports. Component CSS is in `packages/studio/src/styles.ts` (scoped to `.ap-root`; keep 4.5:1 contrast and visible focus). The core tests check every token text pair is at least 4.5:1. |
| UI icons | `packages/studio/src/icons.tsx` (a small set of bundled Lucide outline icons; there is no icon download tool) |

After changing `packages/studio`, rebuild the bundle (`npm run build`), **then** rebuild the SPFx package (`npm run build:spfx`). The web part embeds the bundle at build time.

---

## 5. Commands cheat sheet

| Command (repo root) | Does |
|---|---|
| `npm run doctor` | Checks the environment and lists the remaining TODOs |
| `npm run build` | Builds core, the studio bundle and the auditor |
| `npm test` | Runs the unit and integration tests |
| `npm run test:e2e` | Real-browser test of every Studio tool (axe, no errors, no external requests) |
| `npm run verify` | Typecheck, then tests, then e2e |
| `npm run dev:studio` | Runs the UI at http://localhost:5173 |
| `npm run build:spfx` | Produces `spfx/sharepoint/solution/accesspoint.sppkg` |
| `npm run login -- --url <sharepoint url>` | Interactive sign-in for the auditor |
| `npm run audit -- --url <url> [--site] [--max-pages N] [--wcag 2.0\|2.1\|2.2] [--level A\|AA\|AAA] [--reflow] [--no-links] [--external-links]` | Runs an audit and writes reports |
| `npm run start:auditor` | Starts the auditor API (see docs/DEPLOYMENT.md) |

---

## 6. Known limitations to tell the user

See [docs/KNOWN-LIMITATIONS.md](docs/KNOWN-LIMITATIONS.md). The most important:

- Automated checks find some barriers, not all. Results never certify AODA or WCAG compliance.
- Several things can't be fully evaluated automatically and need manual review:
  - Text over images or gradients.
  - Cross-origin embeds (Forms, Stream, Power BI).
  - PDF and Office documents.
  - Captions.
  - Whether alt text and link text are meaningful.
- A shared auditor service uses one service sign-in session, so every user's audits see what *that account* can see. For per-user permissions, use the CLI (Option A).
- `node:sqlite` prints an "experimental" warning on Node 22. This is expected. The `start` script hides it.
