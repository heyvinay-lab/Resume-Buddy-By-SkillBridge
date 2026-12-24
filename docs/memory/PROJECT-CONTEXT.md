# Project Context — Resume Buddy by SkillBridge

## Product Overview
- **Name:** Resume Buddy by SkillBridge (LeoArc ecosystem)
- **Purpose:** Commercial SaaS resume creation platform enabling candidates to store verified career records once in a permanent **Career Profile** (`master_bank_items` + `profiles`), import `.pdf`/`.docx`/raw text resumes with strict source grounding, tailor role-specific drafts (`tailored_resumes`) against job descriptions, preview/export selectable-text A4 / US Letter PDFs (`window.print()`) and `.docx` files (`docx`), analyze deterministic ATS compatibility/gaps, and publish privacy-controlled share links (`/r/[slug]`).
- **Authentication Policy:** Google Sign-In (popup + Google One Tap) and Email/Password (`Sign In`, `Create Account`, `Forgot Password`) exclusively. Guest / anonymous mode is permanently disabled at auth client, React context (`AuthProvider`), and server auth boundary (`verifyAuthenticatedRequest`).
- **Target Infrastructure Constraint:** Zero-budget hosting stack:
  - Frontend/API: Next.js 16.4.6 App Router + TypeScript + React 19.2.3 + Tailwind CSS v4 (Vercel Hobby compatible)
  - Database/Rate Limits: Supabase Free Tier PostgreSQL (`supabase/migrations/001..010`), accessed exclusively via server-side `service_role` client (`anon` and `authenticated` privileges revoked + deny-all RLS)
  - Identity: Firebase Authentication + `firebase-admin` token revocation checks (`verifyIdToken(..., true)`)
  - AI: Google Gemini (`GEMINI_MODEL`, default `gemini-3.5-flash-lite`) primary with Groq (`GROQ_MODEL`, default `openai/gpt-oss-120b`) structured JSON fallback
  - Keep-Alive: `.github/workflows/supabase-keepalive.yml` cron (`0 9 */3 * *`) pinging `/api/health`
- **Brand & Aesthetic System:**
  - Application UI primary brand accent: `#34D399` (mint green) with accessible dark emerald text tokens (`#047857`)
  - Canonical resume document engine: single active `"classic"` template (`Portfolio Classic A4`, `63/37` two-column print layout, Portfolio Purple `#7f13ec` default document accent preserved independently from app chrome)

## Key Routes (30 App Router Build Entries)
- **Public / Marketing / Docs:** `/`, `/preview`, `/help`, `/about`, `/privacy`, `/terms`, `/contact`, `/robots.txt`, `/sitemap.xml`, `/r/[slug]`
- **Redirect Aliases (307):** `/templates -> /preview`, `/master-bank -> /profile`, `/published -> /dashboard?filter=published`
- **Authenticated Workspace (`noindex, nofollow` via `src/proxy.ts` + `(workspace)/layout.tsx`):** `/sign-in`, `/onboarding`, `/dashboard`, `/create`, `/tailor`, `/profile`, `/resumes/[id]`, `/settings`
- **Backend API Route Handlers (`Node.js` runtime):**
  - `/api/health`, `/api/account`, `/api/onboarding`, `/api/master-bank`, `/api/resumes`, `/api/resumes/[id]`, `/api/resumes/[id]/publication`, `/api/resumes/[id]/assist`, `/api/tailor`, `/api/ingest-resume`, `/api/parse-pdf`, `/api/validate-pdf`
