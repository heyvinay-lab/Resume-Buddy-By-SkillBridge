# Wave 4.2 — Verification Results & Performance Benchmark

**Date:** `2026-12-24`  
**Branch / HEAD:** `performance/resume-buddy-optimization` / `f4fdbb2` (`268` short git status lines; pre-existing uncommitted work preserved; zero commits)  
**Canonical source:** `src/` (`qa/phase3/.app/` untouched)

## 1. Executed Test & Build Suites

| Check / Suite | Evidence Layer | Status | Result | Task / Ref |
|---|---|---|---|---|
| `tests/wave4-2-persistence-closure.test.ts` (behavioral RED) | Unit + fake IDB | `FAIL` (expected RED) | `6 failed \| 6 passed` (`549ms`) — real behavioral assertions failed on unmodified Wave 4.1 | `task-19127` |
| `tests/e2e/wave4-2-persistence.spec.ts` (behavioral RED) | Chromium prod build (mocked Auth/API) | `FAIL` (expected RED) | `4 failed \| 2 passed` (`38.8s`) — reproduced branch loss, false `(local backup saved)`, stale rev apply | `task-19127` |
| Focused Vitest (`7` files: W4.2, W4.1, W4.1 API, W4, W5, hook, header) | Unit + fake IDB + route mock | `PASS` | **`39/39` passed** (`1.18s`), incl. `14/14` in `wave4-2-persistence-closure.test.ts` | `task-19143` |
| `npm run typecheck` (`next typegen && tsc --noEmit`) | Static analysis | `PASS` | Exit `0`, `0` errors | `task-19157` |
| `npm run lint` (`eslint`) | Static analysis | `PASS` | Exit `0`, `0` errors, `1` pre-existing warning (`qa/phase3/vitest.config.mts`) | `task-19157` |
| `npm run build` (`next build` Turbopack) | Production build | `PASS` | Exit `0`, **`45/45` routes** | `task-19157` |
| Joint Playwright (`wave4-2` + `wave4-1`) | Chromium prod build (mocked Auth/API) | `PASS` | **`14/14` passed** (`26.6s`) | `task-19161` |
| `npm test` (full root Vitest) | Unit / mocked API / fake IDB | `PASS` | **`40/40` files, `270/270` tests** (`8.93s`) | `task-19166` |
| `npx vitest run --config qa/vitest.qa.config.mts` | QA suites | `PASS` | **`7/7` files, `56 passed \| 1 skipped`** (`3.18s`) | `task-19166` |
| `npx vitest run --config qa/phase3/vitest.config.mts` | Phase 3 regression | `PASS` | **`1/1` file, `3/3` tests** (`762ms`) | `task-19166` |
| Full mocked prod E2E batch (`16` specs, `run-e2e-prod-mocked.mjs`) | Chromium prod build (mocked Auth/API) | `PASS` | **`53/53` passed** (`3.4m`, `0` failures, `0` flakes) | `task-19179` |
| Repeated Wave 4.2 race check (2 consecutive extra runs) | Chromium prod build (mocked Auth/API) | `PASS` | Run 1: **`6/6`** (`11.9s`); Run 2: **`6/6`** (`12.1s`) — **`24/24` total across `4` Wave 4.2 runs** | `task-19189` |
| `eslint` on new Wave 4.2 test files | Static analysis | `PASS` | Exit `0`, `0` errors, `0` warnings | `task-19189` |

## 2. Five-Run Consistent Persistence Performance Benchmark

**Script:** `scratch/bench-w42-5runs.mjs` (`task-19174`, `bench-w42-5runs.json`)  
**Methodology:** `5` consecutive isolated Chromium `1243` runs on production `next start` (`127.0.0.1:3152`), `100` synthetic keystrokes at `140ms` cadence (`~14s` each) after warm-up edit, `15ms` simulated PATCH latency, **no concurrent builds**.

| Run | Keystrokes | Median Lag (ms) | P95 Lag (ms) | Remote PATCHes | IDB Writes | Max Concurrent PATCHes | Avg Payload (B) | Final Persisted Match |
|---:|---:|---:|---:|---:|---:|---:|---:|:---:|
| 1 | 100 | 11.3 | 16.9 | 5 | 100 | 1 | 141 | `true` |
| 2 | 100 | 11.6 | 16.0 | 8 | 103 | 1 | 310 | `true` |
| 3 | 100 | 11.4 | 18.0 | 6 | 101 | 1 | 213 | `true` |
| 4 | 100 | 11.2 | 14.7 | 6 | 101 | 1 | 213 | `true` |
| 5 | 100 | 11.1 | 16.2 | 5 | 100 | 1 | 141 | `true` |
| **Aggregate** | **100** | **11.3 median** | **16.2 median (14.7–18.0)** | **6.0 avg** | **101.0 avg** | **1 max** | **204 avg** | **`5/5 true`** |

### Comparison Against Earlier Single-Run Numbers
- Earlier Wave 4 (`28.44 ms` P95) and Wave 4.1 (`57.08 ms` P95) were single-run `60s` measurements (`205–214` keystrokes in `verify-wave4-acceptance.mjs`).
- Across `5` consistent isolated Wave 4.2 runs (`100` keystrokes @ `140ms` cadence), P95 input lag stayed tightly clustered at **`14.7–18.0 ms`** (median **`16.2 ms`**), median lag **`11.3 ms`**, max concurrent mutations **`1`**, and **`5/5`** final title matches.
- **Assessment:** No repeatable input-latency regression is attributable to Wave 4.2 persistence guards; the earlier `57.08 ms` spike reflects single-run scheduling variance. Note for Wave 7: each keystroke still issues `1` IndexedDB `put` (`100–103` writes for `100` keystrokes); coalescing local IDB writes (e.g., `50–150ms`) can be evaluated if low-end mobile profiling flags disk pressure.

## 3. Explicit Evidence Boundaries & Skipped/Blocked Checks
- **Not re-run in Wave 4.2:** `verify-wave4-acceptance.mjs` (latest run remains Wave 4.1 `task-19080`: `29/30 PASS`, `W4-T04 PARTIALLY VERIFIED`).
- **Source inspection only / not exercised concurrently in browser:** `W42-04-D` overlapping simultaneous clicks on `Keep latest saved version` (guarded by `conflictResolveSeqRef` + `isCurrentAttempt()`).
- **Mocked vs live:** All Playwright browser runs use mocked Firebase Auth and mocked `/api/**` routes. Wave 4.2 did not execute live Supabase Postgres writes, real Firebase token revocation (last verified in Wave 4 `W4-00-C`), or live Gemini/Groq requests (`AI-02`).
- **Environment gaps:** Firefox, WebKit/Safari, physical Android/iOS hardware, Google One Tap (`qa/phase2/devices.md`), screen readers, and `W4-T04` cold offline reload (Option A — no Service Worker offline shell) remain `NOT TESTED` / `BLOCKED` / `PARTIALLY VERIFIED`.
