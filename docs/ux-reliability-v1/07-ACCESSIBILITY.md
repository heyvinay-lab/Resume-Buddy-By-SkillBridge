# Resume Buddy V1 — Accessibility & Keyboard Interaction Results

**Date:** 2026-12-23

## 1. Dialogs & Command Palette
- `CommandPaletteDialog.tsx` implements `role="dialog"`, `aria-modal="true"`, `role="combobox"`, `aria-expanded="true"`, `aria-controls`, `aria-activedescendant`, `role="listbox"`, `role="option"`, `ArrowUp`/`ArrowDown`/`Home`/`End`/`Enter`/`Escape`, and focus restoration to the invoking element (`T16` PASS: `focusRestored=Resume name`).
- Bulk delete confirmation and manual public-link copy dialogs share `useDialogA11y` focus trapping and `Escape` dismissal.
- Bulk selection toggles expose dynamic `aria-label="Select <title>"` and `aria-pressed` states, with `>= 44×44px` touch targets on `<640px`.

## 2. Keyboard Shortcuts
- `src/hooks/useKeyboardShortcuts.ts` handles `Ctrl/Cmd+S` globally and `Ctrl/Cmd+Z` / `Ctrl/Cmd+Shift+Z` / `Ctrl+Y` outside editable controls (`INPUT`, `TEXTAREA`, `SELECT`, `contentEditable`), ignoring active IME composition (`event.isComposing || event.keyCode === 229`).
- Contextual `aria-keyshortcuts` and tooltips were added on `EditorHeader.tsx` (Undo/Redo) and `CareerProfileHeader.tsx` (Save).

## 3. Forms, Validation & Errors
- `ResumeFields.tsx`, `PersonalInfoSection.tsx`, `LinksSection.tsx`, `RepeatableEntriesSection.tsx`, and `AboutYouSection.tsx` bind `aria-invalid`, `aria-describedby`, and `role="alert"` inline messages.
- `RepeatableEntriesSection.tsx` and `LinksSection.tsx` programmatically move focus to the first invalid field on submit failure (`title`, `date`, `liveUrl`, `githubUrl`, `newUrl`).
- `EditorHeader.tsx` wraps the failed save retry button cleanly inside `role="status"` so assistive technology announces `"Couldn't save — retry"` without duplicate `"Retry"` labels.
- Global (`src/app/error.tsx`) and workspace (`src/app/(workspace)/error.tsx`) error boundaries expose high-contrast recovery buttons and links.

## 4. Motion & Reduced-Motion Support
- `src/components/ui/Skeleton.tsx`, `ResumeDashboard.tsx`, `ResumeStudio.tsx`, `CareerProfileWorkspace.tsx`, `PublishedLinksSettings.tsx`, and `ResumeThumbnail.tsx` use `motion-safe:animate-pulse` so users with `prefers-reduced-motion: reduce` do not experience pulsing shimmer animations.

## 5. Limitations
- Automated screen-reader speech audits (NVDA / VoiceOver / TalkBack) were **NOT TESTED** in this environment.
