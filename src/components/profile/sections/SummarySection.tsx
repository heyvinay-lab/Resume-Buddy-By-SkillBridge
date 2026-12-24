"use client";

import { RotateCcw, Save } from "lucide-react";
import { useEffect, useRef } from "react";
import { ProfileSectionHeader } from "../ProfileSectionHeader";
import type { ProfileDraft } from "../profile-sections";

interface SummarySectionProps {
  draft: ProfileDraft;
  onChange: (updater: (prev: ProfileDraft) => ProfileDraft) => void;
  summaryError: string | null;
  isDirty: boolean;
  isSaving: boolean;
  onSaveNow: () => void;
  onReset: () => void;
}

const MAX_SUMMARY_CHARS = 2500;

export function SummarySection({
  draft,
  onChange,
  summaryError,
  isDirty,
  isSaving,
  onSaveNow,
  onReset,
}: SummarySectionProps) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.max(132, Math.min(el.scrollHeight + 4, 340))}px`;
  }, [draft.summary]);

  const trimmed = draft.summary.trim();
  const charCount = trimmed.length;
  const wordCount = trimmed ? trimmed.split(/\s+/).length : 0;

  return (
    <section
      aria-labelledby="section-summary-heading"
      className="rounded-2xl border border-border/80 bg-surface p-5 shadow-2xs sm:p-6 dark:border-white/[0.08]"
    >
      <ProfileSectionHeader
        headingId="section-summary-heading"
        title="Professional Summary"
        subtitle="Summarize your experience, strengths and career goals."
      />

      <div className="max-w-3xl">
        <label
          htmlFor="profile-summary-input"
          className="mb-1.5 block text-sm font-medium text-ink"
        >
          Baseline Career Summary
        </label>
        <textarea
          ref={textareaRef}
          id="profile-summary-input"
          name="summary"
          rows={5}
          value={draft.summary}
          aria-invalid={Boolean(summaryError)}
          aria-describedby={summaryError ? "profile-summary-error" : "profile-summary-stats"}
          onChange={(e) =>
            onChange((prev) => ({ ...prev, summary: e.target.value }))
          }
          placeholder="Computer Science student focused on full-stack TypeScript products, reliable APIs, and accessible interfaces…"
          className={`w-full resize-none rounded-xl border border-border bg-surface px-4 py-3 text-[15px] leading-relaxed text-ink placeholder:text-ink-muted/60 transition focus-visible:border-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/20 dark:border-white/[0.1] dark:bg-[#0B0B0F] dark:focus-visible:border-emerald-400 ${
            summaryError ? "border-rose-400 focus-visible:border-rose-500" : ""
          }`}
        />

        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs">
          {summaryError ? (
            <p
              id="profile-summary-error"
              role="alert"
              className="font-medium text-rose-700 dark:text-rose-300"
            >
              {summaryError}
            </p>
          ) : (
            <span aria-hidden="true" />
          )}
          <span
            id="profile-summary-stats"
            className={`shrink-0 font-medium tabular-nums ${
              charCount > MAX_SUMMARY_CHARS ? "text-rose-600 dark:text-rose-300" : "text-ink-muted"
            }`}
          >
            {wordCount} {wordCount === 1 ? "word" : "words"} · {charCount.toLocaleString()} /{" "}
            {MAX_SUMMARY_CHARS.toLocaleString()} chars
          </span>
        </div>
      </div>

      {isDirty ? (
        <div className="mt-5 flex max-w-3xl flex-wrap items-center justify-end gap-2.5 border-t border-border/80 pt-4 dark:border-white/[0.08]">
          <button
            type="button"
            disabled={isSaving}
            onClick={onReset}
            className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-border bg-surface px-3.5 text-xs font-semibold text-ink-muted transition hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent dark:border-white/[0.1]"
          >
            <RotateCcw aria-hidden="true" className="size-3.5" />
            <span>Revert</span>
          </button>
          <button
            type="button"
            disabled={isSaving || Boolean(summaryError)}
            onClick={onSaveNow}
            className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-primary px-4 text-xs font-semibold text-primary-ink transition hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent disabled:opacity-55"
          >
            <Save aria-hidden="true" className="size-3.5" />
            <span>{isSaving ? "Saving…" : "Save Summary"}</span>
          </button>
        </div>
      ) : null}
    </section>
  );
}
