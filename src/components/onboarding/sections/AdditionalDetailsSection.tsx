"use client";

import {
  Award,
  ChevronDown,
  Globe,
  Languages,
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
  type DraftAdditionalItem,
  type OnboardingDraftState,
} from "@/features/onboarding/schemas/onboardingSchema";

interface AdditionalDetailsSectionProps {
  draft: OnboardingDraftState;
  onPatchPersonal: (patch: Partial<OnboardingDraftState["personalInformation"]>) => void;
  onUpsertAdditional: (item: DraftAdditionalItem) => void;
  onRemoveAdditional: (id: string) => void;
  onRequestAiSummary: (
    mode: "suggest_summary" | "improve_writing",
    originButton?: HTMLElement | null
  ) => void;
  aiLoadingTarget: string | null;
  undoSnapshot: UndoAiSnapshot | null;
  onUndoLastAi: () => void;
}

const INPUT_CLASS =
  "min-h-[46px] sm:min-h-[48px] w-full rounded-[12px] border border-border bg-canvas px-3.5 py-2.5 text-base sm:text-[15px] text-ink placeholder:text-ink-muted/65 transition focus-visible:border-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40 dark:border-white/[0.12] dark:bg-[#0B0B0F]";

export function AdditionalDetailsSection({
  draft,
  onPatchPersonal,
  onUpsertAdditional,
  onRemoveAdditional,
  onRequestAiSummary,
  aiLoadingTarget,
  undoSnapshot,
  onUndoLastAi,
}: AdditionalDetailsSectionProps) {
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({
    summary: true,
    links: false,
    credentials: false,
    languages: false,
  });

  const toggleGroup = (key: string) => {
    setOpenGroups((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const p = draft.personalInformation;
  const isSummaryBusy = aiLoadingTarget === "summary";

  const addCredential = (item_type: DraftAdditionalItem["item_type"]) => {
    onUpsertAdditional({
      id: createDraftUuid(),
      item_type,
      title: "",
      subtitle: "",
      yearOrDate: "",
      url: "",
      bullets: [],
    });
    setOpenGroups((prev) => ({ ...prev, credentials: true }));
  };

  return (
    <div className="space-y-3">
      {undoSnapshot && undoSnapshot.targetKey === "summary" ? (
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

      {/* 1. Professional Summary */}
      <div className="overflow-hidden rounded-2xl border border-border bg-canvas/65 dark:border-white/[0.1] dark:bg-[#0B0B0F]">
        <button
          type="button"
          onClick={() => toggleGroup("summary")}
          aria-expanded={openGroups.summary}
          className="flex min-h-12 w-full items-center justify-between gap-2 px-4 py-2.5 text-left text-xs font-bold text-ink"
        >
          <span>Professional summary</span>
          <ChevronDown
            aria-hidden="true"
            className={`h-4 w-4 text-ink-muted transition-transform ${
              openGroups.summary ? "rotate-180" : ""
            }`}
          />
        </button>

        {openGroups.summary ? (
          <div className="space-y-2.5 border-t border-border/70 p-4 dark:border-white/[0.08]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label htmlFor="onb-summary" className="text-xs font-medium text-ink-muted">
                Concise overview of your education, tools, and focus
              </label>
              <button
                type="button"
                disabled={Boolean(aiLoadingTarget)}
                onClick={(e) =>
                  onRequestAiSummary(
                    p.summary.trim() ? "improve_writing" : "suggest_summary",
                    e.currentTarget
                  )
                }
                className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-accent/35 bg-accent-soft/55 px-3 text-xs font-semibold text-accent transition hover:bg-accent-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 disabled:opacity-50 dark:border-emerald-400/35 dark:bg-emerald-500/15 dark:text-emerald-200"
              >
                {isSummaryBusy ? (
                  <Loader2 aria-hidden="true" className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Sparkles aria-hidden="true" className="h-3.5 w-3.5" />
                )}
                <span>Improve with AI</span>
              </button>
            </div>
            <textarea
              id="onb-summary"
              rows={4}
              placeholder="e.g., B.Tech Computer Science student focused on frontend development using React and TypeScript."
              value={p.summary}
              onChange={(e) => onPatchPersonal({ summary: e.target.value })}
              className="w-full rounded-[12px] border border-border bg-surface px-3.5 py-2.5 text-base sm:text-[15px] leading-relaxed text-ink placeholder:text-ink-muted/65 focus-visible:border-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40 dark:border-white/[0.12] dark:bg-elevated"
            />
          </div>
        ) : null}
      </div>

      {/* 2. Profile Links */}
      <div className="overflow-hidden rounded-2xl border border-border bg-canvas/65 dark:border-white/[0.1] dark:bg-[#0B0B0F]">
        <button
          type="button"
          onClick={() => toggleGroup("links")}
          aria-expanded={openGroups.links}
          className="flex min-h-12 w-full items-center justify-between gap-2 px-4 py-2.5 text-left text-xs font-bold text-ink"
        >
          <span className="inline-flex items-center gap-2">
            <Globe aria-hidden="true" className="h-3.5 w-3.5 text-accent dark:text-emerald-300" />
            <span>Profile links</span>
          </span>
          <ChevronDown
            aria-hidden="true"
            className={`h-4 w-4 text-ink-muted transition-transform ${
              openGroups.links ? "rotate-180" : ""
            }`}
          />
        </button>

        {openGroups.links ? (
          <div className="grid gap-3 border-t border-border/70 p-4 sm:grid-cols-2 dark:border-white/[0.08]">
            <div className="space-y-1">
              <label htmlFor="onb-linkedin" className="block text-xs font-semibold text-ink">
                LinkedIn URL
              </label>
              <input
                id="onb-linkedin"
                type="url"
                placeholder="https://linkedin.com/in/..."
                value={p.linkedin_url}
                onChange={(e) => onPatchPersonal({ linkedin_url: e.target.value })}
                className={INPUT_CLASS}
              />
            </div>
            <div className="space-y-1">
              <label htmlFor="onb-github" className="block text-xs font-semibold text-ink">
                GitHub URL
              </label>
              <input
                id="onb-github"
                type="url"
                placeholder="https://github.com/..."
                value={p.github_url}
                onChange={(e) => onPatchPersonal({ github_url: e.target.value })}
                className={INPUT_CLASS}
              />
            </div>
            <div className="space-y-1 sm:col-span-2">
              <label htmlFor="onb-portfolio" className="block text-xs font-semibold text-ink">
                Portfolio URL
              </label>
              <input
                id="onb-portfolio"
                type="url"
                placeholder="https://your-site.dev"
                value={p.portfolio_url}
                onChange={(e) => onPatchPersonal({ portfolio_url: e.target.value })}
                className={INPUT_CLASS}
              />
            </div>
          </div>
        ) : null}
      </div>

      {/* 3. Certifications, Awards, Volunteering & Publications */}
      <div className="overflow-hidden rounded-2xl border border-border bg-canvas/65 dark:border-white/[0.1] dark:bg-[#0B0B0F]">
        <button
          type="button"
          onClick={() => toggleGroup("credentials")}
          aria-expanded={openGroups.credentials}
          className="flex min-h-12 w-full items-center justify-between gap-2 px-4 py-2.5 text-left text-xs font-bold text-ink"
        >
          <span className="inline-flex items-center gap-2">
            <Award aria-hidden="true" className="h-3.5 w-3.5 text-accent dark:text-emerald-300" />
            <span>
              Certifications, awards &amp; publications
              {draft.additionalItems.length > 0 ? ` (${draft.additionalItems.length})` : ""}
            </span>
          </span>
          <ChevronDown
            aria-hidden="true"
            className={`h-4 w-4 text-ink-muted transition-transform ${
              openGroups.credentials ? "rotate-180" : ""
            }`}
          />
        </button>

        {openGroups.credentials ? (
          <div className="space-y-3 border-t border-border/70 p-4 dark:border-white/[0.08]">
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => addCredential("certification")}
                className="inline-flex min-h-10 items-center gap-1 rounded-xl border border-border bg-surface px-3 text-xs font-semibold text-ink hover:border-accent/45 dark:border-white/10 dark:bg-elevated"
              >
                <Plus aria-hidden="true" className="h-3.5 w-3.5" />
                <span>Add certification</span>
              </button>
              <button
                type="button"
                onClick={() => addCredential("achievement")}
                className="inline-flex min-h-10 items-center gap-1 rounded-xl border border-border bg-surface px-3 text-xs font-semibold text-ink hover:border-accent/45 dark:border-white/10 dark:bg-elevated"
              >
                <Plus aria-hidden="true" className="h-3.5 w-3.5" />
                <span>Add award</span>
              </button>
              <button
                type="button"
                onClick={() => addCredential("volunteer")}
                className="inline-flex min-h-10 items-center gap-1 rounded-xl border border-border bg-surface px-3 text-xs font-semibold text-ink hover:border-accent/45 dark:border-white/10 dark:bg-elevated"
              >
                <Plus aria-hidden="true" className="h-3.5 w-3.5" />
                <span>Add volunteering</span>
              </button>
              <button
                type="button"
                onClick={() => addCredential("publication")}
                className="inline-flex min-h-10 items-center gap-1 rounded-xl border border-border bg-surface px-3 text-xs font-semibold text-ink hover:border-accent/45 dark:border-white/10 dark:bg-elevated"
              >
                <Plus aria-hidden="true" className="h-3.5 w-3.5" />
                <span>Add publication</span>
              </button>
            </div>

            {draft.additionalItems.map((item) => (
              <div
                key={item.id}
                className="grid gap-2.5 rounded-xl border border-border bg-surface p-3 sm:grid-cols-[1fr_1fr_96px_auto] dark:border-white/[0.08] dark:bg-elevated"
              >
                <input
                  type="text"
                  aria-label="Title"
                  placeholder={
                    item.item_type === "certification"
                      ? "Certificate name"
                      : item.item_type === "publication"
                        ? "Publication title"
                        : item.item_type === "volunteer"
                          ? "Volunteer role"
                          : "Award or honor"
                  }
                  value={item.title}
                  onChange={(e) => onUpsertAdditional({ ...item, title: e.target.value })}
                  className={INPUT_CLASS}
                />
                <input
                  type="text"
                  aria-label="Issuer or organization"
                  placeholder="Organization / Venue"
                  value={item.subtitle}
                  onChange={(e) => onUpsertAdditional({ ...item, subtitle: e.target.value })}
                  className={INPUT_CLASS}
                />
                <input
                  type="text"
                  aria-label="Year"
                  placeholder="Year"
                  value={item.yearOrDate}
                  onChange={(e) => onUpsertAdditional({ ...item, yearOrDate: e.target.value })}
                  className={INPUT_CLASS}
                />
                <button
                  type="button"
                  aria-label={`Remove ${item.title || item.item_type}`}
                  onClick={() => onRemoveAdditional(item.id)}
                  className="inline-flex h-12 w-12 items-center justify-center rounded-xl border border-border text-ink-muted hover:text-red-700 dark:border-white/10"
                >
                  <Trash2 aria-hidden="true" className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        ) : null}
      </div>

      {/* 4. Languages */}
      <div className="overflow-hidden rounded-2xl border border-border bg-canvas/65 dark:border-white/[0.1] dark:bg-[#0B0B0F]">
        <button
          type="button"
          onClick={() => toggleGroup("languages")}
          aria-expanded={openGroups.languages}
          className="flex min-h-12 w-full items-center justify-between gap-2 px-4 py-2.5 text-left text-xs font-bold text-ink"
        >
          <span className="inline-flex items-center gap-2">
            <Languages aria-hidden="true" className="h-3.5 w-3.5 text-accent dark:text-emerald-300" />
            <span>
              Languages{p.languages.length > 0 ? ` (${p.languages.length})` : ""}
            </span>
          </span>
          <ChevronDown
            aria-hidden="true"
            className={`h-4 w-4 text-ink-muted transition-transform ${
              openGroups.languages ? "rotate-180" : ""
            }`}
          />
        </button>

        {openGroups.languages ? (
          <div className="space-y-2.5 border-t border-border/70 p-4 dark:border-white/[0.08]">
            {p.languages.map((lang, idx) => (
              <div key={idx} className="grid grid-cols-[1fr_1fr_auto] gap-2">
                <input
                  type="text"
                  aria-label={`Language ${idx + 1}`}
                  placeholder="e.g., English"
                  value={lang.name}
                  onChange={(e) => {
                    const next = [...p.languages];
                    next[idx] = { ...lang, name: e.target.value };
                    onPatchPersonal({ languages: next });
                  }}
                  className={INPUT_CLASS}
                />
                <input
                  type="text"
                  aria-label={`Proficiency ${idx + 1}`}
                  placeholder="e.g., Fluent"
                  value={lang.proficiency}
                  onChange={(e) => {
                    const next = [...p.languages];
                    next[idx] = { ...lang, proficiency: e.target.value };
                    onPatchPersonal({ languages: next });
                  }}
                  className={INPUT_CLASS}
                />
                <button
                  type="button"
                  aria-label={`Remove ${lang.name || "language"}`}
                  onClick={() =>
                    onPatchPersonal({
                      languages: p.languages.filter((_, i) => i !== idx),
                    })
                  }
                  className="inline-flex h-12 w-12 items-center justify-center rounded-xl border border-border text-ink-muted hover:text-red-700 dark:border-white/10"
                >
                  <Trash2 aria-hidden="true" className="h-4 w-4" />
                </button>
              </div>
            ))}
            <button
              type="button"
              onClick={() =>
                onPatchPersonal({
                  languages: [...p.languages, { name: "", proficiency: "Fluent" }],
                })
              }
              className="inline-flex min-h-10 items-center gap-1 rounded-xl border border-dashed border-accent/40 bg-accent-soft/45 px-3 text-xs font-semibold text-accent dark:border-emerald-400/35 dark:bg-emerald-500/15 dark:text-emerald-200"
            >
              <Plus aria-hidden="true" className="h-3.5 w-3.5" />
              <span>Add language</span>
            </button>
          </div>
        ) : null}
      </div>
    </div>
  );
}
