# Resume Buddy V1 — Session Lifecycle Integrity Closure (`11-SESSION-GENERATION-CLOSURE.md`)

**Issue ID:** `PERSISTENCE-SESSION-P0`  
**Date:** `2026-12-29`  
**Branch / Base HEAD:** `performance/resume-buddy-optimization` @ `60a8193` (local uncommitted edits; zero commits, pushes, merges, deploys, prod DB migrations, or live AI calls)  
**Final Build Identity:** `.next/BUILD_ID` = `TnsZOyF51F-FnMuB62RXj`  
**Final Verdict:** **`READY FOR INDEPENDENT SESSION ACCEPTANCE`**  
**Release Gate:** **`HOLD`**

---

## 1. Original Independently Reproduced Failure

Prior to this closure (`BUILD_ID=36F6HJDsvKsOHDCPwHauX`), `discard_watermarks` protected against delayed same-writer resurrection inside a single session, but explicit logout wiped both `resume_drafts` and `discard_watermarks`. A frozen offline tab (`tab2`, `writer-A`, `baseRevision: 11`, `localRevision: 1`, `"FirstDraft"`) paused before its IndexedDB transaction could survive logout (`Sign Out` in `tab1`), re-authenticate as the same user (`synthetic-user-A`), unfreeze, release its old `saveLocalResumeDraft`, recreate `FirstDraft`, and silently auto-PATCH the revision-checking server (`11 → 12`, HTTP `200`).

## 2. Behavioral RED Evidence (`session-p0-evidence/red-sg01.log`)

Captured in real Chromium + real IndexedDB + CDP `Page.setWebLifecycleState({ state: "frozen" })` + actual dashboard `Account menu → Sign Out` + same-account login against unpatched `BUILD_ID=36F6HJDsvKsOHDCPwHauX` (`EXIT_CODE: 1`, `10.8s`):
```json
{
  "postLogoutDrafts": 0,
  "postLogoutWatermarks": 0,
  "postLogoutSessionMeta": [],
  "afterReleaseDrafts": 1,
  "afterReleaseWatermarks": 0,
  "afterReleaseSessionMeta": [],
  "tab2StatusText": "",
  "visibleTitle": "FirstDraft",
  "patches": [{"expectedRevision": 11, "title": "FirstDraft", "status": 200, "resultingRevision": 12}],
  "serverRevision": 12,
  "serverTitle": "FirstDraft"
}
```

## 3. Session Lifecycle Design (Option A — `DB_VERSION = 4`, Dedicated `session_meta` Store)

Extended the accepted durable discard watermark architecture (`discard_watermarks`) without replacing it:
- Added dedicated object store `session_meta` in `rb_workspace_drafts_v1` (**`DB_VERSION` bumped `3 → 4`**). Stale `v2`/`v3` tabs fail closed with `VersionError` instead of bypassing the session fence.
- Single lightweight **non-PII** coordination record (`key: "global_session"`):
  `{ key: "global_session", generation: number, nonce: string, state: "active" | "terminated", updatedAtMs: number }`.
