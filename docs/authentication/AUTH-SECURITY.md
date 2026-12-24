# Authentication Security & Privacy Controls

## Identity & Access Controls
1. **Strict Zero Guest Policy:** Only verified non-anonymous Firebase identities (Google Sign-In / One Tap or Email & Password) are accepted by protected endpoints (`tests/audit-defensive-repairs.test.ts` `AUD-SEC-002`).
2. **Open-Redirect Prevention:**
   - `resolveSafeReturnPath` (`src/lib/auth/return-path.ts`) validates `?next=` paths strictly to internal paths, blocking protocol-relative (`//evil.com`), external origins, and auth-loop paths.
   - `resolveAuthBackHref` restricts Back navigation targets exclusively to allowlisted public internal routes (`/`, `/preview`, `/help`, `/about`, `/contact`, `/privacy`, `/terms`).
3. **Controlled Context Messaging (`getAuthContextCopy`):**
   - Arbitrary `?next=`, `?mode=`, or `?reason=` strings are never reflected into DOM headings or descriptions; copy resolves through explicit allowlisted branches.

## Anti-Enumeration & Error Hygiene
- **Friendly Sanitized Errors (`src/features/auth/services/authErrors.ts`):**
  - Maps raw Firebase error codes (`auth/invalid-credential`, `auth/wrong-password`, `auth/user-not-found`, `auth/popup-closed-by-user`, `auth/popup-blocked`, `auth/too-many-requests`, `auth/network-request-failed`, etc.) into human-readable messages.
  - Prevents leaking raw `auth/...` codes or stack details in inline error banners.
- **Account Enumeration Mitigations:**
  - `useAuthForm.submitPasswordReset` displays the neutral confirmation view (`"If an account exists for this email, you'll receive instructions to reset your password."`) with the 30-second cooldown even when Firebase returns `auth/user-not-found`.
  - `auth/email-already-in-use` renders neutral guidance (`"This email can't be used to register. Try signing in or resetting your password."`).
  - Both `auth/wrong-password` and `auth/user-not-found` return the unified sign-in error `"Email or password is incorrect. Please try again."`.

## Credential & Input Handling
- **Full Passphrase Preservation:** Client validation checks `password.length >= 8` without truncation or artificial maximum length caps.
- **Shared Secure Password Input (`src/components/settings/PasswordInput.tsx`):** Supports optional `onCapsLockChange`, `aria-invalid`, `aria-describedby` linking requirements & errors, and explicit toggle controls (`Show`/`Hide` password) cleanly separated by exact labels.
- **Cross-User Sign-Out Cleanup:** Playwright (`tests/e2e/performance-caching.spec.ts`) verifies signing out wipes `QueryClient` cache and IndexedDB drafts to prevent cross-account state leakage.
