# Resume Buddy by SkillBridge — Independent QA & Verification Workspace (`qa/`)

This directory contains the independent verification framework, synthetic ground-truth dataset, torture test suites, machine-readable evaluation artifacts, defect register, and final quality verdict for **Resume Buddy by SkillBridge (V1 Production Readiness)**.

## Verification Rules & Integrity Policy

1. **Ground truth is defined independently** in `qa/ground-truth/` before evaluating system outputs. Expected values are never tuned backward to match flawed code.
2. **Evidence precedes claims:** Every PASS/FAIL verdict traces to reproducible test output, saved JSON metrics, extracted PDF text, HTTP logs, or captured screenshots under `qa/`.
3. **Real vs. Mocked separation:** Deterministic/mocked AI tests, live API checks (when keys/quota permit), and blocked live-DB/Auth-emulator flows are reported separately—never conflated.
4. **Controlled mutations are strictly temporary:** Any source mutation performed during Section 22 Mutation Testing is reverted immediately and verified clean via `git diff`.
5. **No production impact or PII:** All test inputs use 100% synthetic personas (`Candidate #01`..`#30` and `JD #01`..`#20`) in local/mocked environments.

## Directory Structure

- `qa/feature-inventory.md` — Truthful implementation inventory of every product capability.
- `qa/architecture-audit.md` — End-to-end architecture, state, security, and failure-mode map.
- `qa/ground-truth/` — 30 synthetic candidate profiles, 20 job descriptions, and 100 pre-labeled candidate–JD ground-truth expectations.
- `qa/synthetic-fixtures/` — Synthetic text, malformed PDF/DOCX, Unicode, extreme density, and round-trip fixtures (`SUMMARY-001`..`CERTIFICATION-006`).
- `qa/ai-evaluation/` — AI tailoring accuracy, hallucination, blind candidate ranking, failure-mode resilience, and bounded real-provider check reports.
- `qa/ats-evaluation/` — ATS compatibility (`ATS-001`..`ATS-020`), job matching honesty, and experience timeline (`EXP-001`..`EXP-010`) raw results.
- `qa/persistence/` — Autosave, conflict handling, offline/IDB recovery, clone isolation, quota, auth ownership, and public-share projection reports.
- `qa/pdf-verification/` — Playwright Chromium PDF export verification, `inspectPdfBuffer` text/box/annotation validation, US Letter vs A4 checks, and PDF round-trip field recovery measurements.
- `qa/responsive/` — Multi-viewport (`320x568` to `2560x1440`), zoom (`80%`–`200%`), reduced-motion, Light/Dark, and 10 end-to-end user journey reports.
- `qa/performance/` — Dev/Prod timing, dashboard `0`–`500` scaling metrics, request-waste checks, and build verification.
- `qa/accessibility/` — Keyboard navigation, contrast, ARIA, dialog focus/Escape, and screen-reader structural audit.
- `qa/regression-tests/` — Vitest regression suites (run separately from `tests/` via `--config` or targeted invocations so production suite stays clean and reusable).
- `qa/e2e/` — Playwright verification specs for responsive geometry, journeys, and real Chromium PDF export.
- `qa/screenshots/` — Saved visual verification evidence for desktop, tablet, mobile, zoomed layouts, and defect reproductions.
- `qa/defect-register.md` — Confirmed defects with severity, reproduction steps, expected vs actual, file:line root cause, and fix verification status.
- `qa/final-quality-report.md` — Full 20-section executive report and independent production readiness verdict.
