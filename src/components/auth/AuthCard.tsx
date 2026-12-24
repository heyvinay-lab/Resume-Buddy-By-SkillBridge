"use client";

import { useCallback, useEffect, useRef, useSyncExternalStore } from "react";
import { useAuth } from "@/components/auth/AuthProvider";
import { GoogleOneTap } from "@/components/auth/GoogleOneTap";
import { AuthFooter } from "@/features/auth/components/AuthFooter";
import { ForgotPasswordForm } from "@/features/auth/components/ForgotPasswordForm";
import { GoogleSignInButton } from "@/features/auth/components/GoogleSignInButton";
import { ResetConfirmation } from "@/features/auth/components/ResetConfirmation";
import { SignInForm } from "@/features/auth/components/SignInForm";
import { SignUpForm } from "@/features/auth/components/SignUpForm";
import { useAuthForm } from "@/features/auth/hooks/useAuthForm";
import type { AuthScreenMode } from "@/features/auth/schemas/authSchemas";
import {
  getAuthContextCopy,
  type AuthSessionReason,
} from "@/features/auth/services/authContextCopy";

const subscribeHydration = () => () => {};

interface AuthCardProps {
  onSuccess?: () => void | Promise<void>;
  compact?: boolean;
  returnTo?: string;
  initialMode?: AuthScreenMode;
  sessionReason?: AuthSessionReason;
  headingLevel?: "h1" | "h2";
}

