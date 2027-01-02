# Initial Full-System Audit Report (Baseline)

**Product:** Resume Buddy 2.0 by SkillBridge  
**Audited Branch:** `feat/homepage-redesign` (Local Runtime `http://localhost:3000`)  
**Audit Date:** 2026-12-19  
**Audit Mode:** Strictly read-only discovery & verification across Phases A & B before any edits. Production (`https://resume-buddy-sand.vercel.app/`) was **not** probed destructively or mutated.

---

## 1. Executive Summary

Baseline static checks (`npm run typecheck`, `npm run lint`, `npm test` `82/82`, `npm audit --audit-level=high` `0` vulnerabilities) and public responsive Chromium views (`/` and `/preview` at `320px`–`2560px` Light & Dark modes) looked clean once hydrated. Deeper live probing of runtime HTTP responses, unmocked AI provider calls, Next.js streaming boundaries, state recovery hooks, accessibility landmarks, and E2E specs uncovered **2 P0 release blockers**, **4 P1 security/correctness issues**, **7 P2 baseline functional/UX/a11y/test bugs** (plus **2 P2 second-pass code-parity/privacy findings** `RB-AI-003` & `RB-API-004` added before Cycle 3), and **2 P3 SEO/documentation entries** (`RB-SEO-001` closed as false positive, `RB-DOC-001` verified). Every issue is recorded with all **25 Section 06 fields** in [ISSUE_REGISTER.json](file:///c:/Users/vinay/Downloads/Resume%20Buddy%20By%20SkillBridge/docs/audit/ISSUE_REGISTER.json).

- **P0 Blocker #1 (`RB-AI-001`):** Calling `/api/tailor` when falling back to live **Groq (`openai/gpt-oss-120b`)** fails with `ZodError(constraints.grounding_mode:invalid_value)` -> `AIExecutionError`, breaking resilience if Gemini is unavailable or rate-limited.
- **P0 Blocker #2 (`RB-UX-001`):** In `useResumeDraft.ts`, recovering from an optimistic locking `409 Conflict` via `reload(resume)` fails to reset `blocked.current = false` and undo/redo/timer state, leaving the editor permanently unable to autosave afterward in that session.
- **P1 Correctness/SEO (`RB-API-001`):** Root `src/app/loading.tsx` streams HTTP `200 OK` headers before `notFound()` or `redirect()` resolves inside `/r/[slug]`, `/templates`, and `/master-bank`. Revoked or nonexistent public resume links return HTTP `200` (soft 404) instead of HTTP `404`, breaking E2E assertions and search-engine de-indexing.
- **P1 Security/Ops (`RB-SEC-001`, `RB-SEC-002`, `RB-SEC-003`):** Unbounded `request.json()` read in `DELETE /api/master-bank`, missing `Cache-Control: private, no-store` on PII endpoints (`GET /api/resumes/[id]`, `GET /api/resumes/[id]/publication`, `GET /api/master-bank`), missing `.vercelignore` (leaving untracked `.env.local` & Firebase Admin SDK key JSON unignored for manual Vercel CLI deployments), and overly minimal CSP directives.

---

## 2. Confirmed Issues (Reproduced / Observed Directly)

### P0 — Critical / Release Blockers

#### `RB-AI-001`: Live Groq Tailoring Fallback Fails `TailorAIResponseSchema` Validation
- **Location:** `src/lib/ai/schemas.ts` (`TailorAIResponseSchema`, `tailorResponseGeminiSchema`), `src/lib/ai/provider.ts`
- **Evidence (Observed Live Run):** Executing `generateStructuredJson` against live Groq (`openai/gpt-oss-120b`) using production `buildTailoringPrompts` + `TailorAIResponseSchema` with `GEMINI_API_KEY=""` failed:
  `[AI] Groq request failed: ZodError(constraints.grounding_mode:invalid_value)` -> `AIExecutionError: AI generation failed across all configured providers.`
  (Gemini primary `gemini-3.5-flash-lite` succeeded; both Gemini and Groq succeeded on `ParsedResumeDraftSchema` ingestion.)
- **Root Cause:** `TailorAIResponseSchema` requires an exact literal echo (`constraints.grounding_mode: "strict_master_bank_only"`) even though `enforceGroundedTailoring` enforces strict master-bank grounding deterministically in TypeScript regardless of the literal echo flag, and `tailorResponseGeminiSchema` did not guide Groq with enum values cleanly.
- **Impact:** Any Gemini outage or rate-limit immediately breaks AI resume tailoring (`502` / failure) because fallback fails Zod.

#### `RB-UX-001`: Autosave Permanently Deadlocks After `409 Conflict` `reload()`
- **Location:** `src/components/resumes/useResumeDraft.ts:53-60, 86-91`
- **Evidence (Inspected Code):** When `PATCH /api/resumes/[id]` returns HTTP `409`, `blocked.current = true` blocks all future scheduled `flush()` calls. Calling `reload(resume)` sets `latest.current`, `saved.current`, and `setStatus("saved")`, **without** clearing `blocked.current = false`, canceling `timer.current`, clearing `error`, or resetting `undoStack`/`redoStack`.
- **Impact:** Any user who hits a multi-tab revision conflict and clicks retry/reload callback via `reload()` silently stops autosaving subsequent edits.

---

### P1 — High Severity (Security, Data Exposure, HTTP Semantics)

#### `RB-API-001`: `/r/[slug]` Missing/Revoked Shares Emit HTTP `200` Soft-404 & Redirects Emit `200`
- **Location:** `src/app/loading.tsx` (root app boundary), `src/app/r/[slug]/page.tsx`, `src/app/templates/page.tsx`, `src/app/master-bank/page.tsx`
- **Evidence (Live Probe):** `fetch('http://127.0.0.1:3000/r/nonexistent-audit-slug-999')` and `fetch('/templates')` both returned HTTP **`200`** with `has404= true` / `NEXT_REDIRECT` streamed inside RSC body.
- **Impact:** Fails `tests/e2e/workspace.spec.ts:161, 167` (`expect((await request.get(url)).status()).toBe(404)`), treats revoked resume links as `200 OK` HTTP responses, and weakens crawler removal.
- **Smallest Fix:** Scope loading UI to `(workspace)/loading.tsx` instead of root `src/app/loading.tsx` so public `/r/[slug]` `notFound()` emits HTTP `404` and `/templates`/`/master-bank` `redirect()` emit HTTP `307`/`308`.

#### `RB-SEC-001`: Unbounded `request.json()` in `DELETE /api/master-bank`
- **Location:** `src/app/api/master-bank/route.ts:167-168`
- **Evidence (Inspected Code):** Uses raw `await request.json().catch(() => null)` when `id` query param is omitted instead of `parseJsonBody(request, JSON_BODY_LIMIT, true)`.
- **Impact:** Bypasses streaming payload byte limit protection present on all other JSON API endpoints.

#### `RB-SEC-002`: Missing `Cache-Control: private, no-store` on PII Single-Resource Endpoints
- **Location:** `src/app/api/resumes/[id]/route.ts:43`, `src/app/api/resumes/[id]/publication/route.ts`, `src/app/api/master-bank/route.ts:36-40`
- **Evidence (Inspected Code):** `GET /api/resumes` and `GET /api/onboarding` emit `Cache-Control: private, no-store`, whereas single-resume GET, publication settings GET, and career profile GET omit explicit `Cache-Control: private, no-store`.
- **Impact:** Private PII / career history could be cached in shared intermediary proxies or browser disk caches if headers aren't explicit.

#### `RB-SEC-003`: Missing `.vercelignore` + Minimal CSP Directives
- **Location:** Repo root (no `.vercelignore`), `next.config.ts:17`
- **Evidence (Inspected Repo & Live Headers):** Local checkout contains untracked `.env.local` and `skillbridge-5411f-firebase-adminsdk-fbsvc-9bb95f0040.json` plus heavy `docs/` review folders. Absence of `.vercelignore` risks packaging local secrets/test folders on CLI `vercel` deployments. Live HTTP `Content-Security-Policy` only sets `base-uri 'self'; object-src 'none'; frame-ancestors 'none'`.

---

### P2 — Medium Severity (Reliability, UX, Accessibility, Test Parity)

1. **`RB-API-002` (`src/app/r/[slug]/page.tsx:21-25`):** Catching `enforceQuota` errors converts rate limits (`429`) and temporary errors into `null` -> `notFound()`, causing valid public/indexed links to 404 on rate-limit bursts.
2. **`RB-AI-002` (`src/app/api/resumes/[id]/assist/route.ts:72`, `src/lib/ai/schemas.ts:44-52`, `src/types/resume.ts:67-74`):** `volunteer` and `publications` sections are skipped by AI Edits (`assist`) despite being full Career Profile sections.
3. **`RB-UI-001` (`src/components/templates/ResumeRenderer.tsx:319` & `next.config.ts`):** Pre-hydration `.resume-viewport` width computes `794px` before `useLayoutEffect` measures container width (confirmed visually and numerically when JS hydration is delayed/blocked on `127.0.0.1` -> `499px` horizontal overflow on `320px`). Also `next.config.ts` lacks `allowedDevOrigins` so local `127.0.0.1` HMR WS fails when `next dev` binds `localhost`.
4. **`RB-UX-002` (`src/components/resumes/AtsScorePanel.tsx:24, 60`):** `onSwitchToDesign` callback is accepted in props interface but never wired to Formatting & Typography remediation feedback.
5. **`RB-A11Y-001` (Live DOM Audit + `PortfolioClassicTemplate.tsx`):** Pages rendering the resume document (`/`, `/preview`) expose `landmarks.header === 2` because the resume masthead uses `<header>` outside an `<article>` landmark wrapper, causing duplicate banner warnings in screen readers.
6. **`RB-A11Y-002` (Live Viewport Audit + Missing `src/app/not-found.tsx`):** Mobile `320px` probe flagged sub-40px touch targets: `HomeThemeSwitcher` radios (`28x28px`), `AuthCard` `Show password` button (`32x32px`), and `/preview` `A4` pill (`37x32px`). Also missing/revoked pages render bare Next default 404 (`landmarks: { header:0, nav:0, main:0, footer:0 }`).
7. **`RB-TEST-001` (`tests/e2e/workspace.spec.ts:95-98`):** E2E suite still checks `templates.getByRole("radio").toHaveCount(8)` and old `"Design"` button instead of the single canonical `"classic"` template & editor tabs.

---

### P3 / P4 — Low Severity (SEO, Dead Code, Documentation)

1. **`RB-SEO-001` (`src/app/sitemap.ts`):** `/contact` public route is omitted from `sitemap.xml` even though `/about`, `/help`, `/privacy`, and `/terms` are included.
2. **`RB-DOC-001` (`InlineContentEditor.tsx`, `README.md`, `docs/HOW_IT_WORKS.md`):** `InlineContentEditor.tsx` (`332` lines) is orphaned dead code; docs still describe removed Guest Mode and 8-template gallery.
3. **`RB-PERF-001` (`ProfileEditorCard.tsx` / `PortfolioClassicTemplate.tsx`):** Minor visual enhancements and placeholder contrast verification in Dark Mode (`P4`, low priority).

---

## 3. Baseline Live Metrics Snapshot (`http://localhost:3000`, Chromium `1243`)

| Route | Status | TTFB | FCP | DOM Nodes | Low Contrast Samples | Landmarks (`h/n/m/f`) | Mobile `320px` Overflow |
|---|---|---|---|---|---|---|---|
| `/` (Light & Dark) | `200` | `89–113ms` | `308–336ms` | `423` | `0` | `2 / 2 / 1 / 1` | `0px` (hydrated) |
| `/preview` (Light & Dark) | `200` | `60–77ms` | `156–204ms` | `233–241` | `0` | `2 / 2 / 1 / 0` | `0px` hydrated / `+499px` unhydrated |
| `/sign-in` | `200` | `64–65ms` | `112ms` | `154–162` | `0` | `1 / 0 / 1 / 0` | `0px` |
| `/help` | `200` | `111–128ms` | `200–208ms` | `137–145` | `0` | `1 / 3 / 1 / 1` | N/A |
| `/privacy`, `/terms`, `/contact`, `/about` | `200` | `68–105ms` | `136–200ms` | `127–146` | `0` | `1 / 3 / 1 / 1` | N/A |
| `/dashboard` (unauth) | `200` -> `/sign-in?next=%2Fdashboard` | `69–90ms` | `128–168ms` | `153–161` | `0` | `1 / 0 / 1 / 0` | N/A |
| `/r/nonexistent-audit-slug-999` | **`200` (Soft 404)** | `81–83ms` | `160ms` | `62` | `0` | **`0 / 0 / 0 / 0`** | N/A |
| `/api/health` | `200` | `<150ms` | N/A | N/A | N/A | `no-store` JSON | N/A |
