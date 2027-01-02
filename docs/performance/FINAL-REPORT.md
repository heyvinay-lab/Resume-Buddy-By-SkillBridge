# Performance Engineering Final Report — Resume Buddy by SkillBridge

## Section A: Executive Summary
Executed a full-stack performance, network, bundle, database, and caching optimization pass on branch `performance/resume-buddy-optimization` under strict zero-budget constraints (Next.js `16.4.6` Turbopack, React `19.2.3`, Firebase Auth Web + Admin, Supabase Free Tier PostgreSQL Free Tier, Gemini/Groq). All optimizations preserve the approved `#34D399` emerald/mint UI, Google + Email-only authentication, server-side ownership enforcement, and security boundaries.

Key verified outcomes:
- Eliminated the **144,408 B** `@google/genai` server SDK leak from all client JavaScript chunks (`genaiClientChunkMatches: 0`, `-111,348 B` total client JS across `.next/static/chunks/`, `-28,333 B` gzipped on `/preview` prod, `-172,923 B` on `/preview` dev).
- Eliminated synchronous external Google `accounts:lookup` RPC calls on routine API endpoints (`checkRevoked: false` default in `verifyFirebaseIdToken`, while preserving explicit `{ checkRevoked: true }` on `/api/account`), reduced auth-layer + dashboard summary Supabase roundtrips from **4–5 serial PostgREST calls** (~`218–250ms` WAN RTT each) to **1–2 parallel/single-query steps**, and replaced post-fetch Framer Motion card stagger delays with immediate CSS rendering.
- Verified with **23/23 Vitest test files (144 tests)**, **0 TypeScript errors**, **0 ESLint errors**, **0 `npm audit` vulnerabilities**, clean `next build`, and **24/24 non-emulator Playwright E2E tests** passing after final edits.

## Section B: Confirmed Baseline & Root Causes
Baseline profiling against unmodified `next start` (`baseline-prod.json`, `profile-prod.json`), `next dev` (`baseline-dev.json`, `profile-dev.json`), and live Supabase `/api/health` pings (`trace-spa-chunks.json`) confirmed:
1. `src/lib/firebase/admin.ts` passed `checkRevoked = true` (`auth.verifyIdToken(idToken, true)`) on every API route.
2. Live Supabase PostgREST RTT from this host is **`218.1–249.7ms` per query**, and `GET /api/resumes?view=summary` serialized `auth_quota`, `api_quota`, `ensureUserProfile`, `db_resumes`, and `db_publications`.
3. `src/lib/ai/schemas.ts:1` value-imported `{ Type, type Schema } from "@google/genai"`, inflating client bundles by `144,408 B`.
4. `src/lib/firebase/client.ts` used eager `getAuth(app)` (pulling popup redirect iframe logic at hydration) and was eagerly imported across `/` and `/help` via `AuthProvider`, `AuthCard`, `GoogleOneTap`, `api/client.ts`, and `resolve-post-auth-client.ts`.
5. `ResumeDashboard.tsx` wrapped loaded cards in `staggerContainer(0.04)` + `staggerItem` + `cardHoverMotion` and `AppShell.tsx` hid `<WorkspaceHeader />` during `auth.loading`.

## Section C: Architecture & Bundle Changes
- Split `@google/genai` `Schema` objects (`parsedResumeGeminiSchema`, `tailorResponseGeminiSchema`) into `src/lib/ai/gemini-schemas.ts` (`import "server-only"`) and removed `@google/genai` from `src/lib/ai/schemas.ts`.
- Extracted zero-SDK config/error helpers (`firebaseClientConfig`, `isFirebaseClientConfigured`, `isFirebaseEmulatorConfigured`, `authMessage`, `firebaseErrorCode`) into `src/lib/firebase/config.ts`.
- Updated `AuthProvider.tsx`, `AuthCard.tsx`, `GoogleOneTap.tsx`, `src/lib/api/client.ts`, and `src/lib/auth/resolve-post-auth-client.ts` to eliminate eager client `@firebase/auth` imports on public routes (`/` , `/help`, `/preview`, `/templates`, `/about`, `/privacy`, `/terms`, `/contact`, `/r/*`) when `!readAuthHint()`.
- Switched `src/lib/firebase/client.ts` to `initializeAuth(app, { persistence: [indexedDBLocalPersistence, browserLocalPersistence] })` (with `getAuth(app)` fallback for mocks/`auth/already-initialized`) and explicit `browserPopupRedirectResolver` inside `signInWithPopup` and `reauthenticateWithPopup`.

