# Resume Buddy — Premium Resume Templates & ATS Compatibility Upgrade Report

Branch: `feat/homepage-redesign` (reviewable, not merged or deployed)

---

## 1. Skills Discovered, Installed, and Used

### Existing Global Skills (`C:\Users\vinay\.agents\skills\`) Discovered & Read
- `frontend-design` — Typography hierarchy, deliberate personality, and visual structure rules applied across the 8 templates.
- `pdf-official` (`SKILL.md` + `reference.md`) — PDF text extraction, `pdfjs-dist` coordinate geometry (`transform[4]`, `transform[5]`), and link annotation checks applied in `src/lib/pdf/inspect-pdf.ts`.
- `docx-official` (`SKILL.md` + `docx-js.md`) — Semantic Word OOXML architecture (`Document`, `Title` / `Heading1` styles, `LevelFormat.BULLET` list config, `TabStopType.RIGHT` dates, `ExternalHyperlink`, DXA units, `Packer.toBlob`) applied in `src/lib/resume/export-docx.ts`.
- `vercel-react-best-practices` — Dynamic client-side `.docx` bundle splitting (`import("@/lib/resume/export-docx")`) so `docx` JSZip code stays out of initial page loads.
- `web-design-guidelines` — Semantic controls, `aria-pressed`, reduced-motion support, and print isolation.
- `emil-design-eng`, `animate`, `choreograph`, `animation-performance`, `improve-animations`, `review-animations`, `interrupt-ui` — Zero animations permitted inside exported/printed resume documents (`@media print`).
- `webapp-testing` — Chromium server verification across Desktop (`1440px`), Tablet (`768px`), and Mobile (`320px`, `390px`) plus real PDF extraction.

### Newly Discovered & Installed via `skills.sh`
- `jakubkrehel/skills@better-typography` (`C:\Users\vinay\.agents\skills\better-typography\SKILL.md`) — Applied paired serif/mono/sans discipline (`Source Serif 4`, `IBM Plex Mono`, `Space Grotesk`, `Inter`), `tabular-nums` alignment on dates/metrics, body weight >= 400 below 18px, and tracking caps.
- `paramchoudhary/resumeskills@resume-ats-optimizer` (`C:\Users\vinay\.agents\skills\resume-ats-optimizer\SKILL.md`) — Applied strict distinction between single-column ATS-first templates vs two-column visual layouts and separated parsing structure checks from job-keyword checks.
- **Unavailable / Not Installed:** `sebastian-software/effective-print-design` failed to install during repository fetch (unavailable/private) and was omitted.

---

## 2. Existing Template Audit Results (Baseline Phase 01 Freeze)

Baseline screenshots (`before-*.jpg`) and metrics (`baseline-metrics.json`) were captured before edits:
1. **`ClassicAtsTemplate` omitted data fields:** `end_date` was dropped whenever `start_date` was null (e.g., `"2020"` Education year vanished in `before-classic-ats.jpg`), `job.location`, `proj.start_date`/`end_date`/`live_url`, `cert` dates/credential IDs, and `social_links` were absent, and contact links rendered as static strings rather than clickable `<a href>` links.
2. **Six `StructuredTemplate` variants lacked distinct typographic identity:** `modern-professional`, `minimal`, `executive`, `technical`, `student`, and `creative` shared nearly identical purple styling (`--resume-accent: #4c237a`), skill pills (`executive`, `modern-professional`, `student`), and sans fonts.
3. **`creative` used an ink-heavy `#292038` dark banner header:** Poor grayscale/toner print ergonomics.
4. **Hardcoded A4-only paper sizing:** No US Letter (`8.5 × 11 in` / `816 × 1056px`) support in `Auto Fit`, templates, `@page`, or `LayoutControlsPanel`.
5. **No semantic `.docx` export and no post-export PDF extraction validator.**
6. **CSS shadow bug & ATS tracking bug caught during Phase 06 browser PDF QA:**
   - `.resume-flow` re-declared `--resume-accent: #4c237a;` on the child element of `<article>`, shadowing parent inline `--resume-accent` across all 6 `StructuredTemplate` templates.
   - `minimal` (`letter-spacing: 0.14em`) and `executive` (`font-variant-caps: all-small-caps; letter-spacing: 0.1em`) caused Chromium/PDF.js to extract section headings with intra-word spaces (`S U M M A R Y`, `W O R K  E X P E R I E N C E`, `E D U C AT I O N`). Fixed to `<= 0.075em` uppercase tracking.

