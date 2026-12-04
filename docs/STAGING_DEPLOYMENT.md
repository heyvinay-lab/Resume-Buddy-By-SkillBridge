# Resume Buddy 2.0 staging deployment

Use the `codex/production-upgrade` revision and Node.js 24. Create dedicated Firebase and Supabase projects and use synthetic applicant data. The release branch is excluded from automatic Vercel Git deployments. Start the preview manually after checking the environment assignments.

## 1. Configure staging Firebase

1. Create a Firebase project and register a Web App under **Project settings → General → Your apps**. Copy the Web App config fields to the corresponding `NEXT_PUBLIC_FIREBASE_*` variables below. Use the project's own `authDomain` from that config.
2. Under **Build → Authentication → Sign-in method**, enable **Google**, **Email/Password**, and **Anonymous**. Select a staging support email for Google. Under **Authentication → Settings → Authorized domains**, add the staging preview hostname without its scheme or path. If using a custom auth domain, register its `https://<auth-domain>/__/auth/handler` redirect URI with the Google OAuth client.
3. Under **Google Cloud → IAM & Admin → Service Accounts**, create a dedicated server identity in the same project. Assign the **Firebase Authentication Admin** role (`roles/firebaseauth.admin`) so Admin token revocation checks and user deletion can read and manage Firebase users. Generate a service-account JSON key through Firebase **Project settings → Service accounts** or Google Cloud IAM. Put its `project_id`, `client_email`, and `private_key` into the three server-only variables. The code accepts PEM newlines or literal `\n`.
4. Verify Google consent and authorized domains for the test accounts, email password reset delivery, anonymous upgrades, and existing-account transfers. Enable Firebase email enumeration protection where available.

## 2. Back up and migrate staging Supabase

Create a separate Supabase project. Set `SUPABASE_URL` to its HTTPS Project URL and `SUPABASE_SERVICE_ROLE_KEY` to that project's server-only service-role key. Preserve the migrations' default-deny grants and RLS. Before applying SQL, match the project reference shown in **Connect** against the staging project.

In **Database → Backups**, record the staging backup timestamp or PITR restore point when available. Also take a logical snapshot of the app's `public` schema. Use the staging **direct** or **session pooler** password connection string, URL-encode reserved password characters, and keep it in a local secret or session variable. Use the Supabase CLI and Docker in a trusted environment.

```bash
# Enter the staging connection string without writing it to shell history.
read -rs -p 'Staging database connection URL: ' STAGING_DATABASE_URL; printf '\n'
umask 077
backup_dir="$(mktemp -d "${TMPDIR:-/tmp}/resume-buddy-staging.XXXXXXXX")"
supabase db dump --db-url "$STAGING_DATABASE_URL" --schema public --file "$backup_dir/schema.sql"
supabase db dump --db-url "$STAGING_DATABASE_URL" --schema public --data-only --use-copy --file "$backup_dir/data.sql"
```

Store the backup in encrypted, access-controlled storage outside the repository. Rehearse recovery by restoring `schema.sql` and then `data.sql` into an empty disposable Supabase project's app schema with `psql -X -v ON_ERROR_STOP=1`. Confirm that the destination contains no existing app tables before restoring. Verify row counts, RLS grants, and ownership checks. This app schema snapshot excludes Firebase Authentication accounts. Protect staging Firebase access separately and use synthetic staging users.

Apply migrations in the following order.

| Order | File |
| --- | --- |
| 1 | `001_initial_schema.sql` |
| 2 | `002_auto_spacing_mode.sql` |
| 3 | `003_request_security.sql` |
| 4 | `004_resume_documents.sql` |
| 5 | `005_resume_publications.sql` |
| 6 | `006_account_lifecycle.sql` |
| 7 | `007_career_profile_transactions.sql` |

A new staging database starts at 001. An existing staging database with 001 and 002 applied starts at 003. Check its migration ledger first. If SQL was applied manually, record a version as applied with `supabase migration repair --db-url "$STAGING_DATABASE_URL" --status applied <version>` only after verifying the corresponding SQL is already present. Review the dry run before pushing.