## Section D: Server, Auth & Database Optimizations
- `src/lib/firebase/admin.ts`: Default `verifyFirebaseIdToken` to `checkRevoked = false`; preserve opt-in `{ checkRevoked: true }`.
- `src/app/api/account/route.ts`: Retained `{ checkRevoked: true, timer }` explicitly and parallelized `auth.getUser()` + `resume_publications` count query (`Promise.all`).
- `src/lib/auth/verify.ts`: Enforced `"auth"` IP quota strictly when bearer auth is missing or fails verification; ran `"api"` quota + `ensureUserProfile()` in parallel via `Promise.all` for verified JWTs.
- `src/lib/perf/server-timing.ts`: Propagated `ServerTimer` through `AsyncLocalStorage` (`runWithServerTimer`, `getActiveServerTimer`) so callers do not alter `verifyAuthenticatedRequest` contracts, and ensured `shouldEmitServerTiming()` returns `false` when `VERCEL=1`.
- `src/app/api/resumes/route.ts`: Updated `GET /api/resumes?view=summary` to embed `resume_publications(published, settings, updated_at)` in one PostgREST query (`SUMMARY_SELECT_WITH_PUBLICATIONS`) with safe fallback if relationship metadata or mock fields are absent.

## Section E: React Rendering, Caching, Prefetch & Autosave
- `src/components/resumes/ResumeDashboard.tsx`: Removed `framer-motion` (`staggerContainer`, `staggerItem`, `cardHoverMotion`) from dashboard grid/cards, increased summary `staleTime` to `2 * 60_000`, and added `120ms` hover-intent prefetch strictly on the `Edit` action link (`UUID` + `saveData` + cache-presence guarded). Scoping prefetch to the `Edit` link (instead of `<article>`) resolved a Playwright E2E regression where hovering over shared cards to open `...` menus fired unintended `/api/resumes/[id]` fetches.
- `src/components/settings/AccountSettingsWorkspace.tsx`: Increased `settingsQuery` `staleTime` from `2 * 60_000` to `10 * 60_000`.
- `src/components/layout/AppShell.tsx`: Kept `<WorkspaceHeader />` visible during `loading || (!user && isConfigured)` when `!hideWorkspaceNav`.
- `src/components/profile/useCareerProfile.ts`: Added `3500ms` bounded `maxWait` (`AUTOSAVE_MAX_WAIT_MS`) separate from trailing `900ms` debounce and `lastSavedHashRef` content-hash deduplication.

## Section F: Benchmark Comparisons (Prod & Dev)
- **Production static chunks (`.next/static/chunks/`):** `2,489,385 B` → **`2,378,037 B`** (`-111,348 B`); `@google/genai` client matches **`0`**.
- **`/preview` JS transfer:** Prod `375,570 B` → **`347,237 B`** (`-28,333 B`, LCP `240ms` → `212ms`); Dev `1,630,966 B` → **`1,458,043 B`** (`-172,923 B`).
- **Prod cold bootstrap trace (`after-profile-prod.json` vs `profile-prod.json`, Sample 0):** `application-bootstrap` `389.5ms` → **`141.4ms`**, `dashboard-mounted` `405.6ms` → **`155.5ms`**, `auth-state-resolution-complete` `423.2ms` → **`191.4ms`**, `dashboard-interactive` `484.7ms` → **`230.8ms`**.
- **Dev bootstrap trace (`after-profile-dev.json` vs `profile-dev.json`, Sample 0):** `application-bootstrap` `426.1ms` → **`331.8ms`**, `dashboard-interactive` `596.2ms` → **`510.4ms`**.
- **Honest tradeoff note:** On mocked warm `/dashboard` reloads in `perf-baseline.mjs` (`after-baseline-prod.json`), `medianSummaryQueuedMs` shifted `186ms` → `267ms` (`medianVisibleMs` `309ms` → `389ms`) because dynamic `import("@/lib/firebase/client")` defers `@firebase/auth` loading off the critical HTML parse path (`application-bootstrap` drops `389ms` → `154ms`) before resolving Firebase on `/dashboard` after mount.

