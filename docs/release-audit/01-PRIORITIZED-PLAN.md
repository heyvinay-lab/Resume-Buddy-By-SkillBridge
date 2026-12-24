# Resume Buddy V1 — Prioritized Implementation Plan (Post-Baseline Approval)

**Date:** 2026-12-24  
**Gate:** Application code modifications **await owner approval** of this baseline audit and plan. Zero paid services, zero live AI requests, zero production migrations/deployments, zero unapproved contract changes.

---

## Wave 1 — P1 Core Correctness & Truthful Matching (No Schema Changes)
1. **MATCH-REGR-01 — Diagnose & Repair 100-Pair Regression (`82/88/91 → >= 86/91/94` without altering ground-truth labels):**
   - Inspect root causes in `src/features/tailoring/services/evidenceMatcher.ts` & `skillRelations.ts` for `gt-088` (`mismatch → direct` with `3/5` `UNVERIFIED`), `gt-057/061/066` (`mismatch → transferable` with mostly `UNVERIFIED`), `gt-077/091` (`transferable → direct`), and `gt-027/029` (`score=48` cap boundary).
   - Keep `qa/phase2/holdout.json` (`8/8`) and `0` forbidden leaks intact. Do **not** alter oracle bands/labels or hardcode IDs.
   - Add targeted unit tests in `tests/tailoring-matrix-25.test.ts` (and evaluate `reality.test.ts:117`'s stale comparison against `old.anomalies` without hiding failures).
2. **AI-Q-01 — Contradiction & Transferable Clarification Questions (`questionEngine.ts`):**
   - Add deterministic question generation for JD `contradictions` (asking to clarify employer-conflicting thresholds like `gt-078` / `gt-082`) and `TRANSFERABLE` / `needs_confirmation` items without inventing candidate facts.
   - Verify all 5 contradiction scenarios in `qa/phase2/scenarios.json` offline.

## Wave 2 — P1 Database Scaling, Reliability & Auth Hygiene
3. **DB-01-BENCH — Synthetic `1 / 10 / 50 / 100` Resume Scale Benchmark (Local Postgres 16):**
   - Fix scratch `run-src01-isolated.mjs` 3rd `EXPLAIN` typo (`resume_publications` has no `user_id`).
   - Measure request count, payload bytes, query execution time, dashboard load, and save latency at `1`, `10`, `50`, and `100` synthetic resumes locally.
   - **Owner Decision Needed Before Contract Change:** Approve optional `?limit=&cursor=` pagination on `GET /api/resumes` (preserving default compatibility for existing callers) and production rollout of `010_performance_indexes.sql`.
4. **SEC-REV-01 — Evaluate `checkRevoked` Policy (Owner Decision Optional):**
   - Keep stateless JWT checks on high-frequency reads/PATCHes; decide whether `/api/resumes/[id]/publication` (publish/revoke) and `DELETE /api/resumes/[id]` should also pass `{ checkRevoked: true }`.
5. **ATS-01 — Legacy `ats_score_after` Contract Decision (Owner-Gated):**
   - Confirm whether to keep the fallback labeled explicitly as `"legacy_estimate"` (zero DB change) or retire it in favor of `"not_analyzed"` when no `v2.0.0` snapshot exists.

## Wave 3 — P2 Polish, 18-Viewport Matrix, Document & Onboarding Gaps
6. **UI-390-01 — Mobile `390px` Dashboard Search Polish:**
   - Prevent `"Find a resume"` placeholder truncation at `390px` (e.g., concise placeholder or responsive `Sort` width) while keeping `>= 44×44px` touch targets and `cardGrid.y <= 190px` at `1440px`.
7. **RESP-18-01 & TEST-GAPS-01 — Expand Verification Coverage:**
   - Test all `18` requested viewports (`320×568` .. `2560×1440`, incl. `393×852`, `820×1180`, `1024×1366`, `1280×720`, `1536×864`) in Chromium (and Firefox if installed) plus orientation & dark/light checks.
   - Complete `T09` browser path through the intermediate onboarding step to `freelancer` stage + inline phone validation.
   - Check `dense-veteran-a4.pdf` / `dense-3page.pdf` reading order heuristics (`DOC-01` repeated lines / inversions) against actual extracted `unpdf` text.
   - Update `docs/project/12_RELEASE_GATE.md` with honest final gate verdicts (`HOLD` / `READY FOR OWNER TESTING` / `READY FOR STAGING`).

## Explicitly Deferred / Blocked (Out of Scope for V1)
- Live Gemini/Groq API acceptance runs (`AI-02` — budget exhausted, requires new owner authorization).
- Real Google One Tap & physical iOS/Android hardware testing (`BLOCKED` — requires dedicated account/devices).
- Screen-reader speech verification (NVDA/VoiceOver/TalkBack) & WebKit/Safari on Windows (`NOT TESTED`).
- Subscriptions, referral/affiliate systems, mascot, reusable enterprise data table (`DEFERRED TO V2`).
- Production deployment or production DB migrations (`OWNER-GATED`).
