# Resume Buddy By SkillBridge — Project Structure Report

Generated: 2026-12-22T18:59:18

## Project Overview

- Total files: 1,075
- Total size: 26.01 MB
- Total source lines: 155,120
- Git branch: performance/resume-buddy-optimization
- Git commit: f4fdbb2
- Working tree: 121 files changed, 12762 insertions(+), 9197 deletions(-)
- Scan errors: 0

## Folder Statistics

| Folder | Files | Size | Source lines |
|---|---:|---:|---:|
| .github | 1 | 2.41 KB | 0 |
| [root] | 21 | 752.83 KB | 157 |
| docs | 306 | 16.92 MB | 0 |
| qa | 389 | 5.35 MB | 70453 |
| src | 300 | 2.27 MB | 64621 |
| supabase | 10 | 31.36 KB | 753 |
| tests | 48 | 712.51 KB | 19136 |

## File Types

| Extension | Files | Lines |
|---|---:|---:|
| .tsx | 332 | 71242 |
| .ts | 326 | 79816 |
| .jpg | 148 | 0 |
| .md | 117 | 0 |
| .png | 57 | 0 |
| .json | 39 | 0 |
| .pdf | 16 | 0 |
| .sql | 10 | 753 |
| .mjs | 9 | 1106 |
| .txt | 5 | 0 |
| .mts | 4 | 56 |
| .css | 4 | 1908 |
| .sh | 3 | 239 |
| [none] | 3 | 0 |
| .yml | 1 | 0 |
| .tsbuildinfo | 1 | 0 |

## Largest Source Files

| File | Lines |
|---|---:|
| `qa/phase3/.app/src/lib/resume/analysis-engine.ts` | 1525 |
| `src/lib/resume/analysis-engine.ts` | 1525 |
| `qa/phase3/.app/src/components/resumes/ResumeDashboard.tsx` | 1389 |
| `src/components/resumes/ResumeDashboard.tsx` | 1389 |
| `qa/phase3/.app/src/lib/resume/auto-fit.ts` | 1157 |
| `src/lib/resume/auto-fit.ts` | 1157 |
| `qa/phase3/.app/src/features/tailoring/services/evidenceMatcher.ts` | 1076 |
| `src/features/tailoring/services/evidenceMatcher.ts` | 1076 |
| `tests/e2e/pdf-export.spec.ts` | 1076 |
| `qa/phase3/.app/src/components/resumes/ResumeStudio.tsx` | 1039 |
| `src/components/resumes/ResumeStudio.tsx` | 1039 |
| `qa/phase3/.app/src/components/templates/PortfolioClassicTemplate.tsx` | 1003 |
| `src/components/templates/PortfolioClassicTemplate.tsx` | 1003 |
| `qa/phase3/.app/src/components/onboarding/OnboardingStudio.tsx` | 982 |
| `src/components/onboarding/OnboardingStudio.tsx` | 982 |
| `tests/tailoring-matrix-25.test.ts` | 975 |
| `qa/ground-truth/candidates.ts` | 969 |
| `qa/phase3/.app/src/components/profile/sections/RepeatableEntriesSection.tsx` | 940 |
| `src/components/profile/sections/RepeatableEntriesSection.tsx` | 940 |
| `qa/phase3/.app/src/app/globals.css` | 916 |
| `src/app/globals.css` | 916 |
| `tests/e2e/v1-onboarding.spec.ts` | 884 |
| `tests/e2e/v1-stabilization.spec.ts` | 855 |
| `qa/phase3/.app/src/components/resume/TailorWorkspace.tsx` | 798 |
| `src/components/resume/TailorWorkspace.tsx` | 798 |
| `qa/phase3/.app/src/components/resumes/AtsScorePanel.tsx` | 788 |
| `src/components/resumes/AtsScorePanel.tsx` | 788 |
| `tests/e2e/merged-published-resumes.spec.ts` | 784 |
| `qa/phase3/.app/src/features/tailoring/components/BeforeAfterComparison.tsx` | 774 |
| `src/features/tailoring/components/BeforeAfterComparison.tsx` | 774 |

## Dependencies

### dependencies

- @google/genai: ^3.6.1
- @supabase/supabase-js: ^2.120.0
- @tanstack/react-query: ^5.108.9
- docx: ^9.18.0
- firebase: ^13.4.0
- firebase-admin: ^14.5.1
- framer-motion: ^14.14.0
- lucide-react: ^1.86.0
- mammoth: ^1.13.0
- next: ^16.4.6
- qrcode.react: ^4.2.0
- react: 19.2.3
- react-dom: 19.2.3
- server-only: ^0.0.1
- unpdf: ^2.2.3
- yauzl: 3.4.0
- zod: ^4.6.7

### devDependencies

- @playwright/test: 1.65.2
- @tailwindcss/postcss: ^4
- @types/node: ^24.19.4
- @types/react: ^19
- @types/react-dom: ^19
- @types/yauzl: 3.4.0
- eslint: ^9
- eslint-config-next: ^16.4.6
- tailwindcss: ^4
- typescript: ^5
- vitest: ^5.1.2

## Available Script Names

- `build`
- `dev`
- `lint`
- `start`
- `test`
- `test:e2e`
- `typecheck`

## Next.js Pages (40)

- `qa/phase3/.app/src/app/(marketing)/[info]/page.tsx`
- `qa/phase3/.app/src/app/(workspace)/create/page.tsx`
- `qa/phase3/.app/src/app/(workspace)/dashboard/page.tsx`
- `qa/phase3/.app/src/app/(workspace)/onboarding/page.tsx`
- `qa/phase3/.app/src/app/(workspace)/profile/page.tsx`
- `qa/phase3/.app/src/app/(workspace)/published/page.tsx`
- `qa/phase3/.app/src/app/(workspace)/resumes/[id]/page.tsx`
- `qa/phase3/.app/src/app/(workspace)/settings/page.tsx`
- `qa/phase3/.app/src/app/(workspace)/sign-in/page.tsx`
- `qa/phase3/.app/src/app/(workspace)/tailor/page.tsx`
- `qa/phase3/.app/src/app/guides/[slug]/page.tsx`
- `qa/phase3/.app/src/app/guides/page.tsx`
- `qa/phase3/.app/src/app/help/page.tsx`
- `qa/phase3/.app/src/app/how-it-works/page.tsx`
- `qa/phase3/.app/src/app/master-bank/page.tsx`
- `qa/phase3/.app/src/app/page.tsx`
- `qa/phase3/.app/src/app/preview/page.tsx`
- `qa/phase3/.app/src/app/r/[slug]/page.tsx`
- `qa/phase3/.app/src/app/resume-examples/page.tsx`
- `qa/phase3/.app/src/app/templates/page.tsx`
- `src/app/(marketing)/[info]/page.tsx`
- `src/app/(workspace)/create/page.tsx`
- `src/app/(workspace)/dashboard/page.tsx`
- `src/app/(workspace)/onboarding/page.tsx`
- `src/app/(workspace)/profile/page.tsx`
- `src/app/(workspace)/published/page.tsx`
- `src/app/(workspace)/resumes/[id]/page.tsx`
- `src/app/(workspace)/settings/page.tsx`
- `src/app/(workspace)/sign-in/page.tsx`
- `src/app/(workspace)/tailor/page.tsx`
- `src/app/guides/[slug]/page.tsx`
- `src/app/guides/page.tsx`
- `src/app/help/page.tsx`
- `src/app/how-it-works/page.tsx`
- `src/app/master-bank/page.tsx`
- `src/app/page.tsx`
- `src/app/preview/page.tsx`
- `src/app/r/[slug]/page.tsx`
- `src/app/resume-examples/page.tsx`
- `src/app/templates/page.tsx`

## API Routes (30)

- `qa/phase3/.app/src/app/api/account/route.ts`
- `qa/phase3/.app/src/app/api/health/route.ts`
- `qa/phase3/.app/src/app/api/ingest-resume/route.ts`
- `qa/phase3/.app/src/app/api/master-bank/route.ts`
- `qa/phase3/.app/src/app/api/onboarding/assist/route.ts`
- `qa/phase3/.app/src/app/api/onboarding/route.ts`
- `qa/phase3/.app/src/app/api/parse-pdf/route.ts`
- `qa/phase3/.app/src/app/api/resumes/[id]/assist/route.ts`
- `qa/phase3/.app/src/app/api/resumes/[id]/publication/route.ts`
- `qa/phase3/.app/src/app/api/resumes/[id]/route.ts`
- `qa/phase3/.app/src/app/api/resumes/route.ts`
- `qa/phase3/.app/src/app/api/tailor/analyze/route.ts`
- `qa/phase3/.app/src/app/api/tailor/route.ts`
- `qa/phase3/.app/src/app/api/validate-pdf/route.ts`
- `qa/phase3/.app/src/app/llms.txt/route.ts`
- `src/app/api/account/route.ts`
- `src/app/api/health/route.ts`
- `src/app/api/ingest-resume/route.ts`
- `src/app/api/master-bank/route.ts`
- `src/app/api/onboarding/assist/route.ts`
- `src/app/api/onboarding/route.ts`
- `src/app/api/parse-pdf/route.ts`
- `src/app/api/resumes/[id]/assist/route.ts`
- `src/app/api/resumes/[id]/publication/route.ts`
- `src/app/api/resumes/[id]/route.ts`
- `src/app/api/resumes/route.ts`
- `src/app/api/tailor/analyze/route.ts`
- `src/app/api/tailor/route.ts`
- `src/app/api/validate-pdf/route.ts`
- `src/app/llms.txt/route.ts`

## Layouts (4)

- `qa/phase3/.app/src/app/(workspace)/layout.tsx`
- `qa/phase3/.app/src/app/layout.tsx`
- `src/app/(workspace)/layout.tsx`
- `src/app/layout.tsx`

## Components (304)

- `qa/phase3/.app/src/components/auth/AuthCard.tsx`
- `qa/phase3/.app/src/components/auth/AuthGateView.tsx`
- `qa/phase3/.app/src/components/auth/AuthProvider.tsx`
- `qa/phase3/.app/src/components/auth/GoogleOneTap.tsx`
- `qa/phase3/.app/src/components/auth/SignInPage.tsx`
- `qa/phase3/.app/src/components/help/HelpAnswer.tsx`
- `qa/phase3/.app/src/components/help/HelpCategories.tsx`
- `qa/phase3/.app/src/components/help/HelpCategoryCard.tsx`
- `qa/phase3/.app/src/components/help/HelpCenterWorkspace.tsx`
- `qa/phase3/.app/src/components/help/HelpHighlightedText.tsx`
- `qa/phase3/.app/src/components/help/HelpSearchInput.tsx`
- `qa/phase3/.app/src/components/help/HelpSupportCard.tsx`
- `qa/phase3/.app/src/components/help/help-data.ts`
- `qa/phase3/.app/src/components/help/help-search.ts`
- `qa/phase3/.app/src/components/help/help-types.ts`
- `qa/phase3/.app/src/components/home/AuthAwareLink.tsx`
- `qa/phase3/.app/src/components/home/HomeFooter.tsx`
- `qa/phase3/.app/src/components/home/HomeHeader.tsx`
- `qa/phase3/.app/src/components/home/HomeStudioShowcase.tsx`
- `qa/phase3/.app/src/components/home/HomeThemeSwitcher.tsx`
- `qa/phase3/.app/src/components/home/LandingAccess.tsx`
- `qa/phase3/.app/src/components/home/MarketingChrome.tsx`
- `qa/phase3/.app/src/components/home/home-redesign.css`
- `qa/phase3/.app/src/components/layout/AppShell.tsx`
- `qa/phase3/.app/src/components/layout/SecondaryPageLayout.tsx`
- `qa/phase3/.app/src/components/master-bank/MasterBankItemModal.tsx`
- `qa/phase3/.app/src/components/master-bank/ProfileEditorCard.tsx`
- `qa/phase3/.app/src/components/master-bank/ResumeImportModal.tsx`
- `qa/phase3/.app/src/components/navigation/AccountMenu.tsx`
- `qa/phase3/.app/src/components/navigation/AuthHeader.tsx`
- `qa/phase3/.app/src/components/navigation/BrandIdentity.tsx`
- `qa/phase3/.app/src/components/navigation/ContextualPageHeader.tsx`
- `qa/phase3/.app/src/components/navigation/EditorHeader.tsx`
- `qa/phase3/.app/src/components/navigation/HeaderFrame.tsx`
- `qa/phase3/.app/src/components/navigation/MarketingHeader.tsx`
- `qa/phase3/.app/src/components/navigation/MarketingNavClient.tsx`
- `qa/phase3/.app/src/components/navigation/MobileNavigation.tsx`
- `qa/phase3/.app/src/components/navigation/PublicResumeHeader.tsx`
- `qa/phase3/.app/src/components/navigation/SharedHeader.tsx`
- `qa/phase3/.app/src/components/navigation/ThemeSwitcher.tsx`
- `qa/phase3/.app/src/components/navigation/WorkspaceHeader.tsx`
- `qa/phase3/.app/src/components/navigation/WorkspacePreviewHeader.tsx`
- `qa/phase3/.app/src/components/onboarding/AIReviewDialog.tsx`
- `qa/phase3/.app/src/components/onboarding/DraftRecoveryBanner.tsx`
- `qa/phase3/.app/src/components/onboarding/GuidedForm.tsx`
- `qa/phase3/.app/src/components/onboarding/MethodSelection.tsx`
- `qa/phase3/.app/src/components/onboarding/OnboardingFooter.tsx`
- `qa/phase3/.app/src/components/onboarding/OnboardingHeader.tsx`
- `qa/phase3/.app/src/components/onboarding/OnboardingPreviewBeat.tsx`
- `qa/phase3/.app/src/components/onboarding/OnboardingPreviewPanel.tsx`
- `qa/phase3/.app/src/components/onboarding/OnboardingShell.tsx`
- `qa/phase3/.app/src/components/onboarding/OnboardingStoryBeat.tsx`
- `qa/phase3/.app/src/components/onboarding/OnboardingStudio.tsx`
- `qa/phase3/.app/src/components/onboarding/onboarding-types.ts`
- `qa/phase3/.app/src/components/onboarding/sections/AboutYouSection.tsx`
- `qa/phase3/.app/src/components/onboarding/sections/AdditionalDetailsSection.tsx`
- `qa/phase3/.app/src/components/onboarding/sections/EducationSection.tsx`
- `qa/phase3/.app/src/components/onboarding/sections/ProjectsExperienceSection.tsx`
- `qa/phase3/.app/src/components/onboarding/sections/SkillsSection.tsx`
- `qa/phase3/.app/src/components/preview/DocumentStatus.tsx`
- `qa/phase3/.app/src/components/preview/DownloadMenu.tsx`
- `qa/phase3/.app/src/components/preview/FitModeSelector.tsx`
- `qa/phase3/.app/src/components/preview/FullscreenControl.tsx`
- `qa/phase3/.app/src/components/preview/GrayscaleToggle.tsx`
- `qa/phase3/.app/src/components/preview/ManualLayoutControls.tsx`
- `qa/phase3/.app/src/components/preview/MobilePreviewSettings.tsx`
- `qa/phase3/.app/src/components/preview/PaperSizeSelector.tsx`
- `qa/phase3/.app/src/components/preview/PreviewNavigation.tsx`
- `qa/phase3/.app/src/components/preview/PreviewStatusFeedback.tsx`
- `qa/phase3/.app/src/components/preview/ResumeCanvas.tsx`
- `qa/phase3/.app/src/components/preview/SampleResumePage.tsx`
- `qa/phase3/.app/src/components/preview/TemplateSelector.tsx`
- `qa/phase3/.app/src/components/preview/TemplateWorkspaceHeader.tsx`
- `qa/phase3/.app/src/components/preview/ZoomControls.tsx`
- `qa/phase3/.app/src/components/profile/CareerProfileHeader.tsx`
- `qa/phase3/.app/src/components/profile/CareerProfileWorkspace.tsx`
- `qa/phase3/.app/src/components/profile/ProfileDialogs.tsx`
- `qa/phase3/.app/src/components/profile/ProfileEmptyState.tsx`
- `qa/phase3/.app/src/components/profile/ProfileEntryActions.tsx`
- `qa/phase3/.app/src/components/profile/ProfileEntryCard.tsx`
- `qa/phase3/.app/src/components/profile/ProfileSectionHeader.tsx`
- `qa/phase3/.app/src/components/profile/ProfileSectionNav.tsx`
- `qa/phase3/.app/src/components/profile/ProfileSectionPagination.tsx`
- `qa/phase3/.app/src/components/profile/profile-sections.ts`
- `qa/phase3/.app/src/components/profile/sections/LanguagesSection.tsx`
- `qa/phase3/.app/src/components/profile/sections/LinksSection.tsx`
- `qa/phase3/.app/src/components/profile/sections/PersonalInfoSection.tsx`
- `qa/phase3/.app/src/components/profile/sections/RepeatableEntriesSection.tsx`
- `qa/phase3/.app/src/components/profile/sections/SkillsSection.tsx`
- `qa/phase3/.app/src/components/profile/sections/SummarySection.tsx`
- `qa/phase3/.app/src/components/profile/useCareerProfile.ts`
- `qa/phase3/.app/src/components/providers/AppProviders.tsx`
- `qa/phase3/.app/src/components/providers/QueryProvider.tsx`
- `qa/phase3/.app/src/components/resume/ResumeSourceInput.tsx`
- `qa/phase3/.app/src/components/resume/ResumeThumbnail.tsx`
- `qa/phase3/.app/src/components/resume/StartWorkspace.tsx`
- `qa/phase3/.app/src/components/resume/TailorWorkspace.tsx`
- `qa/phase3/.app/src/components/resume/TemplatePreview.tsx`
- `qa/phase3/.app/src/components/resumes/AiEditsPanel.tsx`
- `qa/phase3/.app/src/components/resumes/AtsScorePanel.tsx`
- `qa/phase3/.app/src/components/resumes/DashboardHeader.tsx`
- `qa/phase3/.app/src/components/resumes/DiffStudioPanel.tsx`
- `qa/phase3/.app/src/components/resumes/LayoutControlsPanel.tsx`
- `qa/phase3/.app/src/components/resumes/ManageSharingDialog.tsx`
- `qa/phase3/.app/src/components/resumes/PrintResumeButton.tsx`
- `qa/phase3/.app/src/components/resumes/PublicationPanel.tsx`
- `qa/phase3/.app/src/components/resumes/ResumeDashboard.tsx`
- `qa/phase3/.app/src/components/resumes/ResumeFields.tsx`
- `qa/phase3/.app/src/components/resumes/ResumeStudio.tsx`
- `qa/phase3/.app/src/components/resumes/UnpublishConfirmDialog.tsx`
- `qa/phase3/.app/src/components/resumes/useResumeDraft.ts`
- `qa/phase3/.app/src/components/seo/JsonLd.tsx`
- `qa/phase3/.app/src/components/settings/AccountIdentityCard.tsx`
- `qa/phase3/.app/src/components/settings/AccountSettingsWorkspace.tsx`
- `qa/phase3/.app/src/components/settings/AppearanceSettings.tsx`
- `qa/phase3/.app/src/components/settings/ChangePasswordDialog.tsx`
- `qa/phase3/.app/src/components/settings/DeleteAccountDialog.tsx`
- `qa/phase3/.app/src/components/settings/DeleteAccountSection.tsx`
- `qa/phase3/.app/src/components/settings/PasswordInput.tsx`
- `qa/phase3/.app/src/components/settings/PasswordRequirements.tsx`
- `qa/phase3/.app/src/components/settings/PublishedLinksSettings.tsx`
- `qa/phase3/.app/src/components/settings/SecuritySettings.tsx`
- `qa/phase3/.app/src/components/settings/SetPasswordDialog.tsx`
- `qa/phase3/.app/src/components/settings/SettingsHeader.tsx`
- `qa/phase3/.app/src/components/templates/FitStatusBadge.tsx`
- `qa/phase3/.app/src/components/templates/PortfolioClassicTemplate.tsx`
- `qa/phase3/.app/src/components/templates/ResumeRenderer.tsx`
- `qa/phase3/.app/src/components/templates/formatters.ts`
- `qa/phase3/.app/src/components/templates/legacy/ClassicAtsTemplate.tsx`
- `qa/phase3/.app/src/components/templates/legacy/PortfolioV1Template.tsx`
- `qa/phase3/.app/src/components/templates/legacy/README.md`
- `qa/phase3/.app/src/components/templates/legacy/StructuredTemplate.tsx`
- `qa/phase3/.app/src/components/templates/legacy/legacy-registry.ts`
- `qa/phase3/.app/src/components/templates/registry.ts`
- `qa/phase3/.app/src/components/theme/ThemeProvider.tsx`
- `qa/phase3/.app/src/components/theme/ThemeSwitcher.tsx`
- `qa/phase3/.app/src/components/ui/BrandLoader.tsx`
- `qa/phase3/.app/src/components/ui/GoogleIcon.tsx`
- `qa/phase3/.app/src/components/ui/Logo.tsx`
- `qa/phase3/.app/src/components/ui/MotionPrimitives.tsx`
- `qa/phase3/.app/src/components/ui/ToastProvider.tsx`
- `qa/phase3/.app/src/components/ui/status-pill.tsx`
- `qa/phase3/.app/src/features/auth/components/AuthError.tsx`
- `qa/phase3/.app/src/features/auth/components/AuthFooter.tsx`
- `qa/phase3/.app/src/features/auth/components/ForgotPasswordForm.tsx`
- `qa/phase3/.app/src/features/auth/components/GoogleSignInButton.tsx`
- `qa/phase3/.app/src/features/auth/components/ResetConfirmation.tsx`
- `qa/phase3/.app/src/features/auth/components/SignInForm.tsx`
- `qa/phase3/.app/src/features/auth/components/SignUpForm.tsx`
- `qa/phase3/.app/src/features/tailoring/components/BeforeAfterComparison.tsx`
- `qa/phase3/.app/src/features/tailoring/components/FollowUpQuestionStep.tsx`
- `qa/phase3/.app/src/features/tailoring/components/JobEligibilityPanel.tsx`
- `src/components/auth/AuthCard.tsx`
- `src/components/auth/AuthGateView.tsx`
- `src/components/auth/AuthProvider.tsx`
- `src/components/auth/GoogleOneTap.tsx`
- `src/components/auth/SignInPage.tsx`
- `src/components/help/HelpAnswer.tsx`
- `src/components/help/HelpCategories.tsx`
- `src/components/help/HelpCategoryCard.tsx`
- `src/components/help/HelpCenterWorkspace.tsx`
- `src/components/help/HelpHighlightedText.tsx`
- `src/components/help/HelpSearchInput.tsx`
- `src/components/help/HelpSupportCard.tsx`
- `src/components/help/help-data.ts`
- `src/components/help/help-search.ts`
- `src/components/help/help-types.ts`
- `src/components/home/AuthAwareLink.tsx`
- `src/components/home/HomeFooter.tsx`
- `src/components/home/HomeHeader.tsx`
- `src/components/home/HomeStudioShowcase.tsx`
- `src/components/home/HomeThemeSwitcher.tsx`
- `src/components/home/LandingAccess.tsx`
- `src/components/home/MarketingChrome.tsx`
- `src/components/home/home-redesign.css`
- `src/components/layout/AppShell.tsx`
- `src/components/layout/SecondaryPageLayout.tsx`
- `src/components/master-bank/MasterBankItemModal.tsx`
- `src/components/master-bank/ProfileEditorCard.tsx`
- `src/components/master-bank/ResumeImportModal.tsx`
- `src/components/navigation/AccountMenu.tsx`
- `src/components/navigation/AuthHeader.tsx`
- `src/components/navigation/BrandIdentity.tsx`
- `src/components/navigation/ContextualPageHeader.tsx`
- `src/components/navigation/EditorHeader.tsx`
- `src/components/navigation/HeaderFrame.tsx`
- `src/components/navigation/MarketingHeader.tsx`
- `src/components/navigation/MarketingNavClient.tsx`
- `src/components/navigation/MobileNavigation.tsx`
- `src/components/navigation/PublicResumeHeader.tsx`
- `src/components/navigation/SharedHeader.tsx`
- `src/components/navigation/ThemeSwitcher.tsx`
- `src/components/navigation/WorkspaceHeader.tsx`
- `src/components/navigation/WorkspacePreviewHeader.tsx`
- `src/components/onboarding/AIReviewDialog.tsx`
- `src/components/onboarding/DraftRecoveryBanner.tsx`
- `src/components/onboarding/GuidedForm.tsx`
- `src/components/onboarding/MethodSelection.tsx`
- `src/components/onboarding/OnboardingFooter.tsx`
- `src/components/onboarding/OnboardingHeader.tsx`
- `src/components/onboarding/OnboardingPreviewBeat.tsx`
- `src/components/onboarding/OnboardingPreviewPanel.tsx`
- `src/components/onboarding/OnboardingShell.tsx`
- `src/components/onboarding/OnboardingStoryBeat.tsx`
- `src/components/onboarding/OnboardingStudio.tsx`
- `src/components/onboarding/onboarding-types.ts`
- `src/components/onboarding/sections/AboutYouSection.tsx`
- `src/components/onboarding/sections/AdditionalDetailsSection.tsx`
- `src/components/onboarding/sections/EducationSection.tsx`
- `src/components/onboarding/sections/ProjectsExperienceSection.tsx`
- `src/components/onboarding/sections/SkillsSection.tsx`
- `src/components/preview/DocumentStatus.tsx`
- `src/components/preview/DownloadMenu.tsx`
- `src/components/preview/FitModeSelector.tsx`
- `src/components/preview/FullscreenControl.tsx`
- `src/components/preview/GrayscaleToggle.tsx`
- `src/components/preview/ManualLayoutControls.tsx`
- `src/components/preview/MobilePreviewSettings.tsx`
- `src/components/preview/PaperSizeSelector.tsx`
- `src/components/preview/PreviewNavigation.tsx`
- `src/components/preview/PreviewStatusFeedback.tsx`
- `src/components/preview/ResumeCanvas.tsx`
- `src/components/preview/SampleResumePage.tsx`
- `src/components/preview/TemplateSelector.tsx`
- `src/components/preview/TemplateWorkspaceHeader.tsx`
- `src/components/preview/ZoomControls.tsx`
- `src/components/profile/CareerProfileHeader.tsx`
- `src/components/profile/CareerProfileWorkspace.tsx`
- `src/components/profile/ProfileDialogs.tsx`
- `src/components/profile/ProfileEmptyState.tsx`
- `src/components/profile/ProfileEntryActions.tsx`
- `src/components/profile/ProfileEntryCard.tsx`
- `src/components/profile/ProfileSectionHeader.tsx`
- `src/components/profile/ProfileSectionNav.tsx`
- `src/components/profile/ProfileSectionPagination.tsx`
- `src/components/profile/profile-sections.ts`
- `src/components/profile/sections/LanguagesSection.tsx`
- `src/components/profile/sections/LinksSection.tsx`
- `src/components/profile/sections/PersonalInfoSection.tsx`
- `src/components/profile/sections/RepeatableEntriesSection.tsx`
- `src/components/profile/sections/SkillsSection.tsx`
- `src/components/profile/sections/SummarySection.tsx`
- `src/components/profile/useCareerProfile.ts`
- `src/components/providers/AppProviders.tsx`
- `src/components/providers/QueryProvider.tsx`
- `src/components/resume/ResumeSourceInput.tsx`
- `src/components/resume/ResumeThumbnail.tsx`
- `src/components/resume/StartWorkspace.tsx`
- `src/components/resume/TailorWorkspace.tsx`
- `src/components/resume/TemplatePreview.tsx`
- `src/components/resumes/AiEditsPanel.tsx`
- `src/components/resumes/AtsScorePanel.tsx`
- `src/components/resumes/DashboardHeader.tsx`
- `src/components/resumes/DiffStudioPanel.tsx`
- `src/components/resumes/LayoutControlsPanel.tsx`
- `src/components/resumes/ManageSharingDialog.tsx`
- `src/components/resumes/PrintResumeButton.tsx`
- `src/components/resumes/PublicationPanel.tsx`
- `src/components/resumes/ResumeDashboard.tsx`
- `src/components/resumes/ResumeFields.tsx`
- `src/components/resumes/ResumeStudio.tsx`
- `src/components/resumes/UnpublishConfirmDialog.tsx`
- `src/components/resumes/useResumeDraft.ts`
- `src/components/seo/JsonLd.tsx`
- `src/components/settings/AccountIdentityCard.tsx`
- `src/components/settings/AccountSettingsWorkspace.tsx`
- `src/components/settings/AppearanceSettings.tsx`
- `src/components/settings/ChangePasswordDialog.tsx`
- `src/components/settings/DeleteAccountDialog.tsx`
- `src/components/settings/DeleteAccountSection.tsx`
- `src/components/settings/PasswordInput.tsx`
- `src/components/settings/PasswordRequirements.tsx`
- `src/components/settings/PublishedLinksSettings.tsx`
- `src/components/settings/SecuritySettings.tsx`
- `src/components/settings/SetPasswordDialog.tsx`
- `src/components/settings/SettingsHeader.tsx`
- `src/components/templates/FitStatusBadge.tsx`
- `src/components/templates/PortfolioClassicTemplate.tsx`
- `src/components/templates/ResumeRenderer.tsx`
- `src/components/templates/formatters.ts`
- `src/components/templates/legacy/ClassicAtsTemplate.tsx`
- `src/components/templates/legacy/PortfolioV1Template.tsx`
- `src/components/templates/legacy/README.md`
- `src/components/templates/legacy/StructuredTemplate.tsx`
- `src/components/templates/legacy/legacy-registry.ts`
- `src/components/templates/registry.ts`
- `src/components/theme/ThemeProvider.tsx`
- `src/components/theme/ThemeSwitcher.tsx`
- `src/components/ui/BrandLoader.tsx`
- `src/components/ui/GoogleIcon.tsx`
- `src/components/ui/Logo.tsx`
- `src/components/ui/MotionPrimitives.tsx`
- `src/components/ui/ToastProvider.tsx`
- `src/components/ui/status-pill.tsx`
- `src/features/auth/components/AuthError.tsx`
- `src/features/auth/components/AuthFooter.tsx`
- `src/features/auth/components/ForgotPasswordForm.tsx`
- `src/features/auth/components/GoogleSignInButton.tsx`
- `src/features/auth/components/ResetConfirmation.tsx`
- `src/features/auth/components/SignInForm.tsx`
- `src/features/auth/components/SignUpForm.tsx`
- `src/features/tailoring/components/BeforeAfterComparison.tsx`
- `src/features/tailoring/components/FollowUpQuestionStep.tsx`
- `src/features/tailoring/components/JobEligibilityPanel.tsx`

## Hooks (24)

- `qa/phase3/.app/src/components/profile/useCareerProfile.ts`
- `qa/phase3/.app/src/components/resumes/useResumeDraft.ts`
- `qa/phase3/.app/src/features/auth/hooks/useAuthForm.ts`
- `qa/phase3/.app/src/features/auth/hooks/useAuthRedirect.ts`
- `qa/phase3/.app/src/features/onboarding/hooks/useOnboardingDraft.ts`
- `qa/phase3/.app/src/features/onboarding/hooks/useOnboardingProgress.ts`
- `qa/phase3/.app/src/features/onboarding/hooks/useResumePreview.ts`
- `qa/phase3/.app/src/hooks/useDialogA11y.ts`
- `qa/phase3/.app/src/hooks/usePreviewFullscreen.ts`
- `qa/phase3/.app/src/hooks/usePreviewZoom.ts`
- `qa/phase3/.app/src/hooks/useResponsivePreview.ts`
- `qa/phase3/.app/src/lib/perf/user-timing.ts`
- `src/components/profile/useCareerProfile.ts`
- `src/components/resumes/useResumeDraft.ts`
- `src/features/auth/hooks/useAuthForm.ts`
- `src/features/auth/hooks/useAuthRedirect.ts`
- `src/features/onboarding/hooks/useOnboardingDraft.ts`
- `src/features/onboarding/hooks/useOnboardingProgress.ts`
- `src/features/onboarding/hooks/useResumePreview.ts`
- `src/hooks/useDialogA11y.ts`
- `src/hooks/usePreviewFullscreen.ts`
- `src/hooks/usePreviewZoom.ts`
- `src/hooks/useResponsivePreview.ts`
- `src/lib/perf/user-timing.ts`

## Services (36)

