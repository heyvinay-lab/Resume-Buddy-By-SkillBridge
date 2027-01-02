# Wave 4 — Verification Matrix, Closures & Performance Measurements

**Date:** `2026-12-24`  
**Release Gate:** **`HOLD`**  
**Evidence Sources:** `scratch/wave4-acceptance-results.json` (`2026-12-23T22:13:46.715Z`), `scratch/wave4-checkpoint/`, `wave4-verify/w4-conflict-dialog.png`, `wave4-verify/w4-final.pdf`, `verify-w4-auth-revocation.mjs`, Playwright E2E logs (`task-18562`, `task-18572`).

Allowed statuses: `PASS`, `FAIL`, `PARTIALLY VERIFIED`, `BLOCKED`, `NOT TESTED`, `DEFERRED`.

---

## 1. Local Checkpoint (Pre-Edit Safety Snapshot)

- **Path:** `C:\Users\vinay\.gemini\antigravity\brain\0723d7f8-49f4-40d5-8a98-7983b3a41668\scratch\wave4-checkpoint\`
- **Contents:** `tracked.patch` (`1,317,902` B), `status-manifest.txt`, `checkpoint-sha256.json`, `347` copied untracked files.
- **Verification:** SHA-256 `verified: true`, zero `.env*` secrets captured, zero Git commits executed.
- **Status breakdown (expanded `-uall`):** `717` entries (`122` modified tracked, `6` deleted tracked, `171` untracked `src/`, `35` untracked `tests/`, `272` untracked `docs/`, `94` untracked `qa/`, `17` other).

---

## 2. Previous Verification Closures (`W4-00-A`..`W4-00-D`)

| ID | Status | Evidence Summary |
|---|---|---|
| `W4-00-A` | `PASS` | Exact 13 remaining matrix failures extracted from `qa/phase2/matrix.json`: `gt-022` (`score_band_only`, 27 vs 35–78), `gt-024` (`strategy_only`, exp `transferable` act `direct`, 80), `gt-029` (`score_band_only`, 48 vs 50–100 — honest cap for missing `SQL`+`Kubernetes` after `expandRequirements` split `"Docker, SQL, and Kubernetes"`), `gt-072` (`strategy_only`, 31), `gt-075` (`both`, 12), `gt-077` (`score_band_only`, 74 vs 30–72, `strictOnly`), `gt-079` (`strategy_only`, 48), `gt-080` (`both`, 20), `gt-081` (`strategy_only`, 57), `gt-084` (`both`, 14), `gt-089` (`score_band_only`, 24), `gt-091` (`score_band_only`, 32), `gt-093` (`both`, 19). Fresh 8-case holdout: **`8/8`** (`Rust`/`FastAPI`/`Django` -> `direct`/`DIRECT_MATCH`; `Vue->Angular`, `Looker->Tableau` -> `transferable`/`TRANSFERABLE`; `Knitting->RN`, `Bookbinding->BPO`, `Illustration->Freight` -> `mismatch`/`UNVERIFIED`). |
| `W4-00-B` | `PARTIALLY VERIFIED` | Clean 14-spec / 39-test mocked prod E2E batch Run 1 (`task-18562`): **`38` passed, `1` failed** (`performance-caching.spec.ts:564` stale copy `"Couldn't save — retry"`). After updating `performance-caching.spec.ts:564` to assert `"Reconnecting…"` -> `"Couldn't save changes"`, Run 2 (`task-18572`): **`38` passed, `1` failed** (`auth-redesign.spec.ts:419` strict-mode duplicate `<p>Sign in again to continue.</p>` during `/sign-in?reason=expired` hydration — live proof of known `SIGNIN-SSR-01`; `performance-caching.spec.ts` `3/3` and `onboarding-freelancer.spec.ts` `1/1` passed). |
| `W4-00-C` | `PASS` | Live Postgres 16 + PostgREST + Firebase Auth Emulator (`demo-resume-buddy`) + Next dev using Admin SDK `revokeRefreshTokens(uid)` while resume remained active: `validPubStatus: 200`, `validGetStatus: 200`, `tamperedPutStatus: 401`, `emulatorDirectVerifyRevoked: { accepted: false, code: "auth/id-token-revoked" }`, `revokedPutStatus: 401`, `revokedDeleteStatus: 401`, `recordStillExistsStatus: 200`, `freshReauthRevokeStatus: 200`, `freshReauthDeleteStatus: 200`. |
| `W4-00-D` | `PASS` | Durable test created at `tests/e2e/onboarding-freelancer.spec.ts` and executed cleanly inside both 14-spec runs (`3.5s` / `3.7s`), asserting phone validation, `Freelancer` pressed state, conditional ordering (`Projects & experience` before `Education`), Back/forward draft preservation (`Denver, CO`), single `POST /api/onboarding` (`createCount === 1`), payload integrity, and `/dashboard` navigation. |

### Matching Target vs Regression Threshold Note (`W4-00-A`)
- **Original historical target:** `86` strict / `91` relaxed / `94` band
- **Live regression gate (`qa/regression-tests/reality.test.ts`):** `strict >= 86`, `relaxed >= 90`, `band >= 90`, `leaks === 0`
- **Current measured canonical result:** **`91` strict / `92` relaxed / `91` band / `0` leaks** (`+5` strict, `+1` relaxed, **`-3` score band** gap vs `94` explained strictly by honest missing-skill capping on `gt-029` after `expandRequirements` and strict scoring on `gt-022`, `gt-089`, `gt-091`, `gt-077`).

---

## 3. All 30 Wave 4 Acceptance Test Results (`W4-T01`..`W4-T30`)

Unbroken production `next start` + Playwright Chromium `1243` run (`29` `PASS`, `1` `PARTIALLY VERIFIED`, `0` `FAIL`):

| Test | Status | Verified Evidence |
|---|---|---|
| `W4-T01` | `PASS` | 60s continuous typing: `keystrokes: 214`, `patches: 17`, `matchesFinal: true`, `inputLagP95Ms: 28.44 ms`, `avgPayloadBytes: 84 B` |
| `W4-T02` | `PASS` | Immediate nav to `/dashboard` & reopen: `persisted: true` |
| `W4-T03` | `PASS` | Offline edit -> `"Offline — changes pending"` -> reconnect sync: `synced: true` |
| `W4-T04` | `PARTIALLY VERIFIED` | Cold reload while offline: `coldOfflineReloadSucceeded: false` (expected under selected Option A — no Service Worker offline shell) |
| `W4-T05` | `PASS` | 10 rapid edits w/ delayed API: `serverTitle: "Rapid-V10"`, `patchCount: 2` |
| `W4-T06` | `PASS` | Out-of-order delayed ack guard: `statusRightAfterOlderAck: "Saved on this device"`, `finalTitle: "Rapid-V10"` |
| `W4-T07` | `PASS` | Concurrent 2-tab edit conflict: `tab1Status: "All changes saved"`, `tab2Status: "Newer version available"`, `serverTitle: "Tab1 Title Winner"` |
| `W4-T08` | `PASS` | Conflict `Review` modal (`w4-conflict-dialog.png`): `dialogHasChoices: true` (`Close`, `Save my changes as a copy`, `Keep latest saved version`, `Changed areas`) |
| `W4-T09` | `PASS` | Offline stale `baseRevision` conflict on reopen: `status: "Newer version available"`, `localDraftPreserved: "Offline Stale Base Edit"`, then `Keep latest saved version` restored `Tab1 Title Winner` (`All changes saved`) |
| `W4-T10` | `PASS` | Single transient 503: `midStatus: "Reconnecting…"` -> `endStatus: "All changes saved"` |
| `W4-T11` | `PASS` | Repeated 503 failures: `totalAttempts: 4` (`1 + 3`), `afterWait: 4` (no loop), `status: "Couldn't save changes"` |
| `W4-T12` | `PASS` | Unavailable IndexedDB -> `{ ok: false, reason: "unavailable" }` (unit: `tests/wave4-data-reliability.test.ts`) |
| `W4-T13` | `PASS` | `QuotaExceededError` -> `{ ok: false, reason: "quota" }` (unit: `tests/wave4-data-reliability.test.ts`) |
| `W4-T14` | `PASS` | 401 session expiry: `status401: "Sign in again to continue syncing. Your edits remain stored on this device."`, `after401Count: 2`, `afterTypingCount: 2` (halted further background PATCHes), `recoveredOnRetry: true` |
| `W4-T15` | `PASS` | UI `Account menu -> Sign Out` + User B sign-in: `idbCountAfterSignOut: 0`, `blockedUserBFromUserA: true`, `leakedUserAText: false` |
| `W4-T16` | `PASS` | Edit tailored resume -> base title unchanged (`"UserA-Private-Marker"`) |
| `W4-T17` | `PASS` | Edit base resume -> Career Profile summary unchanged (`"Original Profile Summary"`) |
| `W4-T18` | `PASS` | Edit Career Profile via `/profile` API -> tailored resume title & summary unchanged |
| `W4-T19` | `PASS` | Repeated `Design`/`AI Edits`/`ATS`/`Edit` tab nav + 1 edit -> `patchesAfterNavAnd1Edit: 1` |
| `W4-T20` | `PASS` | Dense resume (15 projects, 50 skills, 4 roles): `inputLagMs: 70.1 ms`, `payloadBytes: 101 B` |
| `W4-T21` | `PASS` | `Ctrl+S` during in-flight PATCH: `maxConcurrentPatches: 1`, `patchCount: 1` |
| `W4-T22` | `PASS` | Undo + Redo while save pending: `serverTitle: "UndoRedo-Step-1"` |
| `W4-T23` | `PASS` | 4 offline/online flaps: `patchesOn4Flaps: 1` |
| `W4-T24` | `PASS` | Refresh after save: Studio & Dashboard agree (`"Flap-Test-Final"`) |
| `W4-T25` | `PASS` | Durable freelancer onboarding spec (`tests/e2e/onboarding-freelancer.spec.ts` `1/1`) |
| `W4-T26` | `PASS` | Cancel Delete dialog while unsaved edits exist: `stillExists: true` |
| `W4-T27` | `PASS` | `visibilitychange` (`hidden`) flush: `patchesOnHidden: 1` |
| `W4-T28` | `PASS` | Unknown IDB `schemaVersion: 99`: ignored safely, clean server title loaded |
| `W4-T29` | `PASS` | Stale ATS snapshot revision -> `update_needed`, score `null` (unit: `tests/wave4-data-reliability.test.ts`) |
| `W4-T30` | `PASS` | Synthetic E2E + selectable A4 PDF (`w4-final.pdf`): `83,834 B`, `1` page, `333` chars extracted via `unpdf`, `pdfHasCandidate: true`, `%PDF-` header valid |

---

## 4. Before / After Reliability & Performance Metrics

| Metric | Before Wave 4 | After Wave 4 |
|---|---|---|
| 60s continuous typing PATCH rate | Unbounded debounce-only / no max-wait guarantee | `214` keystrokes -> **`17` PATCHes** (`3.5s` max-wait), `inputLagP95Ms: 28.44 ms`, `avgPayloadBytes: 84 B` |
| Dense resume (15 projects, 50 skills, 4 roles) single-field edit | Full-risk lag without field-diff validation | **`70.1 ms`** input lag, **`101 B`** partial PATCH payload |
| Transient 503 failure behavior | Immediate failed state (`"Couldn't save — retry"`) | Bounded backoff (`1 + 3 = 4` attempts max, `Retry-After` honored), `"Reconnecting…"` -> `"Couldn't save changes"` |
| `401` session expiration | Continued background retries possible | Halts background writes (`reauthBlocked = true`), shows `/sign-in` + `Retry sync` |
| Offline stale `baseRevision` reopen | Could attempt silent blind overwrite / miss conflict | Surfaces `conflict` (`offline_stale_base`) with `localDraftPreserved` + `Review` modal |
| `4` rapid offline/online flaps | Potential reconnect burst | **`1` debounced PATCH** (`250ms` reconnect debounce) |
| Sign-out local draft hygiene | Verified in Waves 1–3 | Re-verified via UI sign-out (`idbCountAfterSignOut: 0`, `leakedUserAText: false`) |

---

## 5. Automated Test & Build Gates

| Check | Outcome |
|---|---|
| `npm run lint` | `PASS` (`0` errors, `1` pre-existing warning in `qa/phase3/vitest.config.mts`) |
| `npm run typecheck` | `PASS` (`0` errors) |
| `npm test` | `PASS` (`36/36` files, `245/245` tests; incl. `wave4-data-reliability.test.ts` `5/5`, `resumes-draft-hook.test.ts` `3/3`) |
| `npm run build` | `PASS` (`45/45` routes, `23s`) |
| `npx vitest run --config qa/vitest.qa.config.mts` | `PASS` (`7/7` files, `56` passed, `1` skipped) |
| `npx vitest run --config qa/phase3/vitest.config.mts` | `PASS` (`1/1` file, `3/3` tests) |
| Mocked prod E2E (`14` specs / `39` tests, Run 2) | `38` passed, `1` failed (`auth-redesign.spec.ts:419` `SIGNIN-SSR-01` duplicate SSR `<p>`) |

---

## 6. Remaining Limitations & Deferred Decisions

- **Cold offline reload (`W4-T04`):** Fails without a Service Worker shell (intentional Option A choice).
- **`SIGNIN-SSR-01` (P2):** `/sign-in?reason=expired` renders duplicate SSR + hydrated elements (`auth-redesign.spec.ts:419` strict-mode violation observed in Run 2); queued for Waves 5–7.
- **`saveCopy` metadata fields:** `ResumeStudio.tsx:467` omits `spacing_mode`, `job_title`, and `job_description` on duplicate copy (minor; left untouched pending approval).
- **Browser/Device Coverage:** Only Chromium `1243` executed; Firefox, WebKit/Safari, real Android/iOS hardware, Google One Tap on staging, screen readers, and Linux Poppler remain `NOT TESTED` / `BLOCKED`.
- **Owner-Gated:** Production DB migration (`010_performance_indexes.sql`), live Gemini/Groq requests (`AI-02`), deployments, Git commits, and Waves 5–10 remain **NOT APPROVED / HOLD**.