---

## 3. Before-and-After Visual Artifacts

Stored locally outside the repository in conversation artifacts:
- Baseline (`before-*.jpg` + `baseline-metrics.json`): `template-upgrade-baseline/`
- Post-upgrade (`after-*.jpg` + `after-grayscale-check.jpg` + `after-us-letter.jpg` + `after-preview-dark-1440.jpg` + `after-preview-mobile-390.jpg` + `sample-*-a4.pdf` + `verification-metrics.json`): `template-upgrade-after/`

Key visual changes observed between baseline and after captures:
- `classic-ats`: `2020` graduation date now renders cleanly with `tabular-nums`, dates align right, clickable links, clean black hairline section rules.
- `creative`: Heavy `#292038` header block replaced with a crisp 5px `#312e81` left accent rule on white paper for grayscale print clarity.
- `executive`: True `Source Serif 4` serif typography, `#1e293b` double nameplate rule, clean comma-separated inline skill lines instead of rounded boxes, and solid PDF heading extraction.
- `technical`: `IBM Plex Mono` section headers + monospace dates/tags, `#0f4c5c` left accent rule, Skills prioritized near top.
- `modern-professional`: `#1e3a5f` navy accents, right-aligned stacked contact metadata in linear DOM order, inline skill prose.
- `minimal`: Graphite (`#18181b`) Swiss typography with borderless header and crisp light dividers.
- `student`: Slate (`#334155`) header rule placing Education and Projects immediately below Summary.
- `portfolio-v1`: Purple (`#4c237a`) geometric `Space Grotesk` + `Inter` two-column portfolio with full-height column rule and optional QR code.

---

## 4. Updated Template Architecture

1. **Separated Data, Typography, Layout & Print Geometry:**
   - Added `Source_Serif_4` (`--font-serif`) and `IBM_Plex_Mono` (`--font-mono`) in `src/app/layout.tsx`.
   - Shared `formatResumeDateRange` and `collectSafeResumeLinks` in `src/components/templates/formatters.ts` across all templates and `.docx` export.
   - Added `PaperSize = "a4" | "letter"` across `src/types/resume.ts`, `src/lib/ai/schemas.ts`, `src/lib/resume/document.ts`, `src/lib/resume/auto-fit.ts`, `src/components/templates/ResumeRenderer.tsx`, `src/app/globals.css`, `LayoutControlsPanel.tsx`, and `TemplatePreview.tsx`.
   - Dynamic `@page` rule injection (`syncPrintPageRule`) updates Chromium print dimensions dynamically between `A4 portrait` (`210 × 297 mm`) and `letter portrait` (`8.5 × 11 in`).
   - Added `supportedPaperSizes`, `category`, `atsTier` (`"ats-first"` vs `"two-column"`), `atsCompatibilityNote`, `limitations`, `recommendedFor`, `defaultTypeface`, and `defaultAccent` to `TEMPLATE_REGISTRY`.
   - Zero Tailwind viewport prefixes (`sm:`, `md:`, `lg:`, `xl:`, `2xl:`) inside any template sheet so proportions never collapse on mobile.

---

## 5. Files Created and Modified

### Created
- `src/lib/resume/export-docx.ts` — Semantic Word `.docx` generator (`buildResumeDocxDocument`, `exportResumeDocxBytes`, `downloadResumeDocx`).
- `src/lib/pdf/inspect-pdf.ts` — Independent `unpdf` PDF binary inspector (`inspectPdfBuffer`) extracting selectable chars, invisible text layers, image coverage, replacement glyphs, clickable URIs, page dimensions (`mm`), and multi-column coordinate overlap.
- `src/lib/resume/pdf-validator.ts` — Post-export validator (`validateExtractedResumePdf`) checking contact info, links, headings, work/project/education/skill/date fields, Unicode preservation, duplicate lines, and reading order.
- `src/app/api/validate-pdf/route.ts` — Authenticated (`verifyAuthenticatedRequest`), quota-guarded (`enforceQuota`), 4 MiB-capped multipart endpoint returning `PostExportValidationReport`.
- `tests/fixtures/resumes.ts` — 10 synthetic candidate fixtures (`fresher`, `softwareEngineer`, `experiencedProfessional`, `executive`, `academicResearcher`, `contentHeavy`, `minimal`, `missingOptional`, `unicodeSpecial`, `longUrlsAndText`).
- `tests/templates-and-export.test.ts` — Unit & integration coverage for templates, XSS/URL sanitization, paper sizes, `.docx` round-trip extraction, PDF validator, and score separation.

