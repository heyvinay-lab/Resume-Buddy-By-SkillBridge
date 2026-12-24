# Resume Buddy by SkillBridge — Intelligent Resume Tailoring Engine Engineering Report

**Status:** Verified V1 Production Readiness  
**Principle:** *"Maximize job relevance without compromising truth."*

---

## A. Tailoring Architecture Overview

The tailoring subsystem is structured as a modular monolith inside `src/features/tailoring/` paired with server-only AI provider orchestration under `src/lib/ai/`:

1. **Contracts & Schemas** — [src/features/tailoring/schemas.ts](file:///c:/Users/vinay/Downloads/Resume%20Buddy%20By%20SkillBridge/src/features/tailoring/schemas.ts) defines Zod & TypeScript contracts for `JobAnalysis`, `CareerEvidence`, `RequirementEvidenceMatch`, `ExperienceCalculationReport`, `EligibilityAnalysis`, `CompatibilityWarning`, `FollowUpQuestion`, `FollowUpAnswer`, `TailoringChange`, `TailoringResponseBundle`, `TailoringDiagnostics`, `AnalyzeTailorRequestSchema`, and `TailorV2RequestSchema`.
2. **Pre-Generation Opportunity Analysis (`POST /api/tailor/analyze`)** — [src/app/api/tailor/analyze/route.ts](file:///c:/Users/vinay/Downloads/Resume%20Buddy%20By%20SkillBridge/src/app/api/tailor/analyze/route.ts) authenticates Firebase ID tokens, enforces UID ownership on optional `source_resume_id`, loads `profiles` and `master_bank_items` in parallel, and runs deterministic job parsing, overlap-free experience accounting, evidence matching, domain compatibility classification, 9-dimension eligibility analysis, and conditional follow-up question generation without mutating any resume or Career Profile row.
3. **Tailored Generation & Independent Persistence (`POST /api/tailor`)** — [src/app/api/tailor/route.ts](file:///c:/Users/vinay/Downloads/Resume%20Buddy%20By%20SkillBridge/src/app/api/tailor/route.ts) orchestrates AI proposal generation (`runTailoringGeneration`), factual claim verification, skill reclassification/reordering, meaningful-change evaluation, preview-only delivery (`persist: false`), and idempotent independent tailored snapshot creation (`persist: true` with `client_request_id` replay deduplication).
4. **Guided Step 1–5 UI** — [src/components/resume/TailorWorkspace.tsx](file:///c:/Users/vinay/Downloads/Resume%20Buddy%20By%20SkillBridge/src/components/resume/TailorWorkspace.tsx), [JobEligibilityPanel.tsx](file:///c:/Users/vinay/Downloads/Resume%20Buddy%20By%20SkillBridge/src/features/tailoring/components/JobEligibilityPanel.tsx), [FollowUpQuestionStep.tsx](file:///c:/Users/vinay/Downloads/Resume%20Buddy%20By%20SkillBridge/src/features/tailoring/components/FollowUpQuestionStep.tsx), and [BeforeAfterComparison.tsx](file:///c:/Users/vinay/Downloads/Resume%20Buddy%20By%20SkillBridge/src/features/tailoring/components/BeforeAfterComparison.tsx).

---

## B. Root Causes Fixed in the Pre-Existing Pipeline

Confirmed via source inspection and reproduced in [tests/tailoring-reproduction.test.ts](file:///c:/Users/vinay/Downloads/Resume%20Buddy%20By%20SkillBridge/tests/tailoring-reproduction.test.ts):

1. **Silent Identity Output:** `verify-tailoring.ts` previously returned `summary: profile.summary ?? ""` with edits deferred to `diff_items` in `"pending"` state.
2. **Unselected Noise Re-Appended & Missing Career Profile Context:** `src/app/api/tailor/route.ts` previously appended all unselected `original[key]` entries back into `content[key]`, did not load `master_bank_items` when `source_resume_id` was provided, and reset compact spacing to `"auto"`.
3. **Summary Rewrites Falsely Rejected:** `supportedWording()` in `src/lib/ai/grounding.ts` checked summary tokens strictly against `profile.summary` alone, dropping legitimate cross-profile summary rewrites with zero diagnostics.
4. **Missing Domain Intelligence & Truth Guardrails:** No deterministic JD noise cleaning, no overlap-free duration math, no domain mismatch warnings, no conditional follow-ups, no skill reclassification (leaving `"Agile Methodologies"` under `"Programming Languages"`), no meaningful-change detection (`no_meaningful_change`), and no side-by-side Before/After review workspace.

---

## C. Pipeline Stages & Deterministic Services

| Stage | Module | Responsibility |
|---|---|---|
| 1 | [jobIntelligence.ts](file:///c:/Users/vinay/Downloads/Resume%20Buddy%20By%20SkillBridge/src/features/tailoring/services/jobIntelligence.ts) | Normalizes messy HTML/WhatsApp/LinkedIn text, strips recruiter phones/emails/URLs, deduplicates repeated bullets, extracts roles/seniority/years/skills, and flags contradictory thresholds. |
| 2 | [experienceEngine.ts](file:///c:/Users/vinay/Downloads/Resume%20Buddy%20By%20SkillBridge/src/features/tailoring/services/experienceEngine.ts) | Merges overlapping date intervals without mutating input tuples, separates professional/internship/freelance/volunteer/academic buckets, and flags incomplete dates without inferring gaps. |
| 3 | [evidenceBuilder.ts](file:///c:/Users/vinay/Downloads/Resume%20Buddy%20By%20SkillBridge/src/features/tailoring/services/evidenceBuilder.ts) | Builds the verified evidence pool from `baseContent` + `master_bank_items` while respecting hidden sections, `visible !== false`, and excluded entries, and stripping PII from AI context. |
| 4 | [evidenceMatcher.ts](file:///c:/Users/vinay/Downloads/Resume%20Buddy%20By%20SkillBridge/src/features/tailoring/services/evidenceMatcher.ts) | Maps each JD requirement into 7 explicit statuses (`DIRECT_MATCH` .. `NOT_APPLICABLE`), classifies strategy (`direct` / `transferable` / `mismatch` / `unknown`), and computes the 9-dimension `EligibilityAnalysis`. |
| 5 | [questionEngine.ts](file:///c:/Users/vinay/Downloads/Resume%20Buddy%20By%20SkillBridge/src/features/tailoring/services/questionEngine.ts) | Emits at most 5 conditional clarification questions (filtering out disqualifier boilerplate like `"No freshers"` / `"No career gaps"`). |
| 6 | [factualValidator.ts](file:///c:/Users/vinay/Downloads/Resume%20Buddy%20By%20SkillBridge/src/features/tailoring/services/factualValidator.ts) | Post-generation independent claim validator rejecting fabricated metrics, unverified titles, CSAT/call-center claims, or unsupported spoken proficiency assertions into `rejectedClaims`. |
| 7 | [skillAndBudgetOptimizer.ts](file:///c:/Users/vinay/Downloads/Resume%20Buddy%20By%20SkillBridge/src/features/tailoring/services/skillAndBudgetOptimizer.ts) | Reclassifies methodology tags out of `"Programming Languages"` into `"Methodologies"`, ranks skills/entries for JD fit, deduplicates near-identical bullets, and honors optional `maxBulletsPerItem`. |
| 8 | [meaningfulChange.ts](file:///c:/Users/vinay/Downloads/Resume%20Buddy%20By%20SkillBridge/src/features/tailoring/services/meaningfulChange.ts) | Blocks keyword stuffing (4+ repetitions of non-stopword tokens or JD skills) and returns `no_meaningful_change` instead of masking unchanged outputs as AI success. |
| 9 | [tailoringEngine.ts](file:///c:/Users/vinay/Downloads/Resume%20Buddy%20By%20SkillBridge/src/features/tailoring/services/tailoringEngine.ts) | Orchestrates Steps 1–8 with 1 primary AI call plus at most 1 controlled retry on `no_meaningful_change`. |

---

## D. Structured Output & Provider Isolation

- `@google/genai` schemas stay strictly isolated inside server-only [src/lib/ai/gemini-schemas.ts](file:///c:/Users/vinay/Downloads/Resume%20Buddy%20By%20SkillBridge/src/lib/ai/gemini-schemas.ts), keeping [src/lib/ai/schemas.ts](file:///c:/Users/vinay/Downloads/Resume%20Buddy%20By%20SkillBridge/src/lib/ai/schemas.ts) safe for client bundles (`performance-v2-optimization.test.ts` verified).
- Legacy `enforceGroundedTailoring` callers tested in [tests/phase2.test.ts](file:///c:/Users/vinay/Downloads/Resume%20Buddy%20By%20SkillBridge/tests/phase2.test.ts) retain backwards compatibility (`autoApplyProposals` defaults off for 3/4-arg callers while V2 tailoring sets `autoApplyProposals: true`).
- Missing AI keys surface HTTP `503` cleanly with candidate drafts preserved (`TEST 15` verified).

---

## E. Zero-Fabrication, Grounding & Truth Protection

- Summary & bullet rewrites are validated against the full verified `CareerEvidence` pool plus explicitly confirmed follow-up answers (`validateTailoringProposalClaim`).
- Unverified AI claims (e.g., invented Product Manager job titles, `98% CSAT`, `500 inbound calls weekly`, `excellent spoken English` when unverified) are stripped into `rejectedClaims` and original verified text is preserved (`TEST 04`, `TEST 14`).
- Keyword-stuffing summaries (e.g., `"Python Python Python Python..."`) are flagged and rejected cleanly (`TEST 10/12`).

---

## F. Domain Compatibility & 9-Dimension Eligibility

- `classifyTailoringStrategy` distinguishes `"direct"`, `"transferable"`, `"mismatch"`, and `"unknown"`.
- Cross-domain mismatches (e.g., CS AI/ML student targeting US Voice BPO, or 0-year fresher targeting 5+ year Senior SWE, or software engineer targeting Registered Nurse) trigger a visible `CompatibilityWarning` with unverified mandatory criteria alongside genuine transferable highlights and explicit user choices (`Add relevant experience`, `Continue with available experience`, `Cancel`).
- `EligibilityAnalysis` reports Mandatory Coverage, Preferred Coverage, Experience Match, Domain Compatibility, Evidence Strength, Keyword Coverage, Resume Readability, Document Formatting Compatibility, and Information Completeness with an advisory non-guarantee disclaimer.

---

## G. Conditional Follow-Up Questions & Privacy Opt-In

- `FollowUpQuestionStep.tsx` reveals follow-up detail inputs (`duration`, `organization`, `responsibilities`, `metrics`) ONLY after clicking `Yes`, hiding them immediately when `No` or `Skip` is selected.
- `"Save confirmed information to my Career Profile"` defaults strictly **unchecked** (`saveToCareerProfile = false`), ensuring Career Profile data is never silently mutated.
- Choosing `"No"` sets the matched requirement to `CONFIRMED_MISSING` cleanly (`TEST 21`).

---

## H. Comparison Workspace, Diff Review & Independent Persistence

- **Desktop:** Side-by-side Original Base Snapshot vs Live Tailored Resume (`Sync scroll`, `Side-by-side compare` / `Changes only`, section filters including `Experience`, section regeneration buttons, inline green/rose word diff via `computeWordDiff`, non-color badges `Added` / `Removed` / `Rewritten` / `Reordered` / `Reordered & Grouped`).
- **Mobile/Tablet:** Segmented `Original | Tailored | Changes` tabs (`BeforeAfterComparison.tsx`) with `min-w-0` grid safety preventing horizontal overflow even at `320px`.
- **Interactive Controls & Saving:** Per-change `Accept`, `Reject`, `Edit`, bulk `Accept all`, `Restore original`, and single-click `Undo`. Saving creates an independent `kind: "tailored"` record (`POST /api/tailor`) with `client_request_id` idempotency (`23505` duplicate replay handled in `TEST 18`), leaving the base resume and Career Profile intact (`TEST 16`, `TEST 17`, `TEST 22`, `TEST 23`).
- **Public Share Isolation:** `tailoring_meta` metadata stored inside `tailored_content` is stripped cleanly by `projectPublication()` in [src/lib/resume/publication.ts](file:///c:/Users/vinay/Downloads/Resume%20Buddy%20By%20SkillBridge/src/lib/resume/publication.ts) and never rendered into documents or PDF exports.

---

## I. Layout, Responsive, Dark/Light & Vector PDF Verification

- Fixed bugs discovered during visual & browser inspection:
  - Fixed `"experienc"` section label truncation (`skillAndBudgetOptimizer.ts` lines 335 & 377).
  - Improved Dark Mode button contrast on `Cancel` inside critical/warning banners (`JobEligibilityPanel.tsx`).
  - Replaced `useEffect` session hydration in `TailorWorkspace.tsx` with keyed `<TailorWorkspaceInner key={uid || "anon"} />` lazy `useState` initialization (eliminating `react-hooks/set-state-in-effect`).
- Playwright E2E ([tests/e2e/tailoring-engine.spec.ts](file:///c:/Users/vinay/Downloads/Resume%20Buddy%20By%20SkillBridge/tests/e2e/tailoring-engine.spec.ts)) verified:
  - Light & Dark themes across Step 1, Step 2, Step 3, and Step 5.
  - Zero horizontal overflow (`scrollWidth <= clientWidth + 1`) across `320×568`, `390×844`, `768×1024`, `1440×900`, and `2560×1440`.
  - Selectable-text A4 vector PDF export via Chrome `page.pdf({ format: "A4", printBackground: true })` checked with `inspectPdfBuffer`: `totalPages >= 1`, `totalVisibleChars > 200`, `maxImageCoverage < 0.25`, `replacementCharCount === 0`, containing `ROHAN VERMA` and `Methodologies`, with zero internal tailoring/warning metadata leaked.
- Visual artifacts inspected cleanly in [tailoring-audit](file:///C:/Users/vinay/.gemini/antigravity/brain/0723d7f8-49f4-40d5-8a98-7983b3a41668/tailoring-audit).

---

## J. Security, Privacy, Performance & Telemetry Summary

- **Auth & Ownership:** Both `/api/tailor/analyze` and `/api/tailor` verify Firebase tokens on the server and enforce `eq("user_id", user.uid)` on every query (`404` for cross-user `source_resume_id` verified in `TEST 21`).
- **PII Stripping & Safe Telemetry:** Candidate email, phone, location, and URLs are stripped from AI evidence inputs; `[TailorDiag]` emits zero-PII structural telemetry in development only ([src/features/tailoring/diagnostics.ts](file:///c:/Users/vinay/Downloads/Resume%20Buddy%20By%20SkillBridge/src/features/tailoring/diagnostics.ts)).
- **Browser Safety:** Unauthenticated/user-switched local session drafts in `sessionStorage` are keyed per UID (`rb-tailor-session:${uid}`); in-flight `/api/tailor*` requests cancel cleanly via `AbortController` when the user edits the JD or resets (`handleJobDescriptionEdit` / `cancelInFlightRequests`).

---

## K. Verification Matrix & Final Command Results

### 25-Scenario Regression Matrix ([tests/tailoring-matrix-25.test.ts](file:///c:/Users/vinay/Downloads/Resume%20Buddy%20By%20SkillBridge/tests/tailoring-matrix-25.test.ts))

- Covers direct fit (`TEST 01`), backend skill prioritization (`TEST 02`), missing stack surfacing (`TEST 03`), transferable PM transition with invented title blocking (`TEST 04`), US Voice BPO mismatch warning + questions + Agile reclassification (`TEST 05`), fresher-to-senior gap (`TEST 06`), student-to-internship prioritization (`TEST 07`), missing RN certification prompt (`TEST 08`), unchanged/already-aligned `no_meaningful_change` (`TEST 09/13`), contradictory years + dedup + contact removal + keyword stuffing block (`TEST 10/12/25`), overlap-free duration & incomplete date non-gap inference (`TEST 11/24`), hallucinated claims rejection (`TEST 14`), 503 unavailability draft safety (`TEST 15`), immutable base + reject-all/manual-edit fidelity (`TEST 16/17/22/23`), idempotent save `23505` replay (`TEST 18`), bullet dedup/budget cap (`TEST 19`), multi-page measured A4 pagination (`TEST 20`), and cross-user `404` + `"No"` suppression (`TEST 21`).

### Executed Verification Commands

| Check | Command | Latest Result |
|---|---|---|
| TypeScript | `npx tsc --noEmit` | Exit `0` (0 errors) |
| ESLint | `npm run lint` | Exit `0` (0 errors, 0 warnings) |
| Unit & Integration Tests | `npm test` (`vitest run`) | Exit `0` — `29 passed (29)` files, `191 passed (191)` tests (`5.52s`) |
| Production Build | `npm run build` (`next build`) | Exit `0` — Compiled `1434ms`, TS `4.1s`, `32/32` static pages `921ms` |
| Playwright E2E + A4 PDF | `npx playwright test tests/e2e/tailoring-engine.spec.ts` | Exit `0` — `1 passed (8.5s)`, 0 console/HTTP/page errors, vector PDF verified |
