# Onboarding Component & Data Flow Architecture (`docs/onboarding/ARCHITECTURE.md`)

## Module Breakdown
- **Shell & Chrome:**
  - `src/components/onboarding/OnboardingShell.tsx`: 3-row CSS Grid shell (`header`, `minmax(0,1fr)` workspace, `footer`).
  - `src/components/onboarding/OnboardingHeader.tsx`: Single `HeaderFrame` top bar switching `navMode` (`"stages"` vs `"sections"`), single conditional exit button (`Skip for now` XOR `Save & Exit`), and compact responsive section menu (`<lg`).
  - `src/components/onboarding/OnboardingFooter.tsx`: Predictable single bottom action bar (`Back`, mobile `Preview`, optional `Skip section`, primary CTA).
- **Flow Beats:**
  - `OnboardingStoryBeat.tsx` -> Welcome stage (`Welcome, <FirstName>`, `Get Started`, interactive feature preview).
  - `MethodSelection.tsx` -> Picker grid (`Build from scratch`, `Upload a resume`, `Paste text`, conditional `Use Career Profile`) that transitions into dedicated Upload (file summary card with `Replace file` / `Remove file`) or Paste screens.
  - `GuidedForm.tsx` + `src/components/onboarding/sections/{AboutYou,Education,ProjectsExperience,Skills,AdditionalDetails}Section.tsx` -> Controlled section forms bound to `useOnboardingDraft` (`IndexedDB` persistence + local dictionaries in `src/features/onboarding/data/*`).
  - `OnboardingPreviewPanel.tsx` -> `Fit Page` / `Fit Width` zoom toolbar + `ResumeRenderer` + `OnboardingFullscreenPreviewDialog`.
  - `AIReviewDialog.tsx` + `src/features/onboarding/services/textDiff.ts` -> Modal/fullscreen AI review sheet with writing objective selector, word-level diff tokens (`computeWordDiff`), editable suggestion fields, unchanged text guard (`areTextsEffectivelyEqual`), cancellation (`AbortController`), and retry.
  - `OnboardingPreviewBeat.tsx` -> Final checklist (`buildOnboardingChecklist`), resume title, explicit `syncToCareerProfile` toggle, and live A4 preview.

## Skill Classification & Recovery
`src/features/onboarding/data/skills.ts` enforces 9 canonical skill groups including `Methodologies` (`Agile Methodologies`, `Agile`, `Scrum`, `Kanban`, `Test-Driven Development`) and `Other` (safe default for unknown skills). `reconcileImportedSkillCategory` heals historically misclassified imports (e.g., `"Agile Methodologies"` stored under `"Programming Languages"` during `masterBankItemsToDraftCollections` or `/api/ingest-resume` import). Users can also reassign any skill's category directly inside `SkillsSection.tsx` (`UPDATE_SKILL_CATEGORY`).
