# Security & Privacy Report — Resume Buddy by SkillBridge

## 1. Authentication & Authorization (`B4`)

- **Server Token Verification (`src/lib/auth/verify.ts`):** Protected API routes invoke `verifyAuthenticatedRequest(request)`, which checks `Authorization: Bearer <token>`, calls Firebase Admin `verifyIdToken(token, true)` (checking token revocation), rejects `sign_in_provider === "anonymous"` with HTTP `401`, and syncs verified Google/Email `profiles`.
- **Guest Mode Removal:** Verified zero guest triggers, anonymous login flows, or guest upgrade banners remain in client UI or APIs (`tests/onboarding-auth-flow.test.ts` + live Playwright inspection).
- **Open Redirect Prevention (`src/lib/auth/return-path.ts`):** `resolveSignInReturn` enforces a strict single-leading-slash relative path allowlist (`/^\/resumes\/<uuid>$/`, exact allowed paths, no `//evil.com`, `/\evil.com`, protocol URLs, or hashes).
- **Google OAuth Popups & One Tap:** Validated `Cross-Origin-Opener-Policy: same-origin-allow-popups` in `next.config.ts:16` (`tests/one-tap.test.ts`).

## 2. API Input Validation, Privacy Headers & Rate Quotas (`B5`, `B10`)

- **Bounded Body Reads (`src/lib/api/body.ts` & `src/lib/api/helpers.ts`):** All JSON routes use `parseJsonBody` (`1 MiB` `JSON_BODY_LIMIT`), and `/api/ingest-resume` enforces `4 MiB` (`IMPORT_BODY_LIMIT`) plus PDF/ZIP magic byte & decompression caps (`src/lib/resume/docx-archive.ts`). Fixed `DELETE /api/master-bank` (`src/app/api/master-bank/route.ts`) from unbounded `request.json()` to bounded `parseJsonBody(request, undefined, true)` (`RB-SEC-001`, verified `413` on oversized payload).
- **No-Store Privacy Headers (`RB-SEC-002`, `RB-API-004`):** Verified `Cache-Control: private, no-store` on all PII JSON handlers across `GET`, `POST`, and `PATCH` verbs (`/api/resumes`, `/api/resumes/[id]`, `/api/resumes/[id]/publication`, `/api/master-bank`, `/api/onboarding`, `/api/tailor`, `/api/ingest-resume`), plus `Cache-Control: private, no-store, max-age=0` & `Referrer-Policy: no-referrer` on `/r/:path*`.
- **Proxy Client IP Quotas (`RB-API-004`):** Updated `trustedIp` (`src/lib/security/quota.ts:13-17`) to extract the leading valid IP via `split(",")[0]?.trim()` when comma-separated `x-vercel-forwarded-for` headers are forwarded under `VERCEL=1` (`tests/security-and-health.test.ts`).
- **Public Share Privacy (`src/app/r/[slug]/page.tsx` & `src/lib/resume/publication.ts`):**
  - `projectPublication` strips unpermitted contact fields (including hiding email/phone/location/URLs/QR target unless explicitly toggled on), strips private metadata, and enforces hidden sections.
  - Revoked links delete/invalidate slugs so HTTP requests return true **HTTP `404`** (`RB-API-001` fixed by scoping `loading.tsx` into `(workspace)/`).
  - Burst `QuotaError` (`public`: `120/hr/IP`) renders a polite rate-limited notice rather than returning a false `404` (`RB-API-002`).
- **XSS / Link Protocol Safety (`src/lib/resume/links.ts`):** Rejects `javascript:`, `data:`, `file:`, and `mailto:` with query injections; verified unit assertions + zero `dangerouslySetInnerHTML` outside safe `<script type="application/ld+json">` escaping `<` as `\u003c`.

## 3. Infrastructure, Headers & Dependency Posture (`B5`, `B15`)

- **HTTP Security Headers Verified in Live Production Build (`http://localhost:3109`):**
  - `X-Content-Type-Options: nosniff`
  - `X-Frame-Options: DENY`
  - `Referrer-Policy: strict-origin-when-cross-origin` (and `no-referrer` on `/r/:path*`)
  - `Permissions-Policy: camera=(), microphone=(), geolocation=()`
  - `Strict-Transport-Security: max-age=63072000; includeSubDomains; preload`
  - `Cross-Origin-Opener-Policy: same-origin-allow-popups`
  - `Content-Security-Policy` (prod): includes `default-src 'self'`, `script-src` (no `'unsafe-eval'`), `style-src`, `img-src`, `font-src`, `connect-src`, `frame-src`, `form-action 'self'`, `base-uri 'self'`, `object-src 'none'`, `frame-ancestors 'none'` — verified **zero CSP console errors** on `/` / `/preview` / `/sign-in`.
- **Database Ownership & RLS:** Server writes use `SUPABASE_SERVICE_ROLE_KEY` exclusively with explicit `.eq("user_id", authUser.uid)` filters, atomic Postgres RPCs (`replace_career_profile`, `replace_profile_social_links`, `take_request_quota`), and Postgres RLS restricting direct `anon`/`authenticated` table access.
- **Secret Containment:** Created `.vercelignore` excluding `.env`, `.env.*`, `skillbridge-*-firebase-adminsdk-*.json`, `*.pem`, `*.key`, and audit/screenshot artifacts. `npm audit --audit-level=high` reported **0 vulnerabilities across 734 packages**.
- **Scope Boundary:** Authenticated two-account live browser isolation (`workspace.spec.ts:117-169`) was verified at code/unit level and awaits running the Docker+Firebase Emulator harness (`tests/local/start.sh`).
