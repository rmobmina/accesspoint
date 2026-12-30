# AccessPoint: Product Specification

Source of truth for building AccessPoint. Sections 1–21 cover the core auditor. Sections 22–31 cover custom components, Markdown and visual auditing.

## Project objective

Build a production-quality, evidence-based SharePoint Accessibility and Website Quality Assurance Auditor for an internal Ontario government organization. Non-technical employees, site admins, developers and content authors enter a SharePoint URL, audit the pages they can access, and get a comprehensive, visually clear compliance report. The tool must be maintainable after the original developer's internship ends. It must be fully functional: no static dashboards, hardcoded results, placeholder buttons or fabricated scores.

## 1. Standards and compliance frameworks

- Configurable rules engine: AODA, IASR (website requirements), WCAG 2.0 A/AA; optional WCAG 2.1/2.2 AA, optional AAA recommendations, organizational standards.
- Clearly separate legal requirements, technical standards, organizational recommendations and website quality checks.
- Account for AODA exceptions (e.g. WCAG 2.0 SC 1.2.4 and 1.2.5). Don't assume every internal site has the same statutory obligations.
- Organize by WCAG principles: Perceivable, Operable, Understandable, Robust.
- Map every test to its success criterion, level, description and official documentation.
- Never claim full legal or WCAG compliance from automated testing alone.

## 2. SharePoint authentication and crawling

- Scan modes: current page, entire site, selected pages, multiple sites, saved site collection.
- Support modern SharePoint Online (communication and team sites), document libraries, lists and classic pages where feasible.
- Auth: Microsoft Entra ID, delegated Graph permissions, SharePoint APIs or an authorized authenticated browser session. Never request passwords, bypass MFA or conditional access, or elevate permissions. Access only what the user can already see.
- Crawler: discover published pages and the Site Pages library; follow in-scope navigation; handle dynamic web parts and wait for content to load; configurable depth and concurrency; dedupe and prevent loops; normalize URLs; exclusions; handle permissions, redirects, throttling and timeouts; record inaccessible pages without marking them compliant; real-time progress; pause, cancel and resume; read-only by default.

## 3. Main dashboard

- URL input, scan config, standard selection, progress, pages discovered and scanned, automated pass rate, failed checks, critical/serious/moderate/minor counts, manual reviews, broken links, inaccessible documents, last audit date, comparison with previous audits.
- Statuses: **Passed · Failed · Manual review required · Not applicable · Unable to test · Not scanned**.
- Show status with icon + text + colour together, never colour alone.
- The auditor itself must be accessible: keyboard navigation, visible focus, screen reader support, responsive layout, accessible charts.

## 4. Accessibility testing engine

axe-core plus custom SharePoint-specific rules.

### 4.1 Colour contrast
- For each element, capture: foreground and effective background HEX/RGB, font size (px and pt), weight, element type, location, SC, required ratio, calculated ratio, result.
- Relative luminance `L = 0.2126R + 0.7152G + 0.0722B` on linearized sRGB. Contrast ratio = `(L_lighter + 0.05) / (L_darker + 0.05)`.
- Show the full math: normalized RGB, linearized RGB, both luminances, final ratio.
- WCAG 2.0 AA: 4.5:1 normal text, 3:1 large text (≥18pt regular / ≥14pt bold ≈ 24px / 18.67px). AAA thresholds are optional.
- Handle transparency, inherited and layered backgrounds, and opacity. Flag gradients, images and complex backgrounds for manual review.
- Use the correct WCAG version for non-text contrast (1.4.11 only applies in 2.1+).
- Provide swatches, original and annotated screenshots, suggested accessible replacement colours, before/after previews, and recalculated ratios.
- **Never round a failing ratio up to a passing threshold.**

### 4.2 Typography and text resizing
- Capture font family, size, weight, line height, letter and word spacing, alignment, clipping, overflow and truncation.
- Test 200% text resize without loss of content; capture before/after screenshots; detect overlap, clipped headings, fixed-height containers and hidden content.
- Reflow and text spacing checks only for WCAG 2.1+.
- WCAG 2.0 has **no** minimum font size. Keep organizational typography recommendations separate.

