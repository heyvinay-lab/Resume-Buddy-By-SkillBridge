# Authentication Redesign Implementation Status

## Completed & Verified Components
| Component / File | Status | Purpose |
|---|---|---|
| `src/app/(workspace)/sign-in/page.tsx` + `src/components/auth/SignInPage.tsx` | Complete | Dedicated `/sign-in` entry handling `?next=`, `?mode=`, `?reason=expired`, and auto-redirecting active users |
| `src/components/auth/AuthGateView.tsx` | Complete | Dedicated viewport layout pairing `AuthHeader` + centered `AuthCard` without duplicate branding |
| `src/components/auth/AuthCard.tsx` | Complete | Unified Google + Email state container removing segmented mode tabs and `"OR USE EMAIL"` clutter |
| `src/components/navigation/AuthHeader.tsx` | Complete | Responsive navbar (`flex` on `<375px` avoiding `320px` collisions, symmetric 3-column grid on `>=375px`) with Back, centered Brand, compact/adaptive `ThemeSwitcher`, and Help |
| `src/components/home/HomeThemeSwitcher.tsx` | Complete | Suppressed floating corner widget on `/sign-in`, `/settings`, and `/help` |
| `src/components/layout/SecondaryPageLayout.tsx` | Complete | Enforced explicit 3-column grid centering across `<640px` (`320px` fix for `/help` and `/settings`) |
| `src/components/navigation/ThemeSwitcher.tsx` | Complete | Switched active segmented pill indicator from Framer Motion to pure CSS transitions |
| `src/features/auth/*` | Complete | Modular components (`GoogleSignInButton`, `SignInForm`, `SignUpForm`, `ForgotPasswordForm`, `ResetConfirmation`, `AuthFooter`, `AuthError`), hooks (`useAuthForm`, `useAuthRedirect`), schemas (`authSchemas.ts`), and services (`authContextCopy.ts`, `authErrors.ts`) |
| `src/lib/auth/return-path.ts` & `resolve-post-auth-client.ts` | Complete | Loop-safe `resolveAuthBackHref` and lightweight `?summary=1` / direct-route `resolvePostAuthDestination` |
| `src/components/settings/PasswordInput.tsx` | Complete | Added optional Caps Lock change callback, inline error display/id linking, `aria-invalid`, and style override support |
| `tests/auth-redesign.test.ts` & `tests/e2e/auth-redesign.spec.ts` | Complete | Dedicated unit/SSR and multi-viewport E2E + screenshot regression coverage |

## Issues Discovered & Resolved During Verification
1. **`zod` Client Bundle Overhead (`+107 KB`):** Removed `zod` from client `authSchemas.ts`, cutting `/sign-in` bundle from `976,914` to `870,464` bytes (`-106,450` bytes).
2. **`320px` Mobile Navbar Overlap & Transition Capture:** On `320x640`, symmetric 3-column grid compressed `BrandIdentity` into `ThemeSwitcher`. Fixed `AuthHeader.tsx` to use balanced flex on `<375px` and scaled wordmark sizing; re-captured and verified `signin-mobile-320-light.png`.
3. **Secondary Page `320px` Centering Regression:** `HeaderFrame.tsx` falling back to `flex` below `sm:` offset `/help` and `/settings` centered `<h1>` by `7px` on `320px`. Fixed in `SecondaryPageLayout.tsx`.
4. **React 19 Lint & SSR Wrapper Fixes:** Used `useSyncExternalStore` instead of `useEffect` state sync in `AuthHeader.tsx`, omitted outer `ToastProvider` when asserting `HomeThemeSwitcher` empty markup, and tightened exact-label selectors in Playwright (`Confirm password`, `Sign in`).

## Known Scope Boundaries / Limitations
- **Live Firebase Auth Emulator (`workspace.spec.ts`):** End-to-end live emulator flows require port `9099` and remain unverified in this run; mocked Playwright Identity Toolkit and API route interception verified all UI flows.
- **Root Layout Shared Providers:** `AppProviders.tsx` still wraps `<MotionRoot>` globally, meaning Framer Motion stays in the root shared layout bundle (`~146 KB`) until workspace-only providers are code-split separately.
