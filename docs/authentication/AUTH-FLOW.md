# Authentication Flows & Post-Auth Routing

## Supported Entry Parameters (`/sign-in`)
`SignInPage.tsx` reads query parameters safely without echoing raw query values into the DOM:
- `?next=<path>`: Validated internal destination preserved across Sign In / Create Account.
- `?mode=signup` or `?mode=reset`: Opens the matching initial card view directly without extra navigation hops.
- `?reason=expired`: Displays calm session re-authentication copy (`Welcome back` / `Sign in again to continue.`).
- `?from=<path>`: Safe public referrer override for the header Back link.

## Context-Aware Messaging (`getAuthContextCopy`)
Defined in `src/features/auth/services/authContextCopy.ts`:
- `signup` mode -> `"Create your account"` / `"Save your career profile and build multiple resumes."`
- `reset` mode -> `"Reset your password"` / `"Enter your email address to receive a password reset link."`
- `reset-sent` mode -> `"Check your inbox"` / `"If an account exists for this email, you'll receive instructions to reset your password."`
- `sessionReason === "expired"` -> `"Welcome back"` / `"Sign in again to continue."`
- `returnTo === "/settings"` -> `"Sign in to continue"` / `"Access your account settings."`
- `returnTo` matching `/profile` or `/master-bank` -> `"Access your career profile"` / `"Manage your professional information in one place."`
- `returnTo` matching `/published`, `/dashboard?filter=published`, or `/resumes/*?view=share` -> `"Sign in to publish"` / `"Create and manage your shareable resume link."`
- `returnTo` starting with `/resumes/` -> `"Continue editing"` / `"Sign in to access your saved resume."`
- `returnTo` matching `/create`, `/onboarding`, or `/tailor` -> `"Save your progress"` / `"Keep your resume available across devices."`
- Default sign-in fallback -> `"Welcome back"` / `"Pick up where you left off."`

## Mode Switching Behavior (`useAuthForm.switchMode`)
- Preserves any entered email address when switching between Sign In, Create Account, and Reset Password so users do not retype their email.
- Clears password, confirm-password, and field/form errors on transition (`clearErrors()`).
- Enforces `busyAction !== null` guards so double-clicks cannot dispatch duplicate Firebase auth requests.

## Post-Auth Routing & Loop Prevention
1. **Already-authenticated visitors on `/sign-in`:** Automatically redirected away via `resolvePostAuthDestination(returnTo)` to avoid landing back on the login screen.
2. **Fast Post-Auth Destination (`src/lib/auth/resolve-post-auth-client.ts`):**
   - Direct destinations (`/settings`, `/create?mode=...`, `/resumes/*`) and locally dismissed onboarding sessions skip `GET /api/onboarding` completely.
   - Standard logins query lightweight `GET /api/onboarding?summary=1` (`{ summaryOnly: true }`) rather than fetching full `master_bank_items` payloads.
   - Brand-new users with empty profiles and zero resumes route directly to `/onboarding`.
3. **Safe Back Button (`resolveAuthBackHref` in `src/lib/auth/return-path.ts`):**
   - Accepts only unauthenticated-safe public internal routes (`/`, `/preview`, `/help`, `/about`, `/contact`, `/privacy`, `/terms`).
   - Any protected internal target (such as `/dashboard` or `/settings`) or external origin is normalized to `/` so clicking Back never loops straight back to `/sign-in`.
