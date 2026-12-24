"use client";

import { useEffect, useId, useRef, useState } from "react";
import { AlertTriangle, X } from "lucide-react";
import { PasswordInput } from "@/components/settings/PasswordInput";
import { GoogleIcon } from "@/components/ui/GoogleIcon";
import { authMessage } from "@/lib/firebase/client";

export function DeleteAccountDialog({
  open,
  hasPassword,
  hasGoogle,
  busy,
  onClose,
  onConfirmDelete,
}: {
  open: boolean;
  hasPassword: boolean;
  hasGoogle: boolean;
  busy: boolean;
  onClose: () => void;
  onConfirmDelete: (password?: string) => Promise<void>;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const headingId = useId();
  const [confirmation, setConfirmation] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open) {
      if (!dialog.open) {
        dialog.showModal();
      }
    } else if (dialog.open) {
      dialog.close();
    }
  }, [open]);

  const handleClose = () => {
    if (busy) return;
    setConfirmation("");
    setPassword("");
    setError("");
    onClose();
  };

  const executeErase = async (usePassword: boolean) => {
    setError("");
    if (confirmation !== "DELETE") {
      setError("Type DELETE in uppercase to confirm.");
      return;
    }
    if (usePassword && !password) {
      setError("Enter your current password to continue.");
      return;
    }
    try {
      await onConfirmDelete(usePassword ? password : undefined);
      setConfirmation("");
      setPassword("");
    } catch (err) {
      setError(authMessage(err, "Could not delete your account. Try again."));
    }
  };

  const confirmedText = confirmation === "DELETE";

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={headingId}
      onCancel={(event) => {
        if (busy) {
          event.preventDefault();
          return;
        }
        handleClose();
      }}
      onClick={(event) => {
        if (event.target === dialogRef.current && !busy) {
          handleClose();
        }
      }}
      className="m-auto w-[min(31rem,calc(100%-2rem))] rounded-3xl border border-border bg-surface p-6 text-ink shadow-xl backdrop:bg-black/50 backdrop:backdrop-blur-[2px] dark:border-white/[0.1]"
    >
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-red-200 bg-red-50 text-red-700 dark:border-red-500/30 dark:bg-red-500/15 dark:text-red-300">
            <AlertTriangle aria-hidden="true" className="h-4 w-4" />
          </div>
          <div>
            <h3 id={headingId} className="font-display text-lg font-semibold text-ink">
              Permanently delete your account?
            </h3>
            <p className="text-xs text-ink-muted">
              This action is permanent and cannot be undone.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleClose}
          disabled={busy}
          aria-label="Close dialog"
          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-ink-muted transition-colors hover:bg-canvas hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 disabled:opacity-50 dark:hover:bg-white/[0.06]"
        >
          <X aria-hidden="true" className="h-4 w-4" />
        </button>
      </div>

      <ul className="mt-4 list-disc space-y-1.5 rounded-xl border border-border/80 bg-canvas py-3 pr-3.5 pl-7 text-xs leading-5 text-ink-muted dark:border-white/[0.08] dark:bg-[#0B0B10]">
        <li>All saved resumes and job-tailored drafts</li>
        <li>Your entire Career Profile master bank</li>
        <li>All active published resume links (revoked immediately)</li>
        <li>Your Resume Buddy sign-in credentials and account access</li>
      </ul>

      <div className="mt-4 space-y-3.5">
        <label className="block space-y-1.5">
          <span className="text-xs font-semibold text-ink sm:text-sm">
            Type DELETE to confirm
          </span>
          <input
            type="text"
            value={confirmation}
            onChange={(event) => setConfirmation(event.target.value)}
            autoComplete="off"
            spellCheck={false}
            placeholder="DELETE"
            disabled={busy}
            className="min-h-11 w-full rounded-xl border border-border bg-surface px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-muted/60 focus:border-red-500 focus:outline-none focus:ring-2 focus:ring-red-500/20 disabled:opacity-60 dark:border-white/[0.12] dark:bg-[#0F0F15]"
          />
        </label>

        {hasPassword ? (
          <PasswordInput
            name="delete-current-password"
            label="Confirm your password"
            value={password}
            onChange={setPassword}
            autoComplete="current-password"
            placeholder="Enter your password"
            disabled={busy}
          />
        ) : null}

        {error ? (
          <p
            role="alert"
            className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300"
          >
            {error}
          </p>
        ) : null}
      </div>

      <div className="mt-5 flex flex-wrap items-center justify-end gap-2.5">
        <button
          type="button"
          onClick={handleClose}
          disabled={busy}
          className="inline-flex min-h-10 items-center justify-center rounded-full border border-border bg-surface px-4 text-xs font-semibold text-ink transition-colors hover:bg-canvas focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 disabled:opacity-50 dark:border-white/[0.12] dark:bg-white/[0.04]"
        >
          Cancel
        </button>

        {hasGoogle ? (
          <button
            type="button"
            disabled={busy || !confirmedText}
            onClick={() => void executeErase(false)}
            className="inline-flex min-h-10 items-center justify-center gap-2 rounded-full border border-red-300 bg-red-50 px-4 text-xs font-semibold text-red-700 transition-colors hover:bg-red-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500/40 disabled:cursor-not-allowed disabled:opacity-50 dark:border-red-500/40 dark:bg-red-500/15 dark:text-red-200 dark:hover:bg-red-500/25"
          >
            <GoogleIcon className="h-3.5 w-3.5 shrink-0" />
            <span>{busy ? "Deleting…" : "Confirm with Google & delete"}</span>
          </button>
        ) : null}

        {hasPassword ? (
          <button
            type="button"
            disabled={busy || !confirmedText || !password}
            onClick={() => void executeErase(true)}
            className="inline-flex min-h-10 items-center justify-center rounded-full bg-red-700 px-4 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-red-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500/40 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {busy ? "Deleting…" : "Delete permanently"}
          </button>
        ) : null}
      </div>
    </dialog>
  );
}
