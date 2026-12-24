# Resume Buddy by SkillBridge — Defensive Engineering Audit Index

**Branch:** `audit/resume-buddy-quality-hardening` (from `feat/homepage-redesign`, commit `f4fdbb2`)  
**Methodology:** LeoArc `01 FREEZE -> 02 REFERENCE -> 03 MEMORY -> 04 PLAN -> 05 TESTING -> 06 QUALITY` + Red Lawyer Defect Challenge  
**Persistent Project Memory:** [docs/memory/PROJECT-CONTEXT.md](../memory/PROJECT-CONTEXT.md)

## Document Map

| File | Scope |
|---|---|
| [00-SKILL-REGISTRY.md](./00-SKILL-REGISTRY.md) | Skill discovery across workspace & global skills (`SKILL.md` read log + gaps) |
| [01-SYSTEM-INVENTORY.md](./01-SYSTEM-INVENTORY.md) | Verified routes, API endpoints, DB migrations, components, and libraries |
| [02-BASELINE.md](./02-BASELINE.md) | Pre-fix measurements (`typecheck`, `lint`, `vitest`, `build`, `npm audit`, Playwright, CWV) |
| [03-AUDIT-PLAN.md](./03-AUDIT-PLAN.md) | Multi-domain audit strategy, Red Lawyer gates, and safety rules |
| [04-SECURITY-CONTROLS.md](./04-SECURITY-CONTROLS.md) | CSP, headers, secret containment, quota HMAC, URL/ZIP bounds |
| [05-AUTH-AND-ACCESS-MATRIX.md](./05-AUTH-AND-ACCESS-MATRIX.md) | Firebase token checks, guest removal, retired account handling, ownership scoping |
| [06-DATABASE-AND-RLS-AUDIT.md](./06-DATABASE-AND-RLS-AUDIT.md) | Supabase migrations `001`–`010`, deny-all RLS, RPC `search_path` & grants |
| [07-API-AND-INPUT-VALIDATION.md](./07-API-AND-INPUT-VALIDATION.md) | All 12 API route handlers, body limits, Zod schemas, HTTP status & headers |
| [08-AI-SAFETY-AND-GROUNDING.md](./08-AI-SAFETY-AND-GROUNDING.md) | Gemini/Groq fallback, prompt injection defenses, `verifyImportedDraft`, `enforceGroundedTailoring` |
| [09-PDF-DOCX-EXPORT-AUDIT.md](./09-PDF-DOCX-EXPORT-AUDIT.md) | `PortfolioClassicTemplate`, `auto-fit.ts`, `@media print`, `docx` export, `unpdf` validation |
| [10-DATA-INTEGRITY-AND-AUTOSAVE.md](./10-DATA-INTEGRITY-AND-AUTOSAVE.md) | Optimistic locking (`revision`), IndexedDB drafts, `useCareerProfile`, query cache coherence |
| [11-UI-UX-AND-RESPONSIVE-AUDIT.md](./11-UI-UX-AND-RESPONSIVE-AUDIT.md) | Desktop/tablet/mobile (`320px`–`1440px`), Light/Dark parity, flows |
| [12-ACCESSIBILITY-AUDIT.md](./12-ACCESSIBILITY-AUDIT.md) | WCAG 2.2 AA semantics, landmarks, contrast, dialog traps, touch targets |
| [13-PERFORMANCE-AND-CACHING-AUDIT.md](./13-PERFORMANCE-AND-CACHING-AUDIT.md) | React Query caching, `?view=summary`, duplicate providers, lazy splits, CWV |
| [14-ERROR-HANDLING-AND-RECOVERY.md](./14-ERROR-HANDLING-AND-RECOVERY.md) | Offline mode, 409 recovery, fallback error mapping, provider failures |
| [15-RELIABILITY-AND-DEPLOYMENT.md](./15-RELIABILITY-AND-DEPLOYMENT.md) | Keep-alive workflow, `next.config.ts`, `.vercelignore`, zero-budget safeguards |
| [16-PRIVACY-AND-PUBLIC-SHARING.md](./16-PRIVACY-AND-PUBLIC-SHARING.md) | `/r/[slug]`, contact filters, `no-referrer`, `noindex`, account deletion |
| [17-DEPENDENCY-AUDIT.md](./17-DEPENDENCY-AUDIT.md) | `npm audit --json`, key production packages, Node/Next versions |
| [18-ISSUE-REGISTER.md](./18-ISSUE-REGISTER.md) | Consolidated P0–P3 register (`AUD-*` + Red Lawyer challenge outcomes) |
| [19-FIX-TRACKER.md](./19-FIX-TRACKER.md) | TDD repair progress (`RED` test -> `GREEN` fix -> verification) |
| [20-REGRESSION-RESULTS.md](./20-REGRESSION-RESULTS.md) | Post-fix build, unit, E2E, HTTP, and CWV verification results |
| [21-FINAL-REPORT.md](./21-FINAL-REPORT.md) | Executive release readiness report (Sections A–L) & final verdict |
