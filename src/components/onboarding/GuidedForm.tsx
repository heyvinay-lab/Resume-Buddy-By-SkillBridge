"use client";

import { OnboardingPreviewPanel } from "@/components/onboarding/OnboardingPreviewPanel";
import { AboutYouSection } from "@/components/onboarding/sections/AboutYouSection";
import { AdditionalDetailsSection } from "@/components/onboarding/sections/AdditionalDetailsSection";
import { EducationSection } from "@/components/onboarding/sections/EducationSection";
import { ProjectsExperienceSection } from "@/components/onboarding/sections/ProjectsExperienceSection";
import { SkillsSection } from "@/components/onboarding/sections/SkillsSection";
import type { SectionGuidance } from "@/features/onboarding/data/sectionRules";
import type { SkillCategoryId } from "@/features/onboarding/data/skills";
import type { UndoAiSnapshot } from "@/features/onboarding/hooks/useOnboardingDraft";
import type {
  BeginnerAssistanceState,
  DraftAdditionalItem,
  DraftEducationItem,
  DraftExperienceItem,
  DraftProjectItem,
  DraftSkillItem,
  ExperienceTrackOption,
  OnboardingDraftState,
} from "@/features/onboarding/schemas/onboardingSchema";
import type { TailoredResumeContent } from "@/types/resume";

interface GuidedFormProps {
  draft: OnboardingDraftState;
  autofilledFromAccount?: boolean;
  currentSectionMeta: SectionGuidance;
  previewContent: TailoredResumeContent;
  isPreviewPending: boolean;
  onRequestFullscreen: () => void;
  onPatchDraft: (patch: Partial<OnboardingDraftState>) => void;
  onPatchPersonal: (patch: Partial<OnboardingDraftState["personalInformation"]>) => void;
  onUpsertEducation: (item: DraftEducationItem) => void;
  onRemoveEducation: (id: string) => void;
  onAddSkill: (skill: DraftSkillItem) => void;
  onUpdateSkillCategory: (id: string, category: SkillCategoryId) => void;
  onRemoveSkill: (id: string) => void;
  onToggleTrack: (track: ExperienceTrackOption) => void;
  onPatchBeginnerAssistance: (patch: Partial<BeginnerAssistanceState>) => void;
  onUpsertProject: (item: DraftProjectItem) => void;
  onRemoveProject: (id: string) => void;
  onUpsertExperience: (item: DraftExperienceItem) => void;
  onRemoveExperience: (id: string) => void;
  onUpsertAdditional: (item: DraftAdditionalItem) => void;
  onRemoveAdditional: (id: string) => void;
  onRequestAiProjectBullets: (
    project: DraftProjectItem,
    originButton?: HTMLElement | null
  ) => void;
  onRequestAiImproveText: (opts: {
    targetKey: string;
    targetLabel: string;
    text: string;
    originButton?: HTMLElement | null;
    onApply: (nextText: string) => void;
  }) => void;
  onRequestAiSummary: (
    mode: "suggest_summary" | "improve_writing",
    originButton?: HTMLElement | null
  ) => void;
  aiLoadingTarget: string | null;
  undoSnapshot: UndoAiSnapshot | null;
  onUndoLastAi: () => void;
}

