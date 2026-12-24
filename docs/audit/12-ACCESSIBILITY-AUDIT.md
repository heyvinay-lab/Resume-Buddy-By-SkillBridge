# 12 — Accessibility Audit (WCAG 2.2 AA)

## Semantic & Keyboard Review
- Skip links present on marketing (`#main-content`), secondary (`#settings-main` / `#help-main`), editor (`#editor-workspace`), and public resume (`#public-resume-document`) layouts.
- Unique `<h1>` and clean heading hierarchy (`skippedHeading: false` measured across `/`, `/preview`, `/help`, `/sign-in`). `PortfolioClassicTemplate` switched its inner masthead from `<header>` to `<div>` (`headingTag` customizable) so landmark counts remain `1 header / 1 main / 1–2 nav / 0–1 footer`.
- Native `<dialog>` elements (`ResumeDashboard` delete/rename, `ResumeStudio` share/delete) inherit browser modal Escape + top-layer behavior; `MobileNavigation` implements Escape, `Tab`/`Shift+Tab` focus trap, scroll lock, and `triggerRef` focus restoration.

## Confirmed Defects (`AUD-A11Y-001`, P2)
1. **Custom Dialog Focus Management Gaps:**
   - `ManageSharingDialog` (`src/components/resumes/ManageSharingDialog.tsx:25-35`) lacks a `Tab` focus trap (focus can leave modal backdrop) and does not restore focus to the triggering element on close.
   - `ResumeImportModal` (`src/components/master-bank/ResumeImportModal.tsx:108-118`) lacks initial focus transfer into the dialog, `Tab` focus trapping, and focus restoration on close.
   - `ResumeDashboard` manual-copy fallback modal (`src/components/resumes/ResumeDashboard.tsx:1201-1240`) renders `role="dialog" aria-modal="true"` with no Escape handler, initial focus, focus trap, or focus return.
2. **Undersized Touch / Pointer Target (`WCAG 2.2 SC 2.5.8`):**
   - `AuthCard` `"Forgot password?"` button (`src/components/auth/AuthCard.tsx:290-299`) measured `103x16px` (`h = 16px < 24px`) in Chromium (`320px`/`390px`/`1440px`) directly above the password `<input>`. Raising it cleanly (`min-h-7 py-1` / `>= 28px`) meets WCAG 2.2 AA `24x24` target rules cleanly without altering card density.
   - (`HomeThemeSwitcher` visually displays `28x28px` circles with `before:-inset-1.5` hit expansion; `MobilePreviewSettings` / `PreviewStatusFeedback` compact pill meets `>= 26x32px`).
