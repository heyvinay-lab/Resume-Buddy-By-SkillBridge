# Resume Buddy by SkillBridge — Verification & Regression Results (`UI Polish V1`)

**Date:** 2026-12-23  
**Important Test Environment Note:** All headless Playwright E2E checks ran on Windows Chromium (`chromium-1243` / local Chrome). Automated mocked E2E runs stubbed Firebase Identity Toolkit and Supabase API routes in memory, while isolated workspace E2E runs (`workspace.spec.ts`) exercised real local SQLite/Postgres + Firebase Auth Emulator. Physical phones, WebKit/Safari, Google One Tap federated popups, live Gemini/Groq APIs, and production deployments were not executed.

---

## Executed Test Matrix (Post-Final-Edit Results)

| Check Command | Scope | Result | Notes |
|---|---|---|---|
| `npm run lint` | ESLint across canonical source & tests | **PASS** (`0` errors, `1` pre-existing warning) | Warning in `qa/phase3/vitest.config.mts` |
| `npm run typecheck` | `next typegen && tsc --noEmit` | **PASS** (`0` errors) | Full TypeScript & route check |
| `npm test` (`vitest run`) | All `33` unit & API integration test suites | **PASS** (`221 / 221`) | Added `HomeThemeSwitcher` + `AccountMenu` trigger guard in `tests/home-background-auth.test.ts` |
| `npm run build` | `next build` (`Next.js 16.4.6` Turbopack) | **PASS** (`45 / 45` routes) | Clean compilation and static generation |
| `capture-ui-polish-v1.mjs after` | `24` BEFORE/AFTER screenshots, `17` viewports (`/dashboard`) + `15` route checks + edge cases + PDF check + rAF motion + contrast | **PASS** (`overflow: 0`, `smallMobileControlsCount: 0`, `consoleErrors: 0`, `pageErrors: 0`) | 50 cards + 100-char title + 50 skills + 15 projects + 4-page / 7,637-char selectable PDF + 200% zoom verified |
| `run-e2e-prod-mocked.mjs` | `13` Playwright E2E spec suites against `next start` | **PASS** (`38 / 38`) | Updated superseded UI expectations in `dashboard-layout.spec.ts`, `profile-redesign.spec.ts`, `merged-published-resumes.spec.ts`, `tailoring-engine.spec.ts`, and `v1-stabilization.spec.ts` |
| `run-src01-isolated.mjs` | `workspace.spec.ts` against isolated SQLite + Firebase Auth Emulator (`%TEMP%`) | **PASS** (`9 / 9`) | `306`-file canonical parity `diff=0`, `remainingDrafts=0`, `leakToB=false`, `blockedAFromB=true`, `MIGRATIONS_OK count=10` |
| `npx vitest run --config qa/phase3/vitest.config.mts` | Canonical tailoring / evidence regression suite | **PASS** (`3 / 3`) | Zero changes to `qa/phase3/.app/` |

---

## Superseded UI Assertion Adjustments
Only assertions explicitly referencing deprecated pre-polish copy, card labels, or duplicate corner theme widget location were adjusted to match V1 UI Polish (`02-UI-AUDIT.md`):
- `tests/dashboard-polish.test.ts`, `tests/e2e/dashboard-layout.spec.ts`, `tests/e2e/merged-published-resumes.spec.ts`: `"Your base drafts, tailored versions, and shared links."`, `xl:grid-cols-[minmax(220px,1fr)_auto_auto]`, `"Start a targeted draft"` / `"Create your first resume"`, `"Tailor for a new job"` + `"Create a blank resume"`, `"Main Resume"` + `title="Main Resume (Base)"`.
- `tests/e2e/v1-stabilization.spec.ts`: `"ATS compatibility {n}/100"`, `"Job match {n}/100"`, `"Resume quality {n}/100"`.
- `tests/e2e/workspace.spec.ts`: `getByRole("link", { name: "Main Resume" })` + `getByTitle("Main Resume (Base)")`.
- `tests/e2e/tailoring-engine.spec.ts`, `tests/e2e/profile-redesign.spec.ts`: dark/light toggle via `AccountMenu` `Appearance` preference on authenticated routes instead of removed corner `HomeThemeSwitcher`.
