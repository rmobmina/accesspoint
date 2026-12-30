# Entra ID setup (only for the shared auditor service)

**Skip this file if you only use the web part's design tools, or run audits from a laptop with the CLI.**

The web part calls the auditor API with the signed-in user's Entra ID token, obtained by SPFx's `AadTokenProvider`. The API validates the token with `jose`: signature, issuer, audience, expiry, and optionally an app role. No passwords or client secrets are involved.

You need someone with rights to create app registrations, usually IT, plus a SharePoint admin to approve the API permission.

## 1. Register the API

1. Go to **Entra admin centre** → **Applications** → **App registrations** → **New registration**.
2. Fill in the form:
   - Name: `AccessPoint Auditor API`
   - Supported account types: **Single tenant**
   - Leave the redirect URI empty.
3. Note the **Application (client) ID** and the **Directory (tenant) ID**.
4. Go to **Expose an API** → **Add** next to Application ID URI. Accept `api://<client-id>`.
5. Go to **Add a scope**:
   - Scope name: `user_impersonation`
   - Who can consent: **Admins only**
   - Display name: "Use AccessPoint Auditor"
6. Optional, to restrict who can run audits:
   1. Go to **App roles** → **Create app role**. Set display name `Auditor user`, value `Auditor.Use`, and allowed member types **Users/Groups**.
   2. Then go to **Enterprise applications** → the app → **Users and groups**, and assign the people or group.
   3. In the app's **Properties**, set **Assignment required** = Yes.
7. Go to **Manifest** and set `"requestedAccessTokenVersion": 2`. This field is `api.requestedAccessTokenVersion` in the newer manifest format.

## 2. Configure the auditor `.env`

```
AUTH_MODE=entra
ENTRA_TENANT_ID=<Directory (tenant) ID>
ENTRA_AUDIENCE=api://<client-id>,<client-id>
ENTRA_REQUIRED_ROLE=Auditor.Use        # or empty
CORS_ORIGINS=https://<tenant>.sharepoint.com
```

## 3. Request the permission from the SPFx package

Add this block to `spfx/config/package-solution.json`, inside `"solution"`:

```json
"webApiPermissionRequests": [
  { "resource": "AccessPoint Auditor API", "scope": "user_impersonation" }
]
```

`resource` must exactly match the **display name** of the app registration from step 1.

Then rebuild (`npm run build:spfx`) and upload the new `.sppkg`.

## 4. Approve the permission

1. Go to **SharePoint admin centre** → **Advanced** → **API access**.
2. Approve the pending request "AccessPoint Auditor API, user_impersonation".

This grants the "SharePoint Online Web Client Extensibility" principal permission to request tokens for the API on behalf of users.

## 5. Point the web part at the API

In `accesspoint.config.json`:

```json
"auditor": { "apiUrl": "https://<auditor host>", "apiAppIdUri": "api://<client-id>" }
```

## 6. Test

1. Open the Site Auditor tool on a SharePoint page.
2. In the browser developer tools, look at the Network tab. Calls to `/api/audits` should carry `Authorization: Bearer …` and return 200.
3. Check the common errors:

| Error | Cause |
|---|---|
| `401 Invalid token: unexpected "aud"` | `ENTRA_AUDIENCE` must include both forms |
| `401 … "iss"` | Wrong tenant ID |
| `403 needs the "Auditor.Use" role` | The user isn't assigned to the app role |
| Token request fails in the browser | The API access request wasn't approved, or the resource name doesn't match the app registration's display name exactly |
| CORS error | `CORS_ORIGINS` must exactly match `https://<tenant>.sharepoint.com`, with no trailing slash |

## Important: what identity reads SharePoint?

The **API token** proves who is *asking* for an audit. The **pages themselves** are read by the service's browser session (`npm run login`), so every audit sees what *that account* can see.

- Use a read-only service account with access only to the sites in scope. Get IT approval, and make sure Conditional Access allows it.
- If per-user permissions matter, users should run the CLI on their own laptops instead. See USER-GUIDE.md.
