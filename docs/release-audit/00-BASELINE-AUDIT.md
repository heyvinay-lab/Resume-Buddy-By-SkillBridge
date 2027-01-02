# Resume Buddy V1 — Phase 00 Baseline Audit & Current-State Report

**Date:** 2026-12-24  
**Mode:** Read-only baseline audit (zero modifications to `src/`, `tests/`, `supabase/`, or `qa/regression-tests/`).  
**Release Status:** **HOLD** (pending triage of newly reproduced matcher regression `82/88/91`, `questionEngine` contradiction gaps, `DB-01` pagination decision, and owner-gated external verifications).

---

## 1. Git Working Tree & Canonical Inventory (Measured Fresh)

| Metric | Prompt's Prior Figure | Measured Today (2026-12-24) |
|---|---|---|
| Branch / HEAD commit | Unspecified | `performance/resume-buddy-optimization` @ `f4fdbb2` |
| Dirty working tree entries | Unspecified | `257` total (`122` modified, `6` deleted, `129` untracked — preserved untouched) |
| Canonical `src/` files | — | **`314` files**, **`2.42 MB`** (`2,539,583` bytes), **`62,707` lines** |
| Stale QA copy `qa/phase3/.app/src/` | Suspected duplicate | **`299` files** (untouched, excluded from edits) |
| Repo excl. `node_modules`/`.next`/`git` | `1,075` files / `155,120` lines / `26.01 MB` | **`1,203` files**, **`32.84 MB`** (includes `qa/`, `docs/`, and stale `qa/phase3/.app/`) |
| Runtime / Dev dependencies | — | `17` runtime / `11` dev (`next@^16.4.6`, `react@19.2.3`, `@tanstack/react-query@^5.108.9`, `zod@^4.6.7`, `firebase@^13.4.0`, `firebase-admin@^14.5.1`, `@supabase/supabase-js@^2.120.0`, `@google/genai@^3.6.1`) |
| Routes | — | `20` page routes (`src/app/**/page.tsx`) + `14` API routes (`src/app/api/**/route.ts`) |
| DB Migrations | — | `10` SQL files (`001_initial_schema.sql` .. `010_performance_indexes.sql`) |
| Test files | — | `34` unit/integration files (`tests/*.test.ts`) + `14` Playwright specs (`tests/e2e/*.spec.ts`) |
| Request boundary | — | `src/proxy.ts` (Next.js 16 convention; no deprecated `middleware.ts`) |

---

## 2. Actual Application Architecture & Data Ownership

- **Routes (`20` pages):** `/`, `/(marketing)/[info]`, `/(workspace)/{create,dashboard,onboarding,profile,published,resumes/[id],settings,sign-in,tailor}`, `/guides`, `/guides/[slug]`, `/help`, `/how-it-works`, `/master-bank`, `/preview`, `/r/[slug]`, `/resume-examples`, `/templates`.
- **API Handlers (`14` routes):** `/api/{account,health,ingest-resume,master-bank,onboarding,onboarding/assist,parse-pdf,resumes,resumes/[id],resumes/[id]/assist,resumes/[id]/publication,tailor,tailor/analyze,validate-pdf}`.
- **Auth Boundary:** Firebase Authentication (Google + Email/Password ONLY; zero Guest Mode). Server-side verification in `src/lib/firebase/admin.ts` (`verifyIdToken` supports `checkRevoked`; currently explicitly enabled in `src/app/api/account/route.ts:21`).
- **Database Boundary:** Server-only Supabase (`SUPABASE_SERVICE_ROLE_KEY`, bypasses RLS; route-level UID ownership enforced in API handlers).
- **Tailoring Pipeline (`src/features/tailoring/`):** `diagnostics.ts`, `schemas.ts`, `components/{BeforeAfterComparison,FollowUpQuestionStep,JobEligibilityPanel}.tsx`, `services/{evidenceBuilder,evidenceMatcher,experienceEngine,factualValidator,jobIntelligence,meaningfulChange,questionEngine,skillAndBudgetOptimizer,skillRelations,tailoringEngine}.ts`.
- **Separated Entity Ownership (preserved):** Career Profile (`master-bank`), Base Resume, Tailored Resume, Job Description, Analysis Result (`analysis-engine.ts`), AI Suggestion (`proposals.ts`), Document Layout Settings (`auto-fit.ts` / `pagination.ts`), and Share Configuration (`resume_publications`).
- **Browser Storage:** 3 UID-scoped IndexedDB backup stores (`local-drafts.ts`, `local-profile-drafts.ts`, `onboardingPersistence.ts`) wiped on sign-out in `AuthProvider.tsx`; `sessionStorage` stores Dashboard filter/sort/query (`rb_dashboard_controls_v1:<uid>`).
- **SEO & Private Exclusion:** `src/app/(workspace)/layout.tsx:4` sets `robots: { index: false, follow: false }`; `src/app/robots.ts` disallows `/api/`, `/dashboard`, `/onboarding`, `/profile`, `/resumes/`, `/settings`; `src/app/sitemap.ts` includes only public pages plus `resume_publications` where `settings.index === true`.