### 4.3 Images and alt text
- Missing alt, empty alt on informative images, decorative images exposed to assistive tech, image links without names, generic alt ("image", filenames), images of text, charts and infographics, hero banners and image web parts.
- Show thumbnail, current alt, attributes and location. Users can enter or review suggested alt text. Alt text quality is a manual review item.

### 4.4 Headings
- Expandable H1–H6 outline. Flag missing page heading, skipped levels, empty headings, visually styled pseudo-headings, inconsistent structure and non-descriptive headings.
- Keep best-practice warnings separate from confirmed failures.

### 4.5 Links and navigation
- Missing names, ambiguous text, image-only links, duplicate text pointing to different destinations, bypass mechanisms, consistent navigation, keyboard-accessible menus, Quick Links, hub navigation, breadcrumbs, footer, anchors and fragments.
- Show source page, destination, text, screenshot, accessible name and remediation. Judge link purpose in context.

### 4.6 Keyboard
- Playwright simulation of Tab and Shift+Tab, visible focus, logical order, operable controls, menus, modals, expanders, Escape behaviour, keyboard traps, skip links and interactive web parts.
- Numbered focus-order screenshot and interactive visualization. Separate confirmed issues from those needing human verification.
- Never trigger destructive actions or submit forms.

### 4.7 Screen reader and semantics
- Accessibility tree and DOM: names, roles, states, values, ARIA validity, required relationships, landmarks, duplicate IDs, invalid structures, hidden content that is exposed, visible content missing from the tree, status messages.
- Show the visual and accessibility-tree views side by side. This is **not** equivalent to testing with NVDA, JAWS, Narrator or VoiceOver.

### 4.8 Forms
- Labels, label association, names, required fields, error identification and messages, placeholder-only labels, dropdowns, radios, checkboxes, search, buttons, date pickers, validation. Anything that can't be tested safely goes to manual review.

### 4.9 Tables
- Header cells and associations, captions, complex tables, merged cells, layout tables, names, reading order. Visual map of each data cell's headers.

### 4.10 Multimedia
- Captions, transcripts, audio description, accessible and keyboard-operable controls, autoplay. Caption, transcript and audio-description quality is a manual review item.

### 4.11 Other criteria
- Page title, language, language changes, reading sequence, sensory-only instructions, colour-only information, consistent identification, timing, moving content, flashing, orientation, reflow, target size, accessible authentication. Apply only criteria in the selected version and level.

## 5. Broken links and website quality

- Detect 404/410, 5xx, invalid URLs, broken internal, external and anchor links, missing documents and images, redirect loops and long chains, moved or deleted pages, mixed content, duplicate links and deprecated resources.
- Safe, rate-limited requests, with a GET fallback when HEAD is unsupported.
- Distinguish confirmed broken links from auth-required, permission-denied, throttled and temporary failures.
- Per link: source page, text, destination, final URL, status, response time, last checked, screenshot, recommended action.
- Optional quality checks: duplicate titles, missing descriptions, empty web parts, stale content, orphan pages, drafts (where authorized), naming inconsistencies, slow pages, oversized images, inconsistent formatting, missing ownership.
- Keep quality issues **separate** from accessibility violations.

## 6. SharePoint web part auditing

- Hero, Quick Links, Text, Image, Gallery, News, Events, People, Document library, List, File viewer, Embed, Button, Stream, Power BI, custom SPFx, navigation, header and footer.
- Identify which web part is responsible. Give SharePoint-specific fixes, such as alt text via the Image web part settings, editing a Quick Links label, or fixing headings in the text editor.
- Separate content-author issues from platform issues (admin, developer or Microsoft support).

## 7. Evidence generation (most important)

Every automated result, pass or fail, includes reproducible evidence in an expandable panel:
test name, result, SC, standard and level, explanation, page URL and title, web part, selector, HTML snippet, computed CSS, expected vs actual, math, original and annotated screenshots, browser and viewport, timestamp, engine version, remediation, confidence and limitations.

- Real Playwright screenshots: full page, element, before/after, zoomed, focus order and responsive views. Bounding boxes and numbered markers.
- Never fabricate evidence. If evidence can't be collected, explain why and assign an incomplete or manual-review status.
- Store efficiently: reuse page screenshots and keep element coordinates.

