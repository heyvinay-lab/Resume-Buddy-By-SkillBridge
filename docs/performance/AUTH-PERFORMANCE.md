# Authentication & Token Initialization Audit

## 1. Client-Side Auth Initialization Overhead

1. **`getAuth(app)` Eager Runtime (`src/lib/firebase/client.ts`)**:
   - Calling `getAuth(app)` automatically pulls Firebase's `browserPopupRedirectResolver` and redirect/popup helpers, initializing cross-origin auth `iframe` machinery on page load even when no popup OAuth flow is triggered.
2. **Global Mount Subscription (`src/components/providers/AppProviders.tsx` → `src/components/auth/AuthProvider.tsx`)**:
   - Static and public pages (`/`, `/help`, `/preview`, `/about`, `/privacy`, `/terms`, `/contact`) eagerly imported `src/lib/firebase/client.ts`, forcing `@firebase/auth` (`119,323 B` in baseline dev chunk trace) to download and parse even when `readAuthHint()` indicates no active session.
3. **Sequential Identity Gate (`src/components/auth/AuthProvider.tsx` & `src/components/layout/AppShell.tsx`)**:
   - During `loading === true`, `AppShell` replaced the entire UI (including `<WorkspaceHeader />`) with a full-screen centered `<BrandLoader variant="pill" />`.
   - Protected React Query hooks (`useQuery` in `ResumeDashboard`) had `enabled: Boolean(uid)`, preventing resume data or page skeleton rendering until JS bundle load + hydration + `getAuth()` + IndexedDB/Firebase verification completed.

## 2. Server-Side Token Verification Overhead

- `src/lib/firebase/admin.ts:52` forced `auth.verifyIdToken(idToken, true)` on **every** API endpoint (`checkRevoked = true`), triggering a blocking network call to Google's Identity Toolkit `accounts:lookup` endpoint on every resume list read, autosave patch, profile read, and settings fetch.
- Simultaneously, `src/lib/auth/verify.ts` invoked:
  1. `enforceQuota(request, "auth")` **before** decoding/verifying the JWT (`+1` Postgres RTT in non-dev environments),
  2. `verifyFirebaseIdToken(token)` (`+1` Google HTTPS RTT due to `checkRevoked = true`),
  3. `enforceQuota(request, "api", { uid })` (`+1` Postgres RTT),
  4. `ensureUserProfile()` (`+1` Postgres RTT).

## 3. Target Auth Security Boundary Preserved

- Routine authenticated reads/writes verify cryptographic JWT signatures locally via cached Google public keys (`checkRevoked = false`, `<0.5ms`), relying on Firebase 1h token expiry plus Postgres `AccountRetiredError` check in `ensureUserProfile()`.
- Sensitive security actions (`GET /api/account`, `DELETE /api/account`) keep explicit `{ checkRevoked: true }` enabled.
- Missing or invalid bearer tokens still hit `"auth"` IP quota enforcement on failure in `verifyAuthenticatedRequest`.
