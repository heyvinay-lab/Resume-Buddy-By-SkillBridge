"use client";

import { useState, type FormEvent } from "react";
import { Loader2, Mail, UserRound } from "lucide-react";
import { useAuth } from "@/components/auth/AuthProvider";
import { GoogleIcon } from "@/components/ui/GoogleIcon";
import { useToast } from "@/components/ui/ToastProvider";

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
          : "rounded-2xl border border-border bg-surface p-6 shadow-sm sm:p-7"
      }
    >
      {!compact ? (
        <div className="mb-5 space-y-1">
          <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-accent">
            Zero-Cost Firebase Auth
          </p>
          <h2 className="font-display text-xl font-bold text-ink">
            Start tailoring your resume
          </h2>
          <p className="text-xs leading-relaxed text-ink-muted">
            Sign in with Google, Email, or try immediately in Guest mode and
            upgrade later without losing your Master Bank.
          </p>
        </div>
      ) : null}

      {!isConfigured ? (
        <div className="rounded-xl border border-amber-300 bg-amber-50 p-3.5 text-xs leading-relaxed text-amber-950">
          Firebase client environment variables (
          <code className="font-mono">NEXT_PUBLIC_FIREBASE_*</code>) are not
          configured yet. Populate <code className="font-mono">.env.local</code>{" "}
          to activate sign-in.
        </div>
      ) : null}

      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        <button
          type="button"
          onClick={onGoogle}
          disabled={!isConfigured || busyAction !== null}
          className="inline-flex items-center justify-center gap-2 rounded-xl border border-border bg-surface px-4 py-2.5 text-sm font-semibold text-ink transition hover:border-accent/50 hover:bg-canvas disabled:cursor-not-allowed disabled:opacity-50"
        >
          {busyAction === "google" ? (
            <Loader2 className="h-4 w-4 animate-spin text-accent" />
          ) : (
            <GoogleIcon className="h-4 w-4" />
          )}
          Google Sign-In
        </button>

        <button
          type="button"
          onClick={onGuest}
          disabled={!isConfigured || busyAction !== null}
          className="inline-flex items-center justify-center gap-2 rounded-xl border border-accent/30 bg-accent-soft/60 px-4 py-2.5 text-sm font-semibold text-accent transition hover:bg-accent-soft disabled:cursor-not-allowed disabled:opacity-50"
        >
          {busyAction === "guest" ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <UserRound className="h-4 w-4" />
          )}
          Continue as Guest
        </button>
      </div>

      <div className="relative my-4 flex items-center">
        <div className="flex-grow border-t border-border" />
        <span className="mx-3 font-mono text-[10px] uppercase tracking-widest text-ink-muted">
          or email
        </span>
        <div className="flex-grow border-t border-border" />
      </div>

      <div className="mb-3 flex rounded-lg border border-border bg-canvas p-1 text-xs font-medium">
        <button
          type="button"
          onClick={() => setMode("signin")}
          className={
            mode === "signin"
              ? "flex-1 rounded-md bg-surface py-1.5 font-semibold text-ink shadow-xs"
              : "flex-1 py-1.5 text-ink-muted hover:text-ink"
          }
        >
          Sign In
        </button>
        <button
          type="button"
          onClick={() => setMode("signup")}
          className={
            mode === "signup"
              ? "flex-1 rounded-md bg-surface py-1.5 font-semibold text-ink shadow-xs"
              : "flex-1 py-1.5 text-ink-muted hover:text-ink"
          }
        >
          Create Account
        </button>
      </div>

      <form onSubmit={onEmailSubmit} className="space-y-3">
        <div>
          <label
            htmlFor="auth-email"
            className="mb-1 block font-mono text-[11px] uppercase tracking-wider text-ink-muted"
          >
            Email
          </label>
          <input
            id="auth-email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            className="w-full rounded-xl border border-border bg-surface px-3.5 py-2 text-sm text-ink placeholder:text-stone-400 focus:border-accent focus:outline-none"
          />
        </div>

        <div>
          <label
            htmlFor="auth-password"
            className="mb-1 block font-mono text-[11px] uppercase tracking-wider text-ink-muted"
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
            className="w-full rounded-xl border border-border bg-surface px-3.5 py-2 text-sm text-ink placeholder:text-stone-400 focus:border-accent focus:outline-none"
          />
        </div>

        <button
          type="submit"
          disabled={!isConfigured || busyAction !== null}
          className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-ink px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-stone-800 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {busyAction === "email" ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Mail className="h-4 w-4" />
          )}
          {mode === "signin" ? "Sign In with Email" : "Create Account"}
        </button>
      </form>
    </div>
  );
}
