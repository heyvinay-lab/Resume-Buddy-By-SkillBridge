# 01 — System Inventory

## Runtime & Package Stack (`package.json`)
- Framework: Next.js `^16.4.6` (App Router + `src/proxy.ts`)
- UI / State: React `19.2.3`, Tailwind CSS `^4`, `framer-motion ^12.38.0`, `@tanstack/react-query ^5.108.9`, `lucide-react`
- Auth & DB: `firebase ^13.4.0`, `firebase-admin ^14.5.1`, `@supabase/supabase-js ^2.120.0`
- AI & Documents: `@google/genai ^3.6.1`, `zod ^4.6.7`, `unpdf ^2.2.3`, `mammoth ^1.13.0`, `yauzl 3.4.0`, `docx ^9.18.0`, `qrcode.react ^4.2.0`
- Verification: `vitest ^5.1.2`, `@playwright/test 1.65.2`, `eslint`, TypeScript `^5`

## App Router Endpoints (`src/app/`)
- **Public Pages:** `/` (`page.tsx`), `/preview` (`preview/page.tsx`), `/help` (`help/page.tsx`), `/about`, `/contact`, `/privacy`, `/terms` (`(marketing)/[info]/page.tsx`), `/r/[slug]` (`r/[slug]/page.tsx`), `not-found.tsx`, `robots.ts`, `sitemap.ts`, `icon.tsx`, `opengraph-image.tsx`
- **Redirects:** `/templates`, `/master-bank`, `/published`
- **Workspace Routes (`(workspace)/layout.tsx` `noindex, nofollow`):** `/sign-in`, `/onboarding`, `/dashboard`, `/create`, `/tailor`, `/profile`, `/resumes/[id]`, `/settings`
- **API Routes (`src/app/api/`):**
  - `GET /api/health`
  - `GET, DELETE /api/account`
  - `GET, PATCH, POST /api/onboarding`
  - `GET, POST, PATCH, DELETE /api/master-bank`
  - `GET, POST /api/resumes`
  - `GET, PATCH, DELETE /api/resumes/[id]`
  - `GET, PUT /api/resumes/[id]/publication`
  - `POST /api/resumes/[id]/assist`
  - `POST /api/tailor`
  - `POST /api/ingest-resume` & `POST /api/parse-pdf` (shared `handleResumeIngestionRequest`)
  - `POST /api/validate-pdf`

## Database Migrations (`supabase/migrations/`)
`001_initial_schema.sql` through `010_performance_indexes.sql`:
- Tables: `profiles`, `master_bank_items`, `tailored_resumes`, `applications`, `health_checks`, `request_rate_limits`, `resume_publications`, `account_tombstones`
- RPCs: `take_request_quota`, `record_health_ping`, `merge_guest_data`, `erase_account_data`, `save_career_entries`, `reorder_career_entries`
- Triggers: `set_updated_at`, `bump_resume_revision`, `prevent_retired_profile`
