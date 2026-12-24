# Authentication Performance & Network Efficiency

## Measured `/sign-in` Initial Production Asset Payload
Measured on production builds (`next build` + isolated `node next start -p 3102`) by inspecting all unique `/_next/static/**/*.js` chunks referenced in the rendered `/sign-in` HTML:

| Stage | `/sign-in` Chunks | Total Raw JS Bytes | Notes |
|---|---:|---:|---|
| Pre-edit Baseline (`SharedHeader` + `MarketingChrome`) | 13 | 835,925 | Included shared app providers, Framer Motion, React Query, Firebase Auth |
| Initial Refactor (with `zod` in `authSchemas.ts`) | 15 | 976,914 | `+107,322` byte `zod` chunk pulled into client auth bundle |
| Final Optimized (`zod` removed from client auth + Framer Motion removed from `ThemeSwitcher`) | 14 | 870,464 | Dropped `-106,450` bytes (`-10.9%` vs pre-optimization build); route auth chunk (`2ygd9e6ute-wr.js` before final CSS class tweak) ~46 KB raw |

### Key Optimizations Applied
1. **Dropped Marketing Bundle Coupling:** `SignInPage.tsx` and `AuthHeader.tsx` no longer import `MarketingChrome`, `SharedHeader`, hero showcase, or resume preview components.
2. **Removed Client `zod` Dependency (`-107 KB`):** Replaced `zod` imports in `src/features/auth/schemas/authSchemas.ts` with pure synchronous TypeScript validators implementing `.safeParse()`.
3. **Removed Framer Motion from `ThemeSwitcher.tsx`:** Replaced `motion.span layoutId` inside `ThemeSwitcher.tsx` with pure CSS background/ring transitions so header theme switching adds zero animation runtime cost.
4. **Zero Pre-Auth Backend Requests:** Verified by Playwright (`apiRequests === []`) that visiting `/sign-in`, toggling modes, and triggering validation errors fire zero `/api/*` backend requests prior to authentication.
5. **Post-Auth Database Efficiency:** `resolvePostAuthDestination` in `src/lib/auth/resolve-post-auth-client.ts` short-circuits `/api/onboarding` entirely for direct destinations (`/settings`, `/create?mode=...`, `/resumes/*`) and local dismissed flags, and uses lightweight `GET /api/onboarding?summary=1` otherwise instead of downloading all `master_bank_items`.

### Remaining Shared Overhead
- Root `src/components/providers/AppProviders.tsx` still wraps `<MotionRoot>` (importing `framer-motion` `MotionConfig`) and `<QueryProvider>` globally across every route in the app layout (~146 KB `framer-motion` chunk in shared baseline).