- `qa/phase3/.app/src/features/auth/services/authContextCopy.ts`
- `qa/phase3/.app/src/features/auth/services/authErrors.ts`
- `qa/phase3/.app/src/features/onboarding/services/careerProfileMerge.ts`
- `qa/phase3/.app/src/features/onboarding/services/onboardingAI.ts`
- `qa/phase3/.app/src/features/onboarding/services/onboardingMapper.ts`
- `qa/phase3/.app/src/features/onboarding/services/onboardingPersistence.ts`
- `qa/phase3/.app/src/features/onboarding/services/onboardingValidation.ts`
- `qa/phase3/.app/src/features/onboarding/services/textDiff.ts`
- `qa/phase3/.app/src/features/tailoring/services/evidenceBuilder.ts`
- `qa/phase3/.app/src/features/tailoring/services/evidenceMatcher.ts`
- `qa/phase3/.app/src/features/tailoring/services/experienceEngine.ts`
- `qa/phase3/.app/src/features/tailoring/services/factualValidator.ts`
- `qa/phase3/.app/src/features/tailoring/services/jobIntelligence.ts`
- `qa/phase3/.app/src/features/tailoring/services/meaningfulChange.ts`
- `qa/phase3/.app/src/features/tailoring/services/questionEngine.ts`
- `qa/phase3/.app/src/features/tailoring/services/skillAndBudgetOptimizer.ts`
- `qa/phase3/.app/src/features/tailoring/services/skillRelations.ts`
- `qa/phase3/.app/src/features/tailoring/services/tailoringEngine.ts`
- `src/features/auth/services/authContextCopy.ts`
- `src/features/auth/services/authErrors.ts`
- `src/features/onboarding/services/careerProfileMerge.ts`
- `src/features/onboarding/services/onboardingAI.ts`
- `src/features/onboarding/services/onboardingMapper.ts`
- `src/features/onboarding/services/onboardingPersistence.ts`
- `src/features/onboarding/services/onboardingValidation.ts`
- `src/features/onboarding/services/textDiff.ts`
- `src/features/tailoring/services/evidenceBuilder.ts`
- `src/features/tailoring/services/evidenceMatcher.ts`
- `src/features/tailoring/services/experienceEngine.ts`
- `src/features/tailoring/services/factualValidator.ts`
- `src/features/tailoring/services/jobIntelligence.ts`
- `src/features/tailoring/services/meaningfulChange.ts`
- `src/features/tailoring/services/questionEngine.ts`
- `src/features/tailoring/services/skillAndBudgetOptimizer.ts`
- `src/features/tailoring/services/skillRelations.ts`
- `src/features/tailoring/services/tailoringEngine.ts`

## Utilities (131)

- `qa/phase3/.app/src/lib/ai/gemini-schemas.ts`
- `qa/phase3/.app/src/lib/ai/grounding.ts`
- `qa/phase3/.app/src/lib/ai/index.ts`
- `qa/phase3/.app/src/lib/ai/prompts.ts`
- `qa/phase3/.app/src/lib/ai/provider.ts`
- `qa/phase3/.app/src/lib/ai/schemas.ts`
- `qa/phase3/.app/src/lib/ai/verify-import.ts`
- `qa/phase3/.app/src/lib/ai/verify-tailoring.ts`
- `qa/phase3/.app/src/lib/api/body.ts`
- `qa/phase3/.app/src/lib/api/client.ts`
- `qa/phase3/.app/src/lib/api/helpers.ts`
- `qa/phase3/.app/src/lib/auth/lifecycle.ts`
- `qa/phase3/.app/src/lib/auth/onboarding-status.ts`
- `qa/phase3/.app/src/lib/auth/one-tap.ts`
- `qa/phase3/.app/src/lib/auth/resolve-post-auth-client.ts`
- `qa/phase3/.app/src/lib/auth/return-path.ts`
- `qa/phase3/.app/src/lib/auth/session-hint.ts`
- `qa/phase3/.app/src/lib/auth/verify.ts`
- `qa/phase3/.app/src/lib/config/env.ts`
- `qa/phase3/.app/src/lib/config/site.ts`
- `qa/phase3/.app/src/lib/content/case-studies.ts`
- `qa/phase3/.app/src/lib/content/guides.ts`
- `qa/phase3/.app/src/lib/content/public-facts.ts`
- `qa/phase3/.app/src/lib/firebase/admin.ts`
- `qa/phase3/.app/src/lib/firebase/client.ts`
- `qa/phase3/.app/src/lib/firebase/config.ts`
- `qa/phase3/.app/src/lib/firebase/index.ts`
- `qa/phase3/.app/src/lib/master-bank/autosave-queue.ts`
- `qa/phase3/.app/src/lib/master-bank/events.ts`
- `qa/phase3/.app/src/lib/master-bank/persist.ts`
- `qa/phase3/.app/src/lib/motion.ts`
- `qa/phase3/.app/src/lib/pdf/extract-text.ts`
- `qa/phase3/.app/src/lib/pdf/inspect-pdf.ts`
- `qa/phase3/.app/src/lib/perf/server-timing.ts`
- `qa/phase3/.app/src/lib/perf/user-timing.ts`
- `qa/phase3/.app/src/lib/query/cache-sync.ts`
- `qa/phase3/.app/src/lib/query/query-client.ts`
- `qa/phase3/.app/src/lib/query/query-keys.ts`
- `qa/phase3/.app/src/lib/resume/analysis-engine.ts`
- `qa/phase3/.app/src/lib/resume/analysis.ts`
- `qa/phase3/.app/src/lib/resume/auto-fit.ts`
- `qa/phase3/.app/src/lib/resume/base-resume.ts`
- `qa/phase3/.app/src/lib/resume/dashboard-filter.ts`
- `qa/phase3/.app/src/lib/resume/document.ts`
- `qa/phase3/.app/src/lib/resume/docx-archive.ts`
- `qa/phase3/.app/src/lib/resume/draft-controller.ts`
- `qa/phase3/.app/src/lib/resume/export-docx.ts`
- `qa/phase3/.app/src/lib/resume/export-pdf.ts`
- `qa/phase3/.app/src/lib/resume/extract-text.ts`
- `qa/phase3/.app/src/lib/resume/ingest-handler.ts`
- `qa/phase3/.app/src/lib/resume/links.ts`
- `qa/phase3/.app/src/lib/resume/local-drafts.ts`
- `qa/phase3/.app/src/lib/resume/pagination.ts`
- `qa/phase3/.app/src/lib/resume/pdf-validator.ts`
- `qa/phase3/.app/src/lib/resume/preview-preset.ts`
- `qa/phase3/.app/src/lib/resume/publication.ts`
- `qa/phase3/.app/src/lib/resume/spacing-preference.ts`
- `qa/phase3/.app/src/lib/sample-resume.ts`
- `qa/phase3/.app/src/lib/security/quota.ts`
- `qa/phase3/.app/src/lib/seo/schema.ts`
- `qa/phase3/.app/src/lib/supabase/index.ts`
- `qa/phase3/.app/src/lib/supabase/server.ts`
- `qa/phase3/.app/src/lib/supabase/spacing-fallback.ts`
- `qa/phase3/.app/src/lib/theme.ts`
- `qa/phase3/.app/src/lib/uuid.ts`
- `src/lib/ai/gemini-schemas.ts`
- `src/lib/ai/grounding.ts`
- `src/lib/ai/index.ts`
- `src/lib/ai/prompts.ts`
- `src/lib/ai/proposals.ts`
- `src/lib/ai/provider.ts`
- `src/lib/ai/schemas.ts`
- `src/lib/ai/verify-import.ts`
- `src/lib/ai/verify-tailoring.ts`
- `src/lib/api/body.ts`
- `src/lib/api/client.ts`
- `src/lib/api/helpers.ts`
- `src/lib/auth/lifecycle.ts`
- `src/lib/auth/onboarding-status.ts`
- `src/lib/auth/one-tap.ts`
- `src/lib/auth/resolve-post-auth-client.ts`
- `src/lib/auth/return-path.ts`
- `src/lib/auth/session-hint.ts`
- `src/lib/auth/verify.ts`
- `src/lib/config/env.ts`
- `src/lib/config/site.ts`
- `src/lib/content/case-studies.ts`
- `src/lib/content/guides.ts`
- `src/lib/content/public-facts.ts`
- `src/lib/firebase/admin.ts`
- `src/lib/firebase/client.ts`
- `src/lib/firebase/config.ts`
- `src/lib/firebase/index.ts`
- `src/lib/master-bank/autosave-queue.ts`
- `src/lib/master-bank/events.ts`
- `src/lib/master-bank/persist.ts`
- `src/lib/motion.ts`
- `src/lib/pdf/extract-text.ts`
- `src/lib/pdf/inspect-pdf.ts`
- `src/lib/perf/server-timing.ts`
- `src/lib/perf/user-timing.ts`
- `src/lib/query/cache-sync.ts`
- `src/lib/query/query-client.ts`
- `src/lib/query/query-keys.ts`
- `src/lib/resume/analysis-engine.ts`
- `src/lib/resume/analysis.ts`
- `src/lib/resume/auto-fit.ts`
- `src/lib/resume/base-resume.ts`
- `src/lib/resume/dashboard-filter.ts`
- `src/lib/resume/document.ts`
- `src/lib/resume/docx-archive.ts`
- `src/lib/resume/draft-controller.ts`
- `src/lib/resume/export-docx.ts`
- `src/lib/resume/export-pdf.ts`
- `src/lib/resume/extract-text.ts`
- `src/lib/resume/ingest-handler.ts`
- `src/lib/resume/links.ts`
- `src/lib/resume/local-drafts.ts`
- `src/lib/resume/pagination.ts`
- `src/lib/resume/pdf-validator.ts`
- `src/lib/resume/preview-preset.ts`
- `src/lib/resume/publication.ts`
- `src/lib/resume/spacing-preference.ts`
- `src/lib/sample-resume.ts`
- `src/lib/security/quota.ts`
- `src/lib/seo/schema.ts`
- `src/lib/supabase/index.ts`
- `src/lib/supabase/server.ts`
- `src/lib/supabase/spacing-fallback.ts`
- `src/lib/theme.ts`
- `src/lib/uuid.ts`

## Database (16)

- `qa/phase3/.app/src/lib/supabase/index.ts`
- `qa/phase3/.app/src/lib/supabase/server.ts`
- `qa/phase3/.app/src/lib/supabase/spacing-fallback.ts`
- `src/lib/supabase/index.ts`
- `src/lib/supabase/server.ts`
- `src/lib/supabase/spacing-fallback.ts`
- `supabase/migrations/001_initial_schema.sql`
- `supabase/migrations/002_auto_spacing_mode.sql`
- `supabase/migrations/003_request_security.sql`
- `supabase/migrations/004_resume_documents.sql`
- `supabase/migrations/005_resume_publications.sql`
- `supabase/migrations/006_account_lifecycle.sql`
- `supabase/migrations/007_career_profile_transactions.sql`
- `supabase/migrations/008_profile_social_links.sql`
- `supabase/migrations/009_onboarding_state.sql`
- `supabase/migrations/010_performance_indexes.sql`

## Migrations (10)

- `supabase/migrations/001_initial_schema.sql`
- `supabase/migrations/002_auto_spacing_mode.sql`
- `supabase/migrations/003_request_security.sql`
- `supabase/migrations/004_resume_documents.sql`
- `supabase/migrations/005_resume_publications.sql`
- `supabase/migrations/006_account_lifecycle.sql`
- `supabase/migrations/007_career_profile_transactions.sql`
- `supabase/migrations/008_profile_social_links.sql`
- `supabase/migrations/009_onboarding_state.sql`
- `supabase/migrations/010_performance_indexes.sql`

## Authentication (104)

- `docs/audit/05-AUTH-AND-ACCESS-MATRIX.md`
- `docs/audit/evidence/sign-in-1440-dark.jpg`
- `docs/audit/evidence/sign-in-1440-light.jpg`
- `docs/audit/evidence/sign-in-320-dark.jpg`
- `docs/audit/evidence/sign-in-320-light.jpg`
- `docs/audit/evidence/sign-in-390-dark.jpg`
- `docs/audit/evidence/sign-in-390-light.jpg`
- `docs/audit/evidence/sign-in-768-dark.jpg`
- `docs/audit/evidence/sign-in-768-light.jpg`
- `docs/auth-review/reset-desktop-light.png`
- `docs/auth-review/reset-sent-desktop-light.png`
- `docs/auth-review/signin-desktop-dark.png`
- `docs/auth-review/signin-desktop-light.png`
- `docs/auth-review/signin-error-desktop-light.png`
- `docs/auth-review/signin-mobile-320-light.png`
- `docs/auth-review/signin-mobile-dark.png`
- `docs/auth-review/signin-mobile-light.png`
- `docs/auth-review/signup-desktop-light.png`
- `docs/auth-review/signup-mobile-light.png`
- `docs/authentication/AUTH-DESIGN.md`
- `docs/authentication/AUTH-FLOW.md`
- `docs/authentication/AUTH-PERFORMANCE.md`
- `docs/authentication/AUTH-SECURITY.md`
- `docs/authentication/AUTH-TESTING.md`
- `docs/authentication/AUTHENTICATION.md`
- `docs/authentication/IMPLEMENTATION-STATUS.md`
- `docs/memory/NEXT-SESSION.md`
- `docs/onboarding/NEXT-SESSION.md`
- `docs/performance/AUTH-PERFORMANCE.md`
- `docs/performance/NEXT-SESSION.md`
- `qa/phase3/.app/src/app/(workspace)/sign-in/page.tsx`
- `qa/phase3/.app/src/components/auth/AuthCard.tsx`
- `qa/phase3/.app/src/components/auth/AuthGateView.tsx`
- `qa/phase3/.app/src/components/auth/AuthProvider.tsx`
- `qa/phase3/.app/src/components/auth/GoogleOneTap.tsx`
- `qa/phase3/.app/src/components/auth/SignInPage.tsx`
- `qa/phase3/.app/src/components/home/AuthAwareLink.tsx`
- `qa/phase3/.app/src/components/navigation/AuthHeader.tsx`
- `qa/phase3/.app/src/components/settings/ChangePasswordDialog.tsx`
- `qa/phase3/.app/src/components/settings/PasswordInput.tsx`
- `qa/phase3/.app/src/components/settings/PasswordRequirements.tsx`
- `qa/phase3/.app/src/components/settings/SetPasswordDialog.tsx`
- `qa/phase3/.app/src/features/auth/components/AuthError.tsx`
- `qa/phase3/.app/src/features/auth/components/AuthFooter.tsx`
- `qa/phase3/.app/src/features/auth/components/ForgotPasswordForm.tsx`
- `qa/phase3/.app/src/features/auth/components/GoogleSignInButton.tsx`
- `qa/phase3/.app/src/features/auth/components/ResetConfirmation.tsx`
- `qa/phase3/.app/src/features/auth/components/SignInForm.tsx`
- `qa/phase3/.app/src/features/auth/components/SignUpForm.tsx`
- `qa/phase3/.app/src/features/auth/hooks/useAuthForm.ts`
- `qa/phase3/.app/src/features/auth/hooks/useAuthRedirect.ts`
- `qa/phase3/.app/src/features/auth/schemas/authSchemas.ts`
- `qa/phase3/.app/src/features/auth/services/authContextCopy.ts`
- `qa/phase3/.app/src/features/auth/services/authErrors.ts`
- `qa/phase3/.app/src/lib/auth/lifecycle.ts`
- `qa/phase3/.app/src/lib/auth/onboarding-status.ts`
- `qa/phase3/.app/src/lib/auth/one-tap.ts`
- `qa/phase3/.app/src/lib/auth/resolve-post-auth-client.ts`
- `qa/phase3/.app/src/lib/auth/return-path.ts`
- `qa/phase3/.app/src/lib/auth/session-hint.ts`
- `qa/phase3/.app/src/lib/auth/verify.ts`
- `qa/phase3/.app/src/lib/firebase/admin.ts`
- `qa/phase3/.app/src/lib/firebase/client.ts`
- `qa/phase3/.app/src/lib/firebase/config.ts`
- `qa/phase3/.app/src/lib/firebase/index.ts`
- `qa/regression-tests/db-auth-security.test.ts`
- `src/app/(workspace)/sign-in/page.tsx`
- `src/components/auth/AuthCard.tsx`
- `src/components/auth/AuthGateView.tsx`
- `src/components/auth/AuthProvider.tsx`
- `src/components/auth/GoogleOneTap.tsx`
- `src/components/auth/SignInPage.tsx`
- `src/components/home/AuthAwareLink.tsx`
- `src/components/navigation/AuthHeader.tsx`
- `src/components/settings/ChangePasswordDialog.tsx`
- `src/components/settings/PasswordInput.tsx`
- `src/components/settings/PasswordRequirements.tsx`
- `src/components/settings/SetPasswordDialog.tsx`
- `src/features/auth/components/AuthError.tsx`
- `src/features/auth/components/AuthFooter.tsx`
- `src/features/auth/components/ForgotPasswordForm.tsx`
- `src/features/auth/components/GoogleSignInButton.tsx`
- `src/features/auth/components/ResetConfirmation.tsx`
- `src/features/auth/components/SignInForm.tsx`
- `src/features/auth/components/SignUpForm.tsx`
- `src/features/auth/hooks/useAuthForm.ts`
- `src/features/auth/hooks/useAuthRedirect.ts`
- `src/features/auth/schemas/authSchemas.ts`
- `src/features/auth/services/authContextCopy.ts`
- `src/features/auth/services/authErrors.ts`
- `src/lib/auth/lifecycle.ts`
- `src/lib/auth/onboarding-status.ts`
- `src/lib/auth/one-tap.ts`
- `src/lib/auth/resolve-post-auth-client.ts`
- `src/lib/auth/return-path.ts`
- `src/lib/auth/session-hint.ts`
- `src/lib/auth/verify.ts`
- `src/lib/firebase/admin.ts`
- `src/lib/firebase/client.ts`
- `src/lib/firebase/config.ts`
- `src/lib/firebase/index.ts`
- `tests/auth-redesign.test.ts`
- `tests/e2e/auth-redesign.spec.ts`
- `tests/onboarding-auth-flow.test.ts`

## AI and LLM (77)

- `docs/TAILORING_ENGINEERING_REPORT.md`
- `docs/audit/08-AI-SAFETY-AND-GROUNDING.md`
- `docs/onboarding-review/after/ai-dialog-desktop-1440.png`
- `docs/onboarding-review/after/ai-diff-desktop-1440.png`
- `docs/onboarding-review/before/ai-inline-desktop-1440.png`
- `docs/onboarding/AI-INTEGRATION.md`
- `docs/onboarding/AI-REVIEW.md`
- `docs/visual-review/restored-tailor-768-light.jpg`
- `qa/ai-evaluation/real-check.json`
- `qa/ai-evaluation/results.json`
- `qa/phase3/.app/src/app/(workspace)/tailor/page.tsx`
- `qa/phase3/.app/src/app/api/onboarding/assist/route.ts`
- `qa/phase3/.app/src/app/api/resumes/[id]/assist/route.ts`
- `qa/phase3/.app/src/app/api/tailor/analyze/route.ts`
- `qa/phase3/.app/src/app/api/tailor/route.ts`
- `qa/phase3/.app/src/app/llms.txt/route.ts`
- `qa/phase3/.app/src/components/resume/TailorWorkspace.tsx`
- `qa/phase3/.app/src/features/onboarding/services/onboardingAI.ts`
- `qa/phase3/.app/src/features/tailoring/components/BeforeAfterComparison.tsx`
- `qa/phase3/.app/src/features/tailoring/components/FollowUpQuestionStep.tsx`
- `qa/phase3/.app/src/features/tailoring/components/JobEligibilityPanel.tsx`
- `qa/phase3/.app/src/features/tailoring/diagnostics.ts`
- `qa/phase3/.app/src/features/tailoring/schemas.ts`
- `qa/phase3/.app/src/features/tailoring/services/evidenceBuilder.ts`
- `qa/phase3/.app/src/features/tailoring/services/evidenceMatcher.ts`
- `qa/phase3/.app/src/features/tailoring/services/experienceEngine.ts`
- `qa/phase3/.app/src/features/tailoring/services/factualValidator.ts`
- `qa/phase3/.app/src/features/tailoring/services/jobIntelligence.ts`
- `qa/phase3/.app/src/features/tailoring/services/meaningfulChange.ts`
- `qa/phase3/.app/src/features/tailoring/services/questionEngine.ts`
- `qa/phase3/.app/src/features/tailoring/services/skillAndBudgetOptimizer.ts`
- `qa/phase3/.app/src/features/tailoring/services/skillRelations.ts`
- `qa/phase3/.app/src/features/tailoring/services/tailoringEngine.ts`
- `qa/phase3/.app/src/lib/ai/gemini-schemas.ts`
- `qa/phase3/.app/src/lib/ai/grounding.ts`
- `qa/phase3/.app/src/lib/ai/index.ts`
- `qa/phase3/.app/src/lib/ai/prompts.ts`
- `qa/phase3/.app/src/lib/ai/provider.ts`
- `qa/phase3/.app/src/lib/ai/schemas.ts`
- `qa/phase3/.app/src/lib/ai/verify-import.ts`
- `qa/phase3/.app/src/lib/ai/verify-tailoring.ts`
- `qa/regression-tests/ai-intelligence.test.ts`
- `src/app/(workspace)/tailor/page.tsx`
- `src/app/api/onboarding/assist/route.ts`
- `src/app/api/resumes/[id]/assist/route.ts`
- `src/app/api/tailor/analyze/route.ts`
- `src/app/api/tailor/route.ts`
- `src/app/llms.txt/route.ts`
- `src/components/resume/TailorWorkspace.tsx`
- `src/features/onboarding/services/onboardingAI.ts`
- `src/features/tailoring/components/BeforeAfterComparison.tsx`
- `src/features/tailoring/components/FollowUpQuestionStep.tsx`
- `src/features/tailoring/components/JobEligibilityPanel.tsx`
- `src/features/tailoring/diagnostics.ts`
- `src/features/tailoring/schemas.ts`
- `src/features/tailoring/services/evidenceBuilder.ts`
- `src/features/tailoring/services/evidenceMatcher.ts`
- `src/features/tailoring/services/experienceEngine.ts`
- `src/features/tailoring/services/factualValidator.ts`
- `src/features/tailoring/services/jobIntelligence.ts`
- `src/features/tailoring/services/meaningfulChange.ts`
- `src/features/tailoring/services/questionEngine.ts`
- `src/features/tailoring/services/skillAndBudgetOptimizer.ts`
- `src/features/tailoring/services/skillRelations.ts`
- `src/features/tailoring/services/tailoringEngine.ts`
- `src/lib/ai/gemini-schemas.ts`
- `src/lib/ai/grounding.ts`
- `src/lib/ai/index.ts`
- `src/lib/ai/prompts.ts`
- `src/lib/ai/proposals.ts`
- `src/lib/ai/provider.ts`
- `src/lib/ai/schemas.ts`
- `src/lib/ai/verify-import.ts`
- `src/lib/ai/verify-tailoring.ts`
- `tests/e2e/tailoring-engine.spec.ts`
- `tests/tailoring-matrix-25.test.ts`
- `tests/tailoring-reproduction.test.ts`

## ATS and Matching (53)

- `docs/audit/evidence/cycle1-home-1440-dark.jpg`
- `docs/audit/evidence/cycle1-home-1440-light.jpg`
- `docs/audit/evidence/cycle1-home-390-dark.jpg`
- `docs/audit/evidence/cycle1-home-390-light.jpg`
- `docs/audit/evidence/cycle1-preview-1440-dark.jpg`
- `docs/audit/evidence/cycle1-preview-1440-light.jpg`
- `docs/audit/evidence/cycle1-preview-390-dark.jpg`
- `docs/audit/evidence/cycle1-preview-390-light.jpg`
- `docs/audit/evidence/home-1440-dark.jpg`
- `docs/audit/evidence/home-1440-light.jpg`
- `docs/audit/evidence/home-320-dark.jpg`
- `docs/audit/evidence/home-320-light.jpg`
- `docs/audit/evidence/home-390-dark.jpg`
- `docs/audit/evidence/home-390-light.jpg`
- `docs/audit/evidence/home-768-dark.jpg`
- `docs/audit/evidence/home-768-light.jpg`
- `docs/audit/evidence/playwright-baseline.json`
- `docs/audit/evidence/playwright-cycle1.json`
- `docs/audit/evidence/playwright-cycle3.json`
- `docs/audit/evidence/preview-1440-dark.jpg`
- `docs/audit/evidence/preview-1440-light.jpg`
- `docs/audit/evidence/preview-320-dark.jpg`
- `docs/audit/evidence/preview-320-light.jpg`
- `docs/audit/evidence/preview-390-dark.jpg`
- `docs/audit/evidence/preview-390-light.jpg`
- `docs/audit/evidence/preview-768-dark.jpg`
- `docs/audit/evidence/preview-768-light.jpg`
- `docs/audit/evidence/preview-baseline.pdf`
- `docs/audit/evidence/preview-cycle1.pdf`
- `docs/audit/evidence/preview-dark-a4-cycle3.pdf`
- `docs/audit/evidence/preview-letter-compact-cycle3.pdf`
- `docs/audit/evidence/preview-multipage-cycle3.pdf`
- `docs/audit/evidence/sign-in-1440-dark.jpg`
- `docs/audit/evidence/sign-in-1440-light.jpg`
- `docs/audit/evidence/sign-in-320-dark.jpg`
- `docs/audit/evidence/sign-in-320-light.jpg`
- `docs/audit/evidence/sign-in-390-dark.jpg`
- `docs/audit/evidence/sign-in-390-light.jpg`
- `docs/audit/evidence/sign-in-768-dark.jpg`
- `docs/audit/evidence/sign-in-768-light.jpg`
- `docs/autofit-v2-review/studio-classic-ats-1440-dark.jpg`
- `qa/ats-evaluation/results.json`
- `qa/phase3/.app/src/features/tailoring/components/JobEligibilityPanel.tsx`
- `qa/phase3/.app/src/features/tailoring/services/evidenceBuilder.ts`
- `qa/phase3/.app/src/features/tailoring/services/evidenceMatcher.ts`
- `qa/phase3/.app/src/features/tailoring/services/jobIntelligence.ts`
- `qa/phase3/.app/src/lib/resume/analysis-engine.ts`
- `qa/regression-tests/experience-ats.test.ts`
- `src/features/tailoring/components/JobEligibilityPanel.tsx`
- `src/features/tailoring/services/evidenceBuilder.ts`
- `src/features/tailoring/services/evidenceMatcher.ts`
- `src/features/tailoring/services/jobIntelligence.ts`
- `src/lib/resume/analysis-engine.ts`

## PDF and Export (72)

- `docs/audit/09-PDF-DOCX-EXPORT-AUDIT.md`
- `docs/audit/ATS_PDF_REPORT.md`
- `docs/audit/evidence/preview-baseline.pdf`
- `docs/audit/evidence/preview-cycle1.pdf`
- `docs/audit/evidence/preview-dark-a4-cycle3.pdf`
- `docs/audit/evidence/preview-letter-compact-cycle3.pdf`
- `docs/audit/evidence/preview-multipage-cycle3.pdf`
- `docs/autofit-review/after-compact-creative-1440.jpg`
- `docs/autofit-review/after-creative-hidden-url-1440.jpg`
- `docs/autofit-review/after-multipage-1440.jpg`
- `docs/autofit-review/after-public-underfilled-1440.jpg`
- `docs/autofit-review/after-slight-overflow-1440.jpg`
- `docs/autofit-review/after-sparse-classic-1440.jpg`
- `docs/autofit-review/after-twopage-1440.jpg`
- `docs/autofit-review/after-underfilled-1440.jpg`
- `docs/autofit-review/after-underfilled-fullsheet-1440.jpg`
- `docs/autofit-review/after-underfilled-mobile-390.jpg`
- `docs/autofit-review/before-underfilled-1440.jpg`
- `docs/autofit-review/before-underfilled-fullsheet-1440.jpg`
- `docs/autofit-review/public-shared-1page.pdf`
- `docs/autofit-review/smart-autofit-1page.pdf`
- `docs/autofit-review/smart-autofit-2page.pdf`
- `docs/autofit-review/smart-autofit-multipage.pdf`
- `docs/autofit-v2-review/dashboard-1440-dark.jpg`
- `docs/autofit-v2-review/public-shared-1440-dark.jpg`
- `docs/autofit-v2-review/senior-multipage-1440-dark.jpg`
- `docs/autofit-v2-review/studio-classic-ats-1440-dark.jpg`
- `docs/autofit-v2-review/studio-creative-1440-dark.jpg`
- `docs/autofit-v2-review/studio-portfolio-v1-1440-dark.jpg`
- `docs/autofit-v2-review/studio-portfolio-v1-1440-light.jpg`
- `docs/autofit-v2-review/studio-portfolio-v1-390-dark.jpg`
- `qa/pdf-verification/browser-pdf-report.json`
- `qa/pdf-verification/dense-veteran-a4.pdf`
- `qa/pdf-verification/preview-sample-a4.pdf`
- `qa/pdf-verification/preview-sample-letter.pdf`
- `qa/pdf-verification/unit-validation.json`
- `qa/phase2/local.pdf`
- `qa/phase2/pdftmp/.last-run.json`
- `qa/phase2/qa/pdf-verification/browser-pdf-report.json`
- `qa/phase2/qa/pdf-verification/dense-veteran-a4.pdf`
- `qa/phase2/qa/pdf-verification/preview-sample-a4.pdf`
- `qa/phase2/qa/pdf-verification/preview-sample-letter.pdf`
- `qa/phase2/qa/pdf-verification/sheets.json`
- `qa/phase3/.app/src/app/api/parse-pdf/route.ts`
- `qa/phase3/.app/src/app/api/validate-pdf/route.ts`
- `qa/phase3/.app/src/components/profile/ProfileSectionPagination.tsx`
- `qa/phase3/.app/src/components/resumes/PrintResumeButton.tsx`
- `qa/phase3/.app/src/lib/pdf/extract-text.ts`
- `qa/phase3/.app/src/lib/pdf/inspect-pdf.ts`
- `qa/phase3/.app/src/lib/resume/auto-fit.ts`
- `qa/phase3/.app/src/lib/resume/docx-archive.ts`
- `qa/phase3/.app/src/lib/resume/export-docx.ts`
- `qa/phase3/.app/src/lib/resume/export-pdf.ts`
- `qa/phase3/.app/src/lib/resume/pagination.ts`
- `qa/phase3/.app/src/lib/resume/pdf-validator.ts`
- `qa/regression-tests/pdf-import-roundtrip.test.ts`
- `src/app/api/parse-pdf/route.ts`
- `src/app/api/validate-pdf/route.ts`
- `src/components/profile/ProfileSectionPagination.tsx`
- `src/components/resumes/PrintResumeButton.tsx`
- `src/lib/pdf/extract-text.ts`
- `src/lib/pdf/inspect-pdf.ts`
- `src/lib/resume/auto-fit.ts`
- `src/lib/resume/docx-archive.ts`
- `src/lib/resume/export-docx.ts`
- `src/lib/resume/export-pdf.ts`
- `src/lib/resume/pagination.ts`
- `src/lib/resume/pdf-validator.ts`
- `tests/e2e/pdf-export.spec.ts`
- `tests/pdf-pagination-regression.test.ts`
- `tests/smart-auto-fit.test.ts`
- `tests/templates-and-export.test.ts`

## Styling (4)

- `qa/phase3/.app/src/app/globals.css`
- `qa/phase3/.app/src/components/home/home-redesign.css`
- `src/app/globals.css`
- `src/components/home/home-redesign.css`

## Testing (442)

