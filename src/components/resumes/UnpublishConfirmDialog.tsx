"use client";

import { AlertTriangle, X } from "lucide-react";
import { useEffect, useRef } from "react";

interface UnpublishConfirmDialogProps {
  open: boolean;
  resumeTitle: string;
  busy?: boolean;
  error?: string | null;
  onCancel: () => void;
  onConfirm: () => void;
}

export function UnpublishConfirmDialog({
  open,
  resumeTitle,
  busy = false,
  error = null,
  onCancel,
  onConfirm,
}: UnpublishConfirmDialogProps) {
  const cancelBtnRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    cancelBtnRef.current?.focus();
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !busy) {
        onCancel();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, busy, onCancel]);

  if (!open) return null;

  return (
    <div
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="unpublish-dialog-title"
      aria-describedby="unpublish-dialog-desc"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
    >
      <div className="w-full max-w-md rounded-2xl border border-border bg-elevated p-5 shadow-xl dark:border-white/[0.12]">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <span className="mt-0.5 inline-flex size-9 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300">
              <AlertTriangle aria-hidden="true" className="size-4" />
            </span>
            <div>
              <h2
                id="unpublish-dialog-title"
                className="font-display text-base font-semibold text-ink"
              >
                Unpublish this resume?
              </h2>
              <p
                id="unpublish-dialog-desc"
                className="mt-1.5 text-xs leading-relaxed text-ink-muted"
              >
                Anyone with this link will no longer be able to open your resume (
                <span className="font-medium text-ink">{resumeTitle}</span>). Your saved
                resume will remain available in My Resumes.
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={busy}
            aria-label="Close unpublish confirmation"
            onClick={onCancel}
            className="inline-flex size-9 shrink-0 items-center justify-center rounded-lg text-ink-muted hover:bg-canvas hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            <X aria-hidden="true" className="size-4" />
          </button>
        </div>

        {error ? (
          <p role="alert" className="mt-3 text-xs font-medium text-rose-700 dark:text-rose-300">
            {error}
          </p>
        ) : null}

        <div className="mt-5 flex justify-end gap-2">
          <button
            ref={cancelBtnRef}
            type="button"
            disabled={busy}
            onClick={onCancel}
            className="inline-flex h-10 items-center rounded-xl border border-border bg-surface px-4 text-xs font-semibold text-ink transition hover:bg-canvas focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent dark:border-white/[0.1]"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={onConfirm}
            className="inline-flex h-10 items-center rounded-xl bg-rose-600 px-4 text-xs font-semibold text-white transition hover:bg-rose-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 disabled:opacity-55"
          >
            {busy ? "Unpublishing…" : "Unpublish"}
          </button>
        </div>
      </div>
    </div>
  );
}
