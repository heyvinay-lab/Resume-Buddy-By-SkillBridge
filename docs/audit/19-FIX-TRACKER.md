# 19 — Repair & TDD Implementation Tracker

All 8 confirmed issues followed **RED -> GREEN** TDD using `tests/audit-defensive-repairs.test.ts`:
- **Red Baseline:** Running `npx vitest run tests/audit-defensive-repairs.test.ts` prior to fixes produced `8/8` assertion failures reproducing each issue directly.
- **Green Pass:** Minimal defensive fixes and shared abstractions brought all `8/8` assertions (and all `22` files / `137` Vitest tests) to pass cleanly.

## Fix Mapping

1. **`AUD-SEC-001` (Retired Account Status Code)**
   - **Root Cause:** `ensureUserProfile` (`src/lib/supabase/server.ts`) mapped Postgres trigger exception `P0001` to `SupabaseConfigError`, causing `apiErrorResponse` to respond with HTTP `503`.
   - **Fix:** Added `AccountRetiredError` in `src/lib/supabase/server.ts` and handled `AccountRetiredError` in `src/lib/auth/verify.ts` (`apiErrorResponse`) with HTTP `401` and `Cache-Control: private, no-store`.

2. **`AUD-SEC-002` (`/api/account` & Legacy Anonymous Auth Cleanup)**
   - **Root Cause:** `.catch(() => null)` around `verifyFirebaseIdToken` masked `FirebaseAdminConfigError` (`503`) into `401`; `GET /api/account` returned `isAnonymous: true` `200`; dormant `upgradeAnonymous*` functions remained in `AuthProvider`, `client.ts`, and `AccountSettingsWorkspace.tsx`.
   - **Fix:** Extracted `verifyOptionalAccountToken` in `src/app/api/account/route.ts` re-throwing `FirebaseAdminConfigError`, rejected `anonymous` provider tokens cleanly with HTTP `401`, added `Cache-Control: private, no-store` to `DELETE`, and removed `upgradeAnonymous*` helpers cleanly while preserving optional `SecuritySettings` props.

3. **`AUD-CACHE-001` (Cross-Route Query & IDB Coherence)**
   - **Root Cause:** `ResumeStudio` (`saveCopy`, `handleDeleteResume`) and `PublicationPanel` left `queryKeys.resumes(uid)`, `queryKeys.settings(uid)`, and local IndexedDB drafts unsynchronized.
   - **Fix:** Created `src/lib/query/cache-sync.ts` (`syncCreatedResumeCache`, `syncDeletedResumeCache`, `syncPublicationCache`) updating detail, dashboard list summary (`published`, `publication_mode`, `published_updated_at`), and settings caches atomically alongside `deleteLocalResumeDraft` in `ResumeStudio.tsx` and `ResumeDashboard.tsx`.

4. **`AUD-DATA-001` (Coalesced Career Profile Autosave & Reorder Sync)**
   - **Root Cause:** `persistProfileDraft` exited early if `inFlightSaveRef.current` was `true` without queueing a follow-up flush when newer edits arrived mid-request; `reorderSectionEntries` did not update `queryKeys.careerProfile(uid)`.
   - **Fix:** Created `src/lib/master-bank/autosave-queue.ts` (`runCoalescedSave`) re-checking `editVersionRef.current` against `submittedVersion` using `latestDraftRef.current`, and added `syncCareerProfileCache(null, nextItems)` (and rollback sync on error) in `src/components/profile/useCareerProfile.ts`.

5. **`AUD-PERF-001` (Duplicate Landing Auth Listener Elimination)**
   - **Root Cause:** `src/components/home/LandingAccess.tsx` wrapped `<WorkspaceAccess />` unconditionally inside duplicate `<MotionRoot>`, `<ToastProvider>`, and `<AuthProvider>`.
   - **Fix:** Reused `useOptionalAuth()` so root `<AppProviders>` renders `<WorkspaceAccess />` directly with zero extra Firebase auth listeners, retaining standalone fallback wrapping when `useOptionalAuth()` is `null`.

6. **`AUD-DATA-002` (`Cache-Control: private, no-store` Completeness)**
   - **Root Cause:** Six authenticated JSON return paths omitted explicit `Cache-Control: private, no-store`.
   - **Fix:** Added explicit `Cache-Control: private, no-store` headers on `src/app/api/resumes/route.ts` replay, `src/app/api/resumes/[id]/route.ts` `DELETE`, `src/app/api/resumes/[id]/assist/route.ts` (`0` and `>= 1` suggestions), `src/app/api/master-bank/route.ts` (`PATCH reorder`, `DELETE`), `src/app/api/validate-pdf/route.ts`, and `src/app/api/account/route.ts` (`DELETE`).

7. **`AUD-A11Y-001` (Dialog Focus Management & Touch Target Height)**
   - **Root Cause:** Custom overlays lacked uniform `Tab` focus trapping, body scroll locking, and opener focus restoration; `AuthCard` `"Forgot password?"` button rendered at `16px` height.
   - **Fix:** Created shared `src/hooks/useDialogA11y.ts` and wired it into `ManageSharingDialog.tsx`, `ResumeImportModal.tsx`, and `ResumeDashboard.tsx` (`manualCopyLink` modal); updated `"Forgot password?"` in `src/components/auth/AuthCard.tsx` to `min-h-7 rounded-md px-1.5 py-1 -my-1` (verified `115x28px` live).

8. **`AUD-AI-001` (Onboarding Non-Destructive Merge & URL Scheme Guard)**
   - **Root Cause:** `OnboardingStudio.tsx` overwrote typed profile inputs with `""` on null AI-extracted fields; `TailorRequestSchema.job_url` used `z.string().url()` without restricting non-HTTP schemes.
   - **Fix:** Added `mergeExtractedOnboardingFields` in `src/components/onboarding/onboarding-types.ts` (wired into `OnboardingStudio.tsx`), and refined `TailorRequestSchema.job_url` in `src/lib/ai/schemas.ts` to enforce `^https?:\/\/`.
