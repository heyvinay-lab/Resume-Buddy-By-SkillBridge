# Resume Buddy by SkillBridge — Public Website Intelligence & Trust Architecture Report

**Date:** 2026-12-22
**Target Production Origin:** `https://resume-buddy-sand.vercel.app`
**Baseline External Assessment Noted by Owner:** 68/100 AI-generated website risk (third-party diagnostic)

---

## 1. Original External Audit Findings

1. Generic and anonymous marketing copy.
2. Multiple H1 headings.
3. Missing Organization structured data.
4. Minimal structured data vocabulary.
5. No visible founder identity.
6. No meaningful articles or educational resources.
7. No substantive case studies.
8. Limited original experience-based content.
9. Unclear product positioning.
10. Insufficient information for search engines and AI systems to understand the product.

---

## 2. Independently Confirmed Issues

1. **Generic Copy & Weak Positioning (`/` and `/opengraph-image`):** `src/app/page.tsx` previously opened with `"One permanent profile. Tailored resumes for every role."`, numbered cards (`01..04`), `"Built like a document tool, not a bloated AI wrapper"`, decorative radial glow & orbital circles, and `src/app/opengraph-image.tsx` used the phrase `"Unlock better opportunities."`
2. **Missing Organization & Expanded Schema.org Graph:** `/` previously emitted only one unlinked `WebApplication` JSON-LD object with no `Organization`, `WebSite`, `WebPage`, `FAQPage`, or `@id` entity graph; `/about`, `/privacy`, `/terms`, `/contact`, `/help`, and `/preview` emitted no JSON-LD.
3. **Zero Educational Content & Worked Examples:** `/guides`, `/guides/[slug]`, `/how-it-works`, and `/resume-examples` did not exist.
4. **Thin Policy & About Pages:** `/about` previously contained only ~80 words (`src/app/(marketing)/[info]/page.tsx`) with zero explanation of SkillBridge, evidence-grounded AI handling, or privacy boundaries.
5. **Lack of Non-Logged-In Product Tailoring Demonstration:** Visitors could see an `Alex Morgan` thumbnail switcher on `/`, but could not inspect how job requirements, diff approvals, or missing qualification warnings actually behave before signing in.
6. **Canonical & Sitemap Completeness:** `src/app/sitemap.ts` excluded educational resources (`/guides/*`, `/how-it-works`, `/resume-examples`) and omitted stable curated `lastModified` dates; `src/lib/config/site.ts` did not guard against `127.0.0.1`/`localhost` leaking via `APP_URL`.

---

## 3. False Positives

- **External Finding #2 ("Multiple H1 headings"):** Direct inspection of the rendered DOM prior to editing confirmed `/` rendered **1 `<h1>`** (`#hero-heading`), because `ResumeRenderer` already defaulted `headingTag` to `"h2"` and `AuthCard` defaulted `headingLevel` to `"h2"`. Likewise `/preview`, `/help`, `/sign-in`, `/about`, `/privacy`, `/terms`, `/contact`, and `/r/[slug]` each rendered 1 `<h1>`. Our verification suite enforces `h1Count === 1` across all 18 indexable public routes.
- **Core App Capability Gaps:** The underlying 12-section Career Profile, import parsing, evidence-checked AI diffs, PII stripping, selectable A4 PDF & Word exports, and `noindex` link controls already functioned properly—they were simply under-documented publicly.

---

## 4. Changes Implemented

- **Homepage Redesign (`src/app/page.tsx`, `src/components/home/HomeStudioShowcase.tsx`, `src/components/home/HomeFooter.tsx`, `src/components/home/home-redesign.css`, `src/app/opengraph-image.tsx`):**
  - Updated H1 to `"Build a resume that fits the job."`, supporting copy to `"Add your experience once, create different resumes for different roles, and review every AI suggestion before you use it."`, and CTAs to `"Build my resume"` and `"See a sample resume"`.
  - Removed orbital decorative hero circles, radial blur chrome, cliché wording, and numbered hero/capability feature cards while preserving `#34D399` emerald accents, warm neutral canvas, light/dark themes, existing `SharedHeader`, and `LandingAccess`.
  - Replaced static preview tabs with an interactive zero-cost **Synthetic Tailoring Demonstration** (`Java Backend Intern`, `Product Coordinator`, `Student (No Work History)`) featuring toggleable diff acceptance (`Accepted (click to revert)` / `Original kept`) and transparent gap alerts.
  - Added a verified capability/boundary table, privacy & AI handling summaries, curated guide/example links, FAQ accordions matching `FAQPage` JSON-LD, and multi-column credible footer links.