---

## 3. Skill Discovery & Usage Table

No workspace-local `.agent/skills/`, `.agents/skills/`, `.antigravity/skills/`, or `skills/` directories exist. Global directory `~/.agents/skills/` contains `1,896` skill directories; Firebase plugin provides `13` skills under `~/.gemini/config/plugins/firebase/skills/`.

| Skill | Source | Available | Relevant | Used (Baseline) | Purpose | Limitations |
|---|---|---|---|---|---|---|
| `systematic-debugging` | `~/.agents/skills/systematic-debugging/SKILL.md` | Yes | Yes | **Yes** | Root-cause-first triage before edits | Process guidance only |
| `verification-before-completion` | `~/.agents/skills/verification-before-completion/SKILL.md` | Yes | Yes | **Yes** | Enforces fresh observed evidence before claims | Process guidance only |
| `supabase-postgres-best-practices` | `~/.agents/skills/supabase-postgres-best-practices/SKILL.md` | Yes | Yes | **Yes** | `service_role` RLS bypass & indexing audit | No prod DB access |
| `test-driven-development` | `~/.agents/skills/test-driven-development/SKILL.md` | Yes | Yes | Planned (Phases 01+) | Regression test before fix | Not yet editing code |
| `writing-plans` / `executing-plans` | `~/.agents/skills/{writing-plans,executing-plans}/SKILL.md` | Yes | Yes | Planned (Post-approval) | Phased execution tracking | — |
| `vercel-react-best-practices` / `nextjs-best-practices` / `react-best-practices` / `vercel-composition-patterns` | `~/.agents/skills/` | Yes | Yes | Prior sessions & planned | React 19 / Next.js 16 patterns | Inspected in earlier session |
| `frontend-design` / `web-design-guidelines` / `ui-ux-pro-max` | `~/.agents/skills/` | Yes | Yes | Planned (Phase 08–09) | Visual/UI polish audit | Do not alter approved identity |
| `playwright-skill` / `webapp-testing` | `~/.agents/skills/` | Yes | Yes | Prior sessions & planned | Browser/E2E verification | Chromium only (no WebKit/Safari) |
| `accessibility-compliance-accessibility-audit` | `~/.agents/skills/` | Yes | Yes | Planned (Phase 14) | WCAG 2.2 AA review | No real screen reader (NVDA/VoiceOver) |
| `web-performance-optimization` | `~/.agents/skills/` | Yes | Yes | Planned (Phase 13) | Lab CWV / render profiling | Lab data ≠ real-user CrUX |
| `seo-audit` | `~/.agents/skills/` | Yes | Yes | Planned (Phase 15) | SEO/robots/JSON-LD audit | No Search Console access |
| `typescript-pro` / `error-handling-patterns` / `code-reviewer` | `~/.agents/skills/` | Yes | Yes | Planned | Type safety, resilience & diff review | — |
| `firebase_basics` / `firebase_auth_basics` | `~/.gemini/config/plugins/firebase/skills/` | Yes | Yes | Planned (Phase 16) | Firebase Auth verification & config | Missing under `~/.agents/skills/firebase-basics` |

---

## 4. What Was Found — Confirmed Issues & Fresh Baseline Evidence

