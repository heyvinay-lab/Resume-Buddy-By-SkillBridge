"use client";

import { Trash2 } from "lucide-react";

export function DeleteAccountSection({
  onOpenDelete,
  disabled = false,
}: {
  onOpenDelete: () => void;
  disabled?: boolean;
}) {
  return (
    <section
      aria-labelledby="settings-danger-heading"
      className="rounded-2xl border border-border bg-surface p-5 shadow-2xs sm:p-6 dark:border-white/[0.08]"
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="max-w-xl">
          <h2
            id="settings-danger-heading"
            className="font-display text-base font-semibold text-ink"
          >
            Delete workspace and account
          </h2>
          <p className="mt-1 text-sm text-ink-muted">
            Permanently remove all saved resumes, Career Profile entries, published links, and account credentials.
          </p>
        </div>

        <button
          type="button"
          disabled={disabled}
          onClick={onOpenDelete}
          className="inline-flex min-h-10 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-full border border-red-300 bg-transparent px-4 text-xs font-semibold text-red-700 transition-colors duration-150 hover:border-red-400 hover:bg-red-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500/40 disabled:cursor-not-allowed disabled:opacity-55 sm:min-h-9 dark:border-red-500/35 dark:text-red-300 dark:hover:bg-red-500/15"
        >
          <Trash2 aria-hidden="true" className="h-3.5 w-3.5" />
          <span>Delete account</span>
        </button>
      </div>
    </section>
  );
}
