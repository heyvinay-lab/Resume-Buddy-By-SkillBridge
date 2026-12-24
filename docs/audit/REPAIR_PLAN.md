# Prioritized Repair & Verification Plan

**Status:** Baseline frozen. Repairs proceed strictly in prioritized batches following TDD (failing test first -> minimal clean fix -> targeted + suite verification).

---

## Batch 1 — P0 Critical Bugs (AI Resilience & Editor Data Integrity)

1. **`RB-AI-001` — Resilient Groq Fallback for `/api/tailor` (`TailorAIResponseSchema` & `tailorResponseGeminiSchema`)**
   - Read exact lines in `src/lib/ai/schemas.ts` around `TailorAIResponseSchema` and `tailorResponseGeminiSchema`.
   - Normalize `constraints` safely (`grounding_mode` / `allow_fabricated_entities` / `max_page_budget` via clean defaults/normalization or `catch`, and explicit enum hints in `tailorResponseGeminiSchema`) because `enforceGroundedTailoring` guarantees strict grounding in TypeScript.
   - Add regression tests in `tests/provider.test.ts` + verify live Groq fallback (`test_ai_grounding` / `inspect_tailor_zod`).
2. **`RB-UX-001` — Unblock Autosave on `reload()` in `useResumeDraft.ts`**
   - Read lines 1–100 of `src/components/resumes/useResumeDraft.ts` cleanly if needed for exact match, add Vitest/React hook test for `409 Conflict` -> `reload(latest)` -> subsequent edit saves cleanly!
   - Update `reload` to clear `blocked.current = false`, clear `timer.current`, clear `error`, and reset `undoStack.current = []` / `redoStack.current = []`.

---

## Batch 2 — P1 HTTP Status, API Hardening & Deployment Isolation

3. **`RB-API-001` — Fix HTTP `404` on `/r/[slug]` & HTTP `307` on Legacy Redirects**
   - Scope `loading.tsx` into `src/app/(workspace)/loading.tsx` instead of `src/app/loading.tsx` (updating `tests/logo-animation.test.ts` import cleanly from `@/app/(workspace)/loading`) so Next App Router does **not** flush HTTP `200` Suspense headers on `/r/[slug]` (`notFound()` -> real HTTP `404`) or `/templates` / `/master-bank` (`redirect()` -> real HTTP `307`).
   - Verify live HTTP status via `fetch` against local server.
4. **`RB-SEC-001` & `RB-SEC-002` — API Body Bounds & Private Cache Headers**
   - Enforce `parseJsonBody(request, JSON_BODY_LIMIT, true)` on `DELETE /api/master-bank` body path.
   - Emit `Cache-Control: private, no-store` headers on `GET /api/resumes/[id]`, `GET /api/resumes/[id]/publication`, and `GET /api/master-bank`.
   - Add regression tests in `tests/security-and-health.test.ts`.
5. **`RB-SEC-003` — `.vercelignore` + Careful CSP + Dev `allowedDevOrigins`**
   - Create `.vercelignore` excluding `.env*`, `skillbridge-*.json`, `test-results/`, `playwright-report/`, `docs/*-review/`, `docs/audit/evidence/`.
   - Tighten `Content-Security-Policy` in `next.config.ts` without breaking Next inline theme/hydration scripts, Firebase Auth/Firestore, Google One Tap (`accounts.google.com/gsi`), and `data:` QR/asset images. Also add `allowedDevOrigins: ["127.0.0.1", "localhost"]`.
   - Verify `/`, `/preview`, `/sign-in` render with **zero** CSP violations in Playwright console!

---

## Batch 3 — P2 Reliability, UX, Accessibility & E2E Parity

6. **`RB-API-002` — Public Share Rate-Limit Separation (`src/app/r/[slug]/page.tsx`)**
   - Separate `QuotaError` from missing/revoked slugs in `/r/[slug]` (render a polite rate-limit/retry notice instead of `404 notFound()` when `enforceQuota` throws `QuotaError`).
7. **`RB-AI-002` — Support `volunteer` & `publications` in AI Edits (`assist`)**
   - Add `"volunteer"` and `"publication"` cleanly to `DiffSection` (`src/types/resume.ts`), `DiffSectionSchema` (`src/lib/ai/schemas.ts`), `applyDiffDecisionsToContent` (`src/lib/resume/document.ts`), `AiEditsPanel`/`DiffStudioPanel`, and `src/app/api/resumes/[id]/assist/route.ts`. Add unit tests in `tests/phase2.test.ts`.
8. **`RB-UI-001` — Zero Pre-Hydration Horizontal Overflow in `ResumeRenderer.tsx`**
   - Ensure initial SSR wrapper inside `ResumeRenderer.tsx` constrains `max-w-full overflow-x-hidden` cleanly so `320px`–`768px` never overflows before client resize settles.
9. **`RB-A11Y-001` & `RB-A11Y-002` — Eliminate Duplicate `<header>` Landmark, Improve Touch Targets & Add Branded `not-found.tsx`**
   - Wrap resume sheet content inside `<article aria-label="Resume document">` or adjust template `<header>` semantics so `landmarks.header` stays `1` on `/` and `/preview` while keeping CSS layout 100% identical.
   - Increase mobile tap targets (`HomeThemeSwitcher` radios >= `40px` / `44px` hit area via clean padding/wrapper, `AuthCard` `Show password` toggle >= `40px`, `/preview` `A4` button >= `40px` height/width cleanly without altering visual aesthetic).
   - Create `src/app/not-found.tsx` using standard header + `<main>` + clear navigation links (`Back to home`, `Sample Resume`).
10. **`RB-UX-002` — Wire `onSwitchToDesign` in `AtsScorePanel.tsx`**
    - Connect `onSwitchToDesign` button on formatting suggestions cleanly inside `ResumeStudio.tsx` & `AtsScorePanel.tsx`.
11. **`RB-TEST-001` — Sync Stale Selectors in `tests/e2e/workspace.spec.ts`**
    - Update `workspace.spec.ts` assertions for single canonical `"classic"` template, current `Design` tab, and current `Create` controls cleanly (never loosening security or core flow assertions).

---

## Batch 4 — P3 SEO, Dead Code Removal & Docs Sync

12. **`RB-SEO-001`:** Add `/contact` to `src/app/sitemap.ts`.
13. **`RB-DOC-001`:** Delete orphaned `src/components/resumes/InlineContentEditor.tsx` (after confirming zero references) and update `README.md` and `docs/HOW_IT_WORKS.md` to reflect Google/Email-only auth + single canonical Portfolio Classic A4 template.

---

## Rollback & Verification Protocol

Every batch runs `npm run typecheck`, `npm run lint`, `npm test`, and targeted live Chromium / API checks before moving to the next batch. All changes are pure code edits inside git tracking (`git diff` reviewable cleanly, zero destructive DB migrations).
