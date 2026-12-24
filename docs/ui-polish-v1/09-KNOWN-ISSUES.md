# Resume Buddy by SkillBridge — Known Issues, Exclusions & Remaining Verification Gates

**Date:** 2026-12-23  

---

## Remaining Gates & Environment Limitations (Honest Disclosure)

| Area | Classification | Details & Reason |
|---|---|---|
| **WebKit / Safari Rendering** | **NOT TESTED** | Local Playwright cache contains Chromium (`chromium-1243`, `chromium_headless_shell-1243`); WebKit browser binaries are not installed in this Windows environment. |
| **Physical Mobile Devices (iOS Safari / Android Chrome)** | **NOT TESTED** | Verified responsively down to `320px` and `360px` via headless Chromium emulation; real capacitive touch & mobile OS font rendering require physical devices (`qa/phase2/devices.md`). |
| **Google One Tap Live Popup / Federated Google Auth** | **NOT TESTED / BLOCKED (Local)** | Real Google OAuth consent / federated One Tap requires an authorized live origin and human Google account interaction; local suites verify Firebase Email/Password Emulator & mocked Google popup handling cleanly. |
| **Live AI Providers (Gemini / Groq API)** | **NOT EXECUTED (Policy/Budget Gate)** | Per `AGENTS.md` and `GEMINI.md`, zero live paid/metered AI API calls were triggered during this pass. Tailoring/ingestion logic is verified with deterministic fixtures and unit tests. |
| **Live Production Deployment & Supabase Production DB** | **NOT EXECUTED (Owner Gate)** | No commits, deployments, or live production database writes were executed. Local Postgres 16 (`010_performance_indexes.sql`) and `workspace.spec.ts` verified schema/query plans offline. |
| **Screen Reader Speech Output (NVDA / VoiceOver)** | **NOT TESTED** | Automated DOM semantics, ARIA labels, roles, single `<h1>`, contrast, and keyboard `Tab`/`Home`/`End`/`Escape` navigation passed; live audio screen-reader pass not run. |
| **`qa/regression-tests/reality.test.ts:117`** | **PRE-EXISTING FAIL (`5/6`)** | Historical `baseline.failed` vs `old.anomalies` snapshot mismatch preserved untouched inside `qa/` per canonical boundary rules (`AGENTS.md`). |

---

## Unmodified Preservation Guarantees
- **Portfolio Classic PDF & Auto-Fit (`PortfolioClassicTemplate`, `auto-fit.ts`, `pagination.ts`):** Preserved A4 (`210×297mm`) & US Letter geometry, font sizes, margins, section order, and selectable text stream (`904` chars sample 1-page PDF; `7,637` chars / `4` pages stress-test PDF).
- **Approved Surfaces:** `.rb-home-hero-backdrop`, `.rb-home-orbital-ring*`, `.studio-desk-bg`, Liquid Glass navbar pills, and `#34D399` emerald accent remain intact across Light & Dark themes.
