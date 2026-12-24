# Canonical State Management & Local-First Draft Persistence

## 1. Canonical Onboarding Draft State (`OnboardingDraftState`)
Single unified reducer-backed object persisted in IndexedDB (`rb_onboarding_drafts_v1`, object store `onboarding_drafts`, keyed strictly by Firebase `uid`, `schemaVersion: 1`):
- `draftId`, `uid`, `schemaVersion`, `revision`, `updatedAt`, `lastSyncedAt`
- `currentStage`: `"welcome" | "details" | "review"`
- `currentSection`: `"about" | "education" | "skills" | "projects-experience" | "additional"`
- `creationMethod`: `null | "manual" | "upload" | "paste" | "profile"`
- `careerStage`, `targetRole`, `goal`
- `personalInformation` (`full_name`, `email`, `phone`, `location`, links, `summary`, `languages`)
- `education[]`, `skills[]`, `projects[]` (including guided contribution answers & evidence links), `experiences[]`, `certifications[]`, `achievements[]`, `volunteer[]`, `publications[]`, `experienceSelections[]`
- `syncToCareerProfile`: `boolean` (user-controlled merge setting)
- `pendingSuggestions` & `undoSnapshots` in transient in-memory hook state (never corrupting confirmed draft entries prior to Accept).

## 2. Persistence & Recovery Guarantees
- **350ms trailing debounce**: Keystrokes update React state immediately (`<16ms`), while IndexedDB writes batch every `350ms` (`Saved on this device`, `Saving`, `Offline — saved on this device`, `Save failed`).
- **Session/Account Isolation**: AuthProvider calls `clearUserOnboardingDraft(oldUid)` (or `clearAllOnboardingDrafts()`) on logout or UID swap. Never stores auth tokens, passwords, or large drafts in `localStorage`.
- **Discard & Completion**: Clearing/discarding prompts confirmation; confirmed `POST /api/onboarding` commit removes only the committed local onboarding draft after HTTP 2xx.
