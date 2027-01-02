# Wave 4.1 — Codex Independent Review Handoff

**Date:** `2026-12-24`  
**Verdict for Codex Re-Review:** Ready for independent verification (release gate remains **`HOLD`** — do NOT deploy).  
**Previous review:** [docs/release-audit/wave-4/CODEX-INDEPENDENT-REVIEW.md](../wave-4/CODEX-INDEPENDENT-REVIEW.md)  
**Companion docs:** [01-ROOT-CAUSES.md](01-ROOT-CAUSES.md) · [02-STATE-INVARIANTS.md](02-STATE-INVARIANTS.md) · [03-RED-GREEN-EVIDENCE.md](03-RED-GREEN-EVIDENCE.md) · [04-CONCURRENCY-MATRIX.md](04-CONCURRENCY-MATRIX.md) · [05-PERSISTENCE-PERFORMANCE.md](05-PERSISTENCE-PERFORMANCE.md) · [06-REGRESSION-RESULTS.md](06-REGRESSION-RESULTS.md)

## Files Created or Modified in Wave 4.1 (Separate from Pre-Existing Uncommitted Changes)

### Canonical Source (`src/`)
- `src/lib/ai/schemas.ts` — additive optional fields on `ResumeCreateSchema` `kind: "manual"` (`resume_kind`, `job_title`, `job_description <= 20_000`, `source_resume_id` UUID).
- `src/app/api/resumes/route.ts` — `manual` POST branch preserves tailored metadata, verifies `source_resume_id` ownership (`404` on missing/foreign) to load only server-owned `analysis_source`, strips client `analysis_snapshot`, keeps copies private (`published: false`, fresh `id`/`revision`).
- `src/lib/resume/local-drafts.ts` — `DB_VERSION = 2`, `LOCAL_DRAFT_SCHEMA_VERSION = 2`, `by_uid_resume` index preserving v0/v1 records, optional `writerId` key `${uid}:${resumeId}:${writerId}`, `(baseRevision, localRevision)` ordering guard, cleanup ownership guards, `readLocalResumeDraftBranches()`, `deleteLocalResumeDraftBranch()`, safe optional `indexNames`/`getAll` guards.
- `src/lib/resume/draft-controller.ts` — independent `AuthSyncState`, `CloudSyncState`, `LocalDurabilityState`, `DraftSyncState`, `SaveStatusPresentation`, `deriveSavePresentation()`, `isDraftDirtyWithInFlight()`, `canApplyFreshServerVersion()`, `shouldAutoApplyRecoveredDraft()`, `resolveBroadcastFetchOutcome()`, updated `buildConflictCopyPayload()`.
- `src/components/resumes/useResumeDraft.ts` — per-mounted-hook `writerIdRef`, `inFlightPayloadRef`, `editorGenerationRef`, `broadcastFetchSeqRef`, `recoveredBranchRef`, `conflictBranches`, `selectedBranchKey`, `selectConflictBranch`, `syncStateRef` + `statusPresentation`, non-clobbering `{ ok, error }` `keepServerVersion()`, hydration generation/seq guards, populated broadcast conflict ref/info.
- `src/components/navigation/EditorHeader.tsx` — optional `statusPresentation` prop rendering exact combined truthful copy while preserving `/sign-in`, `Retry sync`, `Save now`, and conflict actions simultaneously.
- `src/components/resumes/ResumeStudio.tsx` — passes `statusPresentation`, handles async `keepServerVersion()` inline error without closing modal on failure, displays selectable `conflictBranches` list when `> 1` offline branch exists.

### Tests Added / Modified
- **Added:** `tests/wave4-1-persistence-fixes.test.ts` (`7/7`), `tests/wave4-1-api-copy.test.ts` (`3/3`), `tests/e2e/wave4-1-persistence.spec.ts` (`8/8`, passed `4/4` runs = `32/32`).
- **Modified:** `tests/wave5-closures.test.ts`, `tests/wave4-data-reliability.test.ts`, `tests/e2e/performance-caching.spec.ts`, `tests/e2e/v1-stabilization.spec.ts`.

### Verification Harnesses (Scratch)
- `scratch/verify-wave4-acceptance.mjs` (opened IDB without pinned v1; added `by_uid_resume` on fresh create)
- `scratch/run-e2e-prod-mocked.mjs` (added `tests/e2e/wave4-1-persistence.spec.ts` — now `15` specs / `47` tests)

### API Contract & Data Migration Summary
- **API:** Strictly **backward-compatible additive update** to `POST /api/resumes` `kind: "manual"`. No breaking changes to existing clients.
- **Database Migration (Postgres/Supabase):** **NONE required** (`tailored_resumes` already contains `kind`, `job_title`, `job_description`, `spacing_mode`, `template_id`, `tailored_content`, `analysis_source`).
- **Local Browser Storage (IndexedDB):** Automatic backward-compatible `v1 → v2` upgrade inside `rb_workspace_drafts_v1` preserving all existing v0/v1 records and adding `by_uid_resume` index (`["uid", "resumeId"]`).

## Suggested Codex Verification Commands
```sh
npx --no-install vitest run tests/wave4-1-persistence-fixes.test.ts tests/wave4-1-api-copy.test.ts tests/wave4-data-reliability.test.ts tests/wave5-closures.test.ts tests/resumes-draft-hook.test.ts tests/editor-refactor.test.ts
node "C:\Users\vinay\.gemini\antigravity\brain\0723d7f8-49f4-40d5-8a98-7983b3a41668\scratch\run-e2e-prod-mocked.mjs" tests/e2e/wave4-1-persistence.spec.ts
```

## Remaining Limitations / Release Blockers (Gate: `HOLD`)
- `W4-T04`: Cold offline reload still fails intentionally under **Option A** (no Service Worker offline shell).
- `AI-02`: Live Gemini/Groq generation run remains `BLOCKED` pending owner budget/approval.
- Physical Android/iOS + Google One Tap (`qa/phase2/devices.md`), Firefox/WebKit, screen readers, and staging Firebase revocation check remain unexecuted.
- Production deployment and `010_performance_indexes.sql` rollout remain **NOT APPROVED**.
