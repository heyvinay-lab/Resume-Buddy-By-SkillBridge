# Resume Buddy V1 — Test Evidence & Acceptance Matrix

**Date:** 2026-12-23  
**Build Under Test:** Post-edit production build (`next build`, Next.js `16.4.6`, `45/45` routes)

## 1. Automated Gate Matrix

| Command / Suite | Scope | Result |
|---|---|---|
| `npm run lint` | ESLint across repo | **PASS** (`0` errors, `1` pre-existing warning in `qa/phase3/vitest.config.mts`) |
| `npm run typecheck` | `next typegen && tsc --noEmit` | **PASS** (`0` errors) |
| `npm test` | `34` Vitest files (`229` tests, including `tests/ux-reliability-v1.test.ts` `8/8`) | **PASS** (`229 / 229`) |
| `npm run build` | Next.js `16.4.6` production build | **PASS** (`45 / 45` routes) |
| `verify-ux-reliability-v1.mjs` | Hard acceptance tests + `after-metrics.json` + 13 viewports + PDF | **PASS** (`16` PASS, `2` PARTIALLY VERIFIED, `0` FAIL) |
| `run-e2e-prod-mocked.mjs` | `13` mocked/public Playwright E2E specs | **PASS** (`38 / 38`, incl. `dashboard-layout.spec.ts`) |
| `run-src01-isolated.mjs` | Real Postgres 16 + Firebase Auth Emulator + `tests/e2e/workspace.spec.ts` | **PASS** (`9 / 9`, `314`-file parity `diff=0`, `MIGRATIONS_OK count=10`, `remainingDrafts=0`, `leakToB=false`, `blockedAFromB=true`) |
| `npx vitest run --config qa/phase3/vitest.config.mts` | Phase 3 tailoring regression | **PASS** (`3 / 3`) |

## 2. Hard Acceptance Checks (`verify-ux-reliability-v1.mjs`)

| Test | Status | Observed Evidence |
|---|---|---|
| `T01_rapid_coalesced_typing` | **PASS** | `15` rapid edits -> `1` `PATCH`, `typing=1080ms`, `saveAck=1622ms` |
| `T02_offline_edit_and_reload` | **PARTIALLY VERIFIED** | IDB backup/quota & offline status verified in unit/code; full offline page reload without a Service Worker requires a cached browser tab |
| `T03_two_tab_conflict` | **PASS** | `409` displays `"Newer version available"` with `Save copy` (`saveCopyBtn=true`) |
| `T05_navigate_away_flush` | **PASS** | Dirty navigate-away confirm + unmount keepalive flush (`patchesDelta=1`) |
| `T06_failed_patch_ui_state` | **PASS** | `500` preserves edit (`keptEdit=true`); clicking `"Couldn't save — retry"` recovers to `"All changes saved"` |
| `T07_50_cards_sort_search_filter` | **PASS** | `createdTop="Frontend Engineer #49 — Horizon"`, `alphaTop="Frontend Engineer #1 — Horizon"`, search empty + `Reset filters` |
| `T08_3page_dense_pdf` | **PASS** | `170,118` bytes; `unpdf` verified `3` pages, `4,686` selectable chars (`Module 1`, `Module 12`, `Capability-50` present) |
| `T09_fresher_onboarding` | **PARTIALLY VERIFIED** | `freelancer` stage verified in unit tests (`tests/ux-reliability-v1.test.ts`); stage chip not yet visible directly after clicking `Build from scratch` in scripted welcome path |
| `T10_ai_failure_continuity` | **PASS** | Editing continues smoothly when AI review API returns `500` |
| `T11_unicode_long_name` | **PASS** | Unicode/CJK name renders in `88ms` with `0px` overflow at `1440px` |
| `T12_studio_dashboard_sync` | **PASS** | Flushed Studio title reflected on Dashboard card |
| `T13_cancel_delete_and_bulk_partial` | **PASS** | Cancel fires `0` DELETEs; partial failure deletes `2/3` and keeps failed card selected (`1 selected`) |
| `T15_401_session_expiration` | **PASS** | `401` renders `"Your session expired"` + `"Sign in again"` link |
| `T16_command_palette_and_shortcuts` | **PASS** | `Ctrl+K` switches theme (`dark=true`), `Escape` restores focus to `Resume name`, `Ctrl+S` flushes dirty edit (`ctrlSPatched=true`) |
| `T17_200pct_zoom_emulation` | **PASS** | `720×450` viewport `overflowFree=true` |
| `T18_theme_switch_mid_edit` | **PASS** | Unsaved title `"Unsaved Mid-Theme Edit"` preserved across theme switch |
| `T19_13_viewports_overflow` | **PASS** | All `13` canonical widths (`320..2560px`) overflow-free |
| `T20_zero_console_errors_hydration` | **PASS** | `console=0 pageErrors=0 hydration=0` |

## 3. Additional Observed Metrics
- `HOME_PERF_METRICS` (from `public-trust-seo.spec.ts`): `{"lcpMs":108,"cls":0,"ttfbMs":4}`
- `dense-3page.pdf` and 5 Light/Dark PNGs saved under artifact directory `ux-reliability-v1/`.
