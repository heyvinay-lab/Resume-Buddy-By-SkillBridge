# Resume Buddy V1 — Final P0 Discard Persistence Closure (`09-DISCARD-PERSISTENCE-CLOSURE.md`)

**Issue ID:** `PERSISTENCE-DISCARD-P0`  
**Date:** `2026-12-28`  
**Branch / Base HEAD:** `performance/resume-buddy-optimization` @ `60a8193` (local uncommitted edits; zero commits, pushes, merges, deploys, DB migrations, or live AI calls)  
**Final Build Identity:** `.next/BUILD_ID` = `bbqlPnlqTVBK4vBBWTbbz`  
**Final Verdict:** **`READY FOR INDEPENDENT DISCARD ACCEPTANCE`**  
**Release Gate:** **`HOLD`**

---

## 1. Independent Defect Reproduction

With server state `synthetic-resume-01` (`revision: 11`, `"Accepted Server Content"`) and two independent dirty IndexedDB branches at `baseRevision: 11` (`writer-A` `"FirstDraft"` and `writer-B` `"SecondDraft"`):
1. User selects `FirstDraft` → clicks `Keep latest saved version`; cleanup `delete` fails with `AbortError`. Both records remain in IndexedDB.
2. User reloads; resolves `SecondDraft` → clicks `Keep latest saved version`; cleanup `delete` succeeds.
3. User reloads again; `FirstDraft` is now the sole remaining dirty branch at `baseRevision: 11` (matching server `revision: 11`).
4. Hydration auto-applies `FirstDraft` and sends an unrequested `PATCH` with `expectedRevision: 11`.
5. A realistic optimistic revision-checking server accepts it (`HTTP 200`), increments server `revision` to `12`, and silently overwrites `"Accepted Server Content"`.

## 2. Root Cause

- `pendingObsoleteCleanupRef` in `src/components/resumes/useResumeDraft.ts` existed only in memory and was lost across reload.
- Physical deletion was attempted post-commit without first recording a durable exact-snapshot discard decision.
- When physical deletion failed with `AbortError`, the discarded record stayed `dirty: true` and indistinguishable from a legitimate recoverable offline draft on the next reload.
- `shouldAutoApplyRecoveredDraft` had no guard for remaining sibling dirty drafts when a discarded draft coexisted for the same `(uid, resumeId)`.

## 3. Original Failing Behavioral Evidence (RED)

- **Raw log:** `discard-p0-evidence/red-ds01.log` (run against unpatched `.next/` build, exit `1`, `4.8s`).
- **Observed failure in `tests/e2e/wave4-5-discard-p0.spec.ts` (`DS-01 & DS-02`):**
  ```
  Error: Unexpected PATCH requests: [{"url":"http://127.0.0.1:3114/api/resumes/synthetic-resume-01","expectedRevision":11,"title":"FirstDraft","summary":"FirstDraft","status":200,"resultingRevision":12}]
  Expected length: 0
  Received length: 1
  ```

## 4. Chosen Persistence Architecture

In-place atomic exact-snapshot discard transition inside the existing `rb_workspace_drafts_v1` IndexedDB store (`resume_drafts`, **`DB_VERSION` unchanged at `2`**):
- Avoids a `DB_VERSION` bump (zero `VersionError` risk with open v2 tabs or existing v2 helpers).
- Avoids duplicating resume content JSON.
- Avoids introducing a second competing database or object store.
- Keeps existing indexes (`by_uid`, `by_uid_resume`), `clearUserLocalDrafts(uid)`, and `deleteLocalResumeDraft(uid, resumeId)` automatically aligned.
- Adds optional fields `discarded?: boolean`, `discardedAtMs?: number`, and `discardedAgainstServerRevision?: number` to `LocalResumeDraftRecord`.

## 5. Exact Durable Decision Boundary

