"use client";

import { useState } from "react";
import { AlertCircle, CheckCircle2, KeyRound, LogOut } from "lucide-react";
import { EmailVerificationControl } from "@/components/settings/EmailVerificationControl";
import { GoogleIcon } from "@/components/ui/GoogleIcon";
import { needsEmailVerification } from "@/lib/auth/email-verification";

function getInitials(
  name: string | null | undefined,
  email: string | null | undefined
): string {
  const raw = (name || email || "U").trim();
  const parts = raw.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return raw.slice(0, 2).toUpperCase();
}

export function AccountIdentityCard({
  uid,
  displayName,
  email,
  photoURL,
  emailVerified,
  isAnonymous,
  hasGoogle,
  hasPassword,
  signingOut,
  onSignOut,
  onSendVerification,
  onRefreshVerification,
  onEmailVerified,
}: {
  uid?: string | null;
  displayName: string | null | undefined;
  email: string | null | undefined;
  photoURL: string | null | undefined;
  emailVerified: boolean;
  isAnonymous: boolean;
  hasGoogle: boolean;
  hasPassword: boolean;
  signingOut: boolean;
  onSignOut: () => void;
  onSendVerification?: () => Promise<{ alreadyVerified: boolean; stale?: boolean }>;
  onRefreshVerification?: () => Promise<boolean | null>;
  onEmailVerified?: () => void;
}) {
  const [avatarFailed, setAvatarFailed] = useState(false);
  const showUnverified = needsEmailVerification({
    email,
    emailVerified,
    isAnonymous,
  });

  const primaryName =
    displayName?.trim() ||
    (email ? email.split("@")[0] : isAnonymous ? "Temporary session" : "Member");
  const initials = getInitials(displayName, email);
  const showPhoto = Boolean(photoURL && !avatarFailed);

  return (
    <section
      aria-labelledby="settings-account-heading"
      className="rounded-2xl border border-border bg-surface p-5 shadow-2xs sm:p-6 dark:border-white/[0.08]"
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 items-center gap-4">
          {showPhoto ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={photoURL ?? ""}
              alt=""
              aria-hidden="true"
              referrerPolicy="no-referrer"
              onError={() => setAvatarFailed(true)}
              className="h-14 w-14 shrink-0 rounded-full object-cover ring-1 ring-border sm:h-[60px] sm:w-[60px] dark:ring-white/[0.12]"
            />
          ) : (
            <div
              aria-hidden="true"
              className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-accent-soft font-display text-lg font-bold text-accent sm:h-[60px] sm:w-[60px] dark:bg-emerald-500/20 dark:text-emerald-300"
            >
              {initials}
            </div>
          )}

          <div className="min-w-0">
            <h2
              id="settings-account-heading"
              className="truncate font-display text-base font-semibold text-ink sm:text-lg"
            >
              {primaryName}
            </h2>
            <div className="mt-0.5 flex flex-wrap items-center gap-x-2.5 gap-y-1">
              <p className="truncate text-sm text-ink-muted">
                {email || "No email linked"}
              </p>
              {email && emailVerified ? (
                <span className="inline-flex items-center gap-1 text-xs font-medium text-accent dark:text-emerald-300">
                  <CheckCircle2 aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
                  Verified
                </span>
              ) : showUnverified ? (
                <span className="inline-flex items-center gap-1 text-xs font-medium text-warning">
                  <AlertCircle aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
                  Not verified
                </span>
              ) : null}
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={onSignOut}
          disabled={signingOut}
          className="inline-flex min-h-10 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-full border border-border bg-surface px-4 text-xs font-semibold text-ink shadow-2xs transition-colors duration-150 hover:border-accent/40 hover:bg-canvas focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 disabled:cursor-not-allowed disabled:opacity-60 sm:min-h-9 dark:border-white/[0.12] dark:bg-white/[0.04]"
        >
          <LogOut aria-hidden="true" className="h-3.5 w-3.5 text-ink-muted" />
          <span>{signingOut ? "Signing out…" : "Sign out"}</span>
        </button>
      </div>

      {showUnverified && email && onSendVerification && onRefreshVerification ? (
        <EmailVerificationControl
          uid={uid}
          email={email}
          onSendVerification={onSendVerification}
          onRefreshVerification={onRefreshVerification}
          onVerified={onEmailVerified}
        />
      ) : null}

      <div className="mt-5 border-t border-border/80 pt-4 dark:border-white/[0.08]">
        <h3 className="text-xs font-semibold text-ink-muted">
          Connected sign-in methods
        </h3>
        <div className="mt-3 divide-y divide-border/70 rounded-xl border border-border/80 bg-canvas/55 dark:divide-white/[0.07] dark:border-white/[0.08] dark:bg-[#0F0F15]">
          {hasGoogle ? (
            <div className="flex items-center justify-between gap-3 px-3.5 py-2.5">
              <div className="flex min-w-0 items-center gap-2.5">
                <GoogleIcon className="h-4 w-4 shrink-0" />
                <span className="text-sm font-medium text-ink">Google</span>
              </div>
              <span className="text-xs font-medium text-accent dark:text-emerald-300">
                Connected
              </span>
            </div>
          ) : null}

          {hasPassword ? (
            <div className="flex items-center justify-between gap-3 px-3.5 py-2.5">
              <div className="flex min-w-0 items-center gap-2.5">
                <KeyRound
                  aria-hidden="true"
                  className="h-4 w-4 shrink-0 text-ink-muted"
                />
                <span className="text-sm font-medium text-ink">
                  Email and password
                </span>
              </div>
              <span className="text-xs font-medium text-accent dark:text-emerald-300">
                Enabled
              </span>
            </div>
          ) : null}

          {!hasGoogle && !hasPassword ? (
            <div className="px-3.5 py-2.5 text-sm text-ink-muted">
              {isAnonymous
                ? "Temporary session — link a sign-in method below to save access."
                : "No linked sign-in providers detected."}
            </div>
          ) : null}
        </div>
      </div>
    </section>
  );
}
