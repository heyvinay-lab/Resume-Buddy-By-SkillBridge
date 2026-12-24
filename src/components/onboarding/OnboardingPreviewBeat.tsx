"use client";

import { CheckCircle2, Eye, Plus, ShieldCheck } from "lucide-react";
import { useMemo, useState, type FormEvent } from "react";
import { OnboardingPreviewPanel } from "@/components/onboarding/OnboardingPreviewPanel";
import type { GuidedSectionId } from "@/features/onboarding/data/sectionRules";
import type { OnboardingDraftState } from "@/features/onboarding/schemas/onboardingSchema";
import { computeCareerProfileMergePlan } from "@/features/onboarding/services/careerProfileMerge";
import { draftToMasterBankItems } from "@/features/onboarding/services/onboardingMapper";
import {
  buildOnboardingChecklist,
  type OnboardingReadinessReport,
} from "@/features/onboarding/services/onboardingValidation";
import type { MasterBankItem, TailoredResumeContent } from "@/types/resume";

interface OnboardingPreviewBeatProps {
  draft: OnboardingDraftState;
  readiness: OnboardingReadinessReport;
  previewContent: TailoredResumeContent;
  existingBankItems: MasterBankItem[];
  onRequestFullscreen: () => void;
  onPatchDraft: (patch: Partial<OnboardingDraftState>) => void;
  onJumpToSection: (section: GuidedSectionId) => void;
  onSubmit: (e: FormEvent) => void;
}

