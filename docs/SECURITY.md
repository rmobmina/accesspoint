# Security and privacy

## Data flows

| Component | Sends data to | Stores |
|---|---|---|
| Design Studio, Help Centre, Checklist | **Nothing.** All processing happens in the browser. The automated e2e test fails if any request leaves the page origin. | Preferences and explicitly saved work, in the user's `localStorage` (prefix `accesspoint:`); clearable in Settings |
| Web part | The SharePoint document library (to read the config file) | – |
| Site Auditor UI | The configured auditor API only, with an Entra token | – |
| Auditor service or CLI | SharePoint pages in `ALLOWED_HOSTS` (read-only); link targets (HEAD/GET only; external links only when asked) | SQLite plus screenshots in `DATA_DIR`; sign-in session in `STORAGE_STATE` |

There are no external AI services, telemetry, CDNs or web fonts. All libraries are bundled at build time.

## Controls

### Untrusted content (pasted Markdown/HTML, crawled pages)

- Pasted content is sanitised with DOMPurify. Scripts, event handlers, `javascript:` URLs and iframes are removed.
- Previews render in `sandbox="allow-same-origin"`, with no `allow-scripts`. A CSP meta tag (`default-src 'none'`) blocks all network access except approved image hosts.
- CSS is stripped of `@import`, any `url()` other than `data:image/`, `expression()`, `-moz-binding` and `</style`.
- Crawled pages run inside an isolated Playwright context with:
  - downloads disabled
  - service workers blocked
  - no permissions granted
- The auditor only navigates to pages and presses Tab. It never clicks, types or submits.

### SSRF

- The scan target must match `ALLOWED_HOSTS`. The allowlist always applies.
- Targets that resolve to a private or loopback address are rejected unless `ALLOW_PRIVATE_HOSTS` is set. That setting is refused unless the service is bound to 127.0.0.1.
- Discovered links must have the same origin, stay under the site path, and pass the allowlist.

### Authentication

| Setting | Behaviour |
|---|---|
| `AUTH_MODE=entra` | Tokens are verified with jose against the tenant's JWKS: signature, issuer (v1 and v2), audience and expiry, plus an optional app role. Tokens are accepted only in the `Authorization` header, never in the query string. |
| `AUTH_MODE=none` | Refused unless the service is bound to localhost |

Additional controls:

- CORS is restricted to `CORS_ORIGINS`.
- Audit starts are rate-limited (20 per user per hour).
- Security headers are set on every response: `nosniff`, `no-referrer`, `no-store`.

### Passwords and MFA

- No password is ever handled.
- Sign-in is the real Microsoft login page in a visible browser, with MFA and Conditional Access intact.
- The resulting session file is sensitive. It is written with mode 600 where supported, gitignored, and documented as "delete when done".

### Audit trail and retention

- The `audit_log` table records create, cancel, delete and export actions, with the user's name.
- Data older than `RETENTION_DAYS` is deleted at startup.

### Secrets in git

- `.gitignore` covers `.env*`, `.auth/`, `data/`, `reports/` and `*.sqlite`.

## Threats that remain (accept them, or mitigate operationally)

- **The shared session account can read whatever it has access to.** Limit it to Read on the in-scope sites, or use per-user CLI audits.
- **Screenshots and reports contain internal content.** Store and share them like the source pages.
- **axe in previews uses `new Function`** to evaluate bundled axe-core source against the sandboxed frame. No user content is evaluated: only the library's own code.

## Reporting a vulnerability

Contact the accessibility contact in the config, or the IT security team. Do not file public issues.
