"use client";

import Link from "next/link";
import { ArrowRight, Link2 } from "lucide-react";
import { Skeleton } from "@/components/ui/Skeleton";

function formatLinksLabel(count: number | null | undefined, loading: boolean): string {
  if (loading && count === undefined) {
    return "";
  }
  if (count === null || count === undefined) {
    return "View active public resume links and privacy settings.";
  }
  if (count === 0) {
    return "No active published resume links.";
  }
  if (count === 1) {
    return "1 active published resume link.";
  }
  return `${count} active published resume links.`;
}

export function PublishedLinksSettings({
  publishedLinksCount,
  loading = false,
}: {
  publishedLinksCount: number | null | undefined;
  loading?: boolean;
}) {
  return (
    <section
      aria-labelledby="settings-privacy-heading"
      className="rounded-2xl border border-border bg-surface p-5 shadow-2xs sm:p-6 dark:border-white/[0.08]"
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-border/80 bg-canvas text-ink-muted dark:border-white/[0.08] dark:bg-[#0F0F15]">
            <Link2 aria-hidden="true" className="h-4 w-4" />
          </div>
          <div>
            <h2
              id="settings-privacy-heading"
              className="font-display text-base font-semibold text-ink"
            >
              Privacy and published links
            </h2>
            <p className="mt-1 text-sm text-ink-muted">
              Manage public recruiter links, contact visibility, and link revocation.
            </p>
            <div className="mt-1 min-h-5 text-xs font-medium text-ink-muted">
              {loading && publishedLinksCount === undefined ? (
                <Skeleton className="mt-0.5 h-3.5 w-44" />
              ) : publishedLinksCount !== null && publishedLinksCount !== undefined ? (
                <p>{formatLinksLabel(publishedLinksCount, loading)}</p>
              ) : null}
            </div>
          </div>
        </div>

        <Link
          href="/dashboard?filter=published"
          className="inline-flex min-h-10 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-full border border-border bg-surface px-4 text-xs font-semibold text-ink shadow-2xs transition-colors duration-150 hover:border-accent/45 hover:bg-canvas hover:text-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 sm:min-h-9 dark:border-white/[0.12] dark:bg-white/[0.04] dark:hover:text-emerald-300"
        >
          <span>Manage links</span>
          <ArrowRight aria-hidden="true" className="h-3.5 w-3.5" />
        </Link>
      </div>
    </section>
  );
}
