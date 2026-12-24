# Changelog — Resume Buddy by SkillBridge

All notable local engineering changes are logged here. No production deployment has occurred.

## 2026-12-24 — Consolidated Sprint B + C + D (Final V1 Preparation — HOLD)

### Fixed & Polished (`23` files, zero `package.json` changes)
- **`HELP-BACK-FLAKE-01` (`src/components/layout/SecondaryPageLayout.tsx`):** Fixed deferred-auth `/help` `Back` fallback race (`signedIn = Boolean(user || hasHint)`).
- **Dashboard & Thumbnail Visual Bugs (`src/components/resumes/ResumeDashboard.tsx`, `src/components/resume/ResumeThumbnail.tsx`):** Replaced undefined `border-border-strong` (pitch-black dashed border) with `border-[var(--border-strong)]`; replaced curved `borderLeft` + `rounded` thumbnail skill chips with full subtle `border`.
- **`PREVIEW-HEX-RESIDUAL` (11 files in `src/components/preview/`):** Tokenized all UI-chrome hex literals to semantic tokens (preserving `MANUAL_ACCENT_PRESETS` and `#7F13EC` miniature swatch); updated `tests/preview-redesign.test.ts:329`.
- **Tokens & Touch Target (`src/app/globals.css`, `src/components/ui/ToastProvider.tsx`):** Added `--surface-overlay`, `--brand-foreground`, `--focus-ring`; expanded toast dismiss button hit area with focus ring.
- **`DENSE-PAYLOAD-VAR` (`src/components/resumes/useResumeDraft.ts`):** Eliminated redundant full-document re-uploads on overlapping `PATCH` responses using exact snapshot-stripped `JSON.stringify` comparison (`3,437 B` spikes → `118–128 B` dense / `123–125 B` normal across all 5 runs, `-96.4%`, `5/5` match).
- **`DASH-FILTER-SCROLL-360` (`src/components/resumes/DashboardHeader.tsx`):** Tightened `<400px` filter pill spacing (`navClientW: 321`, `navScrollW: 321`, `pubClippedPx: 0` at `360×800` Light/Dark).
- **`VP18-MOCK-401` (`scratch/verify-w5-18vp.mjs`):** Added missing `/api/master-bank*` mock → `216/216` + `5/5` zoom200 with **`consoleErrors: []`**.
- **Independent Self-Review Fixes (`src/app/globals.css`, `src/app/(marketing)/[info]/page.tsx`, `src/lib/resume/draft-controller.ts`, `src/components/resumes/useResumeDraft.ts`, `tests/wave4-2-persistence-closure.test.ts`):**
  - Tuned Light `--color-warning`/`--color-error`/`--color-success` (aligned `:root` `--warning`/`--danger`/`--success`) and Dark `--color-accent-soft` (`0.16` → `0.12` alpha) so all **`17/17`** semantic token pairs pass WCAG 2.2 AA (`>= 4.57:1`).
  - Cleaned `/about` `<title>` to `About SkillBridge | Resume Buddy`.
  - Extracted `hasTailoredContentChanged` and `hasDiffItemsChanged` into `draft-controller.ts` with 6-case regression test (`npm test`: **`271/271`**; `5` affected Playwright specs: **`21/21`**).
- **SEO Titles & Snippets (`src/app/how-it-works/page.tsx`, `src/app/(marketing)/[info]/page.tsx`, `src/app/{guides,preview,resume-examples}/page.tsx`):** Removed duplicate `"Resume Buddy | Resume Buddy"` titles (preserving `<h1>` text) and tightened meta descriptions to `152–157` chars.

