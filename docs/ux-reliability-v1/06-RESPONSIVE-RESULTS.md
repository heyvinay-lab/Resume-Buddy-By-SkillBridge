# Resume Buddy V1 — Responsive & Visual Verification Results

**Date:** 2026-12-23  
**Browser:** Headless Chromium via Playwright (`next start` on `127.0.0.1:3118`)

## 1. 13-Viewport Horizontal Overflow Matrix (`/dashboard`)
Tested widths: `320, 360, 375, 390, 412, 430, 768, 1024, 1280, 1366, 1440, 1920, 2560 px`.
- **Result:** **PASS** (`T19_13_viewports_overflow` — all 13 viewports satisfied `document.documentElement.scrollWidth <= window.innerWidth + 1`).
- **200% Zoom Emulation (`720×450`):** **PASS** (`T17_200pct_zoom_emulation` — `overflowFree=true`).

## 2. Visual Screenshot Inspection (`ux-reliability-v1/`)
All 5 screenshots captured during `verify-ux-reliability-v1.mjs` were opened and visually inspected:
- `dashboard-1440-light.png`: Crisp Liquid Glass floating pill navbar, `#34D399` active accents, single-row `My Resumes` + filter pills + search + sort + `Select resumes` icon button, preserving the above-the-fold 3-column card grid (`y <= 190px`, verified by `dashboard-layout.spec.ts`), zero clipping.
- `dashboard-390-light.png` & `dashboard-390-dark.png`: Mobile header, search/sort/`Select resumes` row, card preview fades, and `>= 44px` action buttons look balanced in both Light (`#F7F6F2`) and Dark (`#0B0B0F`). *Observations:* (1) Inside the horizontal-scroll `Filter resumes` pill bar at `390px`, the `Published 1` badge sits near the right scroll edge (intended inner horizontal scroll, zero document overflow); (2) next to `Sort: Last edited` and the `44px` `Select resumes` button, the search placeholder `"Find a resume"` slightly truncates to `"Find a resum"`.
- `studio-1440-light.png` & `studio-1440-dark.png`: Preserved dotted studio desk backdrop, single-row `Edit | Design | AI Edits | ATS 95/100` tabs, clean precision status indicator (`All changes saved` in Light, `Saved on this device` + `Save now` in Dark mid-edit), and crisp A4 `PortfolioClassicTemplate` sheet.

## 3. Not Tested Environments
- Physical iOS Safari / Android Chrome hardware and WebKit engine remain **NOT TESTED** in this Windows environment.
