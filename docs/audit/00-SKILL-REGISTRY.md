# 00 — Skill Registry & Tooling Verification

Discovery scope checked cleanly before any implementation edits:
- **Workspace root:** No `AGENTS.md`, `CLAUDE.md`, `GEMINI.md`, `.agents/`, `.agent/`, `.claude/`, or `.codex/` present.
- **Global skill roots inspected:** `C:\Users\vinay\.agents\skills\*` and `C:\Users\vinay\.gemini\antigravity\builtin\skills\*`.

## A. Installed & Activated Skills (`SKILL.md` Read Directly)

| Skill Name | Disk Path (Short) | Domains Covered |
|---|---|---|
| `nextjs-best-practices` | `~/.agents/skills/nextjs-best-practices/SKILL.md` | App Router routes, RSC/client boundaries, caching |
| `react-patterns` | `~/.agents/skills/react-patterns/SKILL.md` | Hooks, refs, state transitions, React 19 ergonomics |
| `vercel-react-best-practices` | `~/.agents/skills/vercel-react-best-practices/SKILL.md` | Waterfalls, bundle splits, rerender & hydration hygiene |
| `tailwind-patterns` | `~/.agents/skills/tailwind-patterns/SKILL.md` | Tailwind v4 tokens and responsive layout rules |
| `frontend-design` | `~/.agents/skills/frontend-design/SKILL.md` | Aesthetic direction, intentional restraint |
| `design-taste-frontend` | `~/.agents/skills/design-taste-frontend/SKILL.md` | Visual hierarchy, anti-slop discipline |
| `ui-ux-pro-max` | `~/.agents/skills/ui-ux-pro-max/SKILL.md` | Product UX structure and contrast discipline |
| `ux-audit` | `~/.agents/skills/ux-audit/SKILL.md` | Heuristic flow evaluation & mobile tap sizing |
| `web-design-guidelines` | `~/.agents/skills/web-design-guidelines/SKILL.md` | Live interface & focus/keyboard conformance |
| `ui-a11y` | `~/.agents/skills/ui-a11y/SKILL.md` | Accessible landmarks, ARIA roles, keyboard control |
| `accessibility-compliance-accessibility-audit` | `~/.agents/skills/accessibility-compliance-accessibility-audit/SKILL.md` | WCAG 2.2 AA audit methodology |
| `security-audit` | `~/.agents/skills/security-audit/SKILL.md` | Auth boundaries, least-privilege & secret safety |
| `api-security-best-practices` | `~/.agents/skills/api-security-best-practices/SKILL.md` | Validation, rate limiting, header hardening |
| `backend-security-coder` | `~/.agents/skills/backend-security-coder/SKILL.md` | Server routes, DB parameterization & error masking |
| `frontend-security-coder` | `~/.agents/skills/frontend-security-coder/SKILL.md` | Open-redirect guards, CSP, safe links |
| `supabase-postgres-best-practices` | `~/.agents/skills/supabase-postgres-best-practices/SKILL.md` | RLS policies, grants, `search_path`, indexes |
| `llm-evaluation` | `~/.agents/skills/llm-evaluation/SKILL.md` | Groundedness, schema conformance, injection guards |
| `pdf-official` / `docx-official` | `~/.agents/skills/{pdf,docx}-official/SKILL.md` | PDF inspection and OOXML document validation |
| `performance-profiling` / `web-performance-optimization` | `~/.agents/skills/{performance-profiling,web-performance-optimization}/SKILL.md` | Web Vitals, bundle budgeting, measure-before-fix |
| `seo-audit` | `~/.agents/skills/seo-audit/SKILL.md` | `robots.txt`, `sitemap.xml`, `noindex`, canonicals |
| `systematic-debugging` | `~/.agents/skills/systematic-debugging/SKILL.md` | Root-cause tracing before edits |
| `test-driven-development` | `~/.agents/skills/test-driven-development/SKILL.md` | Strict failing-test-first repair discipline |
| `playwright-skill` / `webapp-testing` | `~/.agents/skills/{playwright-skill,webapp-testing}/SKILL.md` | Headless browser probes & route verification |
| `code-reviewer` / `pre-release-review` / `verification-before-completion` | `~/.agents/skills/.../SKILL.md` | Evidence gates, non-destructive release checks |

## B. Unavailable Skills / Tools & Native Fallbacks

- `firebase-auth-basics` (`~/.agents/skills/firebase-auth-basics/SKILL.md`) and `firebase-basics` (`~/.agents/skills/firebase-basics/SKILL.md`) are absent on disk -> verified Firebase Admin verification (`src/lib/firebase/admin.ts`) and Firebase Web SDK flows (`src/lib/firebase/client.ts`) directly in TypeScript source + tests.
- `lighthouse` CLI and `@axe-core/playwright` are absent locally -> used Chromium `PerformanceObserver` (`LCP`, `FCP`, `CLS`), JS chunk transfer accounting, `document.documentElement.scrollWidth`, DOM landmark/heading/touch-target measurements (`baseline-probe.mjs`), and existing Playwright E2E suites.
- Only Chromium (`chromium-1243`) is installed locally; Firefox/WebKit and Docker/Poppler-dependent emulator runs (`tests/e2e/workspace.spec.ts` specs 2–4) are flagged cleanly as unexecuted local environment limits.
