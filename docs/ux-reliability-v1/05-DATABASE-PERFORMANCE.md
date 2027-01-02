# Resume Buddy V1 — Database & Frontend Performance Results

**Date:** 2026-12-23  
**Artifacts:** [`baseline-metrics.json`](baseline-metrics.json) vs [`after-metrics.json`](after-metrics.json)

## 1. Before / After Telemetry Comparison

| Metric | Baseline (`baseline-metrics.json`) | After (`after-metrics.json`) | Notes |
|---|---|---|---|
| 50-card full `/api/resumes` payload | `91,073` B | `90,883` B | Synthetic fixture parity (slightly different timestamps/flags) |
| 50-card `?view=summary` payload | `38,823` B | `38,932` B | **`57.2%`–`57.4%` payload reduction** |
| Warm navigation `GET /api/master-bank` | `1` | `1` | Zero duplicate Master Bank fetches |
| Warm navigation `GET /api/resumes` | `1` (single Dashboard -> Profile -> Dashboard pass) | `15` (full-script total)* | *Methodology note: `after-metrics.json` counts 13 full-page reloads inside `T19` (`320..2560px`) + sign-in + post-offline reload |
| Dashboard load from Sign-in (ms) | `643` ms | `636` ms | Single unaveraged local run (`next start`) — faster than baseline even with `Select resumes` header control |
| 15 rapid title edits duration | `1,118` ms | `1,080` ms | Consistent responsive input latency |
| Coalesced `PATCH` requests (15 rapid edits) | `1` | `1` | Verified in `T01` |
| End-to-end autosave ack after burst | Not recorded in baseline | `1,622` ms | Includes `1600ms` wait + UI `"All changes saved"` check |
| Live preview update latency (Unicode name) | Not recorded in baseline | `88` ms | Keystroke -> rendered resume DOM (`T11`) |

## 2. Implemented Optimizations
- **Debouncing:** `src/hooks/useDebouncedValue.ts` debounces Dashboard search filtering (`220ms`); `AtsScorePanel.tsx` debounces job-description match recalculation (`500ms`, clearing immediately when blank).
- **Memoization:** `ResumeThumbnail.tsx` is wrapped in `React.memo` using a lightweight CSS mini-sheet (`LightweightResumeThumbnail`) instead of mounting 50 `ResizeObserver` font-fit loops.
- **Lazy Code Splitting:** `CommandPalette.tsx` dynamically imports `CommandPaletteDialog.tsx` (`ssr: false`) only after first `Ctrl/Cmd+K`.
- **Database Indexes:** Isolated Postgres 16 `run-src01-isolated.mjs` run confirmed Index Scans on `tailored_resumes_user_updated_idx` (`0.071 ms`) and `resume_publications_published_resume_idx` (`0.023 ms`); the script's 3rd ad-hoc `EXPLAIN` query errored on `column "user_id" does not exist` in `resume_publications` (test-script query typo). Production migration status remains owner-gated.
- **No Unnecessary Re-renders:** `ResumeDashboard.tsx` memoizes `owned`, `ownedIdSet`, `activeSelectedIds`, `activeSelectedSet`, `selectedBulkResumes`, `cardMetrics`, and `displayed`.
