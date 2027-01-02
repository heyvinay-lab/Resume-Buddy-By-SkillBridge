# 21 — Resume Buddy by SkillBridge: Defensive Engineering Audit & Production-Readiness Report

**Branch:** `audit/resume-buddy-quality-hardening`
**Baseline Commit:** `f4fdbb2` + workspace changes
**Assessment Date:** December 21, 2026

---

## A. Executive Summary
Resume Buddy by SkillBridge is architected on a solid zero-budget stack (Next.js App Router, Firebase Auth ID token verification, server-side Supabase PostgreSQL with deny-all RLS, Gemini + Groq fallback AI structuring with grounding checks, and deterministic A4/US Letter print PDF + OOXML `.docx` export). Across two full inspection-and-repair cycles, all **8** newly surfaced `P1`/`P2` defects (`AUD-SEC-001`, `AUD-SEC-002`, `AUD-CACHE-001`, `AUD-DATA-001`, `AUD-PERF-001`, `AUD-DATA-002`, `AUD-A11Y-001`, `AUD-AI-001`) were reproduced with failing regression assertions first (`RED`) and fixed with minimal, cleanly abstracted code (`GREEN`), verified across `typecheck`, `lint`, `22` Vitest files (`137` tests), `npm audit` (`0` vulnerabilities), `next build`, HTTP/CWV probes on `127.0.0.1:3100`, and `25` passing Chromium E2E specs. The remaining **7** Playwright specs in `tests/e2e/workspace.spec.ts` stay blocked on this Windows host solely because Docker Desktop / Firebase Auth Emulator (`127.0.0.1:9099`) is offline (`AUD-ENV-001`).

## B. Architecture & Data-Flow Integrity
- **Auth & API Boundary:** Firebase ID tokens are extracted via bearer headers and verified server-side (`src/lib/auth/verify.ts`, `src/lib/firebase/admin.ts`) with optional dev UID header strictly gated off in production/preview. Retired accounts hitting Postgres trigger `P0001` now throw `AccountRetiredError` (`src/lib/supabase/server.ts`) -> HTTP `401` + `Cache-Control: private, no-store` (`AUD-SEC-001`). `GET`/`DELETE /api/account` (`src/app/api/account/route.ts`) preserves `FirebaseAdminConfigError` (`503`), rejects anonymous tokens (`401`), and emits `private, no-store` on `DELETE` (`AUD-SEC-002`).
- **Database Isolation:** Postgres migrations `001`–`010` (`supabase/migrations/`) revoke public/anon/authenticated table privileges and enforce deny-all RLS alongside `search_path = ''` RPCs, optimistic lock triggers (`tailored_resumes_bump_revision`), and owner-scoped `user_id` queries in every server handler.
- **Client State & Caching:** Centralized React Query keys (`src/lib/query/query-keys.ts`) and shared mutation sync helpers (`src/lib/query/cache-sync.ts`) keep Dashboard lists, Resume Studio details, Publication status, Account Settings link counts, and IndexedDB drafts coherent across routes (`AUD-CACHE-001`), while `useOptionalAuth()` prevents duplicate Firebase auth subscriptions on `/` (`AUD-PERF-001`).

## C. Security, Privacy & Abuse Resistance
- **Secret Hygiene:** `git ls-files` tracks zero `.env*` or `*firebase-adminsdk*.json` files; `.gitignore` and `.vercelignore` exclude credentials, PEM/key files, and test artifacts. `npm audit --json` reports `0` known vulnerabilities across `736` packages.
- **HTTP Headers & Public Links:** Missing/revoked public links (`/r/[slug]`) return true HTTP `404`, `Cache-Control: private, no-store, max-age=0`, `Referrer-Policy: no-referrer`, and `X-Robots-Tag: noindex, nofollow`. All authenticated JSON endpoints verified in `tests/security-and-health.test.ts` and `tests/audit-defensive-repairs.test.ts` emit `Cache-Control: private, no-store` (`AUD-DATA-002`). Global headers include `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, and `Content-Security-Policy`.
- **Upload & URL Sanitization:** `TailorRequestSchema.job_url` now enforces `http://` / `https://` schemes (`AUD-AI-001`). PDF/DOCX uploads enforce `4 MiB` limits and magic-byte/ZIP checks before parsing.
- **Quota Controls:** Supabase Postgres `take_request_quota` RPC rate-limits AI (`20/24h`), auth, API, and public share endpoints, using leading IP extraction on `x-vercel-forwarded-for`.

## D. Data Integrity, Autosave & Concurrency
- **Career Profile Autosave:** Extracted `runCoalescedSave` (`src/lib/master-bank/autosave-queue.ts`) into `src/components/profile/useCareerProfile.ts` so edits made during an in-flight `PATCH` automatically trigger a clean follow-up flush of `latestDraftRef.current` instead of getting stuck in `dirty` state, and synchronized `reorderSectionEntries` with `syncCareerProfileCache` (`AUD-DATA-001`).
- **Onboarding Beat 2 Import:** Added `mergeExtractedOnboardingFields` (`src/components/onboarding/onboarding-types.ts`, wired into `OnboardingStudio.tsx`) so null or empty extracted contact/summary fields preserve existing user entries (`AUD-AI-001`).
- **Resume Editor:** Optimistic lock revisions (`409` handling) and local IndexedDB offline recovery + sign-out cleanup remain intact (`tests/e2e/performance-caching.spec.ts` `3/3` pass).

## E. AI Quality & Document Grounding
- Primary Gemini structuring with validated Groq JSON fallback (`src/lib/ai/provider.ts`, `tests/provider.test.ts`) preserves strict schema validation (`TailorAIResponseSchema`) and deterministic grounding filters (`enforceGroundedTailoring`, `supportedWording`) prohibiting fabricated employers, roles, or inflated metrics (`tests/production-upgrade.test.ts` `5/5` pass).