- **Trust, Architecture, Educational Guides & Worked Scenarios:**
  - Built [`/how-it-works`](file:///c:/Users/vinay/Downloads/Resume%20Buddy%20By%20SkillBridge/src/app/how-it-works/page.tsx), expanded [`/about`](file:///c:/Users/vinay/Downloads/Resume%20Buddy%20By%20SkillBridge/src/app/(marketing)/%5Binfo%5D/page.tsx), [`/privacy`](file:///c:/Users/vinay/Downloads/Resume%20Buddy%20By%20SkillBridge/src/app/(marketing)/%5Binfo%5D/page.tsx), [`/terms`](file:///c:/Users/vinay/Downloads/Resume%20Buddy%20By%20SkillBridge/src/app/(marketing)/%5Binfo%5D/page.tsx), and [`/contact`](file:///c:/Users/vinay/Downloads/Resume%20Buddy%20By%20SkillBridge/src/app/(marketing)/%5Binfo%5D/page.tsx).
  - Created [`/guides`](file:///c:/Users/vinay/Downloads/Resume%20Buddy%20By%20SkillBridge/src/app/guides/page.tsx) and 8 static-generated guides under [`/guides/[slug]`](file:///c:/Users/vinay/Downloads/Resume%20Buddy%20By%20SkillBridge/src/app/guides/%5Bslug%5D/page.tsx).
  - Created [`/resume-examples`](file:///c:/Users/vinay/Downloads/Resume%20Buddy%20By%20SkillBridge/src/app/resume-examples/page.tsx) with 6 explicitly labeled synthetic candidate scenarios mapped to guides and templates.
- **Technical SEO, Schema.org, Robots, Sitemap & AI Retrieval:**
  - Added centralized JSON-LD helpers (`src/lib/seo/schema.ts`, `src/components/seo/JsonLd.tsx`), canonical origin sanitizer (`src/lib/config/site.ts`), permanently consolidated `/templates` -> `/preview` (`permanentRedirect`), added route schemas onto `/preview` and `/help`, separated crawler policies cleanly in `robots.ts`, expanded `sitemap.ts` with curated revision dates, and added supplementary `/llms.txt`.

---

## 5. Added & Modified Files

- **Modified:** `src/lib/config/site.ts`, `src/app/page.tsx`, `src/app/opengraph-image.tsx`, `src/app/(marketing)/[info]/page.tsx`, `src/app/preview/page.tsx`, `src/app/templates/page.tsx`, `src/app/help/page.tsx`, `src/app/robots.ts`, `src/app/sitemap.ts`, `src/components/home/HomeStudioShowcase.tsx`, `src/components/home/HomeFooter.tsx`, `src/components/home/MarketingChrome.tsx`, `src/components/home/home-redesign.css`, `tests/e2e/workspace.spec.ts`
- **Created:** `src/lib/seo/schema.ts`, `src/components/seo/JsonLd.tsx`, `src/lib/content/public-facts.ts`, `src/lib/content/guides.ts`, `src/lib/content/case-studies.ts`, `src/app/how-it-works/page.tsx`, `src/app/guides/page.tsx`, `src/app/guides/[slug]/page.tsx`, `src/app/resume-examples/page.tsx`, `src/app/llms.txt/route.ts`, `tests/public-trust-seo.test.ts`, `tests/e2e/public-trust-seo.spec.ts`, `docs/PUBLIC_WEBSITE_TRUST_SEO_REPORT.md`

---

## 6. Public Route Inventory

| Route | Render Mode | Indexable | Primary Entity / Schema |
|---|---|---|---|
| `/` | Static (`○`) | Yes | `Organization`, `WebSite`, `WebApplication`, `WebPage`, `FAQPage` |
| `/how-it-works` | Static (`○`) | Yes | `Organization`, `WebSite`, `WebApplication`, `WebPage`, `BreadcrumbList` |
| `/about` | SSG (`●`) | Yes | `Organization`, `WebSite`, `WebApplication`, `AboutPage`, `BreadcrumbList` |
| `/privacy`, `/terms`, `/contact` | SSG (`●`) | Yes | `Organization`, `WebSite`, `WebPage` / `ContactPage`, `BreadcrumbList` |
| `/guides` | Static (`○`) | Yes | `Organization`, `WebSite`, `CollectionPage`, `BreadcrumbList` |
| `/guides/[slug]` (8 paths) | SSG (`●`) | Yes | `Organization`, `WebSite`, `WebPage`, `Article`, `BreadcrumbList` |
| `/resume-examples` | Static (`○`) | Yes | `Organization`, `WebSite`, `CollectionPage`, `BreadcrumbList` |
| `/preview` | Dynamic (`ƒ` params) | Yes | `Organization`, `WebSite`, `WebApplication`, `WebPage`, `BreadcrumbList` |
| `/help` | Static (`○`) | Yes | `Organization`, `WebSite`, `WebPage`, `BreadcrumbList` |
| `/templates` | Dynamic Redirect (`308`) | Consolidated -> `/preview` | Redirects permanently to `/preview` |
| `/llms.txt` | Plain-text route | Supplementary | Plain-text public URL index |
| `/r/[slug]` | Dynamic (`ƒ`) | Owner opt-in (`noindex` default) | Candidate public resume view |

---

## 7. Heading Hierarchy Before and After

- **Before (`/`):** Single `<h1>` ("One permanent profile..."), followed by abstract capability/FAQ `<h2>` / `<h3>` cards.
- **After (`/` and all 18 public routes):** Playwright audited every public route and verified **exact `h1Count === 1`** per route cleanly descending `H1 -> H2 -> H3 -> H4`, with interactive resume demos kept under `<article>` / `<h3>` / `<h4>` and `<main>` landmarks on all public views.

---

## 8. Structured Data Implementation

- Single connected `@graph` anchored on `https://resume-buddy-sand.vercel.app/#organization` (`SkillBridge`), `/#website` (`Resume Buddy by SkillBridge`), and `/#application` (`WebApplication`).
- Strictly excludes fabricated founder `Person` records, fake `aggregateRating`, fake `Review`, speculative `offers`, and hidden `FAQPage` items.

---

## 9. Technical SEO Improvements

- Canonical URL sanitizer (`resolveCanonicalOrigin`) rejects `127.0.0.1`, `localhost`, and Vercel branch preview domains while keeping local harnesses functional.
- Permanently consolidated `/templates` (`308`) to `/preview`, eliminating duplicate template routes.
- Updated `sitemap.ts` with all public editorial URLs, guide routes with genuine `dateModified` metadata, zero hardcoded build-time `new Date()`, and DB opt-in filtering for `/r/[slug]`.
- Separated `robots.ts` policy groups for search engines (`Googlebot`, `Bingbot`, `Applebot`, `*`), AI retrieval/search (`OAI-SearchBot`, `ChatGPT-User`, `Claude-SearchBot`, `Claude-User`, `PerplexityBot`, `Perplexity-User`), and foundation training (`GPTBot`, `ClaudeBot`, `Google-Extended`), while blocking `/api/` and private workspace/auth paths across all groups.
- Verified full readability across `/` and `/guides/ats-friendly-resume` cleanly when JavaScript is disabled (`javaScriptEnabled: false`).

---

## 10. Content Improvements

- Added 8 original guides (`/guides/*`) and 6 clearly labeled synthetic workflow walkthroughs (`/resume-examples`) written specifically around verified Resume Buddy workflows (no paid experience student resumes, Java internship filtering, product coordination reframing, mandatory qualification gap warnings, PDF reading order checks, and side-by-side AI suggestion approval).
- Updated Privacy Policy and How It Works to document exact verified PII omissions in tailoring/editing vs full-resume import parsing.

---

## 11. Performance & Automated Test Results (Run After Final Edit)

- **`npx tsc --noEmit`:** Passed (`0` errors).
- **`npm run lint`:** Passed (`0` errors, `0` warnings).
- **`npm test`:** **31 / 31 test files, 205 / 205 tests passed** (`5.63s`).
- **`npm run build`:** Passed (`Compiled successfully in 1486ms`, TypeScript `3.7s`, `44/44` static pages generated in `1065ms`, exit code `0`).
- **Playwright Core Suite vs Live Production Build (`next start` @ `http://localhost:3000`):**
  - **24 / 24 tests passed** across 10 core E2E files (`public-trust-seo.spec.ts`, `preview-redesign.spec.ts`, `auth-redesign.spec.ts`, `dashboard-layout.spec.ts`, `pdf-export.spec.ts`, `performance-caching.spec.ts`, `profile-redesign.spec.ts`, `tailoring-engine.spec.ts`, `v1-onboarding.spec.ts`, `v1-stabilization.spec.ts`), plus `workspace.spec.ts:34` (`homepage navigation`) passed in `1.8s` (`0` console errors, `0` page errors, `0` API calls from public routes).
  - Production Browser Metrics captured on `/` (`HOME_PERF_METRICS`): **`lcpMs: 72 ms`, `cls: 0`, `ttfbMs: 4 ms`** on localhost Chrome production build (note: lab localhost measurements; real-user field latency over public networks depends on network/CDN proximity).
  - Verified `0px` horizontal overflow across **all 14 viewports (`320px–2560px`)** across `/`, `/how-it-works`, `/guides/ats-friendly-resume`, `/resume-examples`, and `/about`.

---

## 12. Desktop & Mobile Screenshots

Captured in `C:/Users/vinay/.gemini/antigravity/brain/0723d7f8-49f4-40d5-8a98-7983b3a41668/public-trust-seo/`:
- `home-desktop-1440-light.png` & `home-desktop-1440-dark.png`
- `home-demo-desktop-1440-light.png`
- `home-mobile-390-light.png` & `home-mobile-390-dark.png`
- `guide-ats-desktop-1440-light.png`
- `about-desktop-1440-light.png`
- `examples-mobile-390-light.png`

---

## 13. Remaining Owner Verification Requirements

1. **Legal Entity & Parent Organization:** Confirm official legal organization name (`SkillBridge` vs registered entity), business jurisdiction, whether `LeoArc` should appear as `parentOrganization`, and whether a custom domain replaces `resume-buddy-sand.vercel.app`.
2. **Verified Founder Identity & Story:** Supply and approve the creator's public name, role, verified portfolio/GitHub/LinkedIn URLs, and answers to the 5 founder interview questions before adding `Person` / `founder` Schema.org metadata or biographical copy on `/about`:
   1. What problem originally inspired Resume Buddy?
   2. What difficulties did you experience while creating resumes?
   3. Why did you choose a reusable Career Profile?
   4. What makes Resume Buddy different?
   5. How should AI assist users without misrepresenting them?
3. **Production Support Inbox:** Set a monitored `SUPPORT_EMAIL` environment variable so `/contact` and `Organization.contactPoint` publish a verified support address.
4. **Pricing Disclosure & Training Crawler Policy:** Confirm whether free/tier usage limits should be stated publicly (or marked cleanly with `offers` schema), and confirm whether foundation model training crawlers (`GPTBot`, `ClaudeBot`, `Google-Extended`) should remain allowed or switched to `Disallow: /` in `src/app/robots.ts`.

---

## 14. Remaining Legal Review Requirements

- Review [`/privacy`](file:///c:/Users/vinay/Downloads/Resume%20Buddy%20By%20SkillBridge/src/app/(marketing)/%5Binfo%5D/page.tsx) and [`/terms`](file:///c:/Users/vinay/Downloads/Resume%20Buddy%20By%20SkillBridge/src/app/(marketing)/%5Binfo%5D/page.tsx) with legal counsel against target user jurisdictions (for example DPDP / GDPR / CCPA applicability), data retention timelines, and third-party subprocessor terms across Firebase Authentication, Supabase, Vercel, Google Gemini API, and Groq.

---

## 15. Remaining Limitations

- **External Audit Tool & Google Rich Results:** External third-party diagnostic SaaS checks and live Google Search Console URL Inspections were not re-run from local `localhost`; final third-party score changes can only be observed after deploying approved changes to production. No search rankings or AI citation placements are guaranteed.
- **No Built-In Search Console Analytics / Lighthouse CLI Binary:** Chromium performance timing (`LCP`, `CLS`, `TTFB`) was measured directly on the production `next start` server; standalone Lighthouse CLI audits against production CDN deployments remain a post-deploy verification step.
