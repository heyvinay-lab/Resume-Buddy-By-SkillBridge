# React Rendering & Workspace UI Responsiveness

## 1. Eliminated Render-Time Delays

1. **Removed Post-Fetch Card Animation Stall (`src/components/resumes/ResumeDashboard.tsx`)**:
   - Baseline code wrapped the resume grid in Framer Motion `staggerContainer(0.04)` (`initial="hidden"` → `"visible"`) and each card in `motion.article` (`staggerItem` + `cardHoverMotion`). With 12 cards, this artificially delayed visible card completion and blocked Playwright pointer actions (`932ms` click stall measured in `scratch/probe-spa-detail.mjs`).
   - Replaced with immediate semantic `<div data-testid="dashboard-card-grid">` and `<article>` cards styled with hardware-composited CSS `transition-[transform,box-shadow,border-color] duration-150`, removing `framer-motion` from `ResumeDashboard` completely.
2. **Preserved Persistent Navigation Chrome During Auth Bootstrap (`src/components/layout/AppShell.tsx`)**:
   - When `loading || (!user && isConfigured)` and `!hideWorkspaceNav`, `<WorkspaceHeader />` now remains mounted above the loader inside `<AppShell />` rather than blanking the header with a full-screen centered pill.
3. **Hydration-Safe Lazy Auth Deferral (`src/components/auth/AuthProvider.tsx`)**:
   - Uses route-matched `pathname` (rather than `localStorage` during render) for initial `loading` state so SSR HTML and initial client hydration match cleanly with zero React hydration warnings.
   - Derives `effectiveLoading = isConfigured && (loading || (!resolvedOnce && !isPublicDeferredAuthPath(pathname)))` so client-side soft transitions from `/` to `/dashboard` never flash premature redirects before Firebase resolves.
