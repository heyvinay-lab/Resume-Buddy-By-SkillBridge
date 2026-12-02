# Resume Buddy — What It Can Do & How It Works

**Resume Buddy (by SkillBridge)** is a **\$0/month** AI resume builder, profile database, 1-paste job tailoring studio, and A4 PDF exporter built with **Next.js 16 (App Router, TypeScript)**, **Tailwind CSS v4**, **Firebase Auth**, **Supabase Postgres**, and **Google Gemini + Groq** free-tier inference.

Its core rule is simple: **your real career history stays permanent on `/profile`, every new user gets a guided 1-step onboarding that generates a base resume automatically, and tailoring a job-specific resume takes a single pasted job listing.**

---

## Part 1: What Resume Buddy Can Do

### 1. Passwordless, Google, Email & Guest Auth (`/` & `GuestUpgradeBanner`)
- **Sign-in options** on `/` ([LandingView.tsx](file:///c:/Users/vinay/Downloads/Resume%20Buddy%20By%20SkillBridge/src/components/home/LandingView.tsx)):
  - **Google Sign-In** (`signInWithGoogle`)
  - **Email & Password** (`signInWithEmail` / `signUpWithEmail`)
  - **Continue as Guest** (`signInAsGuest` via Firebase Anonymous Auth)
- **Smart Post-Auth Routing:** After sign-in, if a user has not onboarded yet (`profiles.summary` empty and `0` career items), they are automatically routed to `/onboarding`.
- **Guest Upgrade Without Data Loss:** [GuestUpgradeBanner.tsx](file:///c:/Users/vinay/Downloads/Resume%20Buddy%20By%20SkillBridge/src/components/auth/GuestUpgradeBanner.tsx) links an anonymous Guest session to Google (`linkWithPopup`) or Email/Password (`linkWithCredential`) in place using the same Firebase UID.

### 2. Dedicated First-Time Onboarding (`/onboarding`)
- **Account Pre-Fill:** Automatically pre-fills `full_name` and `email` from the signed-in Firebase/Google user object.
- **Top Auto-Fill Bar (`.pdf`, `.docx`, or Raw Text):** Upload your current `.pdf` / `.docx` or paste your resume text to automatically populate every visible form field below (`full_name`, `email`, `phone`, `location`, `github_url`, `linkedin_url`, `portfolio_url`, `summary`, `languages`, and all 6 career sections) so you can inspect and tweak fields directly in the UI.
- **Manual Entry Support:** Complete or adjust any section directly without uploading a file.
- **Atomic Setup (`POST /api/onboarding`):** Clicking **Save Profile & Continue** saves `profiles` + `master_bank_items` in Supabase, builds and saves your **Main Resume (Base)** in `tailored_resumes` using `portfolio-v1` (or `classic-ats`), and takes you straight to `/dashboard`.

### 3. Clean 2-Tab Navigation & Resumes Home (`/dashboard`)
- Navigation in [AppShell.tsx](file:///c:/Users/vinay/Downloads/Resume%20Buddy%20By%20SkillBridge/src/components/layout/AppShell.tsx) stays strictly focused on two items:
  1. **Resumes** (`/dashboard`)
  2. **Profile** (`/profile`)
- **My Resumes (`/dashboard`):**
  - **+ Create Resume** button right at the top.
  - **Pinned Main Resume Card (`Main Resume (Base)`):** Quick actions for **Open & Edit** (`/resumes/[id]`) and 1-click **Download PDF** directly from Home.
  - **Tailored Resumes Grid:** Every job-specific tailored resume showing detected role/company title, template used, updated date, optional ATS boost pill, **Edit**, **Download PDF**, and **Delete**.

### 4. Permanent Profile (`/profile`)
- Displays all permanent personal & career data on one organized page (old `/master-bank` links automatically redirect to `/profile`):
  - Basic Info & Links (`github_url`, `linkedin_url`, `portfolio_url`, `languages`)
  - Summary
  - Experience, Projects, Education, Technical Skills, Certifications, and Achievements
- Edit manually, reorder items, or re-import from `.pdf` / `.docx` / pasted text via [ResumeImportModal.tsx](file:///c:/Users/vinay/Downloads/Resume%20Buddy%20By%20SkillBridge/src/components/master-bank/ResumeImportModal.tsx) (`1-Click Auto-Save` or `Preview Checklist`).
- **Strict Separation:** Creating or editing tailored resumes never modifies `/profile`.

### 5. One-Box Job Tailoring (`/tailor` & `/create`)
- Clicking **+ Create Resume** opens `/tailor` (with `/create` redirecting cleanly to `/tailor`):
  - **Single Paste Box:** Copy and paste an entire raw job listing (company overview, role title, requirements, and responsibilities in one box — no separate company or role fields required).
  - **Template Picker:** Choose `portfolio-v1` (Portfolio Two-Column A4) or `classic-ats` (Classic Single-Column ATS), with a link to preview templates at `/preview`.
  - **Generate Tailored Resume:** AI detects the Company Name and Role Title from the job text, selects and adapts your real Profile items to fit 1 A4 page, saves the new resume, and opens `/resumes/[id]`.

### 6. Clean Resume Studio & Downloadable A4 PDF (`/resumes/[id]` & `/preview`)
- **AI Edits (`DiffStudioPanel`):** Review, Accept, Reject, or Edit AI-proposed bullet/summary rewrites alongside the live A4 preview (or start directly on **Manual Edit** for base resumes).
- **Manual Edit (`InlineContentEditor`):** Edit contact header, QR code link, summary, skill category tags, and bullets across experience, projects, education, certifications, and achievements.
- **ATS & Gaps (`AtsScorePanel`):** Compare before/after ATS alignment and check genuinely known missing skills to include in that resume snapshot only.
- **Live A4 Print Engine ([ResumeRenderer.tsx](file:///c:/Users/vinay/Downloads/Resume%20Buddy%20By%20SkillBridge/src/components/templates/ResumeRenderer.tsx)):** Switch between `portfolio-v1` and `classic-ats`, adjust `Compact / Standard / Relaxed` spacing, watch live `297mm` A4 height detection, and click **Download PDF** (`window.print()` with `@media print` isolation for crisp selectable-text PDFs).

---

## Part 2: How It Works Under the Hood

```mermaid
flowchart LR
  U["Browser Client (Next.js App Router)"] -->|"1. Google / Email / Guest"| FB["Firebase Auth (Spark Free Tier)"]
  FB -->|"2. Firebase ID Token (Bearer JWT)"| API["Next.js Route Handlers (/api/*)"]
  API -->|"3. Verify JWT via firebase-admin & sync profile"| PG["Supabase Postgres (service_role only, RLS deny-all anon)"]
  API -->|"4. Extract (.pdf / .docx / raw_text)"| ING["Structured Ingestion + Safe Auto-Fill"]
  ING -->|"5. JSON Schema call"| AI1["Primary: Gemini gemini-3.5-flash-lite"]
  AI1 -.->|"Automatic fallback on quota/error"| AI2["Fallback: Groq openai/gpt-oss-120b"]
  API -->|"6. Detect company/role + 1-page grounding"| V["enforceGroundedTailoring()"]
  V -->|"7. Save snapshot to tailored_resumes"| PG
```

### Key Routes & APIs
| Route | Methods / Access | Purpose |
| --- | --- | --- |
| `/` | Public UI | Landing page + Google, Email/Password, and Guest Auth |
| `/onboarding` | Auth UI | Google pre-fill + AI Resume Auto-Fill + Manual onboarding -> saves Profile + Base Resume |
| `/dashboard` | Auth UI | **Resumes** home screen (pinned Main Base Resume + tailored grid + Download PDF) |
| `/profile` | Auth UI | Permanent Profile & career items editor (`/master-bank` redirects here) |
| `/tailor` | Auth UI | 1-box Job Description paste + template picker (`/create` redirects here) |
| `/resumes/[id]` | Auth UI | Resume Studio (AI Edits, Manual Edit, ATS & Gaps, A4 template/spacing, Download PDF) |
| `/preview` | Public UI | Sample A4 showcase for `portfolio-v1` and `classic-ats` |
| `/api/onboarding` | `POST` | Saves Profile + career items + builds/updates `Main Resume (Base)` |
| `/api/ingest-resume` & `/api/parse-pdf` | `POST` | `.pdf` (`unpdf`), `.docx` (`mammoth`), and `raw_text` AI parser (`415`/`422` on images/scans) |
| `/api/master-bank` | `GET`, `POST`, `PATCH`, `DELETE` | Permanent Profile & career items CRUD + reordering |
| `/api/resumes` & `/api/resumes/[id]` | `GET`, `POST`, `PATCH`, `DELETE` | List, create Base Resume, load, update, or delete resumes |
| `/api/tailor` | `POST` | Auto-detects company/role from pasted JD + generates grounded 1-page resume |
| `/api/health` | `GET` | Supabase keep-alive endpoint pinged every 3 days by GitHub Actions |
