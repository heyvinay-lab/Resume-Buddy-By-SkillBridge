# Resume Buddy by SkillBridge — V1 Production Stabilization Root-Cause Report

**Phase:** `04 ROOT CAUSE ANALYSIS` (Pre-Implementation Evidence Lock)  
**Target System:** Resume Buddy (`Dashboard`, `Resume Studio`, `Mobile Studio`, `ATS & Job Match Engine`, `AI Tailoring Engine`, `Smart Auto-Fit & Pagination`, `Vector PDF Export`, `API / DB Persistence`)  
**Verification Method:** Live code inspection + headless Chromium baseline reproduction on `http://localhost:3000` (`1440×900` Desktop & `390×844` Mobile).

---

## 1. Skill Activation & Engineering Mapping

Verified installed skills inspected before implementation:
- `systematic-debugging` — Root-cause hypothesis formulation, live browser & code reproduction prior to code modifications.
- `verification-before-completion` — Strict evidence-after-final-edit gate; zero unverified completion claims.
- `supabase-postgres-best-practices` — Projection discipline, server-side ownership checks, zero unapproved destructive migrations, strict public-share redaction.
- `mobile-design` — Touch target floor (`>= 44px`), single-row mobile app bar, bottom thumb navigation (`>= 56px` + safe area), `>= 16px` mobile input text size, gesture-friendly document viewport.
- `nextjs-best-practices` — Server/client boundary discipline, `cache: "no-store"` private API semantics, isolated per-user cache clearing.
- `frontend-design` — Calm studio aesthetic matching existing warm neutral surfaces (`canvas`/`surface`/`border`) and mint brand identity (`#34D399`), zero decorative clutter.
- `react-patterns` — Single-source derived state, custom hook separation, deterministic memoized calculation boundaries.
- `test-driven-development` — Write/update deterministic unit, integration, Playwright E2E, responsive, and vector PDF tests covering every defect.

*(Note: Standalone external skills not present in local `.agents/skills` such as separate Lighthouse or multi-browser WebKit/Firefox packages are noted where unavailable; Chromium headless verification + Playwright + `inspectPdfBuffer` + `validateExtractedResumePdf` are used natively.)*

---

## 2. Executive Summary of Reproduced Production Defects

Live baseline capture (`baseline-metrics.json`, screenshots in artifacts directory `stabilization-before/`) reproduced the exact contradictory behavior reported in production:

1. **Dashboard vs Studio Score Contradiction:** On `/dashboard` (`1440×900`), the tailored resume card displays **`40/100 ATS`**. Opening that exact same resume in `/resumes/[id]` shows **`ATS 100/100`** on the Studio tab pill.
2. **Simultaneous Self-Contradicting ATS Panel:** Inside `/resumes/[id]` → `ATS` tab, the header prints eyebrow **`ESTIMATED PARSING COMPATIBILITY`** directly above heading **`Estimated job match`** with badge **`100/100`**, while directly underneath in the same scroll panel **`Job description relevance`** displays **`2/100`** (`Original: 2/100`).
3. **Desktop vs Mobile Layout Measurement & Overflow Drift:** Measurement runs inside `.resume-paper-layer` *under active CSS `transform: scale3d(...)`* (`0.964736` on `1440px` Desktop vs `0.418136` on `390px` Mobile), magnifying subpixel rounding errors (`rectH / activeScale` by `~2.39×` on mobile) and subpixel font scaling differences across viewports. Furthermore, when Mobile opens on the `Edit` tab, the preview container is `hidden` (`clientWidth === 0`), so layout fitting and overflow diagnostics fail to run until the user taps `Preview`.
4. **Desktop-Compressed Mobile Studio UI:** On `390×844`:
   - `EditorHeader` wraps onto 2 rows (`104px` height instead of `56–64px`).
   - All 5 Studio tabs (`Edit | Design | AI Edits | Preview | ATS 100/100`) crowd a top pill bar immediately below the header (`y ≈ 116px`), consuming ~168px before any form field begins.
   - Switching to `Preview` stacks header + tabs + toolbar + nested padding so the resume sheet doesn't even start until **`y = 297px`** (~35% of screen height lost to chrome), hides the Fullscreen button (`hidden lg:inline-flex`), and lacks mobile pinch/double-tap/fit-width/page-step controls.
   - `ResumeFields` renders inputs with `text-sm` (**`14px`** computed font size), causing iOS/mobile browser auto-zoom on focus.

---

