# Wave 5 — Visual Baseline Audit

**Date:** `2026-12-24`  
**Phase:** `before` (`wave5-screenshots/before/`, `59` PNGs captured, `0` horizontal overflows)  
**Representative Viewports:** `360×800`, `390×844`, `768×1024`, `1366×768`, `1440×900`, `1920×1080` across Light & Dark themes.

## 1. Visual References & Historical Background Audit

Inspected historical references in:
- `docs/visual-review/` (`restored-home-1440-light.jpg`, `restored-dashboard-1440-light.jpg`, `restored-editor-1440-light.jpg`)
- `docs/homepage-redesign-review/` (`after-1440-dark.jpg`)
- `docs/ui-polish-v1/` (`02-UI-AUDIT.md`, `03-DESIGN-SYSTEM.md`)

**Key Background Finding:**
- Public/authenticated landing (`/`) **already retained** `.rb-home-hero-backdrop` and both `.rb-home-orbital-ring` / `.rb-home-orbital-ring-accent` layers (`hasBackdrop: true`, `ringCount: 2` in `before/report.json`).
- **Templates (`/preview`) LOST `.studio-desk-bg`:** `SampleResumePage.tsx:261-263` rendered on flat cold `#F7F8FA` instead of the approved warm dotted studio desk canvas (`studioDesk: false` in `before/report.json`).
- **Authentication (`/sign-in`):** Pure flat canvas without the subtle brand radial backdrop wash behind the card.
- **Note on legacy purple (`#7f13ec`):** Found in `TemplateSelector.tsx:34`, `ResumeThumbnail.tsx:49/68/79`, `LayoutControlsPanel.tsx:53`, and `ResumeDashboard.tsx:103` — ALL inside resume document accent presets/fallbacks matching the owner's Portfolio System template. Intentionally **left untouched** to preserve user resume template separation.

## 2. Screen-by-Screen Findings (`before/`)

| Route / Screen | Observed Issue in `before/` | Priority | Wave 5 Resolution |
|---|---|---|---|
| Public & Auth Landing (`/`) | Backdrop + 2 orbital rings intact; `OnboardingStoryBeat.tsx:294` used `transition-all` | P2 | Preserved backgrounds 100%; replaced `transition-all` with explicit properties |
| Sign In / Sign Up / Reset (`/sign-in`) | `SIGNIN-SSR-01` duplicate `<div hidden id="S:0">` markup via `(workspace)/loading.tsx` streaming wrapper; flat canvas behind card | P1 | Moved to `src/app/(auth)/sign-in/page.tsx` (`W5-00-A`); added subtle print-hidden `.rb-home-hero-backdrop` wash |
| My Resumes (`/dashboard`) | Permanent green border on `Base` card; redundant `Draft` badge beside `Published`; uneven badge rows when Card #2 had role subtitle; tall dashed `"Start a targeted draft"` card clipping at `900px` | P1 | Neutral default border, dropped redundant `Draft` when `published`, aligned header block `sm:min-h-[2.625rem]`, tightened CTA card `min-h-[280px] p-5` |
| Career Profile (`/profile`) | Heavy uppercase sidebar headers (`PERSONAL`, `CAREER`, `ADDITIONAL`); detached `Next section` divider floating in empty canvas below card | P1 | Sentence-case labels (`Personal`, `Career`, `Additional`); framed `ProfileSectionPagination` rounded bar aligned edge-to-edge |
| Templates (`/preview`) | Missing `.studio-desk-bg` (`#F7F8FA` flat); nested `rounded-full` inside rounded-full toolbar; hardcoded light hexes & inset green shadow (`ManualLayoutControls.tsx:119`); `rounded-full` CTA button | P1 | Restored `.studio-desk-bg`; un-nested `FitModeSelector` to `rounded-xl`/`rounded-lg`; semantic tokens across toolbar/controls; `rounded-xl` CTA |
| Resume Studio (`/resumes/[id]`) | Edit view strong; `AtsScorePanel.tsx:346` & `LayoutControlsPanel.tsx:223` used `transition-all` | P2 | Replaced `transition-all` with explicit `[width,background-color]` transitions |
| AI Edits (`?view=suggestions`) | Unguarded `.trim()` and `.length` crashed Error Boundary when legacy/malformed `diff_items` lacked fields (`before/report.json`: `TypeError`) | P1 | Added defensive guards for `original_text`, `suggested_text`, `edited_text`, and `matched_keywords` in `DiffStudioPanel.tsx` |
| Account Settings (`/settings`) | Uppercase `"CONNECTED SIGN-IN METHODS"` eyebrow; duplicate description sentence in `PublishedLinksSettings.tsx` | P2 | Sentence-case `"Connected sign-in methods"`; show count line only when loaded |
| Account Dropdown | Already resolved blank-`displayName` duplicate email (`Member account` / email) | Verified | Preserved intact |
| Error / 404 (`/nonexistent-w5-route`) | Clean branded 404 page with Home & Preview CTAs | Verified | Preserved intact |
