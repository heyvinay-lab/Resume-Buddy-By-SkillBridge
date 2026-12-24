"use client";

import {
  Briefcase,
  FolderGit2,
  Loader2,
  Plus,
  RotateCcw,
  Sparkles,
  Trash2,
} from "lucide-react";
import { useState } from "react";
import type { UndoAiSnapshot } from "@/features/onboarding/hooks/useOnboardingDraft";
import {
  createDraftUuid,
  type BeginnerAssistanceState,
  type DraftExperienceItem,
  type DraftProjectItem,
  type ExperienceTrackOption,
} from "@/features/onboarding/schemas/onboardingSchema";

interface ProjectsExperienceSectionProps {
  experienceSelections: ExperienceTrackOption[];
  beginnerAssistance: BeginnerAssistanceState;
  projects: DraftProjectItem[];
  experiences: DraftExperienceItem[];
  onToggleTrack: (track: ExperienceTrackOption) => void;
  onPatchBeginnerAssistance: (patch: Partial<BeginnerAssistanceState>) => void;
  onUpsertProject: (item: DraftProjectItem) => void;
  onRemoveProject: (id: string) => void;
  onUpsertExperience: (item: DraftExperienceItem) => void;
  onRemoveExperience: (id: string) => void;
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
  aiLoadingTarget: string | null;
  undoSnapshot: UndoAiSnapshot | null;
  onUndoLastAi: () => void;
}

const INPUT_CLASS =
  "min-h-[46px] sm:min-h-[48px] w-full rounded-[12px] border border-border bg-canvas px-3.5 py-2.5 text-base sm:text-[15px] text-ink placeholder:text-ink-muted/65 transition focus-visible:border-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40 dark:border-white/[0.12] dark:bg-[#0B0B0F]";

const TRACK_OPTIONS: ReadonlyArray<{
  id: ExperienceTrackOption;
  label: string;
}> = [
  { id: "projects", label: "Projects" },
  { id: "internships", label: "Internships" },
  { id: "jobs", label: "Jobs" },
  { id: "freelance", label: "Freelance" },
  { id: "volunteering", label: "Volunteering" },
  { id: "no_experience", label: "No work experience yet" },
];

function createEmptyProject(prefill?: {
  title?: string;
  builtPrompt?: string;
}): DraftProjectItem {
  return {
    id: createDraftUuid(),
    title: prefill?.title ?? "",
    subtitle: "",
    startDate: "",
    endDate: "",
    isCurrent: false,
    techStack: "",
    builtPrompt: prefill?.builtPrompt ?? "",
    contributionPrompt: "",
    resultPrompt: "",
    liveUrl: "",
    githubUrl: "",
    bullets: [],
  };
}

function createEmptyExperience(
  employmentType: DraftExperienceItem["employmentType"] = "internship"
): DraftExperienceItem {
  return {
    id: createDraftUuid(),
    role: "",
    organization: "",
    location: "",
    startDate: "",
    endDate: "",
    isCurrent: false,
    employmentType,
    bullets: [""],
  };
}

