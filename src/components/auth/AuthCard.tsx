"use client";

import { AnimatePresence, motion } from "framer-motion";
import { useId, useRef, useState, type FormEvent } from "react";
import {
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  Mail,
} from "lucide-react";
import { authMessage } from "@/lib/firebase/client";
import { useAuth } from "@/components/auth/AuthProvider";
import { GoogleIcon } from "@/components/ui/GoogleIcon";
import { useToast } from "@/components/ui/ToastProvider";
import { EDITORIAL_TRANSITION, SNAPPY_SPRING } from "@/lib/motion";

interface AuthCardProps {
  onSuccess?: () => void;
  compact?: boolean;
  showGuest?: boolean;
}

export function AuthCard({ onSuccess, compact = false, showGuest = true }: AuthCardProps) {
  const {
    isConfigured,
    signInGoogle,
    signInEmail,
    signUpEmail,
    signInGuest,
    resetPassword,
  } = useAuth();
  const { showToast } = useToast();

  const cardId = useId();
  const emailInputRef = useRef<HTMLInputElement>(null);

  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [resetSentEmail, setResetSentEmail] = useState<string | null>(null);
  const [busyAction, setBusyAction] = useState<
    "google" | "email" | "guest" | "reset" | null
  >(null);

  const handleAuthError = (err: unknown) => {
    const message = authMessage(err);
    showToast({ type: "error", message });
  };

  const onGoogle = async () => {
    setBusyAction("google");
    try {
      await signInGoogle();
      showToast({ type: "success", message: "Signed in with Google." });
      onSuccess?.();
    } catch (err) {
      handleAuthError(err);
    } finally {
      setBusyAction(null);
    }
  };

  const onGuest = async () => {
    setBusyAction("guest");
    try {
      await signInGuest();
      showToast({
        type: "info",
        message: "Guest session started. You can link Google or Email anytime.",
      });
      onSuccess?.();
    } catch (err) {
      handleAuthError(err);
    } finally {
      setBusyAction(null);
    }
  };

  const onForgotPassword = async () => {
    const targetEmail = email.trim();
    if (!targetEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(targetEmail)) {
      showToast({
        type: "info",
        message: "Enter your email address first, then click Forgot password.",
      });
      emailInputRef.current?.focus();
      return;
    }

    setBusyAction("reset");
    try {
      await resetPassword(targetEmail);
      setResetSentEmail(targetEmail);
      showToast({
        type: "success",
        message: "Password reset email sent. Check your inbox.",
      });
    } catch (err) {
      handleAuthError(err);
    } finally {
      setBusyAction(null);
    }
  };

  const onEmailSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!email.trim() || password.length < 6) {
      showToast({
        type: "error",
        message: "Enter a valid email and a password of at least 6 characters.",
      });
      return;
    }

    setBusyAction("email");
    try {
      if (mode === "signin") {
        await signInEmail(email.trim(), password);
        showToast({ type: "success", message: "Signed in successfully." });
      } else {
        await signUpEmail(email.trim(), password);
        showToast({ type: "success", message: "Account created and signed in." });
      }
      onSuccess?.();
    } catch (err) {
      handleAuthError(err);
    } finally {
      setBusyAction(null);
    }
  };

  const guestButton = (
    <button
      type="button"
      onClick={onGuest}
      disabled={!isConfigured || busyAction !== null}
      className="group inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium text-ink-muted transition-colors hover:text-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/40 disabled:cursor-not-allowed disabled:opacity-50"
    >
      {busyAction === "guest" ? (
        <Loader2 className="h-3.5 w-3.5 animate-spin text-accent" />
      ) : null}
      <span>Try immediately as Guest</span>
      <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
    </button>
  );

  return (
    <div className={compact ? "space-y-4" : "relative"}>
      {!compact ? (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-4 -inset-y-6 -z-10 hidden rounded-full bg-[radial-gradient(circle_at_center,#7f13ec_0%,transparent_72%)] opacity-15 blur-3xl dark:block"
        />
      ) : null}

      <div
        className={
          compact
            ? "space-y-4"
            : "relative overflow-hidden rounded-3xl border border-border/90 bg-surface/95 p-6 shadow-[0_18px_48px_-14px_rgba(20,20,19,0.08)] backdrop-blur-md dark:border-white/[0.09] dark:shadow-[0_24px_56px_-14px_rgba(0,0,0,0.78)] sm:p-7"
        }
      >
        {!compact ? (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-8 top-0 h-px bg-gradient-to-r from-transparent via-white/80 to-transparent dark:via-white/30"
          />
        ) : null}

        {!compact ? (
          <div className="mb-5">
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={mode}
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={EDITORIAL_TRANSITION}
                className="space-y-1"
              >
                <h2 className="font-display text-2xl font-bold tracking-tight text-ink">
                  {mode === "signin"
                    ? "Welcome back"
                    : "Create your free account"}
                </h2>
                <p className="text-sm text-ink-muted">
                  {mode === "signin"
                    ? "Access your career profile and tailored resumes."
                    : "Save your profile once and tailor for any role."}
                </p>
              </motion.div>
            </AnimatePresence>
          </div>
        ) : null}

        {!isConfigured ? (
          <div className="mb-4 rounded-xl border border-amber-300 bg-amber-50 p-3.5 text-xs leading-relaxed text-amber-950 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-200">
            Firebase client environment variables (
            <code className="rounded bg-amber-100/80 px-1 py-0.5 font-medium dark:bg-amber-500/20">
              NEXT_PUBLIC_FIREBASE_*
            </code>
            ) are not configured yet. Populate{" "}
            <code className="rounded bg-amber-100/80 px-1 py-0.5 font-medium dark:bg-amber-500/20">
              .env.local
            </code>{" "}
            to activate sign-in.
          </div>
        ) : null}

        <motion.button
          type="button"
          onClick={onGoogle}
          disabled={!isConfigured || busyAction !== null}
          whileHover={
            !isConfigured || busyAction !== null ? undefined : { y: -1.5 }
          }
          whileTap={
            !isConfigured || busyAction !== null ? undefined : { scale: 0.99 }
          }
          transition={SNAPPY_SPRING}
          className="inline-flex w-full items-center justify-center gap-2.5 rounded-xl border border-border bg-white px-4 py-3 text-sm font-semibold text-slate-950 shadow-[0_1px_2px_rgba(20,20,19,0.06),0_6px_16px_-6px_rgba(20,20,19,0.08)] transition-colors hover:border-slate-300 hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/40 disabled:cursor-not-allowed disabled:opacity-50 dark:border-transparent dark:bg-white dark:text-slate-950 dark:shadow-sm dark:hover:bg-slate-100"
        >
          {busyAction === "google" ? (
            <Loader2 className="h-4 w-4 animate-spin text-accent" />
          ) : (
            <GoogleIcon className="h-4 w-4" />
          )}
          Continue with Google
        </motion.button>

        <div className="relative my-5 flex items-center">
          <div className="flex-grow border-t border-border/80" />
          <span className="mx-3 text-[11px] font-medium uppercase tracking-widest text-ink-muted">
            or use email
          </span>
          <div className="flex-grow border-t border-border/80" />
        </div>

        <div className="relative mb-4 grid grid-cols-2 rounded-xl border border-border bg-canvas p-1 text-xs font-semibold dark:border-white/[0.08]">
          {(["signin", "signup"] as const).map((tabMode) => {
            const active = mode === tabMode;
            return (
              <button
                key={tabMode}
                type="button"
                onClick={() => {
                  setMode(tabMode);
                  if (tabMode === "signup") {
                    setResetSentEmail(null);
                  }
                }}
                className={`relative z-10 rounded-lg py-2 transition-colors ${
                  active ? "text-ink" : "text-ink-muted hover:text-ink"
                }`}
              >
                {active ? (
                  <motion.span
                    layoutId={`${cardId}-mode-pill`}
                    transition={SNAPPY_SPRING}
                    className="absolute inset-0 -z-10 rounded-lg bg-surface shadow-xs ring-1 ring-border/70 dark:bg-elevated dark:ring-white/10"
                  />
                ) : null}
                {tabMode === "signin" ? "Sign In" : "Create Account"}
              </button>
            );
          })}
        </div>

        <AnimatePresence mode="wait" initial={false}>
          <motion.form
            key={mode}
            onSubmit={onEmailSubmit}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={EDITORIAL_TRANSITION}
            className="space-y-3.5"
          >
            <div>
              <label
                htmlFor={`${cardId}-email`}
                className="mb-1.5 block text-xs font-medium text-ink-muted"
              >
                Email address
              </label>
              <input
                ref={emailInputRef}
                id={`${cardId}-email`}
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (resetSentEmail) setResetSentEmail(null);
                }}
                placeholder="you@example.com"
                className="w-full rounded-xl border border-border bg-surface px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-muted/60 transition focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20 dark:border-white/10 dark:bg-[#0B0B0F] dark:focus:border-purple-400"
              />
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between gap-2">
                <label
                  htmlFor={`${cardId}-password`}
                  className="text-xs font-medium text-ink-muted"
                >
                  Password
                </label>
                {mode === "signin" ? (
                  <button
                    type="button"
                    onClick={onForgotPassword}
                    disabled={!isConfigured || busyAction !== null}
                    className="text-xs font-medium text-accent transition-colors hover:text-purple-700 focus:outline-none focus-visible:underline disabled:cursor-not-allowed disabled:opacity-50 dark:text-purple-300 dark:hover:text-purple-200"
                  >
                    {busyAction === "reset"
                      ? "Sending reset link..."
                      : "Forgot password?"}
                  </button>
                ) : null}
              </div>

              <div className="relative">
                <input
                  id={`${cardId}-password`}
                  type={showPassword ? "text" : "password"}
                  autoComplete={
                    mode === "signin" ? "current-password" : "new-password"
                  }
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={
                    mode === "signin"
                      ? "Enter your password"
                      : "Minimum 6 characters"
                  }
                  className="w-full rounded-xl border border-border bg-surface py-2.5 pr-10 pl-3.5 text-sm text-ink placeholder:text-ink-muted/60 transition focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20 dark:border-white/10 dark:bg-[#0B0B0F] dark:focus:border-purple-400"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  title={showPassword ? "Hide password" : "Show password"}
                  className="absolute inset-y-0 right-1.5 my-auto inline-flex h-8 w-8 items-center justify-center rounded-lg text-ink-muted transition-colors hover:text-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/40"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>

            {mode === "signin" && resetSentEmail ? (
              <div
                role="status"
                className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50/90 px-3 py-2 text-xs text-emerald-900 dark:border-emerald-500/25 dark:bg-emerald-500/12 dark:text-emerald-200"
              >
                <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                <span>
                  Reset email sent to{" "}
                  <strong className="font-semibold">{resetSentEmail}</strong>.
                  Check your inbox.
                </span>
              </div>
            ) : null}

            <motion.button
              type="submit"
              disabled={!isConfigured || busyAction !== null}
              whileHover={
                !isConfigured || busyAction !== null ? undefined : { y: -1 }
              }
              whileTap={
                !isConfigured || busyAction !== null
                  ? undefined
                  : { scale: 0.99 }
              }
              transition={SNAPPY_SPRING}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-accent px-4 py-2.5 text-sm font-semibold text-white shadow-sm shadow-accent/25 transition-colors hover:bg-purple-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/40 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {busyAction === "email" ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Mail className="h-4 w-4" />
              )}
              {mode === "signin" ? "Sign In with Email" : "Create Account"}
            </motion.button>
          </motion.form>
        </AnimatePresence>

        {compact && showGuest ? (
          <div className="mt-4 flex justify-center border-t border-border/80 pt-3">
            {guestButton}
          </div>
        ) : null}
      </div>

      {!compact && showGuest ? (
        <div className="mt-4 flex justify-center">{guestButton}</div>
      ) : null}
    </div>
  );
}
