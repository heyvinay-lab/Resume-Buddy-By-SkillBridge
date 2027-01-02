# AGENTS.md — Resume Buddy by SkillBridge

Repository engineering guidelines for autonomous and human contributors working on Resume Buddy 2.0 by SkillBridge.

## 1. Stack & Architecture Conventions

- **Runtime & Framework:** Node.js 24, Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS v4.
- **Authentication:** Firebase Authentication (Google Sign-In, Google One Tap, Email & Password, Forgot Password) ONLY. Guest Mode and anonymous accounts are permanently disabled and must never be reintroduced.
- **Data & Persistence:** Server-only Supabase (`SUPABASE_SERVICE_ROLE_KEY`) accessed inside verified API routes. Always verify the caller's Firebase ID token and resource ownership server-side; never expose privileged keys or cross-user rows to clients.
- **Document & AI Pipeline:**
  - Single active resume renderer (`PortfolioClassicTemplate` via `ResumeRenderer`) supporting A4 and US Letter, selectable text PDFs via `@media print`, and Word `.docx` exports (`src/lib/resume/export-docx.ts`). Never replace selectable PDF output with rasterized images.
  - Strict grounding (`src/lib/ai/grounding.ts`, `src/lib/ai/verify-tailoring.ts`): AI features (Gemini with Groq fallback) must omit PII (name, email, phone, URLs) when prompting and must never fabricate ungrounded candidate claims.

## 2. Design Preservation Rule (Permanent)

- **Preserve Approved Visual Surfaces & Backgrounds:** Never strip, flatten, or remove approved background layers, radial lighting, architectural drafting/orbital rings (`.rb-home-hero-backdrop`, `.rb-home-orbital-ring`, `.rb-home-orbital-ring-accent` in `src/components/home/home-redesign.css`), dotted studio desks (`.studio-desk-bg`), theme palettes (`#34D399` emerald accent, `#F7F6F2` warm light canvas, `#0B0B0F` dark canvas), brand marks (`Logo`, `BrandIdentity`, `BrandLoader`), or shared floating navigation bars (`SharedHeader`) during SEO, copy, accessibility, security, or performance passes unless explicitly instructed by the project owner.
- **Non-Intrusive Decorative Styling:**
  - All decorative background layers must carry `aria-hidden="true"`, `pointer-events-none`, and `print:hidden` (plus `@media print { display: none !important; }` rules where custom classes apply), and sit cleanly behind content (`isolate` + `-z-10`) inside `overflow-x-clip` containers so mobile viewports down to `320px` never overflow horizontally.
  - Use pure GPU-friendly CSS gradients/borders/masks without extra API requests, heavy JavaScript, or continuous React re-renders, and respect `@media (prefers-reduced-motion: reduce)`.
- **Theme Parity & Auth-Aware Copy:**
  - Maintain parity across Light, Dark, and System themes and across all 13 verified viewports (`320, 360, 375, 390, 412, 430, 768, 1024, 1280, 1366, 1440, 1920, 2560px`).
  - Public copy framing an action as pre-login (such as `"before you sign in"`) must adapt cleanly when rendered for authenticated visitors.
- **Permanent UI Polish & Social Card Standards:** Follow [docs/project/UI_POLISH.md](docs/project/UI_POLISH.md) and [docs/project/08_DESIGN_SYSTEM.md](docs/project/08_DESIGN_SYSTEM.md) for OKLCH semantic tokens (`src/app/globals.css`), spacing rhythm (`4–96px`), print-isolated editorial typography, GPU-composited motion telemetry (`transform`/`opacity`, `prefers-reduced-motion`), `44×44px` mobile touch targets, and PII-free public metadata (`src/lib/seo/metadata.ts`, `apple-icon.tsx`, `1200×630` `opengraph-image.tsx`).
- **Visual Regression Proof Required:** Before modifying public or workspace styling, capture baseline screenshots and visually inspect Light and Dark screenshots after changes to confirm no visual elements were lost or regressed.

## 3. Verification Commands

Run after code changes before claiming completion:

```sh
npm run lint
npm run typecheck
npm test
npm run build
```

For browser & responsive checks, keep `npm run test:e2e` (`playwright test`) green with zero console errors, zero hydration warnings, and zero horizontal overflow (`scrollWidth <= innerWidth`). Do not commit or deploy unrequested changes.

## 4. Shared project record

Codex and Antigravity use [the same handoff](docs/project/11_AGENT_HANDOFF.md) and [CURRENT_TASK.md](CURRENT_TASK.md). Read [CURRENT_TASK.md](CURRENT_TASK.md), [the handoff](docs/project/11_AGENT_HANDOFF.md), [the freeze](docs/project/01_FREEZE.md), and [the source record](docs/project/02_REFERENCE.md) before work. Select scope from [the assignments](docs/project/ANTIGRAVITY_TASKS.md) only when implementation is authorized.

## 5. Session Continuity & Safety Rules

- **Canonical Source vs QA Snapshot:** Root `src/` is the canonical application source (`docs/project/02_REFERENCE.md`). Never duplicate `src/`, never delete or reverse-sync `qa/phase3/.app/`, and preserve all in-progress edits and historical QA artifacts (`qa/`, `docs/audit/`, `docs/memory/`, `docs/performance/`).
- **No Unapproved Side Effects:** Do not execute live AI API calls, database migrations, production writes, automatic commits, or deployments unless explicitly authorized by the project owner.
- **Session-End Record Update:** Before finishing any session, update [CURRENT_TASK.md](CURRENT_TASK.md) and [11_AGENT_HANDOFF.md](docs/project/11_AGENT_HANDOFF.md) with: completed tasks, modified files, remaining work, test results, architectural decisions, known issues, and next recommended action.
