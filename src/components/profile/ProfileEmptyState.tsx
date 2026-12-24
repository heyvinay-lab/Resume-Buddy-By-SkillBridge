"use client";

import { Plus } from "lucide-react";

interface ProfileEmptyStateProps {
  title: string;
  hint?: string;
  actionLabel: string;
  onAction: () => void;
}

export function ProfileEmptyState({
  title,
  hint,
  actionLabel,
  onAction,
}: ProfileEmptyStateProps) {
  return (
    <div className="rounded-xl border border-dashed border-border/90 px-5 py-6 text-center dark:border-white/[0.1]">
      <p className="text-sm font-semibold text-ink">{title}</p>
      {hint ? <p className="mt-1 text-xs leading-relaxed text-ink-muted">{hint}</p> : null}
      <button
        type="button"
        onClick={onAction}
        className="mt-3.5 inline-flex h-10 items-center gap-1.5 rounded-xl bg-primary px-4 text-xs font-semibold text-primary-ink shadow-2xs transition hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
      >
        <Plus aria-hidden="true" className="size-3.5" />
        <span>{actionLabel}</span>
      </button>
    </div>
  );
}