export function GuidedForm({
  draft,
  autofilledFromAccount = false,
  currentSectionMeta,
  previewContent,
  isPreviewPending,
  onRequestFullscreen,
  onPatchDraft,
  onPatchPersonal,
  onUpsertEducation,
  onRemoveEducation,
  onAddSkill,
  onUpdateSkillCategory,
  onRemoveSkill,
  onToggleTrack,
  onPatchBeginnerAssistance,
  onUpsertProject,
  onRemoveProject,
  onUpsertExperience,
  onRemoveExperience,
  onUpsertAdditional,
  onRemoveAdditional,
  onRequestAiProjectBullets,
  onRequestAiImproveText,
  onRequestAiSummary,
  aiLoadingTarget,
  undoSnapshot,
  onUndoLastAi,
}: GuidedFormProps) {
  const isSparsePreview =
    draft.education.length === 0 &&
    draft.skills.length === 0 &&
    draft.projects.length === 0 &&
    draft.experiences.length === 0 &&
    draft.additionalItems.length === 0 &&
    draft.personalInformation.summary.trim().length === 0;

  return (
    <section
      aria-labelledby="guided-section-heading"
      className="mx-auto flex h-full min-h-0 w-full max-w-[1600px] flex-col"
    >
      {/* Desktop 45% Form / 55% Bounded Live Preview Split Workspace */}
      <div className="grid min-h-0 flex-1 gap-5 lg:grid-cols-[minmax(0,45fr)_minmax(0,55fr)] lg:gap-6">
        {/* LEFT PANE: Active Section Editor (independently scrollable) */}
        <div className="form-panel min-h-0 min-w-0 rounded-[20px] border border-border/90 bg-surface p-4 shadow-xs sm:p-6 lg:overflow-y-auto dark:border-white/[0.09] dark:bg-elevated">
          <div className="mb-5 space-y-1 border-b border-border/75 pb-3.5 dark:border-white/[0.08]">
            <h1
              id="guided-section-heading"
              className="font-display text-[22px] font-bold tracking-tight text-ink sm:text-[26px]"
            >
              {currentSectionMeta.title}
            </h1>
            <p className="text-[13px] text-ink-muted sm:text-sm">
              {currentSectionMeta.subtitle}
            </p>
          </div>

          {draft.currentSection === "about" ? (
            <AboutYouSection
              draft={draft}
              autofilledFromAccount={autofilledFromAccount}
              onPatchPersonal={onPatchPersonal}
              onPatchDraft={onPatchDraft}
            />
          ) : draft.currentSection === "education" ? (
            <EducationSection
              education={draft.education}
              onUpsert={onUpsertEducation}
              onRemove={onRemoveEducation}
            />
          ) : draft.currentSection === "skills" ? (
            <SkillsSection
              skills={draft.skills}
              targetRole={draft.targetRole}
              careerStage={draft.careerStage}
              onAddSkill={onAddSkill}
              onUpdateSkillCategory={onUpdateSkillCategory}
              onRemoveSkill={onRemoveSkill}
            />
          ) : draft.currentSection === "projects-experience" ? (
            <ProjectsExperienceSection
              experienceSelections={draft.experienceSelections}
              beginnerAssistance={draft.beginnerAssistance}
              projects={draft.projects}
              experiences={draft.experiences}
              onToggleTrack={onToggleTrack}
              onPatchBeginnerAssistance={onPatchBeginnerAssistance}
              onUpsertProject={onUpsertProject}
              onRemoveProject={onRemoveProject}
              onUpsertExperience={onUpsertExperience}
              onRemoveExperience={onRemoveExperience}
              onRequestAiProjectBullets={onRequestAiProjectBullets}
              onRequestAiImproveText={onRequestAiImproveText}
              aiLoadingTarget={aiLoadingTarget}
              undoSnapshot={undoSnapshot}
              onUndoLastAi={onUndoLastAi}
            />
          ) : (
            <AdditionalDetailsSection
              draft={draft}
              onPatchPersonal={onPatchPersonal}
              onUpsertAdditional={onUpsertAdditional}
              onRemoveAdditional={onRemoveAdditional}
              onRequestAiSummary={onRequestAiSummary}
              aiLoadingTarget={aiLoadingTarget}
              undoSnapshot={undoSnapshot}
              onUndoLastAi={onUndoLastAi}
            />
          )}
        </div>

        {/* RIGHT PANE: Bounded Fit-Page Desktop Preview */}
        <aside
          aria-label="Live A4 resume preview"
          className="preview-panel hidden min-h-0 min-w-0 lg:flex lg:flex-col"
        >
          <OnboardingPreviewPanel
            templateId={draft.templateId}
            previewContent={previewContent}
            isPreviewPending={isPreviewPending}
            showEmptyPlaceholder={isSparsePreview}
            onRequestFullscreen={onRequestFullscreen}
          />
        </aside>
      </div>
    </section>
  );
}
