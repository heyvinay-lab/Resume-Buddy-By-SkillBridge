# Audit Skill & Capability Inventory

Generated during Phase A (Read-Only Discovery) for **Resume Buddy by SkillBridge**.

> **Note on Project Rules & Skill Directories:** No repository-local `AGENTS.md`, `.agents/`, `.claude/`, or `.cursor/` directory exists in the workspace root. All skills below were discovered and read (`SKILL.md`) from global user skill directories (`C:\Users\vinay\.agents\skills\*` and `C:\Users\vinay\.gemini\config\skills\*`). None were installed automatically.

---

## 1. Skill-to-Audit Mapping

| Audit Area / Domain | Skill Applied (Verified Installed & Read) | Purpose in Audit & Repair |
|---|---|---|
| Root-cause diagnosis (`B1`, `B8`, `B16`) | `systematic-debugging` (`obra/superpowers`) | Trace live AI Zod fallback failures, dev HMR cross-origin blocks, HTTP 200 soft-404 streaming, and autosave conflict recovery deadlock before touching code |
| Test-driven repair (`E`, `B16`) | `tdd-workflow`, `verification-before-completion` | Reproduce every confirmed defect with a failing unit/integration/Playwright test before fixing; require fresh empirical pass before claiming resolution |
| Security & API hardening (`B4`, `B5`, `B10`) | `security-audit` (`cloudflare`), `api-security-best-practices` | Audit server-side ownership checks, public/revoked link gating, secret containment, bounded body reads, CSP headers, SSRF/URL sanitization, and quota handling |
| Database & Postgres RLS/RPCs (`B6`, `B10`) | `supabase-postgres-best-practices` | Audit migrations `001`–`009`, check `service_role` bypass patterns, atomic transactions (`replace_career_profile`, `replace_profile_social_links`, `take_request_quota`), and constraints |
| Auth & session boundaries (`B4`) | `firebase` + official Firebase Admin session model | Verify Firebase ID token checks in `verifyAuthenticatedRequest`, removal of guest/anonymous tokens, post-auth open-redirect protections (`resolveSignInReturn`), and `COOP` headers |
| Visual, responsive & UI quality (`B2`, `B3`) | `frontend-design`, `design-taste-frontend`, `ui-ux-pro-max`, `web-design-guidelines` | Audit 12 viewports (`320px`–`2560px`) in Light & Dark modes, visual hierarchy, touch targets, theme persistence, and mobile drawer UX |
| Accessibility (`B7`) | `accessibility-compliance-accessibility-audit`, `web-design-guidelines` | Verify keyboard Tab order, focus indicators, semantic landmarks (`header`/`nav`/`main`/`footer`), heading hierarchy, labels, and contrast ratios |
| Next.js & React runtime (`B8`, `B13`) | `nextjs-best-practices`, `vercel-react-best-practices`, `performance-optimizer` | Audit App Router streaming boundaries (`loading.tsx`), client/server splits, SSR vs CSR layout shift, and Web Vitals (`TTFB`, `FCP`) |
| AI grounding & evaluation (`B12`) | `llm-evaluation` | Probe live Gemini (`gemini-3.5-flash-lite`) + Groq (`openai/gpt-oss-120b`) ingestion & tailoring prompts against prompt injection and strict Zod schemas |
| PDF & ATS quality (`B9`, `B11`) | `pdf-official` | Verify selectable-text A4/Letter Chromium PDF export, zero clipped/invisible text, `pdfjs-dist` reading-order validation, and `.docx` integrity |
| SEO & technical discoverability (`B14`) | `seo-audit` | Inspect `sitemap.ts`, `robots.ts`, canonical URLs, `X-Robots-Tag`, OpenGraph tags, and HTTP `404` vs soft-`200` responses |
| Code quality & static validation (`B15`, `B16`) | `code-review-excellence`, `lint-and-validate` | Run `npm run typecheck`, `npm run lint`, `npm audit`, detect dead/orphaned code, and enforce clean diffs |
| Browser E2E automation (`B1`–`B3`, `B16`) | `playwright-skill` | Run `playwright.config.ts` homepage specs plus 12-viewport / 10-route live Chromium audit probes |

---

## 2. Unavailable Tools / Environment Constraints (Recorded Honestly)

| Missing Capability / Tool | Fallback Used | Impact / Constraint |
|---|---|---|
| `@axe-core/playwright` (not in `package.json`) | Custom Playwright WCAG 2.2 DOM inspector (`landmarks`, `headingLevels`, `labels`, `aria`, `smallTargets`, `contrastRatio`, `Tab` focus) | Covers contrast, touch target size, landmark uniqueness, alt/labels, and keyboard focus; formal full axe-core ruleset unavailable offline without installing packages |
| `firefox` & `webkit` Playwright browsers (only `chromium-1243` installed under `%LOCALAPPDATA%\ms-playwright`) | Chromium headless desktop & mobile responsive runs | Gecko and Safari WebKit engine rendering could not be executed locally |
| Global `gh` & `firebase` CLI binaries; Poppler `pdfinfo`/`pdftotext` | `pdfjs-dist` (`inspectPdfBuffer`) + existing Vitest suite | Direct Windows native E2E run of emulator specs 2–4 (`tests/e2e/workspace.spec.ts`) requires Docker Postgres + Firebase Auth Emulator harness (`tests/local/start.sh`) and Poppler CLI |
| Dedicated live interactive Firebase Google sign-in token inside automated headless browser | Server-side/Zod/Vitest integration tests + API route unit tests + unauthenticated live boundary probes | Live authenticated workspace DOM mutations in headless browser are gated on emulator setup; static & unit verification covers routes and components thoroughly |
