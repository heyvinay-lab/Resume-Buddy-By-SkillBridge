# Resume Buddy by SkillBridge

Create a resume by hand, import an existing document, or tailor a separate version to a job. Keep career information in a reusable profile, export selectable-text A4 PDFs, and publish individual resumes with owner-managed links.

## Run locally

1. Use Node.js 24 and run `npm ci`.
2. Copy `.env.example` to `.env.local`. Complete the Firebase client and Admin settings and the server-only Supabase URL and service-role key. Configure Gemini, Groq, or both for AI import and writing assistance.
3. Apply the SQL files in `supabase/migrations` in order to your local or staging database. Existing databases already on migrations 001 and 002 should start with 003.
4. Run `npm run dev`. The homepage, help pages, and sample gallery can be previewed without service credentials.

The current Firebase dependency release requires Node.js 24.12 or later. Select Node.js 24 for the hosting project as well.

## Product routes

| Route | Purpose |
| --- | --- |
| `/` | Marketing homepage and product preview |
| `/create` | Blank, import, and tailoring entry points |
| `/sign-in` | Google, Google One Tap, email, and password reset |
| `/dashboard` | Drafts and resume actions |
| `/profile` | Reusable career profile |
| `/resumes/[id]` | Editor, history, PDF export, analysis, and sharing controls |
| `/preview` | Sample Portfolio Classic A4 preview with Smart Auto Fit |
| `/tailor` | Create a separate resume from a profile or an owned resume and a job description |
| `/published` | Manage published resumes |
| `/r/[slug]` | Read-only recruiter view |
| `/settings` | Account and data deletion |

Use the browser's **Save as PDF** option with A4 paper and disable browser headers and footers in the print dialog when offered. The same resume renderer provides the content and typography for previews, shared pages, and export.

## Verification

```sh
npm run lint
npm run typecheck
npm test
npm run build
npm audit --audit-level=high
```

For local browser integration, install Docker, a supported Java runtime for Firebase tools, Chromium, and Poppler (`pdfinfo` and `pdftotext`). Run `bash tests/local/start.sh` in one terminal with ports 3100, 9099, 55430, and 55431 free. The harness provisions disposable PostgreSQL and PostgREST containers, starts the Firebase Auth Emulator for a demo project, and uses local-only credentials. In another terminal run `npx playwright install chromium` and `npm run test:e2e`. Set `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH` to use an installed Chromium binary instead.

See the [staging deployment guide](docs/STAGING_DEPLOYMENT.md), [setup checklist](docs/SETUP_CHECKLIST.md), [architecture guide](docs/HOW_IT_WORKS.md), and [upgrade report](PRODUCT_UPGRADE_REPORT.md) for configuration, release gates, and known limitations.
