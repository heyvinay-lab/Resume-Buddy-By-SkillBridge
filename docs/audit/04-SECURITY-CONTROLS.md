# 04 — Security Controls Audit

## HTTP Security Headers (`next.config.ts:19-45` & Baseline `:3100`)
- `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Strict-Transport-Security: max-age=63072000; includeSubDomains; preload`, `Permissions-Policy: camera=(), microphone=(), geolocation=()`, `Cross-Origin-Opener-Policy: same-origin-allow-popups` (required for Google OAuth popup flow), `Referrer-Policy: strict-origin-when-cross-origin` on `/:path*` and `no-referrer` + `Cache-Control: private, no-store, max-age=0` on `/r/:path*`.
- **Content-Security-Policy:** Omits `'unsafe-eval'` cleanly when `NODE_ENV === "production"`, restricts `base-uri 'self'`, `form-action 'self'`, `object-src 'none'`, `frame-ancestors 'none'`. (`'unsafe-inline'` in `script-src`/`style-src` exists for Next.js inline `THEME_INIT_SCRIPT` hydration and inline styles).

## Secret Containment & Deployment Hygiene
- `.gitignore:16-30` and `.vercelignore:1-6` ignore `.env*` (`!.env.example`), `*firebase-adminsdk*.json`, `*.pem`, `*.key`.
- `git ls-files '*firebase*' '*.json' '.env*'` verified zero secrets tracked in git.
- `apiErrorResponse` (`src/lib/auth/verify.ts:123-167`) suppresses stack traces and upstream vendor error bodies (`console.error` logs fixed static strings only in production paths).

## Rate Limiting & Quota HMAC (`src/lib/security/quota.ts`)
- Keys are HMAC-SHA256 hashed (`RATE_LIMIT_SECRET || SUPABASE_SERVICE_ROLE_KEY`) with `take_request_quota` PostgreSQL RPC.
- `trustedIp` parses leftmost IP from `x-vercel-forwarded-for` only when `process.env.VERCEL === "1"` and validates with `node:net` `isIP`.

## Upload, Body Bounds & Link Sanitization
- `readBoundedBody` (`src/lib/api/body.ts`) checks both `content-length` and streaming byte sum (`1 MiB` JSON default, `4.25 MiB` import max).
- `.docx` ZIP archives undergo streaming decompression bounds in `validateDocxArchive` (`yauzl`, max `512` entries, max `8 MiB/entry`, `20 MiB` total expanded bytes, required `[Content_Types].xml` & `word/document.xml`).
- `safeResumeUrl` / `normalizeImportedUrl` (`src/lib/resume/links.ts`) allow only `https:`, `http:`, valid `mailto:`, or safe bare domains (rejecting `javascript:`, `data:`, `file:`, credentials, control chars). **Gap found (`AUD-AI-001`):** `TailorRequestSchema.job_url` (`src/lib/ai/schemas.ts:454`) uses generic `z.string().trim().url()` instead of `resumeUrl` HTTP(S) restriction.