```bash
supabase migration list --db-url "$STAGING_DATABASE_URL"
supabase db push --db-url "$STAGING_DATABASE_URL" --dry-run
supabase db push --db-url "$STAGING_DATABASE_URL"
supabase migration list --db-url "$STAGING_DATABASE_URL"
unset STAGING_DATABASE_URL
```

## 3. Set Vercel Preview environment variables

Configure these for **Preview** on the `codex/production-upgrade` branch, or in an established staging project with no production dependencies. In a connected project, branch-specific values should override shared Preview defaults. Check all names and project references before deployment.

| Variables | Value and scope |
| --- | --- |
| `NEXT_PUBLIC_FIREBASE_API_KEY`, `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN`, `NEXT_PUBLIC_FIREBASE_PROJECT_ID`, `NEXT_PUBLIC_FIREBASE_APP_ID` | Required browser config from the staging Firebase Web App. These are embedded at build time. |
| `NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET`, `NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID` | Optional Firebase Web App fields. Firebase Storage and messaging are outside the current app flows. |
| `FIREBASE_ADMIN_PROJECT_ID`, `FIREBASE_ADMIN_CLIENT_EMAIL`, `FIREBASE_ADMIN_PRIVATE_KEY` | Required server-only Admin identity from the same staging Firebase project. |
| `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` | Required staging Supabase URL and server-only service-role key. |
| `GEMINI_API_KEY`, `GROQ_API_KEY` | Staging server-only provider keys. Configure both to test failover. The app can use either provider on its own. |
| `GEMINI_MODEL`, `GROQ_MODEL` | Optional overrides. Code defaults are `gemini-3.5-flash-lite` and `openai/gpt-oss-120b`. Verify availability for the selected provider accounts. |
| `APP_URL` | Set to the staging HTTPS origin to avoid emitting production canonical URLs. |
| `SUPPORT_EMAIL` | Owned support inbox to show on Contact. |
| `HEALTH_CHECK_SECRET` | Random staging-only secret for authenticated `/api/health` keepalive and account cleanup. |
| `RATE_LIMIT_SECRET` | Optional dedicated server-only HMAC key. The app falls back to the staging service-role key. |

`FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY`, and `NEXT_PUBLIC_SUPABASE_URL` are legacy read fallbacks. Use the primary names above for staging. `VERCEL` is injected by the platform. Leave `FIREBASE_AUTH_EMULATOR_HOST` and `NEXT_PUBLIC_FIREBASE_AUTH_EMULATOR_URL` unset. The Playwright and local harness settings (`E2E_*`, `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH`, and `RB_*`) are test-only.

The GitHub keepalive workflow reads the repository secrets `APP_HEALTH_URL` and `HEALTH_CHECK_SECRET`. Leave the existing repository secrets in place. To check staging cleanup, call the staging `/api/health` endpoint with its separate `x-health-secret` header. This request writes a health check and retries pending deletions in the connected staging services.

## 4. Deploy and verify Preview

Using the Vercel project that already has an initial deployment, configure the Preview variables above. An entirely new Vercel project can classify its first deploy as Production. Verify an established project and Preview target before proceeding.

```bash
git switch codex/production-upgrade
git status --short
npx vercel@latest login
npx vercel@latest link --project resume-buddy
npx vercel@latest pull --environment=preview --git-branch=codex/production-upgrade
npx vercel@latest build
npx vercel@latest deploy --prebuilt --environment=preview
```

If an established separate staging project is available, use its exact project name in the link command. Confirm the selected Vercel project and Preview environment in the CLI and dashboard. The final command prints the Preview URL. Add that host to Firebase Authorized Domains and redeploy with the correct `APP_URL` if the canonical staging origin changed. Keep pulled `.vercel` configuration and credentials local.

Verify the signup, guest link and merge, import, AI tailoring and fallback, PDF export, public resume privacy and revocation, and account deletion flows. Use two synthetic accounts. Check Firefox and Safari print output, manual screen-reader and keyboard behavior, quota responses with Vercel's trusted IP headers, and Lighthouse on the deployed preview. Record the Preview URL and commit with the PR. Leave promotion and production migration to a separate release decision.
