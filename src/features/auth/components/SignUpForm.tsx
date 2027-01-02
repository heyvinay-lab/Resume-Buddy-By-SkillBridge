"use client";

import { ArrowRight, Loader2 } from "lucide-react";
import { useId, useState, type FormEvent } from "react";
import { PasswordInput } from "@/components/settings/PasswordInput";
import {
  MIN_PASSWORD_LENGTH,
  PasswordRequirements,
} from "@/components/settings/PasswordRequirements";
import { AuthError } from "./AuthError";

interface SignUpFormProps {
  email: string;
  onEmailChange: (value: string) => void;
  password: string;
  onPasswordChange: (value: string) => void;
  confirmPassword: string;
  onConfirmPasswordChange: (value: string) => void;
  emailError: string | null;
  passwordError: string | null;
  confirmError: string | null;
  formError: string | null;
  disabled: boolean;
  submitting: boolean;
  onSubmit: () => Promise<void>;
  onSwitchToSignIn: () => void;
}

export function SignUpForm({
  email,
  onEmailChange,
  password,
  onPasswordChange,
  confirmPassword,
  onConfirmPasswordChange,
  emailError,
  passwordError,
  confirmError,
  formError,
  disabled,
  submitting,
  onSubmit,
  onSwitchToSignIn,
}: SignUpFormProps) {
  const formId = useId();
  const [capsLockOn, setCapsLockOn] = useState(false);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void onSubmit();
  };

  const inlineMismatchError =
    confirmError ??
    (confirmPassword.length > 0 && confirmPassword !== password
      ? "Passwords do not match."
      : null);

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

      <PasswordInput
        id={`${formId}-password`}
        name="new-password"
        label="Password"
        value={password}
        onChange={onPasswordChange}
        autoComplete="new-password"
        placeholder={`At least ${MIN_PASSWORD_LENGTH} characters`}
        required
        minLength={MIN_PASSWORD_LENGTH}
        disabled={disabled}
        describedBy={`${formId}-reqs`}
        errorText={passwordError}
        onCapsLockChange={setCapsLockOn}
      />

      <PasswordInput
        id={`${formId}-confirm-password`}
        name="confirm-password"
        label="Confirm password"
        value={confirmPassword}
        onChange={onConfirmPasswordChange}
        autoComplete="new-password"
        placeholder="Re-enter your password"
        required
        disabled={disabled}
        describedBy={`${formId}-reqs`}
        errorText={inlineMismatchError}
        onCapsLockChange={setCapsLockOn}
      />

      {capsLockOn ? (
        <p role="status" className="text-xs font-medium text-amber-700 dark:text-amber-300">
          Caps Lock is on.
        </p>
      ) : null}

      <PasswordRequirements
        id={`${formId}-reqs`}
        newPassword={password}
        confirmPassword={confirmPassword}
      />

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
            <span>Creating account...</span>
          </>
        ) : (
          <>
            <span>Create account</span>
            <ArrowRight aria-hidden="true" className="h-4 w-4" />
          </>
        )}
      </button>

      <p className="pt-1 text-center text-sm text-ink-muted">
        Already have an account?{" "}
        <button
          type="button"
          onClick={onSwitchToSignIn}
          disabled={disabled}
          className="inline-flex min-h-11 items-center font-semibold text-accent underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 sm:min-h-9 dark:text-emerald-300"
        >
          Sign in
        </button>
      </p>
    </form>
  );
}
