# Wave 4.1 — State Invariants

**Date:** `2026-12-24`

## 1. Independent Sync State Dimensions (`src/lib/resume/draft-controller.ts`)

| Dimension | Values | Ownership Rule |
|---|---|---|
| `auth` (`AuthSyncState`) | `AUTHENTICATED` \| `REAUTH_REQUIRED` | Set to `REAUTH_REQUIRED` on `401` (from `PATCH` or `keepServerVersion` `GET`). Cleared only on explicit manual retry (`flush({ manual: true })`) or fresh `reload()`. Never overwritten by IndexedDB write callbacks. |
| `cloud` (`CloudSyncState`) | `CLEAN` \| `DIRTY` \| `SAVING` \| `RETRYING` \| `SAVED` \| `FAILED` \| `OFFLINE` \| `CONFLICT` | Reflects remote persistence state. `CONFLICT` is never overwritten by IndexedDB write outcomes. |
| `local` (`LocalDurabilityState`) | `NOT_NEEDED` \| `PENDING` \| `DURABLE` \| `FAILED` \| `UNAVAILABLE` | Reflects browser IndexedDB durability for this tab's writer branch. Local write callbacks mutate **only** `local` (except promoting `AUTHENTICATED` + non-conflict stale write to `CONFLICT`). |

## 2. Derived UI Truthfulness (`deriveSavePresentation`)

- Never claim edits are saved on this device unless `local === "DURABLE"`.
- `REAUTH_REQUIRED` + `PENDING`: `"Sign in again to sync. Local backup is in progress."` + `/sign-in` + `Retry sync`.
- `REAUTH_REQUIRED` + `DURABLE`: `"Sign in again to sync. Changes are saved on this device."` + `/sign-in` + `Retry sync`.
- `REAUTH_REQUIRED` + (`FAILED` \| `UNAVAILABLE`): `"Sign in again to sync. Changes are not backed up. Keep this page open."` + `/sign-in` + `Retry sync`.
- `CONFLICT` + `REAUTH_REQUIRED`: preserves **both** `showReauthLink: true` and `showConflictActions: true` (`Review`, `Save copy`).
- `OFFLINE` + `DURABLE`: `"Offline — changes saved on this device."`.
- `OFFLINE` + (`FAILED` \| `UNAVAILABLE`): `"Offline — changes are not backed up. Keep this page open."`.

## 3. Dirty & In-Flight Reconciliation Invariant

`isDraftDirtyWithInFlight({ nextHash, savedHash, inFlightHash })`:
- Returns `true` if `nextHash !== savedHash` **OR** (`inFlightHash !== null && inFlightHash !== nextHash`).
- Therefore `A → B → Undo A` while `PATCH B` is in flight stays dirty, persists `A` locally, warns on `beforeunload`, and reconciles `A` against `B`'s acknowledged revision (`rev + 1`) once `PATCH B` finishes.
- `A → B → Undo A → Redo B` during delayed `PATCH B` settles directly at `B` (`rev + 1`) with zero redundant `PATCH`.

## 4. IndexedDB Branch Ownership & Ordering (`src/lib/resume/local-drafts.ts`)

- Database: `rb_workspace_drafts_v1`, `DB_VERSION = 2`, `LOCAL_DRAFT_SCHEMA_VERSION = 2`, index `by_uid_resume` on `["uid", "resumeId"]`.
- Legacy records (`schemaVersion` undefined or `1`) are preserved in `onupgradeneeded` and remain readable alongside v2 writer branches (`${uid}:${resumeId}:${writerId}`). Unknown future versions (e.g., `99`) are ignored.
- Ordering guard (`isRecordStale`): rejects write as `skipped_stale` if `existing.baseRevision > incoming.baseRevision` OR (`existing.baseRevision === incoming.baseRevision` AND `(existing.localRevision ?? 0) > incoming.localRevision`).
- Cleanup ownership:
  - Normal autosave/reload cleanup deletes **only** `${uid}:${resumeId}:${writerId}` (and matching already-synced `recoveredBranchRef` key when `expectedHash` matches).
  - `deleteLocalResumeDraftBranch(uid, resumeId, key, options)` verifies `existing.uid === uid && existing.resumeId === resumeId` before deleting.
  - Account-level resume deletion (`deleteLocalResumeDraft(uid, resumeId)` without `writerId` or guards) deletes all branches for `(uid, resumeId)`.
  - Sign-out (`clearUserLocalDrafts(uid)`) wipes all branches belonging to `uid`.

## 5. Hydration, Broadcast & Conflict Resolution Invariants

- Hydration captures `(uid, resumeId, editorGeneration, localEditSeq, serverRev)` before reading IDB; auto-applies only when generation matches, `dirtyBranches.length === 1`, no edits occurred during read, server rev did not change, and `branch.baseRevision === currentServerRevision`.
- `keepServerVersion()` never falls back to cached `serverKnown` on error; requires fresh `fetchResumeById` with matching `id`, `revision >= minRevision`, and unchanged `localEditSeq`.
- Broadcast fetches carry `(broadcastFetchSeq, editorGeneration)`; stale completions are dropped, and local edits during fetch always populate `conflictServerResumeRef` (or explicit `serverSnapshotAvailable: false`) plus `conflictInfo`.

## 6. Additive Tailored Copy API Invariant (`POST /api/resumes`)

- Legacy minimal `{ kind: "manual", request_id, title }` remains valid unchanged.
- Optional fields (`resume_kind`, `job_title`, `job_description <= 20_000`, `source_resume_id` UUID) preserve tailoring context without DB migration.
- `source_resume_id` is verified server-side against `user_id = authUser.uid` (`404` if missing/foreign) solely to copy server-owned `analysis_source`.
- Client `id`, `user_id`, `published`, and `analysis_snapshot` are never accepted; every copy is created private (`published: false`) with fresh DB `id`, `revision`, timestamps, and recomputed analysis snapshot.
