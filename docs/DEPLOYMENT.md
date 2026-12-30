# Deployment

- **Part A** deploys the SharePoint web part: Design Studio, Help Centre, Checklist, and the auditor screen. No server is needed.
- **Part B** is optional. It deploys the Site Auditor as a shared service.
- **Part C** covers running audits from a laptop.

---

## Part A: SharePoint web part

### A1. Build

On a machine with Node 22.14+:

```
npm install
npm run build:spfx
```

Output: `spfx/sharepoint/solution/accesspoint.sppkg`.

The package is self-contained:

- The web part entry is about 8 KB.
- It lazy-loads a roughly 1.6 MB AccessPoint chunk. That chunk is served from the app catalog (`includeClientSideAssets: true`), not a CDN.

### A2. Upload to an app catalog

This needs a SharePoint admin or a site-collection app catalog owner.

**Tenant app catalog** (all sites):

1. Open the SharePoint admin centre, then **More features**, then **Apps**, then **App Catalog**.
2. Choose **Apps for SharePoint**, then **Upload**, and pick `accesspoint.sppkg`.
3. In the dialog, choose **Enable app**. Tick **Add to all sites** only if everyone should see it.
4. If your tenant requires it, approve the package in **API access**. Plain deployments request no API permissions, so this only applies when you enable the shared auditor (ENTRA-SETUP.md).

**Site-collection app catalog**, to limit it to one site. An admin enables it once with PnP PowerShell or SPO PowerShell:

```powershell
Add-SPOSiteCollectionAppCatalog -Site https://<tenant>.sharepoint.com/sites/<site>
```

Then upload the `.sppkg` to that site's **Apps for SharePoint** library.

### A3. Upload the configuration

1. Fill in `config/accesspoint.config.json`. See CONFIGURATION.md.
2. Upload it to a document library on the AccessPoint site, e.g. `Shared Documents/AccessPoint/accesspoint.config.json`.
3. Make sure **every user of the web part has Read access** to that file. If they don't, the app still works but falls back to defaults and shows a notice.
4. Restrict **Edit** access to the people who own the design system.

### A4. Add the web part to a page

1. On a modern page, choose **Edit**, then **+**, then search for "AccessPoint".
2. Open the web-part settings (the pencil icon):
   - **Configuration file URL**: paste the file URL. A server-relative path also works: `/sites/<site>/Shared Documents/AccessPoint/accesspoint.config.json`.
   - **Tool to open first**: optional.
3. Republish the page.
4. For a full-screen app experience: **Site contents** → **New** → **App page**, then pick AccessPoint. The web part supports `SharePointFullPage`.

### A5. Updates

1. Bump `solution.version` in `spfx/config/package-solution.json`, plus `version` in `spfx/package.json`.
2. Rebuild.
3. Upload the new `.sppkg` over the old one and choose **Replace**.

Pages pick up the new version automatically.

### A6. Teams (optional)

The manifest supports `TeamsTab` and `TeamsPersonalApp`. In the app catalog, select the app and choose **Sync to Teams**. This needs a Teams admin.

---

## Part B: shared auditor service (optional)

> Requires IT/security approval. The service runs a headless browser that reads SharePoint pages, and it stores screenshots of internal pages. Ask IT where it may be hosted (an internal VM, Azure App Service, or an Azure Container App inside the organization's subscription). It must not be hosted outside the organization.

### B1. Identity

1. Complete [ENTRA-SETUP.md](ENTRA-SETUP.md). This gives you the tenant ID, the API client ID and app ID URI, and an approved SharePoint API permission.
2. Decide which account the service reads SharePoint as. The options:
   - **Recommended:** a dedicated, read-only service account, with **Read** access only on the sites to audit. It must be allowed by Conditional Access policy. Ask IT; never bypass MFA.
   - Or run audits per user with the CLI (Part C).

### B2. Install on the server (Node 22.14+)

```
git clone <repo> && cd accesspoint
npm install
npx playwright install --with-deps chromium     # Linux; or set BROWSER_CHANNEL=msedge on Windows
cp packages/auditor/.env.example packages/auditor/.env
```

Edit `.env`:

```
HOST=127.0.0.1                 # behind a reverse proxy that terminates TLS
AUTH_MODE=entra
ENTRA_TENANT_ID=<tenant GUID>
ENTRA_AUDIENCE=api://<api client id>,<api client id>
ENTRA_REQUIRED_ROLE=Auditor.Use
CORS_ORIGINS=https://<tenant>.sharepoint.com
ALLOWED_HOSTS=<tenant>.sharepoint.com
DATA_DIR=/var/lib/accesspoint     # encrypted disk, backed up per retention policy
RETENTION_DAYS=180
```

### B3. Create the SharePoint sign-in session (interactive, once)

```
npm run login -- --url https://<tenant>.sharepoint.com/sites/<site>
```

1. A browser window opens. Sign in as the service account, completing MFA.
2. When SharePoint loads, press Enter in the terminal.

Sessions expire, typically after days to weeks depending on policy. When pages start showing "Not tested: access", repeat this step. On a headless server, run login on a desktop, then copy `packages/auditor/.auth/storageState.json` to the server over a secure channel, with file permissions set to the service user only.

### B4. Run

```
npm run start:auditor          # builds, then node dist/server.js
```

Run it under a process manager: Windows: NSSM or a scheduled task; Linux: systemd. Put an HTTPS reverse proxy in front: IIS ARR, nginx, or Azure's built-in TLS. Health check: `GET /api/health`.

### B5. Connect the web part

In `accesspoint.config.json`:

```json
"auditor": { "apiUrl": "https://<auditor host>", "apiAppIdUri": "api://<api client id>" }
```

Open the Site Auditor tool. The page should not show the warnings "Cannot reach the auditing service" or "no SharePoint sign-in session".

### B6. Operations

| Area | What to do |
|---|---|
| **Backups** | `DATA_DIR` holds everything: SQLite plus evidence. It is confidential. |
| **Retention** | Old audits are removed at startup. Restart regularly, or run `node -e "import('./dist/db.js').then(m=>m.repo.applyRetention())"` from `packages/auditor`. |
| **Audit log** | The `audit_log` table records who created, cancelled, deleted or exported what. |
| **Load** | One audit runs at a time. Others queue. |

---

## Part C: audits from a laptop (no server)

See USER-GUIDE.md, "Running an audit from your computer". This is the easiest path, and every audit runs with the user's own permissions.

---

## Network and proxy notes

| Situation | What to do |
|---|---|
| Behind a proxy | `npm config set proxy …` and `npm config set https-proxy …`. For Playwright downloads, set the `HTTPS_PROXY` environment variable. |
| Playwright's Chromium download blocked | Set `BROWSER_CHANNEL=msedge` (or `chrome`) in `.env`. Tests accept the same environment variable. |
| TLS inspection | `npm config set cafile <corp-ca.pem>`, and `NODE_EXTRA_CA_CERTS=<corp-ca.pem>` for Node itself |
