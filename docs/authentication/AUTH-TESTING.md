# Authentication Test Coverage & Verification Matrix

## Automated Unit & SSR Suites (Vitest)
Run via `npm test`:
- `tests/auth-redesign.test.ts` (6 tests): Context copy allowlist mapping, Back navigation open-redirect & protected-loop blocking, sign-in/sign-up/reset schemas (including long passphrases), error sanitization without code leaks, 3-column `AuthHeader` structure without marketing tabs or floating theme pill, and single-logo `AuthGateView` + `AuthCard` Sign-In / Sign-Up / Reset views.
- Related regression suites passing alongside auth redesign:
  - `tests/header-navigation.test.ts` (6 tests)
  - `tests/onboarding-auth-flow.test.ts` (5 tests)
  - `tests/audit-defensive-repairs.test.ts` (8 tests, including `AUD-SEC-002`)
  - `tests/settings-redesign.test.ts` (9 tests)
  - `tests/help-redesign.test.ts` (7 tests)
  - `tests/one-tap.test.ts` (3 tests)
  - Full Vitest total observed prior to final check: **26 test files / 164 tests passed**.

## Automated End-to-End Suites (Playwright + Headless Chrome)
Executed against isolated production server (`node next start -p 3102`) using mocked Identity Toolkit / API routes where applicable:
- `tests/e2e/auth-redesign.spec.ts` (4 tests):
  1. Verifies dedicated 3-column header geometry (`headerGeo < 8px`), single `Resume Buddy` brand instance, zero pre-auth API calls, dark mode switch, wrong-password inline error sanitization (clearing only the deliberate mocked HTTP 400 console entry while ensuring zero unexpected errors), mode switch email preservation / error clearing, password mismatch inline feedback, Forgot Password inbox screen + 30s disabled resend cooldown, and desktop/mobile screenshot captures (`320x640`, `390x844`, `1440x900`).
  2. Context copy adaptation across `/settings`, `/profile`, `/create`, `/resumes/[id]`, `?view=share`, `?reason=expired`, and `/api/onboarding` skip verification on direct `/settings` return.
  3. New-user `/onboarding` routing via `GET /api/onboarding?summary=1` (verifying full `/api/onboarding` is skipped), `/help` link navigation, and protected `?from=/dashboard` neutralization to `/`.
  4. `0px` horizontal overflow across 12 viewports (`320px` to `1920px`) in light and dark modes.
- Companion E2E specs verifying `"Sign in"` flow compatibility and downstream UX:
  - `dashboard-layout.spec.ts` (3 tests)
  - `help-redesign.spec.ts` (5 tests)
  - `merged-published-resumes.spec.ts` (3 tests)
  - `performance-caching.spec.ts` (3 tests)
  - `profile-redesign.spec.ts` (2 tests)
  - `settings-redesign.spec.ts` (6 tests)
  - `v1-onboarding.spec.ts` (4 tests)

## Suites Not Executed Locally
- `tests/e2e/workspace.spec.ts`: Requires a live Firebase Auth Emulator running on `127.0.0.1:9099` (`Test-NetConnection` confirmed port `9099` was not listening in this workspace).