## Section G: Security & Privacy Integrity Review
- **Zero Guest Mode Preserved:** Anonymous users continue to be rejected in `AuthProvider.tsx`, `verify.ts`, and `/api/account`.
- **Cache Isolation:** Query keys are UID-prefixed and cleared completely (`wipeUserSessionState`) on sign-out or UID switch; API responses emit `Cache-Control: private, no-store`.
- **Revocation & Diagnostics Safety:** Sensitive `/api/account` calls retain `checkRevoked: true`, `AccountRetiredError` continues checking Postgres state, and `Server-Timing` is disabled on Vercel (`VERCEL === "1"`) and exposes only timing labels.

## Section H: Verification Matrix
| Check | Scope | Result After Final Edit |
|---|---|---|
| `npm test` (Vitest) | 23 test files (including `tests/performance-v2-optimization.test.ts` 7/7) | **Passed (144/144 tests)** |
| `npx tsc --noEmit` | Full codebase typecheck | **Passed (0 errors)** |
| `npm run lint` | ESLint across workspace | **Passed (0 errors)** |
| `npm audit --json` | Dependency vulnerability scan | **Passed (0 vulnerabilities)** |
| `npm run build` | Next.js `16.4.6` Turbopack production build | **Passed (30/30 static routes)** |
| Playwright E2E (non-emulator) | `dashboard-layout`, `help-redesign`, `merged-published-resumes`, `performance-caching`, `preview-redesign`, `profile-redesign`, `settings-redesign` | **Passed (24/24)** |
| Playwright `tests/e2e/workspace.spec.ts` | 1 public mobile test + 7 tests requiring local Firebase Auth Emulator (`127.0.0.1:9099`) | **Partial / Blocked by inactive emulator:** 1 public passed (`workspace.spec.ts:34`), 7 failed `connect ECONNREFUSED 127.0.0.1:9099` |

## Section I: Known Limitations & Edge Cases
1. Local Playwright harness stubs `/api/**` and Google Identity endpoints, so WAN PostgreSQL (`~225ms/RTT`) and Google `accounts:lookup` (`~250–600ms`) wall-clock savings must be observed against live Vercel + Supabase/Firebase in staging or production devtools.
2. Live Supabase Postgres `resume_publications` embedding assumes PostgREST FK relationship resolution (guaranteed by `005_resume_publications.sql` FK; automatic `PGRST200` fallback preserves compatibility even if schema cache lags).
3. In Next.js `next dev`, clearing stale `.next/dev` after module-boundary refactoring avoids Turbopack `HMR hash mismatch` reload loops (`task-11627`).

## Section J: Documentation Inventory (`docs/performance/`)
`README.md`, `SKILL-REGISTRY.md`, `BASELINE.md`, `ARCHITECTURE.md`, `REQUEST-MAP.md`, `AUTH-PERFORMANCE.md`, `SERVER-TIMING.md`, `DATABASE-PERFORMANCE.md`, `CACHE-STRATEGY.md`, `REACT-PERFORMANCE.md`, `BUNDLE-ANALYSIS.md`, `AUTOSAVE-PERFORMANCE.md`, `MOBILE-PERFORMANCE.md`, `ROOT-CAUSES.md`, `FIX-TRACKER.md`, `BENCHMARKS.md`, `REGRESSION-TESTS.md`, `FINAL-REPORT.md`, `NEXT-SESSION.md`.

## Section K: Recommended Follow-Ups (Zero-Budget Safe)
- Start Firebase Auth Emulator cleanly (Docker / CLI) when executing the 7 emulator-backed tests in `tests/e2e/workspace.spec.ts` before merging to `main`.
- Capture a single real logged-in Chromium HAR/Waterfall against preview Vercel deployment (`VERCEL=1`) to record live WAN Postgres latency under the new single-query summary + parallel quota/profile path.
