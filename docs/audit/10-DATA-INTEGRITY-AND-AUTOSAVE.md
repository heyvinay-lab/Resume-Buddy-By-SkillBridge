# 10 — Data Integrity, Persistence & Autosave Audit

## Studio Draft Lifecycle (`useResumeDraft`, `local-drafts.ts`, `draft-controller.ts`)
- Deterministic payload hashing (`hashDraftPayload`) skips no-op PATCHes cleanly.
- Debounced autosave (`950ms`) + maxWait (`3500ms`) writes local recovery snapshots into user-scoped IndexedDB (`${uid}:${resumeId}`) and cleans up when synced.
- `applyDraftReload` cleanly resets `blocked`, `error`, `status`, pending timers, and undo/redo history after HTTP `409 Conflict`.
- `AuthProvider.wipeUserSessionState` clears React Query and IndexedDB entries on sign-out / account switch / account deletion.

## Confirmed Defects
1. **AUD-CACHE-001 (P1):**
   - `ResumeStudio.handleDeleteResume` (`src/components/resumes/ResumeStudio.tsx:259-274`) routes back to `/dashboard` without removing `queryKeys.resume(uid, draft.id)`, pruning `queryKeys.resumes(uid)`, invalidating `queryKeys.settings(uid)`, or calling `deleteLocalResumeDraft(uid, draft.id)`. Within 60s `staleTime`, `/dashboard` displays the deleted resume and opening it returns 404.
   - `ResumeStudio.saveCopy` (`src/components/resumes/ResumeStudio.tsx:242-257`) duplicates a resume without priming `queryKeys.resume(uid, copy.resume.id)` or invalidating `queryKeys.resumes(uid)`.
   - `PublicationPanel.send` (`src/components/resumes/PublicationPanel.tsx:75-108`) updates `queryKeys.publishedLinks` without updating/invalidating `queryKeys.resumes` or `queryKeys.settings`, causing stale Published filters/badges and link counts across Studio, Dashboard, and Settings.
   - `ResumeDashboard.deleteSaved` (`src/components/resumes/ResumeDashboard.tsx:656-673`) omits `deleteLocalResumeDraft(uid, removed.id)` cleanup.
2. **AUD-DATA-001 (P1):**
   - `useCareerProfile.persistProfileDraft` (`src/components/profile/useCareerProfile.ts:306-347`) returns `false` immediately when `inFlightSaveRef.current === true`; if a slow network save overlaps a subsequent edit's `900ms` debounce, the second edit stays `"dirty"` with no follow-up timer scheduled until the user edits again.
   - `useCareerProfile.reorderSectionEntries` (`src/components/profile/useCareerProfile.ts:549-576`) fails to update `syncCareerProfileCache` with the new item order, so navigating away and back within 5 minutes restores stale order from React Query cache.
