# Root Causes & Red Lawyer Risk Challenge

## 1. Confirmed Root Causes (Ranked by Latency Impact)

| Rank | Root Cause | Measured Evidence | Target Fix |
|---|---|---|---|
| RC-1 | `auth.verifyIdToken(idToken, true)` forced Google `accounts:lookup` HTTPS RPC on every API call (`src/lib/firebase/admin.ts`) | Verified in source (`checkRevoked=true`) + dev network trace | Default `checkRevoked = false` for local RSA verification (`<0.5ms`); keep `checkRevoked: true` explicitly on `/api/account` |
| RC-2 | `4–5` serialized Postgres PostgREST HTTP roundtrips on `GET /api/resumes?view=summary` at `~218–250ms` RTT each (`trace-spa-chunks.json`) | `249.7ms` cold / `218.1–229.8ms` warm per query | Skip pre-verify `auth_quota` when JWT verifies cleanly; run `api_quota` + `profile_lookup` concurrently (`Promise.all`); embed `resume_publications` in `tailored_resumes` summary query |
| RC-3 | Eager `getAuth()` + `AppProviders` loading `119,323 B` `@firebase/auth` + auth iframe resolver on public routes and slow hydration waterfall | `baseline-dev.json` (`16uk_@firebase_auth` on `/`, `/help`, `/preview`, `/sign-in`), `trace-spa-chunks.json` | Switch `firebase/client.ts` to `initializeAuth` (`indexedDBLocalPersistence`, `browserLocalPersistence`) with lazy `browserPopupRedirectResolver` on popup calls; defer `@/lib/firebase/client` import on public routes when `!readAuthHint()` |
| RC-4 | `@google/genai` server SDK (`144,408 B` chunk `04g_kosy_pwd2.js`) bundled into client routes via `src/lib/ai/schemas.ts:1` | `Select-String` + `trace-spa-chunks.json` | Split `parsedResumeGeminiSchema` & `tailorResponseGeminiSchema` into server-only `src/lib/ai/gemini-schemas.ts` |
| RC-5 | `ResumeDashboard` `staggerContainer(0.04)` + `staggerItem` (`initial="hidden"`) + `cardHoverMotion` delays visible cards & SPA click targets (`+480–900ms`) | `ResumeDashboard.tsx:861,878`, `probe-spa-detail.mjs` click stall `932ms` | Replace heavy Framer Motion container/card stagger on data arrival with immediate CSS opacity-1 grid & CSS hover lift |
| RC-6 | `AppShell` blanks workspace header behind centered `<BrandLoader variant="pill" />` during `auth.loading` + dashboard secondary `/api/onboarding` waterfall | `AppShell.tsx:53`, `ResumeDashboard.tsx:387` | Render persistent `<WorkspaceHeader />` frame when `readAuthHint()` is true during auth check; tune `staleTime` (`2 min` summaries, `10 min` settings) + `120ms` single-card hover prefetch |

## 2. Red Lawyer Challenge (Pre-Implementation Safety Review)

### Challenge A: Does `checkRevoked = false` expose deleted or password-reset accounts?
- **Adversarial Question:** If `verifyFirebaseIdToken` defaults `checkRevoked` to `false`, could a user whose Firebase session was revoked (or deleted) continue accessing `/api/resumes` for up to 60 minutes until JWT expiry?
- **Defense & Control:**
  1. `GET /api/account` and `DELETE /api/account` explicitly pass `{ checkRevoked: true }`, so security overview, password linking, and account deletion remain strictly revocation-checked.
  2. `AccountRetiredError` in `ensureUserProfile()` (`src/lib/supabase/server.ts`) rejects retired/deleted users directly from Supabase on full profile-sync routes, AND `DELETE /api/account` removes Supabase rows immediately.
  3. ID tokens are still cryptographically verified (signature, expiry `<= 1h`, project `aud`/`iss`). This aligns with Firebase Admin SDK guidance against calling `checkRevoked: true` on high-frequency data endpoints.
  4. **Reversibility:** Passing `checkRevoked: true` in `verifyFirebaseIdToken` is a 1-boolean parameter toggle.