### Modified
- `package.json`, `package-lock.json` — Added `docx` dependency.
- `src/types/resume.ts`, `src/lib/ai/schemas.ts`, `src/lib/resume/document.ts` — Added `PaperSize` and `TemplateAtsTier`.
- `src/app/layout.tsx`, `src/app/globals.css` — Loaded `Source_Serif_4` & `IBM_Plex_Mono`; added Letter dimensions, grayscale preview toggle rule, two-column stretch cell separator, `@media print` Letter/A4 support, and 8 distinct template styles without `--resume-accent` shadowing or excessive heading tracking.
- `src/lib/resume/auto-fit.ts` — Parameterized Auto Fit solver (`PAPER_DIMENSIONS.a4` & `PAPER_DIMENSIONS.letter`) and split cert/achievement counts.
- `src/components/templates/formatters.ts`, `src/components/templates/registry.ts` — Added shared date/link helpers and explicit ATS/limitation metadata per template.
- `src/components/templates/ClassicAtsTemplate.tsx`, `src/components/templates/PortfolioV1Template.tsx`, `src/components/templates/StructuredTemplate.tsx` — Unified shared formatters, `data-paper`, distinct template rules, inline skills for editorial templates, clickable links.
- `src/components/templates/ResumeRenderer.tsx`, `src/components/templates/FitStatusBadge.tsx` — Parameterized paper width/height/break threshold & dynamic `@page` stylesheet sync.
- `src/components/resume/TemplatePreview.tsx`, `src/components/resumes/LayoutControlsPanel.tsx`, `src/components/resumes/ResumeStudio.tsx`, `src/components/navigation/EditorHeader.tsx`, `src/app/r/[slug]/page.tsx` — Added Paper Size selector, Grayscale Preview toggle, Template compatibility metadata panel, and `.docx` downloads (`Save sample .docx` / `Download Word (.docx)`).
- `src/lib/resume/analysis.ts`, `src/components/resumes/AtsScorePanel.tsx` — Strictly separated `Document Compatibility` (`Estimated parsing compatibility`) from `Job Description Relevance`, and added `"Inspect exported PDF"` workflow.

---

## 6. PDF & DOCX Export Improvements

- **PDF Export (`@media print` + `preferCSSPageSize`):**
  - Dynamic `<style id="rb-dynamic-page-rule">` switches `@page` between `A4 portrait` and `letter portrait` seamlessly.
  - All animations/transitions disabled in `@media print`; dark mode surfaces force crisp `#ffffff` paper and `#111827` base ink.
  - Extracted Chromium PDFs across all 8 templates verified `0` invisible characters, `0` image coverage (100% real vector text), `0` replacement glyphs (`\uFFFD`), exact `209.9 × 297 mm` (A4) and `215.9 × 279.4 mm` (US Letter) dimensions, and `1` page with zero trailing blank sheets.
- **DOCX Export (`src/lib/resume/export-docx.ts`):**
  - Single-column ATS-safe OOXML structure built dynamically on click (`Packer.toBlob`).
  - Uses native Word `Title` and `Heading1` styles, native `LevelFormat.BULLET` list config (no Unicode bullet strings), `TabStopType.RIGHT` right-aligned dates, clickable `ExternalHyperlink` nodes for email/portfolio/LinkedIn/GitHub/project URLs, and honors `A4` (`11906 × 16838 DXA`) vs `US Letter` (`12240 × 15840 DXA`) and margins.
  - Round-trip tested with `mammoth.extractRawText` and `mammoth.convertToHtml` confirming all candidate fields, headings, `mailto:` hyperlinks, and `<ul><li>` lists survive intact.

---

## 7. ATS Validation & Transparent Scoring Methodology

