# ATS Compatibility, Template & PDF Export Report

## 1. Canonical Portfolio Classic Template (`"classic"`)

- **Registry & Legacy Migration (`src/components/templates/registry.ts`):** Confirmed `"classic"` (`Portfolio Classic A4`) is the sole active template (`ACTIVE_TEMPLATE_IDS = ["classic"]`), legacy 8 templates are preserved read-only under `src/components/templates/legacy/`, and all legacy IDs safely resolve via `resolveActiveTemplateId` without losing saved resume data (`tests/portfolio-template.test.ts`).
- **Two-Column Portfolio Integrity:** 63/37 CSS Grid maintains logical DOM reading order (`Left Column` -> `Right Column`), zero viewport responsive collapse (`sm:`/`md:`/`lg:` absent inside templates), QR code links when contact URL permits, dotted link underlines, and section hide/reorder controls across all 12 Career Profile sections (`tests/templates-and-export.test.ts`).

## 2. Smart Auto Fit Engine (`src/lib/resume/auto-fit.ts` & `ResumeRenderer.tsx`)

- **Binary-Search Solver (`solveSmartAutoFit`):** Executes up to `10` bounded synchronous measurement passes inside `useLayoutEffect` (after `document.fonts.ready`), balancing `--rb-font-scale`, `--rb-line-height`, padding margins, column gaps, and entry gaps (`t in [-1.0, +1.0]`).
- **Tested Fixture Fit Outcomes:**
  - Sample portfolio resume (`/preview`): `Smart Auto Fit` reports **`1 Page · Auto-Fitted (95% fill)`** at `794 x 1122 px` (`A4`), switching cleanly to `Compact Fit` (`58% fill` underfill honesty — never fabricates content or falsely claims full fit), `US Letter` (`814 x 1053 px`), and `Grayscale` preview.
  - Underfilled, sparse, overflow, and genuine 2+/multi-page fixtures verified in `tests/smart-auto-fit.test.ts` (`11` tests) with page-break guides suppressed cleanly on single-page renders (`pageCount === 1`).

## 3. Selectable-Text PDF & Editable `.docx` Export Verification (`CYCLE_001` & `CYCLE_003`)

- **Chromium Production PDF Exports Inspected via `unpdf` (`pdfjs-dist`):**
  - **Light A4 (`preview-cycle1.pdf`):** `1` page, `209.9 x 297.0 mm` (`a4`), `787` visible selectable chars, `0` invisible chars, `0` replacement chars.
  - **Dark Mode `@media print` A4 (`preview-dark-a4-cycle3.pdf`):** `@media print` forced `rgb(255, 255, 255)` white paper on `body` & `.resume-page-sheet`, `1` page, `209.9 x 297.0 mm` (`a4`), `787` visible chars, `0` invisible chars, UI chrome hidden cleanly.
  - **US Letter + Compact Fit (`preview-letter-compact-cycle3.pdf`):** `1` page, `215.9 x 279.4 mm` (`letter`), `787` visible chars, `0` invisible chars; interactive `Reset` restores `"a4"`.
  - **Multi-Page (`2` Pages) + Unicode + Long URL (`preview-multipage-cycle3.pdf`):** `2` pages (`861` p1 + `1,212` p2 = `2,073` visible chars), `209.9 x 297.0 mm`, `0` invisible chars, `multiOverflow: 0`, `longUrlExtracted: true`, Unicode diacritics (`ZOË MÜLLER-ŁUKASZEWSKI`, `Zürich · São Paulo`) intact.
- **DOCX Export (`src/lib/resume/export-docx.ts` & `/preview` download test):** Downloaded valid `classic.docx`; Vitest `mammoth` OOXML verification (`tests/templates-and-export.test.ts`) confirmed preserved headings, bullets, clickable external URLs, dates, and Unicode characters.
- **Deterministic ATS Analyzer (`src/lib/resume/analysis.ts`):** Computes explainable completeness, format, readability, and JD keyword match metrics cleanly without invented scores; `onSwitchToDesign` shortcut now wired (`RB-UX-002`).