## 3. Detailed Root-Cause Inventory

### RC-01 [P0 Critical] — Dashboard vs Studio Score Divergence & Stale Persisted Scores

- **Affected Functionality:** `/dashboard` resume card ATS badge, `/resumes/[id]` ATS tab badge, database save/tailor score persistence.
- **Files & Responsible Functions:**
  - `src/components/resumes/ResumeDashboard.tsx` (`resolveResumeAtsScore`, lines 197–217)
  - `src/components/resumes/ResumeStudio.tsx` (`atsScore` memo, lines 240–246)
  - `src/components/resumes/AtsScorePanel.tsx` (`analysis`, lines 45–54)
  - `src/app/api/resumes/route.ts` (`SUMMARY_SELECT` / `GET ?view=summary`, lines 25–47, 213–284)
  - `src/app/api/resumes/[id]/route.ts` (`PATCH` handler — saves edits without recomputing/storing score or analysis snapshot)
  - `src/components/resumes/useResumeDraft.ts` (`syncCaches`, lines 72–100)
- **Reproduction Steps:**
  1. Tailor or create a resume whose persisted DB `ats_score_after` was saved as `40` (either from combined `docPoints + jobPoints` legacy weighting or before user edits).
  2. Load `/dashboard`: `resolveResumeAtsScore()` checks `if (typeof resume.ats_score_after === "number") return resume.ats_score_after;` (`40`), ignoring current content completeness and bypassing `analyzeResume`.
  3. Open `/resumes/[id]`: `ResumeStudio.tsx` ignores `resume.ats_score_after` completely and computes `analyzeResume(...).documentCompatibility.estimatedCompatibility` (`100`).
  4. Edit any bullet/section in Studio and wait for autosave: `PATCH /api/resumes/[id]` increments `revision` without updating `ats_score_after` or any analysis snapshot. Returning to `/dashboard` still renders stale `40/100 ATS`.
- **Confirmed Root Cause:** Two completely different metrics (`tailor/db ats_score_after` combined heuristic vs runtime `documentCompatibility.estimatedCompatibility`) are rendered under generic "ATS" labels, AND `GET /api/resumes?view=summary` neither selects `job_description` nor returns a versioned `ResumeAnalysis` snapshot, while `PATCH /api/resumes/[id]` never refreshes/persists updated analysis state.
- **Recommended Fix:** Introduce a single canonical shared engine (`src/lib/resume/analysis-engine.ts`) producing a versioned `ResumeAnalysis` snapshot (`contentFingerprint`, `jobDescriptionFingerprint`, `analysisEngineVersion`, `templateVersion`, `resumeVersion`, `atsCompatibility`, `resumeQuality`, `jobMatch`, `eligibility`, `documentHealth`). Persist `analysis_snapshot` inside `tailored_content` (stripped automatically on `/r/[slug]` public views via `projectPublication()`), project it in `GET /api/resumes?view=summary`, and keep `ats_score_after` synchronized deterministically on create, edit, and tailor without destructive DB schema migrations.

---

### RC-02 [P0 Critical] — Contradictory ATS Panel Labels & Flawed Combined Scoring Rubric

- **Affected Functionality:** Studio `ATS` tab, tailoring score clarity, job suitability reporting.
- **Files & Responsible Functions:**
  - `src/components/resumes/AtsScorePanel.tsx` (lines 161–177, 291–315)
  - `src/lib/resume/analysis.ts` (`analyzeResume`, lines 83–248)
  - `src/features/tailoring/services/evidenceMatcher.ts` (lines 780–910)
- **Reproduction Steps:**
  1. Open `/resumes/[id]` for a CS resume targeted at `"US Inbound Voice BPO Executive"`.
  2. Click the `ATS` tab.
  3. Top card displays eyebrow `ESTIMATED PARSING COMPATIBILITY`, main heading `Estimated job match`, and badge `100/100`.
  4. Directly below it, `CANDIDATE SUITABILITY (TRUTHFUL EVIDENCE)` → `Job description relevance` shows `2/100`.
- **Confirmed Root Cause:**
  1. `AtsScorePanel.tsx:167` conditionally renders the heading `"Estimated job match"` whenever `analysis.hasJob === true`, while binding its numeric score badge to `documentCompatibility.estimatedCompatibility` (`100/100`, formatting/completeness) instead of `jobRelevance.score` (`2/100`).
  2. `src/lib/resume/analysis.ts` merges document parsing checks (40 pts) + keyword matching (60 pts) into one ambiguous `score` (`0..100`) and lacks separate explicit rubrics for **ATS Compatibility (100 pt)**, **Resume Quality (100 pt student-fair)**, **Job Match (`null` when no JD, 100 pt weighted when JD exists)**, **Eligibility (5 clear statuses)**, and **Document Health** (real layout/overflow/PDF state).
