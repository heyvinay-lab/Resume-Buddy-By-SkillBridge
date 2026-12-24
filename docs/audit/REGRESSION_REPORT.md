# Regression Test & Verification Report

## 1. Regression Tests Added During Audit

| Test File | Added Coverage | Fixes Verified |
|---|---|---|
| `tests/provider.test.ts` | Asserts `formatGeminiSchemaOutline` omits embedded double quotes on single/multi-value enums | `RB-AI-001` |
| `tests/resumes-draft-hook.test.ts` | Asserts `applyDraftReload` resets `blocked=false`, cancels pending timer, clears `error`, clears undo/redo history, and allows `canFlushDraft` on post-conflict edits | `RB-UX-001` |
| `tests/security-and-health.test.ts` | Verifies `Cache-Control: private, no-store` on GET & POST/PATCH/ingest PII endpoints, `413` on >1 MiB `DELETE /api/master-bank`, leading IP parsing from comma-separated `x-vercel-forwarded-for`, CSP directives, `.vercelignore`, `/api/health`, and `/contact` in `sitemap()` | `RB-SEC-001`, `RB-SEC-002`, `RB-SEC-003`, `RB-API-004`, `RB-SEO-001` |
| `tests/portfolio-template.test.ts` | Verifies canonical template markup emits zero nested `<header` elements inside `<article>` | `RB-A11Y-001` |
| `tests/phase2.test.ts` | Verifies `DiffSectionSchema` and `applyDiffDecisionsToContent` support `"volunteer"` / `"publication"`, AND `enforceGroundedTailoring` preserves `profile.social_links` | `RB-AI-002`, `RB-AI-003` |
| `tests/editor-refactor.test.ts` | Verifies `AtsScorePanel` renders `"Adjust formatting in Design tab"` when `onSwitchToDesign` is supplied | `RB-UX-002` |
| `tests/logo-animation.test.ts` | Updated import path after scoping `app/loading.tsx` -> `app/(workspace)/loading.tsx` | `RB-API-001` |
| `tests/e2e/workspace.spec.ts` | Updated stale 8-template selector (`toHaveCount(8)`) to `"Portfolio Classic A4"` + `"Compact Fit"` | `RB-TEST-001` |

## 2. Final Re-Run Command Ledger (`CYCLE_004` — After All Final Edits)

- `npm audit --audit-level=high`: **PASS** (`found 0 vulnerabilities`)
- `npm run typecheck` (`next typegen && tsc --noEmit`): **PASS** (Exit `0`)
- `npm run lint` (`eslint`): **PASS** (Exit `0`)
- `npx vitest run`: **PASS** (`15` test files passed, `88` tests passed, `0` failed, `0` skipped)
- `npm run build`: **PASS** (`30/30` routes)
- `npx playwright test --grep "homepage"`: **PASS** on live production server `:3109` (`1 passed (2.4s)`)
- **Live Dual-Provider AI Checks (`CYCLE_004`, `task-8029`):** Gemini & Groq Ingestion (`2535ms` / `2668ms`) and Adversarial Tailoring (`leaked? false` on both providers) **PASS**
- **Not Executed:** Authenticated specs 2–4 in `tests/e2e/workspace.spec.ts` (requires Docker Postgres + PostgREST + Firebase Auth Emulator bash environment `tests/local/start.sh` and Poppler `pdfinfo`/`pdftotext`; Docker Desktop Linux daemon is stopped locally).
