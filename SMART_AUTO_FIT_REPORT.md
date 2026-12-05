# Smart A4 Auto Fit Engine Report

Branch: `feat/smart-a4-auto-fit` (stacked cleanly atop `feat/unified-header-navigation`)  
Verification Status: **Passed (`typecheck`, `eslint`, `vitest`, `next build`, `npm audit`, Playwright E2E across 8 templates & 4 Chromium/unpdf A4 PDF exports)**

---

## 1. Root Causes Identified in Prior Auto Fit

1. **Template & Layout Gating:** `ResumeRenderer.tsx` bypassed `auto-fit.ts` whenever `content.layout` was truthy or whenever any of the 6 `StructuredTemplate` templates (`modern-professional`, `minimal`, `executive`, `technical`, `student`, `creative`) were active.
2. **Insufficient Typographic & Column Expansion:** `auto-fit.ts` previously capped expansion around `~10.1pt` with oversized `1.80` line-height and lacked independent 2-column vertical gap balancing (`--rb-col1-gap` / `--rb-col2-gap`).
3. **Screen vs. Print/PDF Parity Divergence:** `globals.css` overrode `.resume-container[data-spacing="auto"]` top/bottom padding during print and used differing single- vs. multi-page `@page` box budgets.
4. **Database `spacing_mode` Fallback Override:** On Supabase schemas prior to migration `002_auto_spacing_mode.sql`, `withSpacingModeFallback` persisted `"standard"` instead of `"auto"`. `useResumeDraft` overwrote `draft.spacing_mode` with `"standard"` on save responses, and public `/r/[slug]` pages had no server-persisted mode signal when falling back to `"standard"`.

---

## 2. Smart A4 Auto Fit Engine & Design Architecture

### Core Solver (`src/lib/resume/auto-fit.ts`)

- Preserves exact A4 CSS canvas geometry at 96 DPI: **`794px × 1123px` (`210mm × 297mm`)** with a safe 1-page print ceiling of **`1116px`** (`A4_SAFE_SINGLE_MAX_PX`) so Chromium does not emit a trailing blank page.
- Evaluates three layout modes via `solveSmartAutoFit(el, options)`:
  - **`Smart Auto Fit` (`spacing_mode: "auto"`)**: Starts from readable baseline (`10.5pt` body, `1.06` heading scale, `1.42` line-height, `14mm` top/bottom and `15mm` side margins, `15px` section gap, `10px` entry gap, `4px` paragraph gap). For underfilled resumes, expands smoothly up to `11.8pt` body font, `1.14` heading scale, `1.54` line-height, `19mm` top/bottom margins (`18mm` sides), `26px` section gap, `16px` entry gap, and `7px` paragraph gap — without artificially stretching truly sparse resumes. For slight 1-page overflows, compresses safely down to `9.8pt` / `1.28` / `12mm` margins / `10px` section gap; beyond that floor, resets to readable multi-page typography (`10.5pt`) and flows naturally onto additional A4 pages (`data-multipage="true"`).
  - **`Compact Fit` (`spacing_mode: "compact"`)**: Prioritizes minimizing page count down to compact bounds (`9.6pt`, `1.24`, `10mm`).
  - **`Manual` (`spacing_mode: "standard" | "relaxed"`)**: Applies user slider values directly (`font_size`, `heading_scale`, `line_height`, `margin_mm`, `section_gap`, `entry_gap`, `paragraph_gap`) while still detecting multi-page height, horizontal clipping, or missing content.
- **2-Column Balance (`balanceTwoColumns`)**: Independently distributes remaining vertical space into `--rb-col1-gap` and `--rb-col2-gap` on 2-column layouts (`[data-rb-col="left"]`, `[data-rb-col="right"]`) with `items-start` grid alignment so shorter columns expand cleanly rather than leaving lopsided whitespace.

### All 8 Templates, Print CSS & Live Status Indicator

