# Resume Buddy by SkillBridge — Architecture, Data-Flow & Risk Audit

## 1. End-to-End Request & State Topology

```
[Browser Client (React 19 + Next.js App Router + React Query + IndexedDB)]
   │
   ├── Public Routes: /, /preview, /templates, /how-it-works, /guides/*, /help, /r/[slug]
   │      └── /r/[slug]: Next.js SSR + Cache-Control: private, no-store + strict field projection
   │
   ├── Workspace Routes (Auth-gated): /sign-in, /onboarding, /dashboard, /profile, /resumes/[id], /tailor, /settings
   │      ├── Firebase Auth Client SDK -> Bearer ID Token attached by src/lib/api/client.ts
   │      ├── useResumeDraft (Editor): IndexedDB local draft (rb_workspace_drafts_v1) + BroadcastChannel
   │      └── PATCH /api/resumes/[id] (950ms debounce / 3500ms max-wait + revision optimistic lock)
   │
   └── Next.js Node.js API Routes (/api/*)
          ├── verifyAuthenticatedRequest() -> firebase-admin verifyIdToken() + reject anonymous + quota + profile sync
          ├── enforceQuota() -> HMAC-SHA256 keys via Supabase RPC take_request_quota
          ├── AI Provider Chain -> Gemini Structured JSON (@google/genai) -> Groq JSON fallback
          ├── Deterministic Validation -> experienceEngine, jobIntelligence, evidenceMatcher, factualValidator, verify-tailoring, verify-import, pdf-validator
          └── Supabase PostgreSQL (service_role exclusively; anon/authenticated revoked by RLS)
```

## 2. Database Schema & Migrations Summary (`supabase/migrations/`)

1. `001_initial_schema.sql`: Core tables `profiles` (Firebase UID text PK), `master_bank_items`, `tailored_resumes`, `applications`; strict RLS denying `anon`/`authenticated`.
2. `002_auto_spacing_mode.sql`: Extends `spacing_mode` constraint for `"auto"`.
3. `003_request_security.sql`: Adds `take_request_quota` RPC and health/security tables.
4. `004_resume_documents.sql`: Adds `kind` (`base`/`tailored`/`manual`), `revision`, `job_title`, `job_description`, `analysis_source`, `client_request_id`.
5. `005_resume_publications.sql`: Adds `resume_publications` (`slug`, `published`, `settings`, `snapshot`, `updated_at` optimistic locking).
6. `006_account_lifecycle.sql`: Adds `account_tombstones`, `prevent_retired_profile()` trigger, `merge_guest_data()`, `erase_account_data()`.
7. `007_career_profile_transactions.sql` – `010_performance_indexes.sql`: Transactional Career Profile writes, `social_links`, `onboarding_completed_at`/`dismissed_at`, and user/sort query indexes.

## 3. High-Risk Architectural Findings Identified in Code Audit

1. **Defect Audit Lead #1 — Inverted Date Range Silent Swap (`EXP-004`):**
   - **Location:** `src/features/tailoring/services/experienceEngine.ts:294-296`
   - **Issue:** `const lo = Math.min(start.monthIndex, end.monthIndex); const hi = Math.max(...)` silently swaps inverted dates (`startDate > endDate`, e.g., `Dec 2024 – Jan 2023`) into 24 months of valid experience instead of flagging an invalid/inverted range.
2. **Defect Audit Lead #2 — Future Employment Clamped Into Earned Experience (`EXP-008`):**
   - **Location:** `src/features/tailoring/services/experienceEngine.ts:69, 108, 276-296`
   - **Issue:** `parseDateBound()` correctly computes `isFuture: ym > nowYM`, yet clamps `monthIndex` to `nowYM`, and the interval accumulation loop never checks `start.isFuture`, counting purely future jobs (e.g., `"Jan 2028 – Dec 2028"`) as `1` month of completed experience (`[nowYM, nowYM]`).
3. **Defect Audit Lead #3 — SPA Unmount Data-Loss / Stale Dashboard Cache Window (`DB-009`):**
   - **Location:** `src/components/resumes/useResumeDraft.ts:171-175, 425-435`
   - **Issue:** Navigating away via Next.js router (`← My Resumes`) immediately sets `mounted.current = false` and calls `clearTimers()` without flushing pending edits `<950ms` to `PATCH /api/resumes/[id]`, and skips `syncCaches(resolved)` if an in-flight `PATCH` completes after unmount.
4. **Risk Area #4 — Legacy ATS Analyzer Term Counting & Stopword Sensitivity (`ATS` / `AI`):**
   - **Location:** `src/lib/resume/analysis.ts:28-108` & `src/lib/resume/analysis-engine.ts:965-1045`
   - **Risk to evaluate:** Verify whether keyword repetition inflates frequency ordering (`keywords = [...frequencies].sort(...)`), whether synonym/morphological mismatch occurs (`React.js` vs `React`, `PostgreSQL` vs `Postgres`), and whether `experienceEngine` handles multiple overlapping/gig/freelance/student dates cleanly.
5. **Risk Area #5 — Tailoring AI Failure UX & Offline / Fallback Boundaries:**
   - **Location:** `src/features/tailoring/services/tailoringEngine.ts:419-425`
   - **Observation:** `analyzeTailoringOpportunity()` cleanly falls back to deterministic mode on AI errors (`deterministic_fallback`), whereas `runTailoringGeneration()` propagates `AIProviderConfigError`/`AIExecutionError` when both Gemini and Groq fail (verify HTTP status codes 503/502 vs misleading fake success).
6. **Security Headers & Privacy Boundaries (Verified in Code):**
   - `next.config.ts`: `poweredByHeader: false`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, CSP `object-src 'none'`, `frame-ancestors 'none'`, `Referrer-Policy: no-referrer` + `Cache-Control: private, no-store, max-age=0` on `/r/:path*`.
   - `src/proxy.ts`: Enforces `X-Robots-Tag: noindex, nofollow` across workspace routes and private/non-indexed share links.
   - `src/lib/auth/verify.ts`: Rejects missing/malformed tokens and anonymous Firebase providers; checks `user_id` ownership across every query.
