# Resume Buddy — Master Implementation Plan

**Goal:** Build and ship **Resume Buddy**, a \$0/month AI-powered resume tailoring, ATS keyword analysis, A4 PDF export, and job application tracking SaaS MVP using Next.js (App Router), Firebase Auth, Supabase Postgres, and Gemini Flash.

**Architecture:** Client authentication runs on Firebase Auth (Spark free tier), while all database reads/writes and AI inference pass through authenticated Next.js Route Handlers that verify Firebase ID tokens server-side with `firebase-admin` and talk to Supabase Postgres via the server-only `service_role` key with strict default-deny RLS on public roles. Tailored outputs follow a grounded diff-review workflow capped to one A4 page and rendered through an exact adaptation of `portfolio.example.test/resume` (`portfolio-v1`).

**Tech Stack:** Next.js 16 (App Router, TypeScript), Tailwind CSS v4, Firebase Auth + `firebase-admin`, Supabase Postgres, Google Gemini 2.5/2.0 Flash (with Groq Llama fallback interface), `pdf-parse` / `pdfjs-dist` (text-only PDF ingestion), `jsPDF` + `@media print` A4 export, Vercel Hobby, GitHub Actions (keep-alive).

---

## 1. Zero-Cost Architecture & Request Bridge

```mermaid
flowchart LR
    U["Browser Client (Next.js App Router)"] -->|"1. Google / Email / Guest Sign-In"| FA["Firebase Auth (Spark Tier)"]
    FA -->|"2. Firebase ID Token (JWT)"| U
    U -->|"3. Authorization: Bearer <idToken>"| API["Next.js Route Handlers (/api/*)"]
    API -->|"4. Verify JWT (firebase-admin)"| UID["Trusted uid = decoded.uid"]
    UID -->|"5. Server-only service_role query scoped by uid"| SB["Supabase Postgres (RLS Enabled, Public Anon Denied)"]
    API -->|"6. Grounded Tailoring Prompt + JSON Schema"| AI["Gemini Flash Free Tier (Groq Fallback)"]
    GHA["GitHub Actions (Every 3 Days)"] -->|"GET /api/health"| API
```

### Zero-Cost Auth-to-DB Bridge Rules
1. **Firebase Auth on Client (Free Spark Tier):**
   - Supports **Google Sign-In**, **Email/Password**, and **Guest (Anonymous)** authentication so new visitors can test Resume Buddy immediately.
   - Guest accounts preserve their Firebase `uid` across upgrades when linked with `linkWithPopup` / `linkWithCredential`, keeping their `profiles.id` and Master Bank intact.
2. **Server-Side Token Verification (No Paid Cloud Functions):**
   - Every protected `/api/*` route calls a shared `requireFirebaseUser(request)` helper using `firebase-admin/auth`'s `getAuth().verifyIdToken(idToken)`.
   - The server derives `userId = decodedToken.uid` solely from the verified token. Any client-supplied `user_id` field is ignored.
   - First-time authenticated requests upsert a row in `public.profiles` (`on conflict (id) do nothing`) with `is_guest = (decodedToken.firebase?.sign_in_provider === 'anonymous')`.
3. **Strict Supabase RLS Isolation:**
   - Every table enables Row Level Security (`ENABLE ROW LEVEL SECURITY`) with explicit `using (false) with check (false)` policies for `anon` and `authenticated` roles, plus `REVOKE ALL` from `public`, `anon`, and `authenticated`.
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY` has **zero direct table access** from browser clients.
   - Only `SUPABASE_SERVICE_ROLE_KEY` (never prefixed with `NEXT_PUBLIC_`) is used inside Next.js server modules (`src/lib/supabase/`).

---

## 2. Modular Directory Structure

```text
src/
├── app/
│   ├── layout.tsx                      # Root fonts (Space Grotesk, Plus Jakarta Sans, JetBrains Mono)
│   ├── globals.css                     # Tailwind v4 tokens + A4 @media print isolation
│   ├── page.tsx                        # Landing page & quick Guest/Sign-In entry
│   ├── (app)/
│   │   ├── dashboard/page.tsx          # Master Bank + Tailoring Workbench
│   │   ├── resume/[id]/page.tsx        # Live A4 preview, diff acceptance, Print & PDF export
│   │   └── tracker/page.tsx            # Application Tracker & Interview Vault
│   └── api/
│       ├── health/route.ts             # GET: Supabase keep-alive ping
│       ├── parse-pdf/route.ts          # POST: Text-only PDF extraction (no OCR/images)
│       ├── master-bank/route.ts        # GET/POST/PATCH/DELETE: Master Bank CRUD
│       ├── tailor/route.ts             # POST: Gemini Flash (+ Groq fallback) tailoring
│       ├── resumes/route.ts            # GET/POST/PATCH/DELETE: Tailored resumes CRUD
│       └── applications/route.ts       # GET/POST/PATCH/DELETE: Application Tracker CRUD
├── components/
│   ├── ui/                             # Shared buttons, badges, dialogs, status pills
│   ├── layout/                         # Navigation shell & auth status header
│   └── templates/
│       ├── registry.ts                 # Template catalog & metadata ('portfolio-v1')
│       └── portfolio-v1.tsx            # Adapted A4 two-column resume component (Phase 3)
├── lib/
│   ├── config/env.ts                   # Environment & integration status checker
│   ├── firebase/
│   │   ├── client.ts                   # Firebase Web SDK auth helpers
│   │   └── admin.ts                    # firebase-admin singleton + requireFirebaseUser()
│   ├── supabase/
│   │   ├── server.ts                   # Service-role Supabase client (server-only)
│   │   └── queries.ts                  # Typed query helpers scoped by userId
│   ├── pdf/
│   │   ├── extract-text.ts             # Text-only PDF buffer parser
│   │   └── export-jspdf.ts             # Programmatic A4 jsPDF exporter (Phase 3)
│   └── ai/
│       ├── provider.ts                 # Gemini Flash primary + Groq fallback abstraction
│       ├── prompts.ts                  # Zero-hallucination tailoring prompt & JSON schema
│       └── verify-tailoring.ts         # Grounding + 1-page budget post-validator
└── types/
    └── resume.ts                       # Canonical DB & AI structured JSON contracts
