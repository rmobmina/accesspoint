# Administrator guide

For site owners and accessibility leads who maintain AccessPoint after deployment. For first-time deployment, see DEPLOYMENT.md.

## Editing the design system (no redeploy)

The approved colours, fonts, spacing, image standards and help links all live in **`accesspoint.config.json`**, in the SharePoint document library you chose at deployment.

1. Download the file, or open it in the browser with "Open in app" → a text editor.
2. Edit it. The format is JSON: keep the quotes and commas. Each key is described in CONFIGURATION.md.
3. Validate it before uploading. Either:
   - Paste it into **Developer Toolbox → JSON formatter**, which reports syntax errors with a line number; or
   - Copy it to `config/accesspoint.config.json` in the repo and run `npm run doctor`, which also checks that every approved colour pair meets 4.5:1.
4. Upload it, replacing the old file. Version history in the library lets you roll back.
5. Users see the change the next time they load a page with the web part.

If the file is invalid or unreadable, AccessPoint uses built-in defaults and shows the message "Could not load configuration …". Nothing breaks.

### Adding a brand colour

```json
{ "name": "Brand teal", "hex": "#00676B", "role": "accent" }
```

Then add an approved pair, but only if it passes:

```json
{ "foreground": "#FFFFFF", "background": "Brand teal", "usage": "Buttons and banners" }
```

Check pairs in the **Colour Laboratory** first. It shows the exact ratio and which text sizes are allowed.

### Strict mode

`"strictMode": true` limits the Component Builder to approved colours and fonts. Turn it on once the palette is settled.

## Permissions

| Who | Needs |
|---|---|
| Everyone using AccessPoint | Read on the config file. Read on any pages they audit (CLI audits use their own access). |
| Design system owners | Edit on the config file |
| App updates | App catalog owner (tenant or site collection) |
| Shared auditor (if deployed) | App role `Auditor.Use` (if configured). The service account needs Read on the audited sites. |

## Releasing a new version

1. Pull the latest code.
2. Bump the version in **both** `spfx/config/package-solution.json` and `spfx/package.json`.
3. Run `npm run verify`.
4. Run `npm run build:spfx`.
5. Upload `spfx/sharepoint/solution/accesspoint.sppkg` to the app catalog and choose **Replace**.

## Privacy and records

- The design tools store only preferences and saved work, in the user's own browser (`localStorage`, key prefix `accesspoint:`). Users can clear it in **Settings & Privacy**.
- Audit data on the shared service is in `DATA_DIR`. It is deleted after `RETENTION_DAYS`. Treat it as **confidential**: it includes screenshots of internal pages. Match retention to your records schedule.
- Exported reports are ordinary files. Store them in a SharePoint library with appropriate permissions, not in personal email.

## Troubleshooting

| Symptom | Fix |
|---|---|
| "AccessPoint could not load" | The app was not deployed or enabled for this site, or the package upload failed. Re-upload the `.sppkg`. Check the browser console for the error. |
| "Could not load configuration … HTTP 404/403" | Wrong URL in the web-part setting, or the user has no Read access to the file |
| Site Auditor: "Cannot reach the auditing service" | The service is down, `apiUrl` is wrong, or CORS is misconfigured (see ENTRA-SETUP.md) |
| Audits show "Not tested: access" | The auditor's sign-in session expired. Run `npm run login` again. |
| Many "Manual review" results | Expected. These are things software can't judge. Record decisions in the WCAG / AODA Checklist or the Excel export. |