### Verified & Documented
- `lint` `0` err/`1` warn, `typecheck` `0`, `build` `45/45`, `npm test` `40/40` (`270/270`), `qa` `7/7` (`56` pass/`1` skip), `qa/phase3` `1/1` (`3/3`), mocked prod E2E `16` specs **`53/53`** (`3.7m`, `0` flaky), `verify-w5-00c-pdf.mjs` **`14/14`**, `18`-viewport matrix **`216/216` + `5/5` zoom200** (`0` overflow), SEO/OG/links **`18/18` + `1200×630` PNG** (`0` broken), solo `5`-run benchmark (`normal` P95 `21.7–30.9 ms`, `dense` P95 `33.7–51.3 ms`, `offlineReconnect` med `323 ms`, `5/5` match).
- **Live Docker & Emulator Closure (`tests/e2e/workspace.spec.ts`, Docker `29.8.2`):** Started Docker Desktop, fixed `-h 127.0.0.1` TCP readiness check in scratch runners, scoped 3 strict-mode locators in `workspace.spec.ts` to `getByRole("article", { name: /^Resume document/ })` (avoiding the `aria-hidden` `.resume-print-root` portal), re-verified `verify-w42-local-db.mjs` (`EXIT_LOCAL_DB=0`, `2026-12-24T20:50:09Z`), and passed `tests/e2e/workspace.spec.ts` **`9/9` (`22.6s`)** via `next start` + real Auth Emulator HTTPS bridge.
- Added `docs/project/EXECUTION_STATE.json` and `docs/release-audit/final-v1/{01-IMPLEMENTATION-SUMMARY,02-VERIFICATION-MATRIX,03-REMAINING-ISSUES,04-OWNER-ACCEPTANCE,05-CODEX-HANDOFF}.md`.

---

## 2026-12-24 — Wave 4.2 Final Verification & Closure (HOLD — Wave 5 Paused)

### Verification Added (No Application Source Changes)
- Fresh full regression pass: `lint` (`0` err, `1` pre-existing warning), `typecheck` (`0`), `build` (`45/45`), `npm test` (`40/40`, `270/270`), `qa/vitest.qa.config.mts` (`7/7`, `56` pass / `1` skip), `qa/phase3/vitest.config.mts` (`1/1`, `3/3`), unbroken 16-spec Playwright E2E (`53/53`, `3.7m`, `0` flaky).
- Added `scratch/bench-w42-closure-5runs.mjs` + `bench-w42-closure-5runs.json` (`5` runs each for normal typing, dense typing, local IDB writes, remote save frequency, and offline reconnect sync; zero concurrent builds).
- Added `scratch/verify-w42-local-db.mjs` + `w42-local-db-results.json` (ephemeral Docker Postgres 16 + PostgREST v13.0.8 + Firebase Auth Emulator, `10/10` migrations, confirming `409` conflict, `201` tailored copy metadata/layout preservation, `user_id` ownership, `pub_count: 0` copy / `1` original, `snapshot_resume_version: "1"` not spoofed `99`, and `404` cross-tenant `source_resume_id`).
- Updated `docs/release-audit/wave-4.2/05-CODEX-HANDOFF.md`, `CURRENT_TASK.md`, and `docs/project/{10_KNOWN_ISSUES,11_AGENT_HANDOFF,12_RELEASE_GATE,15_PROGRESS,16_CHANGELOG}.md`. Recorded missing isolated Wave 4.1 checkpoint honestly for `W42-03` (`7→12→9`).

---

## 2026-12-24 — Wave 4.2: Persistence Correctness Closure & Adversarial Timing Verification (HOLD)

### Changed
- **`W42-01` — Conditional Conflict Branch Cleanup (`src/lib/resume/local-drafts.ts`, `src/components/resumes/useResumeDraft.ts`):** Added `BranchDeleteOptions` and atomic single-`readwrite`-tx `deleteLocalResumeDraftBranchDetailed()` validating `(uid, resumeId, writerId, baseRevision, localRevision, payloadHash, maxBaseRevision)` against immutable pre-fetch snapshots. Refreshes remaining branches on `"skipped_modified"`, reports `"unavailable" | "error"` truthfully, and atomically deletes late post-PATCH IDB writes when `stillDirty === false`.
- **`W42-02` — Truthful Hydration Durability (`src/lib/resume/draft-controller.ts`, `src/components/resumes/useResumeDraft.ts`):** Added `hasHistoricalDraft?: boolean` to `DraftSyncState`, exact copy distinguishing previous recovered drafts from pending/failed active edits, and `shouldAcceptLocalAck()` verifying `(attemptId, seq, generation, payloadHash)`. Hydration never marks active edited drafts `DURABLE` or clobbers `REAUTH_REQUIRED`.
- **`W42-03` — Broadcast Revision Validation (`src/lib/resume/draft-controller.ts`, `src/components/resumes/useResumeDraft.ts`):** Added monotonic `highestKnownRevisionRef`, `expectedResumeId` + `minRequiredRevision` validation in `resolveBroadcastFetchOutcome()`, `"stale"` rejection outcome, duplicate suppression (`<= highestKnownRevisionRef`), and bounded stale retry (`MAX_BROADCAST_STALE_RETRIES = 2`, `1500ms`).
- **`W42-04` — Dynamic Revision Revalidation (`src/components/resumes/useResumeDraft.ts`):** Added `conflictResolveSeqRef`, `conflictInstanceIdRef`, and post-await revalidation against live `highestKnownRevisionRef`; preserved conflict identity when higher revisions broadcast during an active conflict and rejected stale/superseded responses cleanly.

