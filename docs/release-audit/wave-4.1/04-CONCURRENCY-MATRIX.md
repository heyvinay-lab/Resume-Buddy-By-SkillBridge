# Wave 4.1 — Concurrency & Race Matrix

**Date:** `2026-12-24`  
**Browser:** Chromium `1243` against production `next build` / `next start` (mocked Auth & API routes; zero live Firebase/Supabase/AI writes).

| Scenario | Defect | Deterministic Test | Status | Key Assertion Proven |
|---|---|---|---|---|
| `A → B → Undo A` with delayed `PATCH B` ack | Fix 1 | `wave4-1-persistence.spec.ts` (`Fix 1`) | `PASS` | Never claims `"All changes saved"` mid-flight; IDB persists dirty `A`; on `PATCH B` ack (rev 3), immediately sends `PATCH A@r3`, ends server at `A@r4`, IDB length `0`. |
| `A → B → Undo A → Redo B` during delayed `PATCH B` | Fix 1 | `wave4-1-persistence.spec.ts` (`Fix 1b`) | `PASS` | Settles at `B@r3` with `patchHistory.length === 1` (no redundant PATCH). |
| `A → B → Undo A → edit C` during delayed `PATCH B` | Fix 1 | `wave4-1-persistence.spec.ts` (`Fix 1b`) | `PASS` | Rebases and sends `C` after `B` ack; ends server at `Final Title C@r5`. |
| Two offline tabs + legacy v1 record, close/reopen | Fix 2 | `wave4-1-persistence.spec.ts` (`Fix 2`) | `PASS` | IDB upgrades v1→v2 preserving legacy v1 + Tab 1 + Tab 2 (`3` selectable branches in conflict dialog). |
| Same-base lower `localRevision` write + cross-writer / cross-user delete | Fix 2 | `wave4-1-persistence-fixes.test.ts` (`Fix 2`) | `PASS` | Stale `localRevision` returns `skipped_stale`; deleting Writer 2 leaves Writer 1 & legacy v1 intact; cross-user delete returns `false`. |
| Conflict `keepServerVersion` on `503`, `401`, stale rev `1 < 3`, then retry | Fix 3 | `wave4-1-persistence.spec.ts` (`Fix 3`) | `PASS` | Dialog stays open with inline `role="alert"`, local draft & IDB branch stay intact, `401` surfaces `/sign-in` link alongside conflict actions; fresh rev 3 succeeds and closes dialog. |
| Conflict `keepServerVersion` ID mismatch / edit during fetch | Fix 3 | `wave4-1-persistence-fixes.test.ts` (`Fix 3`) | `PASS` | Pure guard returns `{ ok: false, reason }` without discarding local state. |
| Delayed IDB hydration read + immediate user typing | Fix 4 | `wave4-1-persistence.spec.ts` (`Fix 4`) | `PASS` | `"Typed Before Hydration"` preserved (not overwritten by `"Delayed Recovered Draft"`); `patchHistory.length === 0`; conflict dialog surfaced. |
| Stale generation, server rev change, multi-branch, stale base on hydration | Fix 4 | `wave4-1-persistence-fixes.test.ts` (`Fix 4`) | `PASS` | All 5 non-auto-apply paths return explicit ignore/conflict decisions. |
| `401` + `QuotaExceededError` (`401_first` AND `quota_first`) + reauth retry | Fix 5 | `wave4-1-persistence.spec.ts` (`Fix 5`) | `PASS` | Both orders render `"Sign in again to sync"` + `"not backed up"` with `/sign-in` & `Retry sync` visible; retry recovers to `"All changes saved"`. |
| Combined `REAUTH_REQUIRED` + `CONFLICT` + `LOCAL` matrix | Fix 5 | `wave4-1-persistence-fixes.test.ts` (`Fix 5`) | `PASS` | All 8 auth/cloud/local combinations produce exact truthful text and action flags. |
| Clean tab receives `BroadcastChannel`, edits during deferred `GET` | Fix 6 | `wave4-1-persistence.spec.ts` (`Fix 6`) | `PASS` | Dialog displays `"Remote Tab Rev 3 Title"`, `"Revision 3"`, `"Resume title"`, and `"Professional summary"`. |
| Stale broadcast seq & broadcast fetch failure during edit | Fix 6 | `wave4-1-persistence-fixes.test.ts` (`Fix 6`) | `PASS` | Stale seq ignored; fetch failure surfaces `serverSnapshotAvailable: false` retry notice. |
| Tailored conflict copy round-trip + spoofed fields + foreign `source_resume_id` | Fix 7 | `wave4-1-persistence.spec.ts` (`Fix 7`) & `wave4-1-api-copy.test.ts` | `PASS` | Preserves `resume_kind: "tailored"`, `job_title`, `job_description`, `spacing_mode`, `layout`, `source_resume_id`; strips `id`/`user_id`/`published`/`analysis_snapshot`; original untouched; copy private (`rev 1`); foreign source returns `404`. |

## Unverified Environments / Remaining Limits
- Physical multi-device offline sync, Firefox, WebKit/Safari, OS hard process kills, and Cold Offline Reload (`W4-T04`, intentionally `PARTIALLY VERIFIED` under Option A — no Service Worker offline shell) remain unverified/out of scope.
- Browser tests use mocked Firebase Auth + mocked API routes (local Postgres + Firebase Auth Emulator revocation proof remains from Wave 4 `W4-00-C`, not re-run in Wave 4.1).
