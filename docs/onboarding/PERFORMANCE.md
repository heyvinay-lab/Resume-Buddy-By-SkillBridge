# V1 Onboarding Performance Characteristics

## 1. Measured Architecture Safeguards
- **Zero-Network Editing:** Typing in any section, searching roles/skills/institutions, switching adaptive section order, and updating the live `<ResumeRenderer>` A4 preview trigger `0` `/api/` requests (verified in Playwright E2E `apiRequestsDuringGuidedEdit` check).
- **Debounced Local Persistence:** `useOnboardingDraft` batches IndexedDB writes at `350ms` trailing debounce so keystrokes update React reducer state synchronously without blocking the main thread.
- **Deferred Preview Rendering:** `useResumePreview` wraps `draftToResumeContent(draft)` in `useDeferredValue`, decoupling typing responsiveness from A4 Smart Auto-Fit measurement cycles.
- **Lightweight Initial Hydration:** `GET /api/onboarding?summary=1` executes exact `head: true` count queries rather than streaming full Career Profile JSON arrays upfront.
- **Single Atomic Commit:** `POST /api/onboarding` completes onboarding, persists approved Career Profile entries via `save_career_entries`, and creates the resume in one request guarded by `client_request_id`.
