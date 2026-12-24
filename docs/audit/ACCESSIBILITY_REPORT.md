# Accessibility Report (WCAG 2.2 AA Audit)

## 1. Automated & Live Chromium Accessibility Findings

| Dimension | Baseline Result | Post-Repair (`CYCLE_001`) Result |
|---|---|---|
| **Color Contrast (`>=4.5:1` body, `>=3:1` large)** | `0` contrast failures across 80 sampled nodes × 10 routes × Light/Dark | **`0` contrast failures** in both Light & Dark (`http://localhost:3109`) |
| **Landmarks (`<header>`, `<nav>`, `<main>`, `<footer>`)** | `header: 2` on `/` & `/preview` (`PortfolioClassicTemplate` `<header>`); `0/0/0/0` on 404 | **`header: 1`** on every route (`/` .. `/contact`); custom `not-found.tsx` exposes **`1 / 2 / 1 / 1`** |
| **Heading Hierarchy (`<h1>` uniqueness & order)** | Single `<h1>` cleanly ordered on all static routes; bare `"404"` on `/r/missing` | Single descriptive `<h1>` across all routes (`0` skipped heading levels) |
| **Keyboard Focus & Navigation** | `Tab` traversal reaches interactive controls with visible emerald ring outlines; Escape closes mobile drawer | Preserved; `HomeThemeSwitcher` supports `ArrowLeft`/`ArrowRight` roving radio keys; `CYCLE_003` live `390x844` drawer test confirmed `dialogVisible: true`, `dialogClosedAfterEsc: true`, `focusReturnedToTrigger: true` |
| **400% Zoom Reflow (`320x256`)** | Not measured separately at baseline | `CYCLE_003` verified `0px` horizontal overflow across `/`, `/preview`, `/sign-in` in both Light & Dark |
| **Control Labeling & Images** | `0` unlabelled icon buttons/links; `0` missing `alt` attributes | `0` unlabelled controls; decorative SVG icons carry `aria-hidden="true"` |
| **Mobile Touch Targets (`<= 480px`)** | `Show password` (`32x32`), `A4` (`37x32`), `HomeThemeSwitcher` (`28x28`) | Raised `AuthCard` `Show password` and `TemplatePreview` `A4` to `40x40px`; added expanded hit target (`::before -inset-1.5` -> `40x40px` tap zone) on compact `28x28px` theme pill (WCAG 2.2 `2.5.8` compliant) |
| **Reduced Motion** | `MotionConfig reducedMotion="user"` and CSS `@media (prefers-reduced-motion: reduce)` verified | Verified intact across logo keyframes & Framer Motion transitions |

## 2. Verification Scope Limitation

`@axe-core/playwright` was not installed in `package.json`, so live DOM accessibility verification used an automated Playwright contrast/landmark/heading/label/focus/touch-target auditor across all 10 unauthenticated routes in Light and Dark modes.
