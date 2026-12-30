# User guide

AccessPoint helps you publish accessible SharePoint content. It has two halves:

- **Design Studio and Help Centre.** These run entirely in your browser. Nothing you type, paste or upload leaves your computer.
- **Site Auditor.** It checks published pages with a real browser and gives evidence for every result.

Every tool has a **"How to use this tool and its limitations"** section at the top.

## Status labels

| Label | Meaning |
|---|---|
| ✓ Passed | The automated check ran and passed |
| ✕ Failed | The check ran and found a problem. Evidence is attached. |
| ⚑ Manual review required | A person must decide. Examples: whether alt text is meaningful, or text placed over an image. |
| ? Unable to test | The check could not run, e.g. cross-site embedded content. This is **not** a pass. |
| – Not applicable | The criterion doesn't apply |
| ○ Not scanned | The page was not tested, e.g. because sign-in was required |

Findings are also labelled with three other properties:

- **Requirement** (WCAG/AODA) or **Best practice**.
- **Confirmed** or **Suspected**.
- A category: AODA, WCAG, organizational standard, quality, or syntax.

**No result ever certifies AODA or WCAG compliance.** Automated testing finds some barriers, not all.

## Tools

| Tool | Use it to |
|---|---|
| **Site Auditor** | A four-step setup (what to scan, how much, which standard, review), a live progress view, then a results dashboard: Overview (metrics with denominators and coverage charts), Checklist grouped by WCAG principle, an Issues explorer with filters, grouping and evidence (what was tested, what was observed, why it matters, how to fix it), Manual reviews, Pages, a Visual Inspector (screenshot with zoom and numbered markers for issues, focus order and headings, plus a text list of the same markers), Broken links and Details. Export reports from the Export menu. |
| **Colour Laboratory** | Tabs: Contrast (preview, ratio, closest passing colours with Apply, and the full maths under *Mathematical evidence*), Palette Generator (lock or copy each colour), Contrast Matrix, Colour Replacement, Colour Utilities, Themes and Colour Vision |
| **Typography Studio** | Build type scales, convert units, create zoom-safe `clamp()` values, check readability and plain language |
| **Layout & CSS Lab** | Aspect ratios, object-fit, grid/flex snippets, shadows, gradients, breakpoints |
| **Image Workshop** | Resize, crop, compress to a target size, convert to WebP, pick colours, extract a palette, make QR codes. All processing is local. |
| **Component Builder** | Fill in a form and get accessible HTML for cards, alerts, buttons, tables, FAQs, statistics, quick links, contact cards and hero banners. Copy it into your Markdown/HTML web part. |
| **Markdown Playground** | Paste content before publishing. You get a safe preview and an accessibility report with line numbers. |
| **Developer Toolbox** | JSON/CSV converters, diff, regex tester, URL tools, **SharePoint link cleaner** (removes Safe Links and tracking), HTML → Markdown, ARIA reference |
| **Accessibility Simulator** | See content as people with colour-vision deficiencies, low vision or zoom would, plus text-spacing and narrow-screen tests |
| **Design System** | The organization's approved colours, pairs, fonts and spacing |
| **Compliance Checklist** | Record manual review results per success criterion. Export to CSV. |
| **Help Centre** | Guides, publishing checklist, glossary |
| **Settings** | See what is stored in your browser and clear it |

## Publishing checklist (short)

1. Headings go in order. Start at **Heading 2**, because the page title is the H1.
2. Every informative image has alt text that says what it shows or does. Decorative images are marked decorative.
3. Link text makes sense on its own. Don't write "click here".
4. Text contrast is at least 4.5:1, or 3:1 for large text. Check in the Colour Laboratory.
5. Don't put important text inside images.
6. Documents (PDF/Word) are accessible too. Check them with the Office Accessibility Checker.
7. Videos have captions.

## Running an audit from your computer

Use this if the Site Auditor screen says the service isn't configured, or if you want audits that use **your own** permissions.

You need Node 22. The repository must be installed once (`npm install`, then `npx playwright install chromium`). On managed laptops, you can instead set `BROWSER_CHANNEL=msedge` in `packages/auditor/.env`.

1. Sign in once. A browser opens: sign in with your work account and MFA, then press Enter in the terminal.

   ```
   npm run login -- --url https://<tenant>.sharepoint.com/sites/<site>
   ```

2. Audit one page:

   ```
   npm run audit -- --url "https://<tenant>.sharepoint.com/sites/<site>/SitePages/News.aspx"
   ```

3. To audit a whole site (up to 50 pages, also following links):

   ```
   npm run audit -- --url "https://<tenant>.sharepoint.com/sites/<site>" --site --max-pages 50
   ```

4. Open the reports in `packages/auditor/reports/<date-time>/`:

   | File | Contents |
   |---|---|
   | `report-technical.html` | Every finding, with selectors, HTML, contrast maths and annotated screenshots |
   | `report-remediation.html` | For content editors: what to fix, and where |
   | `report-executive.html` | Summary only |
   | `audit.xlsx` | Summary, **Checklist** (with columns to record manual results), Findings, Links, Pages |
   | `findings.csv`, `audit.json` | Raw data |

Other options:

| Option | What it does |
|---|---|
| `--wcag 2.1` or `--wcag 2.2` | Choose a different WCAG version |
| `--level AAA` | Check level AAA |
| `--reflow` | 320px reflow test (WCAG 2.1+) |
| `--external-links` | Also check links to other sites |
| `--no-links` | Skip link checking |
| `--no-keyboard` | Skip the keyboard test |
| `--incremental` | Reuse results for pages that haven't changed since the last audit |

**Keep reports private.** Screenshots show internal pages. Delete `packages/auditor/.auth/` when you no longer need audits: it holds your sign-in session.

## What the auditor checks

| Check | How |
|---|---|
| axe-core rules for the chosen WCAG version and level | Automated |
| Text contrast | Computed from the rendered page. Each failure shows both colours, their luminance, the formula and the required ratio. Text over images or gradients becomes "manual review". |
| Images | Missing, generic or filename alt text; broken or oversized images |
| Links | Ambiguous text; missing in-page anchors; broken links (only HTTP 404/410 count as **confirmed** broken). Sign-in, permission and throttling responses are reported separately. |
| Keyboard | Presses Tab through the page and records the order. Flags elements with no visible focus change (pixel comparison), and possible keyboard traps. |
| 200% zoom | Content that becomes clipped |
| Reflow | Horizontal scrolling at 320px (optional) |
| Embedded content and documents | Flagged for manual review |
| Repeated issues | Grouped as "likely shared causes" (theme, navigation or a web part), so they can be fixed once |
| Comparison | Results are compared with the previous audit of the same URL: new, resolved and persistent issues |

## Reading a contrast finding

Example: `#777777 on #FFFFFF: 4.47:1; normal text needs 4.5:1`.

The ratio is **truncated**, never rounded up. 4.499:1 shows as 4.49:1 and fails. To fix it:

1. Open the **Colour Laboratory**.
2. Enter both colours.
3. Use **Find accessible replacement** to get the nearest passing colour, e.g. `#767676`.
