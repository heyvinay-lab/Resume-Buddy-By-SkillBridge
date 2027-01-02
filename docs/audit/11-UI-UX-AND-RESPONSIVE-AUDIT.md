# 11 — UI/UX & Responsive Architecture Audit

## Measured Responsive Behavior (`320px`–`1440px`, Light & Dark)
- Playwright suites (`25` passing non-emulator specs) + `baseline-probe.mjs` verified `0px` horizontal overflow (`scrollWidth === innerWidth`) across desktop, tablet, and mobile viewports on `/`, `/preview`, `/help`, `/sign-in`, `/dashboard` (via E2E), `/profile` (via E2E), and `/settings` (via E2E).
- Header unification: `SharedHeader`, `WorkspaceHeader`, `EditorHeader`, `PublicResumeHeader`, `AuthHeader`, and `SecondaryPageLayout` share consistent floating pill frames and `AccountMenu` light/dark/system theme switcher.
- `HomeThemeSwitcher` stays unobtrusively pinned bottom-right (`bottom-[4.75rem]` on onboarding mobile to avoid overlapping sticky CTAs) and intentionally returns `null` on `/settings` and `/help`.
- `AuthGateView` / `SignInPage` / `AuthCard` exclusively present Google Sign-In and Email/Password modes (zero guest UI or anonymous sign-in triggers).

## Residual Cleanup
- `AuthProvider.tsx`, `AccountSettingsWorkspace.tsx`, `firebase/client.ts` still retain dormant `upgradeWithGoogle` / `upgradeWithEmail` / `upgradeAnonymous*` functions from pre-removal guest sessions (`AUD-SEC-002` cleanup candidate, zero live UI triggers).
- `ResumeDashboard` filter bar, `AtsScorePanel` Design shortcut, `AiEditsPanel` Goal/Scope pills, and `HelpCenterWorkspace` FAQ accordion search are all wired to live handlers.