### Tests & Docs Added / Updated
- Added `tests/wave4-2-persistence-closure.test.ts` (`14/14`) and `tests/e2e/wave4-2-persistence.spec.ts` (`6/6` × `4` runs = `24/24`).
- Updated `scratch/run-e2e-prod-mocked.mjs` (`16` specs / `53` tests); added `scratch/bench-w42-5runs.mjs` + `scratch/bench-w42-5runs.json`.
- Added `docs/release-audit/wave-4.2/{01-ROOT-CAUSES,02-BEHAVIORAL-RED-GREEN,03-CONCURRENCY-MATRIX,04-VERIFICATION-RESULTS,05-CODEX-HANDOFF}.md`.
- Updated `CURRENT_TASK.md` and `docs/project/{10_KNOWN_ISSUES,11_AGENT_HANDOFF,12_RELEASE_GATE,15_PROGRESS,16_CHANGELOG}.md`. Historical Wave 4 / Wave 4.1 reports preserved untouched.

---

## 2026-12-24 — Wave 4.1: Persistence, Concurrency, Truthful Status & Tailored Copy Fixes (HOLD)

### Changed
- **Fix 1 — Undo During Active Autosave (`src/lib/resume/draft-controller.ts`, `src/components/resumes/useResumeDraft.ts`):** Added `inFlightPayloadRef` and `isDraftDirtyWithInFlight()`. Undo-to-A during delayed `PATCH B` stays dirty, persists desired `A` locally, keeps `beforeunload` active, rebases `A` onto `B`'s confirmed revision, and sends follow-up `PATCH A`.
- **Fix 2 — Multi-Tab Offline Branches (`src/lib/resume/local-drafts.ts`, `src/components/resumes/useResumeDraft.ts`, `src/components/resumes/ResumeStudio.tsx`):** Bumped `rb_workspace_drafts_v1` to `DB_VERSION = 2` (`LOCAL_DRAFT_SCHEMA_VERSION = 2`, `by_uid_resume` index preserving v0/v1 records). Keyed branches by `${uid}:${resumeId}:${writerId}`, enforced `(baseRevision, localRevision)` ordering, guarded cleanup ownership, added `readLocalResumeDraftBranches()` / `deleteLocalResumeDraftBranch()`, and surfaced selectable recovered branches in the conflict dialog.
- **Fix 3 — Failed Conflict Resolution (`src/lib/resume/draft-controller.ts`, `src/components/resumes/useResumeDraft.ts`, `src/components/resumes/ResumeStudio.tsx`):** Removed cached fallback in `keepServerVersion()`; added `canApplyFreshServerVersion()` returning `{ ok, error }` and preserving local edits, conflict modal, inline error, and IDB branch on failure (`401` surfaces `/sign-in`).
- **Fix 4 — Delayed Draft Hydration (`src/lib/resume/draft-controller.ts`, `src/components/resumes/useResumeDraft.ts`):** Added `editorGenerationRef`, pre-read sequence/rev capture, and `shouldAutoApplyRecoveredDraft()` preventing delayed reads from overwriting edits typed after open.
- **Fix 5 — Truthful Combined Status (`src/lib/resume/draft-controller.ts`, `src/components/resumes/useResumeDraft.ts`, `src/components/navigation/EditorHeader.tsx`):** Split `DraftSyncState` into independent `auth`, `cloud`, and `local` dimensions with `deriveSavePresentation()` wired through `statusPresentation`; local write failures never clobber `REAUTH_REQUIRED`/`CONFLICT` or hide `/sign-in`, `Retry sync`, or conflict actions.
- **Fix 6 — Broadcast Conflict Details (`src/lib/resume/draft-controller.ts`, `src/components/resumes/useResumeDraft.ts`):** Added `broadcastFetchSeqRef` and `resolveBroadcastFetchOutcome()` populating `conflictServerResumeRef` and `conflictInfo` (or explicit `serverSnapshotAvailable: false`) when user edits during a deferred broadcast `GET`.
- **Fix 7 — Tailored Copy Additive Contract (`src/lib/ai/schemas.ts`, `src/app/api/resumes/route.ts`, `src/lib/resume/draft-controller.ts`):** Added optional `resume_kind`, `job_title`, `job_description <= 20_000`, and `source_resume_id` to `ResumeCreateSchema` `kind: "manual"`. Verified `source_resume_id` ownership server-side (`404` on missing/foreign) to load only server-owned `analysis_source`, stripped `analysis_snapshot` and spoofed `id`/`user_id`/`published`, and updated `buildConflictCopyPayload()`. No Postgres migration required.

