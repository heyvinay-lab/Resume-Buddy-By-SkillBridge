# 20 — Post-Fix Verification & Regression Results

All commands and probes below ran **after the final code edit** on branch `audit/resume-buddy-quality-hardening`.

## 1. Static Analysis, Unit & Integration Suites, Security & Production Build

| Check | Command | Outcome | Observed Result |
|---|---|---|---|
| TypeScript & Next Typegen | `npm run typecheck` | **PASS** (exit `0`) | Zero errors across `src/` and `tests/` (`next typegen && tsc --noEmit`) |
| ESLint / React 19 Rules | `npm run lint` | **PASS** (exit `0`) | Zero errors, zero warnings |
| Full Unit & Integration Suite | `npm test` (`vitest run`) | **PASS** (exit `0`) | `22` files passed, `137` tests passed (`4.27s`), including all `8/8` new assertions in `tests/audit-defensive-repairs.test.ts` |
| Dependency Security Audit | `npm audit --json` | **PASS** (exit `0`) | `0` vulnerabilities (`info: 0, low: 0, moderate: 0, high: 0, critical: 0` across `736` total packages) |
| Production Build | `npm run build` | **PASS** (exit `0`) | `next build` (Turbopack) built `30` app routes cleanly |

## 2. Live Production Server Verification (`next start -H 127.0.0.1 -p 3100`)

### A. HTTP Routes & Security Headers (`post-fix-probe.mjs`)
- `/api/health`: HTTP `200`, `284ms`, `Cache-Control: no-store, max-age=0`, `{"status":"ok","ok":true,"supabase":"connected"}`
- `/r/missing-slug-does-not-exist-00000000`: HTTP `404`, `Cache-Control: private, no-store, max-age=0`, `Referrer-Policy: no-referrer`, `X-Robots-Tag: noindex, nofollow`
- Legacy route redirects: `/templates` (`307 -> /preview`), `/master-bank` (`307 -> /profile`), `/published` (`307 -> /dashboard?filter=published`)
- Unauthenticated API access: `GET /api/resumes`, `GET /api/master-bank`, `GET /api/account`, `GET /api/onboarding`, `DELETE /api/account` all returned HTTP `401`
- Global security headers confirmed across probed routes: `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, and `Content-Security-Policy`

### B. Web Vitals, Accessibility & Overflow (`1440x900` 3-run medians + `320px/390px/768px`)
- `/` (`1440x900`): median load `881ms` (down from `1012ms`), TTFB `10ms`, FCP/LCP `200ms` (down from `336ms`), CLS `0`, `0px` overflow, `landmarks: { headers: 1, mains: 1, navs: 2, footers: 1 }`, `"Forgot password?"` button: `115x28px`, `0` console/page/API errors.
- `/preview` (`1440x900`): median load `910ms`, TTFB `28ms`, FCP/LCP `192ms`, CLS `0.0902`, `0px` overflow, `landmarks: { headers: 1, mains: 1, navs: 1, footers: 0 }`, `0` console/page/API errors.
- `/help` (`1440x900`): median load `781ms`, TTFB `12ms`, FCP/LCP `224ms`, CLS `0`, `0px` overflow, `landmarks: { headers: 1, mains: 1, navs: 1, footers: 0 }`, `0` console/page/API errors.
- `/sign-in` (`1440x900`): median load `866ms`, TTFB `32ms`, FCP/LCP `208ms`, CLS `0`, `0px` overflow, `"Forgot password?"` button: `115x28px`, `0` console/page/API errors.
- Mobile/Tablet (`320px`, `390px`, `768px`): `0px` horizontal overflow on `/`, `/preview`, `/help`, `/sign-in`; interactive controls meet `>= 24px` (excluding visually hidden skip links and inline footer prose link `Help Guide` under WCAG 2.2 SC 2.5.8 Inline exception).

## 3. Playwright End-to-End Test Suite (`npx playwright test --reporter=list`)
- **Result:** `25 passed`, `7 failed` (`2.0m`, single Chromium worker `chromium-1243`, zero skipped)
  - `tests/e2e/dashboard-layout.spec.ts`: `3/3` passed
  - `tests/e2e/help-redesign.spec.ts`: `5/5` passed
  - `tests/e2e/merged-published-resumes.spec.ts`: `3/3` passed
  - `tests/e2e/performance-caching.spec.ts`: `3/3` passed
  - `tests/e2e/preview-redesign.spec.ts`: `2/2` passed
  - `tests/e2e/profile-redesign.spec.ts`: `2/2` passed
  - `tests/e2e/settings-redesign.spec.ts`: `6/6` passed
  - `tests/e2e/workspace.spec.ts`: `1/8` passed (`line 34` mobile homepage navigation/preview); `7` live-emulator specs (`lines 61, 73, 116, 170, 207, 235, 246`) failed immediately on `connect ECONNREFUSED 127.0.0.1:9099` due to inactive Docker Desktop / Firebase Auth Emulator daemon (`AUD-ENV-001`).
