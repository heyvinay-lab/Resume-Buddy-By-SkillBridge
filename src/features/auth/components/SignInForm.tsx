"use client";

import { ArrowRight, Loader2 } from "lucide-react";
import { useId, useState, type FormEvent } from "react";
import { PasswordInput } from "@/components/settings/PasswordInput";
import { AuthError } from "./AuthError";

interface SignInFormProps {
  email: string;
  onEmailChange: (value: string) => void;
  password: string;
  onPasswordChange: (value: string) => void;
  emailError: string | null;
  passwordError: string | null;
  formError: string | null;
  disabled: boolean;
  submitting: boolean;
  onSubmit: () => Promise<void>;
  onForgotPassword: () => void;
  onSwitchToSignUp: () => void;
}

export function SignInForm({
  email,
  onEmailChange,
  password,
  onPasswordChange,
  emailError,
  passwordError,
  formError,
  disabled,
  submitting,
  onSubmit,
  onForgotPassword,
  onSwitchToSignUp,
}: SignInFormProps) {
  const formId = useId();
  const [capsLockOn, setCapsLockOn] = useState(false);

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

      <div className="space-y-1.5">
        <PasswordInput
          id={`${formId}-password`}
          name="password"
          label="Password"
          value={password}
          onChange={onPasswordChange}
          autoComplete="current-password"
          placeholder="Enter your password"
          required
          disabled={disabled}
          errorText={passwordError}
          onCapsLockChange={setCapsLockOn}
          rightSlot={
            <button
              type="button"
              onClick={onForgotPassword}
              disabled={disabled}
              className="inline-flex min-h-11 items-center rounded-md px-1.5 py-2 -my-2 text-xs font-semibold text-accent transition-colors duration-150 hover:text-emerald-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 disabled:cursor-not-allowed disabled:opacity-50 sm:min-h-7 sm:py-1 sm:-my-1 dark:text-emerald-300 dark:hover:text-emerald-200"
            >
              Forgot password?
            </button>
          }
        />
        {capsLockOn ? (
          <p role="status" className="text-xs font-medium text-amber-700 dark:text-amber-300">
            Caps Lock is on.
          </p>
        ) : null}
      </div>

      <AuthError message={formError} />

      <button
        type="submit"
        disabled={disabled}
        aria-busy={submitting}
        className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 py-3 text-[15px] font-semibold text-primary-ink shadow-xs transition-[background-color,transform] duration-150 hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-55"
      >
        {submitting ? (
          <>
            <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" />
            <span>Signing in...</span>
          </>
        ) : (
          <>
            <span>Sign in</span>
            <ArrowRight aria-hidden="true" className="h-4 w-4" />
          </>
        )}
      </button>

      <p className="pt-1 text-center text-sm text-ink-muted">
        Don&apos;t have an account?{" "}
        <button
          type="button"
          onClick={onSwitchToSignUp}
          disabled={disabled}
          className="inline-flex min-h-11 items-center font-semibold text-accent underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 sm:min-h-9 dark:text-emerald-300"
        >
          Create account
        </button>
      </p>
    </form>
  );
}
