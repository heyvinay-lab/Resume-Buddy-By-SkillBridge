# Performance Regression Test Suite

## 1. Automated Unit & Architecture Regression Tests

Added `tests/performance-v2-optimization.test.ts` (7 tests, verified `RED -> GREEN`):
1. Verifies `@google/genai` does not appear in `src/lib/ai/schemas.ts` and that `src/lib/ai/gemini-schemas.ts` exports `parsedResumeGeminiSchema` and `tailorResponseGeminiSchema`.
2. Verifies `verifyFirebaseIdToken` defaults `checkRevoked = false` for local RSA verification and supports `{ checkRevoked: true }`, while `src/app/api/account/route.ts` explicitly enforces `checkRevoked: true`.
3. Verifies `verifyAuthenticatedRequest` skips pre-token `"auth"` database quota calls on valid JWTs and executes `"api"` quota + `ensureUserProfile` in parallel (`Promise.all`).
4. Verifies `verifyAuthenticatedRequest` still enforces `"auth"` IP quota when bearer token is missing or verification fails.
5. Verifies `ServerTimer` + `runWithServerTimer` propagate through `AsyncLocalStorage` and omit `Server-Timing` when `VERCEL=1`.
6. Verifies `GET /api/resumes?view=summary` avoids a separate `resume_publications` table query when PostgREST returns embedded publication data.
7. Verifies `initializeAuth` (`indexedDBLocalPersistence`, `browserPopupRedirectResolver` explicit popup usage), lazy `@/lib/firebase/client` loading in `AuthProvider.tsx` gated on `readAuthHint`, removal of `staggerContainer`/`cardHoverMotion` in `ResumeDashboard.tsx`, `2 * 60_000` dashboard summary `staleTime`, and `10 * 60_000` account settings `staleTime`.

## 2. Verification Run Results (Post-Optimization)

- `npm test`: **23 test files passed, 144 tests passed** (0 failures).
- `npx tsc --noEmit`: **0 errors**.
- `npm run lint`: **0 errors**.
- `npm audit --json`: **0 vulnerabilities** (`info: 0, low: 0, moderate: 0, high: 0, critical: 0`).
- `npm run build`: **Succeeded cleanly** (`next build`, 30/30 static pages generated).
