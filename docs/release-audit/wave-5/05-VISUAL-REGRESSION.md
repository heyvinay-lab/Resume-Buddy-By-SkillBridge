# Wave 5 — Visual Regression Evidence & Before/After Record

**Date:** `2026-12-24`  
**Screenshots Root:** `C:\Users\vinay\.gemini\antigravity\brain\0723d7f8-49f4-40d5-8a98-7983b3a41668\wave5-screenshots\` (`before/`: `59` PNGs, `after/`: `61` PNGs incl. `13-studio-ai-fixed-1440-{light,dark}.png`).

## 1. Documented Visual Changes

| Change | Original Issue (`before/`) | Correction Applied | After Evidence (`after/`) | Verified Behavior | Remaining Limit |
|---|---|---|---|---|---|
| Templates (`/preview`) Studio Desk & Toolbar | `11-templates-auth-1440-light.png` showed flat `#F7F8FA` background (`studioDesk: false`), nested `rounded-full` pill inside toolbar, hardcoded hexes, inset green shadow, `rounded-full` CTA | Restored `.studio-desk-bg` in `SampleResumePage.tsx`, changed `FitModeSelector` to `rounded-xl`/`rounded-lg` + semantic tokens, removed inset shadow in `ManualLayoutControls.tsx`, standardized `TemplateWorkspaceHeader.tsx` dividers/CTA | `11-templates-auth-1440-{light,dark}.png`, `resp-preview-360-light.png` (`studioDesk: true`) | Print reset keeps pure white A4 sheet; `pdf-export.spec.ts` `3/3`, `preview-redesign.spec.ts` `2/2`, `0` overflow across 18 viewports | Secondary subcomponents in `src/components/preview/` still contain minor dark-mode-safe hex literals (non-breaking; optional cleanup) |
| Dashboard (`/dashboard`) Card Alignment & Badges | `07-dashboard-populated-1440-{light,dark}.png` showed permanent emerald border on `Base`, redundant `Draft` beside `Published`, uneven badge vertical offset when Card #2 had a role subtitle, and tall orphan Row-2 CTA card | Neutral default border, omitted redundant `Draft` badge on `Published` cards, added `sm:min-h-[2.625rem]` on header block, tightened CTA card (`min-h-[280px] p-5 gap-3`) | `07-dashboard-populated-1440-{light,dark}.png`, `resp-dashboard-360-light.png` | `dashboard-layout.spec.ts` `3/3`, `merged-published-resumes.spec.ts` `3/3`, both CTA buttons visible above fold at `1440×900` | `Published` filter tab scrolls inside filter bar at `360px` (not page overflow) |
| Career Profile (`/profile`) Labels & Footer | `10-profile-1440-light.png` showed ALL-CAPS sidebar labels and detached divider line below card | Softened labels to `Personal`/`Career`/`Additional` (`profile-sections.ts`); wrapped `ProfileSectionPagination` in framed rounded bar matching card width | `10-profile-1440-light.png`, `resp-profile-360-light.png` | `profile-redesign.test.ts` updated & passing; `profile-redesign.spec.ts` `2/2` | Physical mobile keyboard scrolling not tested |
| Auth (`/sign-in`) Ambient Wash & SSR Fix | `03-signin-1440-light.png` was flat canvas; `/sign-in?reason=expired` suffered `SIGNIN-SSR-01` duplicate `<div hidden id="S:0">` | Moved route to `src/app/(auth)/sign-in/page.tsx` (`W5-00-A`); added print-hidden `.rb-home-hero-backdrop` behind centered card | `03-signin-1440-dark.png`, `03-signin-1440-light.png` | `B:0`/`S:0` removed; `0` duplicates across `10` rapid navigations; `auth-redesign.spec.ts` `4/4` | Subtle glow tuned low intentionally so form contrast stays paramount |
| Account Settings (`/settings`) | `16-settings-1440-light.png` showed uppercase `"CONNECTED SIGN-IN METHODS"` and duplicate description sentence | Sentence-case `"Connected sign-in methods"` and single-line count display when loaded | `16-settings-1440-light.png` | `settings-redesign.spec.ts` `6/6`; zero `401` console errors when `/api/account` mocked | None |
| AI Edits (`?view=suggestions`) Resilience | `13-studio-ai-1440-light.png` crashed into Error Boundary when legacy/malformed `diff_items` lacked `original_text`/`suggested_text`/`matched_keywords` | Added defensive string/array guards in `DiffStudioPanel.tsx` | `13-studio-ai-fixed-1440-{light,dark}.png` | Word-level diff renders cleanly with `aiEditsOk: true` and ultra-long title/email truncation | None |
| Motion Hygiene | `transition-all` in `OnboardingStoryBeat.tsx`, `AtsScorePanel.tsx`, `LayoutControlsPanel.tsx` | Replaced with explicit `transition-[width,background-color]` and `--ease-out` | Code + unit/E2E gates | `prefers-reduced-motion` preserved globally | Detailed frame-by-frame CPU profiling belongs to Wave 7 |

## 2. Final Verification Gates Summary
- `npm run lint`: **`PASS`** (`0` errors, `1` pre-existing warning in `qa/phase3/vitest.config.mts`)
- `npm run typecheck`: **`PASS`** (`0` errors)
- `npm test`: **`PASS`** (`37/37` files, `246/246` tests)
- `npm run build`: **`PASS`** (`45/45` routes)
- `qa/vitest.qa.config.mts`: **`PASS`** (`7/7` files, `56` passed, `1` skipped)
- `qa/phase3/vitest.config.mts`: **`PASS`** (`1/1` file, `3/3` tests)
- `verify-w5-18vp.mjs`: **`PASS`** (`216/216` viewport checks, `0` overflows, `5/5` simulated `200%` zoom, `aiEditsOk: true`)
- `verify-w5-00c-pdf.mjs`: **`PASS`** (`14/14` strengthened PDF assertions across both conflict resolution branches)
- `run-e2e-prod-mocked.mjs` (14 specs / 39 tests): **`38` passed, `1` flaky** (`help-redesign.spec.ts:208` Back timing race — passed **`5/5`** on immediate root re-run `task-18871`; `auth-redesign.spec.ts` **`4/4`**!)
- Wave 4 regression (`verify-wave4-acceptance.mjs`, `SKIP_T01=1`): **`28/29 PASS`, `1/29 PARTIALLY VERIFIED` (`W4-T04`), `0 FAIL`** (`W4-T20`: `47.65 ms`, `101 B`; `W4-T01` retained from Wave 4: `214` keys -> `17` PATCHes, `p95=28.44 ms`, `84 B` avg).