Inside `keepServerVersion` (`src/components/resumes/useResumeDraft.ts`):
1. `fetchResumeById` → `checkCommitGate`.
2. Non-destructive read-only `readLocalResumeDraftBranchesDetailed` → `checkCommitGate` → `matchesLocalDraftSnapshot`.
3. Final synchronous `checkCommitGate`.
4. **Durable boundary:** `markLocalDraftSnapshotsDiscarded(uid, resumeId, pendingTargets, serverRevision, canCommitNow)` runs a **single atomic `readwrite` transaction** on `resume_drafts` that reads every target, verifies `canCommitNow()` and `matchesLocalDraftSnapshot` (`uid`, `resumeId`, `writerId`, `baseRevision`, `localRevision`, `payloadHash`, `maxBaseRevision`), and updates each matching record in-place to `dirty: false, discarded: true, discardedAtMs, discardedAgainstServerRevision`.
5. Post-mark `checkCommitGate` guards against broadcasts/edits arriving between transaction queueing and JS `oncomplete`.
6. Commit `reload(resolvedFresh, { skipLocalDelete: true })`.
7. Post-commit conditional atomic `deleteLocalResumeDraftBranchDetailed` enforces `expectedDiscarded: true` in addition to exact snapshot fields. If deletion fails, `pendingObsoleteCleanupRef` tracks retry AND the durable `discarded: true, dirty: false` state guarantees the snapshot never resurrects across reload.
8. During hydration, `readLocalResumeDraftBranchesDetailed` separates `branches` (`discarded !== true`) from `discardedBranches` (`discarded === true`). If `dirtyBranches.length > 0 && discardedBranches.length > 0`, `shouldAutoApplyRecoveredDraft` returns `"conflict_ambiguous_discard_history"` so remaining drafts (such as `SecondDraft` in `DS-01` Step 6) require explicit review instead of silently auto-PATCHing. If `dirtyBranches.length === 0`, hydration opportunistically purges leftover `discardedBranches` atomically (`expectedDiscarded: true`).
9. `saveLocalResumeDraft` rejects stale/same-revision writes against a `discarded: true` record (`skipped_stale`), while strictly newer `localRevision` / `baseRevision` writes (even with identical content) clear `discarded: false` and remain fully recoverable.

## 6. Failure and Interruption Handling

- **`QuotaExceededError` / `AbortError` / `unavailable` during `markLocalDraftSnapshotsDiscarded` (`DS-05`, `DS-30`):** Transaction aborts atomically; neither `reload()` nor `delete()` runs; conflict dialog stays open with `"Could not finish updating this draft. Your changes have not been discarded. Please retry."`.
- **`AbortError` / `InvalidStateError` during post-commit `delete` (`DS-01`, `DS-03`, `DS-04`, `W43-06`):** `discarded: true, dirty: false` survives reload/close; header displays retryable `Cleanup` warning (never `"All changes saved"`); opportunistic reload cleanup removes leftovers once storage recovers (`DS-19`).
- **Broadcast rev `11 -> 14` or local edit during read/mark (`DR-P0-01`, `DS-15`, `DS-16`):** `canCommitNow` aborts transaction before write; if slipped between queue and `oncomplete`, `postMarkGate` prevents applying stale rev `11` and warns honestly without claiming recoverability of a discarded row.
- **Modified snapshot / identical content with higher `localRevision` (`DR-P0-18`, `DS-09`, `DS-10`, `DS-27`):** `markLocalDraftSnapshotsDiscarded` returns `skipped_modified` before `reload()`; newer branch stays `dirty: true, discarded: false`.
- **Account / resume isolation & double-click (`DS-13`, `DS-14`, `DS-17`):** Strictly keyed by `(uid, resumeId, writerId)` with `activeKeepServerRef` single-flight guard.

## 7. Legacy Record Behavior

- Existing v0 (`schemaVersion: undefined`), v1 (`schemaVersion: 1`), and v2 (`discarded: undefined`) records remain accepted by `isValidLocalDraftRecord`.
- Pre-upgrade records carry no discard metadata; prior discard intent is not fabricated.
- If a legacy record sits alone at matching server revision with no discarded siblings, legitimate offline recovery continues (`DS-22`). If `baseRevision !== server.revision`, multiple branches exist, or any discarded sibling exists, explicit conflict review is required before any server `PATCH`.

