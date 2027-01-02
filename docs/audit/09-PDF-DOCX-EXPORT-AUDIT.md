# 09 — PDF, DOCX, Template & Auto-Fit Audit

## Template Architecture & Rendering (`PortfolioClassicTemplate`, `ResumeRenderer`)
- Single active template (`"classic"` — `Portfolio Classic A4`, `63/37` two-column grid) with legacy templates safely isolated in `src/components/templates/legacy/`.
- Legacy template IDs resolve cleanly to `"classic"` (`resolveActiveTemplateId` + `TemplateIdSchema`).
- Renders `social_links`, `custom_sections`, `volunteer`, `publications`, QR target URL (`QRCodeSVG`), safe hyperlinks (`safeResumeUrl`), and dynamic `headingTag` (`h1` on public share/preview, `h2` inside editor workspace to preserve unique page `<h1>`).

## Smart Auto Fit Engine (`src/lib/resume/auto-fit.ts`)
- Measures inner `.resume-content-measure` (`height: auto !important; min-height: 0 !important`) decoupled from `.resume-page-sheet` (`1122px` A4 / `1056px` US Letter), eliminating the `min-height` measurement distortion bug.
- Runs a deterministic binary search (`<= 10` passes) over continuous `t in [-1.0, +1.0]` with `document.fonts.ready` re-evaluation and width-only `ResizeObserver` (no vertical resize feedback loop).

## Print PDF & Semantic DOCX Export
- `@media print` (`src/app/globals.css:120-191`) forces crisp white `#ffffff` background, dark ink `#111827`, `color-scheme: light`, `transform: none`, and dynamic `@page` size (`A4 portrait` / `letter portrait`) synchronized by `ResumeRenderer` (`syncPrintPageRule`).
- Client `.docx` generator (`src/lib/resume/export-docx.ts`) builds true OOXML paragraphs, right-aligned date tab stops, clickable `ExternalHyperlink` nodes, custom sections, and lists dynamically loaded on demand (`import("@/lib/resume/export-docx")`).
- **Status:** Clean across unit (`tests/portfolio-template.test.ts`, `tests/smart-auto-fit.test.ts`, `tests/templates-and-export.test.ts`) and E2E (`tests/e2e/preview-redesign.spec.ts`) checks.
