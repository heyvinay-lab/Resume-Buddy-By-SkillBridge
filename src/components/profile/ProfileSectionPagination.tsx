"use client";

import { ArrowLeft, ArrowRight } from "lucide-react";
import { getAdjacentProfileSections, type ProfileSectionId } from "./profile-sections";

interface ProfileSectionPaginationProps {
  activeSection: ProfileSectionId;
  onSelectSection: (sectionId: ProfileSectionId) => void;
}

export function ProfileSectionPagination({
  activeSection,
  onSelectSection,
}: ProfileSectionPaginationProps) {
  const { prev, next } = getAdjacentProfileSections(activeSection);
  if (!prev && !next) return null;

  return (
    <nav
      aria-label="Section navigation"
      className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border/80 bg-surface/75 px-4 py-2.5 pb-14 md:pb-2.5 dark:border-white/[0.08] dark:bg-surface/60"
    >
      {prev ? (
        <div className="flex flex-col items-start gap-0.5">
          <span aria-hidden="true" className="px-3 text-[11px] font-medium text-ink-muted">
            Previous section
          </span>
          <button
            type="button"
            onClick={() => onSelectSection(prev.id)}
            className="inline-flex min-h-11 items-center gap-2 rounded-[10px] px-3 py-2 text-sm font-medium text-ink transition-colors duration-150 hover:bg-surface hover:text-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent dark:hover:bg-white/[0.05] dark:hover:text-emerald-300"
          >
            <ArrowLeft aria-hidden="true" className="size-4 shrink-0" />
            <span>{prev.label}</span>
          </button>
        </div>
      ) : (
        <span aria-hidden="true" />
      )}

      {next ? (
        <div className="ml-auto flex flex-col items-end gap-0.5">
          <span aria-hidden="true" className="px-3 text-[11px] font-medium text-ink-muted">
            Next section
          </span>
          <button
            type="button"
            onClick={() => onSelectSection(next.id)}
            className="inline-flex min-h-11 items-center gap-2 rounded-[10px] px-3 py-2 text-sm font-medium text-ink transition-colors duration-150 hover:bg-surface hover:text-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent dark:hover:bg-white/[0.05] dark:hover:text-emerald-300"
          >
            <span>{next.label}</span>
            <ArrowRight aria-hidden="true" className="size-4 shrink-0" />
          </button>
        </div>
      ) : null}
    </nav>
  );
}