### Tests & Docs Added / Updated
- Added `tests/wave4-1-persistence-fixes.test.ts` (`7/7`), `tests/wave4-1-api-copy.test.ts` (`3/3`), and `tests/e2e/wave4-1-persistence.spec.ts` (`8/8` × `4` runs = `32/32`).
- Updated `tests/wave5-closures.test.ts`, `tests/wave4-data-reliability.test.ts`, `tests/e2e/performance-caching.spec.ts`, and `tests/e2e/v1-stabilization.spec.ts`.
- Added `docs/release-audit/wave-4.1/{01-ROOT-CAUSES,02-STATE-INVARIANTS,03-RED-GREEN-EVIDENCE,04-CONCURRENCY-MATRIX,05-PERSISTENCE-PERFORMANCE,06-REGRESSION-RESULTS,07-CODEX-REVIEW-HANDOFF}.md`.
- Updated `docs/project/{10_KNOWN_ISSUES,11_AGENT_HANDOFF,12_RELEASE_GATE,15_PROGRESS,16_CHANGELOG}.md` and `CURRENT_TASK.md`.

---

## 2026-12-24 — Wave 5: Premium Product Design, UI Refinement & Closures (HOLD)

### Changed
- **`SIGNIN-SSR-01` Root-Cause Fix (`W5-00-A`):** Moved `/sign-in` out of `src/app/(workspace)/loading.tsx`'s streaming `<Suspense>` boundary into `src/app/(auth)/sign-in/page.tsx` with `src/app/(auth)/layout.tsx` (`robots: { index: false, follow: false }`, no `loading.tsx`). Eliminated `<template id="B:0">` / `<div hidden id="S:0">` duplicate `<p>` and disabled `<input name="email">`.
- **`SAVECOPY-META-01` Existing-Contract Fix (`W5-00-B`):** Extracted `buildConflictCopyPayload()` in `src/lib/resume/draft-controller.ts` and wired it into `src/components/resumes/ResumeStudio.tsx` `saveCopy()`, preserving `spacing_mode`, `layout`, `section_order`, `hidden_sections`, `qr_target_url`, and content while stripping identity, publication state, and stale `analysis_snapshot`.
- **Templates (`/preview`):** Restored `.studio-desk-bg` dotted workspace canvas (`SampleResumePage.tsx`), un-nested `FitModeSelector` (`rounded-xl`/`rounded-lg` + semantic tokens), replaced hardcoded hexes / inset green shadow in `ManualLayoutControls.tsx` and `TemplateWorkspaceHeader.tsx` (`rounded-xl` CTA).
- **Dashboard (`/dashboard`):** Removed redundant `Draft` badge next to `Published`, neutral default border on `Base` card, aligned title/role block (`sm:min-h-[2.625rem]`), tightened orphan `"Start a targeted draft"` card (`min-h-[280px] p-5`).
- **Career Profile (`/profile`), Auth (`/sign-in`), Settings (`/settings`):** Softened uppercase sidebar/section labels (`Personal`/`Career`/`Additional`, `Connected sign-in methods`), framed `ProfileSectionPagination` bar, added subtle print-hidden `.rb-home-hero-backdrop` behind `/sign-in`, removed duplicate description line in `PublishedLinksSettings.tsx`.
- **AI Edits & Motion Hygiene:** Defensively guarded `original_text`, `suggested_text`, `edited_text`, and `matched_keywords` in `DiffStudioPanel.tsx` (prevents Error Boundary crash on incomplete legacy `diff_items`); replaced all 3 `transition-all` occurrences (`OnboardingStoryBeat.tsx`, `AtsScorePanel.tsx`, `LayoutControlsPanel.tsx`).

