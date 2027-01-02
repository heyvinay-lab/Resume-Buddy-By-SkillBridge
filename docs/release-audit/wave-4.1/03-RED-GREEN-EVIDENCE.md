# Wave 4.1 — RED → GREEN Evidence

**Date:** `2026-12-24`

## 1. Unit / Controller / Schema / Fake-IDB Suite (`tests/wave4-1-persistence-fixes.test.ts`)

### RED Run (Before any `src/` edits)
Command: `npx --no-install vitest run tests/wave4-1-persistence-fixes.test.ts` (exit code `1`, `610ms`)
- **7/7 failed:**
  - Fix 1: `TypeError: isDraftDirtyWithInFlight is not a function`
  - Fix 2: `AssertionError: expected 1 to be 2` (`LOCAL_DRAFT_SCHEMA_VERSION`)
  - Fix 3: `TypeError: canApplyFreshServerVersion is not a function`
  - Fix 4: `TypeError: shouldAutoApplyRecoveredDraft is not a function`
  - Fix 5: `TypeError: deriveSavePresentation is not a function`
  - Fix 6: `TypeError: resolveBroadcastFetchOutcome is not a function`
  - Fix 7: `AssertionError: expected undefined to be 'tailored'` (`payload.resume_kind`)

### Intermediate GREEN Discovery (Caught Real Compatibility Edge Cases)
1. First GREEN run (`20/22`):
   - `tests/wave4-data-reliability.test.ts` and `tests/wave4-1-persistence-fixes.test.ts` caught an extra `key` field returned on `LocalDraftSaveResult` — removed to keep strict `{ ok: true, reason: "saved" }` backward compatibility.
2. Second GREEN run (`21/22`):
   - `tests/wave4-data-reliability.test.ts` minimal fake IDB lacked `store.indexNames` and `store.getAll` — hardened `local-drafts.ts` with `typeof store.indexNames?.contains === "function"` and `typeof store.getAll === "function"`.
3. Third GREEN run (`23/25`):
   - `tests/wave4-data-reliability.test.ts:205` quota test wrote `{ baseRevision: 1 }` (default `localRevision: 0`) after `{ baseRevision: 1, localRevision: 4 }` and was rightfully rejected as `skipped_stale` by our new Fix 2 ordering guard — bumped test fixture to `localRevision: 5`.
   - `tests/wave4-1-api-copy.test.ts` mock needed `importOriginal` on `@/lib/auth/verify` and `@/lib/supabase/server` so `apiErrorResponse` and `AccountRetiredError` remained defined.

### Final GREEN Runs
- `tests/wave4-1-persistence-fixes.test.ts`: **`7/7 PASS`**
- `tests/wave4-1-api-copy.test.ts`: **`3/3 PASS`** (route-level test verifying `POST /api/resumes` preserves tailored metadata + loads server-owned `analysis_source` + strips spoofed `id`/`user_id`/`published`/`analysis_snapshot` + rejects foreign `source_resume_id` with `404` + accepts legacy minimal `manual` payloads)
- `tests/wave4-data-reliability.test.ts`: **`5/5 PASS`**
- `tests/wave5-closures.test.ts`: **`1/1 PASS`** (updated from old omission assertions to owner-approved tailored metadata preservation contract)
- `tests/resumes-draft-hook.test.ts`: **`3/3 PASS`**
- `tests/editor-refactor.test.ts`: **`6/6 PASS`**

## 2. Real Chromium Browser Race Suite (`tests/e2e/wave4-1-persistence.spec.ts`)

### First Run (`task-19042`, exit code `1`)
- `2/8 PASS` (`Fix 1`, `Fix 1b`), `6/8` failed on test harness setup:
  - Fixes 2, 3, 6, 7: Playwright strict mode on `getByRole('button', { name: 'Review' })` matched `Preview` buttons too → tightened to `{ exact: true }`.
  - Fix 5: Playwright strict mode on `getByRole('status')` matched the page-fit badge alongside the header status — note the error output confirmed exact combined status text rendered (`aria-label="Sign in again to sync. Browser storage is full — changes are not backed up. Keep this page open."`) → scoped to `page.locator('header').getByRole('status')`.
  - Fix 4: Wrapping `IDBIndex.prototype.getAll` let the real `tx.oncomplete` resolve empty before the deferred proxy handler fired → moved gate to the first `IDBFactory.prototype.open` (`rb_workspace_drafts_v1`) so user writes open normally while initial hydration waits.

### Final GREEN Run (`task-19050`, exit code `0`)
- **`8/8 PASS` in `18.6s`** against the production `next start` build (`http://127.0.0.1:3114`) in Chromium `1243`.
- Also included and passed **`8/8`** inside the unbroken full 15-spec / 47-test E2E suite (`task-19068`, **`47/47 PASS` in `4.0m`**).
