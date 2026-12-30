# AccessPoint

**Enterprise SharePoint Accessibility, Visual Quality Assurance & Compliance Auditor**

AccessPoint audits SharePoint Online sites, including custom Markdown, HTML, CSS and SPFx components, against AODA/IASR and WCAG 2.0 AA (with optional WCAG 2.1/2.2 and AAA). It produces **verifiable evidence** for every result: exact measurements, contrast calculations, annotated screenshots, source references and SharePoint-specific remediation steps.

> Status: project initialized. No application code yet. See [`docs/SPEC.md`](docs/SPEC.md) for the full requirements and [Roadmap](#roadmap) for build order.

## Core principles

- **Evidence over assertions.** Every finding traces to real observed evidence. Nothing is fabricated: no screenshots, HTML, calculations or scores.
- **Honest about limits.** Automated testing never claims full WCAG or legal compliance. Anything that can't be verified is marked *Manual review required* or *Unable to test*, and is never silently skipped.
- **Four separate categories:** AODA regulatory requirements · WCAG accessibility requirements · organizational design standards · general website quality.
- **Read-only and least privilege.** Microsoft Entra ID delegated auth only. No password handling, no MFA bypass, no changes to production content, and no internal content sent to external services.
- **Built for handover.** Modular, configuration-driven rules, and documentation that lets another employee run and extend the tool.

## Planned stack

| Layer | Technology |
| --- | --- |
| Frontend | React + TypeScript, accessible components and charts |
| Backend | Node.js + TypeScript (Express) |
| Browser automation | Playwright (screenshots, keyboard, viewports) |
| Rules | axe-core + custom SharePoint, Markdown and visual rules |
| Auth / data | MSAL (Entra ID), Microsoft Graph, SharePoint REST |
| Storage | SQLite (dev) → PostgreSQL (enterprise) |
| Exports | ExcelJS, accessible PDF/HTML, CSV, JSON |
| Tests | Vitest + synthetic known-pass/known-fail pages |

## Operating modes

1. **Full Site Audit**: crawl and inspect an entire SharePoint site
2. **Single Page Audit**
3. **Component Inspector**: inspect one custom component
4. **Markdown Playground**: paste Markdown/HTML/CSS and test it before publishing (no SharePoint auth needed)
5. **Design System Audit**: find visual inconsistencies across pages
6. **Regression Audit**: compare against previous audits

## Roadmap

| Phase | Scope |
| --- | --- |
| 1 | Authentication, crawling, axe-core, custom contrast engine, basic dashboard |
| 2 | Screenshot evidence, math evidence, compliance checklist, broken links |
| 3 | SharePoint web part detection, remediation guidance, keyboard testing, reports |
| 4 | Historical comparison, root-cause grouping, document auditing, team workflows |
| 5 | Security hardening, validation, performance, handover documentation |

## References

- [Ontario: How to make websites accessible](https://www.ontario.ca/page/how-make-websites-accessible)
- [O. Reg. 191/11: Integrated Accessibility Standards](https://www.ontario.ca/laws/regulation/110191)
- [WCAG 2.0](https://www.w3.org/TR/WCAG20/) · [Understanding WCAG 2.0](https://www.w3.org/TR/UNDERSTANDING-WCAG20/) · [WCAG 2.2](https://www.w3.org/TR/WCAG22/)
- [axe-core](https://github.com/dequelabs/axe-core) · [Playwright](https://playwright.dev/docs/intro)
