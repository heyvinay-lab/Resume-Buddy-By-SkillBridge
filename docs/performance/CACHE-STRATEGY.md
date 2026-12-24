# Caching Strategy & User Isolation

## 1. Client Server-State Configuration (`src/lib/query/query-client.ts` & Feature Hooks)

- All authenticated TanStack Query keys are strictly user-scoped (`["user", uid, ...]` in `src/lib/query/query-keys.ts`).
- Tuned freshness (`staleTime`) windows by resource volatility:
  - **Dashboard Resume Summaries (`ResumeDashboard.tsx`)**: `staleTime: 2 * 60_000` (2 minutes), preventing redundant `?view=summary` refetches while switching between `/dashboard`, `/profile`, `/settings`, and `/preview`.
  - **Account Settings Overview (`AccountSettingsWorkspace.tsx`)**: `staleTime: 10 * 60_000` (10 minutes).
  - **Individual Resume Editor (`ResumeStudio.tsx`)**: `staleTime: 60_000` (1 minute), backed by IndexedDB local drafts (`src/lib/resume/local-drafts.ts`) and optimistic mutation cache updates.
  - **Onboarding Status (`ResumeDashboard.tsx`)**: `staleTime: 5 * 60_000`, enabled only when `resumes.length === 0` and `!readOnboardingDismissed(uid)`.
- Bounded single-card hover-intent prefetch in `ResumeDashboard.tsx`:
  - Debounced `120ms` on hover (`onMouseEnter`), cancelled on mouse leave (`onMouseLeave`), skipped when `navigator.connection?.saveData` is active or when `queryClient.getQueryData(queryKeys.resume(uid, resumeId))` is already populated.

## 2. Cache Invalidation & Session Wipe Guarantees

- **Sign-Out & User Switch (`src/components/auth/AuthProvider.tsx`)**:
  - `wipeUserSessionState()` cancels in-flight queries, clears the entire `QueryClient`, wipes `clearUserLocalDrafts(oldUid)` (or `clearAllLocalDrafts()`), and removes `SETTINGS_RETURN_STORAGE_KEY` from `sessionStorage` immediately on UID change or `logout()`.
- **HTTP Caching Boundaries**:
  - All user-specific API endpoints (`/api/resumes`, `/api/master-bank`, `/api/account`, `/api/onboarding`, `/api/resumes/[id]`) return `Cache-Control: private, no-store` to guarantee zero shared/CDN or cross-user caching.
