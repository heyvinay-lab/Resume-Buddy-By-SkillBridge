# Architecture Decisions

1. **Server-Side Auth-to-DB Bridge (`service_role` + Deny-All RLS):**
   - Browser clients never hold direct Supabase credentials or PostgREST tokens. Next.js Node route handlers verify Firebase ID tokens with revocation checking (`verifyIdToken(token, true)`) via `verifyAuthenticatedRequest`, then query Supabase using `SUPABASE_SERVICE_ROLE_KEY` scoped by `.eq("user_id", authUser.uid)` or `.eq("id", authUser.uid)`.
   - All tables enable RLS and revoke `public, anon, authenticated` privileges; all RPCs set `search_path = ''` and revoke public/client execute grants (`supabase/migrations/001..008`).

2. **Proxy & Privacy Indexing Boundary (`src/proxy.ts` + `next.config.ts`):**
   - Next.js 16 uses `src/proxy.ts` (replacing deprecated `middleware.ts`) to emit `X-Robots-Tag: noindex, nofollow` on private workspace routes and non-indexed `/r/[slug]` shares.
   - `next.config.ts` enforces CSP (omitting `'unsafe-eval'` in production), `X-Frame-Options: DENY`, `frame-ancestors 'none'`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Strict-Transport-Security`, `Permissions-Policy`, and `no-referrer` + `private, no-store` on `/r/:path*`.

3. **Zero-Budget Client Caching & Offline Draft Resilience:**
   - `@tanstack/react-query` (`staleTime: 60s`, `gcTime: 15m`, non-retryable `4xx/429/AbortError`) caches user-scoped queries keyed by `[ "user", uid, ... ]` (`src/lib/query/query-keys.ts`).
   - `GET /api/resumes?view=summary` projects lightweight JSON cards (`SUMMARY_SELECT`) to avoid transferring full resume JSONB blobs on dashboard loads.
   - `useResumeDraft` writes unsaved Studio edits to IndexedDB (`rb_workspace_drafts_v1`), debounces + caps maxWait (`950ms` / `3500ms`), deduplicates via deterministic FNV-1a payload hash, enforces optimistic locking via DB trigger `bump_resume_revision`, and detects cross-tab edits via `BroadcastChannel`.
   - `AuthProvider.wipeUserSessionState` cancels queries, calls `queryClient.clear()`, and clears user IndexedDB drafts + `sessionStorage` return path on sign-out / account switch / deletion.

4. **Canonical Portfolio Resume Layout & Bounded Smart Auto Fit:**
   - Active template registry resolves legacy IDs safely to `"classic"` (`PortfolioClassicTemplate`, 2-column `63/37`, preserved legacy implementations inactive under `src/components/templates/legacy/`).
   - `solveSmartAutoFit` (`src/lib/resume/auto-fit.ts`) measures `.resume-content-measure` independently from `.resume-page-sheet` and runs `<= 10` bounded binary-search passes over CSS custom properties (`t in [-1, 1]`) without scaling text or clipping content.
   - Export uses browser print stylesheet (`@media print`, white paper even in dark UI mode) and client-side dynamic `.docx` generation (`docx` library).

5. **Grounded Two-Provider AI Pipeline:**
   - `generateStructuredJson` calls Gemini (`gemini-3.5-flash-lite`) first, falling back to Groq (`openai/gpt-oss-120b`) on failure, validated strictly by Zod (`ParsedResumeDraftSchema`, `TailorAIResponseSchema`, `Assist Result`).
   - `verifyImportedDraft` and `enforceGroundedTailoring` + `supportedWording` verify extracted fields, URLs, bullet rewrites, and ownership/numeric consistency against caller source data before saving.