- `docs/audit/evidence/playwright-baseline.json`
- `docs/audit/evidence/playwright-cycle1.json`
- `docs/audit/evidence/playwright-cycle3.json`
- `playwright.config.ts`
- `qa/README.md`
- `qa/accessibility/report.json`
- `qa/ai-evaluation/real-check.json`
- `qa/ai-evaluation/results.json`
- `qa/architecture-audit.md`
- `qa/ats-evaluation/results.json`
- `qa/defect-register.md`
- `qa/e2e/qa-verification.spec.ts`
- `qa/feature-inventory.md`
- `qa/final-quality-report.md`
- `qa/ground-truth/candidates.ts`
- `qa/ground-truth/combinations.ts`
- `qa/ground-truth/jobs.ts`
- `qa/pdf-verification/browser-pdf-report.json`
- `qa/pdf-verification/dense-veteran-a4.pdf`
- `qa/pdf-verification/preview-sample-a4.pdf`
- `qa/pdf-verification/preview-sample-letter.pdf`
- `qa/pdf-verification/unit-validation.json`
- `qa/performance/browser-scale-report.json`
- `qa/performance/mutation-report.json`
- `qa/performance/property-test-report.json`
- `qa/persistence/results.json`
- `qa/phase2/baseline.json`
- `qa/phase2/checks.txt`
- `qa/phase2/demo.mjs`
- `qa/phase2/desktop-alternative.png`
- `qa/phase2/devices.md`
- `qa/phase2/failures.md`
- `qa/phase2/holdout.json`
- `qa/phase2/landing1440.png`
- `qa/phase2/landing320.png`
- `qa/phase2/live.mjs`
- `qa/phase2/local.json`
- `qa/phase2/local.pdf`
- `qa/phase2/local.sh`
- `qa/phase2/matrix.json`
- `qa/phase2/mutant.txt`
- `qa/phase2/mutation.mts`
- `qa/phase2/pdftmp/.last-run.json`
- `qa/phase2/pilot-triage.json`
- `qa/phase2/pilot.json`
- `qa/phase2/qa/pdf-verification/browser-pdf-report.json`
- `qa/phase2/qa/pdf-verification/dense-veteran-a4.pdf`
- `qa/phase2/qa/pdf-verification/preview-sample-a4.pdf`
- `qa/phase2/qa/pdf-verification/preview-sample-letter.pdf`
- `qa/phase2/qa/pdf-verification/sheets.json`
- `qa/phase2/qa/screenshots/studio-dense-1440-light.png`
- `qa/phase2/replay.json`
- `qa/phase2/report.md`
- `qa/phase2/scenarios-before.json`
- `qa/phase2/scenarios.json`
- `qa/phase2/scenarios.mjs`
- `qa/phase2/schema.txt`
- `qa/phase2/studio1440.png`
- `qa/phase2/studio320.png`
- `qa/phase2/templates1440.png`
- `qa/phase2/templates320.png`
- `qa/phase2/tmp/.last-run.json`
- `qa/phase2/triage-before.json`
- `qa/phase2/triage.json`
- `qa/phase3/.app/.gitignore`
- `qa/phase3/.app/next-env.d.ts`
- `qa/phase3/.app/next.config.ts`
- `qa/phase3/.app/package.json`
- `qa/phase3/.app/postcss.config.mjs`
- `qa/phase3/.app/src/app/(marketing)/[info]/page.tsx`
- `qa/phase3/.app/src/app/(workspace)/create/page.tsx`
- `qa/phase3/.app/src/app/(workspace)/dashboard/page.tsx`
- `qa/phase3/.app/src/app/(workspace)/layout.tsx`
- `qa/phase3/.app/src/app/(workspace)/loading.tsx`
- `qa/phase3/.app/src/app/(workspace)/onboarding/page.tsx`
- `qa/phase3/.app/src/app/(workspace)/profile/page.tsx`
- `qa/phase3/.app/src/app/(workspace)/published/page.tsx`
- `qa/phase3/.app/src/app/(workspace)/resumes/[id]/page.tsx`
- `qa/phase3/.app/src/app/(workspace)/settings/page.tsx`
- `qa/phase3/.app/src/app/(workspace)/sign-in/page.tsx`
- `qa/phase3/.app/src/app/(workspace)/tailor/page.tsx`
- `qa/phase3/.app/src/app/api/account/route.ts`
- `qa/phase3/.app/src/app/api/health/route.ts`
- `qa/phase3/.app/src/app/api/ingest-resume/route.ts`
- `qa/phase3/.app/src/app/api/master-bank/route.ts`
- `qa/phase3/.app/src/app/api/onboarding/assist/route.ts`
- `qa/phase3/.app/src/app/api/onboarding/route.ts`
- `qa/phase3/.app/src/app/api/parse-pdf/route.ts`
- `qa/phase3/.app/src/app/api/resumes/[id]/assist/route.ts`
- `qa/phase3/.app/src/app/api/resumes/[id]/publication/route.ts`
- `qa/phase3/.app/src/app/api/resumes/[id]/route.ts`
- `qa/phase3/.app/src/app/api/resumes/route.ts`
- `qa/phase3/.app/src/app/api/tailor/analyze/route.ts`
- `qa/phase3/.app/src/app/api/tailor/route.ts`
- `qa/phase3/.app/src/app/api/validate-pdf/route.ts`
- `qa/phase3/.app/src/app/globals.css`
- `qa/phase3/.app/src/app/guides/[slug]/page.tsx`
- `qa/phase3/.app/src/app/guides/page.tsx`
- `qa/phase3/.app/src/app/help/page.tsx`
- `qa/phase3/.app/src/app/how-it-works/page.tsx`
- `qa/phase3/.app/src/app/icon.tsx`
- `qa/phase3/.app/src/app/layout.tsx`
- `qa/phase3/.app/src/app/llms.txt/route.ts`
- `qa/phase3/.app/src/app/master-bank/page.tsx`
- `qa/phase3/.app/src/app/not-found.tsx`
- `qa/phase3/.app/src/app/opengraph-image.tsx`
- `qa/phase3/.app/src/app/page.tsx`
- `qa/phase3/.app/src/app/preview/page.tsx`
- `qa/phase3/.app/src/app/r/[slug]/page.tsx`
- `qa/phase3/.app/src/app/resume-examples/page.tsx`
- `qa/phase3/.app/src/app/robots.ts`
- `qa/phase3/.app/src/app/sitemap.ts`
- `qa/phase3/.app/src/app/templates/page.tsx`
- `qa/phase3/.app/src/components/auth/AuthCard.tsx`
- `qa/phase3/.app/src/components/auth/AuthGateView.tsx`
- `qa/phase3/.app/src/components/auth/AuthProvider.tsx`
- `qa/phase3/.app/src/components/auth/GoogleOneTap.tsx`
- `qa/phase3/.app/src/components/auth/SignInPage.tsx`
- `qa/phase3/.app/src/components/help/HelpAnswer.tsx`
- `qa/phase3/.app/src/components/help/HelpCategories.tsx`
- `qa/phase3/.app/src/components/help/HelpCategoryCard.tsx`
- `qa/phase3/.app/src/components/help/HelpCenterWorkspace.tsx`
- `qa/phase3/.app/src/components/help/HelpHighlightedText.tsx`
- `qa/phase3/.app/src/components/help/HelpSearchInput.tsx`
- `qa/phase3/.app/src/components/help/HelpSupportCard.tsx`
- `qa/phase3/.app/src/components/help/help-data.ts`
- `qa/phase3/.app/src/components/help/help-search.ts`
- `qa/phase3/.app/src/components/help/help-types.ts`
- `qa/phase3/.app/src/components/home/AuthAwareLink.tsx`
- `qa/phase3/.app/src/components/home/HomeFooter.tsx`
- `qa/phase3/.app/src/components/home/HomeHeader.tsx`
- `qa/phase3/.app/src/components/home/HomeStudioShowcase.tsx`
- `qa/phase3/.app/src/components/home/HomeThemeSwitcher.tsx`
- `qa/phase3/.app/src/components/home/LandingAccess.tsx`
- `qa/phase3/.app/src/components/home/MarketingChrome.tsx`
- `qa/phase3/.app/src/components/home/home-redesign.css`
- `qa/phase3/.app/src/components/layout/AppShell.tsx`
- `qa/phase3/.app/src/components/layout/SecondaryPageLayout.tsx`
- `qa/phase3/.app/src/components/master-bank/MasterBankItemModal.tsx`
- `qa/phase3/.app/src/components/master-bank/ProfileEditorCard.tsx`
- `qa/phase3/.app/src/components/master-bank/ResumeImportModal.tsx`
- `qa/phase3/.app/src/components/navigation/AccountMenu.tsx`
- `qa/phase3/.app/src/components/navigation/AuthHeader.tsx`
- `qa/phase3/.app/src/components/navigation/BrandIdentity.tsx`
- `qa/phase3/.app/src/components/navigation/ContextualPageHeader.tsx`
- `qa/phase3/.app/src/components/navigation/EditorHeader.tsx`
- `qa/phase3/.app/src/components/navigation/HeaderFrame.tsx`
- `qa/phase3/.app/src/components/navigation/MarketingHeader.tsx`
- `qa/phase3/.app/src/components/navigation/MarketingNavClient.tsx`
- `qa/phase3/.app/src/components/navigation/MobileNavigation.tsx`
- `qa/phase3/.app/src/components/navigation/PublicResumeHeader.tsx`
- `qa/phase3/.app/src/components/navigation/SharedHeader.tsx`
- `qa/phase3/.app/src/components/navigation/ThemeSwitcher.tsx`
- `qa/phase3/.app/src/components/navigation/WorkspaceHeader.tsx`
- `qa/phase3/.app/src/components/navigation/WorkspacePreviewHeader.tsx`
- `qa/phase3/.app/src/components/onboarding/AIReviewDialog.tsx`
- `qa/phase3/.app/src/components/onboarding/DraftRecoveryBanner.tsx`
- `qa/phase3/.app/src/components/onboarding/GuidedForm.tsx`
- `qa/phase3/.app/src/components/onboarding/MethodSelection.tsx`
- `qa/phase3/.app/src/components/onboarding/OnboardingFooter.tsx`
- `qa/phase3/.app/src/components/onboarding/OnboardingHeader.tsx`
- `qa/phase3/.app/src/components/onboarding/OnboardingPreviewBeat.tsx`
- `qa/phase3/.app/src/components/onboarding/OnboardingPreviewPanel.tsx`
- `qa/phase3/.app/src/components/onboarding/OnboardingShell.tsx`
- `qa/phase3/.app/src/components/onboarding/OnboardingStoryBeat.tsx`
- `qa/phase3/.app/src/components/onboarding/OnboardingStudio.tsx`
- `qa/phase3/.app/src/components/onboarding/onboarding-types.ts`
- `qa/phase3/.app/src/components/onboarding/sections/AboutYouSection.tsx`
- `qa/phase3/.app/src/components/onboarding/sections/AdditionalDetailsSection.tsx`
- `qa/phase3/.app/src/components/onboarding/sections/EducationSection.tsx`
- `qa/phase3/.app/src/components/onboarding/sections/ProjectsExperienceSection.tsx`
- `qa/phase3/.app/src/components/onboarding/sections/SkillsSection.tsx`
- `qa/phase3/.app/src/components/preview/DocumentStatus.tsx`
- `qa/phase3/.app/src/components/preview/DownloadMenu.tsx`
- `qa/phase3/.app/src/components/preview/FitModeSelector.tsx`
- `qa/phase3/.app/src/components/preview/FullscreenControl.tsx`
- `qa/phase3/.app/src/components/preview/GrayscaleToggle.tsx`
- `qa/phase3/.app/src/components/preview/ManualLayoutControls.tsx`
- `qa/phase3/.app/src/components/preview/MobilePreviewSettings.tsx`
- `qa/phase3/.app/src/components/preview/PaperSizeSelector.tsx`
- `qa/phase3/.app/src/components/preview/PreviewNavigation.tsx`
- `qa/phase3/.app/src/components/preview/PreviewStatusFeedback.tsx`
- `qa/phase3/.app/src/components/preview/ResumeCanvas.tsx`
- `qa/phase3/.app/src/components/preview/SampleResumePage.tsx`
- `qa/phase3/.app/src/components/preview/TemplateSelector.tsx`
- `qa/phase3/.app/src/components/preview/TemplateWorkspaceHeader.tsx`
- `qa/phase3/.app/src/components/preview/ZoomControls.tsx`
- `qa/phase3/.app/src/components/profile/CareerProfileHeader.tsx`
- `qa/phase3/.app/src/components/profile/CareerProfileWorkspace.tsx`
- `qa/phase3/.app/src/components/profile/ProfileDialogs.tsx`
- `qa/phase3/.app/src/components/profile/ProfileEmptyState.tsx`
- `qa/phase3/.app/src/components/profile/ProfileEntryActions.tsx`
- `qa/phase3/.app/src/components/profile/ProfileEntryCard.tsx`
- `qa/phase3/.app/src/components/profile/ProfileSectionHeader.tsx`
- `qa/phase3/.app/src/components/profile/ProfileSectionNav.tsx`
- `qa/phase3/.app/src/components/profile/ProfileSectionPagination.tsx`
- `qa/phase3/.app/src/components/profile/profile-sections.ts`
- `qa/phase3/.app/src/components/profile/sections/LanguagesSection.tsx`
- `qa/phase3/.app/src/components/profile/sections/LinksSection.tsx`
- `qa/phase3/.app/src/components/profile/sections/PersonalInfoSection.tsx`
- `qa/phase3/.app/src/components/profile/sections/RepeatableEntriesSection.tsx`
- `qa/phase3/.app/src/components/profile/sections/SkillsSection.tsx`
- `qa/phase3/.app/src/components/profile/sections/SummarySection.tsx`
- `qa/phase3/.app/src/components/profile/useCareerProfile.ts`
- `qa/phase3/.app/src/components/providers/AppProviders.tsx`
- `qa/phase3/.app/src/components/providers/QueryProvider.tsx`
- `qa/phase3/.app/src/components/resume/ResumeSourceInput.tsx`
- `qa/phase3/.app/src/components/resume/ResumeThumbnail.tsx`
- `qa/phase3/.app/src/components/resume/StartWorkspace.tsx`
- `qa/phase3/.app/src/components/resume/TailorWorkspace.tsx`
- `qa/phase3/.app/src/components/resume/TemplatePreview.tsx`
- `qa/phase3/.app/src/components/resumes/AiEditsPanel.tsx`
- `qa/phase3/.app/src/components/resumes/AtsScorePanel.tsx`
- `qa/phase3/.app/src/components/resumes/DashboardHeader.tsx`
- `qa/phase3/.app/src/components/resumes/DiffStudioPanel.tsx`
- `qa/phase3/.app/src/components/resumes/LayoutControlsPanel.tsx`
- `qa/phase3/.app/src/components/resumes/ManageSharingDialog.tsx`
- `qa/phase3/.app/src/components/resumes/PrintResumeButton.tsx`
- `qa/phase3/.app/src/components/resumes/PublicationPanel.tsx`
- `qa/phase3/.app/src/components/resumes/ResumeDashboard.tsx`
- `qa/phase3/.app/src/components/resumes/ResumeFields.tsx`
- `qa/phase3/.app/src/components/resumes/ResumeStudio.tsx`
- `qa/phase3/.app/src/components/resumes/UnpublishConfirmDialog.tsx`
- `qa/phase3/.app/src/components/resumes/useResumeDraft.ts`
- `qa/phase3/.app/src/components/seo/JsonLd.tsx`
- `qa/phase3/.app/src/components/settings/AccountIdentityCard.tsx`
- `qa/phase3/.app/src/components/settings/AccountSettingsWorkspace.tsx`
- `qa/phase3/.app/src/components/settings/AppearanceSettings.tsx`
- `qa/phase3/.app/src/components/settings/ChangePasswordDialog.tsx`
- `qa/phase3/.app/src/components/settings/DeleteAccountDialog.tsx`
- `qa/phase3/.app/src/components/settings/DeleteAccountSection.tsx`
- `qa/phase3/.app/src/components/settings/PasswordInput.tsx`
- `qa/phase3/.app/src/components/settings/PasswordRequirements.tsx`
- `qa/phase3/.app/src/components/settings/PublishedLinksSettings.tsx`
- `qa/phase3/.app/src/components/settings/SecuritySettings.tsx`
- `qa/phase3/.app/src/components/settings/SetPasswordDialog.tsx`
- `qa/phase3/.app/src/components/settings/SettingsHeader.tsx`
- `qa/phase3/.app/src/components/templates/FitStatusBadge.tsx`
- `qa/phase3/.app/src/components/templates/PortfolioClassicTemplate.tsx`
- `qa/phase3/.app/src/components/templates/ResumeRenderer.tsx`
- `qa/phase3/.app/src/components/templates/formatters.ts`
- `qa/phase3/.app/src/components/templates/legacy/ClassicAtsTemplate.tsx`
- `qa/phase3/.app/src/components/templates/legacy/PortfolioV1Template.tsx`
- `qa/phase3/.app/src/components/templates/legacy/README.md`
- `qa/phase3/.app/src/components/templates/legacy/StructuredTemplate.tsx`
- `qa/phase3/.app/src/components/templates/legacy/legacy-registry.ts`
- `qa/phase3/.app/src/components/templates/registry.ts`
- `qa/phase3/.app/src/components/theme/ThemeProvider.tsx`
- `qa/phase3/.app/src/components/theme/ThemeSwitcher.tsx`
- `qa/phase3/.app/src/components/ui/BrandLoader.tsx`
- `qa/phase3/.app/src/components/ui/GoogleIcon.tsx`
- `qa/phase3/.app/src/components/ui/Logo.tsx`
- `qa/phase3/.app/src/components/ui/MotionPrimitives.tsx`
- `qa/phase3/.app/src/components/ui/ToastProvider.tsx`
- `qa/phase3/.app/src/components/ui/status-pill.tsx`
- `qa/phase3/.app/src/features/auth/components/AuthError.tsx`
- `qa/phase3/.app/src/features/auth/components/AuthFooter.tsx`
- `qa/phase3/.app/src/features/auth/components/ForgotPasswordForm.tsx`
- `qa/phase3/.app/src/features/auth/components/GoogleSignInButton.tsx`
- `qa/phase3/.app/src/features/auth/components/ResetConfirmation.tsx`
- `qa/phase3/.app/src/features/auth/components/SignInForm.tsx`
- `qa/phase3/.app/src/features/auth/components/SignUpForm.tsx`
- `qa/phase3/.app/src/features/auth/hooks/useAuthForm.ts`
- `qa/phase3/.app/src/features/auth/hooks/useAuthRedirect.ts`
- `qa/phase3/.app/src/features/auth/schemas/authSchemas.ts`
- `qa/phase3/.app/src/features/auth/services/authContextCopy.ts`
- `qa/phase3/.app/src/features/auth/services/authErrors.ts`
- `qa/phase3/.app/src/features/onboarding/data/careerRoles.ts`
- `qa/phase3/.app/src/features/onboarding/data/careerStages.ts`
- `qa/phase3/.app/src/features/onboarding/data/institutions.ts`
- `qa/phase3/.app/src/features/onboarding/data/sectionRules.ts`
- `qa/phase3/.app/src/features/onboarding/data/skills.ts`
- `qa/phase3/.app/src/features/onboarding/hooks/useOnboardingDraft.ts`
- `qa/phase3/.app/src/features/onboarding/hooks/useOnboardingProgress.ts`
- `qa/phase3/.app/src/features/onboarding/hooks/useResumePreview.ts`
- `qa/phase3/.app/src/features/onboarding/schemas/onboardingSchema.ts`
- `qa/phase3/.app/src/features/onboarding/services/careerProfileMerge.ts`
- `qa/phase3/.app/src/features/onboarding/services/onboardingAI.ts`
- `qa/phase3/.app/src/features/onboarding/services/onboardingMapper.ts`
- `qa/phase3/.app/src/features/onboarding/services/onboardingPersistence.ts`
- `qa/phase3/.app/src/features/onboarding/services/onboardingValidation.ts`
- `qa/phase3/.app/src/features/onboarding/services/textDiff.ts`
- `qa/phase3/.app/src/features/tailoring/components/BeforeAfterComparison.tsx`
- `qa/phase3/.app/src/features/tailoring/components/FollowUpQuestionStep.tsx`
- `qa/phase3/.app/src/features/tailoring/components/JobEligibilityPanel.tsx`
- `qa/phase3/.app/src/features/tailoring/diagnostics.ts`
- `qa/phase3/.app/src/features/tailoring/schemas.ts`
- `qa/phase3/.app/src/features/tailoring/services/evidenceBuilder.ts`
- `qa/phase3/.app/src/features/tailoring/services/evidenceMatcher.ts`
- `qa/phase3/.app/src/features/tailoring/services/experienceEngine.ts`
- `qa/phase3/.app/src/features/tailoring/services/factualValidator.ts`
- `qa/phase3/.app/src/features/tailoring/services/jobIntelligence.ts`
- `qa/phase3/.app/src/features/tailoring/services/meaningfulChange.ts`
- `qa/phase3/.app/src/features/tailoring/services/questionEngine.ts`
- `qa/phase3/.app/src/features/tailoring/services/skillAndBudgetOptimizer.ts`
- `qa/phase3/.app/src/features/tailoring/services/skillRelations.ts`
- `qa/phase3/.app/src/features/tailoring/services/tailoringEngine.ts`
- `qa/phase3/.app/src/hooks/useDialogA11y.ts`
- `qa/phase3/.app/src/hooks/usePreviewFullscreen.ts`
- `qa/phase3/.app/src/hooks/usePreviewZoom.ts`
- `qa/phase3/.app/src/hooks/useResponsivePreview.ts`
- `qa/phase3/.app/src/lib/ai/gemini-schemas.ts`
- `qa/phase3/.app/src/lib/ai/grounding.ts`
- `qa/phase3/.app/src/lib/ai/index.ts`
- `qa/phase3/.app/src/lib/ai/prompts.ts`
- `qa/phase3/.app/src/lib/ai/provider.ts`
- `qa/phase3/.app/src/lib/ai/schemas.ts`
- `qa/phase3/.app/src/lib/ai/verify-import.ts`
- `qa/phase3/.app/src/lib/ai/verify-tailoring.ts`
- `qa/phase3/.app/src/lib/api/body.ts`
- `qa/phase3/.app/src/lib/api/client.ts`
- `qa/phase3/.app/src/lib/api/helpers.ts`
- `qa/phase3/.app/src/lib/auth/lifecycle.ts`
- `qa/phase3/.app/src/lib/auth/onboarding-status.ts`
- `qa/phase3/.app/src/lib/auth/one-tap.ts`
- `qa/phase3/.app/src/lib/auth/resolve-post-auth-client.ts`
- `qa/phase3/.app/src/lib/auth/return-path.ts`
- `qa/phase3/.app/src/lib/auth/session-hint.ts`
- `qa/phase3/.app/src/lib/auth/verify.ts`
- `qa/phase3/.app/src/lib/config/env.ts`
- `qa/phase3/.app/src/lib/config/site.ts`
- `qa/phase3/.app/src/lib/content/case-studies.ts`
- `qa/phase3/.app/src/lib/content/guides.ts`
- `qa/phase3/.app/src/lib/content/public-facts.ts`
- `qa/phase3/.app/src/lib/firebase/admin.ts`
- `qa/phase3/.app/src/lib/firebase/client.ts`
- `qa/phase3/.app/src/lib/firebase/config.ts`
- `qa/phase3/.app/src/lib/firebase/index.ts`
- `qa/phase3/.app/src/lib/master-bank/autosave-queue.ts`
- `qa/phase3/.app/src/lib/master-bank/events.ts`
- `qa/phase3/.app/src/lib/master-bank/persist.ts`
- `qa/phase3/.app/src/lib/motion.ts`
- `qa/phase3/.app/src/lib/pdf/extract-text.ts`
- `qa/phase3/.app/src/lib/pdf/inspect-pdf.ts`
- `qa/phase3/.app/src/lib/perf/server-timing.ts`
- `qa/phase3/.app/src/lib/perf/user-timing.ts`
- `qa/phase3/.app/src/lib/query/cache-sync.ts`
- `qa/phase3/.app/src/lib/query/query-client.ts`
- `qa/phase3/.app/src/lib/query/query-keys.ts`
- `qa/phase3/.app/src/lib/resume/analysis-engine.ts`
- `qa/phase3/.app/src/lib/resume/analysis.ts`
- `qa/phase3/.app/src/lib/resume/auto-fit.ts`
- `qa/phase3/.app/src/lib/resume/base-resume.ts`
- `qa/phase3/.app/src/lib/resume/dashboard-filter.ts`
- `qa/phase3/.app/src/lib/resume/document.ts`
- `qa/phase3/.app/src/lib/resume/docx-archive.ts`
- `qa/phase3/.app/src/lib/resume/draft-controller.ts`
- `qa/phase3/.app/src/lib/resume/export-docx.ts`
- `qa/phase3/.app/src/lib/resume/export-pdf.ts`
- `qa/phase3/.app/src/lib/resume/extract-text.ts`
- `qa/phase3/.app/src/lib/resume/ingest-handler.ts`
- `qa/phase3/.app/src/lib/resume/links.ts`
- `qa/phase3/.app/src/lib/resume/local-drafts.ts`
- `qa/phase3/.app/src/lib/resume/pagination.ts`
- `qa/phase3/.app/src/lib/resume/pdf-validator.ts`
- `qa/phase3/.app/src/lib/resume/preview-preset.ts`
- `qa/phase3/.app/src/lib/resume/publication.ts`
- `qa/phase3/.app/src/lib/resume/spacing-preference.ts`
- `qa/phase3/.app/src/lib/sample-resume.ts`
- `qa/phase3/.app/src/lib/security/quota.ts`
- `qa/phase3/.app/src/lib/seo/schema.ts`
- `qa/phase3/.app/src/lib/supabase/index.ts`
- `qa/phase3/.app/src/lib/supabase/server.ts`
- `qa/phase3/.app/src/lib/supabase/spacing-fallback.ts`
- `qa/phase3/.app/src/lib/theme.ts`
- `qa/phase3/.app/src/lib/uuid.ts`
- `qa/phase3/.app/src/proxy.ts`
- `qa/phase3/.app/src/types/resume.ts`
- `qa/phase3/.app/tsconfig.json`
- `qa/phase3/freeze.mjs`
- `qa/phase3/frozen.json`
- `qa/phase3/integration.mjs`
- `qa/phase3/local.json`
- `qa/phase3/red.txt`
- `qa/phase3/regression.test.ts`
- `qa/phase3/start.sh`
- `qa/phase3/vitest.config.mts`
- `qa/playwright.qa.config.ts`
- `qa/regression-tests/ai-intelligence.test.ts`
- `qa/regression-tests/db-auth-security.test.ts`
- `qa/regression-tests/experience-ats.test.ts`
- `qa/regression-tests/metamorphic-property.test.ts`
- `qa/regression-tests/pdf-import-roundtrip.test.ts`
- `qa/regression-tests/pilot.test.ts`
- `qa/regression-tests/reality.test.ts`
- `qa/responsive/report.json`
- `qa/screenshots/landing-1440-light.png`
- `qa/screenshots/landing-320-dark.png`
- `qa/screenshots/preview-1440-light.png`
- `qa/screenshots/studio-390-light.png`
- `qa/screenshots/studio-dense-1440-light.png`
- `qa/synthetic-fixtures/fixtures.ts`
- `qa/vitest.qa.config.mts`
- `tests/audit-defensive-repairs.test.ts`
- `tests/auth-redesign.test.ts`
- `tests/dashboard-polish.test.ts`
- `tests/e2e/auth-redesign.spec.ts`
- `tests/e2e/dashboard-layout.spec.ts`
- `tests/e2e/help-redesign.spec.ts`
- `tests/e2e/merged-published-resumes.spec.ts`
- `tests/e2e/pdf-export.spec.ts`
- `tests/e2e/performance-caching.spec.ts`
- `tests/e2e/preview-redesign.spec.ts`
- `tests/e2e/profile-redesign.spec.ts`
- `tests/e2e/public-trust-seo.spec.ts`
- `tests/e2e/settings-redesign.spec.ts`
- `tests/e2e/tailoring-engine.spec.ts`
- `tests/e2e/v1-onboarding.spec.ts`
- `tests/e2e/v1-stabilization.spec.ts`
- `tests/e2e/workspace.spec.ts`
- `tests/editor-refactor.test.ts`
- `tests/fixtures/resumes.ts`
- `tests/header-navigation.test.ts`
- `tests/help-redesign.test.ts`
- `tests/ingestion.test.ts`
- `tests/local/start.sh`
- `tests/local/supabase-gateway.mjs`
- `tests/logo-animation.test.ts`
- `tests/onboarding-auth-flow.test.ts`
- `tests/one-tap.test.ts`
- `tests/pdf-pagination-regression.test.ts`
- `tests/performance-architecture.test.ts`
- `tests/performance-profile-select.test.ts`
- `tests/performance-v2-optimization.test.ts`
- `tests/phase2.test.ts`
- `tests/portfolio-template.test.ts`
- `tests/preview-redesign.test.ts`
- `tests/production-upgrade.test.ts`
- `tests/profile-redesign.test.ts`
- `tests/provider.test.ts`
- `tests/public-trust-seo.test.ts`
- `tests/resumes-draft-hook.test.ts`
- `tests/security-and-health.test.ts`
- `tests/settings-redesign.test.ts`
- `tests/smart-auto-fit.test.ts`
- `tests/tailoring-matrix-25.test.ts`
- `tests/tailoring-reproduction.test.ts`
- `tests/templates-and-export.test.ts`
- `tests/v1-onboarding-integration.test.ts`
- `tests/v1-onboarding-unit.test.ts`
- `tests/v1-stabilization-20.test.ts`
- `vitest.config.mts`

## Documentation (117)

- `HEADER_NAVIGATION_UPGRADE_REPORT.md`
- `PERFORMANCE.md`
- `PERFORMANCE_AUDIT.md`
- `PRODUCT_UPGRADE_REPORT.md`
- `README.md`
- `SMART_AUTO_FIT_REPORT.md`
- `TEMPLATE_ATS_UPGRADE_REPORT.md`
- `docs/HOW_IT_WORKS.md`
- `docs/IMPLEMENTATION_PLAN.md`
- `docs/PUBLIC_WEBSITE_TRUST_SEO_REPORT.md`
- `docs/SETUP_CHECKLIST.md`
- `docs/STAGING_DEPLOYMENT.md`
- `docs/TAILORING_ENGINEERING_REPORT.md`
- `docs/V1_STABILIZATION_FINAL_REPORT.md`
- `docs/V1_STABILIZATION_ROOT_CAUSE_REPORT.md`
- `docs/VISUAL_REVIEW.md`
- `docs/audit/00-SKILL-REGISTRY.md`
- `docs/audit/01-SYSTEM-INVENTORY.md`
- `docs/audit/02-BASELINE.md`
- `docs/audit/03-AUDIT-PLAN.md`
- `docs/audit/04-SECURITY-CONTROLS.md`
- `docs/audit/05-AUTH-AND-ACCESS-MATRIX.md`
- `docs/audit/06-DATABASE-AND-RLS-AUDIT.md`
- `docs/audit/07-API-AND-INPUT-VALIDATION.md`
- `docs/audit/08-AI-SAFETY-AND-GROUNDING.md`
- `docs/audit/09-PDF-DOCX-EXPORT-AUDIT.md`
- `docs/audit/10-DATA-INTEGRITY-AND-AUTOSAVE.md`
- `docs/audit/11-UI-UX-AND-RESPONSIVE-AUDIT.md`
- `docs/audit/12-ACCESSIBILITY-AUDIT.md`
- `docs/audit/13-PERFORMANCE-AND-CACHING-AUDIT.md`
- `docs/audit/14-ERROR-HANDLING-AND-RECOVERY.md`
- `docs/audit/15-RELIABILITY-AND-DEPLOYMENT.md`
- `docs/audit/16-PRIVACY-AND-PUBLIC-SHARING.md`
- `docs/audit/17-DEPENDENCY-AUDIT.md`
- `docs/audit/18-ISSUE-REGISTER.md`
- `docs/audit/19-FIX-TRACKER.md`
- `docs/audit/20-REGRESSION-RESULTS.md`
- `docs/audit/21-FINAL-REPORT.md`
- `docs/audit/ACCESSIBILITY_REPORT.md`
- `docs/audit/AI_EVALUATION_REPORT.md`
- `docs/audit/ARCHITECTURE_MAP.md`
- `docs/audit/ATS_PDF_REPORT.md`
- `docs/audit/FINAL_AUDIT_REPORT.md`
- `docs/audit/INITIAL_AUDIT_REPORT.md`
- `docs/audit/PERFORMANCE_REPORT.md`
- `docs/audit/README.md`
- `docs/audit/REGRESSION_REPORT.md`
- `docs/audit/RELEASE_READINESS.md`
- `docs/audit/REPAIR_PLAN.md`
- `docs/audit/SECURITY_REPORT.md`
- `docs/audit/SKILL_INVENTORY.md`
- `docs/audit/TEST_COVERAGE_MATRIX.md`
- `docs/audit/UI_UX_REPORT.md`
- `docs/audit/cycles/CYCLE_001.md`
- `docs/audit/cycles/CYCLE_002.md`
- `docs/audit/cycles/CYCLE_003.md`
- `docs/audit/cycles/CYCLE_004.md`
- `docs/authentication/AUTH-DESIGN.md`
- `docs/authentication/AUTH-FLOW.md`
- `docs/authentication/AUTH-PERFORMANCE.md`
- `docs/authentication/AUTH-SECURITY.md`
- `docs/authentication/AUTH-TESTING.md`
- `docs/authentication/AUTHENTICATION.md`
- `docs/authentication/IMPLEMENTATION-STATUS.md`
- `docs/memory/ARCHITECTURE-DECISIONS.md`
- `docs/memory/COMPLETED-WORK.md`
- `docs/memory/CURRENT-STATE.md`
- `docs/memory/KNOWN-LIMITATIONS.md`
- `docs/memory/NEXT-SESSION.md`
- `docs/memory/PENDING-WORK.md`
- `docs/memory/PROJECT-CONTEXT.md`
- `docs/onboarding/AI-INTEGRATION.md`
- `docs/onboarding/AI-REVIEW.md`
- `docs/onboarding/API.md`
- `docs/onboarding/ARCHITECTURE.md`
- `docs/onboarding/CACHE-STRATEGY.md`
- `docs/onboarding/DATABASE.md`
- `docs/onboarding/DECISIONS.md`
- `docs/onboarding/DESIGN.md`
- `docs/onboarding/IMPLEMENTATION-STATUS.md`
- `docs/onboarding/NEXT-SESSION.md`
- `docs/onboarding/PERFORMANCE.md`
- `docs/onboarding/PRD.md`
- `docs/onboarding/PREVIEW-SCALING.md`
- `docs/onboarding/RESPONSIVE-DESIGN.md`
- `docs/onboarding/SECURITY.md`
- `docs/onboarding/STATE-MANAGEMENT.md`
- `docs/onboarding/TESTING.md`
- `docs/performance/ARCHITECTURE.md`
- `docs/performance/AUTH-PERFORMANCE.md`
- `docs/performance/AUTOSAVE-PERFORMANCE.md`
- `docs/performance/BASELINE.md`
- `docs/performance/BENCHMARKS.md`
- `docs/performance/BUNDLE-ANALYSIS.md`
- `docs/performance/CACHE-STRATEGY.md`
- `docs/performance/DATABASE-PERFORMANCE.md`
- `docs/performance/FINAL-REPORT.md`
- `docs/performance/FIX-TRACKER.md`
- `docs/performance/MOBILE-PERFORMANCE.md`
- `docs/performance/NEXT-SESSION.md`
- `docs/performance/REACT-PERFORMANCE.md`
- `docs/performance/README.md`
- `docs/performance/REGRESSION-TESTS.md`
- `docs/performance/REQUEST-MAP.md`
- `docs/performance/ROOT-CAUSES.md`
- `docs/performance/SERVER-TIMING.md`
- `docs/performance/SKILL-REGISTRY.md`
- `qa/README.md`
- `qa/architecture-audit.md`
- `qa/defect-register.md`
- `qa/feature-inventory.md`
- `qa/final-quality-report.md`
- `qa/phase2/devices.md`
- `qa/phase2/failures.md`
- `qa/phase2/report.md`
- `qa/phase3/.app/src/components/templates/legacy/README.md`
- `src/components/templates/legacy/README.md`

