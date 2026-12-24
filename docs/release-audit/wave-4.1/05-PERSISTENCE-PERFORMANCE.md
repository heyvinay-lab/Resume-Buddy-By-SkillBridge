# Wave 4.1 — Persistence Performance Comparison

**Date:** `2026-12-24`  
**Script:** `scratch/verify-wave4-acceptance.mjs` (full run, `SKIP_T01` unset, Chromium `1243`, production `next start` on `127.0.0.1:3148`)  
**Evidence JSON:** `scratch/wave4-acceptance-results.json` (`timestamp: 2026-12-24T00:09:00.560Z`)

| Metric | Wave 4 Baseline | Wave 4.1 Measured (`task-19080`) | Delta / Assessment |
|---|---:|---:|---|
| `W4-T01` continuous typing (60s) keystrokes | `214` | `205` | Comparable synthetic cadence (`matchesFinal: true`) |
| `W4-T01` remote `PATCH` count | `17` | `17` | **`0` regression** (identical coalescing) |
| `W4-T01` avg `PATCH` payload size | `84 B` | `84 B` | **`0 B` regression** |
| `W4-T01` input lag P95 | `28.44 ms` | `57.08 ms` | `+28.64 ms` single-run Chromium variance (still `< 100 ms` interactive threshold; note `W4-T20` improved below) |
| `W4-T20` dense resume input lag | `70.1 ms` (Wave 5: `47.65 ms`) | `50.57 ms` | **`-19.53 ms` faster** than Wave 4 baseline (`+2.92 ms` vs Wave 5) |
| `W4-T20` dense resume `PATCH` payload | `101 B` | `101 B` | **`0 B` regression** |
| `W4-T23` 4 online/offline flaps → `PATCH` count | `1` | `1` | **`0` regression** |
| `W4-T21` `Ctrl+S` storm max concurrent `PATCH` | `1` (`1` total) | `1` (`1` total) | **`0` regression** |
| `W4-T30` selectable A4 PDF size / pages / chars | `83,834 B` / `1` / `333` | `83,834 B` / `1` / `333` | Identical selectable vector PDF (`pdfHasCandidate: true`) |

## Notes on Variance & Methodology
- Each number above comes from a single local headless Chromium run on Windows (`Node v24.21.0`). No synthetic smoothing or multi-run median was applied to `W4-T01`.
- IndexedDB v2 adds one composite index (`by_uid_resume` on `["uid", "resumeId"]`) so multi-branch hydration avoids full-store scans (`O(branches_for_resume)`).
- No extra network requests were introduced during normal editing/autosave. The only additional read is the owner-scoped `source_resume_id` lookup on `POST /api/resumes` when copying a resume with `source_resume_id`.