- **Post-Export Pipeline (`inspectPdfBuffer` -> `validateExtractedResumePdf`):**
  1. Accepts uploaded PDF (`<= 4 MiB`, `%PDF-` magic byte verified) in `POST /api/validate-pdf` with Firebase auth + quota rate limiting.
  2. Extracts per-page visible/invisible text lengths, image coverage, clickable URI annotations, coordinate bands (`hasParallelColumns`), and normalized reading order via `unpdf`.
  3. Compares extracted stream against structured `TailoredResumeContent` (name, email, phone, URLs, section headings, job titles/companies, projects, education, skills, dates, bullets, non-ASCII Unicode).
  4. Scores **Estimated parsing compatibility (0–100)** from Field Recovery (50), Reading Order (20), Hyperlink Integrity (15), and Text Integrity (15), outputting actionable `[ERROR] | [WARNING] | [INFO]` findings with Expected vs Extracted diffs and concrete fixes.
- **Separation of Concerns (`src/lib/resume/analysis.ts`):**
  - **Document Compatibility** inspects only visible section completeness, typography (`>= 10pt`), conciseness, and single-column vs two-column reading order. Verified by unit test: feeding an unrelated Cardiac Surgeon job description leaves a Software Engineer's Document Compatibility score unchanged.
  - **Job Description Relevance** evaluates keyword coverage and requirement-line matches strictly from truthful candidate resume text without fabricating terms.

---

## 8. Template-by-Template Browser PDF & Compatibility Results

Tested against Chromium `page.pdf({ preferCSSPageSize: true })` + `unpdf` on `/preview` (`SAMPLE_PORTFOLIO_RESUME`, both **A4** and **US Letter**):

| Template ID | Category | ATS Tier | Accent Resolved | A4 Size (`mm`) / Pages | US Letter Size (`mm`) / Pages | Missing Fields | Reading Order Clean |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `portfolio-v1` | Portfolio Two-Column | `two-column` | `#4c237a` | `209.9 × 297` / `1` | `215.9 × 279.4` / `1` | None (`0`) | Yes (Left -> Right DOM) |
| `classic-ats` | ATS-First Single Column | `ats-first` | `#0f172a` | `209.9 × 297` / `1` | `215.9 × 279.4` / `1` | None (`0`) | Yes |
| `modern-professional` | ATS-First Single Column | `ats-first` | `#1e3a5f` | `209.9 × 297` / `1` | `215.9 × 279.4` / `1` | None (`0`) | Yes |
| `minimal` | Editorial | `ats-first` | `#18181b` | `209.9 × 297` / `1` | `215.9 × 279.4` / `1` | None (`0`) | Yes (after tracking fix) |
| `executive` | Editorial | `ats-first` | `#1e293b` | `209.9 × 297` / `1` | `215.9 × 279.4` / `1` | None (`0`) | Yes (after tracking fix) |
| `technical` | ATS-First Single Column | `ats-first` | `#0f4c5c` | `209.9 × 297` / `1` | `215.9 × 279.4` / `1` | None (`0`) | Yes |
| `student` | ATS-First Single Column | `ats-first` | `#334155` | `209.9 × 297` / `1` | `215.9 × 279.4` / `1` | None (`0`) | Yes |
| `creative` | Portfolio Two-Column | `two-column` | `#312e81` | `209.9 × 297` / `1` | `215.9 × 279.4` / `1` | None (`0`) | Yes (Left -> Right DOM) |

---

## 9. Automated Test Results

- **`npx tsc --noEmit`**: Passed (`exit 0`).
- **`npm run lint`**: Passed (`0` errors, `0` warnings).
- **`npm test` (Vitest)**: **11 test files, 73 tests passed** (`tests/one-tap.test.ts`, `tests/portfolio-template.test.ts`, `tests/provider.test.ts`, `tests/production-upgrade.test.ts`, `tests/security-and-health.test.ts`, `tests/smart-auto-fit.test.ts`, `tests/ingestion.test.ts`, `tests/templates-and-export.test.ts`, `tests/header-navigation.test.ts`, `tests/onboarding-auth-flow.test.ts`, `tests/phase2.test.ts`).
- **`npm run build` (`Next.js 16.4.6` Turbopack)**: Passed cleanly (`exit 0`).
- **Chromium Browser & PDF QA Script (`next start -p 3100`)**:
  - `consoleErrors`: `0`, `pageErrors`: `0`.
  - `.docx` download verified (`modern-professional.docx`, `10,794` bytes, valid `PK\x03\x04` archive).
  - Horizontal overflow checks (`320px`, `390px`, `768px`, `1440px`) across `/`, `/preview`, `/sign-in`, `/help`: `0` overflow (`scrollWidth === innerWidth`).
  - Dark mode isolation: `html.dark` keeps `.resume-page-sheet` background strictly `rgb(255, 255, 255)`.
  - API endpoint checks: `GET /api/health` -> `200`; `POST /api/validate-pdf` (unauthenticated) -> `401`.