- **Unified Token Consumption:** `PortfolioV1Template.tsx`, `ClassicAtsTemplate.tsx`, `StructuredTemplate.tsx`, and `src/app/globals.css` consume `--rb-body-size`, `--rb-heading-scale`, `--rb-line-height`, `--rb-pad-*`, `--rb-header-pad`, `--rb-section-gap`, `--rb-heading-gap`, `--rb-item-gap`, `--rb-bullet-gap`, `--rb-col-gap`, `--rb-col1-gap`, and `--rb-col2-gap`, alongside `[overflow-wrap:anywhere]`, `hidden_sections`, `accent_color`, and `[data-typeface="serif|mono"]`.
- **Zoom Invariance (`ResumeRenderer.tsx`):** Responsive mobile scaling uses `transform: scale3d(...)` strictly on `.resume-paper-layer` outside `.resume-container`, while layout calculations observe `stageRef` width cleanly and debounce typing edits by `85ms`. Multi-page previews show subtle non-printing `"Page N begins"` visual guides (`@media print` uses `210mm 296.5mm` for single-page and `@page resume-multipage { size: A4; margin: 12mm 0; }` for multi-page `.resume-entry-block` flow with `break-inside: avoid-page`).
- **Live Fit Indicator (`FitStatusBadge.tsx`):** Displays `Optimized for one A4 page · X% fill · Ypt`, `Underfilled page`, `Fits two A4 pages · Nmm`, `Fits N A4 pages · Mmm`, `Optimizing layout`, or `Content overflow`.
- **Layout Controls (`LayoutControlsPanel.tsx`):** Integrated into Studio (`ResumeStudio.tsx`), `EditorHeader.tsx` Design popover, and `TemplatePreview.tsx` with `Smart Auto Fit | Compact Fit | Manual` mode switcher, `Reset` (preserving `section_order` and `hidden_sections`), auto-tuned metric summary + `Customize`, and 7 manual sliders.
- **Lossless Fit Mode Persistence:** Added optional `fit_mode?: "smart" | "compact" | "manual"` to `ResumeLayout` (`src/types/resume.ts`, `ResumeLayoutSchema`, `syncContentFitMode` in `src/lib/supabase/spacing-fallback.ts`) and wired `resolveEffectiveSpacing` / `resolveEffectiveSpacingMode` through `useResumeDraft.ts`, `ResumeStudio.tsx`, `EditorHeader.tsx`, `/api/resumes`, `/api/resumes/[id]`, `/api/tailor`, `base-resume.ts`, and `src/app/r/[slug]/page.tsx`.

---

## 3. Verification Results

### Static Analysis, Unit Tests, Production Build & Audit (`task-3656`)

| Check | Scope | Result |
| --- | --- | --- |
| `npm run typecheck` | `next typegen && tsc --noEmit` | Passed (0 errors) |
| `npm run lint` | `eslint` across workspace | Passed (0 errors, 0 warnings) |
| `npm test` | `vitest run` (`7` test files, `46` tests including `tests/smart-auto-fit.test.ts` and `tests/phase2.test.ts`) | **46 passed (46)** |
| `npm run build` | `next build` (`28` routes) | Passed (0 errors) |
| `npm audit --audit-level=high` | Production dependency audit | Passed (**0 vulnerabilities**) |

### All-8 Template Matrix on `/preview` (`1440×900` Desktop vs. `390×844` Mobile)

All 8 templates rendered with zero horizontal clipping (`clipped: false`, `outerOverflow: false`) and identical internal typography metrics across desktop and mobile viewports (`desktopBodyPt === mobileBodyPt` and `desktopNaturalPx === mobileNaturalPx` on every template):

| Template ID | Natural Height | Fill % | Body Size | Desktop & Mobile Parity | Fit Status Label |
| --- | --- | --- | --- | --- | --- |
| `portfolio-v1` | `1023px` | `91%` | `11.8pt` | Exact match | `Optimized for one A4 page · 91% fill · 11.8pt` |
| `classic-ats` | `926px` | `82%` | `11.8pt` | Exact match | `Optimized for one A4 page · 82% fill · 11.8pt` |
| `modern-professional` | `1039px` | `93%` | `11.8pt` | Exact match | `Optimized for one A4 page · 93% fill · 11.8pt` |
| `minimal` | `1070px` | `95%` | `11.8pt` | Exact match | `Optimized for one A4 page · 95% fill · 11.8pt` |
| `executive` | `1031px` | `92%` | `11.8pt` | Exact match | `Optimized for one A4 page · 92% fill · 11.8pt` |
| `technical` | `1025px` | `91%` | `11.8pt` | Exact match | `Optimized for one A4 page · 91% fill · 11.8pt` |
| `student` | `1106px` | `98%` | `11.8pt` | Exact match | `Optimized for one A4 page · 98% fill · 11.8pt` |
| `creative` | `876px` | `78%` | `11.8pt` | Exact match | `Optimized for one A4 page · 78% fill · 11.8pt` |

### End-to-End Studio, Public Share & Mode Persistence (`task-3664`, `FAILURES: []`)