export function OnboardingPreviewBeat({
  draft,
  readiness,
  previewContent,
  existingBankItems,
  onRequestFullscreen,
  onPatchDraft,
  onJumpToSection,
  onSubmit,
}: OnboardingPreviewBeatProps) {
  const [mobileTab, setMobileTab] = useState<"checklist" | "preview">("checklist");

  const mappedItems = useMemo(() => draftToMasterBankItems(draft), [draft]);
  const mergePlan = useMemo(
    () => computeCareerProfileMergePlan(mappedItems, existingBankItems),
    [mappedItems, existingBankItems]
  );

  const checklist = useMemo(
    () => buildOnboardingChecklist(draft, readiness),
    [draft, readiness]
  );

  const defaultTitle = draft.personalInformation.full_name.trim()
    ? `${draft.personalInformation.full_name.trim()} — Resume`
    : "Main Resume (Base)";

  const hasMinimumContent =
    readiness.counts.education > 0 ||
    readiness.counts.skills > 0 ||
    readiness.counts.projects > 0 ||
    readiness.counts.experiences > 0 ||
    readiness.counts.hasSummary ||
    readiness.counts.certifications > 0 ||
    readiness.counts.achievements > 0;

  return (
    <form
      id="onboarding-review-form"
      onSubmit={onSubmit}
      aria-labelledby="review-stage-heading"
      className="mx-auto flex h-full min-h-0 w-full max-w-[1600px] flex-col gap-4"
    >
      {/* Mobile Tab Toggle */}
      <div className="grid shrink-0 grid-cols-2 gap-1.5 rounded-2xl border border-border bg-surface p-1 lg:hidden dark:border-white/[0.1]">
        <button
          type="button"
          onClick={() => setMobileTab("checklist")}
          className={`min-h-10 rounded-xl text-xs font-semibold transition ${
            mobileTab === "checklist"
              ? "bg-primary text-primary-ink shadow-2xs"
              : "text-ink-muted hover:text-ink"
          }`}
        >
          Checklist
        </button>
        <button
          type="button"
          onClick={() => setMobileTab("preview")}
          className={`inline-flex min-h-10 items-center justify-center gap-1.5 rounded-xl text-xs font-semibold transition ${
            mobileTab === "preview"
              ? "bg-primary text-primary-ink shadow-2xs"
              : "text-ink-muted hover:text-ink"
          }`}
        >
          <Eye aria-hidden="true" className="h-3.5 w-3.5" />
          <span>Resume preview</span>
        </button>
      </div>

      {/* Desktop Two-Panel Review Workspace */}
      <div className="grid min-h-0 flex-1 gap-5 lg:grid-cols-[minmax(0,44fr)_minmax(0,56fr)] lg:gap-6">
        {/* LEFT PANE: Compact Actionable Checklist & Ownership Settings */}
        <div
          className={`${
            mobileTab === "checklist" ? "block" : "hidden"
          } form-panel min-h-0 min-w-0 space-y-4 rounded-[20px] border border-border/90 bg-surface p-4 shadow-xs sm:p-6 lg:block lg:overflow-y-auto dark:border-white/[0.09] dark:bg-elevated`}
        >
          <div className="space-y-1 border-b border-border/75 pb-3.5 dark:border-white/[0.08]">
            <h1
              id="review-stage-heading"
              className="font-display text-[22px] font-bold tracking-tight text-ink sm:text-[26px]"
            >
              Review your resume
            </h1>
            <p className="text-[13px] text-ink-muted sm:text-sm">
              Check your sections and confirm how you want to save your details.
            </p>
          </div>

          {/* Minimum Content Guidance when empty */}
          {!hasMinimumContent ? (
            <div className="space-y-2.5 rounded-2xl border border-amber-300/80 bg-amber-50/80 p-4 dark:border-amber-500/30 dark:bg-amber-500/12">
              <p className="text-xs font-semibold text-amber-950 dark:text-amber-200">
                Add at least one section to create your resume.
              </p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => onJumpToSection("education")}
                  className="inline-flex min-h-9 items-center gap-1 rounded-xl border border-amber-400/50 bg-white px-3 text-xs font-semibold text-ink hover:border-accent/50 dark:bg-[#0B0B0F]"
                >
                  <Plus aria-hidden="true" className="h-3.5 w-3.5" />
                  <span>Add education</span>
                </button>
                <button
                  type="button"
                  onClick={() => onJumpToSection("skills")}
                  className="inline-flex min-h-9 items-center gap-1 rounded-xl border border-amber-400/50 bg-white px-3 text-xs font-semibold text-ink hover:border-accent/50 dark:bg-[#0B0B0F]"
                >
                  <Plus aria-hidden="true" className="h-3.5 w-3.5" />
                  <span>Add skills</span>
                </button>
                <button
                  type="button"
                  onClick={() => onJumpToSection("projects-experience")}
                  className="inline-flex min-h-9 items-center gap-1 rounded-xl border border-amber-400/50 bg-white px-3 text-xs font-semibold text-ink hover:border-accent/50 dark:bg-[#0B0B0F]"
                >
                  <Plus aria-hidden="true" className="h-3.5 w-3.5" />
                  <span>Add project</span>
                </button>
              </div>
            </div>
          ) : null}

          {/* Contact blocking validation (only real errors) */}
          {!draft.personalInformation.full_name.trim() ? (
            <div className="flex items-center justify-between gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-900 dark:border-red-500/30 dark:bg-red-500/12 dark:text-red-200">
              <span>Full name is required on your resume.</span>
              <button
                type="button"
                onClick={() => onJumpToSection("about")}
                className="font-semibold underline underline-offset-2"
              >
                Add name
              </button>
            </div>
          ) : null}

          {/* Compact Actionable Checklist */}
          <div className="divide-y divide-border/75 rounded-2xl border border-border/80 bg-canvas/55 dark:divide-white/[0.08] dark:border-white/[0.08] dark:bg-[#0B0B0F]">
            {checklist.map((row) => (
              <div
                key={row.id}
                className="flex items-center justify-between gap-3 px-4 py-3"
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <CheckCircle2
                    aria-hidden="true"
                    className={`h-4 w-4 shrink-0 ${
                      row.hasData
                        ? "text-accent dark:text-emerald-300"
                        : "text-ink-muted/40"
                    }`}
                  />
                  <span className="truncate text-sm font-medium text-ink">
                    {row.label}
                  </span>
                </div>

                <div className="flex shrink-0 items-center gap-3">
                  <span
                    className={`text-xs font-medium ${
                      row.hasData
                        ? "text-ink"
                        : "text-ink-muted"
                    }`}
                  >
                    {row.statusLabel}
                  </span>
                  <button
                    type="button"
                    onClick={() => onJumpToSection(row.section)}
                    className="inline-flex min-h-9 items-center rounded-lg px-2 text-xs font-semibold text-accent hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 dark:text-emerald-300"
                  >
                    {row.hasData ? "Edit" : "Add"}
                  </button>
                </div>
              </div>
            ))}
          </div>

          {/* Resume Title & Career Profile Toggle */}
          <div className="space-y-3.5 pt-1">
            <div className="space-y-1.5">
              <label htmlFor="onb-resume-title" className="block text-[13px] font-semibold text-ink">
                Resume title
              </label>
              <input
                id="onb-resume-title"
                type="text"
                placeholder={defaultTitle}
                value={draft.resumeTitle}
                onChange={(e) => onPatchDraft({ resumeTitle: e.target.value })}
                className="min-h-[46px] sm:min-h-[48px] w-full rounded-[12px] border border-border bg-canvas px-3.5 py-2.5 text-base sm:text-[15px] text-ink placeholder:text-ink-muted/65 focus-visible:border-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40 dark:border-white/[0.12] dark:bg-[#0B0B0F]"
              />
            </div>

            <label className="flex cursor-pointer items-start gap-2.5 rounded-2xl border border-border/80 bg-canvas/65 p-3.5 dark:border-white/[0.08] dark:bg-[#0B0B0F]">
              <input
                type="checkbox"
                checked={draft.syncToCareerProfile}
                onChange={(e) =>
                  onPatchDraft({ syncToCareerProfile: e.target.checked })
                }
                className="mt-0.5 h-4 w-4 shrink-0 rounded border-border text-accent focus:ring-accent"
              />
              <div className="space-y-0.5">
                <span className="flex items-center gap-1.5 text-xs font-semibold text-ink">
                  <ShieldCheck aria-hidden="true" className="h-3.5 w-3.5 text-accent dark:text-emerald-300" />
                  <span>Save &amp; merge details into my reusable Career Profile</span>
                </span>
                <p className="text-[11px] leading-relaxed text-ink-muted">
                  {draft.syncToCareerProfile
                    ? mergePlan.summaryMessage
                    : "Your existing Career Profile will stay unchanged."}
                </p>
              </div>
            </label>
          </div>
        </div>

        {/* RIGHT PANE: Full Live A4 Document Preview */}
        <aside
          aria-label="Final A4 resume preview"
          className={`${
            mobileTab === "preview" ? "flex" : "hidden"
          } preview-panel min-h-0 min-w-0 flex-col lg:flex`}
        >
          <OnboardingPreviewPanel
            templateId={draft.templateId}
            previewContent={previewContent}
            showEmptyPlaceholder={false}
            onRequestFullscreen={onRequestFullscreen}
          />
        </aside>
      </div>
    </form>
  );
}
