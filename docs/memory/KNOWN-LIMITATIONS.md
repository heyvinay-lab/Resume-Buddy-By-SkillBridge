# Known Limitations & Environment Constraints

1. **Docker Desktop Daemon Inactive on Windows Host:**
   - `docker info` fails (`//./pipe/dockerDesktopLinuxEngine` not running), preventing execution of `tests/local/start.sh` (local Postgres + PostgREST + Firebase Auth Emulator) and blocking the 7 authenticated workspace Playwright tests in `tests/e2e/workspace.spec.ts:61-287`.
   - Mitigation: Auth boundaries, RLS policies, optimistic locking, quota RPCs, and route handlers are verified via mocked Vitest suites, unauthenticated live HTTP boundary checks on `127.0.0.1:3100`, and `25` Playwright E2E specs using deterministic client fixtures.

2. **Browser Engine & Automated Audit Binary Coverage:**
   - Only Chromium (`chromium-1243`) is installed locally for Playwright; Firefox (Gecko) and WebKit (Safari) engines were not run locally.
   - `@axe-core/playwright`, `lighthouse` CLI, Poppler (`pdfinfo` / `pdftotext`), global `firebase` CLI, and `gh` CLI are absent in this local shell; accessibility & performance checks rely on `unpdf`, `PerformanceObserver`, computed DOM geometry/ARIA/contrast checks, and Vitest/Playwright suites rather than fabricated Lighthouse/axe scores.

3. **Production Database Migrations State:**
   - Repository contains `supabase/migrations/001` through `010`, including graceful runtime fallbacks for missing `social_links` (`008`) and `onboarding_*` (`009`). Live production database migration status was NOT altered (production read-only / non-destructive constraint). `010_performance_indexes.sql` requires explicit operator application in Supabase if not yet applied.

4. **AI Tailoring Section Scope:**
   - `TailorAIResponseSchema` ranks/tailors the core 6 entry sections (`experience`, `projects`, `education`, `skills`, `certifications`, `achievements`); `volunteer` and `publications` remain preserved unmodified in tailored resumes and can be rewritten later via Writing Assist (`POST /api/resumes/[id]/assist`).

5. **Non-Vercel Rate-Limiting Scope:**
   - `enforceQuota` only trusts `x-vercel-forwarded-for` when `process.env.VERCEL === "1"`; unauthenticated IP quotas are no-ops outside Vercel (UID-keyed quotas apply whenever `user.uid` and Supabase exist).
