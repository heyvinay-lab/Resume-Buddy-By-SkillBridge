# Configuration and release checklist

## Firebase Authentication

- Use a separate Firebase project for staging. Enable Google, Email/Password, and Anonymous sign-in. Add the actual staging and production hosts to Firebase Authorized Domains.
- Set `NEXT_PUBLIC_FIREBASE_*` from the matching Firebase Web App. Set `FIREBASE_ADMIN_PROJECT_ID`, `FIREBASE_ADMIN_CLIENT_EMAIL`, and `FIREBASE_ADMIN_PRIVATE_KEY` with server-only service-account credentials. Verify that Firebase end-user management permissions allow token revocation checks and account deletion.
- Enable Firebase email enumeration protection. Verify real Google popups, password reset delivery, linking a new account, and merging a guest into an existing account in staging.
- Keep both emulator variables unset in deployed environments. The local harness uses an explicit `demo-` project with loopback-only endpoints.

## Database and server settings

- Configure `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` on the server. Protect the key as a secret. Postgres denies direct client access, and the server scopes private queries to verified Firebase UIDs.
- Apply migrations in numeric order in staging first. Back up the production project and record the restore procedure before the authorized operator runs new migrations. Check that older rows load, existing resume IDs still work, and older application revisions can run during rollback.
- Set a random `RATE_LIMIT_SECRET` if you want a dedicated HMAC key. Rates are enforced with database counters by Firebase UID and, on Vercel, by the platform-supplied client IP. Throttled requests include `Retry-After`.
- Configure `HEALTH_CHECK_SECRET` on the deployment and its matching GitHub Actions secret with `APP_HEALTH_URL`. The authenticated keepalive call increments the health counter, expires rate counters, and retries pending Firebase deletions.
- Set `GEMINI_API_KEY` and/or `GROQ_API_KEY`. Optionally override model names. Verify each provider separately on staging using synthetic applicant data.
- Set `APP_URL` to the canonical HTTPS origin and `SUPPORT_EMAIL` to an owned support inbox. Review Privacy Policy, Terms of Service, and actual data retention before marketing release.

## Release verification

- Run lint, type checking, Vitest, Playwright with local services, dependency audit, and a production build using Node.js 24.
- Smoke-test core flows on staging with two isolated accounts. Check one-page and multi-page PDFs, mobile edit and preview, fixed and live links, contact redaction, owner-only controls, and immediate blocking after revocation or account deletion.
- Inspect production-equivalent cache headers, Open Graph output, private-route indexing directives, and the sitemap. Repeat Lighthouse on staging using the same mobile profile across runs.
- Monitor route error rates, AI fallback and quota failures, account-deletion retries, and public-link health after rollout. Keep logs free of resume bodies, job descriptions, access tokens, and share tokens.
- Turn traffic back to the prior verified application revision if an application regression blocks rollout. Keep additive schema changes in place while investigating. Rehearse a database restore in staging before relying on it for production recovery.
