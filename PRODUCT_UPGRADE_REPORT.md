# Resume Buddy production upgrade report

Baseline revision `24373e6f5e76fb050aa938055ce72ed802dc7ed9` on `main`. The implementation is in the local `codex/production-upgrade` workspace branch. Production remained on its existing deployment and schema during the work.

## Initial audit

- Reviewed all tracked files, routes, Firebase and Supabase boundaries, resume schemas, templates, migrations, and tests. Inspected the live homepage at 1440 px and 390 px. The mobile Google sign-in action was approximately 1,436 px below the top of the page.
- The original homepage loaded Firebase, motion code, and three font families. It put authentication beside an animated ATS example with hardcoded scores. The live sitemap and robots endpoints returned 404.
- Manual creation routed into AI tailoring. The legacy base-resume write could replace a draft using its title as identity. The editor exposed two templates and explicit saves. The career profile already used a stable Firebase UID and server-only Supabase access.
- Firebase Admin verified revocation and the existing Supabase tables denied direct clients. The application lacked distributed quotas, bounded streaming request reads, and public-link management. The keepalive could write without a secret. Provider errors could be logged with raw messages. The Firebase dependency tree reported four high-severity package findings stemming from two gRPC advisories.
- The AI tailorer validated referenced career IDs, but free-form prose could introduce unsupported claims. Its reported ATS result was forced to stay at or above the original score.
- At baseline, Node.js 22 passed the production build, lint, type checking, and all 17 Vitest tests.

## Implemented product changes

| Area | Changes |
| --- | --- |
| Marketing and onboarding | Server-rendered homepage, authentic resume example, responsive navigation, light/dark/system preferences, dedicated sign-in, and equal blank, import, and job-tailoring starts. Guest users can start a blank draft in one action. Added template gallery, FAQs, support and legal pages, canonical URLs, Open Graph assets, robots, and sitemap. |
| Auth and career profile | Kept Google, email, password reset, and anonymous Firebase identities. Same-UID linking preserves data. Existing-account collision handling proves access to both accounts and transfers guest work. Career profile persistence and reordering now use atomic PostgreSQL transactions. |
| Builder and dashboard | Added independent blank, imported, profile-based, duplicated, and tailored documents. The editor includes an editable section model, live preview, revision-aware autosave, undo and redo, section drag and keyboard movement, entry actions, visibility controls, and design controls. The dashboard includes search, publication status, PDF, duplication, deletion confirmation, and links to profile, published resumes, templates, and settings. |
| Templates and export | Eight A4 templates, including the existing Portfolio layout and seven curated choices. Structured layouts use template-specific sections and presentation. Browser PDF export preserves selectable text and streams long content across A4 print pages. |
| Publication | Owner-only publishing, fixed/live versions, conditional contact fields, copy and QR, PDF control, explicit indexing, unpublish, revoke, and rotate. Shared resumes use bounded server lookups and projected documents. |
| Writing and analysis | Preserved Gemini/Groq fallback. Added strict wording checks, import evidence checking, factual suggestion review, individual and bulk decisions, and working-document analysis. Deterministic scores can rise or fall as content changes. |

## Security and database changes

- Added bounded JSON and multipart parsing, a 4 MiB upload limit, PDF page limits, DOCX archive expansion limits, and HTTP/HTTPS link validation. Removed personal information from the public sample template.
- Added a distributed limit keyed by verified UID and trusted Vercel IP, separate AI quotas, provider deadlines, safe error logging, a frame-ancestor policy, and browser security headers. The gRPC override brings the lockfile audit to zero reported vulnerabilities.
- Publication uses a 24-byte random slug, one publication row per resume, server-side ownership checks, restrictive settings, and uncached access. Hidden contact fields and career items are stripped before public delivery.
- Account deletion removes workspace data and public links in a database transaction. Firebase deletion is retried by the secret-protected keepalive on failure. Tombstones retain a hashed UID to protect against stale sessions.

| Migration | Change |
| --- | --- |
| `003_request_security.sql` | Service-role-only rate counters, atomic quota RPC, and authenticated health counter maintenance |
| `004_resume_documents.sql` | Document kind, optimistic revision, idempotency key, private job context, and support for volunteer and publication entries |
| `005_resume_publications.sql` | Public sharing records, unique tokens, RLS, and cascading deletion |
| `006_account_lifecycle.sql` | Guest transfer, account erasure, and retirement guards with service-role-only access |
| `007_career_profile_transactions.sql` | Atomic profile and entry writes plus owner-scoped reorder transactions |

