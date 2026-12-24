# Architecture & Application Inventory Map

Baseline inventory compiled from repository inspection (Phase A/B) of **Resume Buddy by SkillBridge** on branch `feat/homepage-redesign`.

---

## 1. Framework & Runtime Stack

- **Frontend / App Framework:** Next.js `16.2.1` App Router (`src/app/`), React `19.2.4`, TypeScript `5.x`, Tailwind CSS `4.x`, `framer-motion` `12.38.0`, `lucide-react`
- **Authentication:** Firebase Authentication (`firebase` client SDK + `firebase-admin` server token verifier). Google Sign-In, Google One Tap (`@react-oauth/google` script / GIS), Email & Password (Sign In / Create Account / Reset). Guest/anonymous mode permanently disabled (`verify.ts:97`).
- **Database:** Supabase Postgres accessed server-side ONLY via `@supabase/supabase-js` with `SUPABASE_SERVICE_ROLE_KEY` (`src/lib/supabase/server.ts`).
- **AI Providers:** Primary `@google/genai` (`GEMINI_MODEL`, `.env.local` set to `gemini-3.5-flash-lite`) with automatic fallback to Groq OpenAI-compatible API (`GROQ_MODEL`, `.env.local` set to `openai/gpt-oss-120b`) (`src/lib/ai/provider.ts`).
- **Document Processing & Export:**
  - PDF Parsing & Post-Export ATS Inspection: `pdfjs-dist` (`src/lib/pdf/extract-text.ts`, `src/lib/pdf/inspect-pdf.ts`, `src/lib/resume/pdf-validator.ts`)
  - DOCX Input & Export: Custom OOXML zip reader + `mammoth` (`src/lib/resume/docx-archive.ts`, `src/lib/resume/extract-text.ts`) and `docx` exporter (`src/lib/resume/export-docx.ts`)
  - Client A4 PDF: `window.print()` with crisp white `@media print` & Smart Auto-Fit CSS variables (`ResumeRenderer.tsx` + `PortfolioClassicTemplate.tsx` + `src/lib/resume/auto-fit.ts`)

---

## 2. Route & Endpoint Inventory

### 2.1 Public & Marketing App Routes
| Route | Rendering / Purpose | Auth Guard | Index / Robots |
|---|---|---|---|
| `/` | Editorial landing page + Sign-In card + Workflow Showcase + FAQ (`src/app/page.tsx`) | Public | Indexable (`canonical: /`) |
| `/preview` | Public Sample Portfolio Classic A4 preview + Auto-Fit + `.docx`/`.pdf` sample export (`src/app/preview/page.tsx`) | Public | Indexable (`canonical: /preview`) |
| `/about`, `/help`, `/privacy`, `/terms`, `/contact` | Information & legal pages (`src/app/(marketing)/[info]/page.tsx`) | Public | Indexable |
| `/sign-in` | Google / Email authentication screen with safe `?next=` preservation (`src/app/(workspace)/sign-in/page.tsx`) | Public | `noindex, nofollow` |
| `/r/[slug]` | Public/unlisted shared resume viewer (`fixed` snapshot or `live` mode) (`src/app/r/[slug]/page.tsx`) | Public by revocable slug | Conditional (`noindex, nofollow` unless `settings.index === true`) |
| `/templates`, `/master-bank` | Legacy redirect routes to `/preview` and `/profile` | Public / workspace | Redirects |
| `/robots.txt`, `/sitemap.xml`, `/icon`, `/opengraph-image` | Metadata / crawler assets | Public | Public |

### 2.2 Authenticated Workspace App Routes (`src/app/(workspace)/*`)
*(Protected by `src/proxy.ts` `X-Robots-Tag: noindex, nofollow` header and client `AuthGateView` + API Bearer checks)*
- `/dashboard` (`src/app/(workspace)/dashboard/page.tsx`) — My Resumes hub (search, filter `All`/`Base`/`Tailored`/`Published`, sort, compact cards)
- `/onboarding` (`src/app/(workspace)/onboarding/page.tsx`) — 3-beat storytelling wizard (`Story` -> `Profile Import/Spark` -> `Live Preview`)
- `/create` (`src/app/(workspace)/create/page.tsx`) — Resume creation modes (`blank`, `import`, `tailor`)
- `/tailor` (`src/app/(workspace)/tailor/page.tsx`) — Job-description AI tailoring studio & side-by-side diff preview
- `/profile` (`src/app/(workspace)/profile/page.tsx`) — Permanent Career Profile (all 12 sections)
- `/resumes/[id]` (`src/app/(workspace)/resumes/[id]/page.tsx`) — Split-pane Studio Editor (`Edit` | `Design` | `AI Edits` | `ATS`), live A4 preview, Share dialog, PDF/DOCX export
- `/published` (`src/app/(workspace)/published/page.tsx`) — Published share links overview
- `/settings` (`src/app/(workspace)/settings/page.tsx`) — Account management & permanent account deletion (`DELETE /api/account`)