- **Recommended Fix:** Separate the 5 dimensions cleanly in code and UI:
  - **ATS Compatibility (0–100):** Contact & Structure (25) + Selectable Text & Formatting Integrity (20) + Layout & Pagination Safety (15) + Section & Chronology Clarity (10) + Link & QR Integrity (10) + Keyword & Skill Extraction Readability (10) + Content Parseability (10).
  - **Resume Quality (0–100):** Student/fresher-fair rubric measuring completeness, clarity, specificity, skills presentation, and brevity.
  - **Job Match (`0–100 | null`):** Strictly `null` when no JD exists (never `0/100`); weighted `30` Mandatory + `25` Preferred + `15` Domain + `15` Experience + `10` Keyword + `5` Education/Credibility when JD exists, capped transparently when mandatory requirements are missing.
  - **Eligibility:** Explicit status (`Likely eligible`, `Potentially eligible — transferable strengths`, `Needs confirmation`, `Low fit — missing mandatory requirements`, `Not evaluated`).
  - **Document Health:** Real paper size, page count, overflow line count, clipping/overlap risk, blank-page risk, typography/margins, and verified PDF export status.

---

### RC-03 [P0 Critical] — Desktop vs Mobile Overflow Divergence & Hidden-Tab Blindness

- **Affected Functionality:** `Auto Fit`, page-count detection, `"Overflows Page 1 by ~N lines"`, multi-page pagination, mobile preview consistency.
- **Files & Responsible Functions:**
  - `src/components/templates/ResumeRenderer.tsx` (`runSolveAndPaginate`, lines 198–260, `.resume-paper-layer` scaling lines 471–505)
  - `src/lib/resume/auto-fit.ts` (`measureDomState`, lines 398–485; `measureColumnHeight`, lines 386–396)
  - `src/lib/resume/pagination.ts` (`unscaledRectHeight`, lines 300–308; `paginateFromMeasureDom`, lines 370–405)
  - `src/components/resumes/ResumeStudio.tsx` (`hidden` preview container on `< lg` tabs, lines 555–560)
- **Reproduction Steps:**
  1. Open a resume in Desktop `1440×900` (`scale3d(0.964736)`) vs Mobile `390×844` (`scale3d(0.418136)`).
  2. In Desktop Edit mode, Preview mounts visibly; in Mobile Edit mode (`390×844`), Preview is `display: none` (`hidden`), leaving `stage.clientWidth === 0` (`hasSolvedVisibleRef = false`) so layout/overflow fails to calculate until opening Preview.
  3. Inside `ResumeRenderer.tsx:200`, `.resume-page-sheet` is measured *inside* `.resume-paper-layer` while `transform: scale3d(0.418, 0.418, 1)` is active. `measureColumnHeight` and `unscaledRectHeight` divide fractional CSS-transformed DOM rects (`rectH / 0.4181`), magnifying Chromium subpixel rounding and scaled glyph hinting differences (`~2.39×` amplification on mobile), shifting line counts (`~15` vs `~18` lines) near boundary densities.
- **Confirmed Root Cause:** Layout solving and pagination measurement depend on the responsive preview wrapper's CSS `transform: scale3d(...)` and visibility state instead of measuring inside an unscaled, viewport-independent canonical `1:1` DOM surface (`width: 794px` for A4 / `816px` for Letter, `transform: none`) after `document.fonts.ready`.
- **Recommended Fix:** Render and measure inside a dedicated canonical off-scale/unscaled `1:1` measurement container (`transform: none !important`, exact `794px`/`816px` width, never `display: none` — offscreen `visibility: hidden; position: fixed; left: -99999px` only for headless measurement when preview panel is hidden on mobile, or shared canonical layer decoupled from zoom scale), await `document.fonts.ready`, compute deterministic `fitMetrics` + `pagePlans` **once per structural/content/paper change**, and apply CSS preview zoom strictly as a visual transform after measurement. Zero recalculation on viewport resize alone or zoom changes!

---

### RC-04 [P0 Critical] — Mobile Studio Layout Crowding, Input Auto-Zoom & Missing Touch/Preview Controls

