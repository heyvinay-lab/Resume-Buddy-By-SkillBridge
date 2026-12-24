# Dynamic Fit-Page Resume Preview Scaling (`docs/onboarding/PREVIEW-SCALING.md`)

## Problem Resolved
Previously, `ResumeRenderer` scaled A4 documents exclusively to available width (`scale = Math.min(1, width / 794)`), causing an unscaled height of `~929px–1122px` inside `aside`, forcing desktop workspaces at `1440x900` to bloat to `1508px` document height and clipping the lower third of Page 1 below the fold.

## Implemented Solution
- **`ResumeRenderer.tsx`:** Added `fitMode?: "width" | "page"` (`default = "width"` so existing editor/dashboard workflows remain untouched).
  - Observes container `width` and `height` via `ResizeObserver` (debounced on integer floor changes with `lastStageHeightRef` guard against feedback loops).
  - When `fitMode === "page"` and manual `zoomScale` is `null`:
    - `fitWidthScale = containerWidth / 794`
    - `fitHeightScale = stageHeight / singlePageHeightPx`
    - `scale = Math.max(0.28, Math.min(1, fitWidthScale, fitHeightScale))`
  - Reports active scale via `onFitScaleChange` so toolbar percentage/reset state stays synchronized.
- **`OnboardingPreviewPanel.tsx`:**
  - Defaults `fitMode` to `"page"` (`Fit Page` toggle button switches cleanly between `Fit Page` and `Fit Width`, with `-` / `+` / Reset zoom controls and multi-page pagination when overflow occurs).
  - Renders optional sparse-draft wireframe cues (`Education | Projects | Skills`) as a subtle bottom overlay inside the stage so A4 paper sizing stays visually constant from empty to populated states.
  - Exposes `Fullscreen preview` triggering `OnboardingFullscreenPreviewDialog` (`fitMode="width"` at `max-w-[794px]`).