## F. Template Rendering, Smart Auto Fit & PDF/DOCX Export
- Single canonical `"classic"` template (`PortfolioClassicTemplate`) preserves `#7f13ec` document accent cleanly separate from `#34D399` app UI chrome (`tests/portfolio-template.test.ts` `3/3` pass).
- `src/lib/resume/auto-fit.ts` decouples `.resume-content-measure` from outer `.resume-page-sheet` min-height and runs deterministic bounded binary search (`<= 10` passes) across A4 & US Letter (`tests/smart-auto-fit.test.ts` `11/11` pass).
- Client OOXML `.docx` generation (`src/lib/resume/export-docx.ts`) and print styling pass structural validation (`tests/templates-and-export.test.ts` `9/9` pass).

## G. UI/UX, Accessibility & Responsive Design
- **WCAG 2.2 AA & Dialog Focus:** Shared `useDialogA11y` hook (`src/hooks/useDialogA11y.ts`) now enforces `Escape` dismissal, `Tab` focus trapping, body scroll lock, and opener focus restoration across `ManageSharingDialog`, `ResumeImportModal`, and `ResumeDashboard`'s manual-copy modal; `"Forgot password?"` button height measured `28px` (`115x28px`) live (`AUD-A11Y-001`).
- **Layout & Landmarks:** Zero horizontal overflow across `320px`, `390px`, `768px`, and `1440px` on `/`, `/preview`, `/help`, `/sign-in`, and across multi-viewport mocked E2E runs (`dashboard-layout`, `help-redesign`, `merged-published-resumes`, `preview-redesign`, `profile-redesign`, `settings-redesign`). Single `<header>` / `<main>` landmarks confirmed on probed routes.

## H. Performance, Efficiency & SEO
- **Local Production Medians (`1440x900`, `127.0.0.1:3100`):** `/` `881ms` load / `200ms` LCP / `0` CLS; `/preview` `910ms` / `192ms` / `0.0902` CLS; `/help` `781ms` / `224ms` / `0` CLS; `/sign-in` `866ms` / `208ms` / `0` CLS — zero console, page, or API errors.
- **Efficiency & SEO:** Root `AuthProvider` reuse avoids duplicate Firebase listeners on `/` (`AUD-PERF-001`). `robots.txt` and `sitemap.xml` respond HTTP `200`, while `/sign-in`, `/master-bank`, `/published`, and missing `/r/*` slugs emit `noindex, nofollow`.

## I. Testing & Verification Matrix
- `npm run typecheck`: **PASS** (`0`)
- `npm run lint`: **PASS** (`0`)
- `npm test`: **PASS** (`22` files / `137` tests — including `8/8` new `tests/audit-defensive-repairs.test.ts` cases)
- `npm audit --json`: **PASS** (`0` vulnerabilities)
- `npm run build`: **PASS** (`30` routes built cleanly)
- `npx playwright test --reporter=list`: **25 passed, 7 failed (`ECONNREFUSED 127.0.0.1:9099` on Firebase Emulator specs in `tests/e2e/workspace.spec.ts`)**

## J. Open Risks & Honest Environment Boundaries
- **`AUD-ENV-001` (Not Executed Locally):** The 7 Firebase-emulator-backed tests in `tests/e2e/workspace.spec.ts` (`61, 73, 116, 170, 207, 235, 246`) and Poppler `pdfinfo`/`pdftotext` binary checks remain unverified against a live local Firebase Auth Emulator because Docker Desktop daemon is stopped and Poppler CLI tools, Firefox, WebKit, `lighthouse`, and `@axe-core/playwright` are absent on this Windows host.

## K. Files Touched Summary
- **Added (`4`):** `src/hooks/useDialogA11y.ts`, `src/lib/master-bank/autosave-queue.ts`, `src/lib/query/cache-sync.ts`, `tests/audit-defensive-repairs.test.ts`
- **Updated (`22`):** `src/lib/supabase/server.ts`, `src/lib/auth/verify.ts`, `src/app/api/account/route.ts`, `src/lib/firebase/client.ts`, `src/components/auth/AuthProvider.tsx`, `src/components/settings/AccountSettingsWorkspace.tsx`, `src/lib/ai/schemas.ts`, `src/app/api/resumes/route.ts`, `src/app/api/resumes/[id]/route.ts`, `src/app/api/resumes/[id]/assist/route.ts`, `src/app/api/master-bank/route.ts`, `src/app/api/validate-pdf/route.ts`, `src/components/home/LandingAccess.tsx`, `src/components/onboarding/onboarding-types.ts`, `src/components/onboarding/OnboardingStudio.tsx`, `src/components/resumes/ResumeStudio.tsx`, `src/components/resumes/PublicationPanel.tsx`, `src/components/resumes/ResumeDashboard.tsx`, `src/components/resumes/ManageSharingDialog.tsx`, `src/components/master-bank/ResumeImportModal.tsx`, `src/components/profile/useCareerProfile.ts`, `src/components/auth/AuthCard.tsx`, plus audit & memory docs under `docs/audit/` and `docs/memory/`.

## L. Final Readiness Verdict
- **Status:** **CONDITIONALLY READY FOR STAGING / CI VERIFICATION (Pending Docker/Emulator E2E Run)**
- All 8 reproducible code, security, cache, autosave, accessibility, and schema defects confirmed during this audit are fixed, covered by passing TDD unit/integration tests, cleanly built, and verified on `127.0.0.1:3100`. Before merging to production, run `tests/e2e/workspace.spec.ts` in CI or with Docker/Firebase Auth Emulator running on `127.0.0.1:9099` to clear `AUD-ENV-001`.
