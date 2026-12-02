# Resume Buddy — by SkillBridge

A **\$0/month** AI-powered resume builder, profile manager, 1-box job tailoring studio, and A4 PDF exporter built with **Next.js 16 (App Router, TypeScript)**, **Tailwind CSS v4**, **Firebase Auth**, **Supabase Postgres**, and **Google Gemini + Groq**.

## Architecture Highlights

- **\$0/month Zero-Cost Bridge:** Client authentication runs on **Firebase Auth (Spark free tier)** supporting Google Sign-In, Email/Password, and Guest (Anonymous) mode with UID-preserving upgrade linking. Protected Next.js Route Handlers verify Firebase ID tokens server-side with `firebase-admin` and query **Supabase Postgres** exclusively via `SUPABASE_SERVICE_ROLE_KEY`, while strict default-deny RLS policies block all direct `anon`/`authenticated` Supabase access.
- **1-Step Onboarding (`/onboarding`):** Automatically triggers for new users, pre-fills name/email from Google/Firebase auth, supports AI auto-fill from `.pdf`, `.docx`, or raw text directly into editable form boxes, saves your permanent Profile, and creates your **Main Resume (Base)**.
- **Permanent Profile (`/profile`):** Your canonical career source of truth (Basic Info, Links, Summary, Experience, Projects, Education, Technical Skills, Certifications, Achievements). Tailoring resumes for specific roles never alters `/profile`.
- **1-Box Tailoring (`/tailor`):** Paste an entire raw job listing into a single textarea, pick your A4 template (`portfolio-v1` or `classic-ats`), and generate a grounded 1-page resume without separate company/role inputs.
- **Multi-Format Ingestion:** `POST /api/ingest-resume` (and `/api/parse-pdf`) accepts text-selectable `.pdf` (`unpdf`), `.docx` (`mammoth`), and pasted `raw_text`, rejecting image uploads and scanned-only documents (`415` / `422`, zero OCR).
- **Custom A4 Resume Engine & Print-to-PDF:** Includes **`portfolio-v1`** (faithfully adapted from `portfolio.heyvinay.in/resume` with local SVG QR code, 63%/37% 2-column A4 geometry, and `Compact | Standard | Relaxed` spacing scale) plus **`classic-ats`**, live A4 overflow detection (`297mm`), and `@media print` isolation for selectable-text PDF export.
- **Supabase Keep-Alive:** Scheduled GitHub Actions workflow (`.github/workflows/supabase-keepalive.yml`) pings `/api/health` every 3 days to prevent free-tier inactivity pausing.

## Tech Stack

- **Framework:** Next.js 16.4.6 (App Router, Turbopack), React 19, TypeScript 5
- **Styling:** Tailwind CSS v4 (`@tailwindcss/postcss`), `lucide-react`, `qrcode.react`
- **Auth & Database:** Firebase Auth + `firebase-admin`, `@supabase/supabase-js` (PostgreSQL + RLS)
- **AI & Document Parsing:** `@google/genai` (Gemini `gemini-3.5-flash-lite`), Groq REST fallback (`openai/gpt-oss-120b`), `unpdf`, `mammoth`, `zod`
- **Testing:** Vitest 5 (`npm test`), ESLint 9 (`npm run lint`), TypeScript (`npm run typecheck`)

## Routes

- `/` — Landing & Firebase Auth (Google, Email/Password, Continue as Guest)
- `/onboarding` — First-time Profile & Base Resume setup (Google pre-fill + `.pdf`/`.docx`/text AI auto-fill + manual form)
- `/dashboard` — **Resumes** home screen (pinned Main Base Resume + tailored resumes grid + "+ Create Resume")
- `/profile` — Permanent career profile manager (also `/master-bank` redirects here)
- `/tailor` — 1-paste-box Job Description tailoring & template picker (also `/create` redirects here)
- `/resumes/[id]` — Live A4 Editor (AI bullet/summary suggestions, manual section editing, ATS gap check, Download PDF)
- `/preview` — Live A4 template & spacing preview (`portfolio-v1` & `classic-ats`)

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

- [docs/HOW_IT_WORKS.md](docs/HOW_IT_WORKS.md) — Complete feature & architecture guide
- [docs/SETUP_CHECKLIST.md](docs/SETUP_CHECKLIST.md) — Step-by-step \$0 setup for Firebase, Supabase, Gemini/Groq, Vercel, and GitHub Actions keep-alive
- [docs/IMPLEMENTATION_PLAN.md](docs/IMPLEMENTATION_PLAN.md) — Initial architecture & template mapping reference
- [supabase/migrations/001_initial_schema.sql](supabase/migrations/001_initial_schema.sql) — PostgreSQL tables, indexes, triggers, and default-deny RLS policies