### Tests & Docs Added / Updated
- Added `tests/wave5-closures.test.ts` (`1/1`); updated `tests/profile-redesign.test.ts` sentence-case assertions.
- Added `docs/release-audit/wave-5/{01-VISUAL-AUDIT,02-DESIGN-SYSTEM,03-IMPLEMENTATION,04-RESPONSIVE-RESULTS,05-VISUAL-REGRESSION,06-REMAINING-ISSUES}.md`.
- Updated `docs/project/{10_KNOWN_ISSUES,11_AGENT_HANDOFF,12_RELEASE_GATE,15_PROGRESS,16_CHANGELOG}.md` and `CURRENT_TASK.md`.

### Deferred / Not Executed
- Tailoring metadata (`job_title`, `job_description`, `kind: "tailored"`, `analysis_source`) on conflict copy requires owner approval for additive `POST /api/resumes` schema change.
- Zero live AI calls, zero production DB migrations (`010_performance_indexes.sql`), zero deployments, zero git commits, zero Waves 6–10 edits.

---

## 2026-12-24 — Wave 4: Data Reliability, Autosave, Offline Recovery, Conflict Management & Closures (HOLD)

### Changed
- **Retry-After Support (`src/lib/api/client.ts`):** Parsed `Retry-After` HTTP header into `ApiClientError.retryAfterMs` (clamped `<= 60_000 ms`).
- **Versioned Local Draft Store (`src/lib/resume/local-drafts.ts`):** Added `LOCAL_DRAFT_SCHEMA_VERSION = 1`, `schemaVersion`, `localRevision`, `lastConfirmedRevision`, and `isValidLocalDraftRecord()` accepting valid v0/v1 drafts while rejecting corrupt or unknown future versions (`W4-T28`).
- **Save State Controller (`src/lib/resume/draft-controller.ts`):** Expanded `SaveStatus` to 9 states (`saved`, `pending`, `local`, `offline`, `saving`, `retrying`, `failed`, `conflict`, `reauth`), added `MAX_AUTO_RETRIES = 3`, `BASE_RETRY_DELAY_MS = 1500`, `MAX_RETRY_DELAY_MS = 15_000`, `ConflictInfo`, `classifySaveError()`, `computeRetryBackoffMs()`, `computeChangedAreas()`, and `buildConflictSummary()`.
- **Autosave & Conflict Recovery (`src/components/resumes/useResumeDraft.ts`):** Enforced `850ms` debounce / `3500ms` max-wait / `250ms` online reconnect debounce, monotonic `localEditSeqRef`, bounded retry backoff, `401 -> reauth` write halt (`reauthBlocked`), IDB rebase re-persist on newer edits, mount `offline_stale_base` conflict detection + `keepServerVersion()`, event-arg-only `visibilitychange`/`pagehide` `keepalive` flushes, and honest `pending` status on IDB write failure.
- **Editor Conflict & Auth Recovery UI (`src/components/navigation/EditorHeader.tsx`, `src/components/resumes/ResumeStudio.tsx`):** Updated all 9 status labels (`Reconnecting…`, `Couldn't save changes`, `Sign in again to continue syncing` + `/sign-in` new-tab link + `Retry sync`, `Newer version available` + `Review` + `Save copy`), added compact conflict review modal (`Close`, `Save my changes as a copy`, `Keep latest saved version`), and wired `Ctrl+S` manual coalesced flush.

### Tests Added / Updated
- Added `tests/wave4-data-reliability.test.ts` (`5/5`: error classification, backoff/`Retry-After`, conflict diff areas, IDB v1/legacy/corrupt/quota/unavailable/cross-account isolation, stale ATS snapshot).
- Added `tests/e2e/onboarding-freelancer.spec.ts` (`W4-00-D` / `W4-T25`, `1/1`).
- Updated `tests/e2e/performance-caching.spec.ts` line 564 to assert Wave 4 retry status copy (`"Reconnecting…"` -> `"Couldn't save changes"` within `18s`).

### Documentation Added / Updated
- Added `docs/release-audit/wave-4/01-PERSISTENCE-ARCHITECTURE.md` and `docs/release-audit/wave-4/02-VERIFICATION-MATRIX.md`.
- Updated `docs/project/{10_KNOWN_ISSUES,11_AGENT_HANDOFF,12_RELEASE_GATE,15_PROGRESS,16_CHANGELOG}.md` and `CURRENT_TASK.md`.

### Deferred / Not Executed
- Offline architecture selected: **Option A** (IndexedDB recovery on reconnect; no Service Worker offline shell — `W4-T04` remains `PARTIALLY VERIFIED`).
- Minor `ResumeStudio.tsx:467` `saveCopy` field omission (`spacing_mode`, `job_title`, `job_description`) logged without changing API contract.
- Zero live AI calls, zero production DB migrations (`010_performance_indexes.sql`), zero deployments, zero git commits, zero Waves 5–10 edits.

