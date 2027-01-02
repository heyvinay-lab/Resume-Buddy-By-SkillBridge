# Resume Buddy Performance Baseline

Captured prior to optimization changes on branch `performance/resume-buddy-optimization` using `scratch/perf-baseline.mjs` against unmodified Next.js `16.4.6` production (`next start`, `127.0.0.1:3100`, `baseline-prod.json`) and development (`next dev`, `127.0.0.1:3102`, `baseline-dev.json`) builds.

## 1. Cold Public Route Baselines (5 runs per route, medians)

### Production (`next start` — `127.0.0.1:3100`)

| Route | Total (ms) | TTFB (ms) | DCL (ms) | Load (ms) | FCP (ms) | LCP (ms) | Max CLS | TBT (ms) | JS Transfer (B) | Total Reqs | API Reqs | Third-Party Auth Reqs |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| `/` | 869 | 10 | 80 | 237 | 208 | 208 | 0 | 26 | 293,960 | 31 | 0 | 0 |
| `/preview` | 943 | 41 | 133 | 263 | 240 | 240 | 0.0902 | 4 | 375,570 | 35 | 0 | 0 |
| `/help` | 783 | 13 | 82 | 231 | 196 | 196 | 0 | 26 | 278,936 | 24 | 0 | 0 |
| `/sign-in` | 808 | 29 | 93 | 198 | 180 | 180 | 0 | 0 | 285,358 | 30 | 0 | 0 |

### Development (`next dev` — `127.0.0.1:3102`)

| Route | Total (ms) | TTFB (ms) | DCL (ms) | Load (ms) | FCP (ms) | LCP (ms) | Max CLS | TBT (ms) | JS Transfer (B) | Total Reqs | Observed Unoptimized Auth Chunk |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---|
| `/` | 1112 | 107 | 252 | 414 | 324 | 324 | 0 | 53 | 1,245,933 | 37 | `@firebase_auth_dist_esm` chunk loaded on unauthenticated landing |
| `/preview` | 966 | 90 | 220 | 396 | 256 | 256 | 0.0902 | 112 | 1,630,966 | 39 | `@firebase_auth_dist_esm` chunk loaded |
| `/help` | 1007 | 149 | 280 | 434 | 324 | 324 | 0 | 58 | 1,215,832 | 34 | `@firebase_auth_dist_esm` chunk loaded on static FAQ |
| `/sign-in` | 936 | 92 | 199 | 366 | 240 | 408 | 0 | 49 | 1,221,312 | 34 | `@firebase_auth_dist_esm` chunk loaded |

## 2. Authenticated `/dashboard` Warm Reloads (5 runs, 12 synthetic resumes, `0ms` mocked API/auth latency)

| Metric | Production (`next start`) | Development (`next dev`) |
|---|---:|---:|
| Median `summaryQueuedRelMs` | `186ms` (sample 0: `346ms`) | `410ms` (sample 0: `454ms`) |
| Median `visibleMs` | `309ms` (sample 0: `457ms`) | `548ms` (sample 0: `607ms`) |
| JS Transfer Bytes | `350,954 B` | `1,494,282 B` |
| JS Heap Range (MB) | `16.13` → `31.96` | `49.58` → `100.65` |
| Cold Redirect to `/sign-in` (3 runs) | `524ms`, `243ms`, `232ms` | `796ms`, `538ms`, `533ms` |

## 3. Production Baseline Workspace SPA Transitions

| Transition | Duration (ms) | Triggered API Calls |
|---|---:|---|
| `/dashboard` → `/profile` | 883 | `GET /api/master-bank` |
| `/profile` → `/dashboard` | 91 | `[]` |
| `/dashboard` → `/resumes/[id]` | 880 | `GET /api/resumes/00000000-1111-4111-8111-111111111111` |
| `/resumes/[id]` → `/dashboard` | 83 | `[]` |
| `/dashboard` → `/preview` | 165 | `[]` |
| `/preview` → `/dashboard` | 108 | `[]` |
| `/dashboard` → `/settings` | 101 | `GET /api/account` |
| `/dashboard` → `/help` | 116 | `[]` |

## 4. Reported Live Production / Local Dev User Timing Reference

Confirmed in Chrome DevTools on `localhost:3000/dashboard` (`next dev`):
- `GET /api/resumes?view=summary` queued/started at `2.67s`, server response wait `2.29s`, total request `2.30s`, completing `~4.97s` from navigation start (~`2.3 KB` gzip payload, `Cache-Control: private, no-store`).
- Concurrent external calls on mount included Firebase `accounts:lookup`, `getProjectConfig`, and auth iframe initialization (~`50–51` total requests in dev).
