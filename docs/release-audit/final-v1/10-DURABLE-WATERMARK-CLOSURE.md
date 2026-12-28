# Resume Buddy V1 — Durable Discard Watermark & Persistence Invariant Closure (`10-DURABLE-WATERMARK-CLOSURE.md`)

**Issue ID:** `PERSISTENCE-WATERMARK-P0` (follows `PERSISTENCE-DISCARD-P0`)  
**Date:** `2026-12-28`  
**Branch / Base HEAD:** `performance/resume-buddy-optimization` @ `60a8193` (local uncommitted edits; zero commits, pushes, merges, deploys, prod DB migrations, or live AI calls)  
**Final Build Identity:** `.next/BUILD_ID` = `36F6HJDsvKsOHDCPwHauX`  
**Final Verdict:** **`READY FOR INDEPENDENT WATERMARK ACCEPTANCE`**  
**Release Gate:** **`HOLD`**

---

## 1. Defect Summary & Reproduction (`red-dw01.log`)

Following acceptance of `DS-01`, an independent delayed-writer race was reproduced twice in real Chromium + IndexedDB against `BUILD_ID=bbqlPnlqTVBK4vBBWTbbz`:
1. Open `tab2` on server resume `synthetic-resume-01` (`revision: 11`, `"Accepted Server Content"`), force writer `writer-A`, edit to `"FirstDraft"` (`baseRevision: 11`, `localRevision: 1`), and pause the canonical `saveLocalResumeDraft` `open.onsuccess` callback **before** its IndexedDB `readwrite` transaction starts.
2. In `tab1`, seed `writer-A` (`"FirstDraft"`) and `writer-B` (`"SecondDraft"`), execute `DS-01` (discard `FirstDraft` with `AbortError`, reload, discard `SecondDraft`, reload until `resume_drafts` has `0` rows and `0` PATCHes).
3. Release `tab2`'s paused `saveLocalResumeDraft`.
4. **Observed RED (`watermark-p0-evidence/red-dw01.log`, exit `1`, `6.3s`):** `saveLocalResumeDraft` succeeded, recreated `{ key: "synthetic-user-A:synthetic-resume-01:writer-A", dirty: true, discarded: false, title: "FirstDraft" }`, and reloading `tab1` loaded directly into `heading "Resume studio: FirstDraft"`.

## 2. Root Cause

- Prior discard protection stored `dirty: false, discarded: true` on the draft row itself in `resume_drafts`.
- Physical cleanup (`deleteLocalResumeDraftBranchDetailed`) deleted that row once storage recovered, erasing all record of which `(uid, resumeId, writerId, writerGeneration)` local revisions had already been discarded.
- `saveLocalResumeDraft` checked staleness solely against an existing row in `resume_drafts`. Once the row was gone, a delayed write from the same writer looked indistinguishable from a brand-new offline draft.

## 3. Chosen Architecture (Option A — `DB_VERSION = 3`, Dedicated `discard_watermarks` Store)

Chose a dedicated object store `discard_watermarks` in `rb_workspace_drafts_v1` with **`DB_VERSION` bumped `2 → 3`**:
- **Fail-closed legacy-tab isolation:** Older v2 tabs cannot silently bypass watermarks; attempting to open the upgraded v3 database fails closed with `VersionError` instead of writing an unguarded draft row.
- **Zero payload pollution:** `resume_drafts` continues to hold only draft records (no mixed record shapes).
- **Tiny durable footprint:** Each watermark stores only metadata (`key`, `uid`, `resumeId`, optional `writerId`, `writerGeneration`, `discardedThroughLocalRevision`, `discardedBaseRevision`, `discardedAgainstServerRevision`, `recordedAtMs`) — zero resume JSON duplication.
- **Indexes:** `by_uid` (`"uid"`) and `by_uid_resume` (`["uid", "resumeId"]`).

## 4. Formal Ordering, Normalization & Monotonicity Rules