- **Affected Functionality:** `/resumes/[id]` on mobile viewports (`320px–639px`) and narrow tablets (`640px–1023px`).
- **Files & Responsible Functions:**
  - `src/components/navigation/EditorHeader.tsx` (mobile two-row wrapping lines 168–266)
  - `src/components/resumes/ResumeStudio.tsx` (top tab switcher lines 444–488, hidden fullscreen button line 620, nested chrome padding lines 555–640)
  - `src/components/resumes/ResumeFields.tsx` (`inputClass` `text-sm` = `14px`, line 29)
- **Live Baseline Evidence:**
  - `mobileEditMeasurements.headerHeight`: **`104px`** (wraps title/status to row 2).
  - `mobilePreviewMeasurements.sheetRect.top`: **`297px`** before resume starts (`35%` of `844px` height).
  - `mobileEditMeasurements.inputFontSize`: **`14px`** (causes iOS Safari input focus zoom).
  - `Fullscreen` control hidden (`hidden lg:inline-flex`), no touch swipe/pinch-to-zoom, no double-tap zoom toggle, no Fit-Width vs Fit-Page toggle on mobile toolbar, no fixed safe-area bottom nav bar.
- **Confirmed Root Cause:** Mobile view reuses desktop header controls with responsive flex wrapping and places the Studio switcher at the top instead of adopting a dedicated mobile shell (compact `56–64px` single-row app bar, fixed bottom thumb navigation with `>=44px` targets, full-bleed preview canvas with pan/pinch/double-tap/fit toggles, and `text-base sm:text-sm` `16px` mobile inputs).
- **Recommended Fix:** Implement responsive Mobile Studio shell for `< lg`:
  - **Compact single-row header (`56–64px`):** Back, truncated title + compact save dot/tooltip, primary `PDF` button, and `•••` overflow menu (Undo, Redo, Share, Duplicate, DOCX, Theme, Account/Help).
  - **Fixed bottom navigation (`56px + env(safe-area-inset-bottom)`):** `Edit | Design | AI | ATS | Preview` (`>=44px` hit areas, mint active indicator, auto-hides cleanly when virtual keyboard opens or keeps form scrolling unobstructed with per-tab scroll restoration).
  - **Dedicated Mobile Preview Canvas:** Compact single-row floating/top bar (`Fit Width`, `Fit Page`, `- / 100% / +`, `Fullscreen`, Page `1/N` prev/next when multi-page), full bleed background, pinch/double-tap/pan support without blocking native browser accessibility zoom.
  - **Mobile Form Typography:** `text-base sm:text-sm` (`16px` on `<640px`) across `input`, `textarea`, and `select` elements in Studio/ATS/AI panels.

---

### RC-05 [P1 High] — Missing Selective Invalidation, Patch Synchronization & Session Isolation Guarantees

- **Affected Functionality:** Analysis staleness across edits, dashboard list refresh, logout/account switch data hygiene.
- **Files & Responsible Functions:**
  - `src/app/api/resumes/[id]/route.ts` (`PATCH` handler)
  - `src/components/resumes/useResumeDraft.ts` (`queue`, `syncCaches`, lines 72–100, 239–280)
  - `src/components/auth/AuthProvider.tsx` (`wipeUserSessionState`, `logout`, lines 283–295)
- **Confirmed Root Cause:**
  1. Saving content/layout/title edits in Studio (`PATCH /api/resumes/[id]`) does not recompute `ResumeAnalysis` or update `ats_score_after`, leaving Postgres and Dashboard list summaries stale until a manual Tailor flow runs again.
  2. There is no deterministic content vs job-description fingerprint separating what changed (JD change invalidates only `jobMatch` + `eligibility`; visual theme/zoom changes invalidate nothing; layout changes refresh `documentHealth` + formatting checks).
  3. Re-confirm `wipeUserSessionState` + `local-drafts.ts` clears every user-keyed IndexedDB/React-Query/localStorage item on logout or UID change.
- **Recommended Fix:** Add deterministic content & JD fingerprinting (`computeAnalysisSnapshot`), attach refreshed snapshot + synced `ats_score_after` cleanly in `PATCH /api/resumes/[id]`, `POST /api/resumes`, `POST /api/tailor`, and `useResumeDraft` optimistic cache updates, and add multi-user isolation tests across `useResumeDraft` and `AuthProvider`.

---

### RC-06 [P1 High] — Tailoring Pipeline & Mobile AI Review Alignment

