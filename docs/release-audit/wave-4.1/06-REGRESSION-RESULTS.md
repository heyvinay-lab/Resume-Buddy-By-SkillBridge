# Wave 4.1 — Regression Results

**Date:** `2026-12-24`  
**Branch / HEAD:** `performance/resume-buddy-optimization` / `f4fdbb2` (pre-existing dirty working tree preserved; zero commits)  
**Canonical source:** `src/` (`qa/phase3/.app/` untouched)

## Executed Suites

| Check / Suite | Status | Result | Task / Timestamp |
|---|---|---|---|
| `npm run typecheck` (`next typegen && tsc --noEmit`) | `PASS` | Exit `0`, `0` TypeScript errors | `task-19037` |
| `npm run build` (`next build` Turbopack) | `PASS` | Exit `0`, `45/45` routes compiled | `task-19037` |
| `npm run lint` (`eslint`) | `PASS` | Exit `0`, `0` errors, `1` pre-existing warning (`qa/phase3/vitest.config.mts`) | `task-19021` (no `src/` changes since) |
| `npm test` (root Vitest) | `PASS` | **`39/39` files, `256/256` tests** (`10.30s`) | `task-19056` |
| `npx vitest run --config qa/vitest.qa.config.mts` | `PASS` | **`7/7` files, `56 passed \| 1 skipped`** (`3.35s`) | `task-19056` |
| `npx vitest run --config qa/phase3/vitest.config.mts` | `PASS` | **`1/1` file, `3/3` tests** (`1.33s`) | `task-19056` |
| `wave4-1-persistence.spec.ts` (initial GREEN) | `PASS` | **`8/8` tests** (`18.6s`) | `task-19050` |
| Full mocked prod E2E batch (`15` specs, `run-e2e-prod-mocked.mjs`) | `PASS` | **`47/47` tests** (`4.0m`, `0` failures, `0` flakes) — includes `help-redesign.spec.ts` `5/5`, `auth-redesign.spec.ts` `4/4`, `wave4-1-persistence.spec.ts` `8/8` | `task-19068` |
| Full `verify-wave4-acceptance.mjs` (incl. 60s `W4-T01`) | `PASS` (`W4-T04` `PARTIALLY VERIFIED`) | **`29/30 PASS`, `1/30 PARTIALLY VERIFIED` (`W4-T04` Option A), `0 FAIL`** (`2m29s`) | `task-19080` |
| Repeated Wave 4.1 race check (2 consecutive extra runs) | `PASS` | Run 1: **`8/8`** (`17.7s`); Run 2: **`8/8`** (`17.8s`) → **`32/32` total consecutive passes across 4 runs** | `task-19085` |

## New Tests Added in Wave 4.1
- `tests/wave4-1-persistence-fixes.test.ts` (`7` tests — Fixes 1–7 pure invariants, fake-IDB v1→v2 upgrade/branches/ownership/ordering, `deriveSavePresentation`, `ResumeCreateSchema`, `buildConflictCopyPayload`)
- `tests/wave4-1-api-copy.test.ts` (`3` tests — `POST /api/resumes` server route tailored copy preservation, foreign `source_resume_id` `404`, spoofed field stripping, legacy `manual` compatibility)
- `tests/e2e/wave4-1-persistence.spec.ts` (`8` tests — real Chromium deterministic race schedules for Fixes 1, 1b, 2, 3, 4, 5 [both orders], 6, and 7)

## Existing Tests Updated in Wave 4.1
- `tests/wave5-closures.test.ts` — replaced omission assertions with owner-approved tailored metadata preservation contract.
- `tests/wave4-data-reliability.test.ts` — bumped quota test fixture `localRevision: 5` (after earlier `localRevision: 4`) so our new Fix 2 same-base `localRevision` ordering guard lets it reach `store.put(...)` quota error.
- `tests/e2e/performance-caching.spec.ts` — updated `"Offline — changes pending"` to truthful `"Offline — changes saved on this device."`, opened `rb_workspace_drafts_v1` without pinned version `1`, queried by `(uid, resumeId)` instead of single legacy key.
- `tests/e2e/v1-stabilization.spec.ts` — opened `rb_workspace_drafts_v1` without pinned version `1`, queried by `(uid, resumeId)`.
- `scratch/verify-wave4-acceptance.mjs` — opened `rb_workspace_drafts_v1` without pinned version `1` and created `by_uid_resume` index when bootstrapping fresh DB.
- `scratch/run-e2e-prod-mocked.mjs` — registered `tests/e2e/wave4-1-persistence.spec.ts` as the 15th E2E spec.

## Explicit Test Boundaries
- Mocked Firebase Auth + mocked API routes were used for all Playwright browser runs (`wave4-1-persistence.spec.ts`, `run-e2e-prod-mocked.mjs`, `verify-wave4-acceptance.mjs`).
- Live Postgres 16 + Firebase Auth Emulator revocation proof (`W4-00-C`) was verified in Wave 4 and not re-executed in Wave 4.1.
- Production Supabase DB, live Gemini/Groq APIs, Firefox, WebKit/Safari, real mobile hardware, Google One Tap, and screen readers remain `NOT TESTED` / `BLOCKED`.
