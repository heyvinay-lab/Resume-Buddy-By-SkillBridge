# Performance, Core Web Vitals & SEO Report

## 1. Production Build & Timing Measurements (`http://localhost:3109`, `next start`, `1440x900`)

| Route | HTTP Status | TTFB (ms) | FCP (ms) | LCP / CLS (`CYCLE_003` PerfObserver) | Landmarks (`h/n/m/f`) | Canonical / Robots |
|---|---|---|---|---|---|---|
| `/` (Light / Dark) | `200` | `8–9` | `252–288` | LCP `288ms`, CLS `0` | `1 / 2 / 1 / 1` | Canonical `/`, Indexable |
| `/preview` (Light / Dark) | `200` | `9–13` | `80–112` | LCP `112ms`, CLS `0.0399` | `1 / 2 / 1 / 0` | Canonical `/preview`, Indexable |
| `/sign-in` (Light / Dark) | `200` | `9–12` | `64–92` | LCP `124ms`, CLS `0` | `1 / 0 / 1 / 0` | `noindex, nofollow` |
| `/help` (Light / Dark) | `200` | `14` | `100` | LCP `100ms`, CLS `0` | `1 / 3 / 1 / 1` | Canonical `/help`, Indexable |
| `/privacy`, `/terms`, `/contact`, `/about` | `200` | `4–54` | `48–136` | — | `1 / 3 / 1 / 1` | Canonical & OG complete |
| `/r/nonexistent-audit-slug-999` | **`404`** | `10–15` | `156–160` | — | `1 / 2 / 1 / 1` | `noindex, nofollow` (`private, no-store`) |

## 2. Production Optimization & Packaging Notes

- **Smart Auto Fit Solver Cost:** Synchronous binary-search passes capped at `<= 10` per structural/content settle, debounced (`85ms` + `requestAnimationFrame`), and `ResizeObserver` observes width-only changes on the outer container to prevent vertical measurement feedback loops (`ResumeRenderer.tsx`).
- **Next.js Production Bundle (`CYCLE_004` `npm run build`):** All `30` app routes built cleanly (`1.3s` compile, `3.2s` TypeScript check, `0.9s` static prerender across `11` workers).
- **SEO Health (`sitemap.ts` & `robots.ts`):**
  - `robots.txt` disallows `/api/`, `/sign-in`, `/create`, `/dashboard`, `/onboarding`, `/profile`, `/master-bank`, `/tailor`, `/resumes/`, `/published`, `/settings` and references the sitemap.
  - `sitemap.xml` includes `/`, `/preview`, `/about`, `/help`, `/privacy`, `/terms`, and `/contact` plus opt-in `index: true` public resumes.
  - Scoping `loading.tsx` into `src/app/(workspace)/loading.tsx` eliminated HTTP `200` soft-404s on revoked/missing `/r/[slug]` pages and HTTP `200` meta-refresh responses on `/templates` -> `/preview` (`307`) and `/master-bank` -> `/profile` (`307`).
- **Not Measured Live:** Formal Lighthouse multi-page PSI score and live Chromium INP interaction trace across authenticated studio typing sessions require interactive logged-in Chromium instrumentation.
