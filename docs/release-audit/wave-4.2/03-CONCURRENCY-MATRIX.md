# Wave 4.2 — Concurrency & Cross-Defect Matrix

**Date:** `2026-12-24`  
**Distinction:** Each row marks whether evidence comes from **unit simulation** (Vitest + fake transactional IndexedDB) or **real browser execution** (Chromium `1243`, prod `next start`, mocked Auth/API).

| Scenario | Test Location | Evidence Layer | Status | Outcome Verified |
|---|---|---|---|---|
| `W42-01-A`: Conflict branch overwritten by another writer identity during review | `wave4-2-persistence-closure.test.ts`; `wave4-2-persistence.spec.ts` (`W42-01`) | Unit + Browser | `PASS` | `deleteLocalResumeDraftBranch` rejects mismatch; newer branch survives & rediscovered after reload. |
| `W42-01-B`: Same writer, identical hash, newer `localRevision` | `wave4-2-persistence-closure.test.ts` | Unit (fake IDB) | `PASS` | Obsolete `localRevision: 2` cleanup cannot delete `localRevision: 5`. |
| `W42-01-C`: Same writer, modified hash, matching `baseRevision` | `wave4-2-persistence-closure.test.ts` | Unit (fake IDB) | `PASS` | Original hash cannot delete modified content. |
| `W42-01-D/F`: Multiple writers at same `baseRevision`; exact match cleanup | `wave4-2-persistence-closure.test.ts`; `wave4-2-persistence.spec.ts` (`W42-01`) | Unit + Browser | `PASS` | Selected matching branch deleted; unrelated writer branch untouched. |
| `W42-01-E`: Rebased branch (`baseRevision: 11`) vs obsolete `expectedBaseRevision: 10` | `wave4-2-persistence-closure.test.ts` | Unit (fake IDB) | `PASS` | Atomic check preserves rebased branch even when `maxBaseRevision` is `12`. |
| `W42-01-G`: Local storage unavailable during cleanup | `wave4-2-persistence-closure.test.ts` | Unit (fake IDB) | `PASS` | Returns `false` / `"unavailable"` instead of falsely confirming cleanup. |
| `W42-01-H`: Close/reopen after conflict cleanup race | `wave4-2-persistence.spec.ts` (`W42-01`) | Browser (Chromium) | `PASS` | Reload surfaces `"Newer Branch Written During Review"` in conflict dialog. |
| `W42-02-A/C`: Delayed hydration completes after active `QuotaExceededError` | `wave4-2-persistence.spec.ts` (`W42-02`) | Browser (Chromium) | `PASS` | Preserves `"Active Unbacked Typing"`, renders `"A previous draft is available. Your latest changes are not backed up. Keep this page open."` + `Review`. |
| `W42-02-B/I`: Pending backup + historical draft recovery message | `wave4-2-persistence-closure.test.ts` | Unit | `PASS` | Truthful pending copy preserving conflict actions. |
| `W42-02-D`: Older local write ack after newer local write started/failed | `wave4-2-persistence-closure.test.ts` (`shouldAcceptLocalAck`) | Unit | `PASS` | Obsolete `(attemptId, seq, hash)` ack rejected. |
| `W42-02-F`: `401` + failed local backup during delayed hydration | `wave4-2-persistence.spec.ts` (`W42-02-F`) | Browser (Chromium) | `PASS` | Displays `"Sign in again"`, `"not backed up"`, `/sign-in` link, and `Review` button simultaneously. |
| `W42-02-G` / `W42-X`: Navigate from Resume A to Resume B during delayed hydration | `wave4-2-persistence.spec.ts` (`W42-X`) | Browser (Chromium) | `PASS` | Resume A draft never bleeds into Resume B (`"Resume B Clean"`, `"All changes saved"`). |
| `W42-03-A/A2/B/C/D`: Broadcast rev `12` with stale fetched rev `9` / `8` / ID mismatch / valid `10`/`12` | `wave4-2-persistence-closure.test.ts`; `wave4-2-persistence.spec.ts` (`W42-03`) | Unit + Browser | `PASS` | Stale `9` (`7 < 9 < 12`) rejected; duplicates `12`/`11` add `0` extra fetches; bounded retry loads `"Authoritative Rev 12"`. |
| `W42-04-A..H`: Dynamic min revision raised (`11 → 14`) during `keepServerVersion` fetch | `wave4-2-persistence-closure.test.ts`; `wave4-2-persistence.spec.ts` (`W42-04`) | Unit + Browser | `PASS` | Stale rev `11` rejected with `"older revision than the newer revision required (14)"`; dialog/edits/IDB preserved; retry applies rev `14`. |
| Cross-defect: Wave 4.1 `Fix 1..7` (`A→B→Undo A`, late IDB cleanup, multi-tab offline, failed `keepServerVersion`, delayed hydration, `401`+quota orders, broadcast+edit, tailored copy) | `wave4-1-persistence.spec.ts` | Browser (Chromium) | `PASS` | All `8/8` Wave 4.1 tests pass alongside Wave 4.2 (`14/14` combined in `task-19161`). |

## Coverage Limits
- Not simulated with real Firebase Auth / real Supabase Postgres in Wave 4.2 (browser tests use mocked Auth & API routes; Wave 4 `W4-00-C` Emulator revocation proof remains the latest live-emulator test).
- `W42-04-D` overlapping simultaneous `keepServerVersion` clicks are guarded by `conflictResolveSeqRef` (verified via source inspection, not separately clicked concurrently in Chromium).
- Firefox, WebKit/Safari, physical Android/iOS, Google One Tap, and screen readers remain `NOT TESTED` / `BLOCKED`.