### Challenge B: Does skipping `auth_quota` before JWT verify allow unauthenticated flood attacks? Does `Promise.all([api_quota, profile_lookup])` create side effects?
- **Adversarial Question:** If invalid tokens arrive cleanly or `ensureUserProfile()` runs alongside `enforceQuota("api")`, could an attacker bypass IP throttling or corrupt DB state?
- **Defense & Control:**
  1. `enforceQuota(request, "auth")` still executes immediately whenever `!token` or `verifyToken(token)` fails—meaning unauthenticated/invalid JWT brute-force attempts are still rate-limited (`429`). Valid JWT holders are rate-limited by `enforceQuota(request, "api", { uid })`.
  2. For 99.9% of requests, `ensureUserProfile()` executes a read-only lookup (`SELECT`). If `enforceQuota("api")` rejects with `429`, zero response payload is returned. Wait-to-reject order still aborts with HTTP `429`/`403` cleanly.
  3. Any external client calling `verifyAuthenticatedRequest` retains identical `AuthenticatedUser` shape and `includeProfile: false` test compatibility cleanly by propagating `ServerTimer` via `AsyncLocalStorage` instead of extra call-site args.

### Challenge C: Could single-query `resume_publications` embedding break PostgREST schema caches or existing mocks?
- **Adversarial Question:** What if PostgREST in an environment lacks FK relationship metadata (`PGRST200`), returns an array vs object for one-to-one embeds, or breaks Vitest table mocks?
- **Defense & Control:**
  1. Normalize both `{ ... }` object and `[{ ... }]` array return shapes in `GET /api/resumes?view=summary`.
  2. Only fall back to `loadPublishedMetaMap()` when the embedded key is absent (such as mocked test clients in `tests/performance-architecture.test.ts`) or PostgREST returns a schema relationship error (`PGRST200` / `42703`).

### Challenge D: Could lazy Firebase loading on public routes or `initializeAuth` break OAuth popups, tests, or signed-in visitors with missing `authHint`?
- **Adversarial Question:** What happens if a signed-in user visits `/` with cleared `localStorage`, clicks "Sign In with Google" immediately, or runs unit tests mocking `getAuth`?
- **Defense & Control:**
  1. Workspace & auth routes (`/dashboard`, `/profile`, `/resumes/*`, `/settings`, `/onboarding`, `/tailor`, `/create`, `/published`, `/sign-in`) load `@/lib/firebase/client` **immediately** on mount regardless of `readAuthHint()`.
  2. Only static/public routes (`/`, `/help`, `/preview`, `/templates`, `/about`, `/privacy`, `/terms`, `/contact`, `/r/*`) defer Firebase SDK import until idle (`requestIdleCallback` / `1500ms` timeout) when `!readAuthHint()`, AND any imperative call (`signInGoogle`, `signInEmail`, `signUpEmail`, `getToken`, etc.) awaits `loadFirebaseClient()` on demand immediately.
  3. `getFirebaseClientAuth()` passes `browserPopupRedirectResolver` explicitly to `signInWithPopup` / `reauthenticateWithPopup`, handles `auth/already-initialized`, and falls back safely to `getAuth(app)` when `initializeAuth` is mocked out in Vitest.

### Challenge E: Can stale React Query caches (`2m` summaries / `10m` settings) or hover prefetch cause cross-account data leaks or stale UI?
- **Adversarial Question:** If a user edits a resume, switches accounts, or logs out, could cached data bleed or look stale?
- **Defense & Control:**
  1. All query keys are strictly prefixed `["user", uid, ...]` (`src/lib/query/query-keys.ts`).
  2. `AuthProvider.tsx` runs `wipeUserSessionState()` (canceling queries, clearing React Query cache, and wiping IndexedDB/local drafts for the previous UID) on both `logout()` and UID transitions.
  3. Mutations call `invalidateQueries` / `setQueryData`, hover prefetch skips when data is already fresh (`getQueryData`), debounces `120ms`, and respects `navigator.connection?.saveData`.
