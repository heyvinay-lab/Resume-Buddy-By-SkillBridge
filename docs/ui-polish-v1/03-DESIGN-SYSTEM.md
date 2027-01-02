# UI Polish V1 — Consolidated Design System

Unified semantic token, typography, spacing, border radius, elevation, and motion specification defined in [`src/app/globals.css`](../../src/app/globals.css) and [`src/lib/motion.ts`](../../src/lib/motion.ts).

## 1. Semantic Color & OKLCH Palette

| Token Role | Light Value | Dark Value | Notes |
|---|---|---|---|
| `--background` | `#f7f6f2` (`--color-canvas`) | `#0b0b0f` | Warm cream / deep obsidian canvas |
| `--background-subtle` | `oklch(0.962 0.008 85)` | `oklch(0.145 0.01 275)` | Inset wells, secondary backgrounds |
| `--surface` | `#ffffff` | `#14141b` | Cards, forms, panels |
| `--surface-elevated` | `#ffffff` | `#1b1b24` | Dropdowns, popovers, dialogs |
| `--surface-hover` | `oklch(0.968 0.006 85)` | `oklch(0.21 0.014 275)` | Quiet list & menu hover state |
| `--surface-selected` | `oklch(0.965 0.025 160)` | `oklch(0.28 0.055 160 / 0.35)` | Active nav/filter selection |
| `--text-primary` | `#141413` | `#f4f4f6` | High-contrast body/headings |
| `--text-secondary` | `oklch(0.37 0.014 80)` | `oklch(0.84 0.012 275)` | Form labels, subtitles |
| `--text-muted` | `#57534e` | `#a1a1b0` | Metadata, helper copy (`>= 4.5:1`) |
| `--brand-primary` | `#34d399` | `#34d399` | Logo mark & primary solid CTA fill |
| `--brand-hover` | `oklch(0.71 0.145 160)` | `oklch(0.77 0.145 160)` | Derived on hue `160` |
| `--brand-text` | `#047857` | `#34d399` | Ink-safe text accent (never mint `#34D399` small text on light) |
| `--success` / `--warning` / `--danger` / `--info` | Distinct OKLCH hues (`160`, `65`, `25`, `245`) | Tuned high-L dark pairs | Never overload brand green for warnings/errors |

## 2. Typography Roles & Optical Craft

- **Display / Headings:** `Space Grotesk` (`--font-display`), tight tracking, `text-wrap: balance`.
- **Body & UI:** `Inter` (`--font-sans`), `text-wrap: pretty` on editorial prose, `tabular-nums` on dynamic metrics/counts/dates.
- **Scale:** Page title `26–34px`, section title `20–24px`, card title `15–18px`, body `14–16px`, nav `13–15px`, secondary `13–14px`, metadata `11–13px`.
- **Quotes:** `hanging-punctuation: first allow-end` with `@supports not` safe left-indent fallback (`padding-left: 0.38em; text-indent: -0.38em`), excluded from resume document DOM (`.resume-page-sheet`, `.resume-flow`, `.resume-print-root`).

## 3. Spacing, Radius & Elevation

- **Spacing Scale:** `4, 8, 12, 16, 20, 24, 32, 40, 48, 64px`.
- **Radius Scale:** Small controls `8px`, inputs & standard buttons `10–12px`, cards & panels `14–16px`, dialogs `20–24px`; `rounded-full` reserved strictly for the approved floating navbar, compact filter tabs, and status indicators.
- **Elevation Hierarchy:** `none` -> `--shadow-surface` -> `--shadow-toolbar` -> `--shadow-dropdown` -> `--shadow-modal` (no green drop-shadow glows on standard buttons).

## 4. Restrained Motion Timing

- Hover `120–160ms`, Press `80–120ms`, Dropdowns/Tabs `150–200ms`, Modals/Accordions `180–240ms`, ease `cubic-bezier(0.22, 1, 0.36, 1)`.
