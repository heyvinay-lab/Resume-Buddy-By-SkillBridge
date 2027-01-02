"use client";

import { useState } from "react";
import { CheckCircle2, Loader2, Minimize2, Sparkles } from "lucide-react";
import { DiffStudioPanel } from "@/components/resumes/DiffStudioPanel";
import type { DiffItem, SpacingMode } from "@/types/resume";

export type AssistGoal = "impact" | "concise" | "tailor";
export type AssistScope = "all" | "summary" | "projects";

const GOAL_OPTIONS: ReadonlyArray<{ value: AssistGoal; label: string }> = [
  { value: "impact", label: "Stronger impact" },
  { value: "concise", label: "Cut to 1 page" },
  { value: "tailor", label: "Tailor to JD" },
];

const SCOPE_OPTIONS: ReadonlyArray<{ value: AssistScope; label: string }> = [
  { value: "all", label: "All bullets" },
  { value: "summary", label: "Summary" },
  { value: "projects", label: "Projects" },
];

const PRE_RUN_CHECKS: ReadonlyArray<{ title: string; detail: string }> = [
  {
    title: "Action verbs",
    detail: "Replaces passive phrases with crisp, active delivery verbs.",
  },
  {
    title: "Quantified impact",
    detail: "Highlights existing metrics, tools, and scale grounded in your draft.",
  },
  {
    title: "Conciseness",
    detail: "Cuts filler words and duplicate lines so your resume fits cleanly on Page 1.",
  },
];

interface AiEditsPanelProps {
  diffItems: DiffItem[];
  saved: boolean;
  saving: boolean;
  reviewing: boolean;
  pageCount?: number | null;
  overflowMm?: number | null;
  spacingMode?: SpacingMode;
  onFitToOnePage?: () => void;
  onRunReview: (goal: AssistGoal, scope: AssistScope) => Promise<void> | void;
  onUpdateDiffs: (nextDiffs: DiffItem[]) => Promise<void>;
}

export function AiEditsPanel({
  diffItems,
  saved,
  saving,
  reviewing,
  pageCount,
  overflowMm,
  spacingMode,
  onFitToOnePage,
  onRunReview,
  onUpdateDiffs,
}: AiEditsPanelProps) {
  const [goal, setGoal] = useState<AssistGoal>("impact");
  const [scope, setScope] = useState<AssistScope>("all");
  const isOverflowing = (pageCount ?? 1) >= 2 || (overflowMm ?? 0) > 1;

  return (
    <div className="space-y-4">
      <div className="space-y-3 rounded-2xl border border-border bg-canvas/55 p-3.5 dark:border-white/[0.08] dark:bg-[#0B0B0F]/60">
        <div className="space-y-1.5">
          <span className="block text-[11px] font-semibold uppercase tracking-wide text-ink-muted">
            Goal
          </span>
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="AI review goal">
            {GOAL_OPTIONS.map((option) => {
              const active = goal === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setGoal(option.value)}
                  className={`rounded-full border px-3 py-1 text-xs font-semibold transition ${
                    active
                      ? "border-accent bg-accent-soft text-accent dark:border-emerald-400/50 dark:bg-emerald-500/20 dark:text-emerald-300"
                      : "border-border bg-surface text-ink-muted hover:border-accent/35 hover:text-ink dark:border-white/[0.1]"
                  }`}
                >
                  {option.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-1.5">
          <span className="block text-[11px] font-semibold uppercase tracking-wide text-ink-muted">
            Scope
          </span>
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="AI review scope">
            {SCOPE_OPTIONS.map((option) => {
              const active = scope === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setScope(option.value)}
                  className={`rounded-full border px-3 py-1 text-xs font-semibold transition ${
                    active
                      ? "border-accent bg-accent-soft text-accent dark:border-emerald-400/50 dark:bg-emerald-500/20 dark:text-emerald-300"
                      : "border-border bg-surface text-ink-muted hover:border-accent/35 hover:text-ink dark:border-white/[0.1]"
                  }`}
                >
                  {option.label}
                </button>
              );
            })}
          </div>
        </div>

        {goal === "concise" && isOverflowing ? (
          <div className="space-y-2 rounded-xl border border-amber-300/70 bg-amber-50/75 p-2.5 text-xs dark:border-amber-500/30 dark:bg-amber-500/10">
            <p className="font-medium leading-relaxed text-amber-950 dark:text-amber-200">
              Currently{" "}
              <strong className="font-semibold">
                {pageCount && pageCount >= 2 ? `${pageCount} pages` : `+${Math.round(overflowMm ?? 0)}mm over 1 page`}
              </strong>
              . Suggests shorter bullets &amp; removes duplicate lines to fit Page 1.
            </p>
            {spacingMode !== "compact" && onFitToOnePage ? (
              <button
                type="button"
                onClick={onFitToOnePage}
                className="inline-flex min-h-8 items-center gap-1.5 rounded-lg border border-amber-400/70 bg-white/85 px-2.5 py-1 text-[11px] font-semibold text-amber-900 transition hover:bg-white dark:border-amber-400/35 dark:bg-[#14141B]/80 dark:text-amber-200"
              >
                <Minimize2 aria-hidden="true" className="h-3 w-3" />
                <span>Also switch to Compact Fit spacing</span>
              </button>
            ) : null}
          </div>
        ) : null}

        <div className="space-y-1.5 pt-1">
          <button
            type="button"
            disabled={!saved || reviewing}
            onClick={() => void onRunReview(goal, scope)}
            className="inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-primary-ink shadow-xs transition hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-50"
          >
            {reviewing ? (
              <Loader2 aria-hidden="true" className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Sparkles aria-hidden="true" className="h-3.5 w-3.5" />
            )}
            <span>
              {reviewing
                ? goal === "concise"
                  ? "Finding 1-page cuts…"
                  : "Reviewing your draft…"
                : !saved
                  ? "Saving latest changes…"
                  : goal === "concise"
                    ? "Suggest 1-page cuts"
                    : "Review & suggest edits"}
            </span>
          </button>
          <p className="text-center text-[11px] text-ink-muted">
            Previewed side-by-side—nothing changes until you accept.
          </p>
        </div>
      </div>

      {diffItems.length === 0 ? (
        <div className="space-y-2">
          <p className="px-0.5 text-[11px] font-semibold uppercase tracking-wide text-ink-muted">
            What gets checked
          </p>
          <div className="space-y-2">
            {PRE_RUN_CHECKS.map((item) => (
              <div
                key={item.title}
                className="flex items-start gap-2.5 rounded-xl border border-border bg-canvas/55 px-3 py-2.5 dark:border-white/[0.08] dark:bg-[#0B0B0F]/50"
              >
                <CheckCircle2
                  aria-hidden="true"
                  className="mt-0.5 h-4 w-4 shrink-0 text-accent dark:text-emerald-300"
                />
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-ink">{item.title}</p>
                  <p className="text-[11px] leading-relaxed text-ink-muted">
                    {item.detail}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <DiffStudioPanel
          diffItems={diffItems}
          saving={saving}
          onUpdateDiffs={onUpdateDiffs}
        />
      )}
    </div>
  );
}
