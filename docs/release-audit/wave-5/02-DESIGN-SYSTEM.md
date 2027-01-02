# Wave 5 — Design System & Semantic Token Alignment

**Date:** `2026-12-24`  
**Canonical Token Source:** `src/app/globals.css` (Tailwind CSS v4 `@theme`, `:root`, `.dark`).

## 1. Strict Separation Boundary
- **Application UI Tokens:** Defined centrally in `src/app/globals.css` using OKLCH tonal ramps on hue `160` (`#34D399` primary brand fill, `#047857` ink-safe light-mode accent text, warm `#F7F6F2` light canvas, `#0B0B0F` dark canvas).
- **Resume Document Template Tokens:** Isolated strictly inside `PortfolioClassicTemplate` / `.resume-page*` / `.resume-flow` / `.resume-print-root` / `@media print`. Switching application themes never recolors user-created resumes, and legacy `#7f13ec` inside resume accent presets remains untouched.

## 2. Token Consolidations Executed in Wave 5
- Replaced hardcoded hex colors and inset emerald glow in `src/components/preview/`:
  - `SampleResumePage.tsx`: `bg-[#F7F8FA] text-[#171717] dark:bg-[#0B0B0F]` → `studio-desk-bg text-ink` (automatically maps `--desk-bg` / `--desk-dot` across Light & Dark and resets to pure `#ffffff` under `@media print`).
  - `FitModeSelector.tsx`: `#065F46` → `text-accent`, `#64748B` → `text-ink-muted`, `#171717` → `text-ink`, `#34D399` → `ring-accent/50`.
  - `ManualLayoutControls.tsx`: `#F7F8FA` → `bg-canvas`, `#ECFDF5` → `bg-accent-soft`, `#065F46` → `text-accent`, `shadow-[inset_0_0_0_1px_rgba(52,211,153,0.28)]` → `ring-1 ring-accent/25`, `#64748B`/`#171717` → `text-ink-muted`/`text-ink`.
  - `TemplateWorkspaceHeader.tsx`: `text-[#171717]` → `text-ink`, `bg-[#E5E7EB]` → `bg-border`, `ring-[#065F46]/50` → `ring-accent/50`.

## 3. Radius & Elevation Discipline
- Preserved recognizable `rounded-full` floating navigation bars (`SharedHeader`, `EditorHeader`, `AuthHeader`, floating preview dock shell).
- Eliminated nested pill-in-pill clutter inside `/preview`'s customization toolbar (`FitModeSelector`: `rounded-xl` well + `rounded-lg` active segment) and standardized `"Use this template"` primary action button to `rounded-xl`.
- Removed permanent emerald border framing on `Base` dashboard card (resting border uses `border-border`; active selection/hover retains `border-accent`).

## 4. Typography & Motion Standards
- Softened uppercase tracking labels to calm sentence/title case:
  - `profile-sections.ts`: `PERSONAL` / `CAREER` / `ADDITIONAL` → `Personal` / `Career` / `Additional`.
  - `AccountIdentityCard.tsx`: `CONNECTED SIGN-IN METHODS` → `Connected sign-in methods`.
- Eliminated all 3 `transition-all` occurrences across `src/components/`:
  - `OnboardingStoryBeat.tsx:294` → `transition-[width,background-color] duration-180 ease-[var(--ease-out)]`
  - `AtsScorePanel.tsx:346` → `transition-[width,background-color] duration-200 ease-[var(--ease-out)]`
  - `LayoutControlsPanel.tsx:223` → `transition-[width,background-color] duration-200 ease-[var(--ease-out)]`
- Retained `prefers-reduced-motion` safeguards globally and via Framer Motion `<MotionConfig reducedMotion="user">`.

## 5. References Consulted
- W3C WCAG 2.2 SC 2.4.11 (Focus Not Obscured — Minimum) and SC 2.5.8 (Target Size — Minimum)
- Tailwind CSS v4 `@theme` & OKLCH dark-mode lightness/chroma guidance
- Installed skills actually read: `frontend-design`, `ui-ux-pro-max`, `design-taste-frontend`, `web-design-guidelines`, `emil-design-eng`, `wcag-audit-patterns`, `systematic-debugging`, `verification-before-completion`.