```

---

## 3. API Route Map

| Route | Methods | Auth | Request / Input | Behavior & Guardrails |
| :--- | :--- | :--- | :--- | :--- |
| `/api/health` | `GET` | Public | None | Queries/updates `public.health_checks` (`keepalive` row) when Supabase is configured; returns `{ ok, db, timestamp }`. Triggered every 3 days by GitHub Actions to prevent Supabase free-tier auto-pause. |
| `/api/parse-pdf` | `POST` | Firebase Bearer Token | `multipart/form-data` with `.pdf` file (`<= 2 MB`) | Validates MIME (`application/pdf`) and `%PDF-` magic bytes. Extracts raw selectable text only (**strictly NO OCR, NO vision APIs, NO image uploads**). Optionally normalizes extracted text into candidate `MasterBankItem` drafts for user review before saving. |
| `/api/master-bank` | `GET`, `POST`, `PATCH`, `DELETE` | Firebase Bearer Token | Zod-validated `MasterBankItem` payload or `?id=<uuid>` | Full CRUD on `public.master_bank_items` + `public.profiles` summary/contact fields. Every query filters by `user_id = uid`. |
| `/api/tailor` | `POST` | Firebase Bearer Token | `{ targetRole?, companyName?, jobDescription, spacingMode? }` | Fetches `profiles` + `master_bank_items` for `uid`. Calls Gemini Free Tier Flash (with Groq fallback on `429`/timeout) requesting strict `TailorAIResponse` JSON. Validates every `source_item_id` exists in the user's Master Bank, drops ungrounded items, persists a `tailored_resumes` draft, and returns ATS before/after scores, diffs, and missing skills. |
| `/api/resumes` | `GET`, `POST`, `PATCH`, `DELETE` | Firebase Bearer Token | `TailoredResume` ID, `template_id`, `spacing_mode`, `diff_items` status updates (`accepted \| rejected \| edited`), or edited `tailored_content` | Loads or persists approved tailored snapshots scoped to `user_id = uid`. Applies accepted/edited diff proposals deterministically into `tailored_content`. |
| `/api/applications` | `GET`, `POST`, `PATCH`, `DELETE` | Firebase Bearer Token | `ApplicationRecord` fields (`company_name`, `role_title`, `job_description`, `job_url`, `status`, `applied_at`, `notes`, `tailored_resume_id`) | Full CRUD for the Application Tracker & Interview Vault. Verifies `tailored_resume_id` (if provided) belongs to `uid` before linking. |

---

## 4. Database Schema Plan (`001_initial_schema.sql`)

| Table | Primary Key | Foreign Keys & Delete Rules | Key Indexes |
| :--- | :--- | :--- | :--- |
| `public.profiles` | `id` (`text`, Firebase UID) | — | Primary key B-tree on `id` |
| `public.master_bank_items` | `id` (`uuid`) | `user_id -> profiles(id) ON DELETE CASCADE` | `(user_id, item_type, sort_order, created_at)`, GIN on `tags` |
| `public.tailored_resumes` | `id` (`uuid`) | `user_id -> profiles(id) ON DELETE CASCADE` | `(user_id, updated_at DESC)` |
| `public.applications` | `id` (`uuid`) | `user_id -> profiles(id) ON DELETE CASCADE`, `tailored_resume_id -> tailored_resumes(id) ON DELETE SET NULL` | `(user_id, status, updated_at DESC)`, partial index on `(tailored_resume_id) WHERE tailored_resume_id IS NOT NULL` |
| `public.health_checks` | `id` (`text`) | — | Primary key B-tree on `id` |

---

## 5. Template Mapping Plan (`portfolio-v1`)

Maps every element inspected in `the original Portfolio-System checkout` (`src/components/resume/resume-viewer.tsx`, `src/lib/static-data.ts`, `src/app/layout.tsx`, and `src/app/globals.css`) to Resume Buddy's database schema and `TailoredResumeContent`:

| `portfolio.example.test/resume` Element | Source in Portfolio Repo | Resume Buddy Schema Source | `TailoredResumeContent` Target (`portfolio-v1`) |
| :--- | :--- | :--- | :--- |
| Header `<h1>` Name | `STATIC_DATA.hero.name` | `profiles.full_name` | `contact.full_name` |
| Header Location / Phone / Email | `STATIC_DATA.contact.{location,phone,email}` | `profiles.{location,phone,email}` | `contact.{location,phone,email}` |
| Header QR Code (`80×80px`, `60×60px` print) | Hardcoded `portfolio.example.test/` URL via `api.qrserver.com` | `profiles.portfolio_url` (or `linkedin_url`) | `qr_target_url` (optional; falls back to `contact.portfolio_url`) |
| **Left Col (63%) — Professional Summary** | Hardcoded `<p>` in `resume-viewer.tsx` | `profiles.summary` (tailored via `TailorAIResponse.tailored_summary`) | `summary` |
| **Left Col (63%) — Professional Experience** | `STATIC_DATA.experience[]` (`role`, `company`, `start`, `end`, `highlights`) | `master_bank_items` where `item_type = 'experience'` (`title` = role, `subtitle` = company, `start_date`, `end_date`, `is_current`, `bullets` = highlights) | `experience[]` |
| **Left Col (63%) — Projects** | Hardcoded `Offline Gallery` block (`title`, external link, tech line, bullets) | `master_bank_items` where `item_type = 'project'` (`title`, `subtitle`, `tags` = tech stack, `bullets`, `metadata.{live_url,github_url}`) | `projects[]` |
| **Left Col (63%) — Education** | `STATIC_DATA.education[]` (`degree`, `institute`, `description`, `year`) | `master_bank_items` where `item_type = 'education'` (`title` = degree, `subtitle` = institute, `metadata.gpa_or_score` / `bullets[0]` = description, `metadata.year_label` or `start_date`/`end_date`) | `education[]` |
| **Right Col (37%) — Technical Skills** | `STATIC_DATA.skills[]` (`category`, `items[].name`) | `master_bank_items` where `item_type = 'skill'` (`title` = category, `tags` = skill list, `sort_order`) | `skills[]` |
| **Right Col (37%) — Certifications** | Hardcoded `Kushal Yuva Program` + issuer + bullet scores | `master_bank_items` where `item_type = 'certification'` (`title`, `subtitle` = issuer, `bullets` = credential/score lines) | `certifications[]` |
| **Right Col (37%) — Achievements** *(new optional section)* | — | `master_bank_items` where `item_type = 'achievement'` (`title`, `subtitle`, `bullets`) | `achievements[]` (rendered only when non-empty, preserving 1-page fit) |
| **Right Col (37%) — Languages** | Hardcoded `Hindi (Native/Fluent)`, `English (Professional)` pills | `profiles.languages` (`jsonb` array of `{ name, proficiency }`) | `languages[]` |
| **Right Col (37%) — Portfolio / Links** | Hardcoded `portfolio.example.test` + `github.com/example-developer` in `jsPDF` | `profiles.{portfolio_url,github_url,linkedin_url}` | `contact.{portfolio_url,github_url,linkedin_url}` |
| **Visual Tokens & Print Engine** | `Space Grotesk`, `#7f13ec` accent, `@media print` `.resume-container` (`210mm × 297mm`), `jsPDF` `handleDownload` | `tailored_resumes.{template_id,spacing_mode}` | CSS spacing scale (`compact \| standard \| relaxed`) + `@media print` + wired `jsPDF` download button |