export function AuthCard({
  onSuccess,
  compact = false,
  returnTo = "/dashboard",
  initialMode = "signin",
  sessionReason = null,
  headingLevel = "h2",
}: AuthCardProps) {
  const {
    isConfigured,
    signInGoogle,
    signInGoogleCredential,
    signInEmail,
    signUpEmail,
    resetPassword,
  } = useAuth();

  const form = useAuthForm({
    initialMode,
    handlers: {
      signInGoogle,
      signInGoogleCredential,
      signInEmail,
      signUpEmail,
      resetPassword,
    },
    onSuccess,
  });

  const headingRef = useRef<HTMLHeadingElement>(null);
  const previousModeRef = useRef<AuthScreenMode>(form.mode);

  // Move keyboard/screen-reader focus smoothly to mode heading only on user-triggered transitions
  useEffect(() => {
    if (previousModeRef.current !== form.mode) {
      previousModeRef.current = form.mode;
      headingRef.current?.focus({ preventScroll: true });
    }
  }, [form.mode]);

  const handleOneTapCredential = useCallback(
    (idToken: string, rawNonce?: string) =>
      form.submitOneTapCredential(idToken, rawNonce),
    [form]
  );

  const copy = getAuthContextCopy({
    returnTo,
    mode: form.mode,
    sessionReason,
  });

  // Native form submission must stay disabled until React can intercept it.
  const hydrated = useSyncExternalStore(subscribeHydration, () => true, () => false);
  const disabled = !hydrated || !isConfigured || form.busyAction !== null;
  const isResetFlow = form.mode === "reset" || form.mode === "reset-sent";
  const HeadingTag = headingLevel;

  return (
    <div className={compact ? "space-y-4" : "w-full"}>
      <GoogleOneTap
        disabled={compact || disabled || isResetFlow}
        onCredential={handleOneTapCredential}
      />

      <div
        className={
          compact
            ? "space-y-4"
            : "w-full rounded-[20px] border border-border/90 bg-surface p-5 shadow-[var(--shadow-card)] sm:p-7 dark:border-white/[0.1] max-[360px]:border-0 max-[360px]:bg-transparent max-[360px]:p-0 max-[360px]:shadow-none"
        }
      >
        {!compact ? (
          <div className="mb-5 space-y-1">
            <HeadingTag
              ref={headingRef}
              tabIndex={-1}
              className="font-display text-[28px] leading-[1.15] font-semibold tracking-tight text-ink outline-none sm:text-[30px]"
            >
              {copy.heading}
            </HeadingTag>
            <p className="text-[14px] leading-relaxed text-ink-muted sm:text-[15px]">
              {copy.description}
            </p>
          </div>
        ) : null}

        {!isConfigured ? (
          <div className="mb-5 rounded-xl border border-amber-300 bg-amber-50 p-3.5 text-xs leading-relaxed text-amber-950 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-200">
            Account sign-in is unavailable in this environment right now.
          </div>
        ) : null}

        {!isResetFlow ? (
          <>
            <GoogleSignInButton
              disabled={disabled}
              busy={form.busyAction === "google"}
              oneTapBusy={form.busyAction === "one-tap"}
              onClick={() => void form.submitGoogle()}
            />

            <div className="my-4 flex items-center gap-3" role="separator">
              <div className="h-px flex-1 bg-border/85 dark:bg-white/[0.1]" />
              <span className="text-xs font-medium text-ink-muted">or</span>
              <div className="h-px flex-1 bg-border/85 dark:bg-white/[0.1]" />
            </div>
          </>
        ) : null}

        <div className="transition-opacity duration-150 motion-reduce:transition-none">
          {form.mode === "signin" ? (
            <SignInForm
              email={form.email}
              onEmailChange={(val) => {
                form.setEmail(val);
                if (form.emailError || form.formError) form.clearErrors();
              }}
              password={form.password}
              onPasswordChange={(val) => {
                form.setPassword(val);
                if (form.passwordError || form.formError) form.clearErrors();
              }}
              emailError={form.emailError}
              passwordError={form.passwordError}
              formError={form.formError}
              disabled={disabled}
              submitting={form.busyAction === "email"}
              onSubmit={form.submitEmailSignIn}
              onForgotPassword={() =>
                form.switchMode("reset", { preservePassword: false })
              }
              onSwitchToSignUp={() =>
                form.switchMode("signup", { preservePassword: false })
              }
            />
          ) : form.mode === "signup" ? (
            <SignUpForm
              email={form.email}
              onEmailChange={(val) => {
                form.setEmail(val);
                if (form.emailError || form.formError) form.clearErrors();
              }}
              password={form.password}
              onPasswordChange={(val) => {
                form.setPassword(val);
                if (form.passwordError || form.formError) form.clearErrors();
              }}
              confirmPassword={form.confirmPassword}
              onConfirmPasswordChange={(val) => {
                form.setConfirmPassword(val);
                if (form.confirmError || form.formError) form.clearErrors();
              }}
              emailError={form.emailError}
              passwordError={form.passwordError}
              confirmError={form.confirmError}
              formError={form.formError}
              disabled={disabled}
              submitting={form.busyAction === "email"}
              onSubmit={form.submitEmailSignUp}
              onSwitchToSignIn={() =>
                form.switchMode("signin", { preservePassword: false })
              }
            />
          ) : form.mode === "reset" ? (
            <ForgotPasswordForm
              email={form.email}
              onEmailChange={(val) => {
                form.setEmail(val);
                if (form.emailError || form.formError) form.clearErrors();
              }}
              emailError={form.emailError}
              formError={form.formError}
              disabled={disabled}
              sending={form.busyAction === "reset"}
              onSubmit={() => form.submitPasswordReset()}
              onBackToSignIn={() =>
                form.switchMode("signin", { preservePassword: false })
              }
            />
          ) : (
            <ResetConfirmation
              sentEmail={form.resetTargetEmail}
              cooldownSeconds={form.resendCooldown}
              sending={form.busyAction === "reset"}
              formError={form.formError}
              onResend={() => form.submitPasswordReset(form.resetTargetEmail)}
              onChangeEmail={() =>
                form.switchMode("reset", { preservePassword: false })
              }
              onBackToSignIn={() =>
                form.switchMode("signin", { preservePassword: false })
              }
            />
          )}
        </div>

        {!compact && !isResetFlow ? (
          <div className="mt-4">
            <AuthFooter />
          </div>
        ) : null}
      </div>
    </div>
  );
}
