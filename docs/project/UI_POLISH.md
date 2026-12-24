# UI Polish — Permanent Design Engineering Standards

Permanent UI craftsmanship standards for Resume Buddy by SkillBridge, shared by Codex and Antigravity contributors across all future UI, layout, SEO, and performance updates.

## 1. Visual Identity & Surface Preservation
- Preserve Resume Buddy's approved visual identity: `#34D399` emerald accent, `#047857` accessible ink-safe emerald accent, `#F7F6F2` warm light canvas, `#0B0B0F` dark canvas, orbital drafting rings (`.rb-home-hero-backdrop`, `.rb-home-orbital-ring`), dotted editor backdrop (`.studio-desk-bg`), floating pill Liquid Glass navigation (`.rb-liquid-glass*`), `Logo`, and `BrandLoader`.
- Never strip, flatten, or degrade existing approved backgrounds or animations. When optimizing frames, keep animations on GPU compositor properties instead of removing visual polish.

## 2. Spacing Rhythm & Alignment
- Use the standardized spacing rhythm: `4, 8, 12, 16, 20, 24, 32, 40, 48, 64, 80, 96px`.
- Maintain consistent horizontal content anchors, avoid unnecessary nested wrappers/divider borders, and keep optical vertical balance across mobile through ultrawide viewports.

## 3. Centralized OKLCH Semantic Tokens (`src/app/globals.css`)
- Define surface, brand, neutral, focus, shadow, radius, and status tokens once in `src/app/globals.css` (`@theme`, `:root`, `.dark`):
  - Brand & Accent (`160` hue): `--color-brand`, `--color-brand-hover`, `--color-brand-soft`, `--color-accent`, `--color-accent-soft`, `--color-primary`, `--color-primary-hover`, `--color-primary-ink`.
  - Surfaces & Text: `--color-canvas`, `--color-surface`, `--color-surface-subtle`, `--color-elevated`, `--color-ink`, `--color-ink-muted`, `--color-border`.
  - Distinct Semantic States (never reuse brand green for warnings or errors): `--color-success*`, `--color-warning*`, `--color-error*`, `--color-focus`.
  - Depth, Radius & Timing: `--shadow-card`, `--shadow-elevated`, `--radius-card` (`16px`), `--radius-panel` (`20px`), `--radius-dialog` (`24px`), `--duration-micro` (`150ms`), `--duration-interactive` (`180ms`), `--duration-dropdown` (`210ms`), `--duration-dialog` (`240ms`).

## 4. Typography & PDF Rendering Isolation
- Public and workspace UI uses `Space Grotesk` (`--font-display`), `Inter` (`--font-sans`), `Source Serif 4` (`--font-serif`), and `IBM Plex Mono` (`--font-mono`).
- Apply `text-wrap: balance` to UI headings (`h1..h3`), `text-wrap: pretty` to editorial body copy, `hanging-punctuation: first allow-end` to editorial blockquotes, and `tabular-nums` to metrics, counters, scores, and table numbers.
- **Strict PDF Firewall:** Never apply UI balance/pretty/clamp overrides inside `.resume-flow`, `.resume-page`, `.resume-page-sheet`, `.resume-container`, `.resume-print-root`, or `@media print`. Selectable-text PDF pagination and ATS layout take absolute priority.

## 5. GPU-Composited Motion & FPS Verification
- Animate exclusively compositor-friendly properties (`transform`, `opacity`). Do not transition layout geometry (`width`, `height`, `top`, `left`, `margin`), `filter: blur(...)`, or full-surface `box-shadow` changes alongside theme switches or glass bars.
- Duration budgets:
  - Micro-interactions: `120–180ms`
  - Interactive controls & theme switcher: `150–220ms`
  - Dropdowns & popovers: `180–250ms`
  - Modals & dialogs: `200–300ms`
- Always honor `@media (prefers-reduced-motion: reduce)` globally and via Framer Motion `<MotionConfig reducedMotion="user">`.
- Verify theme switches and scroll animations in headless Chromium using `requestAnimationFrame` delta telemetry (`target ~60 FPS`, zero `>24ms` dropped frames on theme toggle).

## 6. Metadata, Icons & `1200×630` Social Preview
- Use `buildPublicMetadata` (`src/lib/seo/metadata.ts`) across all public routes (`/`, `/preview`, `/how-it-works`, `/guides`, `/guides/[slug]`, `/resume-examples`, `/help`, `/about`, `/privacy`, `/terms`, `/contact`) so initial SSR HTML contains unique titles, descriptions, canonical URLs, Open Graph tags, and Twitter `summary_large_image` cards with `/opengraph-image`.
- Maintain `src/app/layout.tsx` `viewport.themeColor` (`#F7F6F2` light / `#0B0B0F` dark), `src/app/icon.tsx`, `src/app/apple-icon.tsx` (`180×180`), and `src/app/opengraph-image.tsx` (`1200×630` branded visual card with synthetic demo layout and zero personal PII).
- Keep `(workspace)/` and non-indexed `/r/[slug]` pages protected with `robots: { index: false, follow: false }` and generic social metadata free of personal resume content.

## 7. Accessibility, Touch Targets & 13-Viewport QA
- Mobile (`<640px`) buttons, links, menu triggers, and toggles must maintain at least `44×44px` interactive hit targets while preserving compact desktop density at `sm:`+.
- Verify every change across all 13 viewports (`320, 360, 375, 390, 412, 430, 768, 1024, 1280, 1366, 1440, 1920, 2560px`) in Light and Dark themes with `0` console/hydration errors, `0` horizontal overflow (`scrollWidth <= innerWidth`), keyboard focus visibility, and before/after screenshot inspection.
