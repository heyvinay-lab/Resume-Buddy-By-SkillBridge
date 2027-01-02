"use client";

import Link from "next/link";
import { useEffect } from "react";
import { RefreshCw } from "lucide-react";

export default function WorkspaceError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    void error;
  }, [error]);

  return (
    <div className="flex min-h-[calc(100vh-4rem)] flex-col items-center justify-center bg-canvas px-6 py-16 text-center text-ink">
      <div className="w-full max-w-md rounded-2xl border border-border bg-surface p-7 shadow-sm dark:border-white/[0.1]">
        <p className="font-mono text-xs font-semibold uppercase tracking-[0.14em] text-amber-700 dark:text-amber-300">
          Workspace Recovery
        </p>
        <h1 className="mt-2 font-display text-2xl font-bold tracking-tight text-ink">
          We couldn&apos;t finish loading this workspace
        </h1>
        <p className="mt-2 text-sm leading-6 text-ink-muted">
          If you were editing offline or your session interrupted, unsaved changes are preserved on this device when available.
        </p>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={reset}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-primary px-5 text-xs font-semibold text-primary-ink transition hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            <RefreshCw aria-hidden="true" className="size-3.5" />
            <span>Try again</span>
          </button>
          <Link
            href="/dashboard"
            className="inline-flex min-h-11 items-center rounded-xl border border-border bg-surface px-5 text-xs font-semibold text-ink transition hover:border-accent/45 hover:text-accent dark:border-white/[0.1] dark:hover:text-emerald-300"
          >
            My Resumes
          </Link>
        </div>
      </div>
    </div>
  );
}