### 2.3 Backend API Route Handlers (`src/app/api/*`)
| Endpoint | Methods | Auth & Security Controls | Purpose |
|---|---|---|---|
| `/api/health` | `GET` | Optional `HEALTH_CHECK_SECRET` constant-time check | Supabase Postgres keep-alive (`record_health_ping` RPC + `health_checks` upsert fallback) |
| `/api/resumes` | `GET`, `POST` | Bearer Firebase ID token + Zod + idempotency `request_id` (`201`/replay) | List resumes (`no-store`); create `manual`/`profile`/`import` resume |
| `/api/resumes/[id]` | `GET`, `PATCH`, `DELETE` | Bearer token + UUID check + `user_id` ownership + optimistic lock `revision` (`409`) | Fetch, autosave (`tailored_content`/title/`template_id`/`spacing_mode`/diffs), delete |
| `/api/resumes/[id]/assist` | `POST` | Bearer token + AI quota (`20`/24h) + grounding verifier | Suggest bullet/summary improvements (`action: strong_impact \| cut_to_one_page \| tailor_to_jd`) |
| `/api/resumes/[id]/publication` | `GET`, `PUT` | Bearer token + `user_id` ownership + slug rotation on revoke/republish | Publish/update (`fixed`/`live`, `contacts`, `pdf`, `index`) or revoke public slug |
| `/api/tailor` | `POST` | Bearer token + AI quota + `TailorRequestSchema` + `enforceGroundedTailoring` + idempotency | Generate tailored resume snapshot against a JD without mutating Career Profile |
| `/api/ingest-resume` | `POST` | Bearer token + AI quota + `4 MiB` file guard (`PDF`/`DOCX` magic bytes + ZIP check) | Parse uploaded `.pdf`/`.docx` or pasted text into `ParsedResumeDraft` (+ optional atomic save) |
| `/api/parse-pdf` | `POST` | Legacy alias calling `handleResumeIngestionRequest` | Backward-compatible PDF/text ingestion endpoint |
| `/api/validate-pdf` | `POST` | Bearer token + Quota + `validateExtractedResumePdf` (`pdfjs-dist`) | Verify exported PDF text extractability, dimensions, hyperlinks, reading order |
| `/api/master-bank` | `GET`, `POST`, `PATCH`, `DELETE` | Bearer token + Zod schemas + RPC transaction for profile/reorder | Manage permanent Career Profile & 8 item types (`experience`, `project`, `education`, `skill`, `certification`, `achievement`, `volunteer`, `publication`) |
| `/api/onboarding` | `GET`, `POST`, `PATCH` | Bearer token + `upsertBaseResume` | Check onboarding state, submit/complete onboarding, or mark `dismissed = true` |
| `/api/account` | `DELETE` | Bearer token (`confirmRecentSignIn` required for deletion) | Atomic Supabase profile/data wipe + Firebase user revocation/deletion |

---

## 3. Database Schema Summary (`supabase/migrations/001`–`009`)

1. **`profiles`** — `id` (Firebase UID text PK), `email`, `full_name`, `phone`, `location`, `linkedin_url`, `github_url`, `portfolio_url`, `social_links` (JSONB, `008`), `summary`, `languages` (JSONB), `is_guest`, `onboarding_dismissed_at` (`009`), timestamps.
2. **`master_bank_items`** — Permanent Career Profile entries (`item_type` includes `experience`, `project`, `education`, `skill`, `certification`, `achievement`, `volunteer`, `publication` via `008`), `bullets[]`, `tags[]`, `metadata` JSONB, `sort_order`.
3. **`tailored_resumes`** — Independent resume documents (`kind`: `base` | `tailored` | `manual` | `imported`), `template_id` (normalized to `"classic"` in app), `spacing_mode` (`compact` | `standard` | `relaxed` | `auto`), `tailored_content` JSONB, `diff_items` JSONB, `revision` int (optimistic concurrency), `request_id` (idempotent creation), `published` boolean.
4. **`resume_publications`** — `resume_id` PK/FK, `slug` unique 32-char URL token (`revoked_at` nulls vs rotated slug on republish), `mode` (`fixed` | `live`), `settings` JSONB (`contacts`, `pdf`, `index`), `snapshot` JSONB.
5. **`request_quotas`** (`003`) & **`health_checks`** (`001`) — Rate-limit counters via atomic RPC `take_request_quota` and keep-alive heartbeat via `record_health_ping`.
6. **RLS Strategy:** Service-role backend enforces every owner check explicitly (`eq("user_id", user.uid)`); RLS policies on Postgres tables additionally restrict direct `anon`/`authenticated` Supabase PostgREST access.

---

## 4. Data Flow & Security Boundaries

```
[Client Browser + Firebase Auth]
   |-- Authorization: Bearer <Firebase ID Token>
   v
[Next.js API Route / Server Handler]
   |-- 1. enforceQuota (IP / UID HMAC via Supabase RPC `take_request_quota`)
   |-- 2. verifyAuthenticatedRequest (Firebase Admin verifyIdToken + rejects anonymous)
   |-- 3. readBoundedBody / FormData 4 MiB limit -> Zod Schema validation
   |-- 4. Ownership-scoped Supabase query (`eq("user_id", user.uid)`)
   v
[AI Layer (if /ingest-resume, /tailor, /assist)]
   |-- Primary Gemini (`gemini-3.5-flash-lite`) -> Fallback Groq (`openai/gpt-oss-120b`)
   |-- Deterministic Post-Verifier (`verifyImportedDraft` / `enforceGroundedTailoring`)
   v
[Client Studio Preview & PDF Export]
   |-- `ResumeRenderer` + `solveSmartAutoFit` -> `PortfolioClassicTemplate` (`"classic"`)
   |-- Native `window.print()` `@media print` A4/Letter or Semantic `docx` export
```

---

## 5. Orphaned / Dead Code & Doc Drift Found

1. **Unused Component:** `src/components/resumes/InlineContentEditor.tsx` (`332` lines) — zero imports anywhere in `src/` or `tests/`.
2. **Unused Props:** `onSwitchToDesign` & `showDesignShortcut` in `src/components/resumes/AtsScorePanel.tsx:24, 60`.
3. **Documentation Drift:** `README.md:19-20` and `docs/HOW_IT_WORKS.md:7, 15` still describe removed Guest Mode and an "eight-template gallery" instead of the canonical single Portfolio Classic A4 template and Google/Email-only auth.
