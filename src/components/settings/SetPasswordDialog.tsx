"use client";

import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { LockKeyhole, ShieldCheck, X } from "lucide-react";
import { PasswordInput } from "@/components/settings/PasswordInput";
import {
  getPasswordValidation,
  PasswordRequirements,
} from "@/components/settings/PasswordRequirements";
import { GoogleIcon } from "@/components/ui/GoogleIcon";
import { authMessage } from "@/lib/firebase/client";

export function SetPasswordDialog({
  open,
  email,
  busy,
  onClose,
  onSubmit,
}: {
  open: boolean;
  email: string;
  busy: boolean;
  onClose: () => void;
  onSubmit: (newPassword: string) => Promise<void>;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const headingId = useId();
  const requirementsId = useId();
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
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

  const validation = getPasswordValidation(newPassword, confirmPassword);

  const handleClose = () => {
    if (busy) return;
    setNewPassword("");
    setConfirmPassword("");
    setError("");
    onClose();
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");
    if (!validation.meetsMinimum) {
      setError("Password must be at least 8 characters long.");
      return;
    }
    if (!validation.matchesConfirmation) {
      setError("Passwords do not match.");
      return;
    }
    try {
      await onSubmit(newPassword);
      setNewPassword("");
      setConfirmPassword("");
    } catch (err) {
      setError(authMessage(err, "Could not set password. Try again."));
    }
  };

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
      className="m-auto w-[min(30rem,calc(100%-2rem))] rounded-3xl border border-border bg-surface p-6 text-ink shadow-xl backdrop:bg-black/50 backdrop:backdrop-blur-[2px] dark:border-white/[0.1]"
    >
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-border/80 bg-canvas text-ink-muted dark:border-white/[0.08] dark:bg-[#0F0F15]">
            <LockKeyhole aria-hidden="true" className="h-4 w-4" />
          </div>
          <div>
            <h3 id={headingId} className="font-display text-lg font-semibold text-ink">
              Set account password
            </h3>
            <p className="text-xs text-ink-muted">
              Keep your existing resumes and sign in with email or Google.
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

      <form onSubmit={handleSubmit} className="mt-5 space-y-4">
        <div className="rounded-xl border border-border/80 bg-canvas px-3.5 py-2.5 dark:border-white/[0.08] dark:bg-[#0B0B10]">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
            Verified account email
          </p>
          <div className="mt-0.5 flex items-center gap-2">
            <span className="truncate text-sm font-medium text-ink">{email}</span>
            <ShieldCheck
              aria-hidden="true"
              className="h-3.5 w-3.5 shrink-0 text-accent dark:text-emerald-300"
            />
          </div>
          <input
            type="email"
            value={email}
            readOnly
            tabIndex={-1}
            autoComplete="username"
            aria-hidden="true"
            className="sr-only"
          />
        </div>

        <PasswordInput
          name="new-password"
          label="New password"
          value={newPassword}
          onChange={setNewPassword}
          autoComplete="new-password"
          placeholder="Enter a new password"
          required
          disabled={busy}
          describedBy={requirementsId}
        />

        <PasswordInput
          name="confirm-new-password"
          label="Confirm password"
          value={confirmPassword}
          onChange={setConfirmPassword}
          autoComplete="new-password"
          placeholder="Re-enter your new password"
          required
          disabled={busy}
          describedBy={requirementsId}
        />

        <PasswordRequirements
          id={requirementsId}
          newPassword={newPassword}
          confirmPassword={confirmPassword}
        />

        <p className="text-xs leading-5 text-ink-muted">
          To verify ownership, you will be asked to confirm with Google before saving this password.
        </p>

        {error ? (
          <p
            role="alert"
            className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300"
          >
            {error}
          </p>
        ) : null}

        <div className="flex flex-wrap items-center justify-end gap-2.5 pt-1">
          <button
            type="button"
            onClick={handleClose}
            disabled={busy}
            className="inline-flex min-h-10 items-center justify-center rounded-full border border-border bg-surface px-4 text-xs font-semibold text-ink transition-colors hover:bg-canvas focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 disabled:opacity-50 dark:border-white/[0.12] dark:bg-white/[0.04]"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={busy || !validation.isValid}
            className="inline-flex min-h-10 items-center justify-center gap-2 rounded-full bg-primary px-4 text-xs font-semibold text-primary-ink shadow-xs transition-colors hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 disabled:cursor-not-allowed disabled:opacity-55"
          >
            <GoogleIcon className="h-3.5 w-3.5 shrink-0" />
            <span>{busy ? "Setting password…" : "Confirm with Google & set password"}</span>
          </button>
        </div>
      </form>
    </dialog>
  );
}