## Configuration (53)

- `.github/workflows/supabase-keepalive.yml`
- `docs/audit/AUDIT_STATE.json`
- `docs/audit/ISSUE_REGISTER.json`
- `docs/audit/evidence/playwright-baseline.json`
- `docs/audit/evidence/playwright-cycle1.json`
- `docs/audit/evidence/playwright-cycle3.json`
- `eslint.config.mjs`
- `next.config.ts`
- `package-lock.json`
- `package.json`
- `playwright.config.ts`
- `postcss.config.mjs`
- `qa/accessibility/report.json`
- `qa/ai-evaluation/real-check.json`
- `qa/ai-evaluation/results.json`
- `qa/ats-evaluation/results.json`
- `qa/pdf-verification/browser-pdf-report.json`
- `qa/pdf-verification/unit-validation.json`
- `qa/performance/browser-scale-report.json`
- `qa/performance/mutation-report.json`
- `qa/performance/property-test-report.json`
- `qa/persistence/results.json`
- `qa/phase2/baseline.json`
- `qa/phase2/holdout.json`
- `qa/phase2/local.json`
- `qa/phase2/matrix.json`
- `qa/phase2/pdftmp/.last-run.json`
- `qa/phase2/pilot-triage.json`
- `qa/phase2/pilot.json`
- `qa/phase2/qa/pdf-verification/browser-pdf-report.json`
- `qa/phase2/qa/pdf-verification/sheets.json`
- `qa/phase2/replay.json`
- `qa/phase2/scenarios-before.json`
- `qa/phase2/scenarios.json`
- `qa/phase2/tmp/.last-run.json`
- `qa/phase2/triage-before.json`
- `qa/phase2/triage.json`
- `qa/phase3/.app/next.config.ts`
- `qa/phase3/.app/package.json`
- `qa/phase3/.app/postcss.config.mjs`
- `qa/phase3/.app/src/lib/firebase/config.ts`
- `qa/phase3/.app/tsconfig.json`
- `qa/phase3/frozen.json`
- `qa/phase3/local.json`
- `qa/phase3/vitest.config.mts`
- `qa/playwright.qa.config.ts`
- `qa/responsive/report.json`
- `qa/vitest.qa.config.mts`
- `src/lib/firebase/config.ts`
- `tsconfig.json`
- `tsconfig.tsbuildinfo`
- `vercel.json`
- `vitest.config.mts`

## Agent Instructions (0)


## CI and Deployment (2)

- `.github/workflows/supabase-keepalive.yml`
- `vercel.json`

## Static Assets (205)

- `docs/audit/evidence/cycle1-home-1440-dark.jpg`
- `docs/audit/evidence/cycle1-home-1440-light.jpg`
- `docs/audit/evidence/cycle1-home-390-dark.jpg`
- `docs/audit/evidence/cycle1-home-390-light.jpg`
- `docs/audit/evidence/cycle1-preview-1440-dark.jpg`
- `docs/audit/evidence/cycle1-preview-1440-light.jpg`
- `docs/audit/evidence/cycle1-preview-390-dark.jpg`
- `docs/audit/evidence/cycle1-preview-390-light.jpg`
- `docs/audit/evidence/home-1440-dark.jpg`
- `docs/audit/evidence/home-1440-light.jpg`
- `docs/audit/evidence/home-320-dark.jpg`
- `docs/audit/evidence/home-320-light.jpg`
- `docs/audit/evidence/home-390-dark.jpg`
- `docs/audit/evidence/home-390-light.jpg`
- `docs/audit/evidence/home-768-dark.jpg`
- `docs/audit/evidence/home-768-light.jpg`
- `docs/audit/evidence/preview-1440-dark.jpg`
- `docs/audit/evidence/preview-1440-light.jpg`
- `docs/audit/evidence/preview-320-dark.jpg`
- `docs/audit/evidence/preview-320-light.jpg`
- `docs/audit/evidence/preview-390-dark.jpg`
- `docs/audit/evidence/preview-390-light.jpg`
- `docs/audit/evidence/preview-768-dark.jpg`
- `docs/audit/evidence/preview-768-light.jpg`
- `docs/audit/evidence/sign-in-1440-dark.jpg`
- `docs/audit/evidence/sign-in-1440-light.jpg`
- `docs/audit/evidence/sign-in-320-dark.jpg`
- `docs/audit/evidence/sign-in-320-light.jpg`
- `docs/audit/evidence/sign-in-390-dark.jpg`
- `docs/audit/evidence/sign-in-390-light.jpg`
- `docs/audit/evidence/sign-in-768-dark.jpg`
- `docs/audit/evidence/sign-in-768-light.jpg`
- `docs/auth-review/reset-desktop-light.png`
- `docs/auth-review/reset-sent-desktop-light.png`
- `docs/auth-review/signin-desktop-dark.png`
- `docs/auth-review/signin-desktop-light.png`
- `docs/auth-review/signin-error-desktop-light.png`
- `docs/auth-review/signin-mobile-320-light.png`
- `docs/auth-review/signin-mobile-dark.png`
- `docs/auth-review/signin-mobile-light.png`
- `docs/auth-review/signup-desktop-light.png`
- `docs/auth-review/signup-mobile-light.png`
- `docs/autofit-review/after-compact-creative-1440.jpg`
- `docs/autofit-review/after-creative-hidden-url-1440.jpg`
- `docs/autofit-review/after-multipage-1440.jpg`
- `docs/autofit-review/after-public-underfilled-1440.jpg`
- `docs/autofit-review/after-slight-overflow-1440.jpg`
- `docs/autofit-review/after-sparse-classic-1440.jpg`
- `docs/autofit-review/after-twopage-1440.jpg`
- `docs/autofit-review/after-underfilled-1440.jpg`
- `docs/autofit-review/after-underfilled-fullsheet-1440.jpg`
- `docs/autofit-review/after-underfilled-mobile-390.jpg`
- `docs/autofit-review/before-underfilled-1440.jpg`
- `docs/autofit-review/before-underfilled-fullsheet-1440.jpg`
- `docs/autofit-v2-review/dashboard-1440-dark.jpg`
- `docs/autofit-v2-review/public-shared-1440-dark.jpg`
- `docs/autofit-v2-review/senior-multipage-1440-dark.jpg`
- `docs/autofit-v2-review/studio-classic-ats-1440-dark.jpg`
- `docs/autofit-v2-review/studio-creative-1440-dark.jpg`
- `docs/autofit-v2-review/studio-portfolio-v1-1440-dark.jpg`
- `docs/autofit-v2-review/studio-portfolio-v1-1440-light.jpg`
- `docs/autofit-v2-review/studio-portfolio-v1-390-dark.jpg`
- `docs/header-review/after/after-dashboard-1440-dark.jpg`
- `docs/header-review/after/after-dashboard-1440-light.jpg`
- `docs/header-review/after/after-dashboard-390-dark.jpg`
- `docs/header-review/after/after-dashboard-390-light.jpg`
- `docs/header-review/after/after-editor-1024-dark.jpg`
- `docs/header-review/after/after-editor-1440-dark.jpg`
- `docs/header-review/after/after-editor-1440-light.jpg`
- `docs/header-review/after/after-editor-320-light.jpg`
- `docs/header-review/after/after-editor-390-dark.jpg`
- `docs/header-review/after/after-editor-390-light.jpg`
- `docs/header-review/after/after-editor-768-light.jpg`
- `docs/header-review/after/after-home-1440-dark.jpg`
- `docs/header-review/after/after-home-1440-light.jpg`
- `docs/header-review/after/after-home-390-dark.jpg`
- `docs/header-review/after/after-home-390-light.jpg`
- `docs/header-review/after/after-home-mobile-drawer-390-dark.jpg`
- `docs/header-review/after/after-onboarding-1440-light.jpg`
- `docs/header-review/after/after-preview-1440-dark.jpg`
- `docs/header-review/after/after-preview-1440-light.jpg`
- `docs/header-review/after/after-preview-390-dark.jpg`
- `docs/header-review/after/after-preview-390-light.jpg`
- `docs/header-review/after/after-profile-1440-light.jpg`
- `docs/header-review/after/after-public-1440-light.jpg`
- `docs/header-review/after/after-public-390-dark.jpg`
- `docs/header-review/after/after-signin-1440-dark.jpg`
- `docs/header-review/after/after-signin-1440-light.jpg`
- `docs/header-review/after/after-signin-390-dark.jpg`
- `docs/header-review/after/after-signin-390-light.jpg`
- `docs/header-review/before/before-dashboard-1440-dark.jpg`
- `docs/header-review/before/before-dashboard-1440-light.jpg`
- `docs/header-review/before/before-dashboard-390-dark.jpg`
- `docs/header-review/before/before-dashboard-390-light.jpg`
- `docs/header-review/before/before-editor-1440-dark.jpg`
- `docs/header-review/before/before-editor-1440-light.jpg`
- `docs/header-review/before/before-editor-390-dark.jpg`
- `docs/header-review/before/before-editor-390-light.jpg`
- `docs/header-review/before/before-home-1440-dark.jpg`
- `docs/header-review/before/before-home-1440-light.jpg`
- `docs/header-review/before/before-home-390-dark.jpg`
- `docs/header-review/before/before-home-390-light.jpg`
- `docs/header-review/before/before-preview-1440-dark.jpg`
- `docs/header-review/before/before-preview-1440-light.jpg`
- `docs/header-review/before/before-preview-390-dark.jpg`
- `docs/header-review/before/before-preview-390-light.jpg`
- `docs/header-review/before/before-profile-1440-light.jpg`
- `docs/header-review/before/before-signin-1440-dark.jpg`
- `docs/header-review/before/before-signin-1440-light.jpg`
- `docs/header-review/before/before-signin-390-dark.jpg`
- `docs/header-review/before/before-signin-390-light.jpg`
- `docs/homepage-redesign-review/after-1440-dark.jpg`
- `docs/homepage-redesign-review/after-1440-light-full.jpg`
- `docs/homepage-redesign-review/after-1440-light.jpg`
- `docs/homepage-redesign-review/after-375-dark.jpg`
- `docs/homepage-redesign-review/after-375-light.jpg`
- `docs/homepage-redesign-review/after-768-dark.jpg`
- `docs/homepage-redesign-review/after-768-light.jpg`
- `docs/homepage-redesign-review/before-1440-dark.jpg`
- `docs/homepage-redesign-review/before-1440-light-full.jpg`
- `docs/homepage-redesign-review/before-1440-light.jpg`
- `docs/homepage-redesign-review/before-375-dark.jpg`
- `docs/homepage-redesign-review/before-375-light.jpg`
- `docs/homepage-redesign-review/before-768-dark.jpg`
- `docs/homepage-redesign-review/before-768-light.jpg`
- `docs/onboarding-review/after/ai-dialog-desktop-1440.png`
- `docs/onboarding-review/after/ai-diff-desktop-1440.png`
- `docs/onboarding-review/after/guided-about-empty-preview-1440.png`
- `docs/onboarding-review/after/guided-education-1440.png`
- `docs/onboarding-review/after/guided-laptop-1024.png`
- `docs/onboarding-review/after/guided-mobile-390.png`
- `docs/onboarding-review/after/guided-projects-desktop-1440.png`
- `docs/onboarding-review/after/guided-skills-desktop-1440.png`
- `docs/onboarding-review/after/guided-tablet-768.png`
- `docs/onboarding-review/after/methods-desktop-1440.png`
- `docs/onboarding-review/after/mobile-preview-390.png`
- `docs/onboarding-review/after/paste-desktop-1440.png`
- `docs/onboarding-review/after/review-desktop-1440.png`
- `docs/onboarding-review/after/review-desktop-dark.png`
- `docs/onboarding-review/after/upload-desktop-1440.png`
- `docs/onboarding-review/after/upload-selected-desktop-1440.png`
- `docs/onboarding-review/after/welcome-desktop-1440.png`
- `docs/onboarding-review/after/welcome-desktop-dark.png`
- `docs/onboarding-review/after/welcome-laptop-1280x720.png`
- `docs/onboarding-review/after/welcome-mobile-390.png`
- `docs/onboarding-review/beat1-1440-dark.jpg`
- `docs/onboarding-review/beat1-1440-light.jpg`
- `docs/onboarding-review/beat1-390-dark.jpg`
- `docs/onboarding-review/beat1-768-light.jpg`
- `docs/onboarding-review/beat2-import-390-light.jpg`
- `docs/onboarding-review/beat2-spark-1440-dark.jpg`
- `docs/onboarding-review/beat2-spark-390-light.jpg`
- `docs/onboarding-review/beat2-spark-768-light.jpg`
- `docs/onboarding-review/beat3-1440-dark.jpg`
- `docs/onboarding-review/beat3-1440-light.jpg`
- `docs/onboarding-review/beat3-768-light.jpg`
- `docs/onboarding-review/beat3-customize-390-dark.jpg`
- `docs/onboarding-review/beat3-preview-390-dark.jpg`
- `docs/onboarding-review/before/ai-inline-desktop-1440.png`
- `docs/onboarding-review/before/review-desktop-1440.png`
- `docs/onboarding-review/before/upload-desktop-1440.png`
- `docs/onboarding-review/before/welcome-1280x720.png`
- `docs/onboarding-review/guided-about-desktop-light.png`
- `docs/onboarding-review/guided-mobile-form-light.png`
- `docs/onboarding-review/guided-mobile-preview-light.png`
- `docs/onboarding-review/guided-projects-desktop-light.png`
- `docs/onboarding-review/home-1440-dark.jpg`
- `docs/onboarding-review/home-1440-light.jpg`
- `docs/onboarding-review/methods-desktop-light.png`
- `docs/onboarding-review/review-desktop-dark.png`
- `docs/onboarding-review/review-desktop-light.png`
- `docs/onboarding-review/signin-1440-dark.jpg`
- `docs/onboarding-review/signin-1440-light.jpg`
- `docs/onboarding-review/signin-390-dark.jpg`
- `docs/onboarding-review/welcome-desktop-dark.png`
- `docs/onboarding-review/welcome-desktop-light.png`
- `docs/onboarding-review/welcome-mobile-light.png`
- `docs/visual-review/before-dashboard-1440-light.jpg`
- `docs/visual-review/before-editor-1440-light.jpg`
- `docs/visual-review/before-editor-390-dark.jpg`
- `docs/visual-review/before-home-1440-light.jpg`
- `docs/visual-review/before-home-390-dark.jpg`
- `docs/visual-review/original-dashboard-1440-light.jpg`
- `docs/visual-review/original-editor-1440-light.jpg`
- `docs/visual-review/original-home-1440-light.jpg`
- `docs/visual-review/restored-dashboard-1440-light.jpg`
- `docs/visual-review/restored-editor-1440-light.jpg`
- `docs/visual-review/restored-editor-390-dark.jpg`
- `docs/visual-review/restored-home-1440-light.jpg`
- `docs/visual-review/restored-home-390-dark.jpg`
- `docs/visual-review/restored-public-360-dark.jpg`
- `docs/visual-review/restored-tailor-768-light.jpg`
- `qa/phase2/desktop-alternative.png`
- `qa/phase2/landing1440.png`
- `qa/phase2/landing320.png`
- `qa/phase2/qa/screenshots/studio-dense-1440-light.png`
- `qa/phase2/studio1440.png`
- `qa/phase2/studio320.png`
- `qa/phase2/templates1440.png`
- `qa/phase2/templates320.png`
- `qa/screenshots/landing-1440-light.png`
- `qa/screenshots/landing-320-dark.png`
- `qa/screenshots/preview-1440-light.png`
- `qa/screenshots/studio-390-light.png`
- `qa/screenshots/studio-dense-1440-light.png`

## Repeated Filenames

Repeated filenames do not necessarily mean duplicate code.