## 8. Regression Results

| Check | Status | Notes |
|---|---|---|
| `DS-01`, `DS-02` (exact `FirstDraft`/`SecondDraft` + revision-checking server + double reload) | `VERIFIED PASS` | `0` PATCHes, server `revision: 11`, `"Accepted Server Content"` intact, `FirstDraft` absent on Step 6 & 10 (`4.4s`) |
| `DS-03`, `DS-04`, `DS-06`, `DS-08`, `DS-19`, `DS-25`, `DS-26` | `VERIFIED PASS` | `sessionStorage`-persisted `AbortError` (`abortHits >= 2`); both rows `dirty:false, discarded:true`; reloads never PATCH; opportunistic cleanup drops count to `0` on recovery (`4.3s`) |
| `DS-05`, `DS-30` (`QuotaExceededError` on discard marker) | `VERIFIED PASS` | Fault injected & confirmed; dialog open with `"have not been discarded"`; `dirty: true, discarded: false`; `0` PATCHes (`1.1s`) |
| `DS-09`, `DS-10`, `DS-12`, `DS-13`, `DS-14`, `DS-27` | `VERIFIED PASS` | 3-draft sequence; bumped `localRevision: 2` with identical content reappears; other resume & other account untouched (`2.0s`) |
| `DS-22`, `DS-24` (legitimate single offline draft) | `VERIFIED PASS` | Auto-recovers with `1` PATCH (`expectedRevision: 11 -> 12`, `0` remaining IDB rows, `878ms`) |
| `DS-07`, `DS-11`, `DS-15`, `DS-16`, `DS-17`, `DS-20`, `DS-21`, `DS-23`, `DS-28`, `DS-29` | `VERIFIED PASS` | Covered across `wave4-5-discard-p0.test.ts` + `wave4-1/4-2/4-3/4-4` suites (note: `DS-07` browser close before commit covered via `DR-P0-10/11` reload/unit; `DS-18` offline during resolution covered via `wave4-1`/`wave4-2` + `canCommitConflictResolution` guards) |
| Commit A + Commit B preservation | `VERIFIED PASS` | `23/23` files `MISMATCHES=0` vs baseline SHA-256 |

## 9. Final Integrated Test Results (Same `BUILD_ID=bbqlPnlqTVBK4vBBWTbbz`)

| Step | Exit | Result | Raw Log |
|---|---|---|---|
| `npm run lint` | `0` | `0` errors, `1` pre-existing warning (`qa/phase3/vitest.config.mts:2:1`) | `01-lint.log` |
| `npm run typecheck` | `0` | `next typegen && tsc --noEmit` clean | `02-typecheck.log` |
| `npm run build` | `0` | `45/45` routes | `03-build.log` |
| `npm test` | `0` | `46/46` files, **`319/319`** tests passed | `04-unit.log` |
| `npx vitest run --config qa/vitest.qa.config.mts` | `0` | `7/7` files, **`56` passed \| `1` skipped (`57`)**; matcher **`91` in-band / `92` strategy / `0` leaks / `13` anomalies** | `05-qa.log` |
| `npx vitest run --config qa/phase3/vitest.config.mts` | `0` | `1/1` file, **`3/3`** tests passed | `06-qa3.log` |
| First E2E run (`19` specs, `task-20466`) | `1` | **`66/69` passed, `3` failed** (test script alignment only: `DR-P0-18` expected header text instead of stricter open dialog alert; `DS-01` expected multi-branch picker button for sole `SecondDraft`; `DS-03` ephemeral `window` flag reset on `page.reload()`) | `07-e2e-19specs.log` |
| **Clean final unbroken E2E run (`19` specs, `task-20480`)** | `0` | **`69/69` passed (`3.7m`, `0` failed, `0` skipped, `0` flaky, `0` reruns)** | `08-e2e-19specs-clean.log` |

*First run (`07-e2e-19specs.log`) and clean final run (`08-e2e-19specs-clean.log`) are preserved separately; no `src/` edits occurred between them (`BUILD_ID=bbqlPnlqTVBK4vBBWTbbz`).*

