# Resume Buddy — $0/Month Production Setup Checklist

Follow these five steps in order to deploy Resume Buddy completely on free tiers.

---

## 1. Firebase Auth (Free Spark Plan)

1. Open the [Firebase Console](https://console.firebase.google.com/) and create (or select) a project on the **Spark (No-cost)** plan.
2. Go to **Build → Authentication → Sign-in method** and enable:
   - **Google**
   - **Email/Password**
   - **Anonymous** (powers *Continue as Guest* + account linking)
3. Under **Authentication → Settings → Authorized domains**, add:
   - `localhost` (already present by default)
   - Your Vercel production domain (e.g. `resume-buddy.vercel.app`) and any custom domain.
4. Register a **Web App** in Project Settings to copy client variables:
   - `NEXT_PUBLIC_FIREBASE_API_KEY`
   - `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN`
   - `NEXT_PUBLIC_FIREBASE_PROJECT_ID`
   - `NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET`
   - `NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID`
   - `NEXT_PUBLIC_FIREBASE_APP_ID`
5. Go to **Project Settings → Service Accounts → Generate new private key** and extract:
   - `FIREBASE_ADMIN_PROJECT_ID` (`project_id`)
   - `FIREBASE_ADMIN_CLIENT_EMAIL` (`client_email`)
   - `FIREBASE_ADMIN_PRIVATE_KEY` (`private_key`)

> **Important (`FIREBASE_ADMIN_PRIVATE_KEY` in Vercel & `.env.local`):**
> Keep the literal `\n` escape sequences inside a double-quoted string (e.g. `"-----BEGIN PRIVATE KEY-----\nMIIE...\n-----END PRIVATE KEY-----\n"`), or paste the multi-line key directly in Vercel's Environment Variable editor. `src/lib/config/env.ts` automatically normalizes `\\n` to real newlines.

---

## 2. Supabase Postgres (Free Tier)

1. Create a new project in [Supabase](https://supabase.com/dashboard).
2. Open **SQL Editor**, paste the entire contents of [`supabase/migrations/001_initial_schema.sql`](../supabase/migrations/001_initial_schema.sql), and click **Run**.
3. Verify in **Table Editor / Database → Tables** that all 5 tables exist and show **RLS enabled**:
   - `public.profiles`
   - `public.master_bank_items`
   - `public.tailored_resumes`
   - `public.applications`
   - `public.health_checks` (contains seeded `'keepalive'` row)
4. Go to **Project Settings → API** and copy:
   - `SUPABASE_URL` (Project URL)
   - `SUPABASE_SERVICE_ROLE_KEY` (`service_role` secret — **never** prefix with `NEXT_PUBLIC_`)

---

## 3. Free AI API Keys

1. **Primary (Required for PDF structuring & tailoring):** Generate a free key in [Google AI Studio](https://aistudio.google.com/apikey) and set `GEMINI_API_KEY` (defaults to `gemini-3.5-flash-lite` via `GEMINI_MODEL`).
2. **Fallback (Optional, Recommended):** Generate a free key in [Groq Console](https://console.groq.com/keys) and set `GROQ_API_KEY` (defaults to `openai/gpt-oss-120b` via `GROQ_MODEL`). If Gemini returns a rate limit or transient failure, `src/lib/ai/provider.ts` fails over automatically.

---

## 4. Vercel Deployment (Free Hobby Tier)

1. Push this repository to GitHub.
2. Import the repository in [Vercel](https://vercel.com/new) (Framework Preset: **Next.js**).
3. In **Project Settings → Environment Variables**, add all variables listed in [`.env.example`](../.env.example):
   - `NEXT_PUBLIC_FIREBASE_*`
   - `FIREBASE_ADMIN_PROJECT_ID`, `FIREBASE_ADMIN_CLIENT_EMAIL`, `FIREBASE_ADMIN_PRIVATE_KEY`
   - `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`
   - `GEMINI_API_KEY` (+ optional `GEMINI_MODEL`, `GROQ_API_KEY`, `GROQ_MODEL`)
   - Optional `HEALTH_CHECK_SECRET` (random 32+ char string)
4. Deploy and confirm `https://<your-app>.vercel.app/api/health` returns `200 OK` with `"supabase": "connected"`.
5. Remember to add `<your-app>.vercel.app` to Firebase **Authorized domains** (Step 1.3).

---

## 5. Supabase 3-Day Keep-Alive (GitHub Actions)

Supabase free-tier databases pause after 7 days of inactivity. [`.github/workflows/supabase-keepalive.yml`](../.github/workflows/supabase-keepalive.yml) prevents pausing at \$0:

1. In your GitHub repository, open **Settings → Secrets and variables → Actions → New repository secret**.
2. Add:
   - `APP_HEALTH_URL` = `https://<your-app>.vercel.app/api/health`
   - `HEALTH_CHECK_SECRET` = *(only if you configured `HEALTH_CHECK_SECRET` in Vercel)*
3. Open **Actions → Supabase Keep-Alive → Run workflow** (`workflow_dispatch`) and verify the job exits green with HTTP `200` and `"supabase":"connected"`. The cron schedule (`0 9 */3 * *`) will then run automatically every 3 days.
