# V1 Onboarding Cache & Data Flow Strategy

## 1. Local Dictionaries & Client Compute (Zero HTTP Requests)
- `src/features/onboarding/data/`: Static TypeScript dictionaries (`careerStages.ts`, `careerRoles.ts`, `institutions.ts`, `skills.ts`, `sectionRules.ts`) power role search, education autocomplete, skill search/alias normalization, and adaptive section ordering with `0` network calls.
- `src/features/onboarding/hooks/useResumePreview.ts`: Uses `React.useDeferredValue` + `draftToResumeContent` + `<ResumeRenderer>` to keep keystrokes synchronous while updating live A4 layout measurements on the client.

## 2. Local-First IndexedDB Persistence
- `src/features/onboarding/services/onboardingPersistence.ts`: Stores canonical `OnboardingDraftState` (`schemaVersion: 1`) in IndexedDB database `rb_onboarding_drafts_v1` keyed strictly by Firebase `uid`, debounced at `350ms`.
- `AuthProvider.tsx`: Clears user drafts on sign-out or UID switch (`clearUserOnboardingDraft` / `clearAllOnboardingDrafts`).

## 3. Server Fetch & React Query Reuse
- Startup uses `GET /api/onboarding?summary=1` (`queryKeys.onboarding` summary key, `staleTime: 60_000`) to check `has_usable_profile` via lightweight `head: true` Postgres counts.
- Full `GET /api/master-bank` runs lazily only if the user selects **Use Career Profile** or reaches **Review** with an existing profile to compute duplicate-safe merge stats.
- `POST /api/onboarding` invalidates `queryKeys.resumes`, `queryKeys.careerProfile`, and `queryKeys.onboarding` after committing.
