# UI Polish V1 — Baseline Measurements & Visual Reference

**Captured:** 2026-12-23 (`next start` production server `:3116`, headless Chromium, unthrottled Windows 11 laptop CPU)  
**Screenshots Directory:** [`screenshots/before/`](./screenshots/before/)  
**Raw Telemetry:** [`screenshots/before/report.json`](./screenshots/before/report.json)

---

## 1. Existing Verification Baseline (Before UI Polish V1 Edits)

- `npm run lint`: PASS (`0` errors, `1` pre-existing warning in `qa/phase3/vitest.config.mts`).
- `npm run typecheck`: PASS (`next typegen && tsc --noEmit`).
- `npm test`: PASS (`33` test files, `220/220` tests).
- `npm run build`: PASS (`45/45` static + dynamic routes).
- Isolated E2E (`workspace.spec.ts` on Postgres 16 + Firebase Auth Emulator): PASS (`9/9`).
- Mocked/Public E2E (`run-e2e-prod-mocked.mjs` across 13 suites): PASS (`38/38`).

---

## 2. Visual & Interactive Telemetry Before Edits

| Metric | Observed Baseline | Notes |
|---|---|---|
| Console / Page Errors | `0 / 0` | Clean across `/` + `/sign-in` + `/preview` + `/dashboard` + `/profile` + `/resumes/[id]` |
| Horizontal Overflow (`17` viewports `320..2560px`) | `0` overflows | `scrollWidth === innerWidth` across tested breakpoints |
| Undersized Mobile Controls (`< 640px`, `< 42px` tall) | `208` instances across `8` mobile widths (`26` per `/dashboard` viewport) | Triggered by mobile `BrandIdentity` (`h-10`), `DashboardHeader` filters (`h-10`), and card footer `Edit`/`PDF`/`...` buttons (`h-8`) |
| Theme Switch Frame Timing (`/`, Light -> Dark) | `56 FPS` (`avg 17.9ms`, `max 50.0ms`, `2 > 24ms`, `1 > 41.7ms`) | Includes root `.rb-home-scope` transition & `LandingAccess` repaint |
| Dashboard Filter Tab Timing | `60 FPS` (`avg 16.7ms`, `max 16.8ms`, `0 > 24ms`) | — |
| Account Dropdown Open Timing | `59 FPS` (`avg 17.1ms`, `max 33.2ms`, `1 > 24ms`) | — |
| Profile Sidebar Section Switch | `60 FPS` (`avg 16.7ms`, `max 17.2ms`, `0 > 24ms`) | — |
| Preview Zoom Interaction | `60 FPS` (`avg 16.7ms`, `max 17.1ms`, `0 > 24ms`) | — |
| Public `/` Lab Performance (Median of 3 runs) | `LCP: 272 ms`, `CLS: 0` | Localhost production build (`224ms, 276ms, 272ms`) — laboratory measurement only |
| WCAG Computed Text Contrast Failures (`/` Light, `/` Dark, `/dashboard`) | `0 / 0 / 0` | All visible non-resume UI elements met `>= 4.5:1` / `>= 3.0:1` |
| Sample `/preview` A4 Print PDF Check (`unpdf`) | `1` page, `904` selectable chars (`ALEX MORGAN` present) | Must remain identical after UI changes |

---

## 3. Confirmed Pre-Edit Visual Defects Captured in Screenshots

1. `05-dashboard-populated-1440-light.png` & `09-account-dropdown-1440-light.png`:
   - `HomeThemeSwitcher` floating pill (`Sun / Moon`) renders in the bottom-right corner on authenticated `/dashboard`, `/profile`, and `/resumes/*`/signed-in `/preview` pages even though `AccountMenu` already provides `Light / Dark / System` under `APPEARANCE`.
   - `AccountMenu` prints `temp@example.test` identically twice when `displayName` is empty.
   - `DashboardHeader` shows `"Welcome back"`; Card 1 renders `Main Resume (Base)` + `Base` badge + ambiguous `97/100 ATS` label; creation card repeats `"Tailor for a New Job"` in heading & button alongside `"New Resume"` and `"Use Career Profile"`.
2. `06-career-profile-1366-light.png`:
   - Sidebar loses sticky alignment at `768px` viewport height (`min-height: 820px` media query), while `Professional Summary ->` pagination sits detached in empty space below the card.
3. `08-templates-preview-1440-light.png`:
   - Toolbar shows an unlabeled green checkmark icon between `Manual` and `A4`; primary `Use this template` pill carries a green drop-shadow glow; excessive pill-in-pill nesting.
4. `02-signin-1366-light.png` / user upload:
   - `"Privacy Policy."` breaks across lines leaving `"Policy."` orphaned on the final line.
