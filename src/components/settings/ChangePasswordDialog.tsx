"use client";

import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { KeyRound, X } from "lucide-react";
import { PasswordInput } from "@/components/settings/PasswordInput";
import {
  getPasswordValidation,
  PasswordRequirements,
} from "@/components/settings/PasswordRequirements";
import { authMessage } from "@/lib/firebase/client";

const RESET_COOLDOWN_SECONDS = 60;

export function ChangePasswordDialog({
  open,
  email,
  busy,
  onClose,
  onSubmit,
  onSendReset,
}: {
  open: boolean;
  email: string;
  busy: boolean;
  onClose: () => void;
  onSubmit: (currentPassword: string, newPassword: string) => Promise<void>;
  onSendReset: (email: string) => Promise<void>;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const headingId = useId();
  const requirementsId = useId();
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [resetBusy, setResetBusy] = useState(false);
  const [resetCooldown, setResetCooldown] = useState(0);
  const [resetNotice, setResetNotice] = useState("");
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

  useEffect(() => {
    if (resetCooldown <= 0) return;
    const timer = window.setInterval(() => {
      setResetCooldown((seconds) => (seconds <= 1 ? 0 : seconds - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [resetCooldown]);

  const validation = getPasswordValidation(
    newPassword,
    confirmPassword,
    currentPassword
  );

  const handleClose = () => {
    if (busy || resetBusy) return;
    setCurrentPassword("");
    setNewPassword("");
    setConfirmPassword("");
    setResetNotice("");
    setError("");
    onClose();
  };

  const handleForgotPassword = async () => {
    if (!email || resetBusy || resetCooldown > 0) return;
    setError("");
    setResetNotice("");
    setResetBusy(true);
    try {
      await onSendReset(email);
      setResetNotice(`Password reset link sent to ${email}. Check your inbox.`);
      setResetCooldown(RESET_COOLDOWN_SECONDS);
    } catch (err) {
      setError(authMessage(err, "Could not send password reset email."));
    } finally {
      setResetBusy(false);
    }
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");
    setResetNotice("");
    if (!currentPassword) {
      setError("Enter your current password.");
      return;
    }
    if (!validation.meetsMinimum) {
      setError("New password must be at least 8 characters long.");
      return;
    }
    if (!validation.differsFromCurrent) {
      setError("Choose a new password that is different from your current password.");
      return;
    }
    if (!validation.matchesConfirmation) {
      setError("Passwords do not match.");
      return;
    }

    try {
      await onSubmit(currentPassword, newPassword);
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
    } catch (err) {
      setError(authMessage(err, "Could not update password. Try again."));
    }
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={headingId}
      onCancel={(event) => {
        if (busy || resetBusy) {
          event.preventDefault();
          return;
        }
        handleClose();
      }}
      onClick={(event) => {
        if (event.target === dialogRef.current && !busy && !resetBusy) {
          handleClose();
        }
      }}
      className="m-auto w-[min(30rem,calc(100%-2rem))] rounded-3xl border border-border bg-surface p-6 text-ink shadow-xl backdrop:bg-black/50 backdrop:backdrop-blur-[2px] dark:border-white/[0.1]"
    >
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-border/80 bg-canvas text-ink-muted dark:border-white/[0.08] dark:bg-[#0F0F15]">
            <KeyRound aria-hidden="true" className="h-4 w-4" />
          </div>
          <div>
            <h3 id={headingId} className="font-display text-lg font-semibold text-ink">
              Change password
            </h3>
            <p className="text-xs text-ink-muted">
              Confirm your current password before saving a new one.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleClose}
          disabled={busy || resetBusy}
          aria-label="Close dialog"
          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-ink-muted transition-colors hover:bg-canvas hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 disabled:opacity-50 dark:hover:bg-white/[0.06]"
        >
          <X aria-hidden="true" className="h-4 w-4" />
        </button>
      </div>

      <form onSubmit={handleSubmit} className="mt-5 space-y-4">
        <input
          type="email"
          value={email}
          readOnly
          tabIndex={-1}
          autoComplete="username"
          aria-hidden="true"
          className="sr-only"
        />

        <PasswordInput
          name="current-password"
          label="Current password"
          value={currentPassword}
          onChange={setCurrentPassword}
          autoComplete="current-password"
          placeholder="Enter your current password"
          required
          disabled={busy}
          rightSlot={
            email ? (
              <button
                type="button"
                onClick={handleForgotPassword}
                disabled={resetBusy || resetCooldown > 0 || busy}
                className="text-xs font-semibold text-accent transition-colors hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 disabled:cursor-not-allowed disabled:opacity-60 dark:text-emerald-300"
              >
                {resetBusy
                  ? "Sending reset…"
                  : resetCooldown > 0
                    ? `Resend in ${resetCooldown}s`
                    : "Forgot password?"}
              </button>
            ) : null
          }
        />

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
          label="Confirm new password"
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
          currentPassword={currentPassword}
        />

        {resetNotice ? (
          <p
            role="status"
            className="rounded-xl border border-emerald-200 bg-accent-soft px-3.5 py-2.5 text-xs font-medium text-accent dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300"
          >
            {resetNotice}
          </p>
        ) : null}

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
            disabled={busy || resetBusy}
            className="inline-flex min-h-10 items-center justify-center rounded-full border border-border bg-surface px-4 text-xs font-semibold text-ink transition-colors hover:bg-canvas focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 disabled:opacity-50 dark:border-white/[0.12] dark:bg-white/[0.04]"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={busy || !currentPassword || !validation.isValid}
            className="inline-flex min-h-10 items-center justify-center rounded-full bg-primary px-5 text-xs font-semibold text-primary-ink shadow-xs transition-colors hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 disabled:cursor-not-allowed disabled:opacity-55"
          >
            {busy ? "Updating…" : "Update password"}
          </button>
        </div>
      </form>
    </dialog>
  );
}
