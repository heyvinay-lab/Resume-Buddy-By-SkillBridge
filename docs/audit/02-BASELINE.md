# 02 — Pre-Fix System Baseline

Captured on branch `audit/resume-buddy-quality-hardening` (`f4fdbb2` + current working tree) prior to audit fixes.

## Static & Unit Gates
- `npm run typecheck` (`next typegen && tsc --noEmit`): **PASS** (exit `0`)
- `npm run lint` (`eslint`): **PASS** (exit `0`, `0` errors/warnings)
- `npm test` (`vitest run`): **PASS** (`21` files, `129` tests passed, duration `4.52s`)
- `npm audit --json`: **PASS** (`0` vulnerabilities across all severities)
- `npm run build` (`next build`): **PASS** (`30` routes built cleanly; `50` client JS chunks totaling `2,479,796` bytes)

## Automated E2E Baseline (`next start -H 127.0.0.1 -p 3100`)
- Command: `npx playwright test --reporter=list` (`chromium-1243`)
- Result: **`25` passed, `7` failed** (duration `2.0m`)
  - Passing suites: `dashboard-layout.spec.ts` (`3/3`), `help-redesign.spec.ts` (`5/5`), `merged-published-resumes.spec.ts` (`3/3`), `performance-caching.spec.ts` (`3/3`), `preview-redesign.spec.ts` (`2/2`), `profile-redesign.spec.ts` (`2/2`), `settings-redesign.spec.ts` (`6/6`), `workspace.spec.ts` homepage spec (`1/1`)
  - Blocked/failed specs: `workspace.spec.ts` lines `61, 73, 116, 170, 207, 235, 246` -> all `7` failed immediately on `connect ECONNREFUSED 127.0.0.1:9099` (Docker Desktop daemon stopped -> Firebase Auth Emulator not running)

## Production HTTP Boundaries & Desktop/Mobile Web Vitals (`127.0.0.1:3100`)
- `/api/health`: `200`, `241ms`, `Cache-Control: no-store, max-age=0`, `{ status: "ok", supabase: "connected" }`
- Unauthenticated `/api/resumes`, `/api/master-bank`, `/api/account`, `/api/onboarding`: `401` cleanly (`6ms–82ms`)
- Missing `/r/missing-slug-does-not-exist-00000000`: `404`, `Cache-Control: private, no-store, max-age=0`, `Referrer-Policy: no-referrer`, `X-Robots-Tag: noindex, nofollow`
- Redirects `/templates` (`307 -> /preview`), `/master-bank` (`307 -> /profile`), `/published` (`307 -> /dashboard?filter=published`)
- Desktop `1440x900` 3-run medians (0 console errors, 0 page errors, 0 failed API calls):
  - `/`: load `1012ms`, TTFB `9ms`, FCP/LCP `336ms`, CLS `0`, JS transfer `294,068B`, `0px` overflow
  - `/preview`: load `919ms`, TTFB `31ms`, FCP/LCP `256ms`, CLS `0.0902`, JS transfer `375,616B`, `0px` overflow
  - `/help`: load `778ms`, TTFB `11ms`, FCP/LCP `208ms`, CLS `0`, JS transfer `279,075B`, `0px` overflow
  - `/sign-in`: load `835ms`, TTFB `30ms`, FCP/LCP `196ms`, CLS `0`, JS transfer `285,447B`, `0px` overflow
- Mobile/Tablet (`320px`, `390px`, `768px`): `0px` horizontal overflow across `/`, `/preview`, `/help`, `/sign-in`. Touch target scan flagged `Forgot password?` on `/` & `/sign-in` at `103x16px` (<24px WCAG 2.2 AA threshold).
