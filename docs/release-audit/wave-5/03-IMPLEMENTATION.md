# Wave 5 — Implementation & Previous Wave Closures

**Date:** `2026-12-24`  
**Release Gate:** **`HOLD`** (Zero Waves 6–10 edits, zero live AI, zero prod DB migrations, zero commits/deploys).

## 1. Previous Wave Closures (`W5-00-A`..`W5-00-C`)

| ID | Status | Root Cause & Fix | Verification Evidence |
|---|---|---|---|
| `W5-00-A` (`SIGNIN-SSR-01`) | `PASS` | `src/app/(workspace)/sign-in/page.tsx` inherited `src/app/(workspace)/loading.tsx`'s automatic `<Suspense>` streaming fallback (`<template id="B:0">` + `<div hidden id="S:0">` + `$RC("B:0","S:0")`), leaving duplicate `<p>Sign in again to continue.</p>` and disabled `<input name="email">` during rapid transitions. Moved `/sign-in` to `src/app/(auth)/sign-in/page.tsx` with `src/app/(auth)/layout.tsx` (`robots: { index: false, follow: false }`, no `loading.tsx`). | `diag-signin-ssr.mjs`: `B:0`, `S:0`, `$RC(` gone from HTML; `0` duplicates across `10` rapid navigations. `auth-redesign.spec.ts`: **`4/4` PASS**. |
| `W5-00-B` (`SAVECOPY-META-01`) | `PASS` (existing contract) | Extracted `buildConflictCopyPayload()` in `src/lib/resume/draft-controller.ts` and wired it into `ResumeStudio.tsx` `saveCopy()`. Preserves `template_id`, `spacing_mode`, `layout` (`paper_size`, `section_order`, `hidden_sections`, `font`, etc.), `qr_target_url`, and resume content; strips `id`, `user_id`, `published`, `publication_mode`, and stale `analysis_snapshot`. | `tests/wave5-closures.test.ts` (`1/1`) validates cleanly against `ResumeCreateSchema`. Tailoring metadata (`job_title`, `job_description`, `kind: "tailored"`, `analysis_source`) **requires owner approval** for an additive optional schema change on `POST /api/resumes`. |
| `W5-00-C` (Strengthened PDF) | `PASS` | `scratch/verify-w5-00c-pdf.mjs` tests **both** conflict-resolution branches (`Keep latest saved version` and `Save my changes as a copy`) and extracts selectable A4 PDF text via `unpdf`. | **`14/14` assertions PASS**: `w5-pdf-keep-server.pdf` (`121,672 B`, `560` chars, `1` page) and `w5-pdf-save-copy.pdf` (`121,911 B`, `555` chars, `1` page) verify candidate name, first/final entries + bullets + education, selected winner marker, and absence of rejected conflict version. |

## 2. Modified & Created Files

### Source (`src/`)
- `src/app/(auth)/layout.tsx` (new), `src/app/(auth)/sign-in/page.tsx` (moved from `src/app/(workspace)/sign-in/page.tsx`)
- `src/lib/resume/draft-controller.ts` (`buildConflictCopyPayload`)
- `src/components/resumes/ResumeStudio.tsx` (`saveCopy` wired to `buildConflictCopyPayload`)
- `src/components/preview/SampleResumePage.tsx` (restored `.studio-desk-bg`)
- `src/components/preview/FitModeSelector.tsx` (un-nested toolbar segment + semantic tokens)
- `src/components/preview/ManualLayoutControls.tsx` (semantic tokens, removed inset green shadow)
- `src/components/preview/TemplateWorkspaceHeader.tsx` (semantic tokens + `rounded-xl` CTA)
- `src/components/resumes/ResumeDashboard.tsx` (neutral `Base` border, removed redundant `Draft` on `Published`, aligned badge baseline, tightened CTA card)
- `src/components/profile/profile-sections.ts` (sentence-case labels)
- `src/components/profile/ProfileSectionPagination.tsx` (framed card footer bar)
- `src/components/auth/AuthGateView.tsx` (subtle `.rb-home-hero-backdrop` wash, print-hidden)
- `src/components/settings/AccountIdentityCard.tsx` (sentence-case heading)
- `src/components/settings/PublishedLinksSettings.tsx` (removed duplicate description line)
- `src/components/resumes/DiffStudioPanel.tsx` (defensive guards for missing `original_text`, `suggested_text`, `edited_text`, `matched_keywords`)
- `src/components/onboarding/OnboardingStoryBeat.tsx` (explicit transition properties)
- `src/components/resumes/AtsScorePanel.tsx` (explicit transition properties)
- `src/components/resumes/LayoutControlsPanel.tsx` (explicit transition properties)

### Tests (`tests/`)
- `tests/wave5-closures.test.ts` (new, `1/1`)
- `tests/profile-redesign.test.ts` (updated expected group headings to sentence case)
