# 15 — Reliability, Keep-Alive & Deployment Readiness Audit

- **Keep-Alive Workflow (`.github/workflows/supabase-keepalive.yml`):**
  - Minimal `permissions: {}`, `timeout-minutes: 5`, cron `"0 9 */3 * *"` + `workflow_dispatch`.
  - Strips `\r` and whitespace from `APP_HEALTH_URL` and `HEALTH_CHECK_SECRET`; attaches `-H "x-health-secret: ..."` ONLY when non-empty; uses resilient `--retry 3 --retry-delay 5 --max-time 25` curl flags; fails cleanly on non-200 with redacted preview.
- **`GET /api/health` (`src/app/api/health/route.ts`):**
  - Publicly reachable when `HEALTH_CHECK_SECRET` unset; validates optional `x-health-secret` / Bearer header with SHA-256 `timingSafeEqual`.
  - Executes `supabase.rpc("record_health_ping")` with direct `upsert` fallback on `health_checks` (`keepalive`) and runs `finishFirebaseDeletion` dynamically only when `HEALTH_CHECK_SECRET` is configured. Verified live on `:3100` returning HTTP `200` (`supabase: "connected"`, `Cache-Control: no-store, max-age=0`).
- **Build & SEO Boundaries:**
  - `src/app/robots.ts` disallows `/api/`, `/sign-in`, `/create`, `/dashboard`, `/onboarding`, `/profile`, `/master-bank`, `/tailor`, `/resumes/`, `/published`, `/settings`.
  - `src/proxy.ts` sets `X-Robots-Tag: noindex, nofollow` on private routes and `/r/[slug]` when `!settings.index`.
  - `src/app/sitemap.ts` outputs `/` + `/preview`, `/about`, `/help`, `/privacy`, `/terms`, `/contact` plus opt-in indexed `/r/[slug]` links cleanly.
  - `src/app/not-found.tsx` returns proper HTTP `404` with accessible branded recovery actions.
- **Deployment Config (`next.config.ts`, `vercel.json`, `.vercelignore`):**
  - `serverExternalPackages` isolates `firebase-admin`, `jwks-rsa`, `jose`, `unpdf`, `mammoth`. `.vercelignore` excludes `.env*`, `*firebase-adminsdk*.json`, `docs/*review/`, and `docs/audit/evidence/`.