### Fresh Read-Only QA Suite Execution (`qa/vitest.qa.config.mts`)
Ran `experience-ats.test.ts`, `db-auth-security.test.ts`, `pdf-import-roundtrip.test.ts`, `metamorphic-property.test.ts`, `ai-intelligence.test.ts`, and `reality.test.ts`:
- **`52 / 53` passed**, **`1` failed (`reality.test.ts:117`)**.
- **Side-effect disclosure:** `qa/regression-tests/reality.test.ts:85` automatically rewrote untracked `qa/phase2/matrix.json` with live results from current canonical `src/` (`qa/phase2/baseline.json`, `qa/phase2/report.md`, and `qa/phase3/frozen.json` remain untouched).
- **Live 100-Pair Ground-Truth Comparison (`qa/phase2/matrix.json`):**
  - Historical `qa/phase2/report.md`: `86/100` strict, `91/100` relaxed, `94/100` score band, `11` failed, `0` leaks.
  - **Current canonical `src/` measured live (2026-12-24):** **`82/100` strict (-4)**, **`88/100` relaxed (-3)**, **`91/100` score band (-3)**, **`17` failed (+6)**, **`0` forbidden leaks**, **`6` strict-only (`gt-074`, `gt-077`, `gt-078`, `gt-082`, `gt-091`, `gt-094`)**.
  - **Improvements vs historical report:** `gt-071` and `gt-072` are now `PASSED_EXACT`; `gt-022` (`score=27`, band `[35, 78]`) and `gt-089` (`score=24`, band `[35, 76]`) now classify `transferable` correctly (still below score band).
  - **Unresolved / Regressed rows (17 failed):**
    - `gt-088` (`cand-18` vs `jd-06`): Expected `mismatch`, actual **`direct`** (`score=41`, `3/5` `UNVERIFIED`, `2/5` `DIRECT_MATCH`).
    - `gt-057` (`cand-18` vs `jd-01`), `gt-061` (`cand-21` vs `jd-04`), `gt-066` (`cand-26` vs `jd-15`): Expected `mismatch`, actual **`transferable`** (`gt-057` has `4/5` `UNVERIFIED` and only `1/5` `TRANSFERABLE`).
    - `gt-077` (`cand-04` vs `jd-20`): Expected `transferable` (band `[30, 72]`), actual **`direct`** (`score=74`).
    - `gt-091` (`cand-21` vs `jd-06`): Expected `transferable`, actual **`direct`** (`score=38`).
    - `gt-027` (`cand-29` vs `jd-20`): Expected `direct` (band `[50, 100]`), score **`48`**.
    - `gt-085` (`cand-14` vs `jd-18`): Expected `direct`, actual **`transferable`** (`score=60`).
    - Plus pre-existing `gt-022`, `gt-024`, `gt-029` (`score=48`), `gt-075`, `gt-079`, `gt-080`, `gt-081`, `gt-084`, `gt-093`.
  - **Note on `reality.test.ts:117` failure:** Compares `qa/phase2/baseline.json` (`11` rows) against historical `qa/ai-evaluation/results.json` (`old.anomalies`, `17` rows); the test expectation itself is pinned to the older anomaly list.

### Confirmed Findings by Severity

#### P0 (Critical)
- **None newly reproduced in data loss / auth / crash** in this baseline inspection (`DEF-001` unmount flush, 3-store IDB logout wipe, and `remainingDrafts=0` / `leakToB=false` / `blockedAFromB=true` were verified in the immediately preceding session; **not re-run in this read-only phase**).

#### P1 (High)
1. **Matcher Strategy Regression vs Historical `86/91/94` (`MATCH-BASE-01`):** Current `src/` yields `82/100` strict, `88/100` relaxed, `91/100` band, `17` failed (`gt-088` `mismatch → direct` with `3/5` `UNVERIFIED`, `gt-057/061/066` `mismatch → transferable`, `gt-077/091` `transferable → direct`, `gt-027/029` score `48` vs `[50,100]` band). Note: `0` forbidden leaks confirmed.
2. **Contradictory / Transferable JD Questions Missing (`AI-Q-01`):** `src/features/tailoring/services/questionEngine.ts` has zero matches for `contradict`, `transferable`, or `needs_confirmation`. Conflicting employer requirements (e.g., `gt-078`, `gt-082`) still lack employer-clarification questions.
3. **Unbounded `GET /api/resumes` Query (`DB-01`):** `src/app/api/resumes/route.ts` has zero `.limit()` / `.range()` / cursor pagination. Synthetic `1/10/50/100` resume scaling benchmark needed before finalizing API pagination contract (owner-gated schema/contract change).
4. **Legacy `ats_score_after` Fallback (`ATS-01` — Owner-Gated):** `src/lib/resume/analysis-engine.ts:1483-1518` still exposes legacy `ats_score_after` as `atsCompatibilityScore` (`statusTag: "analyzed"`) when no snapshot exists.

