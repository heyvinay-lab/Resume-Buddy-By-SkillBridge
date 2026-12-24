"use client";

import { ArrowLeft, ArrowRight, Loader2 } from "lucide-react";
import { useId, type FormEvent } from "react";
import { AuthError } from "./AuthError";

interface ForgotPasswordFormProps {
  email: string;
  onEmailChange: (value: string) => void;
  emailError: string | null;
  formError: string | null;
  disabled: boolean;
  sending: boolean;
  onSubmit: () => Promise<void>;
  onBackToSignIn: () => void;
}

export function ForgotPasswordForm({
  email,
  onEmailChange,
  emailError,
  formError,
  disabled,
  sending,
  onSubmit,
  onBackToSignIn,
}: ForgotPasswordFormProps) {
  const formId = useId();

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void onSubmit();
  };

  return (
    <form method="post" onSubmit={handleSubmit} noValidate className="space-y-4">
      <div className="space-y-1.5">
        <label
          htmlFor={`${formId}-email`}
          className="block text-xs font-semibold text-ink sm:text-[13px]"
        >
          Email address
        </label>
        <input
          id={`${formId}-email`}
          name="email"
          type="email"
          inputMode="email"
          autoComplete="email"
          autoCapitalize="none"
          spellCheck={false}
          required
          disabled={disabled}
          value={email}
          onChange={(e) => onEmailChange(e.target.value)}
          placeholder="you@example.com"
          aria-invalid={emailError ? true : undefined}
          aria-describedby={emailError ? `${formId}-email-error` : undefined}
          className={`min-h-12 w-full rounded-xl border bg-surface px-3.5 py-2.5 text-base text-ink placeholder:text-ink-muted/65 transition-[border-color,box-shadow] duration-150 focus:outline-none focus:ring-2 disabled:cursor-not-allowed disabled:opacity-60 sm:text-[15px] dark:bg-[#0F0F15] ${
            emailError
              ? "border-red-400 focus:border-red-500 focus:ring-red-500/20 dark:border-red-500/60"
              : "border-border focus:border-accent focus:ring-accent/20 dark:border-white/[0.12] dark:focus:border-emerald-400"
          }`}
        />
        {emailError ? (
          <p
            id={`${formId}-email-error`}
            role="alert"
            className="text-xs font-medium text-red-700 dark:text-red-300"
          >
            {emailError}
          </p>
        ) : null}
      </div>

      <AuthError message={formError} />

      <button
        type="submit"
        disabled={disabled}
        aria-busy={sending}
        className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 py-3 text-[15px] font-semibold text-primary-ink shadow-xs transition-[background-color,transform] duration-150 hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-55"
      >
        {sending ? (
          <>
            <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" />
            <span>Sending reset link...</span>
          </>
        ) : (
          <>
            <span>Send reset link</span>
            <ArrowRight aria-hidden="true" className="h-4 w-4" />
          </>
        )}
      </button>

      <div className="flex justify-center pt-1">
        <button
          type="button"
          onClick={onBackToSignIn}
          disabled={disabled}
          className="inline-flex min-h-11 items-center gap-1.5 text-sm font-medium text-ink-muted transition-colors hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 sm:min-h-10"
        >
          <ArrowLeft aria-hidden="true" className="h-3.5 w-3.5" />
          <span>Back to sign in</span>
        </button>
      </div>
    </form>
  );
}