## 10. Raw Evidence Locations

Directory: `C:\Users\vinay\.gemini\antigravity\brain\0723d7f8-49f4-40d5-8a98-7983b3a41668\discard-p0-evidence\`
- `baseline-commit-ab-hashes.txt` (`4,726 B`)
- `final-dirty-hashes.txt` (`1,468 B`)
- `red-ds01.log` (`6,711 B`)
- `01-lint.log` (`390 B`), `02-typecheck.log` (`246 B`), `03-build.log` (`2,035 B`)
- `04-unit.log` (`31,377 B`), `05-qa.log` (`209,521 B`), `06-qa3.log` (`1,346 B`)
- `07-e2e-19specs.log` (`24,747 B`), `08-e2e-19specs-clean.log` (`17,715 B`)

## 11. Changed-File List (This Closure)

- **Modified `src/`:**
  - `src/lib/resume/local-drafts.ts` (`7651676989A2C8828B4BC3CB723A439AECC8B3B3FE536C8F478BE75F5A336902`)
  - `src/lib/resume/draft-controller.ts` (`114011E3016ED4AEEFB0AE6E11A8B696E5759AA219F1928E2706621886B19826`)
  - `src/components/resumes/useResumeDraft.ts` (`5DAEE5166BE0F1F8162E4AB5E82B126FC0668D22B50E4AB06A80822593056F2D`)
- **Modified `tests/`:** `tests/e2e/wave4-4-durability-p0.spec.ts` (`0B5F4BE9439BA62CF6F550676F433C66301FC91A47774A9A0415F18AD26B3098`)
- **Added `tests/` & `docs/`:** `tests/wave4-5-discard-p0.test.ts` (`2592F46D40F19BC5F11EBE090350815C7C009759517AC8BE9E8139380D4E5ACA`), `tests/e2e/wave4-5-discard-p0.spec.ts` (`C1956872BCE53E18B00BD56A113C98B3927B4948997EA60490FFC47563F0650C`), `docs/release-audit/final-v1/09-DISCARD-PERSISTENCE-CLOSURE.md`
- **Updated continuity records:** `CURRENT_TASK.md`, `docs/project/10_KNOWN_ISSUES.md`, `docs/project/11_AGENT_HANDOFF.md`, `docs/project/12_RELEASE_GATE.md`, `docs/project/EXECUTION_STATE.json`.
- **Untouched:** All 23 Commit A + B files (`0` hash mismatches), `package.json`, `qa/phase3/.app/`, `New Text Document.txt`, historical QA JSONs.

## 12. Remaining Confirmed Limitations

- Pre-upgrade historical drafts never recorded discard intent; if an older draft is ambiguous, explicit recovery review is shown instead of guessing.
- Physical cross-device multi-tab testing, live Docker `workspace.spec.ts` (Docker daemon stopped), `AI-02`, staging revocation, physical devices/One Tap, real screen readers, visual DOCX review, and `DB-010` rollout remain external owner-gated checks (`HOLD`).

## 13. Focused Independent Reviewer Instructions

1. Compare `baseline-commit-ab-hashes.txt` against current working tree (`23/23` exact matches) and confirm `git diff package.json` is empty.
2. Inspect `markLocalDraftSnapshotsDiscarded` in `src/lib/resume/local-drafts.ts`, `conflict_ambiguous_discard_history` in `src/lib/resume/draft-controller.ts`, and `keepServerVersion`/hydration in `src/components/resumes/useResumeDraft.ts`.
3. Inspect `discard-p0-evidence/red-ds01.log` (unpatched failure) and `08-e2e-19specs-clean.log` (`69/69` green on `BUILD_ID=bbqlPnlqTVBK4vBBWTbbz`).
4. Run `npx vitest run tests/wave4-5-discard-p0.test.ts` and `node scratch/run-e2e-prod-mocked.mjs tests/e2e/wave4-5-discard-p0.spec.ts tests/e2e/wave4-4-durability-p0.spec.ts`.
5. Keep production release gate **`HOLD`** until external owner gates clear.
