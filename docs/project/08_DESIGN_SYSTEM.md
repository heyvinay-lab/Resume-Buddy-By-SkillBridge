# Design preservation

[AGENTS.md section 2](../../AGENTS.md) and [UI_POLISH.md](./UI_POLISH.md) define the palettes, OKLCH semantic tokens (`src/app/globals.css`), decorative layers, brand marks, navigation, print/PDF exclusions, GPU motion budgets, public metadata (`src/lib/seo/metadata.ts`), and responsive constraints. Preserve animations, reduced motion, theme parity, and signed-in copy.

Capture approved root baselines before CSS or markup edits. Compare matching data, fonts, motion settings, metadata HTML, rAF FPS timings, and viewport layout in Light and Dark, plus System switching. Cover `320, 360, 375, 390, 412, 430, 768, 1024, 1280, 1366, 1440, 1920`, and `2560` px. Inspect home rings and lighting, studio desk, header, loader, mobile keyboard, `44×44px` mobile touch targets, bottom controls, and selectable A4 print output. Verify keyboard focus, no horizontal overflow, and clean console and hydration.

The copied app differs in these surfaces. Treat its images as historical observations only. Restore a visual element only after reproducing the loss against an approved reference.
