# Wave 4 — Persistence Architecture, Autosave State Machine & Offline Guarantees

**Date:** `2026-12-24`  
**Status:** Implemented locally — Release Gate **`HOLD`**  
**Scope:** Canonical root `src/` (`src/lib/api/client.ts`, `src/lib/resume/local-drafts.ts`, `src/lib/resume/draft-controller.ts`, `src/components/resumes/useResumeDraft.ts`, `src/components/navigation/EditorHeader.tsx`, `src/components/resumes/ResumeStudio.tsx`). Zero API contract changes, zero database migrations, zero live AI requests, zero Service Worker installed.

---

## 1. Persistence Architecture & Lifecycle Map

```mermaid
flowchart TD
  Edit["User Edit in Studio"] --> Mem["In-memory draft + localEditSeqRef++"]
  Mem --> Undo["Undo/Redo stacks"]
  Mem --> IDB["IndexedDB rb_workspace_drafts_v1 (schemaVersion: 1, key: uid:resumeId)"]
  IDB -->|"ok: true"| Debounce["Debounce 850ms / Max-wait 3500ms"]
  IDB -->|"ok: false (quota / unavailable)"| HonestPending["Keep status 'pending' (never claim 'Saved on this device')"]
  Debounce --> Check{"online & !blocked & !reauthBlocked"}
  Check -->|"No (offline)"| Offline["status: 'offline'"]
  Check -->|"No (401)"| Reauth["status: 'reauth' (halt background PATCHes)"]
  Check -->|"Yes"| Patch["PATCH /api/resumes/[id] (single in-flight, partial diff, revision)"]
  Patch -->|"200 OK"| Ack{"localEditSeqRef unchanged?"}
  Ack -->|"Yes"| Saved["Update QueryClient cache, delete IDB draft, BroadcastChannel sync, status: 'saved'"]
  Ack -->|"No (newer local edits)"| Rebase["Advance saved baseRevision, re-persist dirty IDB draft, flush queued edits"]
  Patch -->|"409 Conflict"| Conflict["status: 'conflict' + conflictInfo modal"]
  Patch -->|"401 Unauthorized"| Reauth
  Patch -->|"408 / 429 / 5xx / network"| Retry["Bounded backoff (MAX_AUTO_RETRIES = 3, honors Retry-After <= 60s)"]
  Retry -->|"Exhausted"| Failed["status: 'failed' (manual Retry button)"]
  Lifecycle["visibilitychange(hidden) / pagehide"] --> FlushKeepalive["flush({ keepalive: true })"]
  Online["window 'online' event"] --> OnlineDebounce["250ms debounced reconnect flush"]
  SignOut["Account sign-out / UID switch"] --> Wipe["AuthProvider clears all 3 local draft stores"]
```

### Key Layers
1. **React State & Refs (`useResumeDraft.ts`):** Immediate UI feedback, monotonic `localEditSeqRef` so stale `200` acknowledgements never overwrite newer edits or falsely claim `"All changes saved"`, single `inFlight` promise guard (manual `Ctrl+S` coalesces cleanly with active saves), `AUTOSAVE_DEBOUNCE_MS = 850`, `AUTOSAVE_MAX_WAIT_MS = 3500`, `ONLINE_RECONNECT_DEBOUNCE_MS = 250`.
2. **Local Durable Store (`src/lib/resume/local-drafts.ts`):** IndexedDB `rb_workspace_drafts_v1`, store `resume_drafts`, index `by_uid`, key `${uid}:${resumeId}`, `LOCAL_DRAFT_SCHEMA_VERSION = 1` (`schemaVersion`, `localRevision`, `lastConfirmedRevision`). `isValidLocalDraftRecord()` accepts valid legacy v0 and current v1 records while rejecting corrupt blobs and unknown future `schemaVersion` values without crashing.
3. **Cross-Tab Sync (`BroadcastChannel("rb-draft-sync")`):** Clean tabs auto-sync to newly confirmed revisions; dirty tabs enter `"conflict"` (`reason: "other_tab"`) rather than silently clobbering edits.
4. **Server Sync (`PATCH /api/resumes/[id]`):** Partial diff payloads (measured `84 B` average during typing, `101 B` on a dense 15-project/50-skill/4-role resume), optimistic locking via `revision`, and Firebase ID token verification.

---

## 2. Autosave State Machine Transitions

