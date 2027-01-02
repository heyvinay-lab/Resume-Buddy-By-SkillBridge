# Skill Execution Record — Resume Buddy Performance Engineering

| Skill | Available | Applicable | Used | Purpose |
|---|---|---|---|---|
| `systematic-debugging` | Available (`~/.agents/skills/systematic-debugging/SKILL.md`) | Yes | Yes | Enforced root-cause-first tracing and diagnostic timing instrumentation before modifying optimization code |
| `test-driven-development` | Available (`~/.agents/skills/test-driven-development/SKILL.md`) | Yes | Yes | Write failing performance/regression tests before optimizing code |
| `verification-before-completion` | Available (`~/.agents/skills/verification-before-completion/SKILL.md`) | Yes | Yes | Require fresh post-edit runs across typecheck, lint, test, build, and Playwright benchmarks |
| `writing-plans` | Available (`~/.agents/skills/writing-plans/SKILL.md`) | Yes | Yes | Structured optimization plan across frontend, Firebase, server APIs, DB, cache, and bundles |
| `vercel-react-best-practices` | Available (`~/.agents/skills/vercel-react-best-practices/SKILL.md`) | Yes | Yes | Waterfall elimination (`async-*`), bundle splits (`bundle-*`), re-render reduction (`rerender-*`), server perf |
| `react-patterns` / `react-component-performance` | Available (`~/.agents/skills/{react-patterns,react-component-performance}/SKILL.md`) | Yes | Yes | Hook stability, React 19 patterns, memoization only where justified |
| `nextjs-best-practices` / `nextjs-app-router-patterns` | Available (`~/.agents/skills/nextjs-best-practices/SKILL.md`) | Yes | Yes | App Router RSC/client boundaries, route caching headers, `next/dynamic` splits |
| `supabase-postgres-best-practices` / `postgres-best-practices` | Available (`~/.agents/skills/supabase-postgres-best-practices/SKILL.md`) | Yes | Yes | Single-roundtrip Postgres JSONB/FK projections, index audit, RLS-safe service-role query minimization |
| `performance-profiling` / `web-performance-optimization` | Available (`~/.agents/skills/{performance-profiling,web-performance-optimization}/SKILL.md`) | Yes | Yes | Browser Web Vitals (`LCP`, `CLS`, `TBT`, `TTFB`), resource/navigation timing, long-task profiling |
| `playwright-skill` / `webapp-testing` | Available (`~/.agents/skills/{playwright-skill,webapp-testing}/SKILL.md`) | Yes | Yes | Automated browser waterfall & warm/cold navigation benchmarks across Chromium viewports |
| `security-audit` / `security-auditor` | Available (`~/.agents/skills/security-audit/SKILL.md`) | Yes | Yes | Ensure performance optimizations preserve zero-trust server auth, private `Cache-Control`, and cache isolation |
| `frontend-design` / `ui-ux-pro-max` / `web-design-guidelines` | Available (`~/.agents/skills/...`) | Yes | Yes | Preserve approved `#34D399` UI, non-blocking skeletons, and accessible status feedback |
| `firebase` | Available (`~/.agents/skills/firebase/SKILL.md`) | Partial | Consulted | General Firebase patterns (distinct from JS Web SDK v13 client lifecycle) |
| `firebase-auth` / `firebase-auth-basics` | Unavailable on disk | Yes | Replaced with native inspection | Inspected `src/lib/firebase/client.ts`, `src/lib/firebase/admin.ts`, and installed Firebase v13 / Admin v14 APIs directly |
| `lighthouse` / `frontend-lighthouse` | CLI absent (`skill` present, no local `lighthouse` binary) | Yes | Replaced with native tooling | Used Playwright + Chromium `PerformanceObserver` (`LCP`, `CLS`, `FCP`, `TBT`), Resource Timing, and User Timing API |
| `vercel-functions` / `vercel-runtime-cache` / `next-cache-components` | Unavailable | No/Incompatible | N/A | Audited Next.js `16.4.6` directly without introducing paid/experimental cache services |
| `tailwind-patterns` | Available | No visual redesign needed | Minimal | Kept existing Tailwind v4 tokens untouched |