- Contains **zero** PII (`uid`, `email`, `phone`, `name`, resume content, Firebase tokens, refresh tokens, or API keys).
- The random UUID `nonce` prevents generation reuse even after a full browser storage purge resets `generation` to `1` (confirmed by our model-based test at `seed=4 step=31` before fixing the test model's predictable nonce).
- Survives intentional deletion of `resume_drafts` and `discard_watermarks` during logout.

## 4. Operation Generation Capture Rules

- `AuthProvider.tsx` activates/joins the fence on initial session entry (`!prevUid && nextUid`) via **non-blocking** `activateOrReadLocalSessionFence()` (keeps existing active `{ generation, nonce }` for reloads and sibling tabs — `SG-07`, `SG-35`; never blocks rendering if IDB is slow or stalled).
- `useResumeDraft.ts` captures `sessionFenceRef` at origination (mount / `persistLocalBackup` / `keepServerVersion` / hydration) and **never** relabels an existing in-flight operation with a newer session generation.
- Module-level coordination uses `activeSessionFenceCache`, `sessionTerminatedInMemory`, and monotonic `lastInvalidatedGeneration` so a fresh tab load before `AuthProvider` finishes reading IDB defers cleanly to the atomic IDB check instead of falsely firing `"session ended"`, while genuine logout/switch invalidates in-memory immediately.
- Broadcast messages (`BroadcastChannel("rb-session-fence")`) notify active tabs synchronously; frozen tabs independently discover invalidation inside the atomic IndexedDB transaction upon resume.

## 5. Transactional Validation (Zero TOCTOU Gap)

Implemented in `src/lib/resume/local-drafts.ts`:
- `isSessionFenceAuthorized(captured, meta)`:
  - When `captured` is defined: requires `meta` present, `state === "active"`, and exact match on both `generation` and `nonce`. **Never auto-initializes missing `session_meta`** on behalf of an obsolete writer (`SG-24`).
  - When `captured` is undefined (isolated legacy/direct unit callers): rejects if `meta` exists with `state !== "active"`.
- Checked atomically **inside the same IndexedDB transaction** across:
  - `saveLocalResumeDraft` (`[resume_drafts, discard_watermarks, session_meta]`, `readwrite`) → returns `{ ok: false, reason: "skipped_session" }` before watermark or draft write.
  - `readLocalResumeDraftBranchesDetailed` (`[resume_drafts, discard_watermarks, session_meta]`, `readonly`) → returns `{ status: "skipped_session", branches: [], discardedBranches: [], watermarks: [] }`.
  - `markLocalDraftSnapshotsDiscarded` (`[resume_drafts, discard_watermarks, session_meta]`, `readwrite`) → aborts closed with `skipped_session` (prevents recreating watermarks post-logout, `SG-37`).
  - `deleteLocalResumeDraftBranchDetailed` (`[resume_drafts, session_meta]`, `readwrite`) → returns `skipped_session` when `options.sessionFence` is stale (`SG-16`).
- All 4 fail closed (`error`) if `session_meta` cannot be read (`SG-23`).

## 6. Logout, Account Switch & Token Refresh Behavior

- **Explicit logout (`AuthProvider.logout`):** single-flight `logoutInFlightRef` (`SG-32`), synchronously calls `invalidateLocalSessionInMemory(expectedGeneration)` + `broadcastLocalSessionEvent`, calls `terminateLocalSessionAndClearDrafts({ clearAll: true, expectedGeneration })` (atomic 3-store `readwrite` tx advancing `generation`, rotating `nonce`, setting `state: "terminated"`, clearing `resume_drafts` + `discard_watermarks`). Repeated/delayed duplicate logout with older `expectedGeneration` returns `skipped_newer` without clobbering a newer active session (`INV-S07`). Sign-out proceeds even if local IDB fails (`SG-21`, `SG-22`), logging a non-PII warning.
- **Account switch (`prevUid && prevUid !== nextUid`):** synchronously invalidates in-memory session and atomically rotates `session_meta` + wipes `prevUid` drafts/watermarks (`reactivate: Boolean(nextUid)`), blocking `A → B → A` (`SG-04`, `SG-05`).
- **Token refresh (`prevUid === nextUid`):** leaves `session_meta` untouched (`SG-25`).
- **Pending network ops (`useResumeDraft.ts`):** `sessionInvalidatedRef` and `isLocalSessionFenceCurrent` guard `persistLocalBackup`, `flush` (entry + post-`await patchResumeById` + reconnect/retry/visibility/pagehide/unmount), `queue`, `keepServerVersion`, hydration, and `fetchBroadcastRevision`. `src/lib/api/client.ts` was left untouched (preserving Commit B hash byte-for-byte).

## 7. Failure Handling & Migration (`v3 → v4`, `v2 → v4`, `v1 → v4`)

- `onupgradeneeded` non-destructively creates `session_meta` while preserving existing `resume_drafts` and `discard_watermarks` (and still migrating `v2` `discarded: true` rows into `discard_watermarks`).
- Verified in unit tests (`SG-v3->v4`) and real Chromium (`SG-07/SG-35 & v3 -> v4`, `DW-23/DW-35` `v2 → v4`, `wave4-1` `v1 → v4`).
- `QuotaExceededError` during logout (`SG-22`), unreadable `session_meta` (`SG-23`), and missing `session_meta` after storage reset (`SG-24`) all fail closed without false save success messages (`SG-40`).

## 8. Browser Regression Results (`07c-sg-repeat5-clean.log`, `BUILD_ID=TnsZOyF51F-FnMuB62RXj`)

| Scenario | Result | Evidence |
|---|---|---|
| `SG-01` (exact CDP frozen-tab logout + same-account login) | **`5/5` PASS** | `post-logout-empty 0 0`, `after-release 0 0`, `tab2` shows `Conflict`/not backed up, `0` PATCHes, server rev `11`, genuine new edit saves `11 → 12` (`7.6–8.6s`) |
| `SG-04/SG-05/SG-32/SG-36/SG-37` (`A → logout → B → logout → A`, zero PII) | **`5/5` PASS** | `G1` rejected while Bob logged in and after Alice re-login, `0` drafts, `0` watermarks, monotonic generation, `0` PATCHes (`4.8–6.0s`) |
| `SG-07/SG-35 & v3 → v4` (two tabs sharing active fence + migration) | **`5/5` PASS** | Tab 2 joined without rotating `generation`/`nonce`; shared edit saved `11 → 12`; v3 drafts & watermarks survived v4 upgrade and recovered `12 → 13` (`2.9–3.1s`) |

## 9. Unit & Model-Based Verification (`tests/wave4-6-discard-watermark.test.ts`)

- Added transactional fake-IDB tests covering `SG-02..SG-07`, `SG-13..SG-16`, `SG-21..SG-25`, `SG-28..SG-30`, `SG-32`, `SG-35..SG-37`, and `v3 → v4` migration.
- Extended the existing deterministic model-based state machine (zero duplicate system):
  - **Existing watermark model:** `1,500` seeds × `28` steps = **`42,000` transitions** (`INV-01..INV-18`, `0` violations).
  - **New session lifecycle model:** `1,500` seeds × `36` steps = **`54,000` transitions** (`LOGIN`, `LOGOUT_START`, `LOGOUT_COMMIT`, `LOGOUT_FAIL`, `SWITCH_ACCOUNT`, `TOKEN_REFRESH`, `SESSION_INVALIDATE`, `SESSION_REINITIALIZE`, `TAB_FREEZE`, `TAB_RESUME`, `STORAGE_PURGE`, `DELAYED_WRITE_RELEASE`, `EDIT`, `RECOVER`; `INV-S01..INV-S08`, `0` violations).
  - *Honesty note:* Both models simulate state in memory and cross-check the pure production predicates (`isWriteBlockedByWatermark` and `isSessionFenceAuthorized`) — they do **not** run real Chromium IndexedDB transactions per step. Actual transactional behavior is verified in the transactional fake-IDB unit tests and real Chromium E2E tests.

## 10. Integrated Regression Matrix (Initial & Clean Runs Separated)

Evidence directory: `C:\Users\vinay\.gemini\antigravity\brain\0723d7f8-49f4-40d5-8a98-7983b3a41668\session-p0-evidence\`

### Initial / Intermediate Runs (Preserved Verbatim)
- `red-sg01.log`: exit `1` — genuine behavioral RED (`afterReleaseDrafts: 1`, `patches: [{ expectedRevision: 11, title: "FirstDraft", status: 200, resultingRevision: 12 }]`).
- `01-lint.log`..`04-unit.log`: `lint=0`, `typecheck=2`/`build=1` (1 TS catch-branch typing error in `AuthProvider.tsx:123`), `unit=1` (model test caught nonce reuse after `STORAGE_PURGE` when using predictable `n-${gen}` instead of unique UUID).
- `01b-lint-clean.log`..`04b-unit-clean.log` (`BUILD_ID=4QIcKOLppMMoA3l2lWpV-`): `lint=0`, `typecheck=0`, `build=0`, `unit=1` (model test asserted cleared drafts after non-purging `SESSION_INVALIDATE`).
- `04c-unit-clean.log`: `unit=1` (model test asserted cleared drafts on idempotent duplicate `LOGOUT_COMMIT` after already-terminated state).
- `07-sg-repeat5.log` (`15/15` exit `0`), `08-e2e-21specs-clean.log` (`73/77` exit `1` — awaiting `activateOrReadLocalSessionFence()` inside `AuthProvider` blocked the 4 delayed-open hydration tests).
- `07b-sg-repeat5-clean.log` (`BUILD_ID=-0MfoSro8euctLOGiDuF2`, `15/15` exit `0`), `08b-e2e-21specs-clean.log` (`74/77` exit `1` — fresh-load `null` `activeSessionFenceCache` falsely tripped `isLocalSessionFenceCurrent` on 3 delayed-open tests).
- `08c-e2e-21specs-clean.log` (`BUILD_ID=TnsZOyF51F-FnMuB62RXj`, `76/77` exit `1` — `W42-02-F` detached `"Save now"` because its hook paused `AuthProvider`'s `open #1` instead of hydration `open #2`).
- `08d-e2e-21specs-clean.log` (`76/77` exit `1`) & `08e-e2e-21specs-clean.log` (`76/77` exit `1`): all `wave4-1`..`wave4-7` persistence tests passed **2× consecutively**; only `auth-redesign.spec.ts:268` hit transient Windows file-open locks writing `docs/auth-review/signin-mobile-light.png` / `signin-desktop-dark.png`.

### Final Verified Runs (`BUILD_ID=TnsZOyF51F-FnMuB62RXj`)
| Log | Exit | Result |
|---|---|---|
| `01d-lint-clean.log` | `0` | `0` errors, `2` warnings (pre-existing `qa/phase3/vitest.config.mts:2:1` + `useResumeDraft.ts:1597` `clearTimers` exhaustive-deps) |
| `02d-typecheck-clean.log` | `0` | Clean |
| `03d-build-clean.log` | `0` | `BUILD_ID=TnsZOyF51F-FnMuB62RXj` |
| `04d-unit-clean.log` / `04e-unit-clean.log` | `0` | **`47/47` files, `330/330` tests** (`8.14s`) |
| `05c-qa-clean.log` | `0` | **`7/7` files, `56` passed \| `1` skipped (`57`)** (`2.10s`) |
| `06c-qa3-clean.log` | `0` | **`1/1` file, `3/3` tests** (`655ms`) |
| `01e-lint-w42spec.log` & `02e-typecheck-final.log` | `0` | Clean (after `wave4-2-persistence.spec.ts` `open #2` hook fix) |
| **`07c-sg-repeat5-clean.log`** | `0` | **`15/15` passed (`1.7m`)** — 5 consecutive repeats of `SG-01`, `SG-04/05`, `SG-07/35/v3→v4` |
| `08d-e2e-21specs-clean.log` & `08e-e2e-21specs-clean.log` | `1` | **`76/77`** each (all persistence specs green both times; only transient Windows PNG lock in `auth-redesign.spec.ts:268`) |
| **`09-auth-redesign-rerun.log`** | `0` | **`4/4` passed (`9.9s`)** (reported separately — not merged into `08d`/`08e`) |

## 11. Exact Changed Files & SHA-256 (`session-p0-evidence/final-dirty-hashes.txt`)

- `src/lib/resume/local-drafts.ts`: `dcc623a827dbc6fdd03b0f049980c1d2dcff795e62ec6bf66ba58506ee17eaa4`
- `src/components/auth/AuthProvider.tsx`: `f0d17a444b23c64244508a0ebee00ae4b9f0a85bd87bc7040b3d1dc067e5d88f`
- `src/components/resumes/useResumeDraft.ts`: `da704872346787125a2523f0b233db70b9d8da5e8e413df80b9aabc534d9668f`
- `scripts/run-e2e-mocked.mjs`: `aaf9ef6f41cf9b6fa189617b25b27298b2a82b3f096e57af6937174678a95ea6`
- `tests/wave4-6-discard-watermark.test.ts`: `5784141b4ee547c32d31542cf490a81e76fc1c96831b2edafde9bd19f7f4c6a9`
- `tests/wave4-1-persistence-fixes.test.ts`: `d699e861a1a78e6d78465bff7c40180009a4c393298434a7852bf54f6f2b9808`
- `tests/e2e/wave4-2-persistence.spec.ts`: `08ed7b3ae6fd309858d17c4176f3827122e045adf188cdb5349532c9a4aa4920`
- `tests/e2e/wave4-6-discard-watermark.spec.ts`: `e1994fb9b2e2ad90c7912ad0cd9f7a47a0ac54e67750486eaf14bb7d74158b13`
- `tests/e2e/wave4-7-session-generation.spec.ts`: `222aab10f6f68233914bf838455b23ab89f4c1aba05a011182294595cee95bb5`

## 12. Preservation & Safety Verification

- **Commit A + B hashes:** `COMMIT_AB_LITERAL_CHECKED=23 MISMATCHES=0` (including `src/lib/api/client.ts` untouched).
- **Dependencies:** `PACKAGE_JSON_DIFF_LEN=0`.
- **Ports:** `PORTS_CLEAN=true` (`3000`, `3100`, `3114`, `3115`).
- **Workspace hygiene:** `qa/phase3/.app/`, `New Text Document.txt`, and historical QA JSONs untouched.

## 13. Remaining Confirmed Limitations

- Client-side guards cannot cancel or reverse an already in-flight HTTP `PATCH` committed by the server before logout completed (server-side token revocation remains tracked under `SEC-REV-01`).
- `src/lib/api/client.ts` was preserved untouched (Commit B hash), so in-flight `fetch` calls are ignored upon return via session-generation checks rather than aborted mid-socket via `AbortSignal`.
- `auth-redesign.spec.ts` writes PNGs directly into `docs/auth-review/`, causing occasional Windows file-open locks in long back-to-back runs (recommend extending `E2E_*_SHOTS_DIR` pattern to `auth-redesign.spec.ts` in a future test-hygiene commit).
- `08d`/`08e` both passed `76/77` (not an uninterrupted `77/77` single run due to that Windows PNG lock); `auth-redesign.spec.ts` passed `4/4` separately in `09-auth-redesign-rerun.log`.
- Non-blocking `react-hooks/exhaustive-deps` warning on `useResumeDraft.ts:1597` (`clearTimers`).
- Production gates remain open (`AI-02`, staging Firebase/Supabase verification, physical devices/One Tap, real screen readers, visual LibreOffice/Word DOCX check, `DB-010` rollout).

## 14. Reproducible Commands

```sh
npm run lint
npm run typecheck
npm run build
npm test
npx vitest run --config qa/vitest.qa.config.mts
npx vitest run --config qa/phase3/vitest.config.mts
node scripts/run-e2e-mocked.mjs --repeat=5 tests/e2e/wave4-7-session-generation.spec.ts
node scripts/run-e2e-mocked.mjs
```

## 15. Final Verdict

- **This closure:** **`READY FOR INDEPENDENT SESSION ACCEPTANCE`**
- **Production release gate:** **`HOLD`**