| `SaveStatus` | Header Copy (Desktop) | Short Copy | Trigger / Exit Transitions |
|---|---|---|---|
| `saved` | `All changes saved` | `Saved` | Initial clean load; `200 OK` with no newer `localEditSeqRef`; `keepServerVersion()` |
| `pending` | `Saving…` | `Saving…` | Edit made while IDB persistence is in flight or failed (`quota`/`unavailable`); never falsely says `"Saved on this device"` |
| `local` | `Saved on this device` | `Device` | IDB write returned `{ ok: true }`; or older `200` ack arrived while newer local edits remain dirty |
| `offline` | `Offline — changes pending` | `Offline` | `navigator.onLine === false` or offline network transition; clears via `250ms` debounced `online` flush |
| `saving` | `Saving…` | `Saving…` | Active `PATCH /api/resumes/[id]` in flight |
| `retrying` | `Reconnecting…` | `Retry…` | Retryable error (`408`, `429`, `>= 500`, transient network `TypeError`) scheduled with exponential backoff (`BASE_RETRY_DELAY_MS = 1500`, `MAX_RETRY_DELAY_MS = 15_000`, `Retry-After` clamped `500..60_000 ms` -> capped at `MAX_RETRY_DELAY_MS` in backoff helper) |
| `failed` | `Couldn't save changes` | `Retry` | `MAX_AUTO_RETRIES = 3` exhausted (`1 + 3 = 4` total attempts) or permanent non-401/409 `4xx`; clears on manual Retry / `Save now` |
| `conflict` | `Newer version available` | `Conflict` | `409 Conflict` from server, `BroadcastChannel` update from another tab while dirty, or mount recovery where local `baseRevision !== server.revision`; resolves via `Review` modal (`Save my changes as a copy` or `Keep latest saved version`) |
| `reauth` | `Sign in again to continue syncing` | `Sign in` | `401 Unauthorized`; sets `reauthBlocked = true` to stop unauthorized background PATCHes while exposing `/sign-in` (new tab) + `Retry sync` button |

---

## 3. Conflict Handling Decisions & Proposed Future Enhancements

- **Implemented Policy (No Silent Overwrites):**
  - Every conflict preserves local changes in memory/IDB and surfaces `ConflictInfo` (`reason`, `localTitle`, `localRevisionBase`, `serverTitle`, `serverRevision`, `changedAreas`).
  - `ResumeStudio.tsx` renders a compact modal with exactly three actions: `Close`, `Save my changes as a copy` (idempotent `copyId` creation), and `Keep latest saved version` (discards stale local edits and clears dirty IDB record).
  - Offline mount recovery compares `record.baseRevision !== initial.revision` before deciding whether to auto-sync or raise `offline_stale_base` conflict (`W4-T09`).
- **Proposed Optional Future API Enhancements (NOT Implemented — Requires Owner Approval):**
  1. Include `spacing_mode`, `job_title`, and `job_description` in `ResumeStudio.tsx`'s `saveCopy` payload (currently preserves `tailored_content` and uses idempotent `copyId`, omitting those 3 metadata fields).
  2. Optional `Idempotency-Key` header support on `POST /api/resumes` / `PATCH /api/resumes/[id]` for retry-safe creates across proxy drops.
  3. Optional `409` JSON response carrying latest server `revision` + `updated_at` to avoid an extra follow-up `GET` when constructing `ConflictInfo`.
  4. Optional server-side field-level 3-way merge assistant (deferred; copy-or-keep is safer for V1 resume data integrity).

---

## 4. Offline Support Evaluation — Option A Selected

| Option | Behavior | Pros | Risks / Tradeoffs | Decision |
|---|---|---|---|---|
| **Option A — IndexedDB Draft Recovery (No SW)** | Open studio tabs survive offline edits, show honest status, store dirty drafts locally, and auto-sync on reconnect; reloading while completely offline shows browser offline error until reconnect | Zero stale-JS chunk deploy bugs, zero shared-device cache privacy risk, zero reload loops, minimal zero-budget maintenance | Cold reload while offline cannot render app shell (`W4-T04`: `PARTIALLY VERIFIED`) | **SELECTED** |
| **Option B — SW App-Shell Caching Only** | Caches static `/_next/static` + offline fallback page | Cold reload displays styled offline notice | Adds SW update lifecycle complexity, stale bundle risks on Vercel deploys, extra cache invalidation QA | Deferred |
| **Option C — Full Offline Workspace PWA** | Caches authenticated HTML/routes + background sync queue | Full cold offline editing | High privacy risk on shared lab/college computers, Safari/iOS Background Sync gaps, major cache/auth complexity | Rejected for V1 |

---

## 5. Browser Storage Limitations & Honest Guarantees

- **Storage Eviction & Quotas:** Browser IndexedDB writes are best-effort unless persistent storage (`navigator.storage.persist()`) is granted. Low-disk devices, private/incognito sessions, or disabled storage trigger `QuotaExceededError` or `unavailable`, which `saveLocalResumeDraft()` returns explicitly (`{ ok: false, reason: "quota" | "unavailable" }`) so `useResumeDraft` never lies with `"Saved on this device"`.
- **Cross-Account Safety:** Keys are scoped by `${uid}:${resumeId}`, and `AuthProvider.tsx` wipes all 3 local draft stores on sign-out / UID change (`W4-T15` confirmed `idbCountAfterSignOut: 0`).
- **Schema Compatibility:** `LOCAL_DRAFT_SCHEMA_VERSION = 1` validates stored objects on read and safely ignores corrupt or unknown future `schemaVersion` records (`W4-T28`).
- **Lifecycle Flush Caveat:** `visibilitychange` (`hidden`) and `pagehide` trigger `keepalive: true` flushes (`W4-T27`), which improve reliability on tab switches and bfcache transitions, but hard OS process kills or power loss before IDB commit cannot be guaranteed against.
- **No `window.event` dependency:** Handlers are strictly event-argument driven (`handleVisibilityChange`, `handlePageHide`).
