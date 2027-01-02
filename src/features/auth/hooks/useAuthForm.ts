"use client";

import { useCallback, useEffect, useState } from "react";
import { firebaseErrorCode } from "@/lib/firebase/config";
import {
  normalizeEmailInput,
  resetPasswordSchema,
  signInSchema,
  signUpSchema,
  type AuthScreenMode,
} from "../schemas/authSchemas";
import { formatAuthError, type AuthActionKind } from "../services/authErrors";

export type AuthBusyAction = "google" | "one-tap" | "email" | "reset" | null;

export interface AuthFormHandlers {
  signInGoogle: () => Promise<void>;
  signInGoogleCredential: (idToken: string, rawNonce?: string) => Promise<void>;
  signInEmail: (email: string, password: string) => Promise<void>;
  signUpEmail: (email: string, password: string) => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
}

interface UseAuthFormOptions {
  initialMode?: AuthScreenMode;
  handlers: AuthFormHandlers;
  onSuccess?: () => void | Promise<void>;
}

const RESEND_COOLDOWN_SECONDS = 30;

export function useAuthForm({
  initialMode = "signin",
  handlers,
  onSuccess,
}: UseAuthFormOptions) {
  const [mode, setMode] = useState<AuthScreenMode>(initialMode);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [emailError, setEmailError] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [confirmError, setConfirmError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [busyAction, setBusyAction] = useState<AuthBusyAction>(null);
  const [resetTargetEmail, setResetTargetEmail] = useState("");
  const [resendCooldown, setResendCooldown] = useState(0);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const id = window.setInterval(() => {
      setResendCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(id);
  }, [resendCooldown]);

  const clearErrors = useCallback(() => {
    setEmailError(null);
    setPasswordError(null);
    setConfirmError(null);
    setFormError(null);
  }, []);

  const switchMode = useCallback(
    (nextMode: AuthScreenMode, opts?: { preservePassword?: boolean }) => {
      setMode(nextMode);
      if (!opts?.preservePassword) {
        setPassword("");
        setConfirmPassword("");
      }
      clearErrors();
    },
    [clearErrors]
  );

  const reportError = useCallback((err: unknown, action: AuthActionKind) => {
    setFormError(formatAuthError(err, action));
  }, []);

  const submitGoogle = useCallback(async () => {
    if (busyAction !== null) return;
    clearErrors();
    setBusyAction("google");
    try {
      await handlers.signInGoogle();
      await onSuccess?.();
    } catch (err) {
      reportError(err, "google");
    } finally {
      setBusyAction(null);
    }
  }, [busyAction, clearErrors, handlers, onSuccess, reportError]);

  const submitOneTapCredential = useCallback(
    async (idToken: string, rawNonce?: string) => {
      clearErrors();
      setBusyAction("one-tap");
      try {
        await handlers.signInGoogleCredential(idToken, rawNonce);
        await onSuccess?.();
      } catch (err) {
        reportError(err, "one-tap");
      } finally {
        setBusyAction(null);
      }
    },
    [clearErrors, handlers, onSuccess, reportError]
  );

  const submitEmailSignIn = useCallback(async () => {
    if (busyAction !== null) return;
    clearErrors();

    const parsed = signInSchema.safeParse({ email, password });
    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        if (issue.path[0] === "email") setEmailError(issue.message);
        if (issue.path[0] === "password") setPasswordError(issue.message);
      }
      return;
    }

    setBusyAction("email");
    try {
      await handlers.signInEmail(parsed.data.email, parsed.data.password);
      await onSuccess?.();
    } catch (err) {
      reportError(err, "email");
    } finally {
      setBusyAction(null);
    }
  }, [busyAction, clearErrors, email, handlers, onSuccess, password, reportError]);

  const submitEmailSignUp = useCallback(async () => {
    if (busyAction !== null) return;
    clearErrors();

    const parsed = signUpSchema.safeParse({ email, password, confirmPassword });
    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        if (issue.path[0] === "email") setEmailError(issue.message);
        if (issue.path[0] === "password") setPasswordError(issue.message);
        if (issue.path[0] === "confirmPassword") setConfirmError(issue.message);
      }
      return;
    }

    setBusyAction("email");
    try {
      await handlers.signUpEmail(parsed.data.email, parsed.data.password);
      await onSuccess?.();
    } catch (err) {
      reportError(err, "signup");
    } finally {
      setBusyAction(null);
    }
  }, [busyAction, clearErrors, confirmPassword, email, handlers, onSuccess, password, reportError]);

  const submitPasswordReset = useCallback(
    async (explicitEmail?: string) => {
      if (busyAction !== null) return;
      clearErrors();

      const candidate = normalizeEmailInput(explicitEmail ?? email);
      const parsed = resetPasswordSchema.safeParse({ email: candidate });
      if (!parsed.success) {
        setEmailError(parsed.error.issues[0]?.message ?? "Enter a valid email address.");
        return;
      }

      setBusyAction("reset");
      try {
        await handlers.resetPassword(parsed.data.email);
        setResetTargetEmail(parsed.data.email);
        setResendCooldown(RESEND_COOLDOWN_SECONDS);
        setMode("reset-sent");
      } catch (err) {
        const code = firebaseErrorCode(err);
        // Never leak account existence when triggering password reset
        if (code === "auth/user-not-found") {
          setResetTargetEmail(parsed.data.email);
          setResendCooldown(RESEND_COOLDOWN_SECONDS);
          setMode("reset-sent");
          return;
        }
        reportError(err, "reset");
      } finally {
        setBusyAction(null);
      }
    },
    [busyAction, clearErrors, email, handlers, reportError]
  );

  return {
    mode,
    email,
    setEmail,
    password,
    setPassword,
    confirmPassword,
    setConfirmPassword,
    emailError,
    passwordError,
    confirmError,
    formError,
    clearErrors,
    busyAction,
    resetTargetEmail,
    resendCooldown,
    switchMode,
    submitGoogle,
    submitOneTapCredential,
    submitEmailSignIn,
    submitEmailSignUp,
    submitPasswordReset,
  };
}
