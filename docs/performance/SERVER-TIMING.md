# Server-Timing Breakdown & Measurement Architecture

## 1. Instrumentation Design (`src/lib/perf/server-timing.ts`)

- `shouldEmitServerTiming()` emits `Server-Timing` response headers **only** when `process.env.VERCEL !== "1"` and (`process.env.NODE_ENV !== "production"` or `process.env.ENABLE_SERVER_TIMING === "1"`).
- No SQL statements, user identifiers, emails, or bearer tokens are ever written into `Server-Timing` header metrics (`VALID_TOKEN_RE = /^[a-z0-9_.-]+$/i`).

## 2. Unoptimized Baseline Server-Timing Captures

### Cold vs Warm Auth Check (`GET /api/resumes?view=summary`, unauthenticated 401 probe)

From `scratch/profile-prod.json` (`next start`):
- **Cold hit:** `wallMs = 313.9ms` | `Server-Timing: auth_quota;dur=0.13, fb_admin_init;dur=226.61, token_verify;dur=0.69, total;dur=228.32`
- **Warm hits (3 runs):** `wallMs = 7.8ms, 5.6ms, 6.2ms` | `fb_admin_init: 0.03–0.05ms`, `total: 0.48–0.66ms`

From `scratch/profile-dev.json` (`next dev`):
- **Cold hit:** `wallMs = 617.6ms` | `Server-Timing: auth_quota;dur=0.14, fb_admin_init;dur=305.61, token_verify;dur=0.77, total;dur=308.24` (note `~309ms` cold Next.js dev route compile overhead outside handler)
- **Warm hits (3 runs):** `wallMs = 20.5ms, 19.9ms, 17.4ms` | `total: 0.67–0.96ms`

### Supabase Health Check (`GET /api/health`)

- **Prod (`next start`):** `cold 266.3ms`, `warm-1 241.5ms`, `warm-2 240.7ms`
- **Dev (`next dev`):** `cold 437.5ms`, `warm-1 244.2ms`, `warm-2 239.2ms`

## 3. Authenticated Server Execution Breakdown Before Optimization

On an authenticated `GET /api/resumes?view=summary` request, unoptimized code executes serially:
1. `auth_quota` (in Vercel prod / when quota enabled): `+1` Supabase RTT (~225ms; skipped in dev local memory fallback at `0.14ms`).
2. `fb_admin_init`: `226.61ms` prod / `305.61ms` dev cold (`0.03–0.14ms` warm).
3. `token_verify`: `auth.verifyIdToken(idToken, true)` with `checkRevoked = true` forces synchronous HTTPS `accounts:lookup` RPC to Google Identity Toolkit (`+250–600ms` WAN roundtrip).
4. `api_quota`: `+1` Supabase `take_request_quota` RPC (~225ms RTT when non-local).
5. `profile_lookup`: `ensureUserProfile()` Supabase `SELECT` (~225ms RTT).
6. `db_resumes`: `tailored_resumes` summary `SELECT` (~225ms RTT).
7. `db_publications`: `resume_publications` `SELECT` (~225ms RTT).
8. `transform` + `serialize`: `<3ms`.

Total unoptimized server wait: **~1.5–2.3 seconds** across network/DB calls.