---

## 2026-12-24 — V1 Waves 1–3 Sequential Implementation (HOLD)

### Changed
- **Matching Engine (`MATCH-REGR-01`):**
  - `src/features/tailoring/services/evidenceMatcher.ts`: Stopped `grouped` (`alternatives`) and `adjacent` (`TRANSFERABLE`) overrides from masking `mismatch` / majority-missing mandatory / contradictory JD states; expanded generic `Git`/`Excel` tool guard; removed `!grouped` bypass from contradiction check; fixed `majorExperienceGap` so it downgrades `direct -> transferable` without upgrading `mismatch -> transferable`; added `zeroProfMissingMajority` and `belowMinYearsWithNoDirect` guards.
  - `src/features/tailoring/services/skillRelations.ts`: Treated SQL RDBMS dialects (`PostgreSQL`, `MySQL`, `SQL Server`, `SQLite`) as `superset` satisfying generic `SQL` requirements (one-way; `SQL -> PostgreSQL` remains `prerequisite`).
  - Result on 100-pair matrix (`qa/phase2/matrix.json`): `82/88/91` (`17` failed) → **`91/92/91` (`13` failed, `0` leaks, `strictOnly: ['gt-077']`)**.
- **Question Engine (`AI-Q-01`):**
  - `src/features/tailoring/services/questionEngine.ts`: Prioritized employer ambiguity (`jobAnalysis.contradictions`) ahead of candidate uncertainty; added mandatory `TRANSFERABLE`, `responsibility`, and `availability` prompts with deduplication and `allowSkip: true`.
- **Auth Revocation (`SEC-REV-01`):**
  - `src/lib/auth/verify.ts`: Added optional `checkRevoked` option forwarded to `verifyFirebaseIdToken`.
  - `src/app/api/resumes/[id]/publication/route.ts`: Enabled `checkRevoked: true` on `PUT` (publish/unpublish/rotate/revoke/settings); kept `GET` fast.
  - `src/app/api/resumes/[id]/route.ts`: Enabled `checkRevoked: true` on `DELETE`; kept `GET`/`PATCH` fast.
- **ATS Snapshot Integrity (`ATS-01`):**
  - `src/lib/resume/analysis-engine.ts`: Retired legacy `ats_score_after` fallback when no valid compatible current snapshot exists (returns `null` + `not_analyzed` while leaving DB column intact).
- **Mobile Dashboard Header (`UI-390-01`):**
  - `src/components/resumes/DashboardHeader.tsx`: Wrapped search bar full-width on `<640px` above `Sort` and `Select resumes` (`44×44px`) so `"Find a resume"` and `"Sort: Last edited"` never clip on `390px` viewports while keeping `1440px` single-row layout (`cardGridY1440 = 188px`).

### Tests Updated / Added
- Added `tests/release-v1-waves1-3.test.ts` (`11` synthetic tests covering `MATCH-REGR-01`, `AI-Q-01`, `ATS-01`, and `SEC-REV-01`).
- Updated `qa/regression-tests/reality.test.ts` to enforce live thresholds (`strict >= 86`, `relaxed >= 90`, `band >= 90`, `leaks === 0`) while preserving historical provenance files untouched.
- Updated `tests/dashboard-polish.test.ts` to assert real snapshot/computed ATS scores instead of retired legacy `ats_score_after` fallback.
- Updated `tests/e2e/dashboard-layout.spec.ts` mobile row-order assertions for the `UI-390-01` full-width search layout.

### Documentation Added / Updated
- Added `docs/project/12_RELEASE_GATE.md`, `docs/project/15_PROGRESS.md`, `docs/project/16_CHANGELOG.md`.
- Updated `docs/project/10_KNOWN_ISSUES.md`, `docs/project/11_AGENT_HANDOFF.md`, `CURRENT_TASK.md`.

### Deferred / Not Executed
- `DB-01` cursor pagination deferred based on `1/10/50/100`-resume Postgres 16 benchmark (`35.13 -> 48.83 ms`, `93 KB` raw).
- Waves 4–10 roadmap retained in `docs/project/15_PROGRESS.md`.
- Zero live AI calls, zero production DB migrations (`010_performance_indexes.sql`), zero deployments, zero git commits.