### .gitignore
- `qa/phase3/.app/.gitignore`
- `.gitignore`
### .last-run.json
- `qa/phase2/pdftmp/.last-run.json`
- `qa/phase2/tmp/.last-run.json`
### aboutyousection.tsx
- `qa/phase3/.app/src/components/onboarding/sections/AboutYouSection.tsx`
- `src/components/onboarding/sections/AboutYouSection.tsx`
### accountidentitycard.tsx
- `qa/phase3/.app/src/components/settings/AccountIdentityCard.tsx`
- `src/components/settings/AccountIdentityCard.tsx`
### accountmenu.tsx
- `qa/phase3/.app/src/components/navigation/AccountMenu.tsx`
- `src/components/navigation/AccountMenu.tsx`
### accountsettingsworkspace.tsx
- `qa/phase3/.app/src/components/settings/AccountSettingsWorkspace.tsx`
- `src/components/settings/AccountSettingsWorkspace.tsx`
### additionaldetailssection.tsx
- `qa/phase3/.app/src/components/onboarding/sections/AdditionalDetailsSection.tsx`
- `src/components/onboarding/sections/AdditionalDetailsSection.tsx`
### admin.ts
- `qa/phase3/.app/src/lib/firebase/admin.ts`
- `src/lib/firebase/admin.ts`
### aieditspanel.tsx
- `qa/phase3/.app/src/components/resumes/AiEditsPanel.tsx`
- `src/components/resumes/AiEditsPanel.tsx`
### aireviewdialog.tsx
- `qa/phase3/.app/src/components/onboarding/AIReviewDialog.tsx`
- `src/components/onboarding/AIReviewDialog.tsx`
### analysis-engine.ts
- `qa/phase3/.app/src/lib/resume/analysis-engine.ts`
- `src/lib/resume/analysis-engine.ts`
### analysis.ts
- `qa/phase3/.app/src/lib/resume/analysis.ts`
- `src/lib/resume/analysis.ts`
### appearancesettings.tsx
- `qa/phase3/.app/src/components/settings/AppearanceSettings.tsx`
- `src/components/settings/AppearanceSettings.tsx`
### appproviders.tsx
- `qa/phase3/.app/src/components/providers/AppProviders.tsx`
- `src/components/providers/AppProviders.tsx`
### appshell.tsx
- `qa/phase3/.app/src/components/layout/AppShell.tsx`
- `src/components/layout/AppShell.tsx`
### architecture.md
- `docs/onboarding/ARCHITECTURE.md`
- `docs/performance/ARCHITECTURE.md`
### atsscorepanel.tsx
- `qa/phase3/.app/src/components/resumes/AtsScorePanel.tsx`
- `src/components/resumes/AtsScorePanel.tsx`
### auth-performance.md
- `docs/authentication/AUTH-PERFORMANCE.md`
- `docs/performance/AUTH-PERFORMANCE.md`
### authawarelink.tsx
- `qa/phase3/.app/src/components/home/AuthAwareLink.tsx`
- `src/components/home/AuthAwareLink.tsx`
### authcard.tsx
- `qa/phase3/.app/src/components/auth/AuthCard.tsx`
- `src/components/auth/AuthCard.tsx`
### authcontextcopy.ts
- `qa/phase3/.app/src/features/auth/services/authContextCopy.ts`
- `src/features/auth/services/authContextCopy.ts`
### autherror.tsx
- `qa/phase3/.app/src/features/auth/components/AuthError.tsx`
- `src/features/auth/components/AuthError.tsx`
### autherrors.ts
- `qa/phase3/.app/src/features/auth/services/authErrors.ts`
- `src/features/auth/services/authErrors.ts`
### authfooter.tsx
- `qa/phase3/.app/src/features/auth/components/AuthFooter.tsx`
- `src/features/auth/components/AuthFooter.tsx`
### authgateview.tsx
- `qa/phase3/.app/src/components/auth/AuthGateView.tsx`
- `src/components/auth/AuthGateView.tsx`
### authheader.tsx
- `qa/phase3/.app/src/components/navigation/AuthHeader.tsx`
- `src/components/navigation/AuthHeader.tsx`
### authprovider.tsx
- `qa/phase3/.app/src/components/auth/AuthProvider.tsx`
- `src/components/auth/AuthProvider.tsx`
### authschemas.ts
- `qa/phase3/.app/src/features/auth/schemas/authSchemas.ts`
- `src/features/auth/schemas/authSchemas.ts`
### auto-fit.ts
- `qa/phase3/.app/src/lib/resume/auto-fit.ts`
- `src/lib/resume/auto-fit.ts`
### autosave-queue.ts
- `qa/phase3/.app/src/lib/master-bank/autosave-queue.ts`
- `src/lib/master-bank/autosave-queue.ts`
### base-resume.ts
- `qa/phase3/.app/src/lib/resume/base-resume.ts`
- `src/lib/resume/base-resume.ts`
### before-dashboard-1440-light.jpg
- `docs/header-review/before/before-dashboard-1440-light.jpg`
- `docs/visual-review/before-dashboard-1440-light.jpg`
### before-editor-1440-light.jpg
- `docs/header-review/before/before-editor-1440-light.jpg`
- `docs/visual-review/before-editor-1440-light.jpg`
### before-editor-390-dark.jpg
- `docs/header-review/before/before-editor-390-dark.jpg`
- `docs/visual-review/before-editor-390-dark.jpg`
### before-home-1440-light.jpg
- `docs/header-review/before/before-home-1440-light.jpg`
- `docs/visual-review/before-home-1440-light.jpg`
### before-home-390-dark.jpg
- `docs/header-review/before/before-home-390-dark.jpg`
- `docs/visual-review/before-home-390-dark.jpg`
### beforeaftercomparison.tsx
- `qa/phase3/.app/src/features/tailoring/components/BeforeAfterComparison.tsx`
- `src/features/tailoring/components/BeforeAfterComparison.tsx`
### body.ts
- `qa/phase3/.app/src/lib/api/body.ts`
- `src/lib/api/body.ts`
### brandidentity.tsx
- `qa/phase3/.app/src/components/navigation/BrandIdentity.tsx`
- `src/components/navigation/BrandIdentity.tsx`
### brandloader.tsx
- `qa/phase3/.app/src/components/ui/BrandLoader.tsx`
- `src/components/ui/BrandLoader.tsx`
### browser-pdf-report.json
- `qa/pdf-verification/browser-pdf-report.json`
- `qa/phase2/qa/pdf-verification/browser-pdf-report.json`
### cache-strategy.md
- `docs/onboarding/CACHE-STRATEGY.md`
- `docs/performance/CACHE-STRATEGY.md`
### cache-sync.ts
- `qa/phase3/.app/src/lib/query/cache-sync.ts`
- `src/lib/query/cache-sync.ts`
### careerprofileheader.tsx
- `qa/phase3/.app/src/components/profile/CareerProfileHeader.tsx`
- `src/components/profile/CareerProfileHeader.tsx`
### careerprofilemerge.ts
- `qa/phase3/.app/src/features/onboarding/services/careerProfileMerge.ts`
- `src/features/onboarding/services/careerProfileMerge.ts`
### careerprofileworkspace.tsx
- `qa/phase3/.app/src/components/profile/CareerProfileWorkspace.tsx`
- `src/components/profile/CareerProfileWorkspace.tsx`
### careerroles.ts
- `qa/phase3/.app/src/features/onboarding/data/careerRoles.ts`
- `src/features/onboarding/data/careerRoles.ts`
### careerstages.ts
- `qa/phase3/.app/src/features/onboarding/data/careerStages.ts`
- `src/features/onboarding/data/careerStages.ts`
### case-studies.ts
- `qa/phase3/.app/src/lib/content/case-studies.ts`
- `src/lib/content/case-studies.ts`
### changepassworddialog.tsx
- `qa/phase3/.app/src/components/settings/ChangePasswordDialog.tsx`
- `src/components/settings/ChangePasswordDialog.tsx`
### classicatstemplate.tsx
- `qa/phase3/.app/src/components/templates/legacy/ClassicAtsTemplate.tsx`
- `src/components/templates/legacy/ClassicAtsTemplate.tsx`
### client.ts
- `qa/phase3/.app/src/lib/api/client.ts`
- `qa/phase3/.app/src/lib/firebase/client.ts`
- `src/lib/api/client.ts`
- `src/lib/firebase/client.ts`
### config.ts
- `qa/phase3/.app/src/lib/firebase/config.ts`
- `src/lib/firebase/config.ts`
### contextualpageheader.tsx
- `qa/phase3/.app/src/components/navigation/ContextualPageHeader.tsx`
- `src/components/navigation/ContextualPageHeader.tsx`
### dashboard-filter.ts
- `qa/phase3/.app/src/lib/resume/dashboard-filter.ts`
- `src/lib/resume/dashboard-filter.ts`
### dashboardheader.tsx
- `qa/phase3/.app/src/components/resumes/DashboardHeader.tsx`
- `src/components/resumes/DashboardHeader.tsx`
### deleteaccountdialog.tsx
- `qa/phase3/.app/src/components/settings/DeleteAccountDialog.tsx`
- `src/components/settings/DeleteAccountDialog.tsx`
### deleteaccountsection.tsx
- `qa/phase3/.app/src/components/settings/DeleteAccountSection.tsx`
- `src/components/settings/DeleteAccountSection.tsx`
### dense-veteran-a4.pdf
- `qa/pdf-verification/dense-veteran-a4.pdf`
- `qa/phase2/qa/pdf-verification/dense-veteran-a4.pdf`
### diagnostics.ts
- `qa/phase3/.app/src/features/tailoring/diagnostics.ts`
- `src/features/tailoring/diagnostics.ts`
### diffstudiopanel.tsx
- `qa/phase3/.app/src/components/resumes/DiffStudioPanel.tsx`
- `src/components/resumes/DiffStudioPanel.tsx`
### document.ts
- `qa/phase3/.app/src/lib/resume/document.ts`
- `src/lib/resume/document.ts`
### documentstatus.tsx
- `qa/phase3/.app/src/components/preview/DocumentStatus.tsx`
- `src/components/preview/DocumentStatus.tsx`
### docx-archive.ts
- `qa/phase3/.app/src/lib/resume/docx-archive.ts`
- `src/lib/resume/docx-archive.ts`
### downloadmenu.tsx
- `qa/phase3/.app/src/components/preview/DownloadMenu.tsx`
- `src/components/preview/DownloadMenu.tsx`
### draft-controller.ts
- `qa/phase3/.app/src/lib/resume/draft-controller.ts`
- `src/lib/resume/draft-controller.ts`
### draftrecoverybanner.tsx
- `qa/phase3/.app/src/components/onboarding/DraftRecoveryBanner.tsx`
- `src/components/onboarding/DraftRecoveryBanner.tsx`
### editorheader.tsx
- `qa/phase3/.app/src/components/navigation/EditorHeader.tsx`
- `src/components/navigation/EditorHeader.tsx`
### educationsection.tsx
- `qa/phase3/.app/src/components/onboarding/sections/EducationSection.tsx`
- `src/components/onboarding/sections/EducationSection.tsx`
### env.ts
- `qa/phase3/.app/src/lib/config/env.ts`
- `src/lib/config/env.ts`
### events.ts
- `qa/phase3/.app/src/lib/master-bank/events.ts`
- `src/lib/master-bank/events.ts`
### evidencebuilder.ts
- `qa/phase3/.app/src/features/tailoring/services/evidenceBuilder.ts`
- `src/features/tailoring/services/evidenceBuilder.ts`
### evidencematcher.ts
- `qa/phase3/.app/src/features/tailoring/services/evidenceMatcher.ts`
- `src/features/tailoring/services/evidenceMatcher.ts`
### experienceengine.ts
- `qa/phase3/.app/src/features/tailoring/services/experienceEngine.ts`
- `src/features/tailoring/services/experienceEngine.ts`
### export-docx.ts
- `qa/phase3/.app/src/lib/resume/export-docx.ts`
- `src/lib/resume/export-docx.ts`
### export-pdf.ts
- `qa/phase3/.app/src/lib/resume/export-pdf.ts`
- `src/lib/resume/export-pdf.ts`
### extract-text.ts
- `qa/phase3/.app/src/lib/pdf/extract-text.ts`
- `qa/phase3/.app/src/lib/resume/extract-text.ts`
- `src/lib/pdf/extract-text.ts`
- `src/lib/resume/extract-text.ts`
### factualvalidator.ts
- `qa/phase3/.app/src/features/tailoring/services/factualValidator.ts`
- `src/features/tailoring/services/factualValidator.ts`
### fitmodeselector.tsx
- `qa/phase3/.app/src/components/preview/FitModeSelector.tsx`
- `src/components/preview/FitModeSelector.tsx`
### fitstatusbadge.tsx
- `qa/phase3/.app/src/components/templates/FitStatusBadge.tsx`
- `src/components/templates/FitStatusBadge.tsx`
### followupquestionstep.tsx
- `qa/phase3/.app/src/features/tailoring/components/FollowUpQuestionStep.tsx`
- `src/features/tailoring/components/FollowUpQuestionStep.tsx`
### forgotpasswordform.tsx
- `qa/phase3/.app/src/features/auth/components/ForgotPasswordForm.tsx`
- `src/features/auth/components/ForgotPasswordForm.tsx`
### formatters.ts
- `qa/phase3/.app/src/components/templates/formatters.ts`
- `src/components/templates/formatters.ts`
### fullscreencontrol.tsx
- `qa/phase3/.app/src/components/preview/FullscreenControl.tsx`
- `src/components/preview/FullscreenControl.tsx`
### gemini-schemas.ts
- `qa/phase3/.app/src/lib/ai/gemini-schemas.ts`
- `src/lib/ai/gemini-schemas.ts`
### globals.css
- `qa/phase3/.app/src/app/globals.css`
- `src/app/globals.css`
### googleicon.tsx
- `qa/phase3/.app/src/components/ui/GoogleIcon.tsx`
- `src/components/ui/GoogleIcon.tsx`
### googleonetap.tsx
- `qa/phase3/.app/src/components/auth/GoogleOneTap.tsx`
- `src/components/auth/GoogleOneTap.tsx`
### googlesigninbutton.tsx
- `qa/phase3/.app/src/features/auth/components/GoogleSignInButton.tsx`
- `src/features/auth/components/GoogleSignInButton.tsx`
### grayscaletoggle.tsx
- `qa/phase3/.app/src/components/preview/GrayscaleToggle.tsx`
- `src/components/preview/GrayscaleToggle.tsx`
### grounding.ts
- `qa/phase3/.app/src/lib/ai/grounding.ts`
- `src/lib/ai/grounding.ts`
### guidedform.tsx
- `qa/phase3/.app/src/components/onboarding/GuidedForm.tsx`
- `src/components/onboarding/GuidedForm.tsx`
### guides.ts
- `qa/phase3/.app/src/lib/content/guides.ts`
- `src/lib/content/guides.ts`
### headerframe.tsx
- `qa/phase3/.app/src/components/navigation/HeaderFrame.tsx`
- `src/components/navigation/HeaderFrame.tsx`
### help-data.ts
- `qa/phase3/.app/src/components/help/help-data.ts`
- `src/components/help/help-data.ts`
### help-search.ts
- `qa/phase3/.app/src/components/help/help-search.ts`
- `src/components/help/help-search.ts`
### help-types.ts
- `qa/phase3/.app/src/components/help/help-types.ts`
- `src/components/help/help-types.ts`
### helpanswer.tsx
- `qa/phase3/.app/src/components/help/HelpAnswer.tsx`
- `src/components/help/HelpAnswer.tsx`
### helpcategories.tsx
- `qa/phase3/.app/src/components/help/HelpCategories.tsx`
- `src/components/help/HelpCategories.tsx`
### helpcategorycard.tsx
- `qa/phase3/.app/src/components/help/HelpCategoryCard.tsx`
- `src/components/help/HelpCategoryCard.tsx`
### helpcenterworkspace.tsx
- `qa/phase3/.app/src/components/help/HelpCenterWorkspace.tsx`
- `src/components/help/HelpCenterWorkspace.tsx`
### helpers.ts
- `qa/phase3/.app/src/lib/api/helpers.ts`
- `src/lib/api/helpers.ts`
### helphighlightedtext.tsx
- `qa/phase3/.app/src/components/help/HelpHighlightedText.tsx`
- `src/components/help/HelpHighlightedText.tsx`
### helpsearchinput.tsx
- `qa/phase3/.app/src/components/help/HelpSearchInput.tsx`
- `src/components/help/HelpSearchInput.tsx`
### helpsupportcard.tsx
- `qa/phase3/.app/src/components/help/HelpSupportCard.tsx`
- `src/components/help/HelpSupportCard.tsx`
### home-1440-dark.jpg
- `docs/audit/evidence/home-1440-dark.jpg`
- `docs/onboarding-review/home-1440-dark.jpg`
### home-1440-light.jpg
- `docs/audit/evidence/home-1440-light.jpg`
- `docs/onboarding-review/home-1440-light.jpg`
### home-redesign.css
- `qa/phase3/.app/src/components/home/home-redesign.css`
- `src/components/home/home-redesign.css`
### homefooter.tsx
- `qa/phase3/.app/src/components/home/HomeFooter.tsx`
- `src/components/home/HomeFooter.tsx`
### homeheader.tsx
- `qa/phase3/.app/src/components/home/HomeHeader.tsx`
- `src/components/home/HomeHeader.tsx`
### homestudioshowcase.tsx
- `qa/phase3/.app/src/components/home/HomeStudioShowcase.tsx`
- `src/components/home/HomeStudioShowcase.tsx`
### homethemeswitcher.tsx
- `qa/phase3/.app/src/components/home/HomeThemeSwitcher.tsx`
- `src/components/home/HomeThemeSwitcher.tsx`
### icon.tsx
- `qa/phase3/.app/src/app/icon.tsx`
- `src/app/icon.tsx`
### implementation-status.md
- `docs/authentication/IMPLEMENTATION-STATUS.md`
- `docs/onboarding/IMPLEMENTATION-STATUS.md`
### index.ts
- `qa/phase3/.app/src/lib/ai/index.ts`
- `qa/phase3/.app/src/lib/firebase/index.ts`
- `qa/phase3/.app/src/lib/supabase/index.ts`
- `src/lib/ai/index.ts`
- `src/lib/firebase/index.ts`
- `src/lib/supabase/index.ts`
### ingest-handler.ts
- `qa/phase3/.app/src/lib/resume/ingest-handler.ts`
- `src/lib/resume/ingest-handler.ts`
### inspect-pdf.ts
- `qa/phase3/.app/src/lib/pdf/inspect-pdf.ts`
- `src/lib/pdf/inspect-pdf.ts`
### institutions.ts
- `qa/phase3/.app/src/features/onboarding/data/institutions.ts`
- `src/features/onboarding/data/institutions.ts`
### jobeligibilitypanel.tsx
- `qa/phase3/.app/src/features/tailoring/components/JobEligibilityPanel.tsx`
- `src/features/tailoring/components/JobEligibilityPanel.tsx`
### jobintelligence.ts
- `qa/phase3/.app/src/features/tailoring/services/jobIntelligence.ts`
- `src/features/tailoring/services/jobIntelligence.ts`
### jsonld.tsx
- `qa/phase3/.app/src/components/seo/JsonLd.tsx`
- `src/components/seo/JsonLd.tsx`
### landingaccess.tsx
- `qa/phase3/.app/src/components/home/LandingAccess.tsx`
- `src/components/home/LandingAccess.tsx`
### languagessection.tsx
- `qa/phase3/.app/src/components/profile/sections/LanguagesSection.tsx`
- `src/components/profile/sections/LanguagesSection.tsx`
### layout.tsx
- `qa/phase3/.app/src/app/(workspace)/layout.tsx`
- `qa/phase3/.app/src/app/layout.tsx`
- `src/app/(workspace)/layout.tsx`
- `src/app/layout.tsx`
### layoutcontrolspanel.tsx
- `qa/phase3/.app/src/components/resumes/LayoutControlsPanel.tsx`
- `src/components/resumes/LayoutControlsPanel.tsx`
### legacy-registry.ts
- `qa/phase3/.app/src/components/templates/legacy/legacy-registry.ts`
- `src/components/templates/legacy/legacy-registry.ts`
### lifecycle.ts
- `qa/phase3/.app/src/lib/auth/lifecycle.ts`
- `src/lib/auth/lifecycle.ts`
### links.ts
- `qa/phase3/.app/src/lib/resume/links.ts`
- `src/lib/resume/links.ts`
### linkssection.tsx
- `qa/phase3/.app/src/components/profile/sections/LinksSection.tsx`
- `src/components/profile/sections/LinksSection.tsx`
### loading.tsx
- `qa/phase3/.app/src/app/(workspace)/loading.tsx`
- `src/app/(workspace)/loading.tsx`
### local-drafts.ts
- `qa/phase3/.app/src/lib/resume/local-drafts.ts`
- `src/lib/resume/local-drafts.ts`
### local.json
- `qa/phase2/local.json`
- `qa/phase3/local.json`
### logo.tsx
- `qa/phase3/.app/src/components/ui/Logo.tsx`
- `src/components/ui/Logo.tsx`
### managesharingdialog.tsx
- `qa/phase3/.app/src/components/resumes/ManageSharingDialog.tsx`
- `src/components/resumes/ManageSharingDialog.tsx`
### manuallayoutcontrols.tsx
- `qa/phase3/.app/src/components/preview/ManualLayoutControls.tsx`
- `src/components/preview/ManualLayoutControls.tsx`
### marketingchrome.tsx
- `qa/phase3/.app/src/components/home/MarketingChrome.tsx`
- `src/components/home/MarketingChrome.tsx`
### marketingheader.tsx
- `qa/phase3/.app/src/components/navigation/MarketingHeader.tsx`
- `src/components/navigation/MarketingHeader.tsx`
### marketingnavclient.tsx
- `qa/phase3/.app/src/components/navigation/MarketingNavClient.tsx`
- `src/components/navigation/MarketingNavClient.tsx`
### masterbankitemmodal.tsx
- `qa/phase3/.app/src/components/master-bank/MasterBankItemModal.tsx`
- `src/components/master-bank/MasterBankItemModal.tsx`
### meaningfulchange.ts
- `qa/phase3/.app/src/features/tailoring/services/meaningfulChange.ts`
- `src/features/tailoring/services/meaningfulChange.ts`
### methodselection.tsx
- `qa/phase3/.app/src/components/onboarding/MethodSelection.tsx`
- `src/components/onboarding/MethodSelection.tsx`
### mobilenavigation.tsx
- `qa/phase3/.app/src/components/navigation/MobileNavigation.tsx`
- `src/components/navigation/MobileNavigation.tsx`
### mobilepreviewsettings.tsx
- `qa/phase3/.app/src/components/preview/MobilePreviewSettings.tsx`
- `src/components/preview/MobilePreviewSettings.tsx`
### motion.ts
- `qa/phase3/.app/src/lib/motion.ts`
- `src/lib/motion.ts`
### motionprimitives.tsx
- `qa/phase3/.app/src/components/ui/MotionPrimitives.tsx`
- `src/components/ui/MotionPrimitives.tsx`
### next-env.d.ts
- `qa/phase3/.app/next-env.d.ts`
- `next-env.d.ts`
### next-session.md
- `docs/memory/NEXT-SESSION.md`
- `docs/onboarding/NEXT-SESSION.md`
- `docs/performance/NEXT-SESSION.md`
### next.config.ts
- `qa/phase3/.app/next.config.ts`
- `next.config.ts`
### not-found.tsx
- `qa/phase3/.app/src/app/not-found.tsx`
- `src/app/not-found.tsx`
### onboarding-status.ts
- `qa/phase3/.app/src/lib/auth/onboarding-status.ts`
- `src/lib/auth/onboarding-status.ts`
### onboarding-types.ts
- `qa/phase3/.app/src/components/onboarding/onboarding-types.ts`
- `src/components/onboarding/onboarding-types.ts`
### onboardingai.ts
- `qa/phase3/.app/src/features/onboarding/services/onboardingAI.ts`
- `src/features/onboarding/services/onboardingAI.ts`
### onboardingfooter.tsx
- `qa/phase3/.app/src/components/onboarding/OnboardingFooter.tsx`
- `src/components/onboarding/OnboardingFooter.tsx`
### onboardingheader.tsx
- `qa/phase3/.app/src/components/onboarding/OnboardingHeader.tsx`
- `src/components/onboarding/OnboardingHeader.tsx`
### onboardingmapper.ts
- `qa/phase3/.app/src/features/onboarding/services/onboardingMapper.ts`
- `src/features/onboarding/services/onboardingMapper.ts`
### onboardingpersistence.ts
- `qa/phase3/.app/src/features/onboarding/services/onboardingPersistence.ts`
- `src/features/onboarding/services/onboardingPersistence.ts`
### onboardingpreviewbeat.tsx
- `qa/phase3/.app/src/components/onboarding/OnboardingPreviewBeat.tsx`
- `src/components/onboarding/OnboardingPreviewBeat.tsx`
### onboardingpreviewpanel.tsx
- `qa/phase3/.app/src/components/onboarding/OnboardingPreviewPanel.tsx`
- `src/components/onboarding/OnboardingPreviewPanel.tsx`
### onboardingschema.ts
- `qa/phase3/.app/src/features/onboarding/schemas/onboardingSchema.ts`
- `src/features/onboarding/schemas/onboardingSchema.ts`
### onboardingshell.tsx
- `qa/phase3/.app/src/components/onboarding/OnboardingShell.tsx`
- `src/components/onboarding/OnboardingShell.tsx`
### onboardingstorybeat.tsx
- `qa/phase3/.app/src/components/onboarding/OnboardingStoryBeat.tsx`
- `src/components/onboarding/OnboardingStoryBeat.tsx`
### onboardingstudio.tsx
- `qa/phase3/.app/src/components/onboarding/OnboardingStudio.tsx`
- `src/components/onboarding/OnboardingStudio.tsx`
### onboardingvalidation.ts
- `qa/phase3/.app/src/features/onboarding/services/onboardingValidation.ts`
- `src/features/onboarding/services/onboardingValidation.ts`
### one-tap.ts
- `qa/phase3/.app/src/lib/auth/one-tap.ts`
- `src/lib/auth/one-tap.ts`
### opengraph-image.tsx
- `qa/phase3/.app/src/app/opengraph-image.tsx`
- `src/app/opengraph-image.tsx`
### package.json
- `qa/phase3/.app/package.json`
- `package.json`
### page.tsx
- `qa/phase3/.app/src/app/(marketing)/[info]/page.tsx`
- `qa/phase3/.app/src/app/(workspace)/create/page.tsx`
- `qa/phase3/.app/src/app/(workspace)/dashboard/page.tsx`
- `qa/phase3/.app/src/app/(workspace)/onboarding/page.tsx`
- `qa/phase3/.app/src/app/(workspace)/profile/page.tsx`
- `qa/phase3/.app/src/app/(workspace)/published/page.tsx`
- `qa/phase3/.app/src/app/(workspace)/resumes/[id]/page.tsx`
- `qa/phase3/.app/src/app/(workspace)/settings/page.tsx`
- `qa/phase3/.app/src/app/(workspace)/sign-in/page.tsx`
- `qa/phase3/.app/src/app/(workspace)/tailor/page.tsx`
- `qa/phase3/.app/src/app/guides/[slug]/page.tsx`
- `qa/phase3/.app/src/app/guides/page.tsx`
- `qa/phase3/.app/src/app/help/page.tsx`
- `qa/phase3/.app/src/app/how-it-works/page.tsx`
- `qa/phase3/.app/src/app/master-bank/page.tsx`
- `qa/phase3/.app/src/app/preview/page.tsx`
- `qa/phase3/.app/src/app/r/[slug]/page.tsx`
- `qa/phase3/.app/src/app/resume-examples/page.tsx`
- `qa/phase3/.app/src/app/templates/page.tsx`
- `qa/phase3/.app/src/app/page.tsx`
- `src/app/(marketing)/[info]/page.tsx`
- `src/app/(workspace)/create/page.tsx`
- `src/app/(workspace)/dashboard/page.tsx`
- `src/app/(workspace)/onboarding/page.tsx`
- `src/app/(workspace)/profile/page.tsx`
- `src/app/(workspace)/published/page.tsx`
- `src/app/(workspace)/resumes/[id]/page.tsx`
- `src/app/(workspace)/settings/page.tsx`
- `src/app/(workspace)/sign-in/page.tsx`
- `src/app/(workspace)/tailor/page.tsx`
- `src/app/guides/[slug]/page.tsx`
- `src/app/guides/page.tsx`
- `src/app/help/page.tsx`
- `src/app/how-it-works/page.tsx`
- `src/app/master-bank/page.tsx`
- `src/app/preview/page.tsx`
- `src/app/r/[slug]/page.tsx`
- `src/app/resume-examples/page.tsx`
- `src/app/templates/page.tsx`
- `src/app/page.tsx`
### pagination.ts
- `qa/phase3/.app/src/lib/resume/pagination.ts`
- `src/lib/resume/pagination.ts`
### papersizeselector.tsx
- `qa/phase3/.app/src/components/preview/PaperSizeSelector.tsx`
- `src/components/preview/PaperSizeSelector.tsx`
### passwordinput.tsx
- `qa/phase3/.app/src/components/settings/PasswordInput.tsx`
- `src/components/settings/PasswordInput.tsx`
### passwordrequirements.tsx
- `qa/phase3/.app/src/components/settings/PasswordRequirements.tsx`
- `src/components/settings/PasswordRequirements.tsx`
### pdf-validator.ts
- `qa/phase3/.app/src/lib/resume/pdf-validator.ts`
- `src/lib/resume/pdf-validator.ts`
### performance.md
- `docs/onboarding/PERFORMANCE.md`
- `PERFORMANCE.md`
### persist.ts
- `qa/phase3/.app/src/lib/master-bank/persist.ts`
- `src/lib/master-bank/persist.ts`
### personalinfosection.tsx
- `qa/phase3/.app/src/components/profile/sections/PersonalInfoSection.tsx`
- `src/components/profile/sections/PersonalInfoSection.tsx`
### portfolioclassictemplate.tsx
- `qa/phase3/.app/src/components/templates/PortfolioClassicTemplate.tsx`
- `src/components/templates/PortfolioClassicTemplate.tsx`
### portfoliov1template.tsx
- `qa/phase3/.app/src/components/templates/legacy/PortfolioV1Template.tsx`
- `src/components/templates/legacy/PortfolioV1Template.tsx`
### postcss.config.mjs
- `qa/phase3/.app/postcss.config.mjs`
- `postcss.config.mjs`
### preview-preset.ts
- `qa/phase3/.app/src/lib/resume/preview-preset.ts`
- `src/lib/resume/preview-preset.ts`
### preview-sample-a4.pdf
- `qa/pdf-verification/preview-sample-a4.pdf`
- `qa/phase2/qa/pdf-verification/preview-sample-a4.pdf`
### preview-sample-letter.pdf
- `qa/pdf-verification/preview-sample-letter.pdf`
- `qa/phase2/qa/pdf-verification/preview-sample-letter.pdf`
### previewnavigation.tsx
- `qa/phase3/.app/src/components/preview/PreviewNavigation.tsx`
- `src/components/preview/PreviewNavigation.tsx`
### previewstatusfeedback.tsx
- `qa/phase3/.app/src/components/preview/PreviewStatusFeedback.tsx`
- `src/components/preview/PreviewStatusFeedback.tsx`
### printresumebutton.tsx
- `qa/phase3/.app/src/components/resumes/PrintResumeButton.tsx`
- `src/components/resumes/PrintResumeButton.tsx`
### profile-sections.ts
- `qa/phase3/.app/src/components/profile/profile-sections.ts`
- `src/components/profile/profile-sections.ts`
### profiledialogs.tsx
- `qa/phase3/.app/src/components/profile/ProfileDialogs.tsx`
- `src/components/profile/ProfileDialogs.tsx`
### profileeditorcard.tsx
- `qa/phase3/.app/src/components/master-bank/ProfileEditorCard.tsx`
- `src/components/master-bank/ProfileEditorCard.tsx`
### profileemptystate.tsx
- `qa/phase3/.app/src/components/profile/ProfileEmptyState.tsx`
- `src/components/profile/ProfileEmptyState.tsx`
### profileentryactions.tsx
- `qa/phase3/.app/src/components/profile/ProfileEntryActions.tsx`
- `src/components/profile/ProfileEntryActions.tsx`
### profileentrycard.tsx
- `qa/phase3/.app/src/components/profile/ProfileEntryCard.tsx`
- `src/components/profile/ProfileEntryCard.tsx`
### profilesectionheader.tsx
- `qa/phase3/.app/src/components/profile/ProfileSectionHeader.tsx`
- `src/components/profile/ProfileSectionHeader.tsx`
### profilesectionnav.tsx
- `qa/phase3/.app/src/components/profile/ProfileSectionNav.tsx`
- `src/components/profile/ProfileSectionNav.tsx`
### profilesectionpagination.tsx
- `qa/phase3/.app/src/components/profile/ProfileSectionPagination.tsx`
- `src/components/profile/ProfileSectionPagination.tsx`
### projectsexperiencesection.tsx
- `qa/phase3/.app/src/components/onboarding/sections/ProjectsExperienceSection.tsx`
- `src/components/onboarding/sections/ProjectsExperienceSection.tsx`
### prompts.ts
- `qa/phase3/.app/src/lib/ai/prompts.ts`
- `src/lib/ai/prompts.ts`
### provider.ts
- `qa/phase3/.app/src/lib/ai/provider.ts`
- `src/lib/ai/provider.ts`
### proxy.ts
- `qa/phase3/.app/src/proxy.ts`
- `src/proxy.ts`
### public-facts.ts
- `qa/phase3/.app/src/lib/content/public-facts.ts`
- `src/lib/content/public-facts.ts`
### publication.ts
- `qa/phase3/.app/src/lib/resume/publication.ts`
- `src/lib/resume/publication.ts`
### publicationpanel.tsx
- `qa/phase3/.app/src/components/resumes/PublicationPanel.tsx`
- `src/components/resumes/PublicationPanel.tsx`
### publicresumeheader.tsx
- `qa/phase3/.app/src/components/navigation/PublicResumeHeader.tsx`
- `src/components/navigation/PublicResumeHeader.tsx`
### publishedlinkssettings.tsx
- `qa/phase3/.app/src/components/settings/PublishedLinksSettings.tsx`
- `src/components/settings/PublishedLinksSettings.tsx`
### query-client.ts
- `qa/phase3/.app/src/lib/query/query-client.ts`
- `src/lib/query/query-client.ts`
### query-keys.ts
- `qa/phase3/.app/src/lib/query/query-keys.ts`
- `src/lib/query/query-keys.ts`
### queryprovider.tsx
- `qa/phase3/.app/src/components/providers/QueryProvider.tsx`
- `src/components/providers/QueryProvider.tsx`
### questionengine.ts
- `qa/phase3/.app/src/features/tailoring/services/questionEngine.ts`
- `src/features/tailoring/services/questionEngine.ts`
### quota.ts
- `qa/phase3/.app/src/lib/security/quota.ts`
- `src/lib/security/quota.ts`
### readme.md
- `docs/audit/README.md`
- `docs/performance/README.md`
- `qa/phase3/.app/src/components/templates/legacy/README.md`
- `qa/README.md`
- `src/components/templates/legacy/README.md`
- `README.md`
### registry.ts
- `qa/phase3/.app/src/components/templates/registry.ts`
- `src/components/templates/registry.ts`
### repeatableentriessection.tsx
- `qa/phase3/.app/src/components/profile/sections/RepeatableEntriesSection.tsx`
- `src/components/profile/sections/RepeatableEntriesSection.tsx`
### report.json
- `qa/accessibility/report.json`
- `qa/responsive/report.json`
### resetconfirmation.tsx
- `qa/phase3/.app/src/features/auth/components/ResetConfirmation.tsx`
- `src/features/auth/components/ResetConfirmation.tsx`
### resolve-post-auth-client.ts
- `qa/phase3/.app/src/lib/auth/resolve-post-auth-client.ts`
- `src/lib/auth/resolve-post-auth-client.ts`
### results.json
- `qa/ai-evaluation/results.json`
- `qa/ats-evaluation/results.json`
- `qa/persistence/results.json`
### resume.ts
- `qa/phase3/.app/src/types/resume.ts`
- `src/types/resume.ts`
### resumecanvas.tsx
- `qa/phase3/.app/src/components/preview/ResumeCanvas.tsx`
- `src/components/preview/ResumeCanvas.tsx`
### resumedashboard.tsx
- `qa/phase3/.app/src/components/resumes/ResumeDashboard.tsx`
- `src/components/resumes/ResumeDashboard.tsx`
### resumefields.tsx
- `qa/phase3/.app/src/components/resumes/ResumeFields.tsx`
- `src/components/resumes/ResumeFields.tsx`
### resumeimportmodal.tsx
- `qa/phase3/.app/src/components/master-bank/ResumeImportModal.tsx`
- `src/components/master-bank/ResumeImportModal.tsx`
### resumerenderer.tsx
- `qa/phase3/.app/src/components/templates/ResumeRenderer.tsx`
- `src/components/templates/ResumeRenderer.tsx`
### resumesourceinput.tsx
- `qa/phase3/.app/src/components/resume/ResumeSourceInput.tsx`
- `src/components/resume/ResumeSourceInput.tsx`
### resumestudio.tsx
- `qa/phase3/.app/src/components/resumes/ResumeStudio.tsx`
- `src/components/resumes/ResumeStudio.tsx`
### resumethumbnail.tsx
- `qa/phase3/.app/src/components/resume/ResumeThumbnail.tsx`
- `src/components/resume/ResumeThumbnail.tsx`
### return-path.ts
- `qa/phase3/.app/src/lib/auth/return-path.ts`
- `src/lib/auth/return-path.ts`
### review-desktop-1440.png
- `docs/onboarding-review/after/review-desktop-1440.png`
- `docs/onboarding-review/before/review-desktop-1440.png`
### review-desktop-dark.png
- `docs/onboarding-review/after/review-desktop-dark.png`
- `docs/onboarding-review/review-desktop-dark.png`
### robots.ts
- `qa/phase3/.app/src/app/robots.ts`
- `src/app/robots.ts`
### route.ts
- `qa/phase3/.app/src/app/api/account/route.ts`
- `qa/phase3/.app/src/app/api/health/route.ts`
- `qa/phase3/.app/src/app/api/ingest-resume/route.ts`
- `qa/phase3/.app/src/app/api/master-bank/route.ts`
- `qa/phase3/.app/src/app/api/onboarding/assist/route.ts`
- `qa/phase3/.app/src/app/api/onboarding/route.ts`
- `qa/phase3/.app/src/app/api/parse-pdf/route.ts`
- `qa/phase3/.app/src/app/api/resumes/[id]/assist/route.ts`
- `qa/phase3/.app/src/app/api/resumes/[id]/publication/route.ts`
- `qa/phase3/.app/src/app/api/resumes/[id]/route.ts`
- `qa/phase3/.app/src/app/api/resumes/route.ts`
- `qa/phase3/.app/src/app/api/tailor/analyze/route.ts`
- `qa/phase3/.app/src/app/api/tailor/route.ts`
- `qa/phase3/.app/src/app/api/validate-pdf/route.ts`
- `qa/phase3/.app/src/app/llms.txt/route.ts`
- `src/app/api/account/route.ts`
- `src/app/api/health/route.ts`
- `src/app/api/ingest-resume/route.ts`
- `src/app/api/master-bank/route.ts`
- `src/app/api/onboarding/assist/route.ts`
- `src/app/api/onboarding/route.ts`
- `src/app/api/parse-pdf/route.ts`
- `src/app/api/resumes/[id]/assist/route.ts`
- `src/app/api/resumes/[id]/publication/route.ts`
- `src/app/api/resumes/[id]/route.ts`
- `src/app/api/resumes/route.ts`
- `src/app/api/tailor/analyze/route.ts`
- `src/app/api/tailor/route.ts`
- `src/app/api/validate-pdf/route.ts`
- `src/app/llms.txt/route.ts`
### sample-resume.ts
- `qa/phase3/.app/src/lib/sample-resume.ts`
- `src/lib/sample-resume.ts`
### sampleresumepage.tsx
- `qa/phase3/.app/src/components/preview/SampleResumePage.tsx`
- `src/components/preview/SampleResumePage.tsx`
### schema.ts
- `qa/phase3/.app/src/lib/seo/schema.ts`
- `src/lib/seo/schema.ts`
### schemas.ts
- `qa/phase3/.app/src/features/tailoring/schemas.ts`
- `qa/phase3/.app/src/lib/ai/schemas.ts`
- `src/features/tailoring/schemas.ts`
- `src/lib/ai/schemas.ts`
### secondarypagelayout.tsx
- `qa/phase3/.app/src/components/layout/SecondaryPageLayout.tsx`
- `src/components/layout/SecondaryPageLayout.tsx`
### sectionrules.ts
- `qa/phase3/.app/src/features/onboarding/data/sectionRules.ts`
- `src/features/onboarding/data/sectionRules.ts`
### securitysettings.tsx
- `qa/phase3/.app/src/components/settings/SecuritySettings.tsx`
- `src/components/settings/SecuritySettings.tsx`
### server-timing.ts
- `qa/phase3/.app/src/lib/perf/server-timing.ts`
- `src/lib/perf/server-timing.ts`
### server.ts
- `qa/phase3/.app/src/lib/supabase/server.ts`
- `src/lib/supabase/server.ts`
### session-hint.ts
- `qa/phase3/.app/src/lib/auth/session-hint.ts`
- `src/lib/auth/session-hint.ts`
### setpassworddialog.tsx
- `qa/phase3/.app/src/components/settings/SetPasswordDialog.tsx`
- `src/components/settings/SetPasswordDialog.tsx`
### settingsheader.tsx
- `qa/phase3/.app/src/components/settings/SettingsHeader.tsx`
- `src/components/settings/SettingsHeader.tsx`
### sharedheader.tsx
- `qa/phase3/.app/src/components/navigation/SharedHeader.tsx`
- `src/components/navigation/SharedHeader.tsx`
### signinform.tsx
- `qa/phase3/.app/src/features/auth/components/SignInForm.tsx`
- `src/features/auth/components/SignInForm.tsx`
### signinpage.tsx
- `qa/phase3/.app/src/components/auth/SignInPage.tsx`
- `src/components/auth/SignInPage.tsx`
### signupform.tsx
- `qa/phase3/.app/src/features/auth/components/SignUpForm.tsx`
- `src/features/auth/components/SignUpForm.tsx`
### site.ts
- `qa/phase3/.app/src/lib/config/site.ts`
- `src/lib/config/site.ts`
### sitemap.ts
- `qa/phase3/.app/src/app/sitemap.ts`
- `src/app/sitemap.ts`
### skillandbudgetoptimizer.ts
- `qa/phase3/.app/src/features/tailoring/services/skillAndBudgetOptimizer.ts`
- `src/features/tailoring/services/skillAndBudgetOptimizer.ts`
### skillrelations.ts
- `qa/phase3/.app/src/features/tailoring/services/skillRelations.ts`
- `src/features/tailoring/services/skillRelations.ts`
### skills.ts
- `qa/phase3/.app/src/features/onboarding/data/skills.ts`
- `src/features/onboarding/data/skills.ts`
### skillssection.tsx
- `qa/phase3/.app/src/components/onboarding/sections/SkillsSection.tsx`
- `qa/phase3/.app/src/components/profile/sections/SkillsSection.tsx`
- `src/components/onboarding/sections/SkillsSection.tsx`
- `src/components/profile/sections/SkillsSection.tsx`
### spacing-fallback.ts
- `qa/phase3/.app/src/lib/supabase/spacing-fallback.ts`
- `src/lib/supabase/spacing-fallback.ts`
### spacing-preference.ts
- `qa/phase3/.app/src/lib/resume/spacing-preference.ts`
- `src/lib/resume/spacing-preference.ts`
### start.sh
- `qa/phase3/start.sh`
- `tests/local/start.sh`
### startworkspace.tsx
- `qa/phase3/.app/src/components/resume/StartWorkspace.tsx`
- `src/components/resume/StartWorkspace.tsx`
### status-pill.tsx
- `qa/phase3/.app/src/components/ui/status-pill.tsx`
- `src/components/ui/status-pill.tsx`
### structuredtemplate.tsx
- `qa/phase3/.app/src/components/templates/legacy/StructuredTemplate.tsx`
- `src/components/templates/legacy/StructuredTemplate.tsx`
### studio-dense-1440-light.png
- `qa/phase2/qa/screenshots/studio-dense-1440-light.png`
- `qa/screenshots/studio-dense-1440-light.png`
### summarysection.tsx
- `qa/phase3/.app/src/components/profile/sections/SummarySection.tsx`
- `src/components/profile/sections/SummarySection.tsx`
### tailoringengine.ts
- `qa/phase3/.app/src/features/tailoring/services/tailoringEngine.ts`
- `src/features/tailoring/services/tailoringEngine.ts`
### tailorworkspace.tsx
- `qa/phase3/.app/src/components/resume/TailorWorkspace.tsx`
- `src/components/resume/TailorWorkspace.tsx`
### templatepreview.tsx
- `qa/phase3/.app/src/components/resume/TemplatePreview.tsx`
- `src/components/resume/TemplatePreview.tsx`
### templateselector.tsx
- `qa/phase3/.app/src/components/preview/TemplateSelector.tsx`
- `src/components/preview/TemplateSelector.tsx`
### templateworkspaceheader.tsx
- `qa/phase3/.app/src/components/preview/TemplateWorkspaceHeader.tsx`
- `src/components/preview/TemplateWorkspaceHeader.tsx`
### textdiff.ts
- `qa/phase3/.app/src/features/onboarding/services/textDiff.ts`
- `src/features/onboarding/services/textDiff.ts`
### theme.ts
- `qa/phase3/.app/src/lib/theme.ts`
- `src/lib/theme.ts`
### themeprovider.tsx
- `qa/phase3/.app/src/components/theme/ThemeProvider.tsx`
- `src/components/theme/ThemeProvider.tsx`
### themeswitcher.tsx
- `qa/phase3/.app/src/components/navigation/ThemeSwitcher.tsx`
- `qa/phase3/.app/src/components/theme/ThemeSwitcher.tsx`
- `src/components/navigation/ThemeSwitcher.tsx`
- `src/components/theme/ThemeSwitcher.tsx`
### toastprovider.tsx
- `qa/phase3/.app/src/components/ui/ToastProvider.tsx`
- `src/components/ui/ToastProvider.tsx`
### tsconfig.json
- `qa/phase3/.app/tsconfig.json`
- `tsconfig.json`
### unpublishconfirmdialog.tsx
- `qa/phase3/.app/src/components/resumes/UnpublishConfirmDialog.tsx`
- `src/components/resumes/UnpublishConfirmDialog.tsx`
### upload-desktop-1440.png
- `docs/onboarding-review/after/upload-desktop-1440.png`
- `docs/onboarding-review/before/upload-desktop-1440.png`
### useauthform.ts
- `qa/phase3/.app/src/features/auth/hooks/useAuthForm.ts`
- `src/features/auth/hooks/useAuthForm.ts`
### useauthredirect.ts
- `qa/phase3/.app/src/features/auth/hooks/useAuthRedirect.ts`
- `src/features/auth/hooks/useAuthRedirect.ts`
### usecareerprofile.ts
- `qa/phase3/.app/src/components/profile/useCareerProfile.ts`
- `src/components/profile/useCareerProfile.ts`
### usedialoga11y.ts
- `qa/phase3/.app/src/hooks/useDialogA11y.ts`
- `src/hooks/useDialogA11y.ts`
### useonboardingdraft.ts
- `qa/phase3/.app/src/features/onboarding/hooks/useOnboardingDraft.ts`
- `src/features/onboarding/hooks/useOnboardingDraft.ts`
### useonboardingprogress.ts
- `qa/phase3/.app/src/features/onboarding/hooks/useOnboardingProgress.ts`
- `src/features/onboarding/hooks/useOnboardingProgress.ts`
### usepreviewfullscreen.ts
- `qa/phase3/.app/src/hooks/usePreviewFullscreen.ts`
- `src/hooks/usePreviewFullscreen.ts`
### usepreviewzoom.ts
- `qa/phase3/.app/src/hooks/usePreviewZoom.ts`
- `src/hooks/usePreviewZoom.ts`
### user-timing.ts
- `qa/phase3/.app/src/lib/perf/user-timing.ts`
- `src/lib/perf/user-timing.ts`
### useresponsivepreview.ts
- `qa/phase3/.app/src/hooks/useResponsivePreview.ts`
- `src/hooks/useResponsivePreview.ts`
### useresumedraft.ts
- `qa/phase3/.app/src/components/resumes/useResumeDraft.ts`
- `src/components/resumes/useResumeDraft.ts`
### useresumepreview.ts
- `qa/phase3/.app/src/features/onboarding/hooks/useResumePreview.ts`
- `src/features/onboarding/hooks/useResumePreview.ts`
### uuid.ts
- `qa/phase3/.app/src/lib/uuid.ts`
- `src/lib/uuid.ts`
### verify-import.ts
- `qa/phase3/.app/src/lib/ai/verify-import.ts`
- `src/lib/ai/verify-import.ts`
### verify-tailoring.ts
- `qa/phase3/.app/src/lib/ai/verify-tailoring.ts`
- `src/lib/ai/verify-tailoring.ts`
### verify.ts
- `qa/phase3/.app/src/lib/auth/verify.ts`
- `src/lib/auth/verify.ts`
### vitest.config.mts
- `qa/phase3/vitest.config.mts`
- `vitest.config.mts`
### welcome-desktop-dark.png
- `docs/onboarding-review/after/welcome-desktop-dark.png`
- `docs/onboarding-review/welcome-desktop-dark.png`
### workspaceheader.tsx
- `qa/phase3/.app/src/components/navigation/WorkspaceHeader.tsx`
- `src/components/navigation/WorkspaceHeader.tsx`
### workspacepreviewheader.tsx
- `qa/phase3/.app/src/components/navigation/WorkspacePreviewHeader.tsx`
- `src/components/navigation/WorkspacePreviewHeader.tsx`
### zoomcontrols.tsx
- `qa/phase3/.app/src/components/preview/ZoomControls.tsx`
- `src/components/preview/ZoomControls.tsx`

