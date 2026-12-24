"use client";

import { History, RotateCcw, Trash2 } from "lucide-react";
import { useState } from "react";
import type { OnboardingDraftState } from "@/features/onboarding/schemas/onboardingSchema";

interface DraftRecoveryBannerProps {
  savedDraft: OnboardingDraftState;
  onResume: () => void;
  onDiscard: () => void;
}

export function DraftRecoveryBanner({
  savedDraft,
  onResume,
  onDiscard,
}: DraftRecoveryBannerProps) {
  const [confirmDiscard, setConfirmDiscard] = useState(false);

  const summaryName = savedDraft.personalInformation.full_name.trim() || "your resume";
  const updatedTime = savedDraft.updatedAt
    ? new Date(savedDraft.updatedAt).toLocaleString(undefined, {
        month: "short",
        day: "numeric",
        hour: "numeric",
        minute: "2-digit",
      })
    : "recently";

  return (
    <div
      role="region"
      aria-label="Saved draft available"
      className="mx-auto mb-5 max-w-5xl rounded-2xl border border-accent/30 bg-accent-soft/60 px-4 py-3 text-sm shadow-2xs dark:border-emerald-400/25 dark:bg-emerald-500/10"
    >
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div className="flex items-start gap-2.5">
          <span className="mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-primary/20 text-accent dark:text-emerald-300">
            <History aria-hidden="true" className="h-4 w-4" />
          </span>
          <div>
            <p className="font-semibold text-ink">
              Continue where you left off for {summaryName}?
            </p>
            <p className="text-xs text-ink-muted">
              Saved on this device ({updatedTime}). Resuming keeps all entered sections intact.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onResume}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-primary px-3.5 text-xs font-semibold text-primary-ink shadow-2xs transition hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50"
          >
            <RotateCcw aria-hidden="true" className="h-3.5 w-3.5" />
            <span>Resume Draft</span>
          </button>

          {!confirmDiscard ? (
            <button
              type="button"
              onClick={() => setConfirmDiscard(true)}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-border bg-surface px-3 text-xs font-semibold text-ink-muted transition hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 dark:border-white/10 dark:bg-elevated"
            >
              <Trash2 aria-hidden="true" className="h-3.5 w-3.5" />
              <span>Start Fresh</span>
            </button>
          ) : (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={onDiscard}
                className="inline-flex min-h-10 items-center rounded-xl bg-red-600 px-3 text-xs font-semibold text-white transition hover:bg-red-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-400"
              >
                Confirm Discard
              </button>
              <button
                type="button"
                onClick={() => setConfirmDiscard(false)}
                className="inline-flex min-h-10 items-center rounded-xl border border-border bg-surface px-2.5 text-xs font-semibold text-ink-muted"
              >
                Cancel
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
