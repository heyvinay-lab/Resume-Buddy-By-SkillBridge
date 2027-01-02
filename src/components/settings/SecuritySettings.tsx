"use client";

import { useState, type FormEvent } from "react";
import { KeyRound, Lock, ShieldCheck } from "lucide-react";
import { PasswordInput } from "@/components/settings/PasswordInput";
import {
  getPasswordValidation,
  PasswordRequirements,
} from "@/components/settings/PasswordRequirements";
import { GoogleIcon } from "@/components/ui/GoogleIcon";
import { authMessage } from "@/lib/firebase/client";

export function SecuritySettings({
  email,
  hasGoogle,
  hasPassword,
  isAnonymous,
  busy,
  onOpenSetPassword,
  onOpenChangePassword,
  onUpgradeGoogle,
  onUpgradeEmail,
}: {
  email: string | null | undefined;
  hasGoogle: boolean;
  hasPassword: boolean;
  isAnonymous: boolean;
  busy: boolean;
  onOpenSetPassword: () => void;
  onOpenChangePassword: () => void;
  onUpgradeGoogle?: () => Promise<void>;
  onUpgradeEmail?: (email: string, password: string) => Promise<void>;
}) {
  const [showAnonEmailForm, setShowAnonEmailForm] = useState(false);
  const [upgradeEmail, setUpgradeEmail] = useState("");
  const [upgradePassword, setUpgradePassword] = useState("");
  const [upgradeConfirm, setUpgradeConfirm] = useState("");
  const [upgradeError, setUpgradeError] = useState("");
  const [upgradeBusy, setUpgradeBusy] = useState(false);

  if (isAnonymous) {
    const validation = getPasswordValidation(upgradePassword, upgradeConfirm);

    const handleUpgradeEmail = async (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      if (!onUpgradeEmail) return;
      setUpgradeError("");
      if (!upgradeEmail.trim() || !validation.isValid) {
        setUpgradeError("Enter a valid email address and matching password.");
        return;
      }
      setUpgradeBusy(true);
      try {
        await onUpgradeEmail(upgradeEmail, upgradePassword);
        setUpgradeEmail("");
        setUpgradePassword("");
        setUpgradeConfirm("");
        setShowAnonEmailForm(false);
      } catch (err) {
        setUpgradeError(authMessage(err, "Could not secure your account."));
      } finally {
        setUpgradeBusy(false);
      }
    };

    return (
      <section
        aria-labelledby="settings-security-heading"
        className="rounded-2xl border border-border bg-surface p-5 shadow-2xs sm:p-6 dark:border-white/[0.08]"
      >
        <div className="flex items-start gap-3">
          <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-border/80 bg-canvas text-ink-muted dark:border-white/[0.08] dark:bg-[#0F0F15]">
            <ShieldCheck aria-hidden="true" className="h-4 w-4" />
          </div>
          <div className="flex-1">
            <h2
              id="settings-security-heading"
              className="font-display text-base font-semibold text-ink"
            >
              Secure your account
            </h2>
            <p className="mt-1 text-sm text-ink-muted">
              Link a Google account or email and password to keep your resumes accessible across sessions.
            </p>
            <div className="mt-4 flex flex-wrap gap-2.5">
              {onUpgradeGoogle ? (
                <button
                  type="button"
                  disabled={busy || upgradeBusy}
                  onClick={() => void onUpgradeGoogle()}
                  className="inline-flex min-h-10 items-center justify-center gap-2 rounded-full border border-border bg-surface px-4 text-xs font-semibold text-ink transition-colors hover:border-accent/45 hover:bg-canvas focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 dark:border-white/[0.12] dark:bg-white/[0.04]"
                >
                  <GoogleIcon className="h-3.5 w-3.5 shrink-0" />
                  <span>Link Google account</span>
                </button>
              ) : null}
              {onUpgradeEmail ? (
                <button
                  type="button"
                  disabled={busy || upgradeBusy}
                  onClick={() => setShowAnonEmailForm((prev) => !prev)}
                  className="inline-flex min-h-10 items-center justify-center gap-2 rounded-full bg-primary px-4 text-xs font-semibold text-primary-ink shadow-xs transition-colors hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50"
                >
                  <KeyRound aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
                  <span>Add email &amp; password</span>
                </button>
              ) : null}
            </div>

            {showAnonEmailForm && onUpgradeEmail ? (
              <form onSubmit={handleUpgradeEmail} className="mt-4 max-w-md space-y-3 border-t border-border/80 pt-4 dark:border-white/[0.08]">
                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold text-ink sm:text-sm">
                    Email address
                  </span>
                  <input
                    type="email"
                    required
                    value={upgradeEmail}
                    onChange={(event) => setUpgradeEmail(event.target.value)}
                    placeholder="you@example.com"
                    autoComplete="email"
                    disabled={upgradeBusy}
                    className="min-h-11 w-full rounded-xl border border-border bg-surface px-3.5 py-2.5 text-sm text-ink transition-colors focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20 dark:border-white/[0.12] dark:bg-[#0F0F15]"
                  />
                </label>
                <PasswordInput
                  label="Password"
                  value={upgradePassword}
                  onChange={setUpgradePassword}
                  autoComplete="new-password"
                  required
                  disabled={upgradeBusy}
                />
                <PasswordInput
                  label="Confirm password"
                  value={upgradeConfirm}
                  onChange={setUpgradeConfirm}
                  autoComplete="new-password"
                  required
                  disabled={upgradeBusy}
                />
                <PasswordRequirements
                  newPassword={upgradePassword}
                  confirmPassword={upgradeConfirm}
                />
                {upgradeError ? (
                  <p role="alert" className="text-xs font-medium text-red-700 dark:text-red-300">
                    {upgradeError}
                  </p>
                ) : null}
                <button
                  type="submit"
                  disabled={upgradeBusy || !upgradeEmail.trim() || !validation.isValid}
                  className="inline-flex min-h-10 items-center justify-center rounded-full bg-primary px-4 text-xs font-semibold text-primary-ink shadow-xs transition-colors hover:bg-primary-hover disabled:opacity-55"
                >
                  {upgradeBusy ? "Saving…" : "Save sign-in method"}
                </button>
              </form>
            ) : null}
          </div>
        </div>
      </section>
    );
  }

  const canSetPassword = !hasPassword && Boolean(email) && hasGoogle;
  const actionLabel = hasPassword ? "Change password" : "Set password";

  return (
    <section
      aria-labelledby="settings-security-heading"
      className="rounded-2xl border border-border bg-surface p-5 shadow-2xs sm:p-6 dark:border-white/[0.08]"
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-border/80 bg-canvas text-ink-muted dark:border-white/[0.08] dark:bg-[#0F0F15]">
            {hasPassword ? (
              <KeyRound aria-hidden="true" className="h-4 w-4" />
            ) : (
              <Lock aria-hidden="true" className="h-4 w-4" />
            )}
          </div>
          <div>
            <h2
              id="settings-security-heading"
              className="font-display text-base font-semibold text-ink"
            >
              Password and security
            </h2>
            <p className="mt-1 text-sm text-ink-muted">
              {hasPassword
                ? "Update the password you use to sign in with your email address."
                : "Add a password so you can sign in with your email alongside Google."}
            </p>
          </div>
        </div>

        <button
          type="button"
          disabled={busy || (!hasPassword && !canSetPassword)}
          onClick={hasPassword ? onOpenChangePassword : onOpenSetPassword}
          className="inline-flex min-h-10 shrink-0 items-center justify-center whitespace-nowrap rounded-full border border-border bg-surface px-4 text-xs font-semibold text-ink shadow-2xs transition-colors duration-150 hover:border-accent/45 hover:bg-canvas hover:text-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 disabled:cursor-not-allowed disabled:opacity-55 sm:min-h-9 dark:border-white/[0.12] dark:bg-white/[0.04] dark:hover:text-emerald-300"
        >
          {actionLabel}
        </button>
      </div>
    </section>
  );
}
