# Resume Buddy — by SkillBridge

A **\$0/month** AI-powered resume tailoring workbench, diff approval studio, A4 PDF exporter, and job application tracker built with **Next.js 16 (App Router, TypeScript)**, **Tailwind CSS v4**, **Firebase Auth**, **Supabase Postgres**, and **Google Gemini Flash**.

## Architecture Highlights

- **\$0/month Zero-Cost Bridge:** Client authentication runs on **Firebase Auth (Spark free tier)** supporting Google Sign-In, Email/Password, and Guest (Anonymous) mode with UID-preserving upgrade linking. Protected Next.js Route Handlers verify Firebase ID tokens server-side with `firebase-admin` and query **Supabase Postgres** exclusively via `SUPABASE_SERVICE_ROLE_KEY`, while strict default-deny RLS policies block all direct `anon`/`authenticated` Supabase access.
- **Permanent Master Bank + Grounded Tailoring:** Your Master Career Bank (`/master-bank`) is never overwritten. `POST /api/tailor` calls Gemini Flash (`@google/genai`) with automatic Groq Free Tier fallback, enforcing `strict_master_bank_only`, `allow_fabricated_entities: false`, and `max_page_budget: 1`.
- **Text-Only PDF Ingestion:** `POST /api/parse-pdf` validates `%PDF-` magic bytes, extracts selectable text via `unpdf` (no OCR, no image uploads), and returns `422` for scanned PDFs.
- **Custom A4 Resume Engine & Print-to-PDF:** Includes **`portfolio-v1`** (faithfully adapted from `portfolio.heyvinay.in/resume` with local SVG QR code, 63%/37% 2-column A4 geometry, and `Compact | Standard | Relaxed` spacing scale) plus **`classic-ats`**, live A4 overflow detection (`297mm`), and `@media print` isolation for selectable-text PDF export.
- **Supabase Keep-Alive:** Scheduled GitHub Actions workflow (`.github/workflows/supabase-keepalive.yml`) pings `/api/health` every 3 days to prevent free-tier inactivity pausing.

## Tech Stack

- **Framework:** Next.js 16.4.6 (App Router, Turbopack), React 19, TypeScript 5
- **Styling:** Tailwind CSS v4 (`@tailwindcss/postcss`), `lucide-react`, `qrcode.react`
- **Auth & Database:** Firebase Auth + `firebase-admin`, `@supabase/supabase-js` (PostgreSQL + RLS)
- **AI & PDF:** `@google/genai` (Gemini Flash), Groq REST fallback, `unpdf`, `zod`
- **Testing:** Vitest 5 (`npm test`), ESLint 9 (`npm run lint`), TypeScript (`npm run typecheck`)

## Routes

- `/` — Landing & Firebase Auth (Google, Email/Password, Continue as Guest)
- `/preview` — Live A4 template & spacing preview (`portfolio-v1` & `classic-ats`)
- `/dashboard` — Workspace overview & recent tailored resumes
- `/master-bank` — Profile editor, text-only PDF Auto-Fill modal, categorized items CRUD
- `/tailor` — Job Description tailoring form
- `/resumes/[id]` — Diff & Approval Studio, ATS match & missing skills checklist, 1-page preview & PDF export
- `/applications` — Application Tracker & Interview Vault (linked resume + original JD + notes)

## Local Development

1. Install dependencies:
   ```bash
   npm install
   ```
2. Copy the environment template and fill in your credentials (see [docs/SETUP_CHECKLIST.md](docs/SETUP_CHECKLIST.md)):
   ```bash
   cp .env.example .env.local
   ```
3. Run static validation, tests, and dev server:
   ```bash
   npx tsc --noEmit
   npm run lint
   npm test
   npm run dev
   ```

## Documentation

- [docs/IMPLEMENTATION_PLAN.md](docs/IMPLEMENTATION_PLAN.md) — Architecture, route map, and template schema mapping
- [docs/SETUP_CHECKLIST.md](docs/SETUP_CHECKLIST.md) — Step-by-step \$0 setup for Firebase, Supabase, Gemini/Groq, Vercel, and GitHub Actions keep-alive
- [supabase/migrations/001_initial_schema.sql](supabase/migrations/001_initial_schema.sql) — PostgreSQL tables, indexes, triggers, and default-deny RLS policies
