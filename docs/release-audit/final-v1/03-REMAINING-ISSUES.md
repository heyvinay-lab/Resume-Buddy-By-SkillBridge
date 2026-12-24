# Resume Buddy by SkillBridge V1 — Remaining Issues, Limitations & Non-Code Blockers

**Date:** `2026-12-24`  
**Release Gate:** **`HOLD`**

| ID | Category | Status | Details & Next Action |
|---|---|---|---|
| `AI-02` | Live AI | `BLOCKED` | Zero live Gemini/Groq API requests executed per zero-budget directive. Requires explicit owner authorization and budget before production release. |
| `DB-010` | Prod DB Migration | `BLOCKED` | Production rollout of `010_performance_indexes.sql` is NOT approved. |
| `WS-E2E-DOCKER` | Live Emulator E2E | `CLOSED` (`PASS`) | Docker Desktop started (`29.8.2`). Fixed `-h 127.0.0.1` TCP readiness check in scratch runners and scoped 3 strict-mode locators in `tests/e2e/workspace.spec.ts`. Fresh `verify-w42-local-db.mjs` **`EXIT_LOCAL_DB=0`** (`2026-12-24T20:50:09Z`) and `workspace.spec.ts` **`9/9 PASS` (`22.6s`)** via `next start` + real Auth Emulator HTTPS bridge (leaving `npm run dev` PID `17888` untouched). |
| `DEPLOY-PROD` | Deployment / Git | `BLOCKED` | Production deployment and git commits/pushes are held pending explicit owner approval. |
| `CROSS-BROWSER` | Browser Engines | `NOT TESTED` | Only Chromium `1243` is installed in `%LOCALAPPDATA%\ms-playwright`. Firefox and WebKit/Safari engines remain unverified. |
| `PHYS-DEVICES` | Hardware / One Tap | `BLOCKED` | No physical Android/iOS hardware or staging Google OAuth client attached (`qa/phase2/devices.md`). |
| `SCREEN-READER` | Accessibility | `NOT TESTED` | Automated ARIA, touch-target, keyboard, reduced-motion, and contrast checks passed; real NVDA, VoiceOver, and TalkBack speech output checks remain unrun. |
| `POPPLER-CI` | PDF CI | `NOT TESTED` | Local `unpdf` + `pypdf` + visual inspection passed; Linux Poppler (`pdfinfo`/`pdftotext`) CI step unrun. |
| `W4-T04` | Cold Offline Reload | `PARTIALLY VERIFIED` | Fails intentionally under approved Wave 4 **Option A** (IndexedDB recovery on reconnect; no Service Worker offline shell). |
| `W42-03-BASELINE` | Historical Baseline | `NOT TESTED` | Isolated Wave 4.1 checkpoint was unavailable to reproduce the strengthened `7 → announce 12 → fetch 9` scenario in-browser (pre-Wave 4 source inspection verified the defect). |
| `DENSE-PAYLOAD-VAR` | Perf Observation | `CLOSED` (fixed) | Fixed in `useResumeDraft.ts:436-455` via exact snapshot-stripped `JSON.stringify` comparison. Dense avg PATCH payload dropped from `3,437 B` spikes to **`118–128 B`** (`-96.4%`) across all 5 runs (`5/5` match). |
| `API-COPY-PUB-FIELD` | Minor API Consistency | `DEFERRED` (low) | In Wave 4.2's real DB check (`w42-local-db-results.json`), `GET /api/resumes/[id]` selects `tailored_resumes.*` without joining `resume_publications`, leaving `resume.published` `undefined` (`copyPrivate: false` in the strict assertion) even though Postgres 16 confirms `copyRow.pub_count: 0` vs `origRow.pub_count: 1`. Avoided unrequested API contract change. |
| `VP18-MOCK-401` | Scratch Harness | `CLOSED` (fixed) | Added missing `**/api/master-bank*` mock in `scratch/verify-w5-18vp.mjs`. Re-run passed `216/216` + `5/5` zoom200 with **`consoleErrors: []`**. |
| `DASH-FILTER-SCROLL-360` | Minor Mobile UX | `CLOSED` (fixed) | Tightened `<400px` filter pill spacing in `DashboardHeader.tsx:76`; verified `360×800` Light/Dark (`navClientW: 321`, `navScrollW: 321`, `pubClippedPx: 0`). |
| `ESLINT-QA3-WARN` | Pre-existing Warn | `DEFERRED` (low) | `qa/phase3/vitest.config.mts:2:1` emits `import/no-anonymous-default-export` warning (zero errors across repo). |
| `SEC-REV-STAGING` | Staging Auth | `PARTIALLY VERIFIED` | Local Auth Emulator `revokeRefreshTokens(uid)` passed (`401`/`401`/`200`/`200`); re-verify on staging Firebase project before production. |
| `LEGAL-OWNER-ITEMS` | Trust / Legal | `DEFERRED` | Owner verification items remain listed in `src/lib/content/public-facts.ts` (`OWNER_VERIFICATION_CHECKLIST`: legal entity name, `SUPPORT_EMAIL`, founder bio, legal counsel review of `/privacy` & `/terms`, AI crawler policy). |
| `UNTRACKED-FILE` | Repo Hygiene | `DEFERRED` | Untracked `"New Text Document.txt"` (duplicate of `project_analyzer.py`) left untouched per owner/safety rules. |
