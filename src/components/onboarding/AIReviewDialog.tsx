"use client";

import {
  AlertCircle,
  ArrowRight,
  Check,
  CheckCircle2,
  Loader2,
  RefreshCw,
  Sparkles,
  X,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import type {
  OnboardingAISuggestionReviewItem,
  OnboardingWritingObjective,
} from "@/features/onboarding/schemas/onboardingSchema";
import {
  areTextsEffectivelyEqual,
  computeWordDiff,
} from "@/features/onboarding/services/textDiff";

const OBJECTIVE_OPTIONS: ReadonlyArray<{
  id: OnboardingWritingObjective;
  label: string;
}> = [
  { id: "improve_clarity", label: "Improve clarity" },
  { id: "make_concise", label: "Make concise" },
  { id: "fix_grammar", label: "Fix grammar" },
  { id: "stronger_verbs", label: "Stronger verbs" },
  { id: "make_professional", label: "Make professional" },
];

export interface AIReviewDialogProps {
  open: boolean;
  targetLabel: string;
  suggestion: OnboardingAISuggestionReviewItem | null;
  loading?: boolean;
  errorMessage?: string | null;
  objective: OnboardingWritingObjective;
  onObjectiveChange: (objective: OnboardingWritingObjective) => void;
  onAccept: (editedText: string, editedBullets?: string[]) => void;
  onRegenerate: (nextObjective?: OnboardingWritingObjective) => void;
  onCancelLoading: () => void;
  onClose: () => void;
}

/**
 * Dedicated desktop dialog / mobile fullscreen review sheet for AI writing assistance.
 * Keeps underlying form scroll & state untouched until the user explicitly accepts changes.
 */
export function AIReviewDialog({
  open,
  targetLabel,
  suggestion,
  loading = false,
  errorMessage = null,
  objective,
  onObjectiveChange,
  onAccept,
  onRegenerate,
  onCancelLoading,
  onClose,
}: AIReviewDialogProps) {
  if (!open) return null;

  return (
    <AIReviewDialogInner
      key={suggestion?.requestId ?? (loading ? "loading" : errorMessage ? "error" : "idle")}
      targetLabel={targetLabel}
      suggestion={suggestion}
      loading={loading}
      errorMessage={errorMessage}
      objective={objective}
      onObjectiveChange={onObjectiveChange}
      onAccept={onAccept}
      onRegenerate={onRegenerate}
      onCancelLoading={onCancelLoading}
      onClose={onClose}
    />
  );
}

function AIReviewDialogInner({
  targetLabel,
  suggestion,
  loading,
  errorMessage,
  objective,
  onObjectiveChange,
  onAccept,
  onRegenerate,
  onCancelLoading,
  onClose,
}: Omit<AIReviewDialogProps, "open">) {
  const isBulletsMode = suggestion?.mode === "project_bullets";
  const initialEditedText = suggestion?.suggestedText ?? "";
  const initialBulletsText = (suggestion?.suggestedBullets ?? []).join("\n");

  const [viewMode, setViewMode] = useState<"suggestion" | "compare">("suggestion");
  const [editedText, setEditedText] = useState(initialEditedText);
  const [editedBulletsText, setEditedBulletsText] = useState(initialBulletsText);
  const closeButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    closeButtonRef.current?.focus();
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        if (loading) {
          onCancelLoading();
        }
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [loading, onCancelLoading, onClose]);

  const activeCandidateText = isBulletsMode ? editedBulletsText : editedText;
  const originalText = suggestion?.originalText ?? "";

  const diffResult = useMemo(
    () => computeWordDiff(originalText, activeCandidateText),
    [originalText, activeCandidateText]
  );

  const isUnchanged = Boolean(
    suggestion &&
      (suggestion.unchanged ||
        (originalText.trim().length > 0 &&
          areTextsEffectivelyEqual(originalText, activeCandidateText)))
  );

  const dialogHeading = suggestion?.mode === "suggest_summary"
    ? `Draft ${targetLabel.toLowerCase()}`
    : `Improve ${targetLabel.toLowerCase()}`;

  const handleCloseAction = () => {
    if (loading) onCancelLoading();
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="ai-review-dialog-title"
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/55 backdrop-blur-xs sm:items-center sm:p-4"
    >
      <div className="flex h-[100dvh] w-full flex-col bg-surface text-ink shadow-2xl sm:h-auto sm:max-h-[85dvh] sm:max-w-[820px] sm:rounded-[20px] sm:border sm:border-border dark:bg-elevated dark:sm:border-white/[0.12]">
        {/* Header */}
        <div className="flex shrink-0 items-start justify-between gap-3 border-b border-border/80 px-4 py-3.5 sm:px-6 sm:py-4 dark:border-white/[0.08]">
          <div className="min-w-0 space-y-0.5">
            <h2
              id="ai-review-dialog-title"
              className="flex items-center gap-2 font-display text-base font-bold text-ink sm:text-lg"
            >
              <Sparkles aria-hidden="true" className="h-4 w-4 shrink-0 text-accent dark:text-emerald-300" />
              <span className="truncate">{dialogHeading}</span>
            </h2>
            <p className="text-xs text-ink-muted sm:text-[13px]">
              Review the suggested changes before applying them.
            </p>
          </div>
          <button
            ref={closeButtonRef}
            type="button"
            onClick={handleCloseAction}
            aria-label="Close AI review dialog"
            className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-ink-muted transition-colors hover:bg-canvas hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50"
          >
            <X aria-hidden="true" className="h-4 w-4" />
          </button>
        </div>

        {/* Single Scrollable Dialog Body */}
        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4 sm:px-6 sm:py-5 space-y-4">
          {loading ? (
            <div className="flex min-h-[200px] flex-col items-center justify-center gap-3 text-center">
              <Loader2 aria-hidden="true" className="h-6 w-6 animate-spin text-accent dark:text-emerald-300" />
              <div className="space-y-1">
                <p className="text-sm font-semibold text-ink">Preparing writing suggestion…</p>
                <p className="text-xs text-ink-muted">
                  Your original wording stays untouched until you accept changes.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  onCancelLoading();
                  onClose();
                }}
                className="inline-flex min-h-11 items-center rounded-xl border border-border bg-surface px-4 text-xs font-semibold text-ink transition-colors hover:border-accent/45 dark:border-white/10"
              >
                Cancel
              </button>
            </div>
          ) : errorMessage ? (
            <div className="space-y-4 rounded-2xl border border-red-200 bg-red-50/90 p-4 text-red-900 dark:border-red-500/30 dark:bg-red-500/12 dark:text-red-200">
              <div className="flex items-start gap-2.5">
                <AlertCircle aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
                <div className="space-y-1">
                  <p className="text-sm font-semibold">Couldn&apos;t load suggestion</p>
                  <p className="text-xs leading-relaxed">{errorMessage}</p>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => onRegenerate(objective)}
                  className="inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-surface px-4 text-xs font-semibold text-ink shadow-2xs transition hover:bg-canvas dark:bg-elevated"
                >
                  <RefreshCw aria-hidden="true" className="h-3.5 w-3.5" />
                  <span>Try again</span>
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="inline-flex min-h-11 items-center rounded-xl px-3 text-xs font-semibold text-ink underline-offset-4 hover:underline"
                >
                  Continue writing manually
                </button>
              </div>
            </div>
          ) : suggestion ? (
            <>
              {/* Writing objective selection (1 objective per request) */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div
                  role="tablist"
                  aria-label="Suggestion view"
                  className="inline-flex rounded-xl border border-border bg-canvas p-1 dark:border-white/[0.1] dark:bg-[#0B0B0F]"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={viewMode === "suggestion"}
                    onClick={() => setViewMode("suggestion")}
                    className={`min-h-9 rounded-lg px-3 text-xs font-semibold transition-colors ${
                      viewMode === "suggestion"
                        ? "bg-surface text-ink shadow-2xs dark:bg-elevated"
                        : "text-ink-muted hover:text-ink"
                    }`}
                  >
                    Suggestion
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={viewMode === "compare"}
                    onClick={() => setViewMode("compare")}
                    className={`min-h-9 rounded-lg px-3 text-xs font-semibold transition-colors ${
                      viewMode === "compare"
                        ? "bg-surface text-ink shadow-2xs dark:bg-elevated"
                        : "text-ink-muted hover:text-ink"
                    }`}
                  >
                    Compare changes
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  <label htmlFor="ai-objective-select" className="text-xs font-medium text-ink-muted">
                    Focus:
                  </label>
                  <select
                    id="ai-objective-select"
                    value={objective}
                    onChange={(e) => {
                      const next = e.target.value as OnboardingWritingObjective;
                      onObjectiveChange(next);
                      onRegenerate(next);
                    }}
                    className="min-h-9 rounded-xl border border-border bg-canvas px-2.5 text-xs font-medium text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 dark:border-white/[0.12] dark:bg-[#0B0B0F]"
                  >
                    {OBJECTIVE_OPTIONS.map((opt) => (
                      <option key={opt.id} value={opt.id}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {isUnchanged ? (
                <div
                  role="status"
                  className="flex items-start gap-2 rounded-xl border border-border bg-canvas/85 px-3.5 py-2.5 text-xs text-ink dark:border-white/[0.1] dark:bg-[#0B0B0F]"
                >
                  <CheckCircle2 aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-accent dark:text-emerald-300" />
                  <span>Your wording is already clear. No changes suggested.</span>
                </div>
              ) : suggestion.rationale ? (
                <p className="text-xs leading-relaxed text-ink-muted sm:text-[13px]">
                  {suggestion.rationale}
                </p>
              ) : null}

              {viewMode === "suggestion" ? (
                <div className="space-y-1.5">
                  <label
                    htmlFor={`ai-edit-${suggestion.requestId}`}
                    className="block text-xs font-semibold text-ink"
                  >
                    Suggested {isBulletsMode ? "bullets (one per line)" : "version"}
                  </label>
                  {isBulletsMode ? (
                    <textarea
                      id={`ai-edit-${suggestion.requestId}`}
                      rows={6}
                      value={editedBulletsText}
                      onChange={(e) => setEditedBulletsText(e.target.value)}
                      className="w-full rounded-xl border border-border bg-canvas px-4 py-3 text-base sm:text-[15px] leading-relaxed text-ink focus-visible:border-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40 dark:border-white/[0.12] dark:bg-[#0B0B0F]"
                    />
                  ) : (
                    <textarea
                      id={`ai-edit-${suggestion.requestId}`}
                      rows={5}
                      value={editedText}
                      onChange={(e) => setEditedText(e.target.value)}
                      className="w-full rounded-xl border border-border bg-canvas px-4 py-3 text-base sm:text-[15px] leading-relaxed text-ink focus-visible:border-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40 dark:border-white/[0.12] dark:bg-[#0B0B0F]"
                    />
                  )}
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center gap-3 text-[11px] font-semibold">
                    <span className="inline-flex items-center gap-1.5 text-ink-muted">
                      <span className="inline-block h-2.5 w-2.5 rounded-xs bg-red-200 dark:bg-red-500/40" />
                      Removed text (strikethrough)
                    </span>
                    <span className="inline-flex items-center gap-1.5 text-accent dark:text-emerald-300">
                      <span className="inline-block h-2.5 w-2.5 rounded-xs bg-emerald-200 dark:bg-emerald-500/40" />
                      Added wording
                    </span>
                  </div>

                  <div className="rounded-2xl border border-border bg-canvas p-4 text-sm sm:text-[15px] leading-relaxed text-ink dark:border-white/[0.1] dark:bg-[#0B0B0F]">
                    {!diffResult.hasMeaningfulChange ? (
                      <p className="text-ink-muted">
                        Your wording is already clear. No text differences found.
                      </p>
                    ) : (
                      <p className="whitespace-pre-wrap">
                        {diffResult.tokens.map((tok, i) => {
                          if (tok.kind === "added") {
                            return (
                              <ins
                                key={i}
                                className="rounded-xs bg-emerald-100 px-0.5 font-medium text-emerald-950 no-underline dark:bg-emerald-500/25 dark:text-emerald-100"
                              >
                                <span className="sr-only">Added: </span>
                                {tok.text}
                              </ins>
                            );
                          }
                          if (tok.kind === "removed") {
                            return (
                              <del
                                key={i}
                                className="rounded-xs bg-red-100/80 px-0.5 text-red-900 line-through dark:bg-red-500/20 dark:text-red-200"
                              >
                                <span className="sr-only">Removed: </span>
                                {tok.text}
                              </del>
                            );
                          }
                          return <span key={i}>{tok.text}</span>;
                        })}
                      </p>
                    )}
                  </div>
                </div>
              )}
            </>
          ) : null}
        </div>

        {/* Sticky Accessible Footer: Tertiary Keep original | Secondary Regenerate | Primary Accept changes */}
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-border/80 bg-surface px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:rounded-b-[20px] sm:px-6 sm:py-4 dark:border-white/[0.08] dark:bg-elevated">
          <button
            type="button"
            onClick={handleCloseAction}
            className="inline-flex min-h-11 items-center rounded-xl px-3 text-xs sm:text-sm font-semibold text-ink-muted transition-colors hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50"
          >
            Keep original
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={loading}
              onClick={() => onRegenerate(objective)}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-border bg-surface px-3.5 text-xs sm:text-sm font-semibold text-ink transition-colors hover:border-accent/45 disabled:opacity-50 dark:border-white/[0.12] dark:bg-[#0B0B0F]"
            >
              <RefreshCw
                aria-hidden="true"
                className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`}
              />
              <span>Regenerate</span>
            </button>

            <button
              type="button"
              disabled={loading || !suggestion || Boolean(errorMessage)}
              onClick={() => {
                if (!suggestion) return;
                if (isBulletsMode) {
                  const lines = editedBulletsText
                    .split("\n")
                    .map((l) => l.replace(/^[•*-]\s*/, "").trim())
                    .filter(Boolean);
                  onAccept(lines.join("\n"), lines);
                } else {
                  onAccept(editedText.trim());
                }
              }}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-primary px-4 sm:px-5 text-xs sm:text-sm font-semibold text-primary-ink shadow-xs transition-colors hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Check aria-hidden="true" className="h-4 w-4" />
              <span>Accept changes</span>
              <ArrowRight aria-hidden="true" className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
