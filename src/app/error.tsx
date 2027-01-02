"use client";

import Link from "next/link";
import { useEffect } from "react";
import { RefreshCw } from "lucide-react";

export default function GlobalAppError({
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
    <div className="flex min-h-screen flex-col items-center justify-center bg-canvas px-6 py-20 text-center text-ink">
      <div className="w-full max-w-md rounded-2xl border border-border bg-surface p-7 shadow-sm dark:border-white/[0.1]">
        <p className="font-mono text-xs font-semibold uppercase tracking-[0.14em] text-accent dark:text-emerald-300">
          Temporarily Unavailable
        </p>
        <h1 className="mt-2 font-display text-2xl font-bold tracking-tight text-ink">
          Something interrupted this page
        </h1>
        <p className="mt-2 text-sm leading-6 text-ink-muted">
          Your saved profile and resume records remain safe. Try reloading this view or return home.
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
            href="/"
            className="inline-flex min-h-11 items-center rounded-xl border border-border bg-surface px-5 text-xs font-semibold text-ink transition hover:border-accent/45 hover:text-accent dark:border-white/[0.1] dark:hover:text-emerald-300"
          >
            Back to home
          </Link>
        </div>
      </div>
    </div>
  );
}
