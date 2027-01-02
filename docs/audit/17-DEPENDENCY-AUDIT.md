# 17 — Dependency & Supply Chain Audit

Run directly against `package-lock.json` via `npm audit --json` on 2026-12-21:
- **Total vulnerabilities:** `0` (`info: 0`, `low: 0`, `moderate: 0`, `high: 0`, `critical: 0`)

Key Production Packages Observed (`package.json`):
- `next`: `^16.4.6`
- `react` / `react-dom`: `19.2.3`
- `firebase`: `^13.4.0`
- `firebase-admin`: `^14.5.1`
- `@supabase/supabase-js`: `^2.120.0`
- `@tanstack/react-query`: `^5.108.9`
- `@google/genai`: `^3.6.1`
- `docx`: `^9.18.0`
- `mammoth`: `^1.13.0`
- `unpdf`: `^2.2.3`
- `yauzl`: `3.4.0` (exact pinned version with bounded streaming extraction check in `src/lib/resume/docx-archive.ts`)
- `zod`: `^4.6.7`
- `framer-motion`: `^12.38.0`

**Check Status:** Clean (`npm audit --json` exit `0`, 0 CVEs reported).
