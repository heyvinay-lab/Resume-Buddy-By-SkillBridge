# Wave 4.2 — Behavioral RED → GREEN Evidence

**Date:** `2026-12-24`  
**Testing integrity rule:** Every initial failing test ran against **unmodified Wave 4.1 canonical source and production build** and failed on an **observable wrong persisted or user-visible outcome** (zero missing-helper `TypeError`s, zero missing exports, zero schema-version-only assertions).

## 1. Vitest Behavioral RED Run (`task-19127`, before `src/` edits)

Command: `npx --no-install vitest run tests/wave4-2-persistence-closure.test.ts` (exit code `1`, `549ms`) — **`6 failed | 6 passed`**

| Test | Failing Behavioral Assertion Observed | Root Cause Proven |
|---|---|---|
| `W42-01-A` | `AssertionError: expected true to be false` (`deleted === true`) | `deleteLocalResumeDraftBranch` ignored `expectedWriterId` and deleted a branch overwritten by `writer-2-newer`. |
| `W42-01-B` | `AssertionError: expected true to be false` (`deleted === true`) | Same writer, identical content hash, higher `localRevision: 5` was deleted by obsolete `localRevision: 2` cleanup. |
| `W42-01-E` | `AssertionError: expected true to be false` (`deleted === true`) | Rebased branch (`baseRevision: 11`) was deleted by obsolete `expectedBaseRevision: 10` cleanup because `maxBaseRevision` was `12`. |
| `W42-03-A` | `AssertionError: expected 'refresh' not to be 'refresh'` | `resolveBroadcastFetchOutcome()` accepted stale rev `8` as a clean-tab refresh after broadcast announced rev `10`. |
| `W42-03-A2` | `AssertionError: expected { revision: 8, ... } to be null` | `resolveBroadcastFetchOutcome()` installed stale rev `8` as authoritative conflict snapshot after broadcast announced rev `10`. |
| `W42-03-D` | `AssertionError: expected 'refresh' not to be 'refresh'` | `resolveBroadcastFetchOutcome()` accepted a response with a mismatched resume ID as a clean-tab refresh. |

*(6 tests passed on baseline: `W42-01-C`, `W42-01-D & F`, `W42-01-G`, `W42-01-H`, `W42-03-B & C`, `W42-04` pure helper contract — demonstrating existing Wave 4.1 protections remained intact.)*

## 2. Playwright Real Chromium Behavioral RED Run (`task-19127`, before `src/` edits)

Command: `run-e2e-prod-mocked.mjs tests/e2e/wave4-2-persistence.spec.ts` (exit code `1`, `38.8s`) — **`4 failed | 2 passed`**

| Test | Real Browser Failing Output Observed |
|---|---|
| `W42-01` | `Expected value: "Newer Branch Written During Review"` / **`Received array: ["Unrelated Writer Branch"]`** — newer branch written during conflict review was actually deleted from IndexedDB. |
| `W42-02` | `Expected pattern: /not backed up/i` / **`Received string: "ConflictNewer version available"`** — delayed historical hydration hid active `QuotaExceededError`. |
| `W42-02-F` | `Expected pattern: /not backed up/i` / **`Received string: "Newer version available — sign in again to sync (local backup saved).Sign inRetryRetry sync"`** — falsely claimed `(local backup saved)` while `IDBObjectStore.put` threw `QuotaExceededError`. |
| `W42-04` | `Locator: getByRole('dialog').getByRole('alert') — element(s) not found` — applied stale rev `11` and closed conflict dialog even though rev `14` had been announced while `GET` was in flight. |

*(Note: `W42-03` initially passed against unmodified code because the fixture started at rev `10` and returned rev `8 < 10`, which `shouldAcceptResumeRevision` caught. Before the GREEN run, `W42-03` was tightened to start at rev `7`, announce rev `12`, and return rev `9` (`7 < 9 < 12`) to test the real browser gap directly.)*

## 3. Joint GREEN Discovery & Final Refinements (`task-19151` → `task-19161`)

First joint run (`task-19151`, `11/14`) caught 3 concrete refinements (zero test assertions weakened!):
1. **`wave4-1-persistence.spec.ts` `Fix 1`:** When cloud `PATCH A@r3` completed *before* the rebased `persistLocalBackup(A, baseRev=3)` promise settled, `stillDirty` was `false` yet the late `put` record remained on IndexedDB (`length: 1` instead of `0`). Fixed by atomically deleting that exact snapshot inside `persistLocalBackup` when `result.ok && !stillDirty`.
2. **`wave4-1-persistence.spec.ts` `Fix 3`:** Unified stale-revision alert text to `"The server returned an older revision than the newer revision required (${liveMinRevision}). Your local draft was kept safely — please retry."` so both existing `Fix 3` (`"older revision"`) and `W42-04` (`/newer revision/i`) remain exact and informative.
3. **`wave4-2-persistence.spec.ts` `W42-04`:** Avoided bumping `conflictInstanceIdRef` when an already-active conflict merely learned of a higher broadcast revision, so `W42-04` reports the exact newer required revision (`14`) instead of generic `"superseded"`.

### Final GREEN Runs
- Focused Vitest (`7` files, `task-19143`): **`39/39 PASS`** (`1.18s`), including **`14/14`** in `tests/wave4-2-persistence-closure.test.ts` (added `W42-02-D` and `W42-02-B/C/F/I`).
- Joint Playwright real Chromium (`task-19161`): **`14/14 PASS`** (`26.6s`) — **`8/8`** Wave 4.1 + **`6/6`** Wave 4.2 (including tightened `W42-03` `7 → announce 12 → return 9`).
