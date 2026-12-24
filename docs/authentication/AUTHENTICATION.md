# Authentication Architecture (`Resume Buddy 2.0 by SkillBridge`)

## Overview
Resume Buddy uses Firebase Authentication exclusively for client sign-in and session tokens, paired with server-side Firebase Admin verification in Next.js API routes and Supabase PostgreSQL storage.

**Permanent Product & Security Policy — Zero Guest Mode:**
- Supported sign-in methods: **Google Sign-In** (popup button + optional Google One Tap) and **Email & Password** (Sign in, Create account, Forgot password / Password reset).
- Anonymous / guest sessions are permanently disabled (`tests/audit-defensive-repairs.test.ts` `AUD-SEC-002` and `tests/onboarding-auth-flow.test.ts`). No "Continue as guest" entry points, anonymous Firebase triggers, or guest-to-account merge endpoints exist.

## Directory & Module Layout
- Entry Route: `src/app/(workspace)/sign-in/page.tsx` -> `src/components/auth/SignInPage.tsx` -> `src/components/auth/AuthGateView.tsx`
- Navigation Header: `src/components/navigation/AuthHeader.tsx` (uses `HeaderFrame`, `BrandIdentity`, and `ThemeSwitcher`)
- Core UI Orchestrator: `src/components/auth/AuthCard.tsx`
- Feature Modules (`src/features/auth/`):
  - `components/GoogleSignInButton.tsx` — "Continue with Google" trigger with busy/One-Tap loading labels
  - `components/SignInForm.tsx` — Email + Password sign-in form with inline Caps Lock notice and Forgot password link
  - `components/SignUpForm.tsx` — Email + Password (`>= 8` chars) + Confirm Password form backed by `PasswordRequirements`
  - `components/ForgotPasswordForm.tsx` — Email-only password reset request view
  - `components/ResetConfirmation.tsx` — Inbox confirmation screen with 30-second resend cooldown, Change email, and Back to sign in
  - `components/AuthFooter.tsx` — Legal links (`/terms` and `/privacy`)
  - `components/AuthError.tsx` — Accessible `role="alert"` inline banner
  - `hooks/useAuthForm.ts` — Mode state, field validation, duplicate-submit guard, and resend cooldown timer
  - `hooks/useAuthRedirect.ts` — Post-auth destination resolution and router replacement
  - `schemas/authSchemas.ts` — Zero-dependency client validation (`emailSchema`, `signInSchema`, `signUpSchema`, `resetPasswordSchema`, `normalizeEmailInput`)
  - `services/authContextCopy.ts` — Controlled heading/description lookup (`getAuthContextCopy`)
  - `services/authErrors.ts` — Safe human-readable Firebase error mapper (`formatAuthError`)
- Shared Security & Routing Helpers:
  - `src/lib/auth/return-path.ts` (`resolveAuthBackHref` and return-path validation)
  - `src/lib/auth/resolve-post-auth-client.ts` (`resolvePostAuthDestination`)
  - `src/components/settings/PasswordInput.tsx` (shared password field with reveal toggle, Caps Lock tracking, and error binding)