---

## 6. Phased Execution Roadmap

### Phase 2 — Auth, Database Bridge, Master Bank, Ingestion & AI Tailoring
1. **Task 1 (Auth & DB Bridge):** Install `firebase`, `firebase-admin`, `@supabase/supabase-js`, `zod`; implement `src/lib/firebase/client.ts`, `src/lib/firebase/admin.ts`, `src/lib/supabase/server.ts`, and update `/api/health` + GitHub Actions 3-day keep-alive workflow.
2. **Task 2 (Master Bank & PDF Ingestion):** Implement `/api/master-bank`, `/api/parse-pdf` (text-only `pdf-parse` / `pdfjs-dist`), and Master Bank dashboard UI.
3. **Task 3 (Gemini Tailoring + Diff Workbench):** Implement `/api/tailor` using `TailorAIResponse` strict JSON schema, grounding verification, Groq fallback hook, `/api/resumes`, and side-by-side Accept/Reject/Edit diff UI.

### Phase 3 — Resume Engine (`portfolio-v1`), 1-Page Fitting & PDF Export
1. Implement `src/components/templates/portfolio-v1.tsx` fully data-bound to `TailoredResumeContent` with `spacing_mode` presets (`compact | standard | relaxed`), inline edit persistence, `@media print` A4 rules, and wired `jsPDF` export.

### Phase 4 — Application Tracker, Interview Vault & Production Hardening
1. Implement `/api/applications` and `/tracker` Kanban/table views linking applications to specific `tailored_resumes`, plus final lint/typecheck/build/E2E QA and Vercel deployment checks.
