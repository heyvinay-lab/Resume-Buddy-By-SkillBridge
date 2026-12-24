# Wave 5 — Remaining Issues, Limitations & Approval Requests

**Date:** `2026-12-24`  
**Release Gate:** **`HOLD`**

| ID | Status | Details & Next Action |
|---|---|---|
| `HELP-BACK-FLAKE-01` | `PARTIALLY VERIFIED` (flaky E2E) | In the 39-test batch (`task-18858`), `help-redesign.spec.ts:208` clicked `Back` on `/help?from=https://evil.example/steal` and navigated to `/` instead of `/dashboard` before auth hydration settled; immediate root re-run (`task-18871`) passed **`5/5`** (`21.9s`). Investigate auth-aware fallback timing on `/help` in Wave 6/7. |
| `SAVECOPY-TAILOR-META` | `DEFERRED` (contract approval needed) | `buildConflictCopyPayload()` (`W5-00-B`) now preserves `spacing_mode`, `layout`, `section_order`, `hidden_sections`, `qr_target_url`, and content while stripping identity/publication/stale `analysis_snapshot`. Preserving `job_title`, `job_description`, `kind: "tailored"`, and `analysis_source` on a conflict-copy with local unsaved edits requires an additive optional schema change on `POST /api/resumes` (`ResumeCreateSchema` `kind: "manual"` or `override_document` on `kind: "duplicate"`). Requires owner approval per `01_FREEZE.md`. |
| `PREVIEW-HEX-RESIDUAL` | `DEFERRED` (low) | Several subcomponents in `src/components/preview/` (`PreviewStatusFeedback.tsx`, `ZoomControls.tsx`, `DownloadMenu.tsx`, `PaperSizeSelector.tsx`, `GrayscaleToggle.tsx`, `MobilePreviewSettings.tsx`, `TemplateSelector.tsx`) still carry Light/Dark-safe hex literals (`#171717`, `#64748B`, `#E5E7EB`). Core `/preview` canvas, toolbar dividers, `FitModeSelector`, and `ManualLayoutControls` are now tokenized. Clean up incrementally when touching those files. |
| `DASH-FILTER-SCROLL-360` | `PARTIALLY VERIFIED` (minor) | At `360px`, the `Published` pill sits at the right scroll edge inside the horizontal `Filter resumes` bar (`scrollWidth === 360px`, zero page overflow). Optional compacting in future polish pass. |
| `W4-T04` (Cold Offline Reload) | `PARTIALLY VERIFIED` | Fails intentionally under approved Wave 4 **Option A** (no Service Worker offline shell). |
| `AI-02` (Live Gemini/Groq) | `BLOCKED` | Zero live AI requests executed; requires owner budget & authorization. |
| `DB-010` Prod Index Migration | `BLOCKED` | Production rollout of `010_performance_indexes.sql` not approved. |
| Cross-Browser / Physical Devices / Screen Readers | `NOT TESTED` / `BLOCKED` | Only Chromium `1243` executed; Firefox, WebKit/Safari, physical Android/iOS hardware, staging Google One Tap (`qa/phase2/devices.md`), NVDA/VoiceOver/TalkBack, and Linux Poppler CI remain unrun. |
| Waves 6–10 | `DEFERRED` | Explicitly NOT started; await owner authorization. |
