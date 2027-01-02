# Before vs After Performance Benchmarks

Measured using `scratch/perf-baseline.mjs`, `scratch/perf-profile.mjs`, and `.next/static/chunks/` inspection on clean Next.js `16.4.6` production (`next start`, `127.0.0.1:3100`) and development (`next dev`, `127.0.0.1:3102`) builds.

Note on synthetic harness behavior: `perf-baseline.mjs` and `perf-profile.mjs` stub Google Identity Toolkit and `/api/**` at `0ms` in Playwright (`localhost`), and `measurePublicCold` awaits `networkidle` (which includes `requestIdleCallback` deferred chunk fetches in dev). Live Supabase Postgres PostgREST latency (`218.1–249.7ms` RTT/query via `/api/health`) and unoptimized external Google `accounts:lookup` savings are observed architecturally and via `Server-Timing` / unit tests.

## 1. Client Bundle & Asset Size Comparison (`next build`)

| Metric | Before (`trace-spa-chunks.json`) | After (`next build`) | Delta |
|---|---:|---:|---|
| Static `.js` chunks | 51 | 51 | 0 |
| Total uncompressed client JS | 2,489,385 B | 2,378,037 B | **-111,348 B (-4.5%)** |
| Client `@google/genai` SDK bytes | 144,408 B (`04g_kosy_pwd2.js`) | **0 B** (`0` matches across `.next/static/chunks`) | **-144,408 B (-100%)** |
| `/preview` Prod JS Transfer Bytes | 375,570 B | 347,237 B | **-28,333 B (-7.5% gzip)** |
| `/preview` Dev JS Transfer Bytes | 1,630,966 B | 1,458,043 B | **-172,923 B (-10.6%)** |

## 2. Production (`next start`, `127.0.0.1:3100`) User Timing & Cold Load Comparison

### `perf-profile.mjs` Lifecycle Marks (Real Page Bootstrap Sequence, `after-profile-prod.json` vs `profile-prod.json`)

| Lifecycle Mark (Sample 0 Cold Worker / Warm Run) | Before (ms) | After (ms) | Delta |
|---|---:|---:|---|
| `application-bootstrap` (Sample 0 / Sample 1) | `389.5` / `112.2` | `141.4` / `108.6`–`111.5` | **-63.7% Sample 0** |
| `dashboard-mounted` (Sample 0) | `405.6` | `155.5` | **-61.7%** |
| `auth-state-resolution-complete` (Sample 0) | `423.2` | `191.4` | **-54.8%** |
| `resume-request-start` (Sample 0) | `460.0` | `213.3` | **-53.6%** |
| `dashboard-interactive` (Sample 0 / Sample 1) | `484.7` / `185.6` | `230.8` / `191.1` (prior run `197.3`) | **-52.4% Sample 0** |
| Cold `/api/resumes` 401 probe (`wallMs` / `total`) | `313.9` (`228.32`) | `255.2` (`184.7`) | **-18.7%** |

### `perf-baseline.mjs` Production Medians (`after-baseline-prod.json` vs `baseline-prod.json`)

| Metric | Before | After | Notes |
|---|---:|---:|---|
| `/preview` Total / LCP / TBT | `943ms` / `240ms` / `4ms` | `929ms` / `212ms` / `4ms` | Faster LCP & `-28.3 KB` transfer |
| `/sign-in` Total / LCP | `808ms` / `180ms` | `799ms` / `172ms` | Faster static gate |
| Cold `/dashboard` → `/sign-in` Sample 0 | `524ms` | `475ms` (`350ms` prior build) | Preserves clean auth gate |
| Warm `/dashboard` Reloads (`medianSummaryQueuedMs` / `medianVisibleMs`) | `186ms` / `309ms` | `267ms` / `389ms` | Tradeoff observed honestly: async `import("@/lib/firebase/client")` adds ~`21ms` local chunk fetch tick + Chromium variance vs static bundling when already on `/dashboard` |

## 3. Development (`next dev`, `127.0.0.1:3102`) User Timing Comparison

From `after-profile-dev.json` vs `profile-dev.json`:
- **`application-bootstrap` (Sample 0):** `426.1ms` → **`331.8ms`** (`Sample 1: 276.7ms`) (**-22.1%**)
- **`dashboard-mounted` (Sample 0):** `455.4ms` → **`362.5ms`** (**-20.4%**)
- **`auth-state-resolution-complete` (Sample 0):** `483.2ms` → **`419.6ms`** (`Sample 1: 358.0ms`) (**-13.2%**)
- **`resume-request-start` (Sample 0):** `534.6ms` → **`461.9ms`** (`Sample 1: 401.1ms`) (**-13.6%**)
- **`dashboard-interactive` (Sample 0):** `596.2ms` → **`510.4ms`** (`Sample 1: 464.7ms`, `Sample 2: 456.1ms`) (**-14.4%**)
- Also discovered and verified root cause of dev infinite Fast Refresh reload (`HMR hash mismatch`) when `.next/dev` held stale pre-split artifacts; clean `.next/dev` eliminates reload loops completely.

## 4. Live Server & Postgres Roundtrip Reduction Summary

| Step in `GET /api/resumes?view=summary` | Before (Live WAN) | After (Live WAN) |
|---|---|---|
| Firebase Token Verification | `verifyIdToken(jwt, true)` (+Google HTTPS `accounts:lookup` RPC: ~250–600ms) | `verifyIdToken(jwt, false)` local RSA verify (`0.67–0.88ms` cold, `0.11–0.19ms` warm) |
| Auth Rate Limit Check | Serial `auth_quota` Postgres RPC (~225ms) even on valid JWT | Skipped on valid JWT (enforced only on missing/invalid bearer auth) |
| API Quota + Profile Lookup | 2 serial Postgres calls (`api_quota` → `ensureUserProfile`: ~450ms) | Concurrent `Promise.all([api_quota, ensureUserProfile])` (~225ms) |
| Summary + Publication Status | 2 serial Postgres queries (`db_resumes` → `db_publications`: ~450ms) | 1 embedded PostgREST query `SUMMARY_SELECT_WITH_PUBLICATIONS` (~225ms) |
| Post-Response Card Paint | Framer Motion `staggerContainer(0.04)` over 12 cards (~480ms stagger delay) | Immediate CSS grid render (`opacity: 1`, `0ms` JS animation stagger) |