## Complete Project Tree

```text
Resume Buddy By SkillBridge/
├── .github/
│   └── workflows/
│       └── supabase-keepalive.yml (2.41 KB)
├── docs/
│   ├── audit/
│   │   ├── cycles/
│   │   │   ├── CYCLE_001.md (2.19 KB)
│   │   │   ├── CYCLE_002.md (1.83 KB)
│   │   │   ├── CYCLE_003.md (3.97 KB)
│   │   │   └── CYCLE_004.md (2.79 KB)
│   │   ├── evidence/
│   │   │   ├── cycle1-home-1440-dark.jpg (87.24 KB)
│   │   │   ├── cycle1-home-1440-light.jpg (87.47 KB)
│   │   │   ├── cycle1-home-390-dark.jpg (43.49 KB)
│   │   │   ├── cycle1-home-390-light.jpg (43.06 KB)
│   │   │   ├── cycle1-preview-1440-dark.jpg (98.67 KB)
│   │   │   ├── cycle1-preview-1440-light.jpg (99.34 KB)
│   │   │   ├── cycle1-preview-390-dark.jpg (54.67 KB)
│   │   │   ├── cycle1-preview-390-light.jpg (54.57 KB)
│   │   │   ├── home-1440-dark.jpg (87.54 KB)
│   │   │   ├── home-1440-light.jpg (88.15 KB)
│   │   │   ├── home-320-dark.jpg (31.90 KB)
│   │   │   ├── home-320-light.jpg (31.90 KB)
│   │   │   ├── home-390-dark.jpg (43.70 KB)
│   │   │   ├── home-390-light.jpg (43.60 KB)
│   │   │   ├── home-768-dark.jpg (74.24 KB)
│   │   │   ├── home-768-light.jpg (75.71 KB)
│   │   │   ├── playwright-baseline.json (81.83 KB)
│   │   │   ├── playwright-cycle1.json (54.31 KB)
│   │   │   ├── playwright-cycle3.json (9.59 KB)
│   │   │   ├── preview-1440-dark.jpg (100.28 KB)
│   │   │   ├── preview-1440-light.jpg (101.33 KB)
│   │   │   ├── preview-320-dark.jpg (28.19 KB)
│   │   │   ├── preview-320-light.jpg (28.36 KB)
│   │   │   ├── preview-390-dark.jpg (55.03 KB)
│   │   │   ├── preview-390-light.jpg (54.94 KB)
│   │   │   ├── preview-768-dark.jpg (85.08 KB)
│   │   │   ├── preview-768-light.jpg (85.45 KB)
│   │   │   ├── preview-baseline.pdf (102.32 KB)
│   │   │   ├── preview-cycle1.pdf (102.32 KB)
│   │   │   ├── preview-dark-a4-cycle3.pdf (102.32 KB)
│   │   │   ├── preview-letter-compact-cycle3.pdf (102.27 KB)
│   │   │   ├── preview-multipage-cycle3.pdf (117.08 KB)
│   │   │   ├── sign-in-1440-dark.jpg (37.28 KB)
│   │   │   ├── sign-in-1440-light.jpg (37.39 KB)
│   │   │   ├── sign-in-320-dark.jpg (19.66 KB)
│   │   │   ├── sign-in-320-light.jpg (19.86 KB)
│   │   │   ├── sign-in-390-dark.jpg (26.41 KB)
│   │   │   ├── sign-in-390-light.jpg (26.75 KB)
│   │   │   ├── sign-in-768-dark.jpg (32.75 KB)
│   │   │   └── sign-in-768-light.jpg (33.21 KB)
│   │   ├── 00-SKILL-REGISTRY.md (4.43 KB)
│   │   ├── 01-SYSTEM-INVENTORY.md (2.06 KB)
│   │   ├── 02-BASELINE.md (2.64 KB)
│   │   ├── 03-AUDIT-PLAN.md (1.05 KB)
│   │   ├── 04-SECURITY-CONTROLS.md (2.36 KB)
│   │   ├── 05-AUTH-AND-ACCESS-MATRIX.md (2.77 KB)
│   │   ├── 06-DATABASE-AND-RLS-AUDIT.md (2.20 KB)
│   │   ├── 07-API-AND-INPUT-VALIDATION.md (1.56 KB)
│   │   ├── 08-AI-SAFETY-AND-GROUNDING.md (2.02 KB)
│   │   ├── 09-PDF-DOCX-EXPORT-AUDIT.md (1.85 KB)
│   │   ├── 10-DATA-INTEGRITY-AND-AUTOSAVE.md (2.28 KB)
│   │   ├── 11-UI-UX-AND-RESPONSIVE-AUDIT.md (1.42 KB)
│   │   ├── 12-ACCESSIBILITY-AUDIT.md (2.05 KB)
│   │   ├── 13-PERFORMANCE-AND-CACHING-AUDIT.md (1.68 KB)
│   │   ├── 14-ERROR-HANDLING-AND-RECOVERY.md (1.36 KB)
│   │   ├── 15-RELIABILITY-AND-DEPLOYMENT.md (1.80 KB)
│   │   ├── 16-PRIVACY-AND-PUBLIC-SHARING.md (1.87 KB)
│   │   ├── 17-DEPENDENCY-AUDIT.md (783.00 B)
│   │   ├── 18-ISSUE-REGISTER.md (5.38 KB)
│   │   ├── 19-FIX-TRACKER.md (4.89 KB)
│   │   ├── 20-REGRESSION-RESULTS.md (3.96 KB)
│   │   ├── 21-FINAL-REPORT.md (9.64 KB)
│   │   ├── ACCESSIBILITY_REPORT.md (2.32 KB)
│   │   ├── AI_EVALUATION_REPORT.md (2.87 KB)
│   │   ├── ARCHITECTURE_MAP.md (9.37 KB)
│   │   ├── ATS_PDF_REPORT.md (3.35 KB)
│   │   ├── AUDIT_STATE.json (3.99 KB)
│   │   ├── FINAL_AUDIT_REPORT.md (6.49 KB)
│   │   ├── INITIAL_AUDIT_REPORT.md (10.85 KB)
│   │   ├── ISSUE_REGISTER.json (37.10 KB)
│   │   ├── PERFORMANCE_REPORT.md (2.41 KB)
│   │   ├── README.md (3.43 KB)
│   │   ├── REGRESSION_REPORT.md (2.61 KB)
│   │   ├── RELEASE_READINESS.md (3.75 KB)
│   │   ├── REPAIR_PLAN.md (5.71 KB)
│   │   ├── SECURITY_REPORT.md (4.72 KB)
│   │   ├── SKILL_INVENTORY.md (5.01 KB)
│   │   ├── TEST_COVERAGE_MATRIX.md (5.24 KB)
│   │   └── UI_UX_REPORT.md (2.78 KB)
│   ├── auth-review/
│   │   ├── reset-desktop-light.png (40.63 KB)
│   │   ├── reset-sent-desktop-light.png (48.29 KB)
│   │   ├── signin-desktop-dark.png (54.31 KB)
│   │   ├── signin-desktop-light.png (53.98 KB)
│   │   ├── signin-error-desktop-light.png (57.18 KB)
│   │   ├── signin-mobile-320-light.png (40.11 KB)
│   │   ├── signin-mobile-dark.png (44.78 KB)
│   │   ├── signin-mobile-light.png (44.81 KB)
│   │   ├── signup-desktop-light.png (69.91 KB)
│   │   └── signup-mobile-light.png (54.73 KB)
│   ├── authentication/
│   │   ├── AUTH-DESIGN.md (2.58 KB)
│   │   ├── AUTH-FLOW.md (3.24 KB)
│   │   ├── AUTH-PERFORMANCE.md (2.32 KB)
│   │   ├── AUTH-SECURITY.md (2.54 KB)
│   │   ├── AUTH-TESTING.md (2.73 KB)
│   │   ├── AUTHENTICATION.md (2.71 KB)
│   │   └── IMPLEMENTATION-STATUS.md (3.56 KB)
│   ├── autofit-review/
│   │   ├── after-compact-creative-1440.jpg (150.29 KB)
│   │   ├── after-creative-hidden-url-1440.jpg (171.74 KB)
│   │   ├── after-multipage-1440.jpg (199.51 KB)
│   │   ├── after-public-underfilled-1440.jpg (123.75 KB)
│   │   ├── after-slight-overflow-1440.jpg (179.29 KB)
│   │   ├── after-sparse-classic-1440.jpg (90.46 KB)
│   │   ├── after-twopage-1440.jpg (199.64 KB)
│   │   ├── after-underfilled-1440.jpg (179.71 KB)
│   │   ├── after-underfilled-fullsheet-1440.jpg (143.42 KB)
│   │   ├── after-underfilled-mobile-390.jpg (57.12 KB)
│   │   ├── before-underfilled-1440.jpg (159.33 KB)
│   │   ├── before-underfilled-fullsheet-1440.jpg (153.38 KB)
│   │   ├── public-shared-1page.pdf (150.21 KB)
│   │   ├── smart-autofit-1page.pdf (248.94 KB)
│   │   ├── smart-autofit-2page.pdf (297.73 KB)
│   │   └── smart-autofit-multipage.pdf (368.27 KB)
│   ├── autofit-v2-review/
│   │   ├── dashboard-1440-dark.jpg (159.33 KB)
│   │   ├── public-shared-1440-dark.jpg (124.60 KB)
│   │   ├── senior-multipage-1440-dark.jpg (167.84 KB)
│   │   ├── studio-classic-ats-1440-dark.jpg (146.51 KB)
│   │   ├── studio-creative-1440-dark.jpg (158.88 KB)
│   │   ├── studio-portfolio-v1-1440-dark.jpg (149.66 KB)
│   │   ├── studio-portfolio-v1-1440-light.jpg (149.29 KB)
│   │   └── studio-portfolio-v1-390-dark.jpg (58.97 KB)
│   ├── header-review/
│   │   ├── after/
│   │   │   ├── after-dashboard-1440-dark.jpg (61.51 KB)
│   │   │   ├── after-dashboard-1440-light.jpg (62.12 KB)
│   │   │   ├── after-dashboard-390-dark.jpg (26.76 KB)
│   │   │   ├── after-dashboard-390-light.jpg (26.35 KB)
│   │   │   ├── after-editor-1024-dark.jpg (52.07 KB)
│   │   │   ├── after-editor-1440-dark.jpg (68.68 KB)
│   │   │   ├── after-editor-1440-light.jpg (70.25 KB)
│   │   │   ├── after-editor-320-light.jpg (23.98 KB)
│   │   │   ├── after-editor-390-dark.jpg (28.40 KB)
│   │   │   ├── after-editor-390-light.jpg (29.50 KB)
│   │   │   ├── after-editor-768-light.jpg (57.37 KB)
│   │   │   ├── after-home-1440-dark.jpg (116.13 KB)
│   │   │   ├── after-home-1440-light.jpg (121.59 KB)
│   │   │   ├── after-home-390-dark.jpg (48.71 KB)
│   │   │   ├── after-home-390-light.jpg (50.10 KB)
│   │   │   ├── after-home-mobile-drawer-390-dark.jpg (17.86 KB)
│   │   │   ├── after-onboarding-1440-light.jpg (75.40 KB)
│   │   │   ├── after-preview-1440-dark.jpg (82.19 KB)
│   │   │   ├── after-preview-1440-light.jpg (82.40 KB)
│   │   │   ├── after-preview-390-dark.jpg (49.29 KB)
│   │   │   ├── after-preview-390-light.jpg (48.62 KB)
│   │   │   ├── after-profile-1440-light.jpg (105.30 KB)
│   │   │   ├── after-public-1440-light.jpg (28.40 KB)
│   │   │   ├── after-public-390-dark.jpg (17.56 KB)
│   │   │   ├── after-signin-1440-dark.jpg (42.24 KB)
│   │   │   ├── after-signin-1440-light.jpg (43.40 KB)
│   │   │   ├── after-signin-390-dark.jpg (29.98 KB)
│   │   │   └── after-signin-390-light.jpg (31.14 KB)
│   │   └── before/
│   │       ├── before-dashboard-1440-dark.jpg (46.60 KB)
│   │       ├── before-dashboard-1440-light.jpg (47.48 KB)
│   │       ├── before-dashboard-390-dark.jpg (32.91 KB)
│   │       ├── before-dashboard-390-light.jpg (33.76 KB)
│   │       ├── before-editor-1440-dark.jpg (71.01 KB)
│   │       ├── before-editor-1440-light.jpg (73.54 KB)
│   │       ├── before-editor-390-dark.jpg (32.95 KB)
│   │       ├── before-editor-390-light.jpg (34.93 KB)
│   │       ├── before-home-1440-dark.jpg (112.71 KB)
│   │       ├── before-home-1440-light.jpg (117.55 KB)
│   │       ├── before-home-390-dark.jpg (49.97 KB)
│   │       ├── before-home-390-light.jpg (51.35 KB)
│   │       ├── before-preview-1440-dark.jpg (77.01 KB)
│   │       ├── before-preview-1440-light.jpg (76.40 KB)
│   │       ├── before-preview-390-dark.jpg (43.57 KB)
│   │       ├── before-preview-390-light.jpg (43.40 KB)
│   │       ├── before-profile-1440-light.jpg (107.95 KB)
│   │       ├── before-signin-1440-dark.jpg (41.33 KB)
│   │       ├── before-signin-1440-light.jpg (42.19 KB)
│   │       ├── before-signin-390-dark.jpg (30.34 KB)
│   │       └── before-signin-390-light.jpg (31.14 KB)
│   ├── homepage-redesign-review/
│   │   ├── after-1440-dark.jpg (107.95 KB)
│   │   ├── after-1440-light-full.jpg (350.02 KB)
│   │   ├── after-1440-light.jpg (108.70 KB)
│   │   ├── after-375-dark.jpg (51.73 KB)
│   │   ├── after-375-light.jpg (51.23 KB)
│   │   ├── after-768-dark.jpg (92.37 KB)
│   │   ├── after-768-light.jpg (94.25 KB)
│   │   ├── before-1440-dark.jpg (120.64 KB)
│   │   ├── before-1440-light-full.jpg (145.97 KB)
│   │   ├── before-1440-light.jpg (126.49 KB)
│   │   ├── before-375-dark.jpg (50.52 KB)
│   │   ├── before-375-light.jpg (51.94 KB)
│   │   ├── before-768-dark.jpg (88.59 KB)
│   │   └── before-768-light.jpg (91.57 KB)
│   ├── memory/
│   │   ├── ARCHITECTURE-DECISIONS.md (3.18 KB)
│   │   ├── COMPLETED-WORK.md (887.00 B)
│   │   ├── CURRENT-STATE.md (1.80 KB)
│   │   ├── KNOWN-LIMITATIONS.md (2.16 KB)
│   │   ├── NEXT-SESSION.md (639.00 B)
│   │   ├── PENDING-WORK.md (595.00 B)
│   │   └── PROJECT-CONTEXT.md (2.86 KB)
│   ├── onboarding/
│   │   ├── AI-INTEGRATION.md (1.22 KB)
│   │   ├── AI-REVIEW.md (1.79 KB)
│   │   ├── API.md (1.94 KB)
│   │   ├── ARCHITECTURE.md (2.44 KB)
│   │   ├── CACHE-STRATEGY.md (1.50 KB)
│   │   ├── DATABASE.md (2.60 KB)
│   │   ├── DECISIONS.md (3.72 KB)
│   │   ├── DESIGN.md (2.45 KB)
│   │   ├── IMPLEMENTATION-STATUS.md (1.54 KB)
│   │   ├── NEXT-SESSION.md (680.00 B)
│   │   ├── PERFORMANCE.md (1.10 KB)
│   │   ├── PRD.md (2.64 KB)
│   │   ├── PREVIEW-SCALING.md (1.61 KB)
│   │   ├── RESPONSIVE-DESIGN.md (2.53 KB)
│   │   ├── SECURITY.md (1.24 KB)
│   │   ├── STATE-MANAGEMENT.md (1.75 KB)
│   │   └── TESTING.md (2.71 KB)
│   ├── onboarding-review/
│   │   ├── after/
│   │   │   ├── ai-dialog-desktop-1440.png (150.50 KB)
│   │   │   ├── ai-diff-desktop-1440.png (161.62 KB)
│   │   │   ├── guided-about-empty-preview-1440.png (94.41 KB)
│   │   │   ├── guided-education-1440.png (102.36 KB)
│   │   │   ├── guided-laptop-1024.png (102.23 KB)
│   │   │   ├── guided-mobile-390.png (51.74 KB)
│   │   │   ├── guided-projects-desktop-1440.png (124.51 KB)
│   │   │   ├── guided-skills-desktop-1440.png (119.99 KB)
│   │   │   ├── guided-tablet-768.png (62.43 KB)
│   │   │   ├── methods-desktop-1440.png (46.09 KB)
│   │   │   ├── mobile-preview-390.png (32.57 KB)
│   │   │   ├── paste-desktop-1440.png (48.30 KB)
│   │   │   ├── review-desktop-1440.png (114.38 KB)
│   │   │   ├── review-desktop-dark.png (111.61 KB)
│   │   │   ├── upload-desktop-1440.png (47.50 KB)
│   │   │   ├── upload-selected-desktop-1440.png (43.71 KB)
│   │   │   ├── welcome-desktop-1440.png (62.53 KB)
│   │   │   ├── welcome-desktop-dark.png (61.55 KB)
│   │   │   ├── welcome-laptop-1280x720.png (60.26 KB)
│   │   │   └── welcome-mobile-390.png (46.90 KB)
│   │   ├── before/
│   │   │   ├── ai-inline-desktop-1440.png (151.13 KB)
│   │   │   ├── review-desktop-1440.png (80.13 KB)
│   │   │   ├── upload-desktop-1440.png (100.35 KB)
│   │   │   └── welcome-1280x720.png (83.30 KB)
│   │   ├── beat1-1440-dark.jpg (80.72 KB)
│   │   ├── beat1-1440-light.jpg (86.23 KB)
│   │   ├── beat1-390-dark.jpg (50.85 KB)
│   │   ├── beat1-768-light.jpg (72.50 KB)
│   │   ├── beat2-import-390-light.jpg (51.64 KB)
│   │   ├── beat2-spark-1440-dark.jpg (87.39 KB)
│   │   ├── beat2-spark-390-light.jpg (55.22 KB)
│   │   ├── beat2-spark-768-light.jpg (83.86 KB)
│   │   ├── beat3-1440-dark.jpg (138.80 KB)
│   │   ├── beat3-1440-light.jpg (138.71 KB)
│   │   ├── beat3-768-light.jpg (99.88 KB)
│   │   ├── beat3-customize-390-dark.jpg (56.72 KB)
│   │   ├── beat3-preview-390-dark.jpg (36.98 KB)
│   │   ├── guided-about-desktop-light.png (105.50 KB)
│   │   ├── guided-mobile-form-light.png (63.24 KB)
│   │   ├── guided-mobile-preview-light.png (30.64 KB)
│   │   ├── guided-projects-desktop-light.png (160.36 KB)
│   │   ├── home-1440-dark.jpg (123.54 KB)
│   │   ├── home-1440-light.jpg (129.56 KB)
│   │   ├── methods-desktop-light.png (59.45 KB)
│   │   ├── review-desktop-dark.png (141.27 KB)
│   │   ├── review-desktop-light.png (145.38 KB)
│   │   ├── signin-1440-dark.jpg (44.36 KB)
│   │   ├── signin-1440-light.jpg (45.90 KB)
│   │   ├── signin-390-dark.jpg (32.42 KB)
│   │   ├── welcome-desktop-dark.png (90.44 KB)
│   │   ├── welcome-desktop-light.png (92.04 KB)
│   │   └── welcome-mobile-light.png (71.73 KB)
│   ├── performance/
│   │   ├── ARCHITECTURE.md (2.95 KB)
│   │   ├── AUTH-PERFORMANCE.md (2.51 KB)
│   │   ├── AUTOSAVE-PERFORMANCE.md (1.57 KB)
│   │   ├── BASELINE.md (3.38 KB)
│   │   ├── BENCHMARKS.md (4.84 KB)
│   │   ├── BUNDLE-ANALYSIS.md (2.57 KB)
│   │   ├── CACHE-STRATEGY.md (1.89 KB)
│   │   ├── DATABASE-PERFORMANCE.md (2.09 KB)
│   │   ├── FINAL-REPORT.md (10.25 KB)
│   │   ├── FIX-TRACKER.md (3.91 KB)
│   │   ├── MOBILE-PERFORMANCE.md (1.31 KB)
│   │   ├── NEXT-SESSION.md (974.00 B)
│   │   ├── REACT-PERFORMANCE.md (1.61 KB)
│   │   ├── README.md (1.87 KB)
│   │   ├── REGRESSION-TESTS.md (1.85 KB)
│   │   ├── REQUEST-MAP.md (2.24 KB)
│   │   ├── ROOT-CAUSES.md (7.24 KB)
│   │   ├── SERVER-TIMING.md (2.39 KB)
│   │   └── SKILL-REGISTRY.md (3.65 KB)
│   ├── visual-review/
│   │   ├── before-dashboard-1440-light.jpg (66.88 KB)
│   │   ├── before-editor-1440-light.jpg (111.47 KB)
│   │   ├── before-editor-390-dark.jpg (35.03 KB)
│   │   ├── before-home-1440-light.jpg (129.88 KB)
│   │   ├── before-home-390-dark.jpg (52.34 KB)
│   │   ├── original-dashboard-1440-light.jpg (101.42 KB)
│   │   ├── original-editor-1440-light.jpg (143.73 KB)
│   │   ├── original-home-1440-light.jpg (116.58 KB)
│   │   ├── restored-dashboard-1440-light.jpg (94.77 KB)
│   │   ├── restored-editor-1440-light.jpg (118.80 KB)
│   │   ├── restored-editor-390-dark.jpg (35.74 KB)
│   │   ├── restored-home-1440-light.jpg (117.71 KB)
│   │   ├── restored-home-390-dark.jpg (47.61 KB)
│   │   ├── restored-public-360-dark.jpg (57.42 KB)
│   │   └── restored-tailor-768-light.jpg (52.46 KB)
│   ├── HOW_IT_WORKS.md (3.07 KB)
│   ├── IMPLEMENTATION_PLAN.md (13.84 KB)
│   ├── PUBLIC_WEBSITE_TRUST_SEO_REPORT.md (14.86 KB)
│   ├── SETUP_CHECKLIST.md (3.21 KB)
│   ├── STAGING_DEPLOYMENT.md (8.45 KB)
│   ├── TAILORING_ENGINEERING_REPORT.md (15.04 KB)
│   ├── V1_STABILIZATION_FINAL_REPORT.md (9.35 KB)
│   ├── V1_STABILIZATION_ROOT_CAUSE_REPORT.md (19.88 KB)
│   └── VISUAL_REVIEW.md (5.60 KB)
├── qa/
│   ├── accessibility/
│   │   └── report.json (409.00 B)
│   ├── ai-evaluation/
│   │   ├── real-check.json (185.00 B)
│   │   └── results.json (6.50 KB)
│   ├── ats-evaluation/
│   │   └── results.json (4.27 KB)
│   ├── e2e/
│   │   └── qa-verification.spec.ts (22.63 KB, 503 lines)
│   ├── ground-truth/
│   │   ├── candidates.ts (38.39 KB, 969 lines)
│   │   ├── combinations.ts (15.57 KB, 162 lines)
│   │   └── jobs.ts (9.92 KB, 315 lines)
│   ├── pdf-verification/
│   │   ├── browser-pdf-report.json (1.83 KB)
│   │   ├── dense-veteran-a4.pdf (184.59 KB)
│   │   ├── preview-sample-a4.pdf (109.33 KB)
│   │   ├── preview-sample-letter.pdf (109.30 KB)
│   │   └── unit-validation.json (4.23 KB)
│   ├── performance/
│   │   ├── browser-scale-report.json (771.00 B)
│   │   ├── mutation-report.json (1.82 KB)
│   │   └── property-test-report.json (1.75 KB)
│   ├── persistence/
│   │   └── results.json (1.68 KB)
│   ├── phase2/
│   │   ├── pdftmp/
│   │   │   └── .last-run.json (45.00 B)
│   │   ├── qa/
│   │   │   ├── pdf-verification/
│   │   │   │   ├── browser-pdf-report.json (1.83 KB)
│   │   │   │   ├── dense-veteran-a4.pdf (184.59 KB)
│   │   │   │   ├── preview-sample-a4.pdf (109.33 KB)
│   │   │   │   ├── preview-sample-letter.pdf (109.30 KB)
│   │   │   │   └── sheets.json (290.00 B)
│   │   │   └── screenshots/
│   │   │       └── studio-dense-1440-light.png (290.71 KB)
│   │   ├── tmp/
│   │   │   └── .last-run.json (45.00 B)
│   │   ├── baseline.json (64.27 KB)
│   │   ├── checks.txt (235.00 B)
│   │   ├── demo.mjs (1.85 KB, 47 lines)
│   │   ├── desktop-alternative.png (177.08 KB)
│   │   ├── devices.md (2.27 KB)
│   │   ├── failures.md (4.29 KB)
│   │   ├── holdout.json (1.26 KB)
│   │   ├── landing1440.png (130.32 KB)
│   │   ├── landing320.png (40.73 KB)
│   │   ├── live.mjs (12.62 KB, 401 lines)
│   │   ├── local.json (5.87 KB)
│   │   ├── local.pdf (36.55 KB)
│   │   ├── local.sh (3.29 KB, 76 lines)
│   │   ├── matrix.json (90.80 KB)
│   │   ├── mutant.txt (2.71 KB)
│   │   ├── mutation.mts (584.00 B, 19 lines)
│   │   ├── pilot-triage.json (30.64 KB)
│   │   ├── pilot.json (18.22 KB)
│   │   ├── replay.json (2.61 KB)
│   │   ├── report.md (13.36 KB)
│   │   ├── scenarios-before.json (41.58 KB)
│   │   ├── scenarios.json (41.91 KB)
│   │   ├── scenarios.mjs (5.35 KB, 151 lines)
│   │   ├── schema.txt (944.00 B)
│   │   ├── studio1440.png (113.11 KB)
│   │   ├── studio320.png (31.64 KB)
│   │   ├── templates1440.png (119.36 KB)
│   │   ├── templates320.png (48.26 KB)
│   │   ├── triage-before.json (30.14 KB)
│   │   └── triage.json (35.35 KB)
│   ├── phase3/
│   │   ├── .app/
│   │   │   ├── src/
│   │   │   │   ├── app/
│   │   │   │   │   ├── (marketing)/
│   │   │   │   │   │   └── [info]/
│   │   │   │   │   │       └── page.tsx (18.96 KB, 396 lines)
│   │   │   │   │   ├── (workspace)/
│   │   │   │   │   │   ├── create/
│   │   │   │   │   │   │   └── page.tsx (1.34 KB, 44 lines)
│   │   │   │   │   │   ├── dashboard/
│   │   │   │   │   │   │   └── page.tsx (429.00 B, 13 lines)
│   │   │   │   │   │   ├── onboarding/
│   │   │   │   │   │   │   └── page.tsx (587.00 B, 15 lines)
│   │   │   │   │   │   ├── profile/
│   │   │   │   │   │   │   └── page.tsx (166.00 B, 5 lines)
│   │   │   │   │   │   ├── published/
│   │   │   │   │   │   │   └── page.tsx (140.00 B, 5 lines)
│   │   │   │   │   │   ├── resumes/
│   │   │   │   │   │   │   └── [id]/
│   │   │   │   │   │   │       └── page.tsx (664.00 B, 20 lines)
│   │   │   │   │   │   ├── settings/
│   │   │   │   │   │   │   └── page.tsx (369.00 B, 16 lines)
│   │   │   │   │   │   ├── sign-in/
│   │   │   │   │   │   │   └── page.tsx (973.00 B, 31 lines)
│   │   │   │   │   │   ├── tailor/
│   │   │   │   │   │   │   └── page.tsx (536.00 B, 14 lines)
│   │   │   │   │   │   ├── layout.tsx (239.00 B, 9 lines)
│   │   │   │   │   │   └── loading.tsx (250.00 B, 11 lines)
│   │   │   │   │   ├── api/
│   │   │   │   │   │   ├── account/
│   │   │   │   │   │   │   └── route.ts (4.62 KB, 124 lines)
│   │   │   │   │   │   ├── health/
│   │   │   │   │   │   │   └── route.ts (3.43 KB, 121 lines)
│   │   │   │   │   │   ├── ingest-resume/
│   │   │   │   │   │   │   └── route.ts (239.00 B, 8 lines)
│   │   │   │   │   │   ├── master-bank/
│   │   │   │   │   │   │   └── route.ts (6.89 KB, 234 lines)
│   │   │   │   │   │   ├── onboarding/
│   │   │   │   │   │   │   ├── assist/
│   │   │   │   │   │   │   │   └── route.ts (6.22 KB, 147 lines)
│   │   │   │   │   │   │   └── route.ts (13.51 KB, 404 lines)
│   │   │   │   │   │   ├── parse-pdf/
│   │   │   │   │   │   │   └── route.ts (239.00 B, 8 lines)
│   │   │   │   │   │   ├── resumes/
│   │   │   │   │   │   │   ├── [id]/
│   │   │   │   │   │   │   │   ├── assist/
│   │   │   │   │   │   │   │   │   └── route.ts (8.25 KB, 178 lines)
│   │   │   │   │   │   │   │   ├── publication/
│   │   │   │   │   │   │   │   │   └── route.ts (3.95 KB, 79 lines)
│   │   │   │   │   │   │   │   └── route.ts (10.63 KB, 289 lines)
│   │   │   │   │   │   │   └── route.ts (17.62 KB, 493 lines)
│   │   │   │   │   │   ├── tailor/
│   │   │   │   │   │   │   ├── analyze/
│   │   │   │   │   │   │   │   └── route.ts (3.44 KB, 99 lines)
│   │   │   │   │   │   │   └── route.ts (16.43 KB, 453 lines)
│   │   │   │   │   │   └── validate-pdf/
│   │   │   │   │   │       └── route.ts (2.70 KB, 77 lines)
│   │   │   │   │   ├── guides/
│   │   │   │   │   │   ├── [slug]/
│   │   │   │   │   │   │   └── page.tsx (12.95 KB, 338 lines)
│   │   │   │   │   │   └── page.tsx (5.76 KB, 158 lines)
│   │   │   │   │   ├── help/
│   │   │   │   │   │   └── page.tsx (1.44 KB, 53 lines)
│   │   │   │   │   ├── how-it-works/
│   │   │   │   │   │   └── page.tsx (6.83 KB, 159 lines)
│   │   │   │   │   ├── llms.txt/
│   │   │   │   │   │   └── route.ts (1.47 KB, 40 lines)
│   │   │   │   │   ├── master-bank/
│   │   │   │   │   │   └── page.tsx (122.00 B, 5 lines)
│   │   │   │   │   ├── preview/
│   │   │   │   │   │   └── page.tsx (1.74 KB, 61 lines)
│   │   │   │   │   ├── r/
│   │   │   │   │   │   └── [slug]/
│   │   │   │   │   │       └── page.tsx (6.25 KB, 145 lines)
│   │   │   │   │   ├── resume-examples/
│   │   │   │   │   │   └── page.tsx (7.58 KB, 181 lines)
│   │   │   │   │   ├── templates/
│   │   │   │   │   │   └── page.tsx (139.00 B, 5 lines)
│   │   │   │   │   ├── globals.css (25.00 KB, 916 lines)
│   │   │   │   │   ├── icon.tsx (1.01 KB, 41 lines)
│   │   │   │   │   ├── layout.tsx (1.95 KB, 51 lines)
│   │   │   │   │   ├── not-found.tsx (1.62 KB, 37 lines)
│   │   │   │   │   ├── opengraph-image.tsx (1.11 KB, 34 lines)
│   │   │   │   │   ├── page.tsx (21.87 KB, 461 lines)
│   │   │   │   │   ├── robots.ts (1.14 KB, 49 lines)
│   │   │   │   │   └── sitemap.ts (2.71 KB, 62 lines)
│   │   │   │   ├── components/
│   │   │   │   │   ├── auth/
│   │   │   │   │   │   ├── AuthCard.tsx (8.29 KB, 235 lines)
│   │   │   │   │   │   ├── AuthGateView.tsx (757.00 B, 28 lines)
│   │   │   │   │   │   ├── AuthProvider.tsx (11.21 KB, 354 lines)
│   │   │   │   │   │   ├── GoogleOneTap.tsx (2.92 KB, 104 lines)
│   │   │   │   │   │   └── SignInPage.tsx (3.04 KB, 82 lines)
│   │   │   │   │   ├── help/
│   │   │   │   │   │   ├── help-data.ts (19.60 KB, 405 lines)
│   │   │   │   │   │   ├── help-search.ts (6.82 KB, 247 lines)
│   │   │   │   │   │   ├── help-types.ts (554.00 B, 33 lines)
│   │   │   │   │   │   ├── HelpAnswer.tsx (4.62 KB, 129 lines)
│   │   │   │   │   │   ├── HelpCategories.tsx (1.74 KB, 45 lines)
│   │   │   │   │   │   ├── HelpCategoryCard.tsx (4.26 KB, 123 lines)
│   │   │   │   │   │   ├── HelpCenterWorkspace.tsx (9.03 KB, 265 lines)
│   │   │   │   │   │   ├── HelpHighlightedText.tsx (881.00 B, 38 lines)
│   │   │   │   │   │   ├── HelpSearchInput.tsx (2.85 KB, 85 lines)
│   │   │   │   │   │   └── HelpSupportCard.tsx (1.88 KB, 40 lines)
│   │   │   │   │   ├── home/
│   │   │   │   │   │   ├── AuthAwareLink.tsx (1.17 KB, 43 lines)
│   │   │   │   │   │   ├── home-redesign.css (825.00 B, 38 lines)
│   │   │   │   │   │   ├── HomeFooter.tsx (2.91 KB, 74 lines)
│   │   │   │   │   │   ├── HomeHeader.tsx (130.00 B, 5 lines)
│   │   │   │   │   │   ├── HomeStudioShowcase.tsx (18.34 KB, 411 lines)
│   │   │   │   │   │   ├── HomeThemeSwitcher.tsx (5.06 KB, 130 lines)
│   │   │   │   │   │   ├── LandingAccess.tsx (2.82 KB, 94 lines)
│   │   │   │   │   │   └── MarketingChrome.tsx (729.00 B, 12 lines)
│   │   │   │   │   ├── layout/
│   │   │   │   │   │   ├── AppShell.tsx (3.15 KB, 114 lines)
│   │   │   │   │   │   └── SecondaryPageLayout.tsx (6.44 KB, 197 lines)
│   │   │   │   │   ├── master-bank/
│   │   │   │   │   │   ├── MasterBankItemModal.tsx (15.01 KB, 375 lines)
│   │   │   │   │   │   ├── ProfileEditorCard.tsx (15.80 KB, 386 lines)
│   │   │   │   │   │   └── ResumeImportModal.tsx (22.71 KB, 632 lines)
│   │   │   │   │   ├── navigation/
│   │   │   │   │   │   ├── AccountMenu.tsx (12.69 KB, 320 lines)
│   │   │   │   │   │   ├── AuthHeader.tsx (4.02 KB, 97 lines)
│   │   │   │   │   │   ├── BrandIdentity.tsx (2.06 KB, 74 lines)
│   │   │   │   │   │   ├── ContextualPageHeader.tsx (2.62 KB, 78 lines)
│   │   │   │   │   │   ├── EditorHeader.tsx (22.94 KB, 537 lines)
│   │   │   │   │   │   ├── HeaderFrame.tsx (1.87 KB, 57 lines)
│   │   │   │   │   │   ├── MarketingHeader.tsx (135.00 B, 5 lines)
│   │   │   │   │   │   ├── MarketingNavClient.tsx (7.57 KB, 181 lines)
│   │   │   │   │   │   ├── MobileNavigation.tsx (3.99 KB, 120 lines)
│   │   │   │   │   │   ├── PublicResumeHeader.tsx (1.63 KB, 45 lines)
│   │   │   │   │   │   ├── SharedHeader.tsx (15.53 KB, 390 lines)
│   │   │   │   │   │   ├── ThemeSwitcher.tsx (9.66 KB, 273 lines)
│   │   │   │   │   │   ├── WorkspaceHeader.tsx (411.00 B, 19 lines)
│   │   │   │   │   │   └── WorkspacePreviewHeader.tsx (333.00 B, 14 lines)
│   │   │   │   │   ├── onboarding/
│   │   │   │   │   │   ├── sections/
│   │   │   │   │   │   │   ├── AboutYouSection.tsx (8.61 KB, 218 lines)
│   │   │   │   │   │   │   ├── AdditionalDetailsSection.tsx (16.95 KB, 406 lines)
│   │   │   │   │   │   │   ├── EducationSection.tsx (16.47 KB, 360 lines)
│   │   │   │   │   │   │   ├── ProjectsExperienceSection.tsx (27.91 KB, 627 lines)
│   │   │   │   │   │   │   └── SkillsSection.tsx (11.33 KB, 297 lines)
│   │   │   │   │   │   ├── AIReviewDialog.tsx (18.33 KB, 430 lines)
│   │   │   │   │   │   ├── DraftRecoveryBanner.tsx (3.67 KB, 92 lines)
│   │   │   │   │   │   ├── GuidedForm.tsx (7.30 KB, 194 lines)
│   │   │   │   │   │   ├── MethodSelection.tsx (20.50 KB, 474 lines)
│   │   │   │   │   │   ├── onboarding-types.ts (7.36 KB, 261 lines)
│   │   │   │   │   │   ├── OnboardingFooter.tsx (4.57 KB, 110 lines)
│   │   │   │   │   │   ├── OnboardingHeader.tsx (16.11 KB, 390 lines)
│   │   │   │   │   │   ├── OnboardingPreviewBeat.tsx (11.43 KB, 266 lines)
│   │   │   │   │   │   ├── OnboardingPreviewPanel.tsx (10.39 KB, 267 lines)
│   │   │   │   │   │   ├── OnboardingShell.tsx (1.30 KB, 36 lines)
│   │   │   │   │   │   ├── OnboardingStoryBeat.tsx (13.54 KB, 305 lines)
│   │   │   │   │   │   └── OnboardingStudio.tsx (32.92 KB, 982 lines)
│   │   │   │   │   ├── preview/
│   │   │   │   │   │   ├── DocumentStatus.tsx (157.00 B, 5 lines)
│   │   │   │   │   │   ├── DownloadMenu.tsx (7.27 KB, 187 lines)
│   │   │   │   │   │   ├── FitModeSelector.tsx (6.83 KB, 195 lines)
│   │   │   │   │   │   ├── FullscreenControl.tsx (1022.00 B, 30 lines)
│   │   │   │   │   │   ├── GrayscaleToggle.tsx (1.64 KB, 52 lines)
│   │   │   │   │   │   ├── ManualLayoutControls.tsx (8.64 KB, 264 lines)
│   │   │   │   │   │   ├── MobilePreviewSettings.tsx (9.03 KB, 234 lines)
│   │   │   │   │   │   ├── PaperSizeSelector.tsx (4.36 KB, 134 lines)
│   │   │   │   │   │   ├── PreviewNavigation.tsx (398.00 B, 16 lines)
│   │   │   │   │   │   ├── PreviewStatusFeedback.tsx (10.96 KB, 329 lines)
│   │   │   │   │   │   ├── ResumeCanvas.tsx (2.44 KB, 78 lines)
│   │   │   │   │   │   ├── SampleResumePage.tsx (12.47 KB, 363 lines)
│   │   │   │   │   │   ├── TemplateSelector.tsx (7.27 KB, 202 lines)
│   │   │   │   │   │   ├── TemplateWorkspaceHeader.tsx (14.82 KB, 387 lines)
│   │   │   │   │   │   └── ZoomControls.tsx (6.84 KB, 188 lines)
│   │   │   │   │   ├── profile/
│   │   │   │   │   │   ├── sections/
│   │   │   │   │   │   │   ├── LanguagesSection.tsx (7.68 KB, 198 lines)
│   │   │   │   │   │   │   ├── LinksSection.tsx (22.59 KB, 618 lines)
│   │   │   │   │   │   │   ├── PersonalInfoSection.tsx (5.36 KB, 160 lines)
│   │   │   │   │   │   │   ├── RepeatableEntriesSection.tsx (34.20 KB, 940 lines)
│   │   │   │   │   │   │   ├── SkillsSection.tsx (27.10 KB, 657 lines)
│   │   │   │   │   │   │   └── SummarySection.tsx (4.68 KB, 125 lines)
│   │   │   │   │   │   ├── CareerProfileHeader.tsx (13.93 KB, 325 lines)
│   │   │   │   │   │   ├── CareerProfileWorkspace.tsx (14.61 KB, 437 lines)
│   │   │   │   │   │   ├── profile-sections.ts (12.47 KB, 437 lines)
│   │   │   │   │   │   ├── ProfileDialogs.tsx (3.62 KB, 102 lines)
│   │   │   │   │   │   ├── ProfileEmptyState.tsx (1012.00 B, 32 lines)
│   │   │   │   │   │   ├── ProfileEntryActions.tsx (6.91 KB, 198 lines)
│   │   │   │   │   │   ├── ProfileEntryCard.tsx (6.62 KB, 201 lines)
│   │   │   │   │   │   ├── ProfileSectionHeader.tsx (1.14 KB, 43 lines)
│   │   │   │   │   │   ├── ProfileSectionNav.tsx (12.71 KB, 334 lines)
│   │   │   │   │   │   ├── ProfileSectionPagination.tsx (1.74 KB, 48 lines)
│   │   │   │   │   │   └── useCareerProfile.ts (21.36 KB, 671 lines)
│   │   │   │   │   ├── providers/
│   │   │   │   │   │   ├── AppProviders.tsx (856.00 B, 27 lines)
│   │   │   │   │   │   └── QueryProvider.tsx (800.00 B, 23 lines)
│   │   │   │   │   ├── resume/
│   │   │   │   │   │   ├── ResumeSourceInput.tsx (14.23 KB, 370 lines)
│   │   │   │   │   │   ├── ResumeThumbnail.tsx (8.03 KB, 237 lines)
│   │   │   │   │   │   ├── StartWorkspace.tsx (10.59 KB, 245 lines)
│   │   │   │   │   │   ├── TailorWorkspace.tsx (28.44 KB, 798 lines)
│   │   │   │   │   │   └── TemplatePreview.tsx (313.00 B, 12 lines)
│   │   │   │   │   ├── resumes/
│   │   │   │   │   │   ├── AiEditsPanel.tsx (6.30 KB, 173 lines)
│   │   │   │   │   │   ├── AtsScorePanel.tsx (32.53 KB, 788 lines)
│   │   │   │   │   │   ├── DashboardHeader.tsx (7.27 KB, 189 lines)
│   │   │   │   │   │   ├── DiffStudioPanel.tsx (12.04 KB, 249 lines)
│   │   │   │   │   │   ├── LayoutControlsPanel.tsx (15.20 KB, 402 lines)
│   │   │   │   │   │   ├── ManageSharingDialog.tsx (5.15 KB, 133 lines)
│   │   │   │   │   │   ├── PrintResumeButton.tsx (1.92 KB, 56 lines)
│   │   │   │   │   │   ├── PublicationPanel.tsx (13.25 KB, 321 lines)
│   │   │   │   │   │   ├── ResumeDashboard.tsx (59.43 KB, 1389 lines)
│   │   │   │   │   │   ├── ResumeFields.tsx (21.45 KB, 369 lines)
│   │   │   │   │   │   ├── ResumeStudio.tsx (41.93 KB, 1039 lines)
│   │   │   │   │   │   ├── UnpublishConfirmDialog.tsx (3.85 KB, 110 lines)
│   │   │   │   │   │   └── useResumeDraft.ts (14.68 KB, 457 lines)
│   │   │   │   │   ├── seo/
│   │   │   │   │   │   └── JsonLd.tsx (278.00 B, 10 lines)
│   │   │   │   │   ├── settings/
│   │   │   │   │   │   ├── AccountIdentityCard.tsx (5.72 KB, 151 lines)
│   │   │   │   │   │   ├── AccountSettingsWorkspace.tsx (7.86 KB, 252 lines)
│   │   │   │   │   │   ├── AppearanceSettings.tsx (3.59 KB, 97 lines)
│   │   │   │   │   │   ├── ChangePasswordDialog.tsx (8.95 KB, 275 lines)
│   │   │   │   │   │   ├── DeleteAccountDialog.tsx (7.26 KB, 197 lines)
│   │   │   │   │   │   ├── DeleteAccountSection.tsx (1.59 KB, 42 lines)
│   │   │   │   │   │   ├── PasswordInput.tsx (3.86 KB, 118 lines)
│   │   │   │   │   │   ├── PasswordRequirements.tsx (2.40 KB, 85 lines)
│   │   │   │   │   │   ├── PublishedLinksSettings.tsx (2.53 KB, 65 lines)
│   │   │   │   │   │   ├── SecuritySettings.tsx (9.03 KB, 210 lines)
│   │   │   │   │   │   ├── SetPasswordDialog.tsx (6.97 KB, 207 lines)
│   │   │   │   │   │   └── SettingsHeader.tsx (407.00 B, 19 lines)
│   │   │   │   │   ├── templates/
│   │   │   │   │   │   ├── legacy/
│   │   │   │   │   │   │   ├── ClassicAtsTemplate.tsx (16.70 KB, 470 lines)
│   │   │   │   │   │   │   ├── legacy-registry.ts (6.14 KB, 155 lines)
│   │   │   │   │   │   │   ├── PortfolioV1Template.tsx (26.19 KB, 669 lines)
│   │   │   │   │   │   │   ├── README.md (993.00 B)
│   │   │   │   │   │   │   └── StructuredTemplate.tsx (11.30 KB, 377 lines)
│   │   │   │   │   │   ├── FitStatusBadge.tsx (3.67 KB, 103 lines)
│   │   │   │   │   │   ├── formatters.ts (2.54 KB, 88 lines)
│   │   │   │   │   │   ├── PortfolioClassicTemplate.tsx (33.92 KB, 1003 lines)
│   │   │   │   │   │   ├── registry.ts (4.53 KB, 153 lines)
│   │   │   │   │   │   └── ResumeRenderer.tsx (20.72 KB, 613 lines)
│   │   │   │   │   ├── theme/
│   │   │   │   │   │   ├── ThemeProvider.tsx (2.89 KB, 120 lines)
│   │   │   │   │   │   └── ThemeSwitcher.tsx (72.00 B, 1 lines)
│   │   │   │   │   └── ui/
│   │   │   │   │       ├── BrandLoader.tsx (3.85 KB, 113 lines)
│   │   │   │   │       ├── GoogleIcon.tsx (932.00 B, 26 lines)
│   │   │   │   │       ├── Logo.tsx (1.14 KB, 45 lines)
│   │   │   │   │       ├── MotionPrimitives.tsx (1.73 KB, 75 lines)
│   │   │   │   │       ├── status-pill.tsx (774.00 B, 25 lines)
│   │   │   │   │       └── ToastProvider.tsx (4.29 KB, 132 lines)
│   │   │   │   ├── features/
│   │   │   │   │   ├── auth/
│   │   │   │   │   │   ├── components/
│   │   │   │   │   │   │   ├── AuthError.tsx (584.00 B, 16 lines)
│   │   │   │   │   │   │   ├── AuthFooter.tsx (941.00 B, 25 lines)
│   │   │   │   │   │   │   ├── ForgotPasswordForm.tsx (3.72 KB, 110 lines)
│   │   │   │   │   │   │   ├── GoogleSignInButton.tsx (1.38 KB, 41 lines)
│   │   │   │   │   │   │   ├── ResetConfirmation.tsx (3.18 KB, 89 lines)
│   │   │   │   │   │   │   ├── SignInForm.tsx (5.17 KB, 151 lines)
│   │   │   │   │   │   │   └── SignUpForm.tsx (5.60 KB, 177 lines)
│   │   │   │   │   │   ├── hooks/
│   │   │   │   │   │   │   ├── useAuthForm.ts (6.44 KB, 217 lines)
│   │   │   │   │   │   │   └── useAuthRedirect.ts (659.00 B, 25 lines)
│   │   │   │   │   │   ├── schemas/
│   │   │   │   │   │   │   └── authSchemas.ts (3.70 KB, 119 lines)
│   │   │   │   │   │   └── services/
│   │   │   │   │   │       ├── authContextCopy.ts (2.61 KB, 100 lines)
│   │   │   │   │   │       └── authErrors.ts (1.95 KB, 45 lines)
│   │   │   │   │   ├── onboarding/
│   │   │   │   │   │   ├── data/
│   │   │   │   │   │   │   ├── careerRoles.ts (5.40 KB, 149 lines)
│   │   │   │   │   │   │   ├── careerStages.ts (2.69 KB, 87 lines)
│   │   │   │   │   │   │   ├── institutions.ts (3.98 KB, 70 lines)
│   │   │   │   │   │   │   ├── sectionRules.ts (4.95 KB, 118 lines)
│   │   │   │   │   │   │   └── skills.ts (14.33 KB, 339 lines)
│   │   │   │   │   │   ├── hooks/
│   │   │   │   │   │   │   ├── useOnboardingDraft.ts (13.85 KB, 484 lines)
│   │   │   │   │   │   │   ├── useOnboardingProgress.ts (1.88 KB, 58 lines)
│   │   │   │   │   │   │   └── useResumePreview.ts (705.00 B, 25 lines)
│   │   │   │   │   │   ├── schemas/
│   │   │   │   │   │   │   └── onboardingSchema.ts (5.48 KB, 220 lines)
│   │   │   │   │   │   └── services/
│   │   │   │   │   │       ├── careerProfileMerge.ts (2.56 KB, 87 lines)
│   │   │   │   │   │       ├── onboardingAI.ts (3.04 KB, 102 lines)
│   │   │   │   │   │       ├── onboardingMapper.ts (15.54 KB, 471 lines)
│   │   │   │   │   │       ├── onboardingPersistence.ts (3.33 KB, 133 lines)
│   │   │   │   │   │       ├── onboardingValidation.ts (11.77 KB, 393 lines)
│   │   │   │   │   │       └── textDiff.ts (3.79 KB, 162 lines)
│   │   │   │   │   └── tailoring/
│   │   │   │   │       ├── components/
│   │   │   │   │       │   ├── BeforeAfterComparison.tsx (29.99 KB, 774 lines)
│   │   │   │   │       │   ├── FollowUpQuestionStep.tsx (14.04 KB, 319 lines)
│   │   │   │   │       │   └── JobEligibilityPanel.tsx (17.53 KB, 434 lines)
│   │   │   │   │       ├── services/
│   │   │   │   │       │   ├── evidenceBuilder.ts (6.45 KB, 199 lines)
│   │   │   │   │       │   ├── evidenceMatcher.ts (40.60 KB, 1076 lines)
│   │   │   │   │       │   ├── experienceEngine.ts (11.76 KB, 365 lines)
│   │   │   │   │       │   ├── factualValidator.ts (5.61 KB, 159 lines)
│   │   │   │   │       │   ├── jobIntelligence.ts (25.38 KB, 763 lines)
│   │   │   │   │       │   ├── meaningfulChange.ts (6.37 KB, 198 lines)
│   │   │   │   │       │   ├── questionEngine.ts (7.52 KB, 227 lines)
│   │   │   │   │       │   ├── skillAndBudgetOptimizer.ts (14.23 KB, 424 lines)
│   │   │   │   │       │   ├── skillRelations.ts (4.76 KB, 68 lines)
│   │   │   │   │       │   └── tailoringEngine.ts (24.14 KB, 694 lines)
│   │   │   │   │       ├── diagnostics.ts (2.05 KB, 50 lines)
│   │   │   │   │       └── schemas.ts (15.73 KB, 454 lines)
│   │   │   │   ├── hooks/
│   │   │   │   │   ├── useDialogA11y.ts (2.95 KB, 95 lines)
│   │   │   │   │   ├── usePreviewFullscreen.ts (2.49 KB, 83 lines)
│   │   │   │   │   ├── usePreviewZoom.ts (3.56 KB, 120 lines)
│   │   │   │   │   └── useResponsivePreview.ts (1.09 KB, 41 lines)
│   │   │   │   ├── lib/
│   │   │   │   │   ├── ai/
│   │   │   │   │   │   ├── gemini-schemas.ts (8.77 KB, 302 lines)
│   │   │   │   │   │   ├── grounding.ts (12.16 KB, 574 lines)
│   │   │   │   │   │   ├── index.ts (378.00 B, 17 lines)
│   │   │   │   │   │   ├── prompts.ts (11.77 KB, 219 lines)
│   │   │   │   │   │   ├── provider.ts (6.97 KB, 233 lines)
│   │   │   │   │   │   ├── schemas.ts (24.58 KB, 681 lines)
│   │   │   │   │   │   ├── verify-import.ts (3.01 KB, 65 lines)
│   │   │   │   │   │   └── verify-tailoring.ts (12.23 KB, 411 lines)
│   │   │   │   │   ├── api/
│   │   │   │   │   │   ├── body.ts (1.17 KB, 41 lines)
│   │   │   │   │   │   ├── client.ts (16.47 KB, 620 lines)
│   │   │   │   │   │   └── helpers.ts (836.00 B, 23 lines)
│   │   │   │   │   ├── auth/
│   │   │   │   │   │   ├── lifecycle.ts (713.00 B, 19 lines)
│   │   │   │   │   │   ├── onboarding-status.ts (2.42 KB, 74 lines)
│   │   │   │   │   │   ├── one-tap.ts (5.78 KB, 212 lines)
│   │   │   │   │   │   ├── resolve-post-auth-client.ts (2.05 KB, 76 lines)
│   │   │   │   │   │   ├── return-path.ts (9.29 KB, 328 lines)
│   │   │   │   │   │   ├── session-hint.ts (1.20 KB, 40 lines)
│   │   │   │   │   │   └── verify.ts (5.70 KB, 199 lines)
│   │   │   │   │   ├── config/
│   │   │   │   │   │   ├── env.ts (1.65 KB, 55 lines)
│   │   │   │   │   │   └── site.ts (2.03 KB, 62 lines)
│   │   │   │   │   ├── content/
│   │   │   │   │   │   ├── case-studies.ts (10.97 KB, 188 lines)
│   │   │   │   │   │   ├── guides.ts (28.29 KB, 460 lines)
│   │   │   │   │   │   └── public-facts.ts (7.04 KB, 107 lines)
│   │   │   │   │   ├── firebase/
│   │   │   │   │   │   ├── admin.ts (2.70 KB, 86 lines)
│   │   │   │   │   │   ├── client.ts (7.45 KB, 245 lines)
│   │   │   │   │   │   ├── config.ts (3.18 KB, 83 lines)
│   │   │   │   │   │   └── index.ts (398.00 B, 20 lines)
│   │   │   │   │   ├── master-bank/
│   │   │   │   │   │   ├── autosave-queue.ts (838.00 B, 33 lines)
│   │   │   │   │   │   ├── events.ts (1.21 KB, 39 lines)
│   │   │   │   │   │   └── persist.ts (5.59 KB, 178 lines)
│   │   │   │   │   ├── pdf/
│   │   │   │   │   │   ├── extract-text.ts (4.57 KB, 158 lines)
│   │   │   │   │   │   └── inspect-pdf.ts (6.68 KB, 215 lines)
│   │   │   │   │   ├── perf/
│   │   │   │   │   │   ├── server-timing.ts (2.28 KB, 81 lines)
│   │   │   │   │   │   └── user-timing.ts (2.03 KB, 54 lines)
│   │   │   │   │   ├── query/
│   │   │   │   │   │   ├── cache-sync.ts (4.49 KB, 132 lines)
│   │   │   │   │   │   ├── query-client.ts (1.54 KB, 57 lines)
│   │   │   │   │   │   └── query-keys.ts (799.00 B, 15 lines)
│   │   │   │   │   ├── resume/
│   │   │   │   │   │   ├── analysis-engine.ts (52.50 KB, 1525 lines)
│   │   │   │   │   │   ├── analysis.ts (9.16 KB, 248 lines)
│   │   │   │   │   │   ├── auto-fit.ts (35.83 KB, 1157 lines)
│   │   │   │   │   │   ├── base-resume.ts (4.26 KB, 134 lines)
│   │   │   │   │   │   ├── dashboard-filter.ts (520.00 B, 12 lines)
│   │   │   │   │   │   ├── document.ts (4.05 KB, 98 lines)
│   │   │   │   │   │   ├── docx-archive.ts (2.14 KB, 60 lines)
│   │   │   │   │   │   ├── draft-controller.ts (810.00 B, 35 lines)
│   │   │   │   │   │   ├── export-docx.ts (15.96 KB, 644 lines)
│   │   │   │   │   │   ├── export-pdf.ts (3.85 KB, 135 lines)
│   │   │   │   │   │   ├── extract-text.ts (7.23 KB, 246 lines)
│   │   │   │   │   │   ├── ingest-handler.ts (7.69 KB, 255 lines)
│   │   │   │   │   │   ├── links.ts (1.57 KB, 51 lines)
│   │   │   │   │   │   ├── local-drafts.ts (5.26 KB, 221 lines)
│   │   │   │   │   │   ├── pagination.ts (12.82 KB, 408 lines)
│   │   │   │   │   │   ├── pdf-validator.ts (24.20 KB, 718 lines)
│   │   │   │   │   │   ├── preview-preset.ts (2.67 KB, 97 lines)
│   │   │   │   │   │   ├── publication.ts (4.80 KB, 109 lines)
│   │   │   │   │   │   └── spacing-preference.ts (6.14 KB, 196 lines)
│   │   │   │   │   ├── security/
│   │   │   │   │   │   └── quota.ts (1.63 KB, 48 lines)
│   │   │   │   │   ├── seo/
│   │   │   │   │   │   └── schema.ts (4.70 KB, 176 lines)
│   │   │   │   │   ├── supabase/
│   │   │   │   │   │   ├── index.ts (43.00 B, 1 lines)
│   │   │   │   │   │   ├── server.ts (4.42 KB, 152 lines)
│   │   │   │   │   │   └── spacing-fallback.ts (2.07 KB, 64 lines)
│   │   │   │   │   ├── motion.ts (984.00 B, 50 lines)
│   │   │   │   │   ├── sample-resume.ts (2.14 KB, 39 lines)
│   │   │   │   │   ├── theme.ts (745.00 B, 10 lines)
│   │   │   │   │   └── uuid.ts (893.00 B, 21 lines)
│   │   │   │   ├── types/
│   │   │   │   │   └── resume.ts (13.70 KB, 472 lines)
│   │   │   │   └── proxy.ts (1.44 KB, 52 lines)
│   │   │   ├── .gitignore (2.00 B)
│   │   │   ├── next-env.d.ts (303.00 B, 7 lines)
│   │   │   ├── next.config.ts (2.99 KB, 96 lines)
│   │   │   ├── package.json (1.35 KB)
│   │   │   ├── postcss.config.mjs (94.00 B, 7 lines)
│   │   │   └── tsconfig.json (670.00 B)
│   │   ├── freeze.mjs (2.44 KB, 17 lines)
│   │   ├── frozen.json (57.64 KB)
│   │   ├── integration.mjs (15.19 KB, 436 lines)
│   │   ├── local.json (731.00 B)
│   │   ├── red.txt (2.23 KB)
│   │   ├── regression.test.ts (1.71 KB, 24 lines)
│   │   ├── start.sh (3.54 KB, 80 lines)
│   │   └── vitest.config.mts (121.00 B, 2 lines)
│   ├── regression-tests/
│   │   ├── ai-intelligence.test.ts (14.82 KB, 351 lines)
│   │   ├── db-auth-security.test.ts (13.61 KB, 311 lines)
│   │   ├── experience-ats.test.ts (17.79 KB, 347 lines)
│   │   ├── metamorphic-property.test.ts (14.52 KB, 287 lines)
│   │   ├── pdf-import-roundtrip.test.ts (8.13 KB, 178 lines)
│   │   ├── pilot.test.ts (7.28 KB, 227 lines)
│   │   └── reality.test.ts (5.25 KB, 144 lines)
│   ├── reports/
│   ├── responsive/
│   │   └── report.json (7.16 KB)
│   ├── scratch/
│   ├── screenshots/
│   │   ├── landing-1440-light.png (110.30 KB)
│   │   ├── landing-320-dark.png (41.33 KB)
│   │   ├── preview-1440-light.png (114.85 KB)
│   │   ├── studio-390-light.png (46.65 KB)
│   │   └── studio-dense-1440-light.png (283.40 KB)
│   ├── synthetic-fixtures/
│   │   └── fixtures.ts (19.27 KB, 659 lines)
│   ├── architecture-audit.md (5.46 KB)
│   ├── defect-register.md (5.75 KB)
│   ├── feature-inventory.md (9.87 KB)
│   ├── final-quality-report.md (20.02 KB)
│   ├── playwright.qa.config.ts (426.00 B, 16 lines)
│   ├── README.md (3.42 KB)
│   └── vitest.qa.config.mts (490.00 B, 18 lines)
├── src/
│   ├── app/
│   │   ├── (marketing)/
│   │   │   └── [info]/
│   │   │       └── page.tsx (18.96 KB, 396 lines)
│   │   ├── (workspace)/
│   │   │   ├── create/
│   │   │   │   └── page.tsx (1.34 KB, 44 lines)
│   │   │   ├── dashboard/
│   │   │   │   └── page.tsx (429.00 B, 13 lines)
│   │   │   ├── onboarding/
│   │   │   │   └── page.tsx (587.00 B, 15 lines)
│   │   │   ├── profile/
│   │   │   │   └── page.tsx (166.00 B, 5 lines)
│   │   │   ├── published/
│   │   │   │   └── page.tsx (140.00 B, 5 lines)
│   │   │   ├── resumes/
│   │   │   │   └── [id]/
│   │   │   │       └── page.tsx (664.00 B, 20 lines)
│   │   │   ├── settings/
│   │   │   │   └── page.tsx (369.00 B, 16 lines)
│   │   │   ├── sign-in/
│   │   │   │   └── page.tsx (973.00 B, 31 lines)
│   │   │   ├── tailor/
│   │   │   │   └── page.tsx (536.00 B, 14 lines)
│   │   │   ├── layout.tsx (239.00 B, 9 lines)
│   │   │   └── loading.tsx (250.00 B, 11 lines)
│   │   ├── api/
│   │   │   ├── account/
│   │   │   │   └── route.ts (4.62 KB, 124 lines)
│   │   │   ├── health/
│   │   │   │   └── route.ts (3.43 KB, 121 lines)
│   │   │   ├── ingest-resume/
│   │   │   │   └── route.ts (239.00 B, 8 lines)
│   │   │   ├── master-bank/
│   │   │   │   └── route.ts (6.89 KB, 234 lines)
│   │   │   ├── onboarding/
│   │   │   │   ├── assist/
│   │   │   │   │   └── route.ts (6.22 KB, 147 lines)
│   │   │   │   └── route.ts (13.51 KB, 404 lines)
│   │   │   ├── parse-pdf/
│   │   │   │   └── route.ts (239.00 B, 8 lines)
│   │   │   ├── resumes/
│   │   │   │   ├── [id]/
│   │   │   │   │   ├── assist/
│   │   │   │   │   │   └── route.ts (8.25 KB, 178 lines)
│   │   │   │   │   ├── publication/
│   │   │   │   │   │   └── route.ts (3.95 KB, 79 lines)
│   │   │   │   │   └── route.ts (10.63 KB, 289 lines)
│   │   │   │   └── route.ts (17.62 KB, 493 lines)
│   │   │   ├── tailor/
│   │   │   │   ├── analyze/
│   │   │   │   │   └── route.ts (3.44 KB, 99 lines)
│   │   │   │   └── route.ts (16.43 KB, 453 lines)
│   │   │   └── validate-pdf/
│   │   │       └── route.ts (2.70 KB, 77 lines)
│   │   ├── guides/
│   │   │   ├── [slug]/
│   │   │   │   └── page.tsx (12.95 KB, 338 lines)
│   │   │   └── page.tsx (5.76 KB, 158 lines)
│   │   ├── help/
│   │   │   └── page.tsx (1.44 KB, 53 lines)
│   │   ├── how-it-works/
│   │   │   └── page.tsx (6.83 KB, 159 lines)
│   │   ├── llms.txt/
│   │   │   └── route.ts (1.47 KB, 40 lines)
│   │   ├── master-bank/
│   │   │   └── page.tsx (122.00 B, 5 lines)
│   │   ├── preview/
│   │   │   └── page.tsx (1.74 KB, 61 lines)
│   │   ├── r/
│   │   │   └── [slug]/
│   │   │       └── page.tsx (6.25 KB, 145 lines)
│   │   ├── resume-examples/
│   │   │   └── page.tsx (7.58 KB, 181 lines)
│   │   ├── templates/
│   │   │   └── page.tsx (139.00 B, 5 lines)
│   │   ├── globals.css (25.00 KB, 916 lines)
│   │   ├── icon.tsx (1.01 KB, 41 lines)
│   │   ├── layout.tsx (1.95 KB, 51 lines)
│   │   ├── not-found.tsx (1.62 KB, 37 lines)
│   │   ├── opengraph-image.tsx (1.11 KB, 34 lines)
│   │   ├── page.tsx (21.87 KB, 461 lines)
│   │   ├── robots.ts (1.14 KB, 49 lines)
│   │   └── sitemap.ts (2.71 KB, 62 lines)
│   ├── components/
│   │   ├── auth/
│   │   │   ├── AuthCard.tsx (8.29 KB, 235 lines)
│   │   │   ├── AuthGateView.tsx (757.00 B, 28 lines)
│   │   │   ├── AuthProvider.tsx (11.21 KB, 354 lines)
│   │   │   ├── GoogleOneTap.tsx (2.92 KB, 104 lines)
│   │   │   └── SignInPage.tsx (3.04 KB, 82 lines)
│   │   ├── help/
│   │   │   ├── help-data.ts (19.60 KB, 405 lines)
│   │   │   ├── help-search.ts (6.82 KB, 247 lines)
│   │   │   ├── help-types.ts (554.00 B, 33 lines)
│   │   │   ├── HelpAnswer.tsx (4.62 KB, 129 lines)
│   │   │   ├── HelpCategories.tsx (1.74 KB, 45 lines)
│   │   │   ├── HelpCategoryCard.tsx (4.26 KB, 123 lines)
│   │   │   ├── HelpCenterWorkspace.tsx (9.03 KB, 265 lines)
│   │   │   ├── HelpHighlightedText.tsx (881.00 B, 38 lines)
│   │   │   ├── HelpSearchInput.tsx (2.85 KB, 85 lines)
│   │   │   └── HelpSupportCard.tsx (1.88 KB, 40 lines)
│   │   ├── home/
│   │   │   ├── AuthAwareLink.tsx (1.17 KB, 43 lines)
│   │   │   ├── home-redesign.css (825.00 B, 38 lines)
│   │   │   ├── HomeFooter.tsx (2.91 KB, 74 lines)
│   │   │   ├── HomeHeader.tsx (130.00 B, 5 lines)
│   │   │   ├── HomeStudioShowcase.tsx (18.34 KB, 411 lines)
│   │   │   ├── HomeThemeSwitcher.tsx (5.06 KB, 130 lines)
│   │   │   ├── LandingAccess.tsx (2.82 KB, 94 lines)
│   │   │   └── MarketingChrome.tsx (729.00 B, 12 lines)
│   │   ├── layout/
│   │   │   ├── AppShell.tsx (3.15 KB, 114 lines)
│   │   │   └── SecondaryPageLayout.tsx (6.44 KB, 197 lines)
│   │   ├── master-bank/
│   │   │   ├── MasterBankItemModal.tsx (15.01 KB, 375 lines)
│   │   │   ├── ProfileEditorCard.tsx (15.80 KB, 386 lines)
│   │   │   └── ResumeImportModal.tsx (22.71 KB, 632 lines)
│   │   ├── navigation/
│   │   │   ├── AccountMenu.tsx (12.69 KB, 320 lines)
│   │   │   ├── AuthHeader.tsx (4.02 KB, 97 lines)
│   │   │   ├── BrandIdentity.tsx (2.06 KB, 74 lines)
│   │   │   ├── ContextualPageHeader.tsx (2.62 KB, 78 lines)
│   │   │   ├── EditorHeader.tsx (22.94 KB, 537 lines)
│   │   │   ├── HeaderFrame.tsx (1.87 KB, 57 lines)
│   │   │   ├── MarketingHeader.tsx (135.00 B, 5 lines)
│   │   │   ├── MarketingNavClient.tsx (7.57 KB, 181 lines)
│   │   │   ├── MobileNavigation.tsx (3.99 KB, 120 lines)
│   │   │   ├── PublicResumeHeader.tsx (1.63 KB, 45 lines)
│   │   │   ├── SharedHeader.tsx (15.53 KB, 390 lines)
│   │   │   ├── ThemeSwitcher.tsx (9.66 KB, 273 lines)
│   │   │   ├── WorkspaceHeader.tsx (411.00 B, 19 lines)
│   │   │   └── WorkspacePreviewHeader.tsx (333.00 B, 14 lines)
│   │   ├── onboarding/
│   │   │   ├── sections/
│   │   │   │   ├── AboutYouSection.tsx (8.61 KB, 218 lines)
│   │   │   │   ├── AdditionalDetailsSection.tsx (16.95 KB, 406 lines)
│   │   │   │   ├── EducationSection.tsx (16.47 KB, 360 lines)
│   │   │   │   ├── ProjectsExperienceSection.tsx (27.91 KB, 627 lines)
│   │   │   │   └── SkillsSection.tsx (11.33 KB, 297 lines)
│   │   │   ├── AIReviewDialog.tsx (18.33 KB, 430 lines)
│   │   │   ├── DraftRecoveryBanner.tsx (3.67 KB, 92 lines)
│   │   │   ├── GuidedForm.tsx (7.30 KB, 194 lines)
│   │   │   ├── MethodSelection.tsx (20.50 KB, 474 lines)
│   │   │   ├── onboarding-types.ts (7.36 KB, 261 lines)
│   │   │   ├── OnboardingFooter.tsx (4.57 KB, 110 lines)
│   │   │   ├── OnboardingHeader.tsx (16.11 KB, 390 lines)
│   │   │   ├── OnboardingPreviewBeat.tsx (11.43 KB, 266 lines)
│   │   │   ├── OnboardingPreviewPanel.tsx (10.39 KB, 267 lines)
│   │   │   ├── OnboardingShell.tsx (1.30 KB, 36 lines)
│   │   │   ├── OnboardingStoryBeat.tsx (13.54 KB, 305 lines)
│   │   │   └── OnboardingStudio.tsx (32.92 KB, 982 lines)
│   │   ├── preview/
│   │   │   ├── DocumentStatus.tsx (157.00 B, 5 lines)
│   │   │   ├── DownloadMenu.tsx (7.27 KB, 187 lines)
│   │   │   ├── FitModeSelector.tsx (6.83 KB, 195 lines)
│   │   │   ├── FullscreenControl.tsx (1022.00 B, 30 lines)
│   │   │   ├── GrayscaleToggle.tsx (1.64 KB, 52 lines)
│   │   │   ├── ManualLayoutControls.tsx (8.64 KB, 264 lines)
│   │   │   ├── MobilePreviewSettings.tsx (9.03 KB, 234 lines)
│   │   │   ├── PaperSizeSelector.tsx (4.36 KB, 134 lines)
│   │   │   ├── PreviewNavigation.tsx (398.00 B, 16 lines)
│   │   │   ├── PreviewStatusFeedback.tsx (10.96 KB, 329 lines)
│   │   │   ├── ResumeCanvas.tsx (2.44 KB, 78 lines)
│   │   │   ├── SampleResumePage.tsx (12.47 KB, 363 lines)
│   │   │   ├── TemplateSelector.tsx (7.27 KB, 202 lines)
│   │   │   ├── TemplateWorkspaceHeader.tsx (14.82 KB, 387 lines)
│   │   │   └── ZoomControls.tsx (6.84 KB, 188 lines)
│   │   ├── profile/
│   │   │   ├── sections/
│   │   │   │   ├── LanguagesSection.tsx (7.68 KB, 198 lines)
│   │   │   │   ├── LinksSection.tsx (22.59 KB, 618 lines)
│   │   │   │   ├── PersonalInfoSection.tsx (5.36 KB, 160 lines)
│   │   │   │   ├── RepeatableEntriesSection.tsx (34.20 KB, 940 lines)
│   │   │   │   ├── SkillsSection.tsx (27.10 KB, 657 lines)
│   │   │   │   └── SummarySection.tsx (4.68 KB, 125 lines)
│   │   │   ├── CareerProfileHeader.tsx (13.93 KB, 325 lines)
│   │   │   ├── CareerProfileWorkspace.tsx (14.61 KB, 437 lines)
│   │   │   ├── profile-sections.ts (12.47 KB, 437 lines)
│   │   │   ├── ProfileDialogs.tsx (3.62 KB, 102 lines)
│   │   │   ├── ProfileEmptyState.tsx (1012.00 B, 32 lines)
│   │   │   ├── ProfileEntryActions.tsx (6.91 KB, 198 lines)
│   │   │   ├── ProfileEntryCard.tsx (6.62 KB, 201 lines)
│   │   │   ├── ProfileSectionHeader.tsx (1.14 KB, 43 lines)
│   │   │   ├── ProfileSectionNav.tsx (12.71 KB, 334 lines)
│   │   │   ├── ProfileSectionPagination.tsx (1.74 KB, 48 lines)
│   │   │   └── useCareerProfile.ts (21.36 KB, 671 lines)
│   │   ├── providers/
│   │   │   ├── AppProviders.tsx (856.00 B, 27 lines)
│   │   │   └── QueryProvider.tsx (800.00 B, 23 lines)
│   │   ├── resume/
│   │   │   ├── ResumeSourceInput.tsx (14.23 KB, 370 lines)
│   │   │   ├── ResumeThumbnail.tsx (8.03 KB, 237 lines)
│   │   │   ├── StartWorkspace.tsx (10.59 KB, 245 lines)
│   │   │   ├── TailorWorkspace.tsx (28.44 KB, 798 lines)
│   │   │   └── TemplatePreview.tsx (313.00 B, 12 lines)
│   │   ├── resumes/
│   │   │   ├── AiEditsPanel.tsx (6.30 KB, 173 lines)
│   │   │   ├── AtsScorePanel.tsx (32.53 KB, 788 lines)
│   │   │   ├── DashboardHeader.tsx (7.27 KB, 189 lines)
│   │   │   ├── DiffStudioPanel.tsx (12.04 KB, 249 lines)
│   │   │   ├── LayoutControlsPanel.tsx (15.20 KB, 402 lines)
│   │   │   ├── ManageSharingDialog.tsx (5.15 KB, 133 lines)
│   │   │   ├── PrintResumeButton.tsx (1.92 KB, 56 lines)
│   │   │   ├── PublicationPanel.tsx (13.25 KB, 321 lines)
│   │   │   ├── ResumeDashboard.tsx (59.43 KB, 1389 lines)
│   │   │   ├── ResumeFields.tsx (21.45 KB, 369 lines)
│   │   │   ├── ResumeStudio.tsx (41.93 KB, 1039 lines)
│   │   │   ├── UnpublishConfirmDialog.tsx (3.85 KB, 110 lines)
│   │   │   └── useResumeDraft.ts (14.68 KB, 457 lines)
│   │   ├── seo/
│   │   │   └── JsonLd.tsx (278.00 B, 10 lines)
│   │   ├── settings/
│   │   │   ├── AccountIdentityCard.tsx (5.72 KB, 151 lines)
│   │   │   ├── AccountSettingsWorkspace.tsx (7.86 KB, 252 lines)
│   │   │   ├── AppearanceSettings.tsx (3.59 KB, 97 lines)
│   │   │   ├── ChangePasswordDialog.tsx (8.95 KB, 275 lines)
│   │   │   ├── DeleteAccountDialog.tsx (7.26 KB, 197 lines)
│   │   │   ├── DeleteAccountSection.tsx (1.59 KB, 42 lines)
│   │   │   ├── PasswordInput.tsx (3.86 KB, 118 lines)
│   │   │   ├── PasswordRequirements.tsx (2.40 KB, 85 lines)
│   │   │   ├── PublishedLinksSettings.tsx (2.53 KB, 65 lines)
│   │   │   ├── SecuritySettings.tsx (9.03 KB, 210 lines)
│   │   │   ├── SetPasswordDialog.tsx (6.97 KB, 207 lines)
│   │   │   └── SettingsHeader.tsx (407.00 B, 19 lines)
│   │   ├── templates/
│   │   │   ├── legacy/
│   │   │   │   ├── ClassicAtsTemplate.tsx (16.70 KB, 470 lines)
│   │   │   │   ├── legacy-registry.ts (6.14 KB, 155 lines)
│   │   │   │   ├── PortfolioV1Template.tsx (26.19 KB, 669 lines)
│   │   │   │   ├── README.md (993.00 B)
│   │   │   │   └── StructuredTemplate.tsx (11.30 KB, 377 lines)
│   │   │   ├── FitStatusBadge.tsx (3.67 KB, 103 lines)
│   │   │   ├── formatters.ts (2.54 KB, 88 lines)
│   │   │   ├── PortfolioClassicTemplate.tsx (33.92 KB, 1003 lines)
│   │   │   ├── registry.ts (4.53 KB, 153 lines)
│   │   │   └── ResumeRenderer.tsx (20.72 KB, 613 lines)
│   │   ├── theme/
│   │   │   ├── ThemeProvider.tsx (2.89 KB, 120 lines)
│   │   │   └── ThemeSwitcher.tsx (72.00 B, 1 lines)
│   │   └── ui/
│   │       ├── BrandLoader.tsx (3.85 KB, 113 lines)
│   │       ├── GoogleIcon.tsx (932.00 B, 26 lines)
│   │       ├── Logo.tsx (1.14 KB, 45 lines)
│   │       ├── MotionPrimitives.tsx (1.73 KB, 75 lines)
│   │       ├── status-pill.tsx (774.00 B, 25 lines)
│   │       └── ToastProvider.tsx (4.29 KB, 132 lines)
│   ├── features/
│   │   ├── auth/
│   │   │   ├── components/
│   │   │   │   ├── AuthError.tsx (584.00 B, 16 lines)
│   │   │   │   ├── AuthFooter.tsx (941.00 B, 25 lines)
│   │   │   │   ├── ForgotPasswordForm.tsx (3.72 KB, 110 lines)
│   │   │   │   ├── GoogleSignInButton.tsx (1.38 KB, 41 lines)
│   │   │   │   ├── ResetConfirmation.tsx (3.18 KB, 89 lines)
│   │   │   │   ├── SignInForm.tsx (5.17 KB, 151 lines)
│   │   │   │   └── SignUpForm.tsx (5.60 KB, 177 lines)
│   │   │   ├── hooks/
│   │   │   │   ├── useAuthForm.ts (6.44 KB, 217 lines)
│   │   │   │   └── useAuthRedirect.ts (659.00 B, 25 lines)
│   │   │   ├── schemas/
│   │   │   │   └── authSchemas.ts (3.70 KB, 119 lines)
│   │   │   └── services/
│   │   │       ├── authContextCopy.ts (2.61 KB, 100 lines)
│   │   │       └── authErrors.ts (1.95 KB, 45 lines)
│   │   ├── onboarding/
│   │   │   ├── data/
│   │   │   │   ├── careerRoles.ts (5.40 KB, 149 lines)
│   │   │   │   ├── careerStages.ts (2.69 KB, 87 lines)
│   │   │   │   ├── institutions.ts (3.98 KB, 70 lines)
│   │   │   │   ├── sectionRules.ts (4.95 KB, 118 lines)
│   │   │   │   └── skills.ts (14.33 KB, 339 lines)
│   │   │   ├── hooks/
│   │   │   │   ├── useOnboardingDraft.ts (13.85 KB, 484 lines)
│   │   │   │   ├── useOnboardingProgress.ts (1.88 KB, 58 lines)
│   │   │   │   └── useResumePreview.ts (705.00 B, 25 lines)
│   │   │   ├── schemas/
│   │   │   │   └── onboardingSchema.ts (5.48 KB, 220 lines)
│   │   │   └── services/
│   │   │       ├── careerProfileMerge.ts (2.56 KB, 87 lines)
│   │   │       ├── onboardingAI.ts (3.04 KB, 102 lines)
│   │   │       ├── onboardingMapper.ts (15.54 KB, 471 lines)
│   │   │       ├── onboardingPersistence.ts (3.33 KB, 133 lines)
│   │   │       ├── onboardingValidation.ts (11.77 KB, 393 lines)
│   │   │       └── textDiff.ts (3.79 KB, 162 lines)
│   │   └── tailoring/
│   │       ├── components/
│   │       │   ├── BeforeAfterComparison.tsx (29.99 KB, 774 lines)
│   │       │   ├── FollowUpQuestionStep.tsx (14.04 KB, 319 lines)
│   │       │   └── JobEligibilityPanel.tsx (17.53 KB, 434 lines)
│   │       ├── services/
│   │       │   ├── evidenceBuilder.ts (6.45 KB, 199 lines)
│   │       │   ├── evidenceMatcher.ts (40.60 KB, 1076 lines)
│   │       │   ├── experienceEngine.ts (11.76 KB, 365 lines)
│   │       │   ├── factualValidator.ts (5.61 KB, 159 lines)
│   │       │   ├── jobIntelligence.ts (25.38 KB, 763 lines)
│   │       │   ├── meaningfulChange.ts (6.37 KB, 198 lines)
│   │       │   ├── questionEngine.ts (7.52 KB, 227 lines)
│   │       │   ├── skillAndBudgetOptimizer.ts (14.23 KB, 424 lines)
│   │       │   ├── skillRelations.ts (4.76 KB, 68 lines)
│   │       │   └── tailoringEngine.ts (24.14 KB, 691 lines)
│   │       ├── diagnostics.ts (2.05 KB, 50 lines)
│   │       └── schemas.ts (15.73 KB, 454 lines)
│   ├── hooks/
│   │   ├── useDialogA11y.ts (2.95 KB, 95 lines)
│   │   ├── usePreviewFullscreen.ts (2.49 KB, 83 lines)
│   │   ├── usePreviewZoom.ts (3.56 KB, 120 lines)
│   │   └── useResponsivePreview.ts (1.09 KB, 41 lines)
│   ├── lib/
│   │   ├── ai/
│   │   │   ├── gemini-schemas.ts (8.77 KB, 302 lines)
│   │   │   ├── grounding.ts (12.16 KB, 574 lines)
│   │   │   ├── index.ts (378.00 B, 17 lines)
│   │   │   ├── prompts.ts (8.48 KB, 180 lines)
│   │   │   ├── proposals.ts (4.45 KB, 58 lines)
│   │   │   ├── provider.ts (6.97 KB, 233 lines)
│   │   │   ├── schemas.ts (24.58 KB, 681 lines)
│   │   │   ├── verify-import.ts (3.01 KB, 65 lines)
│   │   │   └── verify-tailoring.ts (12.53 KB, 413 lines)
│   │   ├── api/
│   │   │   ├── body.ts (1.17 KB, 41 lines)
│   │   │   ├── client.ts (16.47 KB, 620 lines)
│   │   │   └── helpers.ts (836.00 B, 23 lines)
│   │   ├── auth/
│   │   │   ├── lifecycle.ts (713.00 B, 19 lines)
│   │   │   ├── onboarding-status.ts (2.42 KB, 74 lines)
│   │   │   ├── one-tap.ts (5.78 KB, 212 lines)
│   │   │   ├── resolve-post-auth-client.ts (2.05 KB, 76 lines)
│   │   │   ├── return-path.ts (9.29 KB, 328 lines)
│   │   │   ├── session-hint.ts (1.20 KB, 40 lines)
│   │   │   └── verify.ts (5.70 KB, 199 lines)
│   │   ├── config/
│   │   │   ├── env.ts (1.65 KB, 55 lines)
│   │   │   └── site.ts (2.03 KB, 62 lines)
│   │   ├── content/
│   │   │   ├── case-studies.ts (10.97 KB, 188 lines)
│   │   │   ├── guides.ts (28.29 KB, 460 lines)
│   │   │   └── public-facts.ts (7.04 KB, 107 lines)
│   │   ├── firebase/
│   │   │   ├── admin.ts (2.70 KB, 86 lines)
│   │   │   ├── client.ts (7.45 KB, 245 lines)
│   │   │   ├── config.ts (3.18 KB, 83 lines)
│   │   │   └── index.ts (398.00 B, 20 lines)
│   │   ├── master-bank/
│   │   │   ├── autosave-queue.ts (838.00 B, 33 lines)
│   │   │   ├── events.ts (1.21 KB, 39 lines)
│   │   │   └── persist.ts (5.59 KB, 178 lines)
│   │   ├── pdf/
│   │   │   ├── extract-text.ts (4.57 KB, 158 lines)
│   │   │   └── inspect-pdf.ts (6.68 KB, 215 lines)
│   │   ├── perf/
│   │   │   ├── server-timing.ts (2.28 KB, 81 lines)
│   │   │   └── user-timing.ts (2.03 KB, 54 lines)
│   │   ├── query/
│   │   │   ├── cache-sync.ts (4.49 KB, 132 lines)
│   │   │   ├── query-client.ts (1.54 KB, 57 lines)
│   │   │   └── query-keys.ts (799.00 B, 15 lines)
│   │   ├── resume/
│   │   │   ├── analysis-engine.ts (52.50 KB, 1525 lines)
│   │   │   ├── analysis.ts (9.16 KB, 248 lines)
│   │   │   ├── auto-fit.ts (35.83 KB, 1157 lines)
│   │   │   ├── base-resume.ts (4.26 KB, 134 lines)
│   │   │   ├── dashboard-filter.ts (520.00 B, 12 lines)
│   │   │   ├── document.ts (4.05 KB, 98 lines)
│   │   │   ├── docx-archive.ts (2.14 KB, 60 lines)
│   │   │   ├── draft-controller.ts (810.00 B, 35 lines)
│   │   │   ├── export-docx.ts (15.96 KB, 644 lines)
│   │   │   ├── export-pdf.ts (3.85 KB, 135 lines)
│   │   │   ├── extract-text.ts (7.23 KB, 246 lines)
│   │   │   ├── ingest-handler.ts (7.69 KB, 255 lines)
│   │   │   ├── links.ts (1.57 KB, 51 lines)
│   │   │   ├── local-drafts.ts (5.26 KB, 221 lines)
│   │   │   ├── pagination.ts (12.82 KB, 408 lines)
│   │   │   ├── pdf-validator.ts (24.20 KB, 718 lines)
│   │   │   ├── preview-preset.ts (2.67 KB, 97 lines)
│   │   │   ├── publication.ts (4.80 KB, 109 lines)
│   │   │   └── spacing-preference.ts (6.14 KB, 196 lines)
│   │   ├── security/
│   │   │   └── quota.ts (1.63 KB, 48 lines)
│   │   ├── seo/
│   │   │   └── schema.ts (4.70 KB, 176 lines)
│   │   ├── supabase/
│   │   │   ├── index.ts (43.00 B, 1 lines)
│   │   │   ├── server.ts (4.42 KB, 152 lines)
│   │   │   └── spacing-fallback.ts (2.07 KB, 64 lines)
│   │   ├── motion.ts (984.00 B, 50 lines)
│   │   ├── sample-resume.ts (2.14 KB, 39 lines)
│   │   ├── theme.ts (745.00 B, 10 lines)
│   │   └── uuid.ts (893.00 B, 21 lines)
│   ├── types/
│   │   └── resume.ts (13.70 KB, 472 lines)
│   └── proxy.ts (1.44 KB, 52 lines)
├── supabase/
│   └── migrations/
│       ├── 001_initial_schema.sql (8.61 KB, 224 lines)
│       ├── 002_auto_spacing_mode.sql (827.00 B, 30 lines)
│       ├── 003_request_security.sql (2.60 KB, 72 lines)
│       ├── 004_resume_documents.sql (1.72 KB, 44 lines)
│       ├── 005_resume_publications.sql (853.00 B, 19 lines)
│       ├── 006_account_lifecycle.sql (5.01 KB, 115 lines)
│       ├── 007_career_profile_transactions.sql (3.83 KB, 79 lines)
│       ├── 008_profile_social_links.sql (6.98 KB, 143 lines)
│       ├── 009_onboarding_state.sql (173.00 B, 7 lines)
│       └── 010_performance_indexes.sql (821.00 B, 20 lines)
├── tests/
│   ├── e2e/
│   │   ├── auth-redesign.spec.ts (18.16 KB, 485 lines)
│   │   ├── dashboard-layout.spec.ts (19.46 KB, 516 lines)
│   │   ├── help-redesign.spec.ts (14.61 KB, 400 lines)
│   │   ├── merged-published-resumes.spec.ts (29.76 KB, 784 lines)
│   │   ├── pdf-export.spec.ts (37.11 KB, 1076 lines)
│   │   ├── performance-caching.spec.ts (21.48 KB, 622 lines)
│   │   ├── preview-redesign.spec.ts (12.80 KB, 260 lines)
│   │   ├── profile-redesign.spec.ts (25.45 KB, 625 lines)
│   │   ├── public-trust-seo.spec.ts (10.95 KB, 260 lines)
│   │   ├── settings-redesign.spec.ts (17.81 KB, 501 lines)
│   │   ├── tailoring-engine.spec.ts (28.71 KB, 765 lines)
│   │   ├── v1-onboarding.spec.ts (35.55 KB, 884 lines)
│   │   ├── v1-stabilization.spec.ts (33.73 KB, 855 lines)
│   │   └── workspace.spec.ts (17.60 KB, 304 lines)
│   ├── fixtures/
│   │   └── resumes.ts (19.10 KB, 604 lines)
│   ├── local/
│   │   ├── start.sh (3.63 KB, 83 lines)
│   │   └── supabase-gateway.mjs (764.00 B, 24 lines)
│   ├── audit-defensive-repairs.test.ts (22.10 KB, 615 lines)
│   ├── auth-redesign.test.ts (10.33 KB, 259 lines)
│   ├── dashboard-polish.test.ts (8.61 KB, 240 lines)
│   ├── editor-refactor.test.ts (8.79 KB, 244 lines)
│   ├── header-navigation.test.ts (8.96 KB, 225 lines)
│   ├── help-redesign.test.ts (9.84 KB, 255 lines)
│   ├── ingestion.test.ts (20.46 KB, 559 lines)
│   ├── logo-animation.test.ts (3.28 KB, 75 lines)
│   ├── onboarding-auth-flow.test.ts (8.53 KB, 241 lines)
│   ├── one-tap.test.ts (2.65 KB, 64 lines)
│   ├── pdf-pagination-regression.test.ts (6.69 KB, 197 lines)
│   ├── performance-architecture.test.ts (8.60 KB, 221 lines)
│   ├── performance-profile-select.test.ts (1.95 KB, 69 lines)
│   ├── performance-v2-optimization.test.ts (12.20 KB, 344 lines)
│   ├── phase2.test.ts (23.62 KB, 655 lines)
│   ├── portfolio-template.test.ts (9.48 KB, 298 lines)
│   ├── preview-redesign.test.ts (11.48 KB, 343 lines)
│   ├── production-upgrade.test.ts (5.01 KB, 94 lines)
│   ├── profile-redesign.test.ts (12.94 KB, 357 lines)
│   ├── provider.test.ts (2.47 KB, 57 lines)
│   ├── public-trust-seo.test.ts (6.89 KB, 163 lines)
│   ├── resumes-draft-hook.test.ts (2.29 KB, 74 lines)
│   ├── security-and-health.test.ts (15.21 KB, 412 lines)
│   ├── settings-redesign.test.ts (14.07 KB, 388 lines)
│   ├── smart-auto-fit.test.ts (15.88 KB, 421 lines)
│   ├── tailoring-matrix-25.test.ts (34.23 KB, 975 lines)
│   ├── tailoring-reproduction.test.ts (14.04 KB, 408 lines)
│   ├── templates-and-export.test.ts (14.55 KB, 406 lines)
│   ├── v1-onboarding-integration.test.ts (17.26 KB, 509 lines)
│   ├── v1-onboarding-unit.test.ts (15.39 KB, 422 lines)
│   └── v1-stabilization-20.test.ts (18.05 KB, 498 lines)
├── .gitignore (482.00 B)
├── .vercelignore (314.00 B)
├── eslint.config.mjs (366.00 B, 16 lines)
├── HEADER_NAVIGATION_UPGRADE_REPORT.md (15.87 KB)
├── New Text Document.txt (14.89 KB)
├── next-env.d.ts (295.00 B, 7 lines)
├── next.config.ts (2.99 KB, 96 lines)
├── package-lock.json (384.61 KB)
├── package.json (1.35 KB)
├── PERFORMANCE.md (11.85 KB)
├── PERFORMANCE_AUDIT.md (8.41 KB)
├── playwright.config.ts (421.00 B, 14 lines)
├── postcss.config.mjs (94.00 B, 7 lines)
├── PRODUCT_UPGRADE_REPORT.md (10.50 KB)
├── README.md (2.77 KB)
├── SMART_AUTO_FIT_REPORT.md (11.04 KB)
├── TEMPLATE_ATS_UPGRADE_REPORT.md (19.00 KB)
├── tsconfig.json (670.00 B)
├── tsconfig.tsbuildinfo (266.38 KB)
├── vercel.json (201.00 B)
└── vitest.config.mts (416.00 B, 17 lines)
```