- **Full Authenticated E2E (`tests/e2e/workspace.spec.ts` / `tests/local/start.sh`)**: **Not run** in this local Windows pass because the full isolated harness requires Docker Postgres + Firebase Auth emulator (`tests/local/start.sh` targets Linux Docker bash). Public/marketing/preview flows and unauthenticated API gates were verified directly against `next start`.

---

## 10. Performance Comparison

- **Bundle Impact:** `export-docx.ts` (`docx` + `jszip`) is dynamically imported only on `.docx` download click so zero `.docx` bytes are shipped in the initial page payload. `unpdf` runs strictly on the server (`/api/validate-pdf` Node.js runtime).
- **Local Production Timing (`390×844`, 3 warm loads against `next start -p 3100`):**
  - `/` Landing: Median `domContentLoaded`: **`69 ms`**, Median `load`: **`198 ms`**.
  - `/preview?template=portfolio-v1` (all 8 templates & ResizeObserver Auto Fit): Median `domContentLoaded`: **`66 ms`**, Median `load`: **`220 ms`**.

---

## 11. Security & Accessibility Findings

- **XSS & Link Sanitization:** Verified across all 8 templates that `<script>` / `<img onerror=...>` payloads are entity-escaped by React and `javascript:` / `data:` URLs are stripped by `safeResumeUrl` (no unsafe `href` emitted in rendered HTML or `.docx` links).
- **PDF Validation Resource Caps & Auth:** `POST /api/validate-pdf` verifies Firebase ID token (`401` when unauthenticated), enforces quota (`enforceQuota`), bounds multipart payloads (`IMPORT_BODY_LIMIT`), enforces `4 MiB` max file size and `%PDF-` magic bytes, and processes buffers in memory with no external data transfer.
- **Secret Hygiene:** Searched `.next/static/` for `SUPABASE_SERVICE_ROLE_KEY`, `FIREBASE_ADMIN_PRIVATE_KEY`, `GEMINI_API_KEY`, `GROQ_API_KEY`, `HEALTH_CHECK_SECRET`, `RATE_LIMIT_SECRET` — **0 matches**.
- **Dependency Audit (`npm audit --audit-level=high`):** **0 vulnerabilities**.
- **Accessibility:** Semantic buttons/menus (`aria-pressed`, `role="status"` on `FitStatusBadge`, `focus-visible` outlines, keyboard Tab navigation verified in Chromium), light/dark theme contrast maintained on all controls.

---

## 12. Remaining Issues & Honest Limitations

1. **Authenticated E2E & In-Editor Live Inspection Flow:** `tests/e2e/workspace.spec.ts` (which signs in via Firebase Auth Emulator + ephemeral Postgres Docker container and exercises `/resumes/[id]` Studio Editor, `"Inspect Exported PDF"` upload inside `AtsScorePanel`, and `/r/[slug]` sharing) was **not executed** on this Windows host without starting Docker/Firebase Emulator.
2. **Real-World Commercial ATS Heuristic Variance:** Even when single-column templates achieve `100%` linear field recovery in `unpdf` / `PDF.js`, proprietary third-party ATS products (Workday, Taleo, Greenhouse, iCims, Lever) apply distinct undocumented parsers; compatibility percentages represent **"Estimated parsing compatibility"** only and cannot guarantee passing every commercial parser.
3. **Two-Column Template Caution:** `portfolio-v1` and `creative` preserve logical Left-Column -> Right-Column DOM order, and `inspectPdfBuffer` accurately flags parallel horizontal text bands (`hasParallelColumns: true`). Older Y-coordinate-only parsers may interleave left/right lines, so strict ATS portals should use `classic-ats`, `modern-professional`, `minimal`, `executive`, `technical`, or `student`.
4. **Hyperlink Annotation Verification Scope:** In Playwright headless print against `/preview` (`SAMPLE_PORTFOLIO_RESUME`, which sets `portfolio_url: null`, `linkedin_url: null`, `github_url: null`), `linksFound` was `0`; live external `<a href>` annotations were verified statically across all 8 templates and dynamically inside `.docx` (`mailto:` and project/social links) and `validateExtractedResumePdf` unit fixtures.