## 8. Interactive compliance checklist

- Full checklist for the selected version and level. Each criterion expands to show its description, tests, elements tested, passed and failed, evidence, affected pages, manual instructions and remediation.
- Filters: status, severity, principle, SC, page, web part, category, owner, automated vs manual.
- Reviewers complete manual checks with evidence and notes. Record reviewer, date and justification.
- An automated pass never overrides an unresolved manual review.

## 9. Remediation assistant

Plain-language explanation, why it matters, who is affected, step-by-step SharePoint fixes, screenshots, suggested alt text, link labels, colours and heading structure, code for custom web parts, effort estimate and responsible role. Usable by non-programmers. Deep links to the page and its edit view when authorized. **Never modify production pages automatically.**

## 10. Site-wide heatmap

Pages with the most issues, most-failed criteria, most problematic web part types, recurring issues, manual review load, trends and issues by section, all linked to pages and evidence.

## 11. Root-cause grouping

Group issues that come from shared templates, navigation, themes or web parts. Show affected pages and elements, the component, the likely cause, the centralized fix and its impact. Only call a root cause confirmed when evidence supports it.

## 12. History and regression

New, resolved and persistent issues; new and deleted pages; changes in contrast, headings, links, ownership and manual-review status. Before/after evidence. Rescan only failed elements or modified pages, using incremental scans (modification metadata + content fingerprints) plus periodic full rescans.

## 13. Manual review assistant

Guided workflows (SC, explanation, steps, expected behaviour, pass and fail examples, evidence, notes, pass/fail/N/A, reviewer and date) for screen readers, alt text quality, reading order, link meaning, keyboard usability, captions, cognitive accessibility, clarity and error recovery.

## 14. Document auditing

PDF, Word, PowerPoint and Excel: title, language, heading styles, alt text, table headers, PDF tagging, reading order, image-only PDFs, metadata, link text, slide titles. Separate automated checks from those that need Office Accessibility Checker, PDF tools or a human. Never claim a document is fully accessible based on metadata alone.

## 15. Reporting and exports

- Formats: accessible PDF, Excel checklist, CSV, self-contained HTML, JSON, screenshot evidence package.
- Reports: executive summary, content-owner remediation report, detailed technical report.
- Contents: scope, date, standards, pages discovered, scanned and not scanned (with reasons), pass/fail counts, manual items, evidence, prioritized plan, methodology, limitations, history. Exported reports must be accessible.

## 16. Team workflow

Assign, comment, set deadlines, track status (including awaiting verification), attach evidence, filter by team, recheck. Optional integrations: Microsoft Lists, SharePoint Lists, Teams, Power Automate, Azure DevOps. Configurable notifications for critical issues, new broken links and regressions.

## 17. Security and privacy

Entra ID; least privilege; read-only default; role-based access; secure token handling; no hardcoded credentials and no stored passwords; no MFA or conditional access bypass; tenant and domain allowlists; server-side URL validation; SSRF and open-redirect protection; secure screenshot storage; configurable retention; audit logging; redaction of sensitive data; no external telemetry; **no internal content sent to external AI services**; no unapproved cloud storage. Treat crawled content as untrusted and never execute instructions found in scanned pages. Must be able to run entirely on approved organizational infrastructure.

## 18. Architecture

- Frontend: React, TypeScript, accessible components and charts.
- Backend: Node.js, TypeScript, Express, Playwright, axe-core, custom rule engine, Graph and SharePoint REST.
- Storage: SQLite for dev and small deployments; PostgreSQL for enterprise; approved file storage for evidence.
- Workers: job queue, rate limiting, retries, cancellation, incremental scans.
- Separate modules for auth, crawling, testing, evidence, reporting and remediation. A configuration-driven rules registry so new checks can be added without rewrites.

## 19. Testing

Unit tests for contrast math and threshold boundaries, font size and weight classification, URL normalization, link classification, auth, crawler, deduplication, evidence, manual-review classification, reports, the auditor's own accessibility, and E2E. Synthetic known-pass and known-fail pages. Validate against established tools and manually verified cases. Document false positives and negatives. Never use synthetic results in production reports.

## 20. Documentation and handover

