# Resume Buddy V1 — State Management & Cache Architecture

**Date:** 2026-12-23

## 1. Server Cache (TanStack Query)
- Centralized keys live in [`src/lib/query/query-keys.ts`](../../src/lib/query/query-keys.ts): `profile(uid)`, `careerProfile(uid)`, `resumes(uid)`, `resumesFull(uid)`, `resume(uid, resumeId)`, `publishedLinks(uid, resumeId?)`, `settings(uid)`, `onboarding(uid)`, and `templates(templateVersion)`.
- **Stale-while-revalidate safety:** `ResumeDashboard` checks `(!owned || checkingOnboarding) && !error` for loading skeletons so cached cards remain visible during background refetches. If refresh fails while cached cards exist, an amber alert banner keeps data readable with a `Try again` action.
- **Out-of-order revision guard:** `shouldAcceptResumeRevision` in `src/lib/query/cache-sync.ts` rejects older revisions even if their wall-clock timestamp appears newer (unit-tested in `tests/ux-reliability-v1.test.ts`).

## 2. Optimistic Updates & Rollback
- **Dashboard Rename (`ResumeDashboard.tsx`):** Updates cached card title immediately and rolls back on failure without clobbering newer revisions.
- **Career Profile Skills (`useCareerProfile.ts`):** Queues non-blocking skill updates with versioned rollback so rapid clicks are preserved instead of overwritten.
- **Bulk Delete (`ResumeDashboard.tsx`):** Batches `DELETE` calls in chunks of 3 via `Promise.allSettled`. Only succeeded IDs are purged from Query cache and IDB; failed IDs remain selected and visible with an accurate partial-failure toast.

## 3. UI & Session Persistence
- **Dashboard Filter/Sort/Search:** URL `?filter=` controls active tab; `sessionStorage` key `rb_dashboard_controls_v1:<uid>` restores `sortBy`, `query`, and fallback `filter` during initial client hydration without triggering React 19 `set-state-in-effect` lint violations.
- **Global Command Palette:** `CommandPalette.tsx` holds only mount/open state and lazily imports `CommandPaletteDialog.tsx` on first `Ctrl/Cmd+K` press. It reads cached resumes directly from `queryClient` with zero extra network calls.

## 4. Theme & Auth Context
- `ThemeProvider.tsx` exports `useOptionalTheme()` so `CommandPaletteDialog` works safely even outside optional wrappers and keeps Light/Dark/System synchronized without resetting editor state (`T18` PASS).
- `AuthProvider.tsx` clears resume, onboarding, and profile IndexedDB stores (`rb_profile_drafts_v1`) on logout/account switch.