#### P2 (Medium)
1. **`checkRevoked` Verification Scope (`SEC-REV-01`):** Only `src/app/api/account/route.ts:21` passes `{ checkRevoked: true }`. Other sensitive mutations (e.g., publication create/revoke, resume delete) rely on 1-hour stateless JWT expiry unless explicitly opted in. Evaluate trade-off before changing.
2. **Mobile `390px` Dashboard Polish (`UI-390-01`):** Prior visual inspection showed `"Find a resume"` placeholder truncating to `"Find a resum"` beside `Sort` + `44×44px` `Select resumes`, and `Published 1` near the right edge of the scrollable `Filter resumes` strip (`0px` document overflow).
3. **Autosave Timing & Test Artifacts (`TEST-HARN-01`):** `useResumeDraft.ts:29` uses `AUTOSAVE_DEBOUNCE_MS = 950` (inside prompt's `600–1000ms` range). Scratch `run-src01-isolated.mjs` 3rd `EXPLAIN` query has a typo referencing nonexistent `user_id` on `resume_publications`. `qa/phase3/vitest.config.mts:2` has a pre-existing ESLint warning.
4. **Partial Browser Verifications (`T02`, `T09`):** Cold offline reload without Service Worker (`T02`) and onboarding welcome-to-`freelancer`-stage browser click path (`T09`) remain `PARTIALLY VERIFIED`.

---

## 5. Strict Status Split

- **WHAT WAS FOUND:** Real canonical size (`314` `src/` files / `2.42 MB` / `62,707` lines vs stale `299`-file QA copy), live matcher regression (`82/88/91`, `17` failed, `0` leaks, including `gt-088` `mismatch → direct`), missing `contradict`/`transferable`/`needs_confirmation` handling in `questionEngine.ts`, unbounded `GET /api/resumes`, legacy `ats_score_after` fallback, `checkRevoked` limited to `/api/account`, and `390px` placeholder truncation.
- **WHAT WAS CHANGED:** Documentation only (`docs/project/RESEARCH.md`, `docs/release-audit/00-BASELINE-AUDIT.md`, `docs/release-audit/01-PRIORITIZED-PLAN.md`, `CURRENT_TASK.md`, `docs/project/11_AGENT_HANDOFF.md`). Zero application code modified. *(Side effect noted: running `qa/regression-tests/reality.test.ts` updated untracked `qa/phase2/matrix.json`.)*
- **WHAT WAS ACTUALLY VERIFIED (This Turn):** Git tree/branch/commit/status counts, canonical `src/` file/byte/line inventory, route & migration inventory, `src/proxy.ts` usage, skill directory discovery + 3 `SKILL.md` reads, 9 official-doc web searches, `qa/vitest.qa.config.mts` 6-suite run (`52/53` pass, `1` fail on historical `reality.test.ts:117` assertion), `qa/phase2/holdout.json` (`8/8` historical record), `robots.ts` / `sitemap.ts` / `(workspace)/layout.tsx` `noindex`, `admin.ts` `checkRevoked`, `questionEngine.ts`, `resumes/route.ts`, `analysis-engine.ts`, and `useResumeDraft.ts` debounce constant.
- **WHAT REMAINS UNVERIFIED (This Turn):** Full `npm run lint`/`typecheck`/`test`/`build` (last green run was in the preceding turn prior to this audit, **not** re-run during this docs-only phase), `1/10/50/100` DB benchmark suite, `18`-viewport matrix (note: previous session checked `13` canonical widths; `393×852`, `820×1180`, `1024×1366`, `1280×720`, `1536×864` were not all included in `T19`), Firefox/WebKit engines, physical devices, real screen readers, live Google One Tap, live AI API generation (budget exhausted), Linux Poppler CI, and production deployment parity.