Implemented in `src/lib/resume/local-drafts.ts`:
- `normalizeWriterId(val)`: maps empty string `""` and non-string values to `undefined`, preventing divergence between `""` and legacy `undefined` keys.
- `makeDiscardWatermarkKey(uid, resumeId, writerId?)`: `${uid}:${resumeId}:${normalizeWriterId(writerId) ?? "__legacy__"}`.
- `isWriteBlockedByWatermark(incoming, watermark)`:
  - Matches exact `(uid, resumeId, normalizeWriterId(writerId))`.
  - If `incoming.writerGeneration < watermark.writerGeneration` → **blocked**.
  - If `incoming.writerGeneration > watermark.writerGeneration` → **allowed** (new writer lifecycle).
  - Same generation → `incoming.localRevision <= watermark.discardedThroughLocalRevision` is **always blocked**, regardless of `incoming.baseRevision` (closes rebased delayed-write attacks, `DW-08`).
- `advanceDiscardWatermark(existing, incoming)`: strictly monotonic and idempotent (never lowers `writerGeneration`, `discardedThroughLocalRevision`, `discardedBaseRevision`, `discardedAgainstServerRevision`, or `recordedAtMs`).

## 5. Atomic Transaction Boundaries (Zero TOCTOU Gap)

- **`saveLocalResumeDraft`:** Single `readwrite` transaction spanning `[STORE_NAME, WATERMARK_STORE_NAME]`. Reads both `resume_drafts.get(key)` and `discard_watermarks.get(wmKey)` inside the same transaction. Any read error or quota error aborts closed. Checks `isWriteBlockedByWatermark` and existing row staleness/discard state before `draftStore.put`. Returns `{ ok: false, reason: "skipped_stale" }` on block and accurately classifies `QuotaExceededError` as `{ ok: false, reason: "quota" }`.
- **`readLocalResumeDraftBranchesDetailed`:** Single `readonly` transaction spanning `[STORE_NAME, WATERMARK_STORE_NAME]`. Returns `{ status, branches, discardedBranches, watermarks }`. Fails closed (`status: "error"`, empty arrays) if either store errors. Classifies any draft row suppressed by its watermark into `discardedBranches`, even if `row.discarded` is `false`.
- **`markLocalDraftSnapshotsDiscarded`:** Single `readwrite` transaction spanning `[STORE_NAME, WATERMARK_STORE_NAME]`. Reads drafts and watermarks, checks `canCommitNow()` and `matchesLocalDraftSnapshot`, accumulates watermark advancements via a per-`wmKey` deduplication `Map` (so multiple targets sharing one writer in the same batch advance monotonically), writes `discard_watermarks` (even if the draft payload row was already deleted), and marks existing draft rows `dirty: false, discarded: true`.
- **`deleteLocalResumeDraftBranchDetailed`:** Touches **only** `resume_drafts`; **never deletes** `discard_watermarks`.
- **`deleteLocalResumeDraft` (unguarded full-resume delete), `clearUserLocalDrafts`, `clearAllLocalDrafts`:** Clean **both** `resume_drafts` and `discard_watermarks` atomically (with cursor fallbacks when indexes are unavailable), preserving sign-out/account-deletion/resume-deletion privacy.

## 6. Non-Destructive v2 → v3 Upgrade Migration

Inside `openDraftDb().onupgradeneeded`:
- Creates `resume_drafts` (if absent) and `discard_watermarks` with `by_uid` and `by_uid_resume` indexes.
- Scans `resume_drafts` via cursor; migrates every existing `discarded === true` record into `discard_watermarks` using `advanceDiscardWatermark` without modifying or deleting any existing draft content.
- Verified in both transactional unit tests (`DW-31..DW-40`) and real Chromium IndexedDB (`DW-23 & DW-35`, plus existing `wave4-1` v1 → v3 upgrade test).

## 7. Failure & Interruption Handling

- **`QuotaExceededError` writing `discard_watermarks` (`DW-15`):** Transaction aborts atomically; draft stays `dirty: true, discarded: false`, no watermark is written, conflict dialog stays open with `"Your changes have not been discarded"`, `0` PATCHes.
- **Watermark store read error (`DW-16`):** Both `saveLocalResumeDraft` and `readLocalResumeDraftBranchesDetailed` fail closed (`0` auto-apply, `0` PATCHes). Verified in real Chromium with `sessionStorage`-persisted `IDBIndex.prototype.getAll` fault injection and hit-count assertion (`>= 1`).
- **`AbortError` on draft cleanup delete (`DW-01`, `DW-18`):** Watermark remains durable; subsequent reload cleans `resume_drafts` to `0` rows while retaining the watermark.
- **Blocked open / missing IndexedDB (`DW-19`, `DW-21`):** Resolves `{ status: "error" | "unavailable" }` fail-closed.