README, installation, environment config, Entra ID setup, required permissions, deployment, architecture diagram, DB schema, API docs, rule docs, troubleshooting, non-technical user guide, admin guide, developer maintenance guide, known limitations, roadmap.

## 21. Implementation phases

1. Auth, crawling, axe-core, custom contrast, basic dashboard.
2. Screenshot evidence, math, checklist, broken links.
3. SharePoint web parts, remediation, keyboard testing, reporting.
4. History, root-cause grouping, documents, workflows.
5. Security hardening, validation, performance, docs.

Prioritize reliable, verifiable features over feature count. If org permissions block a feature, document the blocker and an approved configuration path.

---

# Advanced: custom components, Markdown and visual auditing

Three inspection layers: **source** (Markdown, HTML, CSS, JS, ARIA, component config where accessible) → **rendered** (DOM, computed styles, accessibility tree, dynamic behaviour) → **visual** (screenshots, alignment, clipping, overlap, contrast, spacing, responsive layout).

## 22. Universal component inspection

Audit the page as the end user experiences it, not only native web parts or Graph data. This covers Markdown components and their HTML output, custom HTML, embedded, inline and external CSS, JS-generated content, React and SPFx, cards, tiles, banners, custom navigation, accordions, tabs, carousels, dashboards, embedded apps, SVG, icon fonts, canvas, grids, iframes, Shadow DOM (where accessible), pseudo-elements, lazy-loaded and responsive content, and third-party web parts. Don't assume a component library is accessible. Where source is available through authorized APIs, inspect it too. Cross-origin iframes, closed Shadow DOM and other protected content produce an explicit limitation and a manual-review item.

## 23. Markdown accessibility engine

Parse to an AST and validate both the source and the rendered HTML. Check: heading levels and hierarchy, empty headings, bold text used as headings, missing, empty or generic alt text, broken images, links and anchors, ambiguous or raw-URL link text, malformed Markdown, list nesting, tables without headers or with empty headers, complex tables, blockquote misuse, inaccessible embedded HTML, inline styles that fail contrast, fixed width and height, clipping, custom or non-semantic clickable elements, icon-only controls, meaning carried only by emoji or icons, images of text, language declarations, invalid ARIA.
Separate syntax errors, accessibility violations and formatting recommendations. Each issue shows: source and line (if available), rendered HTML, screenshot with highlight, explanation, SC, suggested fix, before/after preview. **Never invent Markdown source** when only HTML is available.

## 24. Visual inspection engine

Combine DOM, computed CSS, geometry, screenshots, the accessibility tree, responsive tests, safe interactions and deterministic image processing.

- **24.1 Layout:** overlap, misaligned or uneven cards, inconsistent image dimensions and ratios, overflow, text hidden behind other elements, z-order, sticky-header occlusion, horizontal scroll, gaps, padding, margin and grid inconsistencies, broken responsive layouts, cropping, button and icon alignment, viewport overflow, hidden elements, layout shift. Measure everything numerically and annotate. Don't flag intentional or decorative designs without evidence.
- **24.2 Typography consistency:** compare family, size, weight, line height, spacing, alignment, heading styles, transforms, decoration, paragraph spacing, wrapping, line length, truncation and ellipsis across equivalent components. Compare against configurable org standards. Don't invent WCAG font-size minimums.
- **24.3 Advanced colour:** text, buttons, links, SVG, nav, inputs, borders, focus, hover, active, selected and visited (within privacy limits) states, placeholders, image and gradient backgrounds, transparency, pseudo-elements, banners. Resolve effective colours through inheritance, alpha, CSS variables, theme tokens, layering and opacity. Sample image or gradient regions where reliable; otherwise use manual review with visual evidence. Non-text contrast is 2.1+ only.
- **24.4 Images and icons:** resolution, rendered vs natural size, ratio, object-fit and object-position, distortion, clipping, missing or broken SVG, unlabeled icons, inconsistent icon size and colour, decorative vs informative, text in images, charts without alternatives, icon-only meaning. Use only local, approved OCR or image analysis. **Never send screenshots to external AI.**
- **24.5 Interactive states:** default, hover, focus, active, selected, expanded, collapsed, open, closed, disabled, loading, error, empty. For each state check contrast, focus, visibility, names, roles, ARIA, clipping, operability and layout, with screenshots. No form submission, data changes, messages or content edits. Don't bypass browser security.

