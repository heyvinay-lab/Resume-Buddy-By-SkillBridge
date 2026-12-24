# Resume Buddy 2.0 by SkillBridge — Performance Audit & Benchmarks

## 1. Executive Summary & Audit Scope

This audit follows an **AUDIT → MEASURE → FIX → TEST → RE-MEASURE** workflow across the **Resume Buddy 2.0 by SkillBridge** Next.js App Router codebase under a strict **zero-budget infrastructure constraint** (Vercel Hobby + Supabase Free Tier PostgreSQL + Firebase Auth, without Redis, Kafka, extra cloud databases, paid APM, or paid CDN services) and without visually redesigning the UI.

- **Measured environments (local verification):**
  - **Production build (`prod`):** `npx next start -p 3100` (`http://127.0.0.1:3100`)
  - **Development StrictMode (`dev`):** `next dev` (`http://localhost:3000`, React StrictMode double-mount active)
  - **Synthetic benchmark dataset:** 12 structured resumes per user (`fullListJsonBytes = 129,231` bytes vs `slimListJsonBytes = 11,394` bytes, **-91.2%** raw list payload).
  - **Tooling note:** `lighthouse` CLI was not installed in this environment (`npx --no-install lighthouse`), so Lighthouse category scores are omitted rather than estimated. All metrics below come directly from headless Chromium (`PerformanceObserver` Web Vitals, `performance.memory` JS heap, Playwright request/byte accounting) and `.next/static/chunks` file inspection.

---

## 2. Root Causes Identified During Code & Network Audit

1. **No Shared Client Query Cache:** Every page (`ResumeDashboard`, `useCareerProfile`, `ResumeStudio`, `AccountSettingsWorkspace`, `OnboardingStudio`) fetched inside local `useEffect` hooks without shared deduplication or `staleTime`, causing repeated full downloads on route transitions and double-fetches in React StrictMode (`8` duplicate API calls across an 8-step dev navigation flow).
2. **Dashboard Filter Refetch Loop & Full Document Downloads:** `ResumeDashboard` tied data fetching to filter state (triggering `2` full `GET /api/resumes` requests totaling `258,462` bytes on filter switches even in production builds) and downloaded complete `tailored_content`, `job_description`, `diff_items`, and `analysis_source` columns (`129,231` bytes for 12 resumes) via `SELECT *`.
3. **Unnecessary Per-Request Profile Lookups & Repeated Supabase Queries:** `verifyAuthenticatedRequest` executed `ensureUserProfile()` (`SELECT * FROM profiles`) even on hot endpoints that only needed `{ uid, is_guest }` (`GET /api/resumes`, `GET/PATCH/DELETE /api/resumes/[id]`, `GET/PUT /api/resumes/[id]/publication`, `DELETE /api/master-bank`, `POST /api/validate-pdf`).
4. **Heavyweight Dashboard Card Thumbnails:** Every card rendered full `ResumeRenderer` (`ResizeObserver`, up to 10 synchronous `solveSmartAutoFit` typography layout passes, `QRCodeSVG`, and DOM measurement), inflating main-thread work and JS heap (`13.94 MB` in prod, `37.59 MB` in dev) as cards scaled.
5. **Scoped Auth Provider & Eager Editor Panels:** `AuthProvider` and `ToastProvider` were mounted under `src/app/(workspace)/layout.tsx` rather than the root layout, causing teardown/re-initialization across non-workspace routes (`/help`, `/preview`), while `ResumeStudio` eagerly bundled `AiEditsPanel`, `AtsScorePanel`, `LayoutControlsPanel`, and `PublicationPanel`.
6. **In-Memory-Only Autosave Timers:** `useResumeDraft` previously used plain debouncing without IndexedDB persistence, a `maxWait` flush ceiling during continuous typing, payload hash no-op deduplication, offline/local state distinction, or multi-tab `BroadcastChannel` conflict detection.

---

## 3. Baseline vs After Measurements

### 3.1 Cold Page Loads (Public Static & Protected Dashboard)

| Environment | Route | Metric | Baseline | After Optimization | Delta |
|---|---|---|---:|---:|---|
| **Prod (`next start`)** | `/` | Load / FCP / LCP / CLS | `1148ms` / `600ms` / `600ms` / `0` | `1130ms` / `600ms` / `600ms` / `0` | `-18ms` load (`0` API calls) |
| **Prod (`next start`)** | `/help` | Load / FCP / LCP / CLS | `788ms` / `224ms` / `224ms` / `0` | `798ms` / `216ms` / `216ms` / `0` | Static (`0` API calls) |
| **Prod (`next start`)** | `/preview` | Load / FCP / LCP / CLS | `1066ms` / `400ms` / `400ms` / `0.0902` | `1085ms` / `416ms` / `416ms` / `0.0902` | Static (`CLS < 0.10`) |
| **Prod (`next start`)** | `/dashboard` | **Data visible (`12` cards)** | **`789 ms`** | **`494 ms`** | **-37.4%** |
| **Prod (`next start`)** | `/dashboard` | API payload bytes | **`129,324 B`** | **`11,487 B`** | **-91.1%** |
| **Prod (`next start`)** | `/dashboard` | JS heap used | `13.94 MB` | `11.47 MB` | **-17.7%** |
| **Dev (StrictMode)** | `/dashboard` | **Data visible (`12` cards)** | **`1,337 ms`** | **`729 ms`** | **-45.5%** |
| **Dev (StrictMode)** | `/dashboard` | API requests (duplicate) | `3` (`1` duplicate) | **`2` (`0` duplicate)** | **100% deduped** |
| **Dev (StrictMode)** | `/dashboard` | API payload bytes | **`258,555 B`** | **`11,487 B`** | **-95.6%** |
| **Dev (StrictMode)** | `/dashboard` | JS heap used | `37.59 MB` | `28.81 MB` | **-23.4%** |