export function ProjectsExperienceSection({
  experienceSelections,
  beginnerAssistance,
  projects,
  experiences,
  onToggleTrack,
  onPatchBeginnerAssistance,
  onUpsertProject,
  onRemoveProject,
  onUpsertExperience,
  onRemoveExperience,
  onRequestAiProjectBullets,
  onRequestAiImproveText,
  aiLoadingTarget,
  undoSnapshot,
  onUndoLastAi,
}: ProjectsExperienceSectionProps) {
  const [showExperienceBlock, setShowExperienceBlock] = useState(
    () =>
      experiences.length > 0 ||
      experienceSelections.some((t) => t === "internships" || t === "jobs" || t === "freelance")
  );

  const hasNoExperienceSelected = experienceSelections.includes("no_experience");

  const handleTurnReflectionIntoProject = () => {
    const title = beginnerAssistance.enjoyedSubjectOrTopic.trim() || "Academic Project";
    const built = beginnerAssistance.proudTaskOrEvent.trim();
    const strength = beginnerAssistance.strengthsToHighlight.trim();
    onUpsertProject(
      createEmptyProject({
        title,
        builtPrompt: [built, strength].filter(Boolean).join(". "),
      })
    );
  };

  return (
    <div className="space-y-5">
      <fieldset className="space-y-2">
        <legend className="text-[13px] font-semibold text-ink">Background</legend>
        <div className="flex flex-wrap gap-1.5">
          {TRACK_OPTIONS.map((option) => {
            const active = experienceSelections.includes(option.id);
            return (
              <button
                key={option.id}
                type="button"
                aria-pressed={active}
                onClick={() => {
                  onToggleTrack(option.id);
                  if (
                    option.id === "internships" ||
                    option.id === "jobs" ||
                    option.id === "freelance"
                  ) {
                    setShowExperienceBlock(true);
                  }
                }}
                className={`inline-flex min-h-10 items-center rounded-full border px-3 py-1.5 text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 ${
                  active
                    ? "border-accent bg-accent-soft text-accent dark:border-emerald-400 dark:bg-emerald-500/20 dark:text-emerald-200"
                    : "border-border bg-canvas/70 text-ink-muted hover:text-ink dark:border-white/[0.12] dark:bg-[#0B0B0F]"
                }`}
              >
                {option.label}
              </button>
            );
          })}
        </div>
      </fieldset>

      {hasNoExperienceSelected ? (
        <div className="space-y-3 rounded-2xl border border-accent/25 bg-accent-soft/35 p-3.5 dark:border-emerald-400/25 dark:bg-emerald-500/10">
          <p className="text-xs font-semibold text-ink">
            Start from a class assignment or club activity
          </p>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <label htmlFor="beg-subject" className="block text-[11px] font-semibold text-ink">
                Topic or assignment
              </label>
              <input
                id="beg-subject"
                type="text"
                placeholder="e.g., Web Development lab"
                value={beginnerAssistance.enjoyedSubjectOrTopic}
                onChange={(e) =>
                  onPatchBeginnerAssistance({ enjoyedSubjectOrTopic: e.target.value })
                }
                className={INPUT_CLASS}
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="beg-proud" className="block text-[11px] font-semibold text-ink">
                What you created or handled
              </label>
              <input
                id="beg-proud"
                type="text"
                placeholder="e.g., Built survey form & sheet tracker"
                value={beginnerAssistance.proudTaskOrEvent}
                onChange={(e) =>
                  onPatchBeginnerAssistance({ proudTaskOrEvent: e.target.value })
                }
                className={INPUT_CLASS}
              />
            </div>
          </div>

          <button
            type="button"
            onClick={handleTurnReflectionIntoProject}
            disabled={
              !beginnerAssistance.enjoyedSubjectOrTopic.trim() &&
              !beginnerAssistance.proudTaskOrEvent.trim()
            }
            className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-primary px-3.5 text-xs font-semibold text-primary-ink shadow-2xs transition hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Plus aria-hidden="true" className="h-3.5 w-3.5" />
            <span>Add as project</span>
          </button>
        </div>
      ) : null}

      {undoSnapshot ? (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs text-emerald-900 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-200"
        >
          <span>Updated {undoSnapshot.label}.</span>
          <button
            type="button"
            onClick={onUndoLastAi}
            className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-emerald-300 bg-white px-2.5 font-semibold text-emerald-900 dark:border-emerald-400/40 dark:bg-[#0B0B0F] dark:text-emerald-200"
          >
            <RotateCcw aria-hidden="true" className="h-3 w-3" />
            <span>Undo</span>
          </button>
        </div>
      ) : null}

      {/* Projects */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <FolderGit2 aria-hidden="true" className="h-4 w-4 text-accent dark:text-emerald-300" />
            <h3 className="font-display text-sm font-bold text-ink">
              Projects {projects.length > 0 ? <span className="font-normal text-ink-muted">({projects.length})</span> : null}
            </h3>
          </div>
          <button
            type="button"
            onClick={() => onUpsertProject(createEmptyProject())}
            className="inline-flex min-h-10 items-center gap-1 rounded-xl bg-primary px-3.5 text-xs font-semibold text-primary-ink shadow-2xs transition hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50"
          >
            <Plus aria-hidden="true" className="h-3.5 w-3.5" />
            <span>Add project</span>
          </button>
        </div>

        {projects.length === 0 ? (
          <div className="flex items-center justify-between gap-3 rounded-2xl border border-dashed border-border bg-canvas/60 px-4 py-3.5 dark:border-white/[0.12] dark:bg-[#0B0B0F]">
            <p className="text-xs text-ink-muted">No projects added yet.</p>
            <button
              type="button"
              onClick={() => onUpsertProject(createEmptyProject())}
              className="inline-flex min-h-10 shrink-0 items-center gap-1 rounded-xl border border-border bg-surface px-3 text-xs font-semibold text-ink hover:border-accent/45 dark:border-white/10 dark:bg-elevated"
            >
              <Plus aria-hidden="true" className="h-3.5 w-3.5 text-accent dark:text-emerald-300" />
              <span>Add project</span>
            </button>
          </div>
        ) : (
          <div className="space-y-3.5">
            {projects.map((proj, idx) => {
              const aiTargetKey = `project:${proj.id}`;
              const hasGuidedNotes = Boolean(
                proj.builtPrompt.trim() ||
                  proj.contributionPrompt.trim() ||
                  proj.bullets.some((b) => b.trim())
              );
              const isAiBusy = aiLoadingTarget === aiTargetKey;

              return (
                <div
                  key={proj.id}
                  className="space-y-3 rounded-2xl border border-border bg-canvas/65 p-3.5 sm:p-4 dark:border-white/[0.1] dark:bg-[#0B0B0F]"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-ink">
                      {proj.title.trim() || `Project #${idx + 1}`}
                    </span>
                    <button
                      type="button"
                      aria-label={`Remove project ${proj.title || idx + 1}`}
                      onClick={() => onRemoveProject(proj.id)}
                      className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-border bg-surface text-ink-muted hover:border-red-300 hover:text-red-700 dark:border-white/10 dark:bg-elevated dark:hover:text-red-300"
                    >
                      <Trash2 aria-hidden="true" className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="space-y-1">
                      <label htmlFor={`proj-title-${proj.id}`} className="block text-xs font-semibold text-ink">
                        Project title
                      </label>
                      <input
                        id={`proj-title-${proj.id}`}
                        type="text"
                        placeholder="e.g., Campus Timetable App"
                        value={proj.title}
                        onChange={(e) => onUpsertProject({ ...proj, title: e.target.value })}
                        className={INPUT_CLASS}
                      />
                    </div>

                    <div className="space-y-1">
                      <label htmlFor={`proj-tech-${proj.id}`} className="block text-xs font-semibold text-ink">
                        Technologies used
                      </label>
                      <input
                        id={`proj-tech-${proj.id}`}
                        type="text"
                        placeholder="e.g., React, TypeScript, Figma"
                        value={proj.techStack}
                        onChange={(e) => onUpsertProject({ ...proj, techStack: e.target.value })}
                        className={INPUT_CLASS}
                      />
                    </div>

                    <div className="space-y-1 sm:col-span-2">
                      <label htmlFor={`proj-built-${proj.id}`} className="block text-xs font-semibold text-ink">
                        What did you build?
                      </label>
                      <input
                        id={`proj-built-${proj.id}`}
                        type="text"
                        placeholder="e.g., Built a web tracker for checking weekly lab schedules"
                        value={proj.builtPrompt}
                        onChange={(e) => onUpsertProject({ ...proj, builtPrompt: e.target.value })}
                        className={INPUT_CLASS}
                      />
                    </div>

                    <div className="space-y-1 sm:col-span-2">
                      <label htmlFor={`proj-contrib-${proj.id}`} className="block text-xs font-semibold text-ink">
                        What did you personally contribute?
                      </label>
                      <input
                        id={`proj-contrib-${proj.id}`}
                        type="text"
                        placeholder="e.g., Designed the weekly grid view and CSV export option"
                        value={proj.contributionPrompt}
                        onChange={(e) =>
                          onUpsertProject({ ...proj, contributionPrompt: e.target.value })
                        }
                        className={INPUT_CLASS}
                      />
                    </div>

                    <div className="space-y-1 sm:col-span-2">
                      <label htmlFor={`proj-result-${proj.id}`} className="block text-xs font-semibold text-ink">
                        What result can you support? <span className="font-normal text-ink-muted">(optional)</span>
                      </label>
                      <input
                        id={`proj-result-${proj.id}`}
                        type="text"
                        placeholder="e.g., Used by 25 classmates during semester lab prep"
                        value={proj.resultPrompt}
                        onChange={(e) => onUpsertProject({ ...proj, resultPrompt: e.target.value })}
                        className={INPUT_CLASS}
                      />
                    </div>

                    <div className="space-y-1">
                      <label htmlFor={`proj-github-${proj.id}`} className="block text-xs font-semibold text-ink">
                        Repository URL <span className="font-normal text-ink-muted">(optional)</span>
                      </label>
                      <input
                        id={`proj-github-${proj.id}`}
                        type="text"
                        placeholder="github.com/you/project"
                        value={proj.githubUrl}
                        onChange={(e) => onUpsertProject({ ...proj, githubUrl: e.target.value })}
                        className={INPUT_CLASS}
                      />
                    </div>

                    <div className="space-y-1">
                      <label htmlFor={`proj-live-${proj.id}`} className="block text-xs font-semibold text-ink">
                        Live URL <span className="font-normal text-ink-muted">(optional)</span>
                      </label>
                      <input
                        id={`proj-live-${proj.id}`}
                        type="text"
                        placeholder="app.example.com"
                        value={proj.liveUrl}
                        onChange={(e) => onUpsertProject({ ...proj, liveUrl: e.target.value })}
                        className={INPUT_CLASS}
                      />
                    </div>

                    {proj.bullets.length > 0 ? (
                      <div className="space-y-1 sm:col-span-2">
                        <label htmlFor={`proj-bullets-${proj.id}`} className="block text-xs font-semibold text-ink">
                          Resume bullets <span className="font-normal text-ink-muted">(one per line)</span>
                        </label>
                        <textarea
                          id={`proj-bullets-${proj.id}`}
                          rows={3}
                          value={proj.bullets.join("\n")}
                          onChange={(e) =>
                            onUpsertProject({
                              ...proj,
                              bullets: e.target.value.split("\n"),
                            })
                          }
                          className="w-full rounded-[12px] border border-border bg-surface px-3.5 py-2.5 text-base sm:text-[15px] leading-relaxed text-ink focus-visible:border-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40 dark:border-white/[0.12] dark:bg-elevated"
                        />
                      </div>
                    ) : null}
                  </div>

                  {/* Single contextual AI trigger (opens dedicated Review Dialog) */}
                  <div className="flex justify-end pt-1">
                    <button
                      type="button"
                      disabled={!hasGuidedNotes || Boolean(aiLoadingTarget)}
                      onClick={(e) => onRequestAiProjectBullets(proj, e.currentTarget)}
                      className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-accent/35 bg-accent-soft/55 px-3.5 text-xs font-semibold text-accent transition hover:bg-accent-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-emerald-400/35 dark:bg-emerald-500/15 dark:text-emerald-200"
                    >
                      {isAiBusy ? (
                        <Loader2 aria-hidden="true" className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Sparkles aria-hidden="true" className="h-3.5 w-3.5" />
                      )}
                      <span>Improve with AI</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Work Experience */}
      <div className="space-y-3 border-t border-border/80 pt-4 dark:border-white/[0.08]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Briefcase aria-hidden="true" className="h-4 w-4 text-accent dark:text-emerald-300" />
            <h3 className="font-display text-sm font-bold text-ink">
              Experience{" "}
              {experiences.length > 0 ? (
                <span className="font-normal text-ink-muted">({experiences.length})</span>
              ) : null}
            </h3>
          </div>
          <button
            type="button"
            onClick={() => {
              setShowExperienceBlock(true);
              onUpsertExperience(createEmptyExperience("internship"));
            }}
            className="inline-flex min-h-10 items-center gap-1 rounded-xl border border-border bg-surface px-3.5 text-xs font-semibold text-ink transition hover:border-accent/45 dark:border-white/10 dark:bg-elevated"
          >
            <Plus aria-hidden="true" className="h-3.5 w-3.5" />
            <span>Add experience</span>
          </button>
        </div>

        {showExperienceBlock && experiences.length > 0 ? (
          <div className="space-y-3.5">
            {experiences.map((exp, idx) => {
              const targetKey = `exp:${exp.id}`;
              const bulletsJoined = exp.bullets.filter((b) => b.trim()).join("\n");
              const isBusy = aiLoadingTarget === targetKey;

              return (
                <div
                  key={exp.id}
                  className="space-y-3 rounded-2xl border border-border bg-canvas/65 p-3.5 sm:p-4 dark:border-white/[0.1] dark:bg-[#0B0B0F]"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-ink">
                      {exp.role.trim() || `Experience #${idx + 1}`}
                    </span>
                    <button
                      type="button"
                      aria-label={`Remove experience ${exp.role || idx + 1}`}
                      onClick={() => onRemoveExperience(exp.id)}
                      className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-border bg-surface text-ink-muted hover:border-red-300 hover:text-red-700 dark:border-white/10 dark:bg-elevated dark:hover:text-red-300"
                    >
                      <Trash2 aria-hidden="true" className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="space-y-1">
                      <label htmlFor={`exp-role-${exp.id}`} className="block text-xs font-semibold text-ink">
                        Role title
                      </label>
                      <input
                        id={`exp-role-${exp.id}`}
                        type="text"
                        placeholder="e.g., Web Development Intern"
                        value={exp.role}
                        onChange={(e) => onUpsertExperience({ ...exp, role: e.target.value })}
                        className={INPUT_CLASS}
                      />
                    </div>

                    <div className="space-y-1">
                      <label htmlFor={`exp-org-${exp.id}`} className="block text-xs font-semibold text-ink">
                        Organization
                      </label>
                      <input
                        id={`exp-org-${exp.id}`}
                        type="text"
                        placeholder="e.g., SkillBridge"
                        value={exp.organization}
                        onChange={(e) =>
                          onUpsertExperience({ ...exp, organization: e.target.value })
                        }
                        className={INPUT_CLASS}
                      />
                    </div>

                    <div className="space-y-1">
                      <label htmlFor={`exp-start-${exp.id}`} className="block text-xs font-semibold text-ink">
                        Start date
                      </label>
                      <input
                        id={`exp-start-${exp.id}`}
                        type="text"
                        placeholder="e.g., May 2025"
                        value={exp.startDate}
                        onChange={(e) => onUpsertExperience({ ...exp, startDate: e.target.value })}
                        className={INPUT_CLASS}
                      />
                    </div>

                    <div className="space-y-1">
                      <label htmlFor={`exp-end-${exp.id}`} className="block text-xs font-semibold text-ink">
                        End date
                      </label>
                      <input
                        id={`exp-end-${exp.id}`}
                        type="text"
                        disabled={exp.isCurrent}
                        placeholder={exp.isCurrent ? "Present" : "e.g., Jul 2025"}
                        value={exp.isCurrent ? "" : exp.endDate}
                        onChange={(e) => onUpsertExperience({ ...exp, endDate: e.target.value })}
                        className={INPUT_CLASS}
                      />
                    </div>

                    <div className="sm:col-span-2">
                      <label className="inline-flex min-h-10 cursor-pointer items-center gap-2 text-xs font-medium text-ink">
                        <input
                          type="checkbox"
                          checked={exp.isCurrent}
                          onChange={(e) => onUpsertExperience({ ...exp, isCurrent: e.target.checked })}
                          className="h-4 w-4 rounded border-border text-accent focus:ring-accent"
                        />
                        <span>Currently active here</span>
                      </label>
                    </div>

                    <div className="space-y-1 sm:col-span-2">
                      <div className="flex items-center justify-between gap-2">
                        <label htmlFor={`exp-bullets-${exp.id}`} className="block text-xs font-semibold text-ink">
                          Responsibilities &amp; work <span className="font-normal text-ink-muted">(one per line)</span>
                        </label>
                        <button
                          type="button"
                          disabled={!bulletsJoined || Boolean(aiLoadingTarget)}
                          onClick={(e) =>
                            onRequestAiImproveText({
                              targetKey,
                              targetLabel: exp.role || "Experience points",
                              text: bulletsJoined,
                              originButton: e.currentTarget,
                              onApply: (nextText) =>
                                onUpsertExperience({
                                  ...exp,
                                  bullets: nextText.split("\n").map((l) => l.trim()).filter(Boolean),
                                }),
                            })
                          }
                          className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-accent/35 bg-accent-soft/55 px-2.5 text-xs font-semibold text-accent transition hover:bg-accent-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-emerald-400/35 dark:bg-emerald-500/15 dark:text-emerald-200"
                        >
                          {isBusy ? (
                            <Loader2 aria-hidden="true" className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <Sparkles aria-hidden="true" className="h-3.5 w-3.5" />
                          )}
                          <span>Improve with AI</span>
                        </button>
                      </div>
                      <textarea
                        id={`exp-bullets-${exp.id}`}
                        rows={3}
                        placeholder="Built responsive onboarding forms&#10;Tested bug fixes with team"
                        value={exp.bullets.join("\n")}
                        onChange={(e) =>
                          onUpsertExperience({
                            ...exp,
                            bullets: e.target.value.split("\n"),
                          })
                        }
                        className="w-full rounded-[12px] border border-border bg-surface px-3.5 py-2.5 text-base sm:text-[15px] leading-relaxed text-ink focus-visible:border-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40 dark:border-white/[0.12] dark:bg-elevated"
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        ) : null}
      </div>
    </div>
  );
}