## 8. `DW-01 .. DW-40` Coverage Matrix

| Range | Coverage | Verification Layer |
|---|---|---|
| `DW-01` | Delayed canonical `saveLocalResumeDraft` released after `resume_drafts` purged to `0` rows → rejected `skipped_stale`, `tab2` shows `Conflict` / `not backed up`, `0` PATCHes, server rev `11`, genuine post-reload edit saves `11 → 12` | Chromium E2E (**5/5 repeats** + 20-spec batch) & unit |
| `DW-02..DW-04` | Duplicate, lower, and equal `localRevision` writes rejected after deletion | Unit (`wave4-6-discard-watermark.test.ts`) |
| `DW-05..DW-07` | Genuine newer `localRevision` (even identical content hash) and unrelated writers accepted & recoverable | Chromium E2E (**5/5 repeats** + 20-spec batch) & unit |
| `DW-08` | Rebased stale write (`localRevision: 1`, bumped `baseRevision: 15/99`) still blocked | Chromium E2E (**5/5 repeats** + 20-spec batch) & unit |
| `DW-09..DW-12` | `writerGeneration` isolation, legacy `""` → `__legacy__` normalization, account & resume isolation | Unit (`wave4-6-discard-watermark.test.ts`) |
| `DW-13..DW-14` | Monotonic `advanceDiscardWatermark` and same-batch multi-target `wmKey` dedup | Unit (`wave4-6-discard-watermark.test.ts`) |
| `DW-15` | `QuotaExceededError` on `discard_watermarks` rolls back discard atomically | Chromium E2E (**5/5 repeats** + 20-spec batch) & unit |
| `DW-16` | Watermark read error fails closed (`0` auto-apply, `0` PATCHes) | Chromium E2E (**5/5 repeats** + 20-spec batch) & unit |
| `DW-17..DW-18` | `AbortError` during cleanup leaves watermark & non-recoverable row intact | Chromium E2E (`DW-01`, `DS-03`) & unit |
| `DW-19..DW-21` | Missing IDB, empty `resume_drafts` with retained watermark, blocked open fail closed | Chromium E2E (`DW-20`, **5/5 repeats**) & unit |
| `DW-22..DW-26` | Cross-writer isolation, unguarded resume delete, `clearUserLocalDrafts`, `clearAllLocalDrafts` clean both stores without cross-user/resume leaks | Chromium E2E (`DW-23`) & unit |
| `DW-27..DW-35` | Non-destructive v2 → v3 upgrade preserving active drafts & migrating `discarded: true` rows; v1 → v3 in `wave4-1` | Chromium E2E (`DW-35` **5/5**, `wave4-1`) & unit |
| `DW-36..DW-40` | Controller invariants (`conflict_ambiguous_discard_history`, stale revision rejection, undo A→B→A dirty flag, snapshot matching) | Unit (`wave4-6-discard-watermark.test.ts`) |

## 9. Bounded Deterministic Model-Based State-Machine Testing (`INV-01 .. INV-18`)

Implemented in `tests/wave4-6-discard-watermark.test.ts` (zero new dependencies; Mulberry32 PRNG, seeds `1..1500`):
- **Scope:** `1,500` seeded deterministic sequences × `28` steps = **`42,000` transitions** (`1.93s`).
- **Operations (`16`):** `EDIT`, `SAVE_START` (including adversarial delayed `baseRev` bump), `SAVE_COMPLETE`, `SAVE_FAIL`, `DISCARD_START`, `DISCARD_COMMIT`, `DISCARD_ABORT`, `CLEANUP`, `RELOAD`, `TAB_CLOSE`, `TAB_REOPEN`, `NEW_WRITER`, `BROADCAST_REVISION`, `RECOVER`, `RECONNECT`, `AUTH_CHANGE`.
- **Oracle:** Independent pure TypeScript reference model (does **not** call production code to compute expected outcomes).
- **Invariants (`INV-01 .. INV-18`):** Checked after every single step — no discarded revision active in `drafts` (`INV-01/02`), no active draft at/below watermark (`INV-03`), watermarks never deleted (`INV-04`) or regressed (`INV-05a/b/c`), zero resurrected/PATCHed discarded revisions (`INV-06/07`), production `isWriteBlockedByWatermark` agrees with independent reference predicate (`INV-11`), strict `(uid, resumeId, writerId)` key scoping (`INV-15/16`), monotonic `serverRev` (`INV-17`), non-empty writer set (`INV-18`). Result: **`0` violations across `42,000` transitions**.

