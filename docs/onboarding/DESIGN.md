# Onboarding UX Design System (`docs/onboarding/DESIGN.md`)

## Brand & Visual Tokens
- **Primary Brand Accent:** `#34D399` (`--color-primary`), paired with accessible darker mint ink/border shades (`--color-accent`) in Light Mode and high-contrast slate/emerald tokens in Dark Mode (`--color-canvas`, `--color-surface`, `--color-elevated`).
- **Studio Philosophy:** Focused document-building workspace — zero marketing clutter, zero fabricated stats (`30 sec`, `72%`, `92%`), zero `"0 entries"` warning chips, and zero corner floating widgets competing with onboarding actions.

## Screen Hierarchy
1. **Screen 1 — Welcome (`OnboardingStoryBeat`):** Compact pill greeting (`Welcome, <FirstName>`), 2-line display headline (`Your career, one profile. Every resume, tailored.`), primary `Get Started` CTA placed **before** the interactive showcase on narrow viewports (`<1024px`) and above the fold on `1280x720`+ laptop/desktop viewports.
2. **Screen 2 — Method Selection (`MethodSelection`):** Compact 3-card (or 4-card when `hasUsableProfile`) horizontal grid (`Build from scratch`, `Upload a resume`, `Paste text`, optional `Use Career Profile`). Selecting Upload or Paste replaces the method picker with a single-purpose centered workspace (`max-w-[680px]`) without simultaneous PDF previews or inline tabs.
3. **Screen 3 — Guided Split Workspace (`GuidedForm` + `OnboardingPreviewPanel`):** Desktop `45fr / 55fr` CSS Grid inside `OnboardingShell` (`100dvh` when `>= 1024px` wide and `>= 660px` tall). Active section header is rendered once cleanly inside `OnboardingHeader`; bottom footer renders once via `OnboardingFooter`.
4. **Screen 4 — Review & Create (`OnboardingPreviewBeat`):** Actionable section checklist showing positive item counts (`1 entry`, `6 added`) or neutral `Optional` badges for empty sections, paired with full live A4 preview, editable resume title, explicit `Save & merge details into my reusable Career Profile` opt-in, and idempotent `Create my resume` primary CTA.

## Eliminated Redundancies
- Removed Upload/Paste tab switcher from inside `MethodSelection`.
- Removed `"Switch to guided form instead"` redundant link.
- Removed duplicate section tablist from `GuidedForm` (single source of truth in `OnboardingHeader`).
- Enforced mutually exclusive exit control (`Skip for now` before details start vs `Save & Exit` once active).
- Hid `HomeThemeSwitcher` floating bottom-right corner widget on `/onboarding` (theme menu lives cleanly inside `OnboardingHeader`).