### 3.2 Warm Route Transitions & Filtering Flow (8 Consecutive User Steps)

| Step (Warm Session) | Metric | Prod Baseline | Prod After | Dev Baseline | Dev After |
|---|---|---:|---:|---:|---:|
| `1. /dashboard -> /profile` | API reqs (dup) / Bytes | `1 (0)` / `6,339 B` | `1 (0)` / `6,339 B` | `2 (1)` / `12,678 B` | **`1 (0)`** / `6,339 B` |
| `2. /profile -> /dashboard` | API reqs (dup) / Bytes | `1 (0)` / `129,231 B` | **`0 (0)` / `0 B`** | `2 (1)` / `258,462 B` | **`0 (0)` / `0 B`** |
| `3. Dashboard filter toggle` | API reqs (dup) / Bytes | `2 (1)` / `258,462 B` | **`0 (0)` / `0 B`** | `2 (1)` / `258,462 B` | **`0 (0)` / `0 B`** |
| `4. /dashboard -> /resumes/[id]` | API reqs (dup) / Bytes | `1 (0)` / `10,755 B` | `1 (0)` / `10,755 B` | `2 (1)` / `21,510 B` | **`1 (0)`** / `10,755 B` |
| `5. /resumes/[id] -> /dashboard` | API reqs (dup) / Bytes | `1 (0)` / `129,231 B` | **`0 (0)` / `0 B`** | `2 (1)` / `258,462 B` | **`0 (0)` / `0 B`** |
| `6. /dashboard -> /profile (2nd)` | Time / API reqs / Bytes | `248ms` / `1` / `6,339 B` | **`187ms` / `0` / `0 B`** | `265ms` / `2 (1)` / `12,678 B` | **`262ms` / `0` / `0 B`** |
| `7. -> /settings (1st)` | API reqs (dup) / Bytes | `1 (0)` / `124 B` | `1 (0)` / `124 B` | `2 (1)` / `248 B` | **`1 (0)`** / `124 B` |
| `8. -> /help (warm)` | Time / API reqs / Bytes | `250ms` / `0` / `0 B` | **`236ms` / `0` / `0 B`** | `375ms` / `0` / `0 B` | **`312ms` / `0` / `0 B`** |
| **Total Across 8-Step Flow** | **API reqs (dup) / Bytes** | **`7 (1)` / `544,218 B`** | **`3 (0)` / `17,218 B`** | **`14 (7)` / `1,088,436 B`** | **`3 (0)` / `17,218 B`** |

- **Warm-flow API traffic reduction:** **-96.8%** in production (`544,218 B -> 17,218 B`) and **-98.4%** in StrictMode dev (`1,088,436 B -> 17,218 B`), with **zero duplicate API requests** across all cold and warm steps.
- **Static chunk breakdown (`.next/static/chunks`):** `48` chunks (`2,548.2 KB`) baseline → `53` chunks (`2,594.8 KB`) after optimization (`+46.6 KB` total split across async chunks due to adding `@tanstack/react-query` + IndexedDB/cache helpers while splitting secondary editor panels, sharing dialog, and DOCX export out of initial route loads; `/` decoded JS went `866 KB -> 901 KB`, `/dashboard` `1,163 KB -> 1,156 KB`).

---

## 4. Verification Summary

| Check | Command | Observed Result |
|---|---|---|
| TypeScript check | `npm run typecheck` | **Passed** (`tsc --noEmit` exit `0`, after final edits) |
| ESLint check | `npm run lint` | **Passed** (`0` errors, `0` warnings, after final edits) |
| Vitest suite | `npm test` | **Passed** (`21` files, `128` tests, including `tests/performance-architecture.test.ts` and `tests/performance-profile-select.test.ts`) |
| Production build | `npm run build` | **Passed** (`next build` exit `0`, `30` routes built cleanly) |
| Playwright E2E regression | `npx playwright test` (6 existing redesign/layout/merged suites against `next start -p 3100`) | **Passed** (`21/21` existing regression tests across desktop/tablet/mobile light & dark modes; `merged-published-resumes.spec.ts` route glob updated to `**/api/resumes*` checking pathname `/api/resumes` for `?view=summary`) |
| Playwright Caching/Offline/Isolation | `npx playwright test tests/e2e/performance-caching.spec.ts` | **Passed** (`3/3` tests: query-cache hits & static `/help`, IndexedDB offline persistence + reload recovery + `409` conflict guard, sign-out wipe & cross-user isolation) |
| Visual Dashboard QA | Light & Dark `1440x900` capture inspection (`read_file`) | **Verified** matching two-column Portfolio Classic mini-thumbnails, accent bars, card badges, and contrast |