## 10. Permanent Repo-Contained E2E Runner

Added [`scripts/run-e2e-mocked.mjs`](../../../scripts/run-e2e-mocked.mjs) so reviewers no longer rely on scratch runners:
- Serves compiled `.next/` on `127.0.0.1` (`E2E_PORT`, default `3114`), zero secrets, zero live AI.
- Supports default 20-spec batch, single-spec args, `--repeat=N`, and `os.tmpdir()` screenshot directory.

## 11. Complete Raw-Logged Verification Matrix (Initial Runs & Clean Reruns Reported Separately)

Evidence directory: `C:\Users\vinay\.gemini\antigravity\brain\0723d7f8-49f4-40d5-8a98-7983b3a41668\watermark-p0-evidence\`

### Initial Runs (Preserved Verbatim)
| Log | Exit | Result | Notes |
|---|---|---|---|
| `red-dw01.log` | `1` | **RED reproduced** | Delayed `writer-A` write recreated active `FirstDraft` (`dirty: true`), `tab1` loaded `"Resume studio: FirstDraft"` |
| `01-lint.log` | `1` | `1` error, `1` warn | `prefer-const` in new `tests/wave4-6-discard-watermark.test.ts:129` |
| `02-typecheck.log` | `2` | `5` TS errors | New test-file typings (`crypto.randomUUID` cast, fake IDB `openReq` fields) |
| `03-build.log` | `1` | Type-check failed | Same `5` TS errors in new test files (zero `src/` errors) |
| `04-unit.log` | `1` | `45/47` files (`324/326`) | `wave4-1-persistence-fixes.test.ts:335` expected DB version `2` (now `3`); `resumes-draft-hook.test.ts:266` expected `"error"` for thrown `QuotaExceededError` (now accurately `"quota"`); new `wave4-6` passed `7/7` (`42,000` transitions) |
| `07-dw01-repeat5.log` | `1` | `15/25` passed | `DW-01` **5/5**, `DW-15` **5/5**, `DW-23/35` **5/5**; `DW-06` and `DW-16` failed 5/5 due to test-setup defects (`baseRevision: 11` auto-applied instead of opening Review dialog; `window.__dwFailWmRead` wiped across `page.goto`) |
| `08-e2e-20specs-clean.log` | cancelled | `70/70` before cancel | Cancelled at test 71 (`DW-06` setup timeout) after confirming root cause |

### Final Clean Runs (Same `BUILD_ID=36F6HJDsvKsOHDCPwHauX`)
| Log | Exit | Result | Notes |
|---|---|---|---|
| `01b-lint-clean.log` | `0` | `0` errors, `1` pre-existing warn | `qa/phase3/vitest.config.mts:2:1` |
| `02b-typecheck-clean.log` | `0` | Clean | Before final spec-only tweak |
| `03b-build-clean.log` | `0` | `BUILD_ID=36F6HJDsvKsOHDCPwHauX` | Compiled cleanly with zero `src/` edits afterward |
| `04b-unit-clean.log` | `0` | **`47/47` files, `326/326` passed** (`8.13s`) | Includes `1,500`-seed / `42,000`-transition model-based test |
| `05-qa.log` | `0` | **`7/7` files, `56` passed \| `1` skipped (`57`)** (`2.26s`) | Unchanged QA matcher matrix |
| `06-qa3.log` | `0` | **`1/1` file, `3/3` passed** (`618ms`) | Unchanged Phase 3 regression |
| `01c-lint-spec.log` | `0` | Clean | After `DW-06` / `DW-16` test-setup edits |
| `02c-typecheck-final.log` | `0` | Clean | Final `next typegen && tsc --noEmit` |
| **`07b-dw-repeat5-clean.log`** | `0` | **`25/25` passed (`1.5m`)** | **5 consecutive isolated runs** of all 5 watermark E2E tests |
| **`08b-e2e-20specs-clean.log`** | `0` | **`74/74` passed (`4.1m`, `0` failed, `0` skipped, `0` flaky, `0` reruns)** | Clean unbroken **20-spec** Chromium E2E batch |

## 12. Changed Files & SHA-256 (`watermark-p0-evidence/final-dirty-hashes.txt`)

- `src/lib/resume/local-drafts.ts`: `ff15351b088c24f7c18aea28ed6388e1c70999236dfb8968744519aea9eb05c7`
- `scripts/run-e2e-mocked.mjs`: `57544024acbdcc0596ea277636ea8c75fd1f39988f40ce434c3acaf14e43f97a`
- `tests/wave4-6-discard-watermark.test.ts`: `6e40fa20cefac6c78a3217efc4e0605c82f2d9c05139a7321da17450a0fdc355`
- `tests/e2e/wave4-6-discard-watermark.spec.ts`: `b9b57c026517175ae5bf034a6c4e1547fe0237112e8755d87e654d9a06dc18e7`
- `tests/e2e/wave4-1-persistence.spec.ts`: `11a14f661e86e3a5041e1175453f052618315718f80ad7a467dc2908b8f47118` (removed hardcoded `, 2` pin at `:721`; `:580` kept `, 1` for v1→v3 migration)
- `tests/e2e/wave4-2-persistence.spec.ts`: `67902d2c53c54a23945dd2b71df26cd752c422045707079a48b3fcf32fa818d0` (removed hardcoded `, 2` pin at `:339`)
- `tests/e2e/wave4-3-conflict-race.spec.ts`: `22517a3a87de9d9981abc101ebb033fcafbf01b1233ce8d718e33dfa2e322819` (removed hardcoded `, 2` pin at `:204`)
- `tests/e2e/wave4-4-durability-p0.spec.ts`: `de797ae002eef46a7a4f1d5a6e98c76cf5935914817e7711726dd3dc68846e4d` (removed hardcoded `, 2` pins at `:240` & `:643`)
- `tests/resumes-draft-hook.test.ts`: `2733c42b25a605d91786b994f801bec0f773af4e534deadffa78a4fa807b08b0` (assert accurate `reason: "quota"` for `QuotaExceededError`)
- `tests/wave4-1-persistence-fixes.test.ts`: `6820aacbe9cc43fe405a0b949caf2a22f193d1f79010ca922c4ebd315a4b2d16` (assert DB version `3`)

## 13. Preservation & Safety Verification

- **Commit A + B preservation:** `COMMIT_AB_LITERAL_CHECKED=23 MISMATCHES=0` against `baseline-commit-ab-hashes.txt`.
- **Dependencies:** `PACKAGE_JSON_DIFF_LEN=0` (zero new packages installed).
- **Ports / processes:** `PORTS_CLEAN=true` (`3000`, `3100`, `3114`, `3115`).
- **Workspace hygiene:** `qa/phase3/.app/`, `New Text Document.txt`, and historical QA JSONs untouched. Zero commits, pushes, merges, deploys, DB migrations, or live AI calls.

## 14. Remaining Limitations & Residual Risks

- Bounded model-based testing validates our independent reference state machine and `isWriteBlockedByWatermark` agreement across `42,000` transitions; it is not a formal proof across all real browser process crashes or OS power-loss events.
- Watermark records remain tiny (~200 B per discarded writer) and persist until full resume deletion, sign-out (`clearUserLocalDrafts`), or `clearAllLocalDrafts`. No time-based pruning is performed so delayed tabs can never resurrect old drafts after an arbitrary idle window.
- Real cross-device / multi-tab Firefox & WebKit, physical hardware, live staging Firebase/Supabase, `AI-02`, and `DB-010` remain open owner-gated release items.

## 15. Final Verdict

- **This closure:** **`READY FOR INDEPENDENT WATERMARK ACCEPTANCE`**
- **Production release gate:** **`HOLD`**