- **Underfilled Portfolio Resume (Before vs. After `Reset` + Full Reload):**
  - Before (`Manual 9.4pt / 9mm`): `707px` height, `63%` fill, `leftColHeight: 504px`, `rightColHeight: 540px`, status `Underfilled page · 63% fill · 9.4pt`.
  - After (`Smart Auto Fit` persisted & reloaded): **`1093px` height, `97%` fill**, `11.62pt` body font, `18.3mm` top margin, `1.523` line-height, balanced gaps (`col1Gap: 24px`, `col2Gap: 34px`, `leftColHeight: 843px`, `rightColHeight: 819px`), status **`Optimized for one A4 page · 97% fill · 11.62pt`**.
  - Mobile `390×844` zoom invariance: `11.62pt`, `1093px`, `97%` fill (identical to `1440×900`).
  - Public `/r/[slug]` parity: `11.62pt`, `1093px`, `97%` fill (**0px delta** vs. Studio editor).
- **Very Short Sparse Resume (`classic-ats`):** Capped safely at `11.8pt` / `19mm` / `1.54` (`432px`, `38%` fill) with status `Underfilled page · 38% fill · 11.8pt` (no artificial stretching).
- **Slightly Overflowing Resume (`modern-professional`):** Compressed safely to `9.99pt` / `12.5mm` / `1.318` / `11px` gap -> **`1116px` (`99%` fill)**, fitting cleanly on 1 A4 page (`Optimized for one A4 page · 99% fill · 9.99pt`).
- **2-Page Resume (`modern-professional`):** Restored comfortable `10.5pt` / `13mm` / `1.42`, flowed cleanly across 2 pages (`1906px`, `data-multipage="true"`, status `Fits two A4 pages · 504mm`).
- **Long Multi-Page Resume (`modern-professional`):** Restored `10.5pt` / `13mm` / `1.42`, flowed cleanly across 3 pages (`2579px`, status `Fits 3 A4 pages · 682mm`).
- **Hidden Section & Long Uninterrupted URL (`creative`):** `HIDDEN_CERT_MARKER_DO_NOT_SHOW` absent from rendered DOM, long unbroken URL wrapped cleanly (`scrollWidth === 794`, `clipped: false`, `88%` fill, `11.8pt`).
- **Mode Toggling & Reload Persistence:** Switched to `Compact Fit` (`9.94pt`, `12.2mm`, `54%` fill on compact test shape, `aria-pressed="true"` persisted across page reload), then switched to `Manual` (`11.5pt`) and persisted across reload (`bodyPtAfterManualReload: "11.5pt"`).

### Chromium A4 PDF Exports Verified via `unpdf`

| Export File | Page Count | Dimensions (mm) | Extracted Chars | Missing Expected Text |
| --- | --- | --- | --- | --- |
| `docs/autofit-review/smart-autofit-1page.pdf` | `1` | `209.9 × 297` (A4) | `1584` | `0` (`[]`) |
| `docs/autofit-review/public-shared-1page.pdf` | `1` | `209.9 × 297` (A4) | `1584` | `0` (`[]`) |
| `docs/autofit-review/smart-autofit-2page.pdf` | `2` | `209.9 × 297` (A4) | `3662` | `0` (`[]`) |
| `docs/autofit-review/smart-autofit-multipage.pdf` | `3` | `209.9 × 297` (A4) | `5320` | `0` (`[]`) |

---

## 4. Visual Verification Index & Environment Hygiene

- **Screenshots captured (`docs/autofit-review/`):**
  - `before-underfilled-1440.jpg`, `before-underfilled-fullsheet-1440.jpg`
  - `after-underfilled-1440.jpg`, `after-underfilled-fullsheet-1440.jpg`, `after-underfilled-mobile-390.jpg`
  - `after-public-underfilled-1440.jpg`, `after-sparse-classic-1440.jpg`, `after-slight-overflow-1440.jpg`
  - `after-twopage-1440.jpg`, `after-multipage-1440.jpg`, `after-creative-hidden-url-1440.jpg`, `after-compact-creative-1440.jpg`
- **Skills Activated / Reference Notes:** Applied repository workflow standards alongside loaded skills `pdf-official` (Chromium PDF generation and text/geometry verification via `unpdf`) and `react-component-performance` (ref-stabilized callbacks, layout-effect staging, and zero-cascade `ResizeObserver` scaling).
- **Cleanup:** Temporary preview server stopped (port `3100` free, zero running background tasks) and zero QA test accounts remain in Firebase Auth (`REMAINING_AUTH: 0`) or Supabase Postgres (`REMAINING_PROFILES: 0`).