## 25. Responsive and cross-browser

Viewports 320, 375, 390, 768, 1024, 1280, 1440 and 1920 px. Chromium, Firefox and WebKit where permitted. 100%, 200% and 400% zoom (using real browser behaviour, not CSS transforms), portrait and landscape, increased text spacing, forced-colours and high contrast, reduced motion, light and dark themes. Side-by-side screenshots. Record the exact viewport and state for each issue, and apply version-specific criteria.

## 26. Organizational design consistency

A separate design rules engine. Admins configure palettes, fonts, heading and body sizes, card dimensions, ratios, radii, icon sizes, spacing, buttons, image treatments, layouts and breakpoints. Extract design tokens from rendered output and find outliers (for example, one card with a 16px heading where the rest use 18px, or object-fit: cover vs contain). Show expected, observed and difference, with evidence. Tolerances are configurable. A design inconsistency is never a WCAG violation unless it independently fails an applicable criterion.

## 27. Component comparison and visual regression

Pick a reference component and compare equivalents on dimensions, ratios, heading and text styles, colours, spacing, alignment, borders, icons, responsive behaviour and a11y properties. Reference, actual, side-by-side, overlay and diff heatmap, numeric diffs and remediation. Store approved baselines and detect unintended changes. Mask dynamic content such as dates, greetings and news feeds.

## 28. Interactive visual page inspector

A real page screenshot with interactive overlays. Select a component or element. Toggle overlays for contrast, alt text, headings, broken links, focus order, overlap, clipping, spacing and inaccessible controls, and switch between accessibility and visual-quality views. The element panel shows type, component, page, selector, bounding box, size, margin and padding, fonts, colours, contrast math, accessible name and role, source (if available), SC, status and fix. **Provide an accessible list-based alternative** for keyboard and screen reader users.

## 29. Coverage and completeness

Per page: DOM elements, visible elements inspected, text, image, link and interactive elements tested, custom, native and Markdown components, accessible and inaccessible iframes, states and viewports tested, rules run, manual items outstanding, exclusions with reasons. Never silently skip a component: record its location, screenshot, reason and follow-up. Coverage matrix of pages × components × SC × states × viewports. "All automated tests passed" never means "fully compliant".

## 30. Remediation previews

Generate corrected Markdown, HTML and CSS, colours, headings, alt text, ratios, layouts, buttons, ARIA, spacing and alignment. Render them in an isolated, sanitized preview with original vs proposed component, source, a11y results, contrast, screenshots and the exact properties changed. Rerun tests on the preview. A passing preview does not prove production is fixed, so a production rescan is required after an authorized employee applies the fix.

## 31. Testing philosophy

AccessPoint combines an accessibility auditor, SharePoint crawler, Markdown validator, HTML/CSS inspector, visual QA tool, responsive tester, link checker, design consistency auditor, regression tester and evidence management system. Inspect all content that can be safely accessed. Prefer deterministic tests. Separate **confirmed failures · suspected issues · design recommendations · manual-review requirements · unsupported checks**. Every finding traces to observed evidence. Never fabricate results or guarantee complete coverage.

---

## Feature priorities (pre-internship-end)

| Feature | Priority | Complexity |
| --- | --- | --- |
| SharePoint URL input + auth | Essential | High |
| Automated page discovery | Essential | Medium |
| WCAG compliance checklist | Essential | Medium |
| Mathematical contrast evidence | Essential | Medium |
| Annotated screenshots | Essential | Medium |
| Broken link detection | Essential | Low–Medium |
| Excel export | Essential | Low |
| SharePoint-specific fix instructions | High | Medium |
| Root-cause grouping | High | Medium |
| Historical comparisons | High | Medium |
| Keyboard navigation visualization | Enhancement | High |
| Document auditing | Enhancement | High |
| Teams / Power Automate integration | Enhancement | Medium |

**Biggest expected blocker:** authentication and organizational security approval. A plain URL fetch won't reach private SharePoint pages. The Markdown Playground works without SharePoint auth and is a good early, independent deliverable.
