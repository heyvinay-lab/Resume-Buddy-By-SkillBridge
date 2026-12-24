"use client";

import { ArrowLeft, CheckCircle2, Loader2 } from "lucide-react";
import { AuthError } from "./AuthError";

interface ResetConfirmationProps {
  sentEmail: string;
  cooldownSeconds: number;
  sending: boolean;
  formError: string | null;
  onResend: () => Promise<void>;
  onChangeEmail: () => void;
  onBackToSignIn: () => void;
}

export function ResetConfirmation({
  sentEmail,
  cooldownSeconds,
  sending,
  formError,
  onResend,
  onChangeEmail,
  onBackToSignIn,
}: ResetConfirmationProps) {
  return (
    <div className="space-y-4">
      <div
        role="status"
        className="flex items-start gap-2.5 rounded-2xl border border-emerald-200 bg-accent-soft/80 px-4 py-3 text-sm text-ink dark:border-emerald-500/30 dark:bg-emerald-500/12"
      >
        <CheckCircle2
          aria-hidden="true"
          className="mt-0.5 h-4 w-4 shrink-0 text-accent dark:text-emerald-300"
        />
        <div className="space-y-0.5 text-xs leading-relaxed">
          <p className="font-semibold text-ink">
            Sent to <span className="break-all">{sentEmail || "your email"}</span>
          </p>
          <p className="text-ink-muted">
            Check your spam or junk folder if you don&apos;t see the message within a minute.
          </p>
        </div>
      </div>

      <AuthError message={formError} />

      <div className="space-y-2">
        <button
          type="button"
          onClick={() => void onResend()}
          disabled={sending || cooldownSeconds > 0}
          className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-border bg-surface px-4 text-sm font-semibold text-ink transition-colors hover:border-accent/45 hover:bg-canvas focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 disabled:cursor-not-allowed disabled:opacity-55 dark:border-white/[0.12] dark:bg-elevated"
        >
          {sending ? (
            <>
              <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" />
              <span>Resending...</span>
            </>
          ) : cooldownSeconds > 0 ? (
            <span>Resend email ({cooldownSeconds}s)</span>
          ) : (
            <span>Resend email</span>
          )}
        </button>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <button
            type="button"
            onClick={onChangeEmail}
            disabled={sending}
            className="inline-flex min-h-10 items-center text-xs font-semibold text-accent underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 dark:text-emerald-300"
          >
            Change email
          </button>

          <button
            type="button"
            onClick={onBackToSignIn}
            disabled={sending}
            className="inline-flex min-h-10 items-center gap-1.5 text-xs font-semibold text-ink-muted transition-colors hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50"
          >
            <ArrowLeft aria-hidden="true" className="h-3.5 w-3.5" />
            <span>Back to sign in</span>
          </button>
        </div>
      </div>
    </div>
  );
}