A local upgrade rehearsal used two legacy base-resume rows with distinct content. Both original content values survived migration. A direct-role check confirmed that anonymous publication-table reads and authenticated calls to the merge RPC are denied. Local SQL also verified that the quota RPC admits a request and throttles the next one when the limit is one.

## Verification and performance

The final build passed ESLint, TypeScript, 23 Vitest tests, 7 Playwright tests, and the Next.js production build on Node.js 24.22.3. The high-severity dependency audit reported zero vulnerabilities. The Lighthouse scores are simulated mobile lab measurements.

| Run | Performance | Accessibility | Best practices | SEO | LCP | CLS |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Live baseline, one run | 86 | 100 | 96 | 100 | 3.08 s | 0 |
| Local baseline without service credentials, one run | 81 | 100 | 96 | 100 | 3.67 s | 0 |
| Final local production build without service credentials, three-run median | 96 | 100 | 100 | 100 | 0.95 s | 0 |

The homepage moved Firebase and application-only UI providers out of the marketing route, replaced the animated placeholder score with an actual sample resume, reduced fonts from three families to one, and reserved the hero preview's geometry. Transferred bytes fell from about 400 KB on the local baseline to 239 KB in the final local runs. Homepage screenshots were captured at matching desktop and mobile viewports. The final browser tests used synthetic data, Firebase Auth Emulator, and a local PostgreSQL/PostgREST stack. Automated cases covered mobile navigation, guest autosave and upgrade, existing-account transfer, owner isolation, fixed/live publishing, contact privacy, revocation, account deletion, one-page/multi-page selectable PDF, profile versus resume independence, and invalid input handling. A separate print smoke check verified one-page selectable-text output in all eight template previews. Vitest also exercised DOCX and text import fixtures, bounded streaming requests, deterministic scoring, factual grounding, and schema-validated provider fallback.

## Known limits and remaining work

- Live Google OAuth, actual password-reset delivery, production-equivalent Supabase configuration, and calls using real Gemini and Groq keys require staging verification. Provider fallback was exercised with a test double. Complete those release gates before rollout.
- This build uses browser Save as PDF. Multi-page browser exports were tested on Chromium. The editor shows a continuous document and an overflow status, while the print engine determines page breaks. Recheck output on current Safari and Firefox, especially multi-column resumes.
- Import requires selectable text and sends extracted source text to a configured AI provider. No OCR service is included. Automated evidence checks are conservative and a user should confirm whether imported lines belong to the correct role or project.
- The ATS rubric uses English token matching and a document heuristic. Browser PDF settings and employer ATS implementations vary. Scores estimate coverage and structure.
- The hosted preview demonstrates marketing and the sample gallery without production service credentials. Complete screen-reader and manual WCAG 2.2 AA testing and run measurements with staging credentials before labeling it a production release.
- The Contact page requires an operator-owned support inbox. Privacy Policy and Terms of Service are working drafts that need owner review against actual provider, backup, retention, and support practices.

## Changed files by area

- App Router marketing, auth, workspace, sharing, API routes, and metadata under `src/app/`
- Design and reusable controls under `src/components/home/`, `src/components/resumes/`, `src/components/templates/`, and `src/components/auth/`
- Request handling, Firebase and Supabase, document projection, import, grounding, and analysis under `src/lib/` and `src/types/`
- Additive database changes under `supabase/migrations/` and keepalive configuration under `.github/workflows/`
- Automated checks and local integration harness under `tests/` and `playwright.config.ts`
- Environment and setup updates in `.env.example`, `README.md`, and `docs/`

## Production release checklist

- [ ] Set Node.js 24 and configure separate staging Firebase, Supabase, and provider credentials.
- [ ] Configure `APP_URL`, `SUPPORT_EMAIL`, and the keepalive secret. Review legal copy and third-party data processing.
- [ ] Rehearse migrations and database restore against a staging database carrying production-format test fixtures.
- [ ] Verify real authentication providers, email delivery, AI provider fallback, quota responses, and account deletion retries in staging.
- [ ] Check sharing across two accounts and an unauthenticated device, including cache headers and revocation.
- [ ] Review print output across supported browsers and complete manual accessibility verification.
- [ ] Repeat mobile Lighthouse on the staging deployment and review monitoring for public links, server errors, quotas, and pending deletions.
- [ ] Have the authorized operator apply migrations, deploy the reviewed build, and retain the previous application deployment for rollback.

See the [configuration and release checklist](docs/SETUP_CHECKLIST.md) for the environment settings.
