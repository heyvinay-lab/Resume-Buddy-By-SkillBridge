"use client";

import type { ReactNode } from "react";

interface ProfileSectionHeaderProps {
  headingId: string;
  title: string;
  count?: number;
  subtitle?: string;
  action?: ReactNode;
}

export function ProfileSectionHeader({
  headingId,
  title,
  count,
  subtitle,
  action,
}: ProfileSectionHeaderProps) {
  return (
    <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
      <div className="min-w-0">
        <div className="flex items-center gap-2">
          <h2
            id={headingId}
            tabIndex={-1}
            className="font-display text-xl leading-tight font-semibold tracking-tight text-ink outline-none sm:text-[22px]"
          >
            {title}
          </h2>
          {typeof count === "number" ? (
            <span className="rounded-full bg-canvas px-2 py-0.5 text-xs font-semibold tabular-nums text-ink-muted dark:bg-white/[0.08]">
              {count}
            </span>
          ) : null}
        </div>
        {subtitle ? <p className="mt-1 text-sm text-ink-muted">{subtitle}</p> : null}
      </div>

      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  );
}
