# Resume Buddy V1 — Known Issues, Partial Verifications & Deferred Scope

**Date:** 2026-12-23

## 1. Minor UI / Polish Observations
1. **390px Dashboard search placeholder truncation:** In `dashboard-390-light.png` / `dashboard-390-dark.png`, placing the `44×44px` `Select resumes` button beside `Sort: Last edited` causes `"Find a resume"` to visually truncate to `"Find a resum"`. Functionality and `>= 44px` touch targets are unaffected; consider a shorter placeholder or compact `Sort` width in a future UI polish pass.
2. **390px filter pill strip edge:** The scrollable `Filter resumes` pill bar places `Published 1` near its right scroll edge at `390px` (intended inner horizontal scroll, zero document overflow).

## 2. Partial Verifications & Script Observations
1. **`T02_offline_edit_and_reload` (`PARTIALLY VERIFIED`):** IDB draft persistence, quota error detection, and offline status labels are implemented and unit/mock-E2E tested (`performance-caching.spec.ts` `ok 20`), but full cold reload while completely offline cannot serve uncached HTML without a Service Worker (not part of zero-budget V1).
2. **`T09_fresher_onboarding` (`PARTIALLY VERIFIED`):** The `freelancer` adaptive stage is verified in unit tests across `careerStages.ts`, `sectionRules.ts`, `skills.ts`, and `schemas.ts`; in `verify-ux-reliability-v1.mjs`, clicking `Build from scratch` did not immediately expose the stage chip (an intermediate onboarding beat/step precedes `AboutYouSection`).
3. **`run-src01-isolated.mjs` 3rd `EXPLAIN` query typo:** In the scratch verification script, the 3rd ad-hoc `EXPLAIN` queried `user_id` on `resume_publications`, which has no `user_id` column (`ERROR: column "user_id" does not exist`). The first two Index Scans succeeded (`0.071 ms`, `0.023 ms`).

## 3. Pre-Existing Warning
- `qa/phase3/vitest.config.mts:2:1`: ESLint `import/no-anonymous-default-export` warning (pre-existing, out of scope).

## 4. Deferred to V2
- **Pattern `#14`:** Reusable Data Table view (`DEFERRED TO V2`).
- **Pattern `#17`:** Subscription / Referral workflows (`DEFERRED TO V2`).

## 5. Not Tested / Owner-Gated
- WebKit/Safari engine, physical iOS/Android devices, NVDA/VoiceOver/TalkBack screen-reader sessions (`NOT TESTED`).
- Live Gemini/Groq API requests, Linux Poppler CI PDF check, production DB index migration (`010_performance_indexes.sql`), legacy `ats_score_after` retirement (`ATS-01`), and `?view=summary` pagination contract (`DB-01`) remain owner/budget gated.
