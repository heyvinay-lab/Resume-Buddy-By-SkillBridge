"use client";

import { AnimatePresence, motion } from "framer-motion";
import { useState, type FormEvent } from "react";
import { ArrowRight, Loader2, Mail, UserRound } from "lucide-react";
import { useAuth } from "@/components/auth/AuthProvider";
import { GoogleIcon } from "@/components/ui/GoogleIcon";
import { useToast } from "@/components/ui/ToastProvider";
import { EDITORIAL_TRANSITION, SNAPPY_SPRING } from "@/lib/motion";

interface AuthCardProps {
  onSuccess?: () => void;
  compact?: boolean;
}

export function AuthCard({ onSuccess, compact = false }: AuthCardProps) {
  const {
    isConfigured,
    signInGoogle,
    signInEmail,
    signUpEmail,
    signInGuest,
  } = useAuth();
  const { showToast } = useToast();

  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busyAction, setBusyAction] = useState<
    "google" | "email" | "guest" | null
  >(null);

  const handleAuthError = (err: unknown) => {
    const message =
      err instanceof Error ? err.message : "Authentication failed.";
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

  return (
    <div
      className={
        compact
          ? "space-y-4"
          : "rounded-3xl border border-border/90 bg-surface/95 p-6 shadow-[0_16px_48px_-12px_rgba(20,20,19,0.08)] backdrop-blur-md dark:border-white/[0.08] dark:shadow-[0_22px_54px_-14px_rgba(0,0,0,0.75)] sm:p-7"
      }
    >
      {!compact ? (
        <div className="mb-5 space-y-1.5">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-accent dark:text-purple-300">
            Free Forever Account
          </p>
          <h2 className="font-display text-2xl font-bold tracking-tight text-ink">
            Start tailoring your resume
          </h2>
          <p className="text-sm leading-relaxed text-ink-muted">
            Sign in with Google, Email, or try as Guest and upgrade anytime
            without losing your saved career profile.
          </p>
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
        whileHover={!isConfigured || busyAction !== null ? undefined : { y: -1.5 }}
        whileTap={!isConfigured || busyAction !== null ? undefined : { scale: 0.99 }}
        transition={SNAPPY_SPRING}
        className="inline-flex w-full items-center justify-center gap-2.5 rounded-xl border border-border bg-surface px-4 py-3 text-sm font-semibold text-ink shadow-xs transition-colors hover:border-accent/45 hover:bg-canvas/70 disabled:cursor-not-allowed disabled:opacity-50 dark:border-white/10 dark:bg-elevated dark:hover:border-purple-400/50 dark:hover:bg-white/[0.06]"
      >
        {busyAction === "google" ? (
          <Loader2 className="h-4 w-4 animate-spin text-accent" />
        ) : (
          <GoogleIcon className="h-4 w-4" />
        )}
        Continue with Google
      </motion.button>

      <div className="relative my-5 flex items-center">
        <div className="flex-grow border-t border-border" />
        <span className="mx-3 text-[11px] font-medium uppercase tracking-widest text-ink-muted">
          or use email
        </span>
        <div className="flex-grow border-t border-border" />
      </div>

      <div className="relative mb-4 grid grid-cols-2 rounded-xl border border-border bg-canvas p-1 text-xs font-semibold dark:border-white/[0.08]">
        {(["signin", "signup"] as const).map((tabMode) => {
          const active = mode === tabMode;
          return (
            <button
              key={tabMode}
              type="button"
              onClick={() => setMode(tabMode)}
              className={`relative z-10 rounded-lg py-2 transition-colors ${
                active ? "text-ink" : "text-ink-muted hover:text-ink"
              }`}
            >
              {active ? (
                <motion.span
                  layoutId="auth-mode-pill"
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
              htmlFor="auth-email"
              className="mb-1.5 block text-xs font-medium text-ink-muted"
            >
              Email address
            </label>
            <input
              id="auth-email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full rounded-xl border border-border bg-surface px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-muted/60 transition focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20 dark:border-white/10 dark:bg-[#0B0B0F] dark:focus:border-purple-400"
            />
          </div>

          <div>
            <label
              htmlFor="auth-password"
              className="mb-1.5 block text-xs font-medium text-ink-muted"
            >
              Password
            </label>
            <input
              id="auth-password"
              type="password"
              autoComplete={
                mode === "signin" ? "current-password" : "new-password"
              }
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Minimum 6 characters"
              className="w-full rounded-xl border border-border bg-surface px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-muted/60 transition focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20 dark:border-white/10 dark:bg-[#0B0B0F] dark:focus:border-purple-400"
            />
          </div>

          <motion.button
            type="submit"
            disabled={!isConfigured || busyAction !== null}
            whileHover={!isConfigured || busyAction !== null ? undefined : { y: -1 }}
            whileTap={!isConfigured || busyAction !== null ? undefined : { scale: 0.99 }}
            transition={SNAPPY_SPRING}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-accent px-4 py-2.5 text-sm font-semibold text-white shadow-sm shadow-accent/20 transition-colors hover:bg-purple-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {busyAction === "email" ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Mail className="h-4 w-4" />
            )}
            {mode === "signin" ? "Sign In with Email" : "Create Free Account"}
          </motion.button>
        </motion.form>
      </AnimatePresence>

      <div className="mt-4 border-t border-border/80 pt-4">
        <motion.button
          type="button"
          onClick={onGuest}
          disabled={!isConfigured || busyAction !== null}
          whileHover={!isConfigured || busyAction !== null ? undefined : { x: 1 }}
          whileTap={!isConfigured || busyAction !== null ? undefined : { scale: 0.99 }}
          transition={SNAPPY_SPRING}
          className="group inline-flex w-full items-center justify-center gap-2 rounded-xl border border-accent/25 bg-accent-soft/65 px-4 py-2.5 text-sm font-semibold text-accent transition-colors hover:bg-accent-soft disabled:cursor-not-allowed disabled:opacity-50 dark:border-purple-400/25 dark:bg-purple-500/15 dark:text-purple-300 dark:hover:bg-purple-500/25"
        >
          {busyAction === "guest" ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <UserRound className="h-4 w-4" />
          )}
          <span>Try immediately as Guest</span>
          <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
        </motion.button>
      </div>
    </div>
  );
}