- **Affected Functionality:** `/tailor` step flow, Studio `AI Edits` tab (`DiffStudioPanel` & `AiEditsPanel`).
- **Files & Responsible Functions:**
  - `src/app/api/tailor/route.ts` (uses legacy `analyzeResume(...).score` for `ats_score_before` / `ats_score_after`)
  - `src/features/tailoring/services/tailoringEngine.ts` (lines 613–622)
  - `src/components/resumes/DiffStudioPanel.tsx` & `src/components/resumes/AiEditsPanel.tsx`
- **Confirmed Root Cause:** Legacy `/api/tailor` saves mixed `analyzeResume().score` into `ats_score_after` without persisting the canonical `ResumeAnalysis` snapshot, causing instant divergence the moment the user opens the newly tailored resume in Studio (`100/100`) vs Dashboard (`40/100`).
- **Recommended Fix:** Compute & store canonical `ResumeAnalysis` on `/api/tailor` persistence using the exact same `computeResumeAnalysis` function used by Studio and Dashboard, sync `ats_score_after` deterministically (`jobMatch.score` for tailored resumes with JD; `atsCompatibility.score` for base/no-JD resumes — explicitly labeled), and polish mobile single-column review controls (`>=44px` buttons, `16px` textareas, undo support).

---

### RC-07 [P2 Medium] — API Auth/Summary Latency Observability & Edge Guards

- **Affected Functionality:** `GET /api/resumes?view=summary` cold/warm response time and error diagnostics.
- **Baseline Observation:** `GET /api/resumes?view=summary` (unauthenticated check) returned `HTTP 401` in `333ms` with `Server-Timing: auth_quota;dur=0.39, total;dur=0.98`. Authenticated `GET ?view=summary` embeds `resume_publications` and performs `verifyAuthenticatedRequest(..., { includeProfile: false })` + `api_quota` + `profile_lookup` (even when `includeProfile: false` checks profile existence).
- **Recommended Fix:** Include lightweight `analysis_snapshot` JSONB projection (`tailored_content->analysis_snapshot`) in `SUMMARY_SELECT` (without pulling full `experience/projects/bullets` arrays unnecessarily unless fallback preview needed), preserve `Server-Timing` instrumentation (`verify_token`, `api_quota`, `profile_lookup`, `db_resumes`), and verify clean zero-401 console runs on signed-in workflows.

---

## 4. Ordered Implementation Plan

1. **Step 1 (Core Analysis Engine):** Build `src/lib/resume/analysis-engine.ts` with deterministic versioned `ResumeAnalysis`, 5 independent rubrics (`ATS Compatibility`, `Resume Quality`, `Job Match | null`, `Eligibility`, `Document Health`), selective fingerprint invalidation, and clean backwards-compatible adapters in `src/lib/resume/analysis.ts`.
2. **Step 2 (API & State Synchronization):** Wire `analysis_snapshot` persistence & summary projection across `src/app/api/resumes/route.ts`, `src/app/api/resumes/[id]/route.ts`, `src/app/api/tailor/route.ts`, `src/lib/resume/publication.ts` (explicitly stripped from public `/r/[slug]`), and `src/components/resumes/useResumeDraft.ts` + `AuthProvider.tsx`.
3. **Step 3 (Device-Independent Canonical Rendering):** Refactor `src/components/templates/ResumeRenderer.tsx`, `src/lib/resume/auto-fit.ts`, and `src/lib/resume/pagination.ts` to solve and paginate inside an unscaled `1:1` canonical measurement surface after `document.fonts.ready`, eliminating Desktop-vs-Mobile overflow divergence and mobile hidden-tab blindness.
4. **Step 4 (Dashboard, Studio ATS & Mobile-First Studio UX):** Upgrade `ResumeDashboard.tsx`, `AtsScorePanel.tsx`, `EditorHeader.tsx`, `ResumeStudio.tsx`, `ResumeFields.tsx`, `DiffStudioPanel.tsx`, and `LayoutControlsPanel.tsx` across Light & Dark themes and Mobile/Tablet/Desktop breakpoints.
5. **Step 5 (Full Verification Suite):** Author and execute all 20 required regression & integration tests, multi-viewport/zoom/keyboard/touch Playwright checks, and vector PDF inspections (`inspectPdfBuffer` + `validateExtractedResumePdf`), followed by `tsc --noEmit`, `npm run lint`, `npm test`, and `npm run build`.